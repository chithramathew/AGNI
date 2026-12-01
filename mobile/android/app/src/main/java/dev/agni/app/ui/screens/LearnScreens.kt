package dev.agni.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.AgniCard
import dev.agni.app.ui.components.Divider
import dev.agni.app.ui.components.EmptyState
import dev.agni.app.ui.components.ProgressBar
import dev.agni.app.ui.components.SectionTitle
import dev.agni.app.ui.components.StatPill
import dev.agni.app.ui.theme.Ember
import dev.agni.app.ui.theme.EmberSoft
import dev.agni.app.ui.theme.Sage
import dev.agni.core.Xp

@Composable
fun DashboardScreen(
    vm: AgniViewModel,
    onOpenCourse: (String) -> Unit,
    onOpenSettings: () -> Unit,
    onOpenTutor: () -> Unit,
) {
    val xp by vm.xp.collectAsState()
    val streak by vm.streak.collectAsState()
    val progress by vm.progress.collectAsState()
    val due by vm.dueCards.collectAsState()
    val pct by vm.completionPct.collectAsState()

    LazyColumn(Modifier.fillMaxSize(), contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Namaste 👋", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text("Your learning today", style = MaterialTheme.typography.displaySmall)
                }
                IconButton(onClick = onOpenSettings) {
                    Icon(Icons.Filled.Settings, contentDescription = "Settings")
                }
            }
            Spacer(Modifier.height(16.dp))
        }

        item {
            Box(
                Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.linearGradient(listOf(Ember.copy(alpha = 0.22f), EmberSoft.copy(alpha = 0.10f))),
                        RoundedCornerShape(22.dp),
                    )
                    .padding(18.dp),
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    StatPill("Level ${Xp.levelFor(xp)}", xp.toString())
                    StatPill("Streak", "$streak d")
                    StatPill("Due cards", due.size.toString())
                    StatPill("Course", "$pct%")
                }
            }
            Spacer(Modifier.height(10.dp))
            ProgressBar(Xp.progressToNextLevel(xp).times(100).toInt())
            Spacer(Modifier.height(4.dp))
            Text(
                "${Xp.xpForLevel(Xp.levelFor(xp) + 1) - xp} XP to level ${Xp.levelFor(xp) + 1}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(18.dp))
        }

        item { SectionTitle("Ask the tutor", trailing = "hybrid AI"); Spacer(Modifier.height(8.dp)) }

        item {
            AgniCard(Modifier.clickable { onOpenTutor() }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Explain this to me", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Answers on-device first, then cloud if you allow it — and every answer says which.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Icon(Icons.Filled.PlayArrow, contentDescription = null, tint = Ember)
                }
            }
            Spacer(Modifier.height(18.dp))
        }

        item { SectionTitle("Courses", trailing = "${vm.courses.size} offline"); Spacer(Modifier.height(8.dp)) }

        items(vm.courses) { course ->
            val lessons = course.chapters.sumOf { it.lessons.size }
            val done = course.chapters.sumOf { chapter ->
                chapter.lessons.count { progress[it.id]?.completed == true }
            }
            AgniCard(Modifier.clickable { onOpenCourse(course.id) }) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(course.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        Text("$done/$lessons", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(course.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                    Spacer(Modifier.height(10.dp))
                    ProgressBar(if (lessons == 0) 0 else done * 100 / lessons)
                }
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}

@Composable
fun LearnScreen(
    vm: AgniViewModel,
    courseId: String,
    onOpenLesson: (String) -> Unit,
    onOpenQuiz: (String) -> Unit,
    onBack: () -> Unit,
) {
    val course = vm.courses.firstOrNull { it.id == courseId }
    val progress by vm.progress.collectAsState()

    if (course == null) {
        EmptyState("Course not found", "This course is not in the offline bundle.")
        return
    }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                Column {
                    Text(course.title, style = MaterialTheme.typography.titleLarge)
                    Text(course.track.ifBlank { course.subject }, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Spacer(Modifier.height(12.dp))
        }
        items(course.chapters.sortedBy { it.order }) { chapter ->
            Column(Modifier.padding(bottom = 16.dp)) {
                Text(chapter.title, style = MaterialTheme.typography.titleMedium)
                Text(chapter.description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(8.dp))
                chapter.lessons.sortedBy { it.order }.forEach { lesson ->
                    val done = progress[lesson.id]?.completed == true
                    AgniCard(Modifier.padding(bottom = 8.dp).clickable { onOpenLesson(lesson.id) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (done) Icon(Icons.Filled.CheckCircle, contentDescription = "Completed", tint = Sage, modifier = Modifier.size(20.dp))
                            else Box(Modifier.size(20.dp).background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(99.dp)))
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(lesson.title, style = MaterialTheme.typography.titleMedium)
                                Text(lesson.summary, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                            }
                        }
                    }
                }
                chapter.quiz?.let { quiz ->
                    OutlinedButton(onClick = { onOpenQuiz(quiz.id) }, modifier = Modifier.fillMaxWidth()) {
                        Text("Quiz · ${quiz.questions.size} questions · ${quiz.durationMin} min")
                    }
                }
            }
        }
    }
}

@Composable
fun LessonScreen(
    vm: AgniViewModel,
    courseId: String,
    lessonId: String,
    onBack: () -> Unit,
    onTakeQuiz: (String) -> Unit,
) {
    val course = vm.courses.firstOrNull { it.id == courseId }
    val lesson = course?.chapters?.flatMap { it.lessons }?.firstOrNull { it.id == lessonId }
    val chapter = course?.chapters?.firstOrNull { ch -> ch.lessons.any { it.id == lessonId } }
    val progress by vm.progress.collectAsState()

    if (lesson == null) {
        EmptyState("Lesson not found", "This lesson is not in the offline bundle.")
        return
    }

    Column(Modifier.fillMaxSize()) {
        Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
            Text(chapter?.title.orEmpty(), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp),
        ) {
            Text(lesson.title, style = MaterialTheme.typography.headlineMedium)
            Spacer(Modifier.height(6.dp))
            Text(lesson.summary, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(16.dp))
            Divider()
            Spacer(Modifier.height(16.dp))
            MarkdownText(lesson.content)
            Spacer(Modifier.height(28.dp))
        }
        Column(Modifier.padding(16.dp)) {
            val done = progress[lesson.id]?.completed == true
            Button(
                onClick = { vm.completeLesson(courseId, lessonId, 100) },
                enabled = !done,
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) {
                Text(if (done) "Completed ✓" else "Mark complete · +10 XP")
            }
            Spacer(Modifier.height(8.dp))
            chapter?.quiz?.let { quiz ->
                OutlinedButton(onClick = { onTakeQuiz(quiz.id) }, modifier = Modifier.fillMaxWidth()) {
                    Text("Take the chapter quiz")
                }
            }
        }
    }
}

/**
 * Minimal markdown renderer: headings, bullets, bold and paragraphs.
 * Deliberately small — the bundle only uses this subset, and a full parser would
 * add weight to an app that must stay installable over slow networks.
 */
@Composable
fun MarkdownText(markdown: String) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        markdown.lines().forEach { rawLine ->
            val line = rawLine.trimEnd()
            when {
                line.startsWith("### ") -> Text(line.removePrefix("### "), style = MaterialTheme.typography.titleMedium)
                line.startsWith("## ") -> Text(line.removePrefix("## "), style = MaterialTheme.typography.titleLarge)
                line.startsWith("# ") -> Text(line.removePrefix("# "), style = MaterialTheme.typography.headlineMedium)
                line.startsWith("- ") || line.startsWith("* ") -> Row {
                    Text("•  ", color = Ember)
                    Text(cleanInline(line.drop(2)), style = MaterialTheme.typography.bodyLarge)
                }
                line.isBlank() -> Spacer(Modifier.height(2.dp))
                else -> Text(cleanInline(line), style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

private fun cleanInline(text: String): String =
    text.replace("**", "").replace("`", "").replace("__", "")
