package dev.agni.app.data.seed

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** The offline curriculum bundle shipped in assets (contracts/seed/curriculum.json). */
@Serializable
data class CurriculumBundle(
    val version: Int,
    val generatedFrom: String = "",
    val courses: List<Course>,
)

@Serializable
data class Course(
    val id: String,
    val title: String,
    val subject: String = "",
    val gradeRange: String = "",
    val track: String = "",
    val description: String = "",
    val icon: String = "",
    val chapters: List<Chapter> = emptyList(),
)

@Serializable
data class Chapter(
    val id: String,
    val title: String,
    val description: String = "",
    val order: Int = 0,
    val lessons: List<Lesson> = emptyList(),
    val quiz: Quiz? = null,
)

@Serializable
data class Lesson(
    val id: String,
    val title: String,
    val summary: String = "",
    val content: String = "",
    val order: Int = 0,
)

@Serializable
data class Quiz(
    val id: String,
    val title: String,
    val description: String = "",
    val durationMin: Int = 10,
    val questions: List<QuestionDto> = emptyList(),
)

@Serializable
data class QuestionDto(
    val id: String,
    val prompt: String,
    val options: List<String> = emptyList(),
    val correctIndex: Int,
    val explanation: String = "",
    val marks: Int = 3,
    val negativeMarks: Int = 1,
)

/**
 * Loads the bundle once at startup. It is read-only and shipped in the APK, so
 * every lesson and quiz works in flight mode with no network at all.
 */
class CurriculumSource(private val context: Context) {
    private val json = Json { ignoreUnknownKeys = true }

    val bundle: CurriculumBundle by lazy {
        context.assets.open("curriculum.json").bufferedReader().use { reader ->
            json.decodeFromString(CurriculumBundle.serializer(), reader.readText())
        }
    }

    val courses: List<Course> get() = bundle.courses

    fun course(id: String): Course? = courses.firstOrNull { it.id == id }

    fun lesson(courseId: String, lessonId: String): Pair<Course, Lesson>? {
        val course = course(courseId) ?: return null
        val lesson = course.chapters.flatMap { it.lessons }.firstOrNull { it.id == lessonId } ?: return null
        return course to lesson
    }

    fun quiz(quizId: String): Quiz? = courses.asSequence()
        .flatMap { it.chapters.asSequence() }
        .mapNotNull { it.quiz }
        .firstOrNull { it.id == quizId }

    val lessonCount: Int get() = courses.sumOf { c -> c.chapters.sumOf { it.lessons.size } }
    val questionCount: Int get() = courses.sumOf { c -> c.chapters.sumOf { ch -> ch.quiz?.questions?.size ?: 0 } }
}
