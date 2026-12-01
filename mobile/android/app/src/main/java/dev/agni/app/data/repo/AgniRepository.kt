package dev.agni.app.data.repo

import dev.agni.app.data.local.AgniDatabase
import dev.agni.app.data.local.DocumentEntity
import dev.agni.app.data.local.MetaEntity
import dev.agni.app.data.local.OutboxEntity
import dev.agni.app.data.local.commitDocument
import dev.agni.app.data.seed.CurriculumSource
import dev.agni.core.ConsentPurpose
import dev.agni.core.ConsentState
import dev.agni.core.Grade
import dev.agni.core.OutboxPolicy
import dev.agni.core.Question
import dev.agni.core.Srs
import dev.agni.core.SrsState
import dev.agni.core.StreakUpdate
import dev.agni.core.SyncCollection
import dev.agni.core.Xp
import java.time.Instant
import java.util.UUID
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject

@Serializable
data class ProgressDoc(
    val lessonId: String,
    val courseId: String,
    val completed: Boolean,
    val progressPct: Int,
    val updatedAt: String,
    val deviceId: String,
)

@Serializable
data class NoteDoc(
    val id: String,
    val title: String,
    val content: String,
    val summary: String? = null,
    val subject: String = "General",
    val tags: List<String> = emptyList(),
    val pinned: Boolean = false,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class AttemptDoc(
    val id: String,
    val quizId: String,
    val title: String,
    val score: Int,
    val totalMarks: Int,
    val correctCount: Int,
    val wrongCount: Int,
    val skippedCount: Int,
    val passed: Boolean,
    val answers: List<AnswerDoc>,
    val durationSec: Int = 0,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class AnswerDoc(val questionId: String, val selected: Int? = null, val correct: Boolean = false)

@Serializable
data class DeckDoc(
    val id: String,
    val title: String,
    val subject: String = "General",
    val source: String = "manual",
    val sourceRef: String? = null,
    val cardCount: Int = 0,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class CardDoc(
    val id: String,
    val deckId: String,
    val front: String,
    val back: String,
    val srs: SrsState,
    val dueAt: String,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class TutorMessageDoc(
    val id: String,
    val sessionId: String,
    val role: String,
    val content: String,
    val route: String = "none",
    val model: String = "",
    val verified: Boolean = true,
    val reason: String = "",
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class SessionDoc(
    val id: String,
    val type: String,
    val title: String,
    val detail: String = "",
    val xpEarned: Int,
    val route: String = "none",
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class ConsentDoc(
    val id: String,
    val policyVersion: String,
    val policyHash: String,
    val purposes: Map<String, Boolean>,
    val action: String,
    val appVersion: String,
    val createdAt: String,
)

/**
 * The offline-first repository: Room is the source of truth for reads, and every
 * write is committed together with an outbox entry so nothing is lost when the
 * app is killed or the network disappears mid-write.
 */
class AgniRepository(
    private val db: AgniDatabase,
    private val curriculum: CurriculumSource,
    val deviceId: String,
    private val clock: () -> Long = System::currentTimeMillis,
    private val appVersion: String = "1.0.0",
) {
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    val courses get() = curriculum.courses

    // ── progress ────────────────────────────────────────────────────────────
    fun progressFlow(): Flow<Map<String, ProgressDoc>> =
        db.documents().observe(SyncCollection.PROGRESS.wire()).map { docs ->
            docs.mapNotNull { doc -> runCatching { json.decodeFromString(ProgressDoc.serializer(), doc.json) }.getOrNull() }
                .associateBy { it.lessonId }
        }

    suspend fun markLesson(lessonId: String, courseId: String, pct: Int): XpOutcome {
        val now = Instant.ofEpochMilli(clock()).toString()
        val existing = db.documents().get(SyncCollection.PROGRESS.wire(), lessonId)
        val alreadyDone = existing?.let {
            runCatching { json.decodeFromString(ProgressDoc.serializer(), it.json) }.getOrNull()?.completed
        } ?: false
        val doc = ProgressDoc(lessonId, courseId, pct >= 100, pct.coerceIn(0, 100), now, deviceId)
        commit(SyncCollection.PROGRESS, lessonId, json.encodeToString(ProgressDoc.serializer(), doc), now)
        return if (pct >= 100) awardLesson(repeat = alreadyDone) else XpOutcome(0, "lesson_in_progress")
    }

    // ── xp / streak ─────────────────────────────────────────────────────────
    suspend fun xp(): Int = db.meta().get(KEY_XP)?.toIntOrNull() ?: 0
    suspend fun streak(): Int = db.meta().get(KEY_STREAK)?.toIntOrNull() ?: 0
    fun streakFlow(): Flow<Int> = db.meta().observe(KEY_STREAK).map { it?.toIntOrNull() ?: 0 }
    fun xpFlow(): Flow<Int> = db.meta().observe(KEY_XP).map { it?.toIntOrNull() ?: 0 }

    suspend fun awardLesson(repeat: Boolean): XpOutcome = award("lesson") {
        Xp.awardLesson(earnedTodayFor("lesson"), repeat)
    }

    suspend fun awardQuiz(perfect: Boolean): XpOutcome = award("quiz") {
        Xp.awardQuiz(earnedTodayFor("quiz"), perfect)
    }

    suspend fun awardFlashcards(cardsReviewed: Int): XpOutcome = award("flashcards") {
        Xp.awardFlashcards(earnedTodayFor("flashcards"), cardsReviewed)
    }

    suspend fun awardNote(): XpOutcome = award("note") { Xp.awardNote(earnedTodayFor("note")) }

    suspend fun awardTutor(): XpOutcome = award("tutor") { Xp.awardTutor(earnedTodayFor("tutor")) }

    /** Adds XP under the per-event daily cap and keeps the local streak in step. */
    private suspend fun award(bucket: String, compute: suspend () -> dev.agni.core.XpAward): XpOutcome {
        val award = compute()
        val today = todayKey()
        val earnedToday = db.meta().get("xpToday:$bucket:$today")?.toIntOrNull() ?: 0
        db.meta().put(MetaEntity("xpToday:$bucket:$today", (earnedToday + award.awarded).toString()))

        val total = xp() + award.awarded
        db.meta().put(MetaEntity(KEY_XP, total.toString()))

        val lastActive = db.meta().get(KEY_LAST_ACTIVE)
        val streak = streak()
        val update: StreakUpdate = Xp.updateStreak(lastActive, today, streak)
        db.meta().put(MetaEntity(KEY_STREAK, update.streak.toString()))
        db.meta().put(MetaEntity(KEY_LAST_ACTIVE, today))

        var bonus = 0
        if (update.changed) {
            val streakAward = Xp.awardStreakDay(0, update.streak)
            bonus = streakAward.awarded
            db.meta().put(MetaEntity(KEY_XP, (total + bonus).toString()))
        }
        return XpOutcome(award.awarded + bonus, award.key)
    }

    private suspend fun earnedTodayFor(bucket: String): Int =
        db.meta().get("xpToday:$bucket:${todayKey()}")?.toIntOrNull() ?: 0

    private fun todayKey(): String = java.time.LocalDate.now().toString()

    // ── notes ───────────────────────────────────────────────────────────────
    fun notesFlow(): Flow<List<NoteDoc>> =
        db.documents().observe(SyncCollection.NOTES.wire()).map { docs ->
            docs.mapNotNull { runCatching { json.decodeFromString(NoteDoc.serializer(), it.json) }.getOrNull() }
                .sortedByDescending { it.updatedAt }
        }

    suspend fun saveNote(id: String?, title: String, content: String, subject: String, tags: List<String>): NoteDoc {
        val now = Instant.ofEpochMilli(clock()).toString()
        val docId = id ?: UUID.randomUUID().toString()
        val existing = db.documents().get(SyncCollection.NOTES.wire(), docId)?.let {
            runCatching { json.decodeFromString(NoteDoc.serializer(), it.json) }.getOrNull()
        }
        val doc = NoteDoc(
            id = docId,
            title = title.ifBlank { "Untitled note" },
            content = content,
            summary = existing?.summary,
            subject = subject,
            tags = tags,
            pinned = existing?.pinned ?: false,
            createdAt = existing?.createdAt ?: now,
            updatedAt = now,
        )
        commit(SyncCollection.NOTES, docId, json.encodeToString(NoteDoc.serializer(), doc), now)
        if (existing == null) awardNote()
        return doc
    }

    suspend fun deleteNote(id: String) = softDelete(SyncCollection.NOTES, id)

    /** Persists a graded attempt (offline-first: it is just another document). */
    suspend fun recordAttempt(quizId: String, title: String, result: dev.agni.core.QuizResult, durationSec: Int = 0): AttemptDoc {
        val now = Instant.ofEpochMilli(clock()).toString()
        val doc = AttemptDoc(
            id = UUID.randomUUID().toString(), quizId = quizId, title = title,
            score = result.score, totalMarks = result.totalMarks, correctCount = result.correctCount,
            wrongCount = result.wrongCount, skippedCount = result.skippedCount, passed = result.passed,
            answers = result.answers.map { AnswerDoc(it.questionId, it.selected, it.correct) },
            durationSec = durationSec, createdAt = now, updatedAt = now,
        )
        commit(SyncCollection.ATTEMPTS, doc.id, json.encodeToString(AttemptDoc.serializer(), doc), now)
        return doc
    }

    fun attemptsFlow(): Flow<List<AttemptDoc>> =
        db.documents().observe(SyncCollection.ATTEMPTS.wire()).map { docs ->
            docs.mapNotNull { runCatching { json.decodeFromString(AttemptDoc.serializer(), it.json) }.getOrNull() }
                .sortedByDescending { it.createdAt }
        }

    // ── flashcards ──────────────────────────────────────────────────────────
    fun cardsFlow(): Flow<List<CardDoc>> =
        db.documents().observe(SyncCollection.CARDS.wire()).map { docs ->
            docs.mapNotNull { runCatching { json.decodeFromString(CardDoc.serializer(), it.json) }.getOrNull() }
        }

    fun decksFlow(): Flow<List<DeckDoc>> =
        db.documents().observe(SyncCollection.DECKS.wire()).map { docs ->
            docs.mapNotNull { runCatching { json.decodeFromString(DeckDoc.serializer(), it.json) }.getOrNull() }
        }

    suspend fun createDeck(title: String, subject: String): DeckDoc {
        val now = Instant.ofEpochMilli(clock()).toString()
        val deck = DeckDoc(UUID.randomUUID().toString(), title, subject, "manual", null, 0, now, now)
        commit(SyncCollection.DECKS, deck.id, json.encodeToString(DeckDoc.serializer(), deck), now)
        return deck
    }

    suspend fun addCard(deckId: String, front: String, back: String): CardDoc {
        val now = Instant.ofEpochMilli(clock()).toString()
        val state = SrsState()
        val card = CardDoc(
            id = UUID.randomUUID().toString(), deckId = deckId, front = front, back = back,
            srs = state, dueAt = Instant.ofEpochMilli(clock()).toString(), createdAt = now, updatedAt = now,
        )
        commit(SyncCollection.CARDS, card.id, json.encodeToString(CardDoc.serializer(), card), now)
        return card
    }

    /** Grades a card; the new schedule is computed locally, so this works offline. */
    suspend fun reviewCard(card: CardDoc, grade: Grade): CardDoc {
        val nowMs = clock()
        val next = Srs.review(card.srs, grade, nowMs)
        val now = Instant.ofEpochMilli(nowMs).toString()
        val updated = card.copy(srs = next, dueAt = Instant.ofEpochMilli(Srs.dueAt(next, nowMs)).toString(), updatedAt = now)
        commit(SyncCollection.CARDS, card.id, json.encodeToString(CardDoc.serializer(), updated), now)
        return updated
    }

    fun dueCards(): Flow<List<CardDoc>> = cardsFlow().map { cards ->
        val nowMs = clock()
        Srs.dueQueue(cards.map { it.id to it.srs }, nowMs)
            .mapNotNull { id -> cards.firstOrNull { it.id == id } }
    }

    // ── tutor journal ───────────────────────────────────────────────────────
    fun messagesFlow(sessionId: String): Flow<List<TutorMessageDoc>> =
        db.documents().observe(SyncCollection.TUTOR_MESSAGES.wire()).map { docs ->
            docs.mapNotNull { runCatching { json.decodeFromString(TutorMessageDoc.serializer(), it.json) }.getOrNull() }
                .filter { it.sessionId == sessionId }
                .sortedBy { it.createdAt }
        }

    suspend fun appendMessage(sessionId: String, role: String, content: String, route: String = "none",
                              model: String = "", verified: Boolean = true, reason: String = ""): TutorMessageDoc {
        val now = Instant.ofEpochMilli(clock()).toString()
        val doc = TutorMessageDoc(UUID.randomUUID().toString(), sessionId, role, content, route, model, verified, reason, now, now)
        commit(SyncCollection.TUTOR_MESSAGES, doc.id, json.encodeToString(TutorMessageDoc.serializer(), doc), now)
        return doc
    }

    // ── consent ─────────────────────────────────────────────────────────────
    suspend fun consent(): ConsentState {
        val raw = db.meta().get(KEY_CONSENT) ?: return ConsentState()
        return runCatching {
            val map = json.decodeFromString<Map<String, Boolean>>(raw)
            ConsentState(map.mapKeys { ConsentPurpose.valueOf(it.key.uppercase()) })
        }.getOrElse { ConsentState() }
    }

    fun consentFlow(): Flow<ConsentState> = db.meta().observe(KEY_CONSENT).map { raw ->
        if (raw == null) ConsentState() else runCatching {
            ConsentState(json.decodeFromString<Map<String, Boolean>>(raw)
                .mapKeys { ConsentPurpose.valueOf(it.key.uppercase()) })
        }.getOrElse { ConsentState() }
    }

    /** Records the consent decision locally *and* syncs the receipt (a legal record). */
    suspend fun setConsent(state: ConsentState, action: String, policyVersion: String, policyHash: String) {
        val wire = state.purposes.mapKeys { it.key.name.lowercase() }
        db.meta().put(MetaEntity(KEY_CONSENT, json.encodeToString(wire)))
        val now = Instant.ofEpochMilli(clock()).toString()
        val doc = ConsentDoc(
            id = UUID.randomUUID().toString(), policyVersion = policyVersion, policyHash = policyHash,
            purposes = wire, action = action, appVersion = appVersion, createdAt = now,
        )
        commit(SyncCollection.CONSENTS, doc.id, json.encodeToString(ConsentDoc.serializer(), doc), now)
    }

    // ── outbox ──────────────────────────────────────────────────────────────
    fun outboxFlow(): Flow<List<OutboxEntity>> = db.outbox().observeAll()
    fun pendingCount(): Flow<Int> = db.outbox().pendingCount()
    fun deadCount(): Flow<Int> = db.outbox().deadCount()

    suspend fun readyOps(now: Long = clock(), limit: Int = 50): List<OutboxEntity> =
        db.outbox().ready(now, limit)

    suspend fun onOpSucceeded(opId: String, collection: SyncCollection, docId: String) {
        db.outbox().remove(opId)
        db.documents().markClean(collection.wire(), docId)
    }

    suspend fun onOpFailed(op: OutboxEntity) {
        val policyEntry = dev.agni.core.OutboxEntry(
            opId = op.opId, collection = SyncCollection.valueOf(op.collection.uppercase().let {
                if (it == "TUTORMESSAGES") "TUTOR_MESSAGES" else it
            }), docId = op.docId, kind = dev.agni.core.OpKind.valueOf(op.kind.uppercase()),
            payloadJson = op.payloadJson, createdAt = op.createdAt, deviceId = op.deviceId,
            tries = op.tries, nextAttemptAt = op.nextAttemptAt, dead = op.dead,
        )
        val next = OutboxPolicy.onFailure(policyEntry, clock())
        db.outbox().put(op.copy(tries = next.tries, nextAttemptAt = next.nextAttemptAt, dead = next.dead))
    }

    suspend fun retryOp(op: OutboxEntity) = db.outbox().put(op.copy(tries = 0, dead = false, nextAttemptAt = 0))

    // ── data rights ─────────────────────────────────────────────────────────
    /** Full local export as one JSON document — the DPDP/GDPR access right. */
    suspend fun exportJson(): String {
        val exportedAt = Instant.ofEpochMilli(clock()).toString()
        val documents = SyncCollection.entries.associate { collection ->
            collection.wire() to db.documents().all(collection.wire()).map { json.parseToJsonElement(it.json) }
        }
        val xpValue = xp()
        val streakValue = streak()
        val consentValue = db.meta().get(KEY_CONSENT)?.let(json::parseToJsonElement) ?: JsonNull
        val payload = buildJsonObject {
            put("exportedAt", JsonPrimitive(exportedAt))
            put("schemaVersion", JsonPrimitive("1"))
            put("deviceId", JsonPrimitive(deviceId))
            documents.forEach { (collection, rows) -> put(collection, JsonArray(rows)) }
            put("meta", buildJsonObject {
                put("xp", JsonPrimitive(xpValue))
                put("streak", JsonPrimitive(streakValue))
                put("consent", consentValue)
            })
        }
        return payload.toString()
    }

    /** Wipes every local trace. Cloud deletion is a separate, server-side call. */
    suspend fun wipeLocal() {
        db.documents().wipe()
        db.outbox().wipe()
        db.meta().wipe()
    }

    // ── internals ───────────────────────────────────────────────────────────
    private suspend fun commit(collection: SyncCollection, docId: String, payload: String, updatedAt: String) {
        val doc = DocumentEntity(collection.wire(), docId, payload, updatedAt, deleted = false, dirty = true)
        val op = OutboxEntity(
            opId = UUID.randomUUID().toString(),
            collection = collection.wire(),
            docId = docId,
            kind = "set",
            payloadJson = payload,
            baseUpdatedAt = updatedAt,
            createdAt = clock(),
            deviceId = deviceId,
        )
        db.commitDocument(doc, op)
    }

    private suspend fun softDelete(collection: SyncCollection, docId: String) {
        val now = Instant.ofEpochMilli(clock()).toString()
        val existing = db.documents().get(collection.wire(), docId) ?: return
        db.documents().upsert(existing.copy(deleted = true, updatedAt = now, dirty = true))
        db.outbox().put(
            OutboxEntity(
                opId = UUID.randomUUID().toString(), collection = collection.wire(), docId = docId,
                kind = "delete", payloadJson = null, baseUpdatedAt = now, createdAt = clock(),
                deviceId = deviceId,
            ),
        )
    }

    fun questionFor(question: Question): Question = question

    companion object {
        const val KEY_XP = "xp"
        const val KEY_STREAK = "streak"
        const val KEY_LAST_ACTIVE = "lastActiveDate"
        const val KEY_CONSENT = "consent"
        const val POLICY_VERSION = "2026-12-01"
        const val POLICY_HASH = "sha256:policy-2026-12-01"
    }
}

data class XpOutcome(val awarded: Int, val reason: String)

/** SyncCollection ↔ Firestore collection name. */
fun SyncCollection.wire(): String = when (this) {
    SyncCollection.PROGRESS -> "progress"
    SyncCollection.ATTEMPTS -> "attempts"
    SyncCollection.NOTES -> "notes"
    SyncCollection.DECKS -> "decks"
    SyncCollection.CARDS -> "cards"
    SyncCollection.TUTOR_MESSAGES -> "tutorMessages"
    SyncCollection.SESSIONS -> "sessions"
    SyncCollection.USAGE -> "usage"
    SyncCollection.CONSENTS -> "consents"
    SyncCollection.DOUBTS -> "doubts"
}
