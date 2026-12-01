package dev.agni.app.ai

import dev.agni.app.data.remote.FirebaseServices
import dev.agni.app.data.remote.Flags
import dev.agni.app.data.remote.TutorRequest
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelOption
import com.google.firebase.ai.OnDeviceModelStatus
import com.google.firebase.ai.type.GenerativeBackend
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
 * Short, single-turn tutoring uses Firebase AI Logic's hybrid SDK. It prefers
 * the on-device model and only permits automatic cloud fallback after the
 * learner granted cloud_ai consent. The SDK reports the actual inference source.
 * Multi-turn / advanced requests use the guarded callable, and the curriculum
 * remains the offline cache.
 *
 * The prompt is redacted before it leaves the device on every path, and cloud
 * calls require the `cloud_ai` consent — the router refuses otherwise.
 */
@OptIn(PublicPreviewAPI::class)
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

    suspend fun ask(prompt: String, mode: AiMode, consent: ConsentState, context: String? = null): AiAnswer =
        withContext(Dispatchers.IO) {
            val flags = flagsProvider()
            val safePrompt = Redact.redact(prompt)
            if (!flags.aiEnabled) {
                return@withContext offlineAnswer(safePrompt, RouteReason.POLICY_BLOCKED)
            }
            val online = onlineProvider()
            val cloudConsent = Consent.canUse(Feature.CLOUD_AI, consent)
            val cloudAllowed = cloudConsent && online && cloudBudgetRemaining > 0 && flags.aiEnabled
            val onDeviceReady = OnDeviceInference.isAvailable(flags.aiLocalModelCategory)
            val input = RoutingInput(
                mode = mode,
                cloudConsent = cloudConsent,
                coreConsent = Consent.canUse(Feature.APP, consent),
                onDeviceReady = onDeviceReady,
                online = online,
                promptChars = safePrompt.length,
                localMaxChars = flags.localMaxChars,
                cloudBudgetRemaining = cloudBudgetRemaining,
            )
            val (route, reason) = Routing.decide(input)
            val useHybrid = flags.aiEnabled && flags.aiHybridEnabled &&
                mode == AiMode.PREFER_LOCAL &&
                context.isNullOrBlank() &&
                safePrompt.length <= flags.localMaxChars &&
                (onDeviceReady || cloudAllowed)
            if (useHybrid) {
                hybrid(safePrompt, reason, cloudAllowed, flags.aiLocalModelCategory)
            } else when (route) {
                Route.ON_DEVICE -> onDevice(safePrompt, reason, flags.aiLocalModelCategory)
                Route.CLOUD -> cloud(safePrompt, mode, context)
                Route.OFFLINE_CACHE -> offlineAnswer(safePrompt, reason)
                Route.BLOCKED -> AiAnswer(
                    text = blockedMessage(reason),
                    receipt = RouteReceipt(
                        route = Route.BLOCKED,
                        model = "none",
                        verified = true,
                        reason = reason,
                        inputChars = safePrompt.length,
                    ),
                )
            }
        }

    // ── paths ───────────────────────────────────────────────────────────────
    private suspend fun onDevice(prompt: String, reason: RouteReason, category: String): AiAnswer = runCatching {
        val result = OnDeviceInference.generate(prompt, allowCloudFallback = false, category = category)
        val modelName = result.modelName
        AiAnswer(
            text = result.text,
            receipt = RouteReceipt(
                route = Route.ON_DEVICE,
                model = modelName,
                verified = true,
                reason = reason,
                inputChars = prompt.length,
                outputChars = result.text.length,
            ),
        )
    }.getOrElse {
        offlineAnswer(prompt, RouteReason.LOCAL_MODEL_UNAVAILABLE)
    }

    /** Single-turn hybrid tutor: cloud fallback is impossible without cloud_ai consent. */
    private suspend fun hybrid(
        prompt: String,
        reason: RouteReason,
        allowCloudFallback: Boolean,
        category: String,
    ): AiAnswer = runCatching {
        val started = System.currentTimeMillis()
        val result = OnDeviceInference.generate(prompt, allowCloudFallback, category)
        val route = if (result.source == InferenceSource.ON_DEVICE) Route.ON_DEVICE else Route.CLOUD
        if (route == Route.CLOUD) cloudBudgetRemaining = (cloudBudgetRemaining - 1).coerceAtLeast(0)
        AiAnswer(
            text = result.text,
            receipt = RouteReceipt(
                route = route,
                model = result.modelName,
                // The SDK returns the serving source on every hybrid response.
                verified = true,
                reason = if (route == Route.ON_DEVICE) reason else RouteReason.CLOUD_CONSENT_GRANTED,
                latencyMs = (System.currentTimeMillis() - started).toInt(),
                inputChars = prompt.length,
                outputChars = result.text.length,
            ),
        )
    }.getOrElse {
        offlineAnswer(prompt, if (allowCloudFallback) RouteReason.OFFLINE_NETWORK else RouteReason.LOCAL_MODEL_UNAVAILABLE)
    }

    private suspend fun cloud(prompt: String, mode: AiMode, context: String?): AiAnswer {
        val started = System.currentTimeMillis()
        val response = runCatching {
            firebase.askTutor(TutorRequest(prompt = prompt, mode = mode.name, context = context))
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
    private const val CLOUD_MODEL = "gemini-3.8-flash"

    data class Result(val text: String, val source: InferenceSource, val modelName: String)

    suspend fun isAvailable(category: String): Boolean = runCatching {
        model(InferenceMode.ONLY_ON_DEVICE, category).onDeviceExtension?.checkStatus() == OnDeviceModelStatus.AVAILABLE
    }.getOrDefault(false)

    suspend fun generate(prompt: String, allowCloudFallback: Boolean, category: String): Result {
        val model = model(
            if (allowCloudFallback) InferenceMode.PREFER_ON_DEVICE else InferenceMode.ONLY_ON_DEVICE,
            category,
        )
        val response = model.generateContent(prompt)
        val source = response.inferenceSource
        val actualModel = when (source) {
            InferenceSource.ON_DEVICE -> model.onDeviceExtension?.getModelName() ?: "Firebase AI Logic / $category"
            InferenceSource.IN_CLOUD -> response.modelVersion ?: CLOUD_MODEL
            else -> "Firebase AI Logic hybrid"
        }
        return Result(response.text.orEmpty(), source, actualModel)
    }

    private fun model(mode: InferenceMode, category: String) =
        Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = CLOUD_MODEL,
            onDeviceConfig = OnDeviceConfig(mode = mode, modelOption = modelOption(category)),
        )

    private fun modelOption(category: String): OnDeviceModelOption = when (category.uppercase()) {
        "PREVIEW" -> OnDeviceModelOption.PREVIEW
        "STABLE" -> OnDeviceModelOption.STABLE
        else -> OnDeviceModelOption.PREVIEW_FAST
    }
}
