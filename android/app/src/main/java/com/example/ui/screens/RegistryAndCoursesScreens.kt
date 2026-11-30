package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.Course
import com.example.data.model.Lesson
import com.example.data.repository.AgniSnapshot
import com.example.ui.AgniScreen
import com.example.ui.RegistryFilter
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniProgressBar
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.AvatarCircle
import com.example.ui.components.CourseCardView
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatTile
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtDate
import com.example.ui.components.licensePillTone
import com.example.ui.components.parseHexColor
import com.example.ui.components.statusPillTone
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
import com.example.ui.theme.AgniText
import com.example.ui.theme.MonoFontFamily

private fun statusBucket(status: String): String = when {
    status.startsWith("VERIFIED") -> "verified"
    status.startsWith("LOW") -> "low"
    status.startsWith("REPLACED") || status.startsWith("SHELVED") -> "replaced"
    status.startsWith("CORRECTED") -> "corrected"
    else -> "other"
}

private fun licenseBucket(license: String): String = when (license) {
    "MIT", "Apache-2.0" -> "permissive"
    "No license file", "—" -> "unlicensed"
    else -> "restricted"
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RegistryScreen(
    snapshot: AgniSnapshot,
    filter: RegistryFilter,
    onToggleStatusStat: (String) -> Unit,
    onSetStatus: (String) -> Unit,
    onSetLicense: (String) -> Unit,
    onSetCategory: (String) -> Unit,
    onSetQuery: (String) -> Unit,
    onResetFilters: () -> Unit,
    onOpenLesson: (String) -> Unit
) {
    val allLessons = remember(snapshot.lessons) {
        snapshot.lessons.values.filter { it.repo.isNotBlank() }.sortedBy { it.order }
    }
    val filtered = remember(allLessons, filter, snapshot.courses) {
        allLessons.filter { l ->
            if (filter.status != "all" && statusBucket(l.status) != filter.status) return@filter false
            if (filter.license != "all" && licenseBucket(l.license) != filter.license) return@filter false
            val cs = snapshot.courses[l.courseId]
            if (filter.category != "all" && (cs == null || cs.id != filter.category)) return@filter false
            if (filter.query.isNotBlank()) {
                val textBody = l.blocks.firstOrNull { it.kind == "text" }?.body ?: ""
                val hay = "${l.title} ${l.repo} ${l.license} ${l.status} ${l.kind} $textBody".lowercase()
                if (!hay.contains(filter.query.trim().lowercase())) return@filter false
            }
            true
        }
    }
    val grouped = remember(filtered, snapshot.courses) {
        val map = LinkedHashMap<String, MutableList<Lesson>>()
        filtered.forEach { l ->
            val subj = snapshot.courses[l.courseId]?.subject ?: "Other"
            map.getOrPut(subj) { mutableListOf() }.add(l)
        }
        map
    }
    val hasFilters = filter.status != "all" || filter.license != "all" || filter.category != "all" || filter.query.isNotBlank()

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(
            borderColor = AgniLine2,
            containerColor = AgniCard
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("🔥", fontSize = 32.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "The AGNI Ecosystem — ${allLessons.size} sources, cloned & verified",
                        style = MaterialTheme.typography.titleLarge,
                        color = AgniText
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Every entry below was cloned at depth 1 and read before it earned a lesson. Filter by verification status or license, or tap a card to open its lesson.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
            }

            Spacer(Modifier.height(14.dp))
            val verifiedN = allLessons.count { statusBucket(it.status) == "verified" }
            val correctedN = allLessons.count { statusBucket(it.status) == "corrected" }
            val replacedN = allLessons.count { statusBucket(it.status) == "replaced" }
            val lowN = allLessons.count { statusBucket(it.status) == "low" }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                StatTile(
                    value = verifiedN.toString(),
                    label = "Verified",
                    active = filter.status == "verified",
                    onClick = { onToggleStatusStat("verified") },
                    modifier = Modifier.weight(1f).testTag("stat_verified")
                )
                StatTile(
                    value = correctedN.toString(),
                    label = "Corrected",
                    active = filter.status == "corrected",
                    onClick = { onToggleStatusStat("corrected") },
                    modifier = Modifier.weight(1f).testTag("stat_corrected")
                )
            }
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                StatTile(
                    value = replacedN.toString(),
                    label = "Replaced / Shelved",
                    active = filter.status == "replaced",
                    onClick = { onToggleStatusStat("replaced") },
                    modifier = Modifier.weight(1f).testTag("stat_replaced")
                )
                StatTile(
                    value = lowN.toString(),
                    label = "Low-confidence",
                    active = filter.status == "low",
                    onClick = { onToggleStatusStat("low") },
                    modifier = Modifier.weight(1f).testTag("stat_low")
                )
            }

            Spacer(Modifier.height(12.dp))
            AgniTextField(
                value = filter.query,
                onValueChange = onSetQuery,
                label = "",
                placeholder = "Filter repo, tool, runtime…",
                modifier = Modifier.testTag("registry_search_input")
            )

            Spacer(Modifier.height(10.dp))
            Text("Status", style = MaterialTheme.typography.labelMedium, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "all" to "All (${allLessons.size})",
                    "verified" to "Verified",
                    "corrected" to "Corrected",
                    "replaced" to "Replaced/Shelved",
                    "low" to "Low-confidence"
                ).forEach { (key, label) ->
                    FilterChip(
                        selected = filter.status == key,
                        onClick = { onSetStatus(key) },
                        label = { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }

            Text("License", style = MaterialTheme.typography.labelMedium, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "all" to "All",
                    "permissive" to "MIT / Apache-2.0",
                    "restricted" to "Copyleft / Custom",
                    "unlicensed" to "No license / None"
                ).forEach { (key, label) ->
                    FilterChip(
                        selected = filter.license == key,
                        onClick = { onSetLicense(key) },
                        label = { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }

            Text("Category", style = MaterialTheme.typography.labelMedium, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = filter.category == "all",
                    onClick = { onSetCategory("all") },
                    label = { Text("All") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                        selectedLabelColor = AgniBrand2
                    )
                )
                snapshot.courses.values.forEach { cs ->
                    FilterChip(
                        selected = filter.category == cs.id,
                        onClick = { onSetCategory(cs.id) },
                        label = { Text("${cs.emoji} ${cs.subject}") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }

            Spacer(Modifier.height(4.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Showing ${filtered.size} of ${allLessons.size} ecosystem sources",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniFaint,
                    modifier = Modifier.weight(1f)
                )
                if (hasFilters) {
                    TextButton(onClick = onResetFilters) {
                        Text("Clear filters", color = AgniBrand2)
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            EmptyStateBox(
                emoji = "🔍",
                message = "No ecosystem sources match those filters.",
                action = {
                    AgniSecondaryButton(text = "Reset filters", onClick = onResetFilters)
                }
            )
        } else {
            grouped.forEach { (subject, lessons) ->
                SectionHeader(
                    title = subject,
                    trailing = {
                        Text(
                            text = "${lessons.size} source${if (lessons.size == 1) "" else "s"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniFaint
                        )
                    }
                )
                lessons.forEach { l ->
                    val cs = snapshot.courses[l.courseId]
                    val summary = l.blocks.firstOrNull { it.kind == "text" }?.body ?: ""
                    AgniCard(
                        onClick = { onOpenLesson(l.id) },
                        modifier = Modifier.testTag("registry_card_${l.id}")
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = l.title.substringBefore(" — "),
                                style = MaterialTheme.typography.titleMedium,
                                color = AgniText,
                                modifier = Modifier.weight(1f)
                            )
                            StatusPill(
                                text = l.status.substringBefore(" "),
                                tone = statusPillTone(l.status)
                            )
                        }
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = l.repo,
                            fontFamily = MonoFontFamily,
                            fontSize = 12.sp,
                            color = AgniFaint
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = summary,
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniMuted,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(Modifier.height(10.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            StatusPill(l.license, licensePillTone(l.license))
                            StatusPill(l.kind, PillTone.Gray)
                            if (cs != null) {
                                Text(
                                    text = "${cs.emoji} ${cs.subject}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = AgniFaint
                                )
                            }
                        }
                    }
                }
            }
        }

        SectionHeader(title = "License ground rules")
        AgniCard {
            Text(
                text = "AGNI is Apache-2.0. MIT and Apache-2.0 sources may be adapted with attribution. GPL-3.0 (Enjoy), CC BY-NC 4.0 (CortexLab), the TREMORS Source License (Quizzer AI) and the two unlicensed repos (Nano Prompt UI, Browser LLM) are linked and referenced only — their code is never incorporated. Polymath has no public repository at all: it stays a caution record, never a demo.",
                style = MaterialTheme.typography.bodySmall,
                color = AgniMuted
            )
        }
    }
}

@Composable
fun CoursesScreen(
    snapshot: AgniSnapshot,
    currentUserId: String,
    isTeacher: Boolean,
    onOpenCourse: (String) -> Unit
) {
    val all = remember(snapshot.courses) {
        snapshot.courses.values.filter { it.published }.toList()
    }
    val subjects = remember(all) { all.map { it.subject }.distinct() }
    var selectedSubject by remember { mutableStateOf("") }
    val filtered = remember(all, selectedSubject) {
        all.filter { selectedSubject.isBlank() || it.subject == selectedSubject }
    }
    val totalLessons = remember(all) { all.sumOf { it.lessons.size } }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Text("Course library", style = MaterialTheme.typography.titleLarge, color = AgniText)
            Spacer(Modifier.height(4.dp))
            Text(
                text = "${all.size} courses · $totalLessons lessons · all available offline",
                style = MaterialTheme.typography.bodySmall,
                color = AgniMuted
            )
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = selectedSubject.isBlank(),
                    onClick = { selectedSubject = "" },
                    label = { Text("All subjects") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                        selectedLabelColor = AgniBrand2
                    )
                )
                subjects.forEach { subj ->
                    FilterChip(
                        selected = selectedSubject == subj,
                        onClick = { selectedSubject = subj },
                        label = { Text(subj) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            EmptyStateBox("🔍", "No courses match.")
        } else {
            filtered.forEach { cs ->
                val pr = if (!isTeacher) snapshot.progress.values.firstOrNull { it.userId == currentUserId && it.courseId == cs.id } else null
                CourseCardView(
                    course = cs,
                    completedCount = if (!isTeacher) (pr?.completed?.size ?: 0) else null,
                    isTeacher = isTeacher,
                    onClick = { onOpenCourse(cs.id) }
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CourseDetailScreen(
    courseId: String,
    snapshot: AgniSnapshot,
    currentUserId: String,
    isTeacherRole: Boolean,
    onBack: () -> Unit,
    onEnroll: (String) -> Unit,
    onOpenLesson: (String) -> Unit,
    onOpenQuiz: (String) -> Unit,
    onOpenAssignment: (String) -> Unit,
    onOpenCertificate: (String) -> Unit,
    onOpenDoubts: (String) -> Unit,
    onOpenNotes: (String) -> Unit,
    onOpenLive: () -> Unit,
    onCreateLesson: (String, String, Int, Int, String, String, String, String, Int, String) -> Unit,
    onCreateAssignment: (String, String, String, Int, Int) -> Unit
) {
    val cs = snapshot.courses[courseId]
    if (cs == null) {
        EmptyStateBox("📚", "Course not found.", action = { AgniSecondaryButton("Back", onBack) })
        return
    }
    val isTeacher = isTeacherRole && cs.teacherId == currentUserId
    val lessons = remember(cs.lessons, snapshot.lessons) {
        cs.lessons.mapNotNull { snapshot.lessons[it] }.sortedBy { it.order }
    }
    val quizzes = remember(cs.quizIds, snapshot.quizzes) {
        cs.quizIds.mapNotNull { snapshot.quizzes[it] }
    }
    val pr = snapshot.progress.values.firstOrNull { it.userId == currentUserId && it.courseId == cs.id }
    val done = pr?.completed ?: emptyList()
    val isEnrolled = isTeacherRole || cs.enrolled.contains(currentUserId)
    val assignments = remember(cs.id, snapshot.assignments) {
        snapshot.assignments.values.filter { it.courseId == cs.id && it.published }
    }

    var showNewLessonDialog by remember { mutableStateOf(false) }
    var showNewAssignDialog by remember { mutableStateOf(false) }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack) {
            Text("← Back", color = AgniMuted)
        }

        val c0 = parseHexColor(cs.color0, AgniBrand)
        val c1 = parseHexColor(cs.color1, AgniBrand2)
        AgniCard(borderColor = c0.copy(alpha = 0.4f)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Brush.linearGradient(listOf(c0, c1))),
                    contentAlignment = Alignment.Center
                ) {
                    Text(cs.emoji, fontSize = 34.sp)
                }
                Column(modifier = Modifier.weight(1f)) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        StatusPill(cs.subject, PillTone.Amber)
                        StatusPill(cs.grad, PillTone.Blue)
                        if (isTeacher) StatusPill("You teach this", PillTone.Purple)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(cs.title, style = MaterialTheme.typography.headlineSmall, color = AgniText)
                    Spacer(Modifier.height(4.dp))
                    Text(cs.description, style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "🧑🏫 ${cs.teacherName} · ${lessons.size} lessons · ${quizzes.size} quizzes · ${assignments.size} assignments",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniFaint
                    )
                }
            }

            if (!isTeacherRole) {
                Spacer(Modifier.height(14.dp))
                if (isEnrolled) {
                    AgniCard(containerColor = AgniBg2, contentPadding = 12.dp) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Your progress", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                                Text("${done.size}/${lessons.size} lessons", style = MaterialTheme.typography.titleMedium, color = AgniText)
                            }
                            AgniSecondaryButton(
                                text = "🏅 Certificate",
                                onClick = { onOpenCertificate(cs.id) },
                                testTag = "course_certificate_button"
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        AgniProgressBar(progress = if (lessons.isNotEmpty()) done.size.toFloat() / lessons.size else 0f)
                    }
                } else {
                    AgniPrimaryButton(
                        text = "Enroll in course",
                        onClick = { onEnroll(cs.id) },
                        modifier = Modifier.fillMaxWidth(),
                        testTag = "enroll_course_button"
                    )
                }
            }
        }

        if (!isTeacherRole) {
            AgniCard(contentPadding = 12.dp) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val doubtsCount = snapshot.doubts.values.count { it.courseId == cs.id }
                    val notesCount = snapshot.notes.values.count { it.courseId == cs.id }
                    val liveCount = snapshot.liveClasses.values.count { it.courseId == cs.id && (it.status == "scheduled" || it.status == "live") }
                    Text(
                        text = "🙋 $doubtsCount doubts",
                        style = MaterialTheme.typography.labelLarge,
                        color = AgniBrand2,
                        modifier = Modifier.clickable { onOpenDoubts(cs.id) }.padding(4.dp)
                    )
                    Text(
                        text = "📑 $notesCount notes",
                        style = MaterialTheme.typography.labelLarge,
                        color = AgniBrand2,
                        modifier = Modifier.clickable { onOpenNotes(cs.id) }.padding(4.dp)
                    )
                    Text(
                        text = "📡 $liveCount upcoming live",
                        style = MaterialTheme.typography.labelLarge,
                        color = AgniBrand2,
                        modifier = Modifier.clickable { onOpenLive() }.padding(4.dp)
                    )
                }
            }
        }

        if (isTeacher) {
            AgniCard {
                Text("Enrolled students (${cs.enrolled.size})", style = MaterialTheme.typography.titleMedium, color = AgniText)
                Spacer(Modifier.height(8.dp))
                if (cs.enrolled.isEmpty()) {
                    Text("No students enrolled yet.", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                } else {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        cs.enrolled.forEach { sid ->
                            val st = snapshot.users[sid]
                            if (st != null) {
                                val stPr = snapshot.progress.values.firstOrNull { it.userId == sid && it.courseId == cs.id }
                                val dn = stPr?.completed?.size ?: 0
                                Surface(
                                    shape = RoundedCornerShape(99.dp),
                                    color = AgniBg2,
                                    border = BorderStroke(1.dp, AgniLine)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        AvatarCircle(st.name, size = 24.dp)
                                        Text("${st.name} · $dn/${lessons.size}", style = MaterialTheme.typography.bodySmall, color = AgniText)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        SectionHeader(
            title = "Lessons",
            trailing = if (isTeacher) {
                {
                    AgniPrimaryButton(
                        text = "+ New lesson",
                        onClick = { showNewLessonDialog = true }
                    )
                }
            } else null
        )

        lessons.forEachIndexed { idx, l ->
            val isDone = done.contains(l.id)
            AgniCard(
                borderColor = if (isDone) AgniGreen.copy(alpha = 0.5f) else AgniLine,
                onClick = { onOpenLesson(l.id) },
                modifier = Modifier.testTag("lesson_row_${l.id}")
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(RoundedCornerShape(9.dp))
                            .background(if (isDone) AgniGreen.copy(alpha = 0.16f) else AgniBg2),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = if (isDone) "✓" else "${idx + 1}",
                            fontWeight = FontWeight.Bold,
                            color = if (isDone) AgniGreen else AgniText
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(l.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                        Text(
                            text = "${l.blocks.count { it.kind == "exploration" }} interactive · ~${l.durationMin} min",
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniFaint
                        )
                    }
                    StatusPill(if (isDone) "completed" else "start", if (isDone) PillTone.Green else PillTone.Gray)
                }
            }
        }

        SectionHeader("Quizzes")
        if (quizzes.isEmpty()) {
            EmptyStateBox("🎯", "No quizzes in this course yet.")
        } else {
            quizzes.forEach { q ->
                val best = pr?.quizScores?.get(q.id)
                AgniCard(onClick = { onOpenQuiz(q.id) }, modifier = Modifier.testTag("quiz_row_${q.id}")) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text("🎯", fontSize = 24.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(q.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text("${q.questions.size} questions · pass ${q.passScore}%", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                        if (best != null) {
                            StatusPill("best: $best%", if (best >= q.passScore) PillTone.Green else PillTone.Red)
                        } else {
                            StatusPill("take quiz", PillTone.Gray)
                        }
                    }
                }
            }
        }

        if (assignments.isNotEmpty() || isTeacher) {
            SectionHeader(
                title = "Assignments",
                trailing = if (isTeacher) {
                    { AgniPrimaryButton(text = "+ New", onClick = { showNewAssignDialog = true }) }
                } else null
            )
            if (assignments.isEmpty()) {
                EmptyStateBox("📝", "No assignments in this course yet.")
            } else {
                assignments.forEach { a ->
                    AgniCard(onClick = { onOpenAssignment(a.id) }) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Text("📝", fontSize = 22.sp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(a.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                                Text("due ${fmtDate(a.due)} · ${a.points} pts", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                            }
                            Text("›", fontSize = 20.sp, color = AgniMuted)
                        }
                    }
                }
            }
        }
    }

    if (showNewLessonDialog) {
        NewLessonDialog(
            defaultOrder = lessons.size + 1,
            onDismiss = { showNewLessonDialog = false },
            onCreate = { title, dur, order, body, code, q, opts, ans, why ->
                onCreateLesson(cs.id, title, dur, order, body, code, q, opts, ans, why)
                showNewLessonDialog = false
            }
        )
    }

    if (showNewAssignDialog) {
        NewAssignmentDialog(
            onDismiss = { showNewAssignDialog = false },
            onCreate = { title, instr, days, pts ->
                onCreateAssignment(cs.id, title, instr, days, pts)
                showNewAssignDialog = false
            }
        )
    }
}

@Composable
fun NewLessonDialog(
    defaultOrder: Int,
    onDismiss: () -> Unit,
    onCreate: (String, Int, Int, String, String, String, String, Int, String) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var dur by remember { mutableStateOf("12") }
    var order by remember { mutableStateOf(defaultOrder.toString()) }
    var body by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var q by remember { mutableStateOf("") }
    var opts by remember { mutableStateOf("") }
    var ans by remember { mutableStateOf("1") }
    var why by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AgniCard,
        title = { Text("New lesson", color = AgniText) },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(400.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AgniTextField(title, { title = it }, "Lesson title", placeholder = "e.g. Local Inference with Ollama")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AgniTextField(dur, { dur = it }, "Minutes", modifier = Modifier.weight(1f))
                    AgniTextField(order, { order = it }, "Order", modifier = Modifier.weight(1f))
                }
                AgniTextField(body, { body = it }, "What it is", singleLine = false, minLines = 2)
                AgniTextField(code, { code = it }, "Run it (optional)", singleLine = false, minLines = 2)
                AgniTextField(q, { q = it }, "Exploration question (optional)")
                AgniTextField(opts, { opts = it }, "Options (comma-separated)")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AgniTextField(ans, { ans = it }, "Correct (1-4)", modifier = Modifier.weight(1f))
                    AgniTextField(why, { why = it }, "Feedback", modifier = Modifier.weight(2f))
                }
            }
        },
        confirmButton = {
            AgniPrimaryButton(
                text = "Create lesson",
                onClick = {
                    if (title.isNotBlank()) {
                        onCreate(
                            title,
                            dur.toIntOrNull() ?: 12,
                            order.toIntOrNull() ?: defaultOrder,
                            body,
                            code,
                            q,
                            opts,
                            ans.toIntOrNull() ?: 1,
                            why
                        )
                    }
                }
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = AgniMuted) }
        }
    )
}

@Composable
fun NewAssignmentDialog(
    onDismiss: () -> Unit,
    onCreate: (String, String, Int, Int) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var instr by remember { mutableStateOf("") }
    var days by remember { mutableStateOf("3") }
    var pts by remember { mutableStateOf("10") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AgniCard,
        title = { Text("New assignment", color = AgniText) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AgniTextField(title, { title = it }, "Title", placeholder = "e.g. Verify a project license")
                AgniTextField(instr, { instr = it }, "Instructions", singleLine = false, minLines = 3)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AgniTextField(days, { days = it }, "Due in (days)", modifier = Modifier.weight(1f))
                    AgniTextField(pts, { pts = it }, "Points", modifier = Modifier.weight(1f))
                }
            }
        },
        confirmButton = {
            AgniPrimaryButton(
                text = "Publish",
                onClick = {
                    if (title.isNotBlank()) {
                        onCreate(title, instr, days.toIntOrNull() ?: 3, pts.toIntOrNull() ?: 10)
                    }
                }
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = AgniMuted) }
        }
    )
}
