package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.model.StudyNote
import com.example.data.model.UserProfile
import com.example.data.repository.AgniSnapshot
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.AvatarCircle
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtDate
import com.example.ui.components.fmtDateTime
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniCard
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniGreen
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniParchment
import com.example.ui.theme.AgniParchment2
import com.example.ui.theme.AgniParchmentBrown
import com.example.ui.theme.AgniParchmentGold
import com.example.ui.theme.AgniParchmentInk
import com.example.ui.theme.AgniRed
import com.example.ui.theme.AgniSky
import com.example.ui.theme.AgniText
import kotlin.math.roundToInt

/* ---------------- Doubts Board ---------------- */
@Composable
fun DoubtsBoardScreen(
    initialCourseFilter: String,
    snapshot: AgniSnapshot,
    onOpenDoubt: (String) -> Unit,
    onCreateDoubt: (String, String, String) -> Unit
) {
    var courseFilter by remember(initialCourseFilter) { mutableStateOf(initialCourseFilter) }
    var sortMode by remember { mutableStateOf("new") }
    var showAskDialog by remember { mutableStateOf(false) }

    val list = remember(snapshot.doubts, courseFilter, sortMode) {
        val filtered = snapshot.doubts.values.filter { courseFilter.isBlank() || it.courseId == courseFilter }
        when (sortMode) {
            "top" -> filtered.sortedByDescending { it.upvotes.size }
            "unanswered" -> filtered.filter { it.answers.isEmpty() }.sortedByDescending { it.createdAt }
            else -> filtered.sortedByDescending { it.createdAt }
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("🙋 Doubts Board", style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text(
                        text = "Ask anything about your courses. Works offline — your doubt syncs when you reconnect.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
                AgniPrimaryButton(
                    text = "+ Ask",
                    onClick = { showAskDialog = true },
                    testTag = "ask_doubt_button"
                )
            }
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = courseFilter.isBlank(),
                    onClick = { courseFilter = "" },
                    label = { Text("All courses") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                        selectedLabelColor = AgniBrand2
                    )
                )
                snapshot.courses.values.forEach { cs ->
                    FilterChip(
                        selected = courseFilter == cs.id,
                        onClick = { courseFilter = cs.id },
                        label = { Text("${cs.emoji} ${cs.subject}") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Sort:", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                listOf("new" to "Newest", "top" to "Top", "unanswered" to "Unanswered").forEach { (k, label) ->
                    FilterChip(
                        selected = sortMode == k,
                        onClick = { sortMode = k },
                        label = { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniSky.copy(alpha = 0.2f),
                            selectedLabelColor = AgniSky
                        )
                    )
                }
            }
        }

        if (list.isEmpty()) {
            EmptyStateBox("🙋", "No doubts yet — be the first to ask!")
        } else {
            list.forEach { d ->
                val cs = snapshot.courses[d.courseId]
                val author = snapshot.users[d.authorId]
                val accepted = d.answers.any { it.accepted }
                AgniCard(onClick = { onOpenDoubt(d.id) }) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(cs?.emoji ?: "❓", fontSize = 20.sp)
                        Text(d.title, style = MaterialTheme.typography.titleMedium, color = AgniText, modifier = Modifier.weight(1f))
                        when {
                            accepted -> StatusPill("✓ answered", PillTone.Green)
                            d.answers.isNotEmpty() -> StatusPill("${d.answers.size} answers", PillTone.Blue)
                            else -> StatusPill("open", PillTone.Red)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(d.body, style = MaterialTheme.typography.bodySmall, color = AgniMuted, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("👍 ${d.upvotes.size}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        Text("💬 ${d.answers.size}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        Text("👁 ${d.views}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        Spacer(Modifier.weight(1f))
                        Text(author?.name ?: "?", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    }
                }
            }
        }
    }

    if (showAskDialog) {
        val courses = snapshot.courses.values.toList()
        var pickedCourse by remember { mutableStateOf(courseFilter.ifBlank { courses.firstOrNull()?.id ?: "" }) }
        var title by remember { mutableStateOf("") }
        var body by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showAskDialog = false },
            containerColor = AgniCard,
            title = { Text("Ask a doubt", color = AgniText) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Course", style = MaterialTheme.typography.labelMedium, color = AgniMuted)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        courses.forEach { cs ->
                            FilterChip(
                                selected = pickedCourse == cs.id,
                                onClick = { pickedCourse = cs.id },
                                label = { Text("${cs.emoji} ${cs.subject}") }
                            )
                        }
                    }
                    AgniTextField(title, { title = it }, "Question title", placeholder = "e.g. WebLLM vs Gemini Nano?")
                    AgniTextField(body, { body = it }, "Details", singleLine = false, minLines = 3, placeholder = "Where did you get stuck?")
                }
            },
            confirmButton = {
                AgniPrimaryButton("Post doubt", onClick = {
                    if (title.isNotBlank() && pickedCourse.isNotBlank()) {
                        onCreateDoubt(pickedCourse, title, body)
                        showAskDialog = false
                    }
                })
            },
            dismissButton = { TextButton(onClick = { showAskDialog = false }) { Text("Cancel", color = AgniMuted) } }
        )
    }
}

@Composable
fun DoubtDetailScreen(
    doubtId: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onBack: () -> Unit,
    onIncrementView: (String) -> Unit,
    onUpvoteDoubt: (String) -> Unit,
    onPostAnswer: (String, String) -> Unit,
    onUpvoteAnswer: (String, String) -> Unit,
    onAcceptAnswer: (String, String) -> Unit
) {
    val doubt = snapshot.doubts[doubtId]
    if (doubt == null) {
        EmptyStateBox("❓", "Doubt not found.", action = { AgniSecondaryButton("Back", onBack) })
        return
    }
    LaunchedEffect(doubtId) { onIncrementView(doubtId) }

    val cs = snapshot.courses[doubt.courseId]
    val author = snapshot.users[doubt.authorId]
    val upvoted = doubt.upvotes.contains(currentUser.id)
    val answers = remember(doubt.answers) {
        doubt.answers.sortedWith(compareByDescending<com.example.data.model.DoubtAnswer> { it.accepted }.thenByDescending { it.upvotes.size })
    }
    var answerDraft by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack) { Text("← Doubts Board", color = AgniMuted) }

        AgniCard {
            Row(
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(cs?.emoji ?: "❓", fontSize = 24.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(doubt.title, style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text(
                        text = "${author?.name ?: "?"} · ${cs?.title ?: ""} · ${fmtDateTime(doubt.createdAt)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniFaint
                    )
                }
                if (upvoted) {
                    AgniPrimaryButton("👍 ${doubt.upvotes.size}", onClick = { onUpvoteDoubt(doubt.id) })
                } else {
                    AgniSecondaryButton("👍 ${doubt.upvotes.size}", onClick = { onUpvoteDoubt(doubt.id) })
                }
            }
            Spacer(Modifier.height(12.dp))
            Text(doubt.body, style = MaterialTheme.typography.bodyLarge, color = AgniText)
        }

        SectionHeader("${answers.size} Answer${if (answers.size == 1) "" else "s"}")
        if (answers.isEmpty()) {
            EmptyStateBox("💬", "No answers yet — help ${author?.name?.substringBefore(" ") ?: "this learner"} out!")
        } else {
            answers.forEach { a ->
                val au = snapshot.users[a.authorId]
                val aUp = a.upvotes.contains(currentUser.id)
                val canAccept = (currentUser.role == "teacher" || currentUser.id == doubt.authorId) && !a.accepted
                AgniCard(
                    borderColor = if (a.accepted) AgniGreen.copy(alpha = 0.55f) else AgniLine
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        AvatarCircle(au?.name ?: "?", size = 28.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(au?.name ?: "?", style = MaterialTheme.typography.titleSmall, color = AgniText)
                                if (au?.role == "teacher") StatusPill("teacher", PillTone.Amber)
                                if (a.accepted) StatusPill("✓ accepted", PillTone.Green)
                            }
                            Text(fmtDateTime(a.createdAt), style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(a.text, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (aUp) {
                            AgniPrimaryButton("👍 ${a.upvotes.size}", onClick = { onUpvoteAnswer(doubt.id, a.id) })
                        } else {
                            AgniSecondaryButton("👍 ${a.upvotes.size}", onClick = { onUpvoteAnswer(doubt.id, a.id) })
                        }
                        if (canAccept) {
                            AgniSecondaryButton("✓ Accept", onClick = { onAcceptAnswer(doubt.id, a.id) })
                        }
                    }
                }
            }
        }

        SectionHeader("Your answer")
        AgniCard {
            AgniTextField(
                value = answerDraft,
                onValueChange = { answerDraft = it },
                label = "",
                placeholder = "Explain it the way you wish someone had explained it to you…",
                singleLine = false,
                minLines = 3,
                modifier = Modifier.testTag("doubt_answer_input")
            )
            Spacer(Modifier.height(10.dp))
            AgniPrimaryButton(
                text = "Post answer",
                onClick = {
                    if (answerDraft.isNotBlank()) {
                        onPostAnswer(doubt.id, answerDraft)
                        answerDraft = ""
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                testTag = "post_doubt_answer_button"
            )
        }
    }
}

/* ---------------- Live Classes ---------------- */
@Composable
fun LiveClassesScreen(
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onToggleRsvp: (String) -> Unit,
    onCreateLive: (String, String, String, Int, Int) -> Unit
) {
    var tab by remember { mutableIntStateOf(0) }
    var showNewDialog by remember { mutableStateOf(false) }
    var joinedSessionTitle by remember { mutableStateOf<String?>(null) }

    val upcoming = remember(snapshot.liveClasses) {
        snapshot.liveClasses.values.filter { it.status == "scheduled" || it.status == "live" }.sortedBy { it.startsAt }
    }
    val replays = remember(snapshot.liveClasses) {
        snapshot.liveClasses.values.filter { it.status == "ended" }.sortedByDescending { it.startsAt }
    }
    val items = if (tab == 0) upcoming else replays

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("📡 Live Classes", style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text(
                        text = "Interactive walkthroughs and office hours. Reserve seats even offline.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
                if (currentUser.role == "teacher") {
                    AgniPrimaryButton("+ Schedule", onClick = { showNewDialog = true })
                }
            }
            Spacer(Modifier.height(12.dp))
            TabRow(
                selectedTabIndex = tab,
                containerColor = AgniBg2,
                contentColor = AgniBrand2,
                indicator = { positions ->
                    TabRowDefaults.SecondaryIndicator(
                        Modifier.tabIndicatorOffset(positions[tab]),
                        color = AgniBrand
                    )
                }
            ) {
                Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("Upcoming (${upcoming.size})") })
                Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("Replays (${replays.size})") })
            }
        }

        if (items.isEmpty()) {
            EmptyStateBox("📡", if (tab == 0) "No upcoming live classes scheduled." else "No recorded replays yet.")
        } else {
            items.forEach { lc ->
                val cs = snapshot.courses[lc.courseId]
                val teacher = snapshot.users[lc.teacherId]
                val joined = lc.attendees.contains(currentUser.id)
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(cs?.emoji ?: "📡", fontSize = 24.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(lc.title, style = MaterialTheme.typography.titleMedium, color = AgniText)
                            Text(
                                text = "${cs?.subject ?: ""} · ${teacher?.name ?: "Instructor"} · ${lc.durationMin} min",
                                style = MaterialTheme.typography.bodySmall,
                                color = AgniFaint
                            )
                        }
                        StatusPill(
                            text = if (lc.status == "ended") "replay" else fmtDateTime(lc.startsAt),
                            tone = if (lc.status == "ended") PillTone.Purple else PillTone.Green
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(lc.agenda, style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("👥 ${lc.attendees.size} attending", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        Spacer(Modifier.weight(1f))
                        if (lc.status == "ended") {
                            AgniSecondaryButton("▶ Watch summary", onClick = { joinedSessionTitle = lc.title })
                        } else {
                            if (joined) {
                                AgniSecondaryButton("✓ Seat reserved", onClick = { onToggleRsvp(lc.id) })
                            } else {
                                AgniPrimaryButton("Reserve seat", onClick = { onToggleRsvp(lc.id) })
                            }
                        }
                    }
                }
            }
        }
    }

    if (joinedSessionTitle != null) {
        AlertDialog(
            onDismissRequest = { joinedSessionTitle = null },
            containerColor = AgniCard,
            title = { Text("Replay Cached Offline", color = AgniText) },
            text = {
                Text(
                    text = "“$joinedSessionTitle” transcript and study highlights are cached for offline playback in AGNI EDU.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = AgniMuted
                )
            },
            confirmButton = { AgniPrimaryButton("Close", onClick = { joinedSessionTitle = null }) }
        )
    }

    if (showNewDialog) {
        val courses = snapshot.courses.values.filter { it.teacherId == currentUser.id }.ifEmpty { snapshot.courses.values.toList() }
        var pickedCourse by remember { mutableStateOf(courses.firstOrNull()?.id ?: "") }
        var title by remember { mutableStateOf("") }
        var agenda by remember { mutableStateOf("") }
        var hours by remember { mutableStateOf("24") }
        var mins by remember { mutableStateOf("45") }
        AlertDialog(
            onDismissRequest = { showNewDialog = false },
            containerColor = AgniCard,
            title = { Text("Schedule live class", color = AgniText) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        courses.forEach { cs ->
                            FilterChip(selected = pickedCourse == cs.id, onClick = { pickedCourse = cs.id }, label = { Text("${cs.emoji} ${cs.subject}") })
                        }
                    }
                    AgniTextField(title, { title = it }, "Session title")
                    AgniTextField(agenda, { agenda = it }, "Agenda", singleLine = false, minLines = 2)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AgniTextField(hours, { hours = it }, "Starts in (hrs)", modifier = Modifier.weight(1f))
                        AgniTextField(mins, { mins = it }, "Duration (min)", modifier = Modifier.weight(1f))
                    }
                }
            },
            confirmButton = {
                AgniPrimaryButton("Schedule", onClick = {
                    if (title.isNotBlank() && pickedCourse.isNotBlank()) {
                        onCreateLive(pickedCourse, title, agenda, hours.toIntOrNull() ?: 24, mins.toIntOrNull() ?: 45)
                        showNewDialog = false
                    }
                })
            },
            dismissButton = { TextButton(onClick = { showNewDialog = false }) { Text("Cancel", color = AgniMuted) } }
        )
    }
}

/* ---------------- Notes Library ---------------- */
@Composable
fun NotesLibraryScreen(
    initialCourseFilter: String,
    snapshot: AgniSnapshot,
    onNoteOpened: () -> Unit
) {
    var courseFilter by remember(initialCourseFilter) { mutableStateOf(initialCourseFilter) }
    var selectedNote by remember { mutableStateOf<StudyNote?>(null) }

    val notes = remember(snapshot.notes, courseFilter) {
        snapshot.notes.values
            .filter { courseFilter.isBlank() || it.courseId == courseFilter }
            .sortedByDescending { it.updatedAt }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Text("📑 Notes Library", style = MaterialTheme.typography.titleLarge, color = AgniText)
            Spacer(Modifier.height(4.dp))
            Text("Compact cheat-sheets, decision trees, and command sheets — all cached offline.", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
            Spacer(Modifier.height(10.dp))
            Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(selected = courseFilter.isBlank(), onClick = { courseFilter = "" }, label = { Text("All") })
                snapshot.courses.values.forEach { cs ->
                    FilterChip(selected = courseFilter == cs.id, onClick = { courseFilter = cs.id }, label = { Text("${cs.emoji} ${cs.subject}") })
                }
            }
        }

        if (notes.isEmpty()) {
            EmptyStateBox("📑", "No study notes for this filter.")
        } else {
            notes.forEach { n ->
                val cs = snapshot.courses[n.courseId]
                AgniCard(onClick = {
                    selectedNote = n
                    onNoteOpened()
                }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            text = when (n.kind) {
                                "worksheet" -> "📄"
                                "diagram" -> "🗺️"
                                else -> "📝"
                            },
                            fontSize = 24.sp
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(n.title, style = MaterialTheme.typography.titleMedium, color = AgniText)
                            Text("${cs?.title ?: ""} · ${n.pages}p · ${n.sizeKb} KB", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                        StatusPill(n.kind, PillTone.Amber)
                    }
                }
            }
        }
    }

    if (selectedNote != null) {
        val note = selectedNote!!
        AlertDialog(
            onDismissRequest = { selectedNote = null },
            containerColor = AgniCard,
            title = { Text(note.title, color = AgniText) },
            text = {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = AgniParchment,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = note.kind.uppercase() + " · ${note.pages} PAGE(S)",
                            style = MaterialTheme.typography.labelSmall,
                            color = AgniParchmentBrown
                        )
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = note.body,
                            style = MaterialTheme.typography.bodyMedium,
                            color = AgniParchmentInk
                        )
                    }
                }
            },
            confirmButton = { AgniPrimaryButton("Done", onClick = { selectedNote = null }) }
        )
    }
}

/* ---------------- Assignments & Detail ---------------- */
@Composable
fun AssignmentsScreen(
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onOpenAssignment: (String) -> Unit,
    onCreateAssignment: (String, String, String, Int, Int) -> Unit
) {
    var showNewDialog by remember { mutableStateOf(false) }

    if (currentUser.role == "teacher") {
        val mine = snapshot.assignments.values.filter { it.teacherId == currentUser.id }.sortedByDescending { it.due }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AgniCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Assignments", style = MaterialTheme.typography.titleLarge, color = AgniText)
                        Text("${mine.size} assignments across your courses.", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    }
                    AgniPrimaryButton("+ New", onClick = { showNewDialog = true })
                }
            }
            if (mine.isEmpty()) {
                EmptyStateBox("📝", "No assignments yet — create one above.")
            } else {
                mine.forEach { a ->
                    val cs = snapshot.courses[a.courseId]
                    val subs = snapshot.submissions.values.count { it.assignmentId == a.id }
                    val total = cs?.enrolled?.size ?: 0
                    AgniCard(onClick = { onOpenAssignment(a.id) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(cs?.emoji ?: "📝", fontSize = 22.sp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(a.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                                Text("${cs?.title ?: ""} · due ${fmtDate(a.due)} · ${a.points} pts", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                            }
                            StatusPill("$subs/$total submitted", if (subs >= total && total > 0) PillTone.Green else PillTone.Blue)
                        }
                    }
                }
            }
        }
        if (showNewDialog) {
            val myCourses = snapshot.courses.values.filter { it.teacherId == currentUser.id }
            var pickedCourse by remember { mutableStateOf(myCourses.firstOrNull()?.id ?: "") }
            var title by remember { mutableStateOf("") }
            var instr by remember { mutableStateOf("") }
            var days by remember { mutableStateOf("3") }
            var pts by remember { mutableStateOf("10") }
            AlertDialog(
                onDismissRequest = { showNewDialog = false },
                containerColor = AgniCard,
                title = { Text("New assignment", color = AgniText) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            myCourses.forEach { cs ->
                                FilterChip(selected = pickedCourse == cs.id, onClick = { pickedCourse = cs.id }, label = { Text("${cs.emoji} ${cs.subject}") })
                            }
                        }
                        AgniTextField(title, { title = it }, "Title")
                        AgniTextField(instr, { instr = it }, "Instructions", singleLine = false, minLines = 3)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            AgniTextField(days, { days = it }, "Due in (days)", modifier = Modifier.weight(1f))
                            AgniTextField(pts, { pts = it }, "Points", modifier = Modifier.weight(1f))
                        }
                    }
                },
                confirmButton = {
                    AgniPrimaryButton("Publish", onClick = {
                        if (title.isNotBlank() && pickedCourse.isNotBlank()) {
                            onCreateAssignment(pickedCourse, title, instr, days.toIntOrNull() ?: 3, pts.toIntOrNull() ?: 10)
                            showNewDialog = false
                        }
                    })
                },
                dismissButton = { TextButton(onClick = { showNewDialog = false }) { Text("Cancel", color = AgniMuted) } }
            )
        }
    } else {
        val myCourses = currentUser.curriculum.mapNotNull { snapshot.courses[it] }
        val list = snapshot.assignments.values
            .filter { a -> a.published && myCourses.any { it.id == a.courseId } }
            .sortedBy { it.due }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AgniCard {
                Text("Your assignments", style = MaterialTheme.typography.titleLarge, color = AgniText)
                Text("${list.size} assignments from your ${myCourses.size} courses.", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
            }
            if (list.isEmpty()) {
                EmptyStateBox("✅", "No assignments right now.")
            } else {
                list.forEach { a ->
                    val cs = snapshot.courses[a.courseId]
                    val sub = snapshot.submissions.values.firstOrNull { it.assignmentId == a.id && it.studentId == currentUser.id }
                    AgniCard(onClick = { onOpenAssignment(a.id) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(cs?.emoji ?: "📝", fontSize = 22.sp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(a.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                                Text("${cs?.title ?: ""} · due ${fmtDate(a.due)} · ${a.points} pts", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                            }
                            when {
                                sub?.grade != null -> StatusPill("graded: ${sub.grade}/${a.points}", PillTone.Green)
                                sub != null -> StatusPill("submitted ✓", PillTone.Blue)
                                a.due < System.currentTimeMillis() -> StatusPill("overdue", PillTone.Red)
                                else -> StatusPill("due ${fmtDate(a.due)}", PillTone.Amber)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AssignmentDetailScreen(
    assignmentId: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onBack: () -> Unit,
    onSubmitWork: (String, String) -> Unit,
    onReopenSubmission: (String) -> Unit,
    onGradeSubmission: (String, Int, String) -> Unit
) {
    val a = snapshot.assignments[assignmentId]
    if (a == null) {
        EmptyStateBox("📝", "Assignment not found.", action = { AgniSecondaryButton("Back", onBack) })
        return
    }
    val cs = snapshot.courses[a.courseId]
    val teacher = snapshot.users[a.teacherId]
    val isTeacher = currentUser.id == a.teacherId

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack) { Text("← Assignments", color = AgniMuted) }

        AgniCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(cs?.emoji ?: "📝", fontSize = 26.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(a.title, style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text("${cs?.title ?: ""} · ${teacher?.name ?: "Teacher"} · due ${fmtDate(a.due)} · ${a.points} pts", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                }
            }
            Spacer(Modifier.height(12.dp))
            Box(Modifier.fillMaxWidth().height(1.dp).background(AgniLine))
            Spacer(Modifier.height(12.dp))
            Text(a.instructions, style = MaterialTheme.typography.bodyMedium, color = AgniText)
        }

        if (isTeacher) {
            val subs = snapshot.submissions.values.filter { it.assignmentId == a.id }
            SectionHeader("Submissions (${subs.size}/${cs?.enrolled?.size ?: 0})")
            if (subs.isEmpty()) {
                EmptyStateBox("⏳", "No submissions yet.")
            } else {
                subs.forEach { s ->
                    val st = snapshot.users[s.studentId]
                    var gradeText by remember(s.id) { mutableStateOf("") }
                    var feedbackText by remember(s.id) { mutableStateOf("") }
                    AgniCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            AvatarCircle(st?.name ?: "?", size = 32.dp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(st?.name ?: "Student", style = MaterialTheme.typography.titleSmall, color = AgniText)
                                Text("submitted ${fmtDate(s.submittedAt)}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                            }
                            if (s.grade != null) StatusPill("${s.grade}/${a.points}", PillTone.Green)
                            else StatusPill("needs grading", PillTone.Amber)
                        }
                        Spacer(Modifier.height(10.dp))
                        AgniCard(containerColor = AgniBg2, contentPadding = 12.dp) {
                            Text(s.text, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                        }
                        Spacer(Modifier.height(10.dp))
                        if (s.grade == null) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
                                AgniTextField(gradeText, { gradeText = it }, "Score /${a.points}", modifier = Modifier.width(110.dp))
                                AgniTextField(feedbackText, { feedbackText = it }, "Feedback", modifier = Modifier.weight(1f))
                            }
                            Spacer(Modifier.height(8.dp))
                            AgniPrimaryButton("Submit grade", onClick = {
                                val g = gradeText.toIntOrNull()
                                if (g != null && g in 0..a.points) {
                                    onGradeSubmission(s.id, g, feedbackText)
                                }
                            }, modifier = Modifier.fillMaxWidth())
                        } else {
                            Text("💬 Feedback: ${s.feedback.orEmpty().ifBlank { "—" }}", style = MaterialTheme.typography.bodySmall, color = AgniSky)
                        }
                    }
                }
            }
        } else {
            val mySub = snapshot.submissions.values.firstOrNull { it.assignmentId == a.id && it.studentId == currentUser.id }
            SectionHeader(if (mySub != null) "Your submission" else "Submit your work")
            if (mySub != null) {
                AgniCard {
                    StatusPill(
                        text = if (mySub.grade != null) "Graded: ${mySub.grade}/${a.points}" else "Submitted — waiting for grading",
                        tone = if (mySub.grade != null) PillTone.Green else PillTone.Amber
                    )
                    Spacer(Modifier.height(10.dp))
                    AgniCard(containerColor = AgniBg2, contentPadding = 12.dp) {
                        Text(mySub.text, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                    }
                    if (!mySub.feedback.isNullOrBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text("💬 Teacher feedback: ${mySub.feedback}", style = MaterialTheme.typography.bodySmall, color = AgniSky)
                    }
                    Spacer(Modifier.height(12.dp))
                    AgniSecondaryButton("Edit & resubmit", onClick = { onReopenSubmission(mySub.id) })
                }
            } else {
                var draft by remember { mutableStateOf("") }
                AgniCard {
                    AgniTextField(
                        value = draft,
                        onValueChange = { draft = it },
                        label = "Your answer / description of work",
                        placeholder = "Describe your work, paste output, or explain your approach…",
                        singleLine = false,
                        minLines = 4
                    )
                    Spacer(Modifier.height(10.dp))
                    AgniPrimaryButton("Submit assignment", onClick = {
                        if (draft.isNotBlank()) onSubmitWork(a.id, draft)
                    }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(6.dp))
                    Text("Works offline — queued and synced when you reconnect.", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                }
            }
        }
    }
}

/* ---------------- Certificate ---------------- */
@Composable
fun CertificateScreen(
    courseId: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onBackToCourse: (String) -> Unit
) {
    val cs = snapshot.courses[courseId]
    if (cs == null) {
        EmptyStateBox("🏅", "Course not found.")
        return
    }
    val pr = snapshot.progress.values.firstOrNull { it.userId == currentUser.id && it.courseId == cs.id }
    val done = pr?.completed?.size ?: 0
    val total = cs.lessons.size
    val scores = pr?.quizScores?.values?.toList() ?: emptyList()
    val avg = if (scores.isNotEmpty()) scores.average().roundToInt() else null
    val hasQuizzes = cs.quizIds.isNotEmpty()
    val eligible = done >= total && total > 0 && (!hasQuizzes || (avg != null && avg >= 70))

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = { onBackToCourse(cs.id) }) { Text("← ${cs.title}", color = AgniMuted) }

        if (!eligible) {
            EmptyStateBox(
                emoji = "🔒",
                message = "Complete all $total lessons" +
                    (if (hasQuizzes) " and average ≥ 70% on quizzes" else "") +
                    " to unlock your certificate.\nProgress: $done/$total lessons" +
                    (if (avg != null) " · quiz avg $avg%" else ""),
                action = { AgniPrimaryButton("Back to course", onClick = { onBackToCourse(cs.id) }) }
            )
        } else {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                color = AgniParchment,
                border = BorderStroke(2.dp, AgniParchmentGold)
            ) {
                Column(
                    modifier = Modifier
                        .background(Brush.verticalGradient(listOf(AgniParchment, AgniParchment2)))
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Image(
                        painter = painterResource(R.drawable.img_cert_seal),
                        contentDescription = "Certificate official seal",
                        modifier = Modifier
                            .size(74.dp)
                            .clip(RoundedCornerShape(37.dp))
                            .border(1.5.dp, AgniParchmentGold, RoundedCornerShape(37.dp)),
                        contentScale = ContentScale.Crop
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = "AGNI EDU · CERTIFICATE",
                        fontSize = 11.sp,
                        letterSpacing = 2.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFFA16207)
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "Certificate of Completion",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        color = AgniParchmentInk
                    )
                    Spacer(Modifier.height(10.dp))
                    Text("awarded to", fontSize = 12.sp, color = Color(0xFF78716C))
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = currentUser.name,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = AgniParchmentBrown
                    )
                    Box(Modifier.width(180.dp).height(2.dp).background(AgniParchmentGold))
                    Spacer(Modifier.height(10.dp))
                    Text("for successfully completing", fontSize = 12.sp, color = Color(0xFF78716C))
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${cs.emoji} ${cs.title}",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = AgniParchmentInk,
                        textAlign = TextAlign.Center
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "$done/$total lessons" + (if (avg != null) " · avg quiz score $avg%" else " · verification case completed") + " · ${fmtDate(System.currentTimeMillis())}",
                        fontSize = 12.sp,
                        color = Color(0xFF78716C),
                        textAlign = TextAlign.Center
                    )
                    Spacer(Modifier.height(22.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(cs.teacherName, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, color = AgniParchmentInk)
                            Box(Modifier.width(100.dp).height(1.dp).background(Color(0xFFA8A29E)))
                            Text("INSTRUCTOR", fontSize = 10.sp, color = Color(0xFF78716C))
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("AGNI EDU", fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, color = AgniParchmentInk)
                            Box(Modifier.width(100.dp).height(1.dp).background(Color(0xFFA8A29E)))
                            Text("ECOSYSTEM LAB", fontSize = 10.sp, color = Color(0xFF78716C))
                        }
                    }
                    Spacer(Modifier.height(16.dp))
                    Text(
                        text = "CERT-${cs.id.uppercase()}-${currentUser.id.uppercase()}",
                        fontSize = 10.sp,
                        color = Color(0xFFA8A29E)
                    )
                }
            }
        }
    }
}
