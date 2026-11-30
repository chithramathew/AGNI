package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.LessonBlock
import com.example.data.model.UserProfile
import com.example.data.repository.AgniSnapshot
import com.example.ui.ExplorationAnswer
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniProgressBar
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.RepoMetaBar
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.TerminalCodeBlock
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniCard
import com.example.ui.theme.AgniCard2
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniGreen
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniLine2
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniPurple
import com.example.ui.theme.AgniRed
import com.example.ui.theme.AgniSky
import com.example.ui.theme.AgniText

@Composable
fun LessonPlayerScreen(
    lessonId: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    explorations: Map<String, ExplorationAnswer>,
    onBackToCourse: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onAnswerExploration: (String, Int, Int, Int) -> Unit,
    onCompleteLesson: (String) -> Unit,
    onFinishCourse: (String) -> Unit,
    onOpenStudyPartner: (lessonId: String, initialPrompt: String?) -> Unit,
    onCreateCollabNote: (lessonId: String, title: String, content: String) -> Unit,
    onEditCollabNote: (noteId: String, title: String, content: String) -> Unit,
    onToggleUpvoteCollabNote: (noteId: String) -> Unit,
    onCurateCollabNote: (noteId: String, highlighted: Boolean, curatorNote: String) -> Unit,
    onDeleteCollabNote: (noteId: String) -> Unit,
    onOpenCurationDashboard: (courseId: String, lessonId: String) -> Unit
) {
    val currentUserId = currentUser.id
    val lesson = snapshot.lessons[lessonId]
    if (lesson == null) {
        EmptyStateBox("📖", "Lesson not found.")
        return
    }
    val course = snapshot.courses[lesson.courseId]
    val lessons = remember(course?.lessons, snapshot.lessons) {
        course?.lessons?.mapNotNull { snapshot.lessons[it] }?.sortedBy { it.order } ?: listOf(lesson)
    }
    val idx = lessons.indexOfFirst { it.id == lesson.id }
    val prev = lessons.getOrNull(idx - 1)
    val next = lessons.getOrNull(idx + 1)
    val pr = snapshot.progress.values.firstOrNull { it.userId == currentUserId && it.courseId == lesson.courseId }
    val isDone = pr?.completed?.contains(lesson.id) == true
    val xpGain = 20 + lesson.blocks.count { it.kind == "exploration" } * 5

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            TextButton(onClick = { onBackToCourse(lesson.courseId) }) {
                Text("← ${course?.title ?: "Course"}", color = AgniMuted, maxLines = 1)
            }
            Spacer(Modifier.weight(1f))
            StatusPill("Lesson ${idx + 1} of ${lessons.size}", PillTone.Amber)
            StatusPill("~${lesson.durationMin} min", PillTone.Gray)
        }

        AgniCard(borderColor = AgniLine2) {
            Text(lesson.title, style = MaterialTheme.typography.headlineSmall, color = AgniText)
            Spacer(Modifier.height(4.dp))
            Text(
                text = "${course?.title ?: ""} · ${course?.teacherName ?: ""}",
                style = MaterialTheme.typography.bodySmall,
                color = AgniFaint
            )
            if (lesson.repo.isNotBlank()) {
                Spacer(Modifier.height(12.dp))
                RepoMetaBar(
                    repo = lesson.repo,
                    status = lesson.status,
                    license = lesson.license,
                    kind = lesson.kind
                )
            }
            Spacer(Modifier.height(14.dp))
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                lesson.blocks.forEachIndexed { blockIdx, block ->
                    LessonBlockView(
                        block = block,
                        explorationAnswer = explorations["${lesson.id}_$blockIdx"],
                        onAnswerExploration = { picked ->
                            onAnswerExploration(lesson.id, blockIdx, picked, block.answer)
                        }
                    )
                }
            }
        }

        AgniCard {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    if (isDone) {
                        StatusPill("✓ completed", PillTone.Green)
                    } else {
                        AgniPrimaryButton(
                            text = "Mark complete +$xpGain XP",
                            onClick = { onCompleteLesson(lesson.id) },
                            modifier = Modifier.fillMaxWidth(),
                            testTag = "complete_lesson_button"
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (prev != null) {
                        AgniSecondaryButton(
                            text = "← Previous",
                            onClick = { onOpenLesson(prev.id) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (next != null) {
                        AgniSecondaryButton(
                            text = "Next lesson →",
                            onClick = { onOpenLesson(next.id) },
                            modifier = Modifier.weight(1f)
                        )
                    } else {
                        AgniSecondaryButton(
                            text = "Finish course 🏁",
                            onClick = { onFinishCourse(lesson.courseId) },
                            modifier = Modifier.weight(1f),
                            testTag = "finish_course_button"
                        )
                    }
                }
            }
        }

        LessonStudyPartnerCard(
            lesson = lesson,
            course = course,
            onOpenStudyPartner = onOpenStudyPartner
        )

        LessonCollaborativeNotesSection(
            lessonId = lesson.id,
            snapshot = snapshot,
            currentUser = currentUser,
            onCreateNote = onCreateCollabNote,
            onEditNote = onEditCollabNote,
            onToggleUpvote = onToggleUpvoteCollabNote,
            onCurateNote = onCurateCollabNote,
            onDeleteNote = onDeleteCollabNote,
            onOpenCurationDashboard = onOpenCurationDashboard
        )
    }
}

@Composable
private fun LessonBlockView(
    block: LessonBlock,
    explorationAnswer: ExplorationAnswer?,
    onAnswerExploration: (Int) -> Unit
) {
    when (block.kind) {
        "text" -> Column {
            if (block.label.isNotBlank()) {
                Text(
                    text = block.label.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = AgniBrand2
                )
                Spacer(Modifier.height(6.dp))
            }
            Text(block.body, style = MaterialTheme.typography.bodyLarge, color = AgniText)
        }
        "list" -> Column {
            if (block.label.isNotBlank()) {
                Text(
                    text = block.label.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = AgniBrand2
                )
                Spacer(Modifier.height(6.dp))
            }
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                block.items.forEachIndexed { idx, item ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = if (block.style == "ol") "${idx + 1}." else "•",
                            color = AgniBrand2,
                            fontWeight = FontWeight.Bold
                        )
                        Text(item, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                    }
                }
            }
        }
        "code" -> TerminalCodeBlock(
            code = block.body,
            label = block.label.ifBlank { "Run it" }
        )
        "example" -> Column {
            Text(
                text = (block.label.ifBlank { "WORKED EXAMPLE" }).uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = AgniBrand2
            )
            Spacer(Modifier.height(6.dp))
            AgniCard(containerColor = AgniBg2, contentPadding = 14.dp) {
                if (block.title.isNotBlank()) {
                    Text(block.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                    Spacer(Modifier.height(4.dp))
                }
                Text(block.body, style = MaterialTheme.typography.bodyMedium, color = AgniMuted)
            }
        }
        "exploration" -> Column {
            Text(
                text = (block.label.ifBlank { "TRY IT YOURSELF" }).uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = AgniBrand2
            )
            Spacer(Modifier.height(6.dp))
            AgniCard(
                containerColor = AgniBg2,
                borderColor = AgniPurple.copy(alpha = 0.4f),
                contentPadding = 14.dp
            ) {
                Text("🧭 ${block.prompt}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                Spacer(Modifier.height(10.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    block.options.forEachIndexed { j, opt ->
                        val answered = explorationAnswer != null
                        val isPicked = explorationAnswer?.pickedIndex == j
                        val isCorrectOpt = j == block.answer
                        val borderCol = when {
                            answered && isCorrectOpt -> AgniGreen
                            answered && isPicked && !isCorrectOpt -> AgniRed
                            else -> AgniLine
                        }
                        val bgCol = when {
                            answered && isCorrectOpt -> AgniGreen.copy(alpha = 0.14f)
                            answered && isPicked && !isCorrectOpt -> AgniRed.copy(alpha = 0.12f)
                            else -> AgniCard
                        }
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable(enabled = !answered) { onAnswerExploration(j) },
                            shape = RoundedCornerShape(10.dp),
                            color = bgCol,
                            border = BorderStroke(1.dp, borderCol)
                        ) {
                            Text(
                                text = "${('A' + j)}. $opt",
                                style = MaterialTheme.typography.bodyMedium,
                                color = AgniText,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }
                if (explorationAnswer != null) {
                    Spacer(Modifier.height(10.dp))
                    AgniCard(containerColor = AgniCard, contentPadding = 10.dp) {
                        val prefix = if (explorationAnswer.isCorrect) "✅ Correct! " else "💡 Not quite. "
                        Text(prefix + block.why, style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun QuizPlayerScreen(
    quizId: String,
    snapshot: AgniSnapshot,
    onBackToCourse: (String) -> Unit,
    onSubmitQuiz: (String, List<Int?>) -> Unit
) {
    val quiz = snapshot.quizzes[quizId]
    if (quiz == null) {
        EmptyStateBox("🎯", "Quiz not found.")
        return
    }
    val course = snapshot.courses[quiz.courseId]
    val answers = remember(quizId) {
        mutableStateListOf<Int?>().apply { repeat(quiz.questions.size) { add(null) } }
    }
    var current by remember(quizId) { mutableIntStateOf(0) }
    val q = quiz.questions[current]
    val picked = answers[current]

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = { onBackToCourse(quiz.courseId) }) {
                Text("← ${course?.title ?: "Course"}", color = AgniMuted)
            }
            Spacer(Modifier.weight(1f))
            Text(
                text = "Question ${current + 1} / ${quiz.questions.size}",
                style = MaterialTheme.typography.labelMedium,
                color = AgniMuted
            )
        }

        AgniCard(borderColor = AgniLine2) {
            AgniProgressBar(
                progress = (current + 1f) / quiz.questions.size,
                tone = PillTone.Blue
            )
            Spacer(Modifier.height(16.dp))
            Text(q.q, style = MaterialTheme.typography.titleLarge, color = AgniText)
            Spacer(Modifier.height(14.dp))
            Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                q.opts.forEachIndexed { j, opt ->
                    val sel = picked == j
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(11.dp))
                            .clickable { answers[current] = j }
                            .testTag("quiz_opt_$j"),
                        shape = RoundedCornerShape(11.dp),
                        color = if (sel) AgniSky.copy(alpha = 0.14f) else AgniBg2,
                        border = BorderStroke(1.5.dp, if (sel) AgniSky else AgniLine)
                    ) {
                        Row(
                            modifier = Modifier.padding(13.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(RoundedCornerShape(7.dp))
                                    .background(if (sel) AgniSky else AgniCard2),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "${'A' + j}",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    color = if (sel) AgniBg2 else AgniText
                                )
                            }
                            Text(opt, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                        }
                    }
                }
            }
            Spacer(Modifier.height(18.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AgniSecondaryButton(
                    text = "← Back",
                    onClick = { if (current > 0) current-- },
                    enabled = current > 0
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = "${answers.count { it != null }}/${quiz.questions.size}",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniFaint
                )
                if (current < quiz.questions.lastIndex) {
                    AgniPrimaryButton(
                        text = "Next →",
                        onClick = { current++ },
                        enabled = picked != null,
                        testTag = "quiz_next_button"
                    )
                } else {
                    AgniPrimaryButton(
                        text = "Submit quiz ✓",
                        onClick = { onSubmitQuiz(quiz.id, answers.toList()) },
                        enabled = answers.none { it == null },
                        testTag = "quiz_submit_button"
                    )
                }
            }
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            quiz.questions.indices.forEach { j ->
                Surface(
                    onClick = { current = j },
                    shape = RoundedCornerShape(99.dp),
                    color = if (answers[j] != null) AgniGreen.copy(alpha = 0.16f) else AgniCard2,
                    border = BorderStroke(1.dp, if (j == current) AgniBrand else AgniLine)
                ) {
                    Text(
                        text = "${j + 1}",
                        style = MaterialTheme.typography.labelMedium,
                        color = if (answers[j] != null) AgniGreen else AgniMuted,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun QuizResultScreen(
    quizId: String,
    score: Int,
    correct: Int,
    total: Int,
    answers: List<Int?>,
    snapshot: AgniSnapshot,
    onRetake: (String) -> Unit,
    onBackToCourse: (String) -> Unit
) {
    val quiz = snapshot.quizzes[quizId]
    if (quiz == null) {
        EmptyStateBox("🎯", "Quiz result not found.")
        return
    }
    val passed = score >= quiz.passScore

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(borderColor = if (passed) AgniGreen.copy(alpha = 0.5f) else AgniBrand.copy(alpha = 0.5f)) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(if (passed) "🎉" else "💪", fontSize = 48.sp)
                Spacer(Modifier.height(8.dp))
                Text("$score%", style = MaterialTheme.typography.displaySmall, color = AgniText)
                Text(
                    text = if (passed) "Passed!" else "Not quite — try again!",
                    style = MaterialTheme.typography.titleMedium,
                    color = if (passed) AgniGreen else AgniBrand2
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "$correct of $total correct · pass mark ${quiz.passScore}% · +${10 + correct * 5} XP earned",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    AgniSecondaryButton("Retake quiz", onClick = { onRetake(quiz.id) })
                    AgniPrimaryButton("Back to course", onClick = { onBackToCourse(quiz.courseId) })
                }
            }
        }

        SectionHeader("Review answers")
        quiz.questions.forEachIndexed { idx, q ->
            val mine = answers.getOrNull(idx)
            val ok = mine == q.a
            AgniCard(containerColor = AgniBg2) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(if (ok) "✅" else "❌", fontSize = 18.sp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text("${idx + 1}. ${q.q}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                        Spacer(Modifier.height(4.dp))
                        val mineText = mine?.let { q.opts.getOrNull(it) } ?: "—"
                        Text(
                            text = "Your answer: $mineText" + if (!ok) " · Correct: ${q.opts[q.a]}" else "",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (ok) AgniGreen else AgniRed
                        )
                        Spacer(Modifier.height(4.dp))
                        Text("💡 ${q.why}", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    }
                }
            }
        }
    }
}
