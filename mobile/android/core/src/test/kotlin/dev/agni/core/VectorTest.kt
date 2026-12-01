package dev.agni.core

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import kotlinx.serialization.json.double

/**
 * Replays the shared golden vectors (contracts/vectors) against the Kotlin core.
 * The same files are replayed by the Swift and JavaScript suites: if any port
 * drifts, exactly one of these three builds goes red.
 */
class VectorTest {
    private val json = Json { ignoreUnknownKeys = true }
    private val dir: File = File(System.getProperty("agni.vectors") ?: "../contracts/vectors")

    private fun vectors(name: String): JsonObject {
        val file = File(dir, "$name.json")
        assertTrue(file.exists(), "missing vector file ${file.absolutePath}")
        return json.parseToJsonElement(file.readText()).jsonObject
    }

    private fun JsonElement?.longOrNull(): Long? =
        if (this == null || this is JsonNull) null else this.jsonPrimitive.long

    private fun JsonElement?.intOrNull(): Int? =
        if (this == null || this is JsonNull) null else this.jsonPrimitive.int

    private fun JsonElement?.textOrNull(): String? =
        if (this == null || this is JsonNull) null else this.jsonPrimitive.content

    private fun srsOf(o: JsonObject): SrsState = SrsState(
        stability = o["stability"]!!.jsonPrimitive.double,
        difficulty = o["difficulty"]!!.jsonPrimitive.double,
        reps = o["reps"]!!.jsonPrimitive.int,
        lapses = o["lapses"]!!.jsonPrimitive.int,
        stateCode = o["state"]!!.jsonPrimitive.int,
        scheduledDays = o["scheduledDays"]!!.jsonPrimitive.int,
        lastReview = o["lastReview"].longOrNull(),
    )

    private fun assertCard(expected: JsonObject, actual: SrsState, label: String) {
        assertEquals(expected["stability"]!!.jsonPrimitive.double, actual.stability, 1e-9, "$label stability")
        assertEquals(expected["difficulty"]!!.jsonPrimitive.double, actual.difficulty, 1e-9, "$label difficulty")
        assertEquals(expected["reps"]!!.jsonPrimitive.int, actual.reps, "$label reps")
        assertEquals(expected["lapses"]!!.jsonPrimitive.int, actual.lapses, "$label lapses")
        assertEquals(expected["state"]!!.jsonPrimitive.int, actual.stateCode, "$label state")
        assertEquals(expected["scheduledDays"]!!.jsonPrimitive.int, actual.scheduledDays, "$label scheduledDays")
        assertEquals(expected["lastReview"].longOrNull(), actual.lastReview, "$label lastReview")
    }

    @Test
    fun `srs replays every review vector`() {
        val v = vectors("fsrs")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val actual = Srs.review(srsOf(c["card"]!!.jsonObject), Grade.fromCode(c["grade"]!!.jsonPrimitive.int), c["now"]!!.jsonPrimitive.long)
            assertCard(c["expected"]!!.jsonObject, actual, c["name"]!!.jsonPrimitive.content)
        }
    }

    @Test
    fun `srs four good reviews in sequence`() {
        val v = vectors("fsrs")
        var card = SrsState()
        v["sequence_good_x4"]!!.jsonArray.forEachIndexed { i, step ->
            card = Srs.review(card, Grade.GOOD, 1_760_000_000_000L + i * 3 * Srs.DAY_MS)
            assertCard(step.jsonObject["card"]!!.jsonObject, card, "seq$i")
        }
    }

    @Test
    fun `grading replays every marking vector`() {
        val v = vectors("grading")
        val questions = v["questions"]!!.jsonArray.map { q ->
            val o = q.jsonObject
            Question(
                id = o["id"]!!.jsonPrimitive.content,
                prompt = "",
                options = emptyList(),
                correctIndex = o["correctIndex"]!!.jsonPrimitive.int,
                explanation = "",
                marks = o["marks"]!!.jsonPrimitive.int,
                negativeMarks = o["negativeMarks"]!!.jsonPrimitive.int,
            )
        }
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val selected = c["selected"]!!.jsonArray.map { it.intOrNull() }
            val actual = Grading.grade(questions, selected)
            val e = c["expected"]!!.jsonObject
            val label = c["name"]!!.jsonPrimitive.content
            assertEquals(e["score"]!!.jsonPrimitive.int, actual.score, "$label score")
            assertEquals(e["totalMarks"]!!.jsonPrimitive.int, actual.totalMarks, "$label total")
            assertEquals(e["correctCount"]!!.jsonPrimitive.int, actual.correctCount, "$label correct")
            assertEquals(e["wrongCount"]!!.jsonPrimitive.int, actual.wrongCount, "$label wrong")
            assertEquals(e["skippedCount"]!!.jsonPrimitive.int, actual.skippedCount, "$label skipped")
            assertEquals(e["passed"]!!.jsonPrimitive.boolean, actual.passed, "$label passed")
            assertEquals(
                e["answers"]!!.jsonArray.map { it.jsonObject["questionId"]!!.jsonPrimitive.content },
                actual.answers.map { it.questionId },
                "$label answer order",
            )
        }
    }

    @Test
    fun `xp levels awards and streaks`() {
        val v = vectors("xp")
        for (case in v["level_cases"]!!.jsonArray) {
            val c = case.jsonObject
            assertEquals(c["level"]!!.jsonPrimitive.int, Xp.levelFor(c["xp"]!!.jsonPrimitive.int))
        }
        for (case in v["streak_cases"]!!.jsonArray) {
            val c = case.jsonObject
            val actual = Xp.updateStreak(
                c["last"].textOrNull(),
                c["today"]!!.jsonPrimitive.content,
                c["streak"]!!.jsonPrimitive.int,
            )
            val e = c["expected"]!!.jsonObject
            assertEquals(e["streak"]!!.jsonPrimitive.int, actual.streak, "${c["name"]} streak")
            assertEquals(e["changed"]!!.jsonPrimitive.boolean, actual.changed, "${c["name"]} changed")
            assertEquals(e["reset"]!!.jsonPrimitive.boolean, actual.reset, "${c["name"]} reset")
        }
        for (case in v["award_cases"]!!.jsonArray) {
            val c = case.jsonObject
            val e = c["expected"]!!.jsonObject
            val name = c["name"]!!.jsonPrimitive.content
            val earned = c["earnedToday"]!!.jsonPrimitive.int
            val award = when (c["event"]!!.jsonPrimitive.content) {
                "lesson_completed" -> Xp.awardLesson(earned, c["repeat"]?.let { if (it is JsonNull) false else it.jsonPrimitive.boolean } ?: false)
                "quiz_completed" -> Xp.awardQuiz(earned, c["perfect"]?.let { if (it is JsonNull) false else it.jsonPrimitive.boolean } ?: false)
                "flashcards_reviewed" -> Xp.awardFlashcards(earned, 5)
                "note_created" -> Xp.awardNote(earned)
                "tutor_question" -> Xp.awardTutor(earned)
                "doubt_accepted" -> Xp.awardDoubtAccepted(earned)
                "streak_day" -> Xp.awardStreakDay(earned, c["streak"].intOrNull() ?: 0)
                else -> error("unknown event in vector $name")
            }
            assertEquals(e["awarded"]!!.jsonPrimitive.int, award.awarded, "$name awarded")
            assertEquals(e["capped"]!!.jsonPrimitive.boolean, award.capped, "$name capped")
        }
    }

    @Test
    fun `outbox backoff and dead lettering`() {
        val v = vectors("outbox")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val tries = c["tries"]!!.jsonPrimitive.int
            assertEquals(c["delaySeconds"]!!.jsonPrimitive.int, OutboxPolicy.backoffSeconds(tries), "tries=$tries delay")
            assertEquals(c["nextAttemptAt"]!!.jsonPrimitive.long, OutboxPolicy.nextAttemptAt(tries, 1_760_000_000_000L))
            assertEquals(c["dead"]!!.jsonPrimitive.boolean, OutboxPolicy.isDead(tries), "tries=$tries dead")
        }
    }

    @Test
    fun `conflict resolution is deterministic`() {
        val v = vectors("conflict")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            fun env(o: JsonObject) = DocEnvelope(
                updatedAt = o["updatedAt"]!!.jsonPrimitive.content,
                deviceId = o["deviceId"]?.jsonPrimitive?.content ?: "",
            )
            val tomb = c["tombstone"]?.takeIf { it !is JsonNull }?.jsonObject
                ?.let { Tombstone(it["deletedAt"]!!.jsonPrimitive.content) }
            val actual = Conflict.resolve(env(c["local"]!!.jsonObject), env(c["remote"]!!.jsonObject), tomb)
            assertEquals(
                ConflictDecision.valueOf(c["expected"]!!.jsonPrimitive.content.uppercase()),
                actual,
                c["name"]!!.jsonPrimitive.content,
            )
        }
    }

    @Test
    fun `redaction covers every rule and is idempotent`() {
        val v = vectors("redaction")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val actual = Redact.redact(c["input"]!!.jsonPrimitive.content, c["keepUrls"]?.let { if (it is JsonNull) false else it.jsonPrimitive.boolean } ?: false)
            assertEquals(c["expected"]!!.jsonPrimitive.content, actual, c["name"]!!.jsonPrimitive.content)
        }
    }

    @Test
    fun `routing replays every hybrid decision`() {
        val v = vectors("routing")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val i = c["input"]!!.jsonObject
            val input = RoutingInput(
                mode = AiMode.valueOf(i["mode"]!!.jsonPrimitive.content),
                cloudConsent = i["cloudConsent"]!!.jsonPrimitive.boolean,
                coreConsent = i["coreConsent"]!!.jsonPrimitive.boolean,
                onDeviceReady = i["onDeviceReady"]!!.jsonPrimitive.boolean,
                online = i["online"]!!.jsonPrimitive.boolean,
                promptChars = i["promptChars"]!!.jsonPrimitive.int,
                localMaxChars = i["localMaxChars"]!!.jsonPrimitive.int,
                cloudBudgetRemaining = i["cloudBudgetRemaining"]!!.jsonPrimitive.int,
                forceOffline = i["forceOffline"]!!.jsonPrimitive.boolean,
            )
            val (route, reason) = Routing.decide(input)
            val e = c["expected"]!!.jsonObject
            assertEquals(e["route"]!!.jsonPrimitive.content, route.name.lowercase(), "${c["name"]} route")
            assertEquals(e["reason"]!!.jsonPrimitive.content, reason.name.lowercase(), "${c["name"]} reason")
            assertEquals(e["verified"]!!.jsonPrimitive.boolean, true, "${c["name"]} verified")
        }
    }

    @Test
    fun `consent gates each feature by purpose`() {
        val v = vectors("consent")
        for (case in v["cases"]!!.jsonArray) {
            val c = case.jsonObject
            val purposes = c["purposes"]!!.jsonObject.entries.associate { (k, value) ->
                ConsentPurpose.valueOf(k.uppercase()) to value.jsonPrimitive.boolean
            }
            val state = ConsentState(purposes)
            for ((feature, expected) in c["expected"]!!.jsonObject) {
                val f = when (feature) {
                    "app" -> Feature.APP
                    "cloud_ai" -> Feature.CLOUD_AI
                    "analytics_upload" -> Feature.ANALYTICS_UPLOAD
                    "crash_upload" -> Feature.CRASH_UPLOAD
                    "personalisation" -> Feature.PERSONALISATION
                    else -> error("unknown feature $feature")
                }
                assertEquals(expected.jsonPrimitive.boolean, Consent.canUse(f, state), "${c["name"]}.$feature")
            }
        }
    }
}
