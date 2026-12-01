package dev.agni.app.ai

import dev.agni.app.data.remote.FirebaseServices
import dev.agni.app.data.remote.Flags
import dev.agni.app.data.remote.TutorRequest
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.InferenceMode
import com.google.firebase.ai.type.OnDeviceConfig
import com.google.firebase.ai.type.PublicPreviewAPI
import dev.agni.app.data.repo.AgniRepository
import dev.agni.core.AiMode
import dev.agni.core.ConsentState
import dev.agni.core.Consent
import dev.agni.core.Feature
import dev.agni.core.Redact
import dev.agni.core.Route
import dev.agni.core.RouteReason
import dev.agni.core.RouteReceipt
import dev.agni.core.Routing
import dev.agni.core.RoutingInput
import dev.agni.core.Srs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What the tutor produced, plus the receipt that proves how it was produced. */
data class AiAnswer(
    val text: String,
    val receipt: RouteReceipt,
    val fromCache: Boolean = false,
)

/**
 * Hybrid inference with an honest receipt.
 *
 * Three paths, in the order the router allows:
 *  1. **On-device** through Firebase AI Logic's on-device inference mode. The SDK
 *     does not expose a per-response serving location, so this path is reported
 *     `verified = false` / `serving_location_estimated` and the UI shows `EST`.
 *  2. **Cloud** through our own callable, which is the one path we can prove.
 *  3. **Offline cache**: the bundled lesson answers, matched locally. Also provable.
 *
 * The prompt is redacted before it leaves the device on every path, and cloud
 * calls require the `cloud_ai` consent — the router refuses otherwise.
 */
class HybridAiEngine(
    private val repository: AgniRepository,
    private val firebase: FirebaseServices,
    private val flagsProvider: () -> Flags,
    private val onlineProvider: () -> Boolean,
) {
    private var cloudBudgetRemaining: Int = Int.MAX_VALUE

    fun budget(): Int = cloudBudgetRemaining

    fun setBudget(remaining: Int) {
        cloudBudgetRemaining = remaining
    }

    suspend fun ask(prompt: String, mode: AiMode, consent: ConsentState): AiAnswer =
        withContext(Dispatchers.IO) {
            val flags = flagsProvider()
            val safePrompt = Redact.redact(prompt)
            val input = RoutingInput(
                mode = mode,
                cloudConsent = Consent.canUse(Feature.CLOUD_AI, consent),
                coreConsent = Consent.canUse(Feature.APP, consent),
                onDeviceReady = onDeviceAvailable(),
                online = onlineProvider(),
                promptChars = safePrompt.length,
                localMaxChars = flags.localMaxChars,
                cloudBudgetRemaining = cloudBudgetRemaining,
            )
            when (val route = Routing.decide(input)) {
                Route.ON_DEVICE -> onDevice(safePrompt, route.second)
                Route.CLOUD -> cloud(safePrompt, mode)
                Route.OFFLINE_CACHE -> offlineAnswer(safePrompt, route.second)
                Route.BLOCKED -> AiAnswer(
                    text = blockedMessage(route.second),
                    receipt = RouteReceipt(
                        route = Route.BLOCKED,
                        model = "none",
                        verified = true,
                        reason = route.second,
                        inputChars = safePrompt.length,
                    ),
                )
            }
        }

    // ── paths ───────────────────────────────────────────────────────────────
    private suspend fun onDevice(prompt: String, reason: RouteReason): AiAnswer = runCatching {
        val text = OnDeviceInference.generate(prompt)
        AiAnswer(
            text = text,
            receipt = RouteReceipt(
                route = Route.ON_DEVICE,
                model = OnDeviceInference.MODEL_NAME,
                // Firebase AI Logic cannot prove serving location: say so.
                verified = false,
                reason = RouteReason.SERVING_LOCATION_ESTIMATED,
                inputChars = prompt.length,
                outputChars = text.length,
            ),
        )
    }.getOrElse {
        offlineAnswer(prompt, RouteReason.LOCAL_MODEL_UNAVAILABLE)
    }

    private suspend fun cloud(prompt: String, mode: AiMode): AiAnswer {
        val started = System.currentTimeMillis()
        val response = runCatching {
            firebase.askTutor(TutorRequest(prompt = prompt, mode = mode.name))
        }.getOrNull() ?: return offlineAnswer(prompt, RouteReason.OFFLINE_NETWORK)

        cloudBudgetRemaining = response.budgetRemaining
        return AiAnswer(
            text = response.text,
            receipt = RouteReceipt(
                route = Route.CLOUD,
                model = response.model,
                verified = response.verified,
                reason = runCatching { RouteReason.valueOf(response.reason.uppercase()) }
                    .getOrDefault(RouteReason.CLOUD_CONSENT_GRANTED),
                latencyMs = (System.currentTimeMillis() - started).toInt(),
                inputChars = prompt.length,
                outputChars = response.text.length,
            ),
        )
    }

    /**
     * The offline path is not a failure state: it answers from the bundled
     * curriculum, which is why the tutor still works in flight mode.
     */
    private fun offlineAnswer(prompt: String, reason: RouteReason): AiAnswer {
        val lesson = repository.courses
            .asSequence()
            .flatMap { course -> course.chapters.asSequence().flatMap { it.lessons.asSequence() } }
            .maxByOrNull { score(prompt, it.title + " " + it.summary + " " + it.content) }

        val text = if (lesson != null && score(prompt, lesson.title + " " + lesson.summary) > 0) {
            buildString {
                appendLine("From your offline library — ${lesson.title}")
                appendLine()
                appendLine(lesson.summary)
                appendLine()
                append(lesson.content.take(600).trimEnd())
                appendLine()
                appendLine()
                append("(No network call was made. Connect and switch to a cloud mode for a fresh answer.)")
            }
        } else {
            "You are offline and nothing in the bundled library matches this question closely. " +
                "Saved lessons, notes, quizzes and flashcards still work — the tutor will answer " +
                "again once you are back online."
        }

        return AiAnswer(
            text = text,
            receipt = RouteReceipt(
                route = Route.OFFLINE_CACHE,
                model = "offline-curriculum",
                verified = true,
                reason = if (reason == RouteReason.OFFLINE_NETWORK) reason else RouteReason.CACHED_ANSWER,
                inputChars = prompt.length,
                outputChars = text.length,
            ),
            fromCache = true,
        )
    }

    private fun blockedMessage(reason: RouteReason): String = when (reason) {
        RouteReason.CLOUD_CONSENT_DENIED ->
            "Cloud AI is off in your privacy settings, so this question was not sent anywhere. " +
                "Turn on \"Cloud AI\" in Privacy centre, or switch the tutor to Local only."
        RouteReason.POLICY_BLOCKED ->
            "On-device learning is turned off. AGNI needs it to run; you can close the app and " +
                "delete your data at any time from the Privacy centre."
        else -> "This request was blocked by policy."
    }

    private fun score(prompt: String, haystack: String): Int {
        val terms = prompt.lowercase().split(Regex("[^a-z0-9]+")).filter { it.length > 3 }.toSet()
        if (terms.isEmpty()) return 0
        val text = haystack.lowercase()
        return terms.count { text.contains(it) }
    }

    private fun onDeviceAvailable(): Boolean = runCatching { OnDeviceInference.isAvailable() }.getOrDefault(false)

    companion object {
        /** Cards due today, shown on the dashboard — a small SRS surface the UI reuses. */
        fun dueCount(states: List<dev.agni.core.SrsState>, nowMs: Long): Int =
            states.count { Srs.isDue(it, nowMs) }
    }
}

/**
 * The single place that talks to Firebase AI Logic's on-device mode.
 *
 * Pinned here so a future SDK change is a one-file change. The SDK version in
 * `gradle/libs.versions.toml` must be confirmed against the Firebase AI Logic
 * release notes at release time (docs/RELEASE.md, gate R4).
 */
@OptIn(PublicPreviewAPI::class)
internal object OnDeviceInference {
    const val MODEL_NAME: String = "gemini-nano-on-device"

    fun isAvailable(): Boolean = runCatching {
        val model = Firebase.ai(backend = GenerativeBackend.googleAI())
            .generativeModel(
                modelName = "gemini-3.8-flash",
                onDeviceConfig = OnDeviceConfig(mode = InferenceMode.ONLY_ON_DEVICE),
            )
        model != null
    }.getOrDefault(false)

    suspend fun generate(prompt: String): String {
        val model = Firebase.ai(backend = GenerativeBackend.googleAI())
            .generativeModel(
                modelName = "gemini-3.8-flash",
                onDeviceConfig = OnDeviceConfig(mode = InferenceMode.ONLY_ON_DEVICE),
            )
        return model.generateContent(prompt).text.orEmpty()
    }
}
