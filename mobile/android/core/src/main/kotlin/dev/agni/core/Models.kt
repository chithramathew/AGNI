package dev.agni.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Schema version of the synced document contract (contracts/schema.json). */
public const val SCHEMA_VERSION: Int = 1

@Serializable
public enum class SrsCardState(public val code: Int) {
    @SerialName("0") NEW(0),
    @SerialName("1") LEARNING(1),
    @SerialName("2") REVIEW(2),
    @SerialName("3") RELEARNING(3);

    public companion object {
        public fun fromCode(code: Int): SrsCardState =
            entries.firstOrNull { it.code == code } ?: NEW
    }
}

@Serializable
public enum class Grade(public val code: Int) {
    @SerialName("1") AGAIN(1),
    @SerialName("2") HARD(2),
    @SerialName("3") GOOD(3),
    @SerialName("4") EASY(4);

    public companion object {
        public fun fromCode(code: Int): Grade =
            entries.firstOrNull { it.code == code } ?: GOOD
    }
}

/**
 * The scheduling state of one flashcard. Immutable: every review returns a new
 * value, which makes the outbox replay deterministic.
 */
@Serializable
public data class SrsState(
    public val stability: Double = 0.0,
    public val difficulty: Double = 0.0,
    public val reps: Int = 0,
    public val lapses: Int = 0,
    @SerialName("state") public val stateCode: Int = 0,
    public val scheduledDays: Int = 0,
    public val lastReview: Long? = null,
) {
    public val state: SrsCardState get() = SrsCardState.fromCode(stateCode)
    public val isNew: Boolean get() = stateCode == 0 || reps == 0
}

/** A graded answer for one quiz question. `selected == null` means skipped. */
@Serializable
public data class QuizAnswer(
    public val questionId: String,
    public val selected: Int? = null,
    public val correct: Boolean = false,
)

@Serializable
public data class QuizResult(
    public val score: Int,
    public val totalMarks: Int,
    public val correctCount: Int,
    public val wrongCount: Int,
    public val skippedCount: Int,
    public val passed: Boolean,
    public val answers: List<QuizAnswer>,
) {
    public val accuracyPct: Int
        get() {
            val total = correctCount + wrongCount + skippedCount
            return if (total == 0) 0 else (correctCount * 100) / total
        }
}

@Serializable
public data class XpAward(
    public val awarded: Int,
    public val capped: Boolean,
    public val cap: Int? = null,
    public val key: String,
)

@Serializable
public data class StreakUpdate(
    public val streak: Int,
    public val changed: Boolean,
    public val reset: Boolean,
)

@Serializable
public data class RouteReceipt(
    public val route: Route,
    public val model: String,
    public val verified: Boolean,
    public val reason: RouteReason,
    public val latencyMs: Int = 0,
    public val inputChars: Int = 0,
    public val outputChars: Int = 0,
)

@Serializable
public enum class Route {
    @SerialName("on_device") ON_DEVICE,
    @SerialName("cloud") CLOUD,
    @SerialName("offline_cache") OFFLINE_CACHE,
    @SerialName("blocked") BLOCKED,
}

@Serializable
public enum class RouteReason {
    @SerialName("local_model_ready") LOCAL_MODEL_READY,
    @SerialName("local_model_unavailable") LOCAL_MODEL_UNAVAILABLE,
    @SerialName("cloud_consent_granted") CLOUD_CONSENT_GRANTED,
    @SerialName("cloud_consent_denied") CLOUD_CONSENT_DENIED,
    @SerialName("offline_network") OFFLINE_NETWORK,
    @SerialName("budget_exhausted") BUDGET_EXHAUSTED,
    @SerialName("cached_answer") CACHED_ANSWER,
    @SerialName("user_forced_local") USER_FORCED_LOCAL,
    @SerialName("user_forced_cloud") USER_FORCED_CLOUD,
    @SerialName("policy_blocked") POLICY_BLOCKED,
    @SerialName("serving_location_estimated") SERVING_LOCATION_ESTIMATED,
}

@Serializable
public enum class AiMode {
    @SerialName("LOCAL_ONLY") LOCAL_ONLY,
    @SerialName("PREFER_LOCAL") PREFER_LOCAL,
    @SerialName("PREFER_CLOUD") PREFER_CLOUD,
    @SerialName("CLOUD_ONLY") CLOUD_ONLY,
}

@Serializable
public enum class ConsentPurpose {
    @SerialName("core_local") CORE_LOCAL,
    @SerialName("cloud_ai") CLOUD_AI,
    @SerialName("analytics") ANALYTICS,
    @SerialName("crash") CRASH,
    @SerialName("personalisation") PERSONALISATION,
}

@Serializable
public enum class ConsentAction {
    @SerialName("grant") GRANT,
    @SerialName("update") UPDATE,
    @SerialName("withdraw") WITHDRAW,
}

@Serializable
public enum class SyncCollection {
    @SerialName("progress") PROGRESS,
    @SerialName("attempts") ATTEMPTS,
    @SerialName("notes") NOTES,
    @SerialName("decks") DECKS,
    @SerialName("cards") CARDS,
    @SerialName("tutorMessages") TUTOR_MESSAGES,
    @SerialName("sessions") SESSIONS,
    @SerialName("usage") USAGE,
    @SerialName("consents") CONSENTS,
    @SerialName("doubts") DOUBTS,
}

@Serializable
public enum class OpKind { @SerialName("set") SET, @SerialName("delete") DELETE }

@Serializable
public enum class SyncStatus {
    @SerialName("applied") APPLIED,
    @SerialName("stale_ignored") STALE_IGNORED,
    @SerialName("conflict_server_won") CONFLICT_SERVER_WON,
    @SerialName("rejected") REJECTED,
    @SerialName("tombstoned") TOMBSTONED,
}
