package dev.agni.core

/** Persistent write queue policy (docs/ALGORITHMS.md §A4). */
public object OutboxPolicy {
    public const val MAX_TRIES: Int = 8
    public const val MAX_DELAY_SECONDS: Int = 600
    public const val BASE_DELAY_SECONDS: Int = 20

    public fun backoffSeconds(tries: Int): Int {
        if (tries <= 0) return 0
        val raw = BASE_DELAY_SECONDS.toDouble() * Math.pow(2.0, (tries - 1).toDouble())
        return minOf(raw.toInt(), MAX_DELAY_SECONDS)
    }

    public fun nextAttemptAt(tries: Int, nowMs: Long): Long = nowMs + backoffSeconds(tries) * 1000L

    public fun isDead(tries: Int): Boolean = tries >= MAX_TRIES

    public fun isReady(op: OutboxEntry, nowMs: Long): Boolean = !op.dead && op.nextAttemptAt <= nowMs

    public fun onFailure(op: OutboxEntry, nowMs: Long): OutboxEntry {
        val tries = op.tries + 1
        return op.copy(tries = tries, nextAttemptAt = nextAttemptAt(tries, nowMs), dead = isDead(tries))
    }

    /** Manual retry from the Sync console: clears the dead-letter flag. */
    public fun manualRetry(op: OutboxEntry, nowMs: Long): OutboxEntry =
        op.copy(tries = 0, dead = false, nextAttemptAt = nowMs)

    public fun readyQueue(ops: List<OutboxEntry>, nowMs: Long): List<OutboxEntry> =
        ops.filter { isReady(it, nowMs) }.sortedBy { it.createdAt }
}

/** One queued write. The payload is a JSON object kept opaque to the core. */
public data class OutboxEntry(
    public val opId: String,
    public val collection: SyncCollection,
    public val docId: String,
    public val kind: OpKind,
    public val payloadJson: String?,
    public val baseUpdatedAt: String? = null,
    public val createdAt: Long,
    public val deviceId: String,
    public val tries: Int = 0,
    public val nextAttemptAt: Long = 0L,
    public val dead: Boolean = false,
)
