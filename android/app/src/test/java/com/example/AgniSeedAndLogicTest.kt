package com.example

import com.example.data.ai.StudyPartnerContextBuilder
import com.example.data.repository.AgniRepository
import com.example.data.repository.AgniSnapshot
import com.example.data.seed.AgniSeedData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AgniSeedAndLogicTest {
    @Test
    fun seedDataContains20EcosystemSourcesAcross6Courses() {
        val bundle = AgniSeedData.create(1_700_000_000_000L)
        assertEquals(6, bundle.courses.size)
        assertEquals(20, bundle.lessons.size)
        assertTrue(bundle.lessons.all { it.repo.isNotBlank() })
        assertEquals(6, bundle.quizzes.size)
        assertEquals(5, bundle.users.size)
        assertTrue(bundle.collabNotes.isNotEmpty())
        assertTrue(bundle.collabNotes.any { it.highlighted && it.curatorNote.isNotBlank() })

        val benchCourse = bundle.courses.first { it.id == "crs_bench" }
        assertTrue(benchCourse.quizIds.isEmpty())
        assertEquals(listOf("les_cx"), benchCourse.lessons)
    }

    @Test
    fun passwordHashingAndLevelMathWork() {
        val h1 = AgniSeedData.hashPassword("demo123")
        val h2 = AgniSeedData.hashPassword("demo123")
        assertEquals(h1, h2)
        assertTrue(h1.startsWith("h"))

        assertEquals(1, AgniRepository.level(0))
        assertEquals(3, AgniRepository.level(320))
        assertEquals(10, AgniRepository.BADGES.size)
    }

    @Test
    fun studyPartnerContextIncludesLessonProgressAndQuizScoresWithoutLeakingAnswerKeys() {
        val bundle = AgniSeedData.create(1_700_000_000_000L)
        val snap = AgniSnapshot(
            initialized = true,
            users = bundle.users.associateBy { it.id },
            courses = bundle.courses.associateBy { it.id },
            lessons = bundle.lessons.associateBy { it.id },
            quizzes = bundle.quizzes.associateBy { it.id },
            progress = bundle.progress.associateBy { it.id },
            collabNotes = bundle.collabNotes.associateBy { it.id }
        )
        val ada = snap.users["usr_s1"]!!
        val lesson = snap.lessons["les_ot"]!!
        val course = snap.courses[lesson.courseId]!!

        val context = StudyPartnerContextBuilder.buildContext(ada, lesson, course, snap)
        assertTrue(context.contains("Ada Okafor"))
        assertTrue(context.contains("80%"))
        assertTrue(context.contains("OpenTutor"))
        assertTrue(context.contains("DO NOT REVEAL THE ANSWER"))
        assertFalse(context.contains("Correct index"))
    }
}

