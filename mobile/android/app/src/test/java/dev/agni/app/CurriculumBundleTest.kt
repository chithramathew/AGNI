package dev.agni.app

import dev.agni.app.data.seed.CurriculumSource
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/**
 * Guards the shipped offline bundle: if a build drops the asset or the JSON
 * drifts from the contract, this fails before the app ever reaches a device.
 */
@RunWith(RobolectricTestRunner::class)
class CurriculumBundleTest {

    private val source = CurriculumSource(RuntimeEnvironment.getApplication())

    @Test
    fun `bundle ships every course`() {
        assertEquals(4, source.courses.size)
        assertEquals(listOf("mth", "sci", "cod", "jee"), source.courses.map { it.id })
    }

    @Test
    fun `bundle ships the documented content counts`() {
        assertEquals(36, source.lessonCount)
        assertEquals(60, source.questionCount)
        source.courses.forEach { course ->
            assertTrue(course.chapters.isNotEmpty(), "course ${course.id} has no chapters")
            course.chapters.forEach { chapter ->
                assertEquals(3, chapter.lessons.size, "chapter ${chapter.id} lesson count")
                assertEquals(5, chapter.quiz?.questions?.size ?: 0, "chapter ${chapter.id} question count")
            }
        }
    }

    @Test
    fun `every question is answerable offline`() {
        source.courses.flatMap { it.chapters }.mapNotNull { it.quiz }.forEach { quiz ->
            quiz.questions.forEach { question ->
                assertEquals(4, question.options.size, "question ${question.id} option count")
                assertTrue(question.correctIndex in 0..3, "question ${question.id} correct index")
                assertTrue(question.explanation.isNotBlank(), "question ${question.id} explanation")
                assertEquals(3, question.marks)
                assertEquals(1, question.negativeMarks)
            }
        }
    }

    @Test
    fun `lesson lookup works for every lesson`() {
        source.courses.forEach { course ->
            course.chapters.flatMap { it.lessons }.forEach { lesson ->
                assertNotNull(source.lesson(course.id, lesson.id), "missing ${course.id}/${lesson.id}")
            }
        }
    }
}
