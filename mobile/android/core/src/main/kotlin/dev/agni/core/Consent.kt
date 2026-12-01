package dev.agni.core

/**
 * Purpose-wise consent (docs/ALGORITHMS.md §A8).
 *
 * DPDP Act 2023 (India) and GDPR both require purpose limitation, granular
 * choice, and withdrawal as easy as grant. `false` and "not asked" are the same
 * thing here: nothing optional is on until the learner turns it on.
 */
public data class ConsentState(
    public val purposes: Map<ConsentPurpose, Boolean> = emptyMap(),
) {
    public fun isGranted(purpose: ConsentPurpose): Boolean = purposes[purpose] == true

    public fun toMap(): Map<String, Boolean> = purposes.entries.associate { it.key.name to it.value }
}

public enum class Feature {
    APP, CLOUD_AI, ANALYTICS_UPLOAD, CRASH_UPLOAD, PERSONALISATION;

    public val requiredPurposes: List<ConsentPurpose>
        get() = when (this) {
            APP -> listOf(ConsentPurpose.CORE_LOCAL)
            CLOUD_AI -> listOf(ConsentPurpose.CORE_LOCAL, ConsentPurpose.CLOUD_AI)
            ANALYTICS_UPLOAD -> listOf(ConsentPurpose.CORE_LOCAL, ConsentPurpose.ANALYTICS)
            CRASH_UPLOAD -> listOf(ConsentPurpose.CORE_LOCAL, ConsentPurpose.CRASH)
            PERSONALISATION -> listOf(
                ConsentPurpose.CORE_LOCAL, ConsentPurpose.PERSONALISATION, ConsentPurpose.CLOUD_AI,
            )
        }
}

public object Consent {
    public fun canUse(feature: Feature, state: ConsentState): Boolean =
        feature.requiredPurposes.all { state.isGranted(it) }

    /**
     * Apply a change. Withdrawing `core_local` is a request to leave, not a
     * degraded mode, so every optional purpose collapses with it.
     */
    public fun apply(current: ConsentState, change: Map<ConsentPurpose, Boolean>): ConsentState {
        val next = current.purposes.toMutableMap()
        change.forEach { (purpose, granted) -> next[purpose] = granted }
        if (next[ConsentPurpose.CORE_LOCAL] != true) {
            ConsentPurpose.entries.filter { it != ConsentPurpose.CORE_LOCAL }
                .forEach { next[it] = false }
        }
        return ConsentState(next)
    }

    /** Purposes that just moved granted → denied; their local queues must be purged. */
    public fun purgedOnWithdraw(before: ConsentState, after: ConsentState): List<ConsentPurpose> =
        ConsentPurpose.entries.filter { purpose ->
            purpose != ConsentPurpose.CORE_LOCAL &&
                before.isGranted(purpose) && !after.isGranted(purpose)
        }

    public fun summary(state: ConsentState): String = ConsentPurpose.entries.joinToString(", ") {
        "${it.name.lowercase()}=${if (state.isGranted(it)) "on" else "off"}"
    }
}
