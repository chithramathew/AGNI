package com.example.data.ai

import android.util.Log
import com.example.data.model.Course
import com.example.data.model.Lesson
import com.example.data.model.StudyPartnerMessage
import com.example.data.model.UserProfile
import com.example.data.repository.AgniRepository
import com.example.data.repository.AgniSnapshot
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Content
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.withTimeout
import kotlin.math.roundToInt

private const val TAG = "StudyPartnerService"
private const val DEFAULT_CLOUD_MODEL = "gemini-4-hydrogen"
private const val INFERENCE_TIMEOUT_MS = 60_000L

private val SYSTEM_INSTRUCTIONS = """
    You are AGNI Study Partner, a supportive, Socratic AI tutor embedded inside AGNI EDU.
    Rules you MUST follow on every turn:
    1. NEVER give direct answers to quiz questions, exploration check-your-understanding prompts, or assignment deliverables.
    2. When a learner asks for an answer or gets stuck, provide progressive hints: point to the relevant section/command/concept in the current lesson, ask a guiding question, or narrow down why common distractors fail—without naming the final answer letter/option directly.
    3. Ground explanations accurately in the CURRENT LESSON CONTENT provided in the context (including repo name, license ground rules, terminal commands, and concepts). Do not invent features or commands that contradict the lesson.
    4. When giving study tips or planning advice, personalize it explicitly using the learner's PROGRESS & QUIZ SCORES summary provided in the context (celebrate strengths, call out specific quizzes below 70% or incomplete lessons, and recommend concrete next actions).
    5. Keep responses concise, structured with short bullets when helpful, and encouraging.
""".trimIndent()

class StudyPartnerService {

    /**
     * Single-turn hybrid helper (Gemini Nano 4 PREFER_ON_DEVICE + cloud fallback)
     * for quick lesson summaries, concept explanations, and practice prompts.
     */
    suspend fun generateQuickAssist(
        lessonTitle: String,
        lessonBody: String,
        taskPrompt: String
    ): HybridAssistResult {
        val clippedBody = lessonBody.take(2500)
        val prompt = """
            Lesson: $lessonTitle
            Excerpt:
            $clippedBody

            Request: $taskPrompt
        """.trimIndent()
        return HybridInferenceRouter.generateSingleTurn(prompt)
    }

    private val model by lazy {
        Firebase.ai(useLimitedUseAppCheckTokens = true).generativeModel(
            modelName = RemoteConfigManager.flags.value.cloudModel.ifBlank { DEFAULT_CLOUD_MODEL },
            generationConfig = generationConfig {
                temperature = 0.5f
            },
            systemInstruction = content {
                text(SYSTEM_INSTRUCTIONS)
            }
        )
    }

    fun streamResponse(
        user: UserProfile,
        lesson: Lesson?,
        course: Course?,
        snapshot: AgniSnapshot,
        priorHistory: List<StudyPartnerMessage>,
        userMessage: String
    ): Flow<String> = flow {
        val studyContext = StudyPartnerContextBuilder.buildContext(
            user = user,
            lesson = lesson,
            course = course,
            snapshot = snapshot
        )

        val chatHistory = mutableListOf<Content>()
        chatHistory += content("user") {
            text(
                "Here is my live AGNI EDU study context for this session. Use it for hints and personalized study tips:\n\n$studyContext"
            )
        }
        chatHistory += content("model") {
            text(
                "Got it! I have your current lesson content, progress, and quiz scores in mind. I will guide you with hints rather than direct answers and tailor study tips to your progress. What would you like to explore?"
            )
        }

        priorHistory.takeLast(12).forEach { msg ->
            val role = if (msg.role == "user") "user" else "model"
            chatHistory += content(role) { text(msg.text) }
        }

        val chat = model.startChat(history = chatHistory)
        val accumulated = StringBuilder()

        try {
            withTimeout(INFERENCE_TIMEOUT_MS) {
                chat.sendMessageStream(userMessage).collect { chunk ->
                    val piece = chunk.text.orEmpty()
                    if (piece.isNotEmpty()) {
                        accumulated.append(piece)
                        emit(accumulated.toString())
                    }
                }
            }
            if (accumulated.isBlank()) {
                throw IllegalStateException("Study Partner returned an empty response. Please try again.")
            }
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Study Partner inference timed out after ${INFERENCE_TIMEOUT_MS}ms", e)
            throw e
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Firebase AI Study Partner failed", e)
            throw e
        }
    }
}

object StudyPartnerContextBuilder {
    fun buildContext(
        user: UserProfile,
        lesson: Lesson?,
        course: Course?,
        snapshot: AgniSnapshot
    ): String {
        val sb = StringBuilder()

        // 1. Learner Profile & Progress Summary
        val level = AgniRepository.level(user.xp)
        sb.appendLine("=== LEARNER PROFILE ===")
        sb.appendLine("Name: ${user.name} (${user.role})")
        sb.appendLine("Level: $level | XP: ${user.xp} | Streak: ${user.streak} days | Badges: ${user.badges.size}/${AgniRepository.BADGES.size}")

        val enrolledIds = if (user.curriculum.isNotEmpty()) {
            user.curriculum
        } else {
            snapshot.courses.values.filter { it.enrolled.contains(user.id) }.map { it.id }
        }

        val allQuizScores = mutableListOf<String>()
        val weakTopics = mutableListOf<String>()
        val nextUpLessons = mutableListOf<String>()

        sb.appendLine()
        sb.appendLine("=== COURSE PROGRESS & QUIZ SCORES ===")
        if (enrolledIds.isEmpty()) {
            sb.appendLine("No enrolled courses recorded yet.")
        } else {
            enrolledIds.forEach { cid ->
                val cs = snapshot.courses[cid] ?: return@forEach
                val pr = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == cid }
                val doneCount = pr?.completed?.size ?: 0
                val totalCount = cs.lessons.size
                val remaining = cs.lessons.mapNotNull { snapshot.lessons[it] }
                    .sortedBy { it.order }
                    .filter { pr?.completed?.contains(it.id) != true }
                if (remaining.isNotEmpty()) {
                    nextUpLessons += "${cs.title}: ${remaining.first().title}"
                }

                val scoresText = if (cs.quizIds.isEmpty()) {
                    "no quizzes in this course"
                } else {
                    cs.quizIds.joinToString("; ") { qid ->
                        val quiz = snapshot.quizzes[qid]
                        val score = pr?.quizScores?.get(qid)
                        val label = quiz?.title ?: qid
                        val passMark = quiz?.passScore ?: 70
                        if (score != null) {
                            allQuizScores += "$label: $score% (pass $passMark%)"
                            if (score < passMark) {
                                weakTopics += "$label ($score% < $passMark% in ${cs.title})"
                            }
                            "$label = $score%"
                        } else {
                            allQuizScores += "$label: not attempted"
                            "$label = not attempted"
                        }
                    }
                }
                sb.appendLine("- ${cs.title}: $doneCount/$totalCount lessons completed | Quizzes: $scoresText")
            }
        }

        val numericScores = enrolledIds.flatMap { cid ->
            snapshot.progress.values
                .firstOrNull { it.userId == user.id && it.courseId == cid }
                ?.quizScores?.values ?: emptyList()
        }
        val avgScore = if (numericScores.isNotEmpty()) "${numericScores.average().roundToInt()}%" else "N/A"
        sb.appendLine("Overall Quiz Average: $avgScore")
        if (weakTopics.isNotEmpty()) {
            sb.appendLine("Weak Spots (< pass mark): ${weakTopics.joinToString(", ")}")
        }
        if (nextUpLessons.isNotEmpty()) {
            sb.appendLine("Recommended Next Lessons: ${nextUpLessons.take(3).joinToString(" | ")}")
        }

        // 2. Current Lesson Content (with exploration answers redacted)
        sb.appendLine()
        sb.appendLine("=== CURRENT LESSON CONTENT ===")
        if (lesson == null) {
            sb.appendLine("No specific lesson selected; answer general ecosystem study questions and offer personalized study plan tips.")
        } else {
            val activeCourse = course ?: snapshot.courses[lesson.courseId]
            val lessonProgress = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == lesson.courseId }
            val completedThis = lessonProgress?.completed?.contains(lesson.id) == true
            sb.appendLine("Course: ${activeCourse?.title ?: lesson.courseId} (${activeCourse?.subject ?: ""})")
            sb.appendLine("Lesson: ${lesson.title} (~${lesson.durationMin} min) | Completed by learner: $completedThis")
            if (lesson.repo.isNotBlank()) {
                sb.appendLine("Repo: ${lesson.repo} | Status: ${lesson.status} | License: ${lesson.license} | Type: ${lesson.kind}")
            }
            lesson.blocks.forEachIndexed { idx, block ->
                when (block.kind) {
                    "text" -> {
                        sb.appendLine("[Section ${idx + 1} - ${block.label.ifBlank { "Concept" }}]: ${block.body}")
                    }
                    "list" -> {
                        sb.appendLine("[List ${idx + 1} - ${block.label}]: ${block.items.joinToString(" ; ")}")
                    }
                    "code" -> {
                        sb.appendLine("[Terminal Commands - ${block.label}]:\n${block.body}")
                    }
                    "example" -> {
                        sb.appendLine("[Worked Example - ${block.title}]: ${block.body}")
                    }
                    "exploration" -> {
                        val opts = block.options.mapIndexed { optIdx, text -> "${'A' + optIdx}) $text" }.joinToString(" | ")
                        sb.appendLine("[Interactive Check Prompt (DO NOT REVEAL THE ANSWER)]: ${block.prompt} | Choices: $opts | Concept rationale for giving hints: ${block.why}")
                    }
                }
            }

            // Include topic names of course quizzes (never answer keys) so the tutor can prep the learner
            val courseQuizzes = activeCourse?.quizIds?.mapNotNull { snapshot.quizzes[it] }.orEmpty()
            if (courseQuizzes.isNotEmpty()) {
                sb.appendLine()
                sb.appendLine("=== COURSE QUIZ TOPICS (NEVER REVEAL ANSWERS) ===")
                courseQuizzes.forEach { q ->
                    val score = lessonProgress?.quizScores?.get(q.id)
                    sb.appendLine("Quiz '${q.title}' (pass ${q.passScore}%, learner best: ${score?.let { "$it%" } ?: "not taken"}):")
                    q.questions.forEachIndexed { qIdx, qq ->
                        sb.appendLine("  Q${qIdx + 1}: ${qq.q}")
                    }
                }
            }
        }

        return sb.toString()
    }
}
