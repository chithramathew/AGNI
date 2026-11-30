package com.example.data.model

import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class UserProfile(
    val id: String,
    val email: String,
    val name: String,
    val role: String, // "student" | "teacher"
    val passHash: String,
    val xp: Int = 0,
    val streak: Int = 0,
    val lastActiveDay: String? = null,
    val badges: List<String> = emptyList(),
    val createdAt: Long = 0L,
    val curriculum: List<String> = emptyList(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class Course(
    val id: String,
    val title: String,
    val subject: String,
    val emoji: String,
    val grad: String,
    val teacherId: String,
    val teacherName: String,
    val color0: String,
    val color1: String,
    val description: String,
    val lessons: List<String> = emptyList(),
    val quizIds: List<String> = emptyList(),
    val published: Boolean = true,
    val updatedAt: Long = 0L,
    val enrolled: List<String> = emptyList()
)

@JsonClass(generateAdapter = true)
data class LessonBlock(
    val kind: String, // "text" | "list" | "example" | "code" | "exploration" | "video"
    val label: String = "",
    val body: String = "",
    val title: String = "",
    val style: String = "ul",
    val items: List<String> = emptyList(),
    val prompt: String = "",
    val options: List<String> = emptyList(),
    val answer: Int = 0,
    val why: String = ""
)

@JsonClass(generateAdapter = true)
data class Lesson(
    val id: String,
    val courseId: String,
    val order: Int,
    val title: String,
    val durationMin: Int,
    val repo: String = "",
    val status: String = "",
    val license: String = "",
    val kind: String = "",
    val blocks: List<LessonBlock> = emptyList(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class QuizQuestion(
    val q: String,
    val opts: List<String>,
    val a: Int,
    val why: String
)

@JsonClass(generateAdapter = true)
data class Quiz(
    val id: String,
    val courseId: String,
    val title: String,
    val passScore: Int,
    val questions: List<QuizQuestion>,
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class CourseProgress(
    val id: String,
    val userId: String,
    val courseId: String,
    val completed: List<String> = emptyList(),
    val quizScores: Map<String, Int> = emptyMap(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class Conversation(
    val id: String,
    val participants: List<String>,
    val title: String,
    val kind: String, // "dm" | "group"
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class ChatMessage(
    val id: String,
    val convoId: String,
    val from: String,
    val text: String,
    val createdAt: Long,
    val status: String = "synced", // "pending" | "synced"
    val readBy: List<String> = emptyList(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class Assignment(
    val id: String,
    val courseId: String,
    val teacherId: String,
    val title: String,
    val due: Long,
    val instructions: String,
    val points: Int,
    val published: Boolean = true,
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class Submission(
    val id: String,
    val assignmentId: String,
    val studentId: String,
    val text: String,
    val status: String = "submitted", // "submitted" | "graded"
    val grade: Int? = null,
    val feedback: String? = null,
    val submittedAt: Long,
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class WhiteboardStroke(
    val tool: String, // "pen" | "eraser"
    val colorHex: String,
    val size: Float,
    val pts: List<Float>
)

@JsonClass(generateAdapter = true)
data class Whiteboard(
    val id: String,
    val ownerId: String,
    val title: String,
    val strokes: List<WhiteboardStroke> = emptyList(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class DoubtAnswer(
    val id: String,
    val authorId: String,
    val text: String,
    val createdAt: Long,
    val accepted: Boolean = false,
    val upvotes: List<String> = emptyList()
)

@JsonClass(generateAdapter = true)
data class Doubt(
    val id: String,
    val courseId: String,
    val authorId: String,
    val title: String,
    val body: String,
    val createdAt: Long,
    val status: String = "open", // "open" | "answered"
    val upvotes: List<String> = emptyList(),
    val views: Int = 0,
    val answers: List<DoubtAnswer> = emptyList(),
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class LiveClass(
    val id: String,
    val courseId: String,
    val teacherId: String,
    val title: String,
    val startsAt: Long,
    val durationMin: Int,
    val type: String = "live-call",
    val agenda: String,
    val attendees: List<String> = emptyList(),
    val status: String = "scheduled", // "scheduled" | "live" | "ended"
    val replayAvailable: Boolean = false,
    val updatedAt: Long = 0L
)

@JsonClass(generateAdapter = true)
data class StudyNote(
    val id: String,
    val courseId: String,
    val title: String,
    val kind: String, // "worksheet" | "summary" | "diagram"
    val pages: Int,
    val sizeKb: Int,
    val updatedAt: Long,
    val body: String
)

@JsonClass(generateAdapter = true)
data class ActivityEvent(
    val id: String,
    val ts: Long,
    val type: String, // "quiz" | "lesson" | "join" | "badge"
    val who: String,
    val text: String
)

@JsonClass(generateAdapter = true)
data class OutboxOp(
    val id: String,
    val col: String,
    val docId: String,
    val op: String = "set",
    val queuedAt: Long,
    val syncedAt: Long? = null,
    val status: String = "pending", // "pending" | "syncing" | "done"
    val tries: Int = 0,
    val meta: String = ""
)

data class CloudLogLine(
    val id: String,
    val ts: Long,
    val tag: String, // "ok" | "err" | "info" | "write"
    val msg: String
)

data class BadgeDef(
    val id: String,
    val emoji: String,
    val name: String,
    val desc: String
)

@JsonClass(generateAdapter = true)
data class CollaborativeNote(
    val id: String,
    val lessonId: String,
    val courseId: String,
    val authorId: String,
    val title: String,
    val content: String,
    val upvotes: List<String> = emptyList(),
    val highlighted: Boolean = false,
    val curatedBy: String? = null,
    val curatorNote: String = "",
    val createdAt: Long = 0L,
    val updatedAt: Long = 0L
)

data class StudyPartnerMessage(
    val id: String,
    val role: String, // "user" | "assistant"
    val text: String,
    val createdAt: Long = System.currentTimeMillis()
)

