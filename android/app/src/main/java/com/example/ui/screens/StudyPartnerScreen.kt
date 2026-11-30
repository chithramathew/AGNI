package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.Course
import com.example.data.model.Lesson
import com.example.data.model.StudyPartnerMessage
import com.example.data.model.UserProfile
import com.example.data.repository.AgniSnapshot
import com.example.ui.StudyPartnerStatus
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtTime
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniBrandInk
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
import kotlin.math.roundToInt

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LessonStudyPartnerCard(
    lesson: Lesson,
    course: Course?,
    onOpenStudyPartner: (lessonId: String, initialPrompt: String?) -> Unit
) {
    AgniCard(
        borderColor = AgniPurple.copy(alpha = 0.45f),
        containerColor = AgniCard
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(AgniPurple.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Outlined.AutoAwesome,
                    contentDescription = "AI Study Partner",
                    tint = AgniPurple,
                    modifier = Modifier.size(20.dp)
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("AI Study Partner", style = MaterialTheme.typography.titleMedium, color = AgniText)
                    StatusPill("Hints mode", PillTone.Purple)
                }
                Text(
                    text = "Reads ${lesson.title.substringBefore(" — ")} and your ${course?.subject ?: "course"} quiz scores to guide you with hints & study tips.",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted
                )
            }
        }
        Spacer(Modifier.height(10.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AgniSecondaryButton(
                text = "💡 Hint on this lesson",
                onClick = {
                    onOpenStudyPartner(
                        lesson.id,
                        "Give me a guiding hint on the key concept and exploration prompt in this lesson without giving away the answer."
                    )
                },
                testTag = "lesson_ai_hint_button"
            )
            AgniSecondaryButton(
                text = "🎯 Personal study tips",
                onClick = {
                    onOpenStudyPartner(
                        lesson.id,
                        "Based on my lesson progress and quiz scores, what personalized study tips should I focus on next?"
                    )
                },
                testTag = "lesson_ai_tips_button"
            )
            AgniPrimaryButton(
                text = "Open Study Chat",
                onClick = { onOpenStudyPartner(lesson.id, null) },
                testTag = "lesson_open_ai_partner_button"
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StudyPartnerScreen(
    initialLessonId: String?,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    isOnline: Boolean,
    chatsBySession: Map<String, List<StudyPartnerMessage>>,
    status: StudyPartnerStatus,
    onBack: () -> Unit,
    onOpenLesson: (String) -> Unit,
    onSendMessage: (lessonId: String?, prompt: String) -> Unit,
    onClearError: () -> Unit,
    onResetSession: (lessonId: String?) -> Unit
) {
    var selectedLessonId by remember(initialLessonId) { mutableStateOf(initialLessonId) }
    var draft by remember { mutableStateOf("") }

    val lesson = selectedLessonId?.let { snapshot.lessons[it] }
    val course = lesson?.let { snapshot.courses[it.courseId] }
    val sessionKey = selectedLessonId ?: "general"
    val messages = chatsBySession[sessionKey].orEmpty()
    val isBusy = status is StudyPartnerStatus.Loading || status is StudyPartnerStatus.Streaming

    // Compute quick progress & quiz summary for transparent context display
    val enrolledIds = remember(currentUser.curriculum, snapshot.courses, currentUser.id) {
        if (currentUser.curriculum.isNotEmpty()) currentUser.curriculum
        else snapshot.courses.values.filter { it.enrolled.contains(currentUser.id) }.map { it.id }
    }
    val completedLessonsCount = remember(enrolledIds, snapshot.progress, currentUser.id) {
        enrolledIds.sumOf { cid ->
            snapshot.progress.values.firstOrNull { it.userId == currentUser.id && it.courseId == cid }?.completed?.size ?: 0
        }
    }
    val totalLessonsCount = remember(enrolledIds, snapshot.courses) {
        enrolledIds.sumOf { cid -> snapshot.courses[cid]?.lessons?.size ?: 0 }
    }
    val quizScores = remember(enrolledIds, snapshot.progress, currentUser.id) {
        enrolledIds.flatMap { cid ->
            snapshot.progress.values.firstOrNull { it.userId == currentUser.id && it.courseId == cid }?.quizScores?.values ?: emptyList()
        }
    }
    val avgQuiz = remember(quizScores) {
        if (quizScores.isNotEmpty()) "${quizScores.average().roundToInt()}%" else "—"
    }

    val enrolledLessons = remember(enrolledIds, snapshot.courses, snapshot.lessons) {
        enrolledIds.flatMap { cid ->
            snapshot.courses[cid]?.lessons?.mapNotNull { snapshot.lessons[it] }.orEmpty()
        }.ifEmpty { snapshot.lessons.values.sortedBy { it.order }.take(8) }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = onBack) {
                Text("← Back", color = AgniMuted)
            }
            Spacer(Modifier.weight(1f))
            if (messages.isNotEmpty()) {
                TextButton(
                    onClick = { onResetSession(selectedLessonId) },
                    modifier = Modifier.testTag("study_partner_reset_button")
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Refresh,
                        contentDescription = "Reset study chat",
                        tint = AgniMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(" New chat", color = AgniMuted)
                }
            }
        }

        // Context Header Card
        AgniCard(borderColor = AgniPurple.copy(alpha = 0.45f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("🤖", fontSize = 28.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text("AGNI AI Study Partner", style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text(
                        text = if (lesson != null) "Context: ${lesson.title}" else "Context: Your overall learning plan",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniBrand2,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                StatusPill("Socratic Hints", PillTone.Purple)
            }

            Spacer(Modifier.height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                StatusPill("Lessons $completedLessonsCount/$totalLessonsCount", PillTone.Blue)
                StatusPill("Quiz avg: $avgQuiz", if (quizScores.any { it < 70 }) PillTone.Amber else PillTone.Green)
                if (course != null) StatusPill("${course.emoji} ${course.subject}", PillTone.Gray)
            }

            Spacer(Modifier.height(10.dp))
            Text("Lesson context", style = MaterialTheme.typography.labelSmall, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = selectedLessonId == null,
                    onClick = { selectedLessonId = null },
                    label = { Text("All Progress") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniPurple.copy(alpha = 0.22f),
                        selectedLabelColor = AgniText
                    )
                )
                enrolledLessons.forEach { l ->
                    FilterChip(
                        selected = selectedLessonId == l.id,
                        onClick = { selectedLessonId = l.id },
                        label = { Text(l.title.substringBefore(" — "), maxLines = 1) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniPurple.copy(alpha = 0.22f),
                            selectedLabelColor = AgniText
                        )
                    )
                }
            }

            if (lesson != null) {
                Spacer(Modifier.height(4.dp))
                TextButton(onClick = { onOpenLesson(lesson.id) }) {
                    Text("Open lesson material →", color = AgniBrand2)
                }
            }
        }

        if (!isOnline) {
            AgniCard(
                borderColor = AgniRed.copy(alpha = 0.5f),
                containerColor = AgniRed.copy(alpha = 0.08f)
            ) {
                Text(
                    text = "Offline mode active — AI Study Partner requires connectivity to stream hints from Gemini. Your Collaborative Notes and lessons still work offline.",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniText
                )
            }
        }

        // Quick Prompts
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val quickPrompts = if (lesson != null) {
                listOf(
                    "💡 Hint on check question" to "Give me a step-by-step hint on the 'Check your understanding' question in this lesson without telling me the direct answer.",
                    "🎯 My study tips" to "Analyze my progress and quiz scores and give me personalized study tips for this course.",
                    "🧭 Explain simply" to "Explain the core concept of ${lesson.title.substringBefore(" — ")} with a clear mental model and tell me what to pay attention to when running it.",
                    "🧪 Quiz prep" to "Quiz me with 1 practice question based on this lesson and wait for my attempt before giving feedback."
                )
            } else {
                listOf(
                    "🎯 Personalized study plan" to "Review my lesson progress and quiz scores across all my courses and give me a prioritized study plan.",
                    "📉 Weak spot drill" to "Look at my lowest quiz scores or unfinished courses and give me targeted hints on how to improve.",
                    "🧭 Recommend next lesson" to "Which lesson should I tackle next based on my current progress and streak?"
                )
            }
            quickPrompts.forEach { (label, promptText) ->
                Surface(
                    onClick = { if (!isBusy) onSendMessage(selectedLessonId, promptText) },
                    shape = RoundedCornerShape(99.dp),
                    color = AgniCard2,
                    border = BorderStroke(1.dp, AgniLine2)
                ) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelMedium,
                        color = AgniBrand2,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                    )
                }
            }
        }

        // Chat Transcript Card
        AgniCard(borderColor = AgniLine2) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 240.dp, max = 420.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (messages.isEmpty() && status !is StudyPartnerStatus.Loading && status !is StudyPartnerStatus.Streaming) {
                    EmptyStateBox(
                        emoji = "🤖",
                        message = if (lesson != null) {
                            "Ask anything about “${lesson.title.substringBefore(" — ")}”.\nI'll give hints instead of direct answers and tailor study tips to your quiz scores."
                        } else {
                            "Ask for personalized study tips based on your progress and quiz scores, or pick a lesson above."
                        }
                    )
                } else {
                    messages.forEach { msg ->
                        StudyPartnerBubble(
                            isUser = msg.role == "user",
                            text = msg.text,
                            timeLabel = fmtTime(msg.createdAt)
                        )
                    }
                    when (status) {
                        is StudyPartnerStatus.Loading -> {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.padding(4.dp)
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    strokeWidth = 2.dp,
                                    color = AgniPurple
                                )
                                Text(
                                    text = "Reviewing lesson & your quiz scores…",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = AgniMuted
                                )
                            }
                        }
                        is StudyPartnerStatus.Streaming -> {
                            StudyPartnerBubble(
                                isUser = false,
                                text = status.partialText,
                                timeLabel = "streaming…",
                                isStreaming = true
                            )
                        }
                        else -> Unit
                    }
                }
            }

            if (status is StudyPartnerStatus.Error) {
                Spacer(Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AgniRed.copy(alpha = 0.12f),
                    border = BorderStroke(1.dp, AgniRed.copy(alpha = 0.5f)),
                    modifier = Modifier.fillMaxWidth().testTag("study_partner_error_banner")
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = status.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniText,
                            modifier = Modifier.weight(1f)
                        )
                        TextButton(onClick = onClearError) {
                            Text("Dismiss", color = AgniBrand2)
                        }
                    }
                }
            }

            Spacer(Modifier.height(12.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AgniTextField(
                    value = draft,
                    onValueChange = { draft = it },
                    label = "",
                    placeholder = "Ask for a hint, explanation, or study tip…",
                    modifier = Modifier.weight(1f).testTag("study_partner_input"),
                    onDone = {
                        if (!isBusy && draft.isNotBlank()) {
                            onSendMessage(selectedLessonId, draft)
                            draft = ""
                        }
                    }
                )
                IconButton(
                    onClick = {
                        if (!isBusy && draft.isNotBlank()) {
                            onSendMessage(selectedLessonId, draft)
                            draft = ""
                        }
                    },
                    enabled = !isBusy && draft.isNotBlank(),
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (!isBusy && draft.isNotBlank()) AgniBrand else AgniLine2)
                        .testTag("study_partner_send_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Send,
                        contentDescription = "Send to AI Study Partner",
                        tint = if (!isBusy && draft.isNotBlank()) AgniBrandInk else AgniFaint
                    )
                }
            }
        }
    }
}

@Composable
private fun StudyPartnerBubble(
    isUser: Boolean,
    text: String,
    timeLabel: String,
    isStreaming: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start
    ) {
        Surface(
            shape = RoundedCornerShape(
                topStart = 14.dp,
                topEnd = 14.dp,
                bottomStart = if (isUser) 14.dp else 4.dp,
                bottomEnd = if (isUser) 4.dp else 14.dp
            ),
            color = if (isUser) AgniBrand.copy(alpha = 0.2f) else AgniBg2,
            border = BorderStroke(
                1.dp,
                when {
                    isStreaming -> AgniPurple.copy(alpha = 0.6f)
                    isUser -> AgniBrand.copy(alpha = 0.45f)
                    else -> AgniLine
                }
            ),
            modifier = Modifier.widthIn(max = 320.dp)
        ) {
            Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)) {
                if (!isUser) {
                    Text(
                        text = "🤖 Study Partner",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = AgniPurple
                    )
                    Spacer(Modifier.height(3.dp))
                }
                Text(text, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = timeLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (isStreaming) AgniGreen else AgniFaint
                )
            }
        }
    }
}
