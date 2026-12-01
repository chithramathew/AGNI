package dev.agni.core

/** Outcome of reconciling one document. */
public enum class ConflictDecision { LOCAL_WINS, REMOTE_WINS, TOMBSTONED }

/** Document envelope used for conflict resolution. Timestamps are ISO-8601 UTC ms. */
public data class DocEnvelope(
    public val updatedAt: String,
    public val deviceId: String = "",
    public val opId: String = "",
)

public data class Tombstone(public val deletedAt: String)

/**
 * Deterministic last-write-wins with tombstones (docs/ALGORITHMS.md §A5).
 * The client applies the same rule as `syncPush`, so the UI can predict the
 * result offline instead of guessing after the fact.
 */
public object Conflict {
    public fun resolve(
        local: DocEnvelope,
        remote: DocEnvelope,
        tombstone: Tombstone? = null,
    ): ConflictDecision {
        if (tombstone != null && tombstone.deletedAt >= remote.updatedAt) return ConflictDecision.TOMBSTONED
        if (local.updatedAt > remote.updatedAt) return ConflictDecision.LOCAL_WINS
        if (local.updatedAt == remote.updatedAt) {
            if (local.deviceId != remote.deviceId) {
                return if (local.deviceId > remote.deviceId) ConflictDecision.LOCAL_WINS
                else ConflictDecision.REMOTE_WINS
            }
            return if (local.opId >= remote.opId) ConflictDecision.LOCAL_WINS else ConflictDecision.REMOTE_WINS
        }
        return ConflictDecision.REMOTE_WINS
    }
}
