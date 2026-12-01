package dev.agni.app.work

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import dev.agni.app.AgniApplication
import dev.agni.app.data.remote.SyncOpDto
import dev.agni.app.data.repo.wire
import java.time.Instant
import java.util.concurrent.TimeUnit
import kotlinx.serialization.json.Json

/**
 * Flushes the outbox in the background. WorkManager is the only scheduler used:
 * it survives process death, respects Doze, and backs off on its own — the
 * in-app retry policy still decides which ops are eligible.
 */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val app = applicationContext as AgniApplication
        val repo = app.repository
        val firebase = app.firebase

        if (!firebase.isSignedIn) return Result.success()
        val ops = repo.readyOps()
        if (ops.isEmpty()) return Result.success()

        val payload = ops.map { op ->
            SyncOpDto(
                opId = op.opId,
                collection = op.collection,
                docId = op.docId,
                kind = op.kind,
                payload = op.payloadJson?.let { runCatching { Json.parseToJsonElement(it) }.getOrNull() },
                baseUpdatedAt = op.baseUpdatedAt,
                deviceId = op.deviceId,
                createdAt = Instant.ofEpochMilli(op.createdAt).toString(),
            )
        }

        return runCatching {
            val response = firebase.syncPush(payload)
            response.results.forEach { result ->
                val op = ops.firstOrNull { it.opId == result.opId } ?: return@forEach
                when (result.status) {
                    "applied", "stale_ignored", "conflict_server_won", "tombstoned" ->
                        dev.agni.core.SyncCollection.entries.firstOrNull { it.wire() == op.collection }
                            ?.let { collection -> repo.onOpSucceeded(op.opId, collection, op.docId) }
                    else -> repo.onOpFailed(op)
                }
            }
            Result.success()
        }.getOrElse {
            ops.forEach { repo.onOpFailed(it) }
            Result.retry()
        }
    }

    companion object {
        private const val UNIQUE_NAME = "agni-sync"

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork(UNIQUE_NAME, ExistingPeriodicWorkPolicy.KEEP, request)
        }
    }
}
