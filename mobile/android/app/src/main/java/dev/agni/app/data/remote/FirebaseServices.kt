package dev.agni.app.data.remote

import android.content.Context
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.appCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.userProfileChangeRequest
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.functions.functions
import com.google.firebase.remoteconfig.FirebaseRemoteConfig
import com.google.firebase.remoteconfig.remoteConfigSettings
import dev.agni.app.BuildConfig
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

@Serializable
data class SyncOpDto(
    val opId: String,
    val collection: String,
    val docId: String,
    val kind: String,
    val payload: JsonElement? = null,
    val baseUpdatedAt: String? = null,
    val deviceId: String,
    val createdAt: String,
)

@Serializable
data class SyncResultDto(
    val opId: String,
    val status: String,
    val serverUpdatedAt: String? = null,
    val detail: String? = null,
)

@Serializable
data class SyncPushResponse(val results: List<SyncResultDto> = emptyList(), val serverTime: String? = null)

@Serializable
data class SyncPullResponse(
    val documents: Map<String, Map<String, JsonElement>> = emptyMap(),
    val tombstones: Map<String, Map<String, String>> = emptyMap(),
    val cursor: String? = null,
)

@Serializable
data class TutorRequest(
    val feature: String = "tutor",
    val prompt: String,
    val mode: String,
    val context: String? = null,
)

@Serializable
data class TutorResponse(
    val text: String,
    val model: String = "gemini-cloud",
    val route: String = "cloud",
    val verified: Boolean = true,
    val reason: String = "cloud_consent_granted",
    val latencyMs: Int = 0,
    val budgetRemaining: Int = 0,
)

@Serializable
data class Flags(
    val aiEnabled: Boolean = true,
    val aiHybridEnabled: Boolean = true,
    val aiLocalModelCategory: String = "PREVIEW_FAST",
    val localMaxChars: Int = 2000,
    val cloudDailyBudget: Int = 40,
    val policyVersion: String = "2026-12-01",
    val minSupportedVersion: Int = 1,
)

/**
 * Thin wrapper over the Firebase SDKs the app uses.
 *
 * App Check is installed in `AgniApplication` before anything else, so every
 * callable below carries an attestation token and the backend can reject
 * requests that did not come from this app. Analytics, Crashlytics and FCM are
 * deliberately absent: they start only after the matching consent is granted.
 */
class FirebaseServices(private val context: Context) {
    private val app: FirebaseApp? = FirebaseApp.getApps(context).firstOrNull() ?: FirebaseApp.initializeApp(context)
    private val auth: FirebaseAuth? by lazy { app?.let { FirebaseAuth.getInstance(it) } }
    private val functions: FirebaseFunctions? by lazy { app?.let { FirebaseFunctions.getInstance(it, "asia-south1") } }
    private val remoteConfig: FirebaseRemoteConfig? by lazy { app?.let { FirebaseRemoteConfig.getInstance(it) } }
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    val isConfigured: Boolean get() = app != null
    val currentUser: FirebaseUser? get() = auth?.currentUser
    val uid: String? get() = auth?.currentUser?.uid
    val isSignedIn: Boolean get() = auth?.currentUser != null

    fun initAppCheck() {
        if (app == null) return
        Firebase.appCheck.installAppCheckProviderFactory(
            if (BuildConfig.DEBUG) DebugAppCheckProviderFactory.getInstance()
            else PlayIntegrityAppCheckProviderFactory.getInstance(),
        )
    }

    /** Remote Config drives model budgets and limits; defaults keep the app usable offline. */
    suspend fun refreshFlags(): Flags {
        val remoteConfig = remoteConfig ?: return Flags()
        return runCatching {
        remoteConfig.setConfigSettingsAsync(
            remoteConfigSettings { minimumFetchIntervalInSeconds = if (BuildConfig.DEBUG) 0L else 3600L },
        )
        remoteConfig.setDefaultsAsync(
            mapOf(
                "ai_enabled" to true,
                "ai_hybrid_enabled" to true,
                "ai_local_model_category" to "PREVIEW_FAST",
                "ai_local_max_chars" to 2000L,
                "ai_cloud_daily_budget" to 40L,
                "policy_version" to "2026-12-01",
                "min_supported_version" to 1L,
            ),
        )
        remoteConfig.fetchAndActivate().await()
        Flags(
            aiEnabled = remoteConfig.getBoolean("ai_enabled"),
            aiHybridEnabled = remoteConfig.getBoolean("ai_hybrid_enabled"),
            aiLocalModelCategory = remoteConfig.getString("ai_local_model_category"),
            localMaxChars = remoteConfig.getLong("ai_local_max_chars").toInt(),
            cloudDailyBudget = remoteConfig.getLong("ai_cloud_daily_budget").toInt(),
            policyVersion = remoteConfig.getString("policy_version"),
            minSupportedVersion = remoteConfig.getLong("min_supported_version").toInt(),
        )
        }.getOrDefault(Flags())
    }

    // ── authentication ──────────────────────────────────────────────────────
    suspend fun signInWithEmail(email: String, password: String) {
        requireNotNull(auth) { "Firebase app is not configured." }.signInWithEmailAndPassword(email.trim(), password).await()
    }

    suspend fun signUpWithEmail(email: String, password: String, displayName: String) {
        val result = requireNotNull(auth) { "Firebase app is not configured." }.createUserWithEmailAndPassword(email.trim(), password).await()
        result.user?.updateProfile(userProfileChangeRequest { this.displayName = displayName })?.await()
    }

    suspend fun signInAnonymously() {
        requireNotNull(auth) { "Firebase app is not configured." }.signInAnonymously().await()
    }

    suspend fun signInWithGoogle(idToken: String) {
        requireNotNull(auth) { "Firebase app is not configured." }.signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)).await()
    }

    suspend fun sendPasswordReset(email: String) = requireNotNull(auth) { "Firebase app is not configured." }.sendPasswordResetEmail(email.trim()).await()

    fun signOut() { auth?.signOut() }

    /** Server-side erasure first (Firestore + Storage + Auth record), then the local record. */
    suspend fun deleteAccount() {
        callAs<Map<String, JsonElement>>("deleteAccount")
        auth?.currentUser?.delete()?.await()
    }

    // ── sync ────────────────────────────────────────────────────────────────
    suspend fun syncPush(ops: List<SyncOpDto>): SyncPushResponse = callAs(
        "syncPush",
        mapOf(
            "ops" to json.encodeToJsonElement(
                kotlinx.serialization.builtins.ListSerializer(SyncOpDto.serializer()),
                ops,
            ),
        ),
    )

    suspend fun syncPull(cursor: String? = null): SyncPullResponse = callAs("syncPull", mapOf("cursor" to cursor))

    // ── AI ──────────────────────────────────────────────────────────────────
    suspend fun askTutor(request: TutorRequest): TutorResponse =
        callAs("aiTutor", json.encodeToJsonElement(TutorRequest.serializer(), request))

    suspend fun exportCloud(): String =
        json.encodeToString(JsonElement.serializer(), callable("exportData", null))

    // ── callable plumbing ───────────────────────────────────────────────────
    private suspend fun callable(name: String, payload: Any?): JsonElement {
        val data: Any = payload?.let { toPlain(it) } ?: emptyMap<String, Any>()
        val response = requireNotNull(functions) { "Firebase app is not configured." }.getHttpsCallable(name).call(data).await()
        return toJsonElement(response.data)
    }

    private suspend inline fun <reified T> callAs(name: String, payload: Any? = null): T =
        json.decodeFromJsonElement(kotlinx.serialization.serializer(), callable(name, payload))

    /** Firebase callables only accept Maps/Lists/primitives — normalise DTOs into that shape. */
    private fun toPlain(value: Any?): Any = when (value) {
        null -> ""
        is String, is Boolean, is Number -> value
        is JsonPrimitive -> value.content
        is JsonObject -> value.mapValues { toPlain(it.value) }
        is JsonArray -> value.map { toPlain(it) }
        is Map<*, *> -> value.entries.associate { it.key.toString() to toPlain(it.value) }
        is List<*> -> value.map { toPlain(it) }
        else -> value.toString()
    }

    private fun toJsonElement(value: Any?): JsonElement = when (value) {
        null -> JsonNull
        is JsonElement -> value
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Int -> JsonPrimitive(value)
        is Long -> JsonPrimitive(value)
        is Double -> JsonPrimitive(value)
        is Float -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value)
        is Map<*, *> -> JsonObject(value.entries.associate { it.key.toString() to toJsonElement(it.value) })
        is List<*> -> JsonArray(value.map { toJsonElement(it) })
        else -> JsonPrimitive(value.toString())
    }
}
