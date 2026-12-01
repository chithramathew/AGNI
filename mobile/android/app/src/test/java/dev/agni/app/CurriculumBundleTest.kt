package dev.agni.app

import android.app.Application
import dev.agni.app.data.seed.CurriculumSource
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * Guards the shipped offline bundle: if a build drops the asset or the JSON
 * drifts from the contract, this fails before the app ever reaches a device.
 */
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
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
            assertTrue("course ${course.id} has no chapters", course.chapters.isNotEmpty())
            course.chapters.forEach { chapter ->
                assertEquals("chapter ${chapter.id} lesson count", 3, chapter.lessons.size)
                assertEquals("chapter ${chapter.id} question count", 5, chapter.quiz?.questions?.size ?: 0)
            }
        }
    }

    @Test
    fun `every question is answerable offline`() {
        source.courses.flatMap { it.chapters }.mapNotNull { it.quiz }.forEach { quiz ->
            quiz.questions.forEach { question ->
                assertEquals("question ${question.id} option count", 4, question.options.size)
                assertTrue("question ${question.id} correct index", question.correctIndex in 0..3)
                assertTrue("question ${question.id} explanation", question.explanation.isNotBlank())
                assertEquals("question ${question.id} marks", 3, question.marks)
                assertEquals("question ${question.id} negative marks", 1, question.negativeMarks)
            }
        }
    }

    @Test
    fun `lesson lookup works for every lesson`() {
        source.courses.forEach { course ->
            course.chapters.flatMap { it.lessons }.forEach { lesson ->
                assertNotNull("missing ${course.id}/${lesson.id}", source.lesson(course.id, lesson.id))
            }
        }
    }
}
