package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.CollaborativeNote
import com.example.data.model.UserProfile
import com.example.data.repository.AgniSnapshot
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.AvatarCircle
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatTile
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtDateTime
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniCard
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniGreen
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniLine2
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniPurple
import com.example.ui.theme.AgniSky
import com.example.ui.theme.AgniText

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LessonCollaborativeNotesSection(
    lessonId: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onCreateNote: (lessonId: String, title: String, content: String) -> Unit,
    onEditNote: (noteId: String, title: String, content: String) -> Unit,
    onToggleUpvote: (noteId: String) -> Unit,
    onCurateNote: (noteId: String, highlighted: Boolean, curatorNote: String) -> Unit,
    onDeleteNote: (noteId: String) -> Unit,
    onOpenCurationDashboard: (courseId: String, lessonId: String) -> Unit
) {
    val lesson = snapshot.lessons[lessonId] ?: return
    val isTeacher = currentUser.role == "teacher"
    val notes = remember(snapshot.collabNotes, lessonId) {
        snapshot.collabNotes.values
            .filter { it.lessonId == lessonId }
            .sortedWith(
                compareByDescending<CollaborativeNote> { it.highlighted }
                    .thenByDescending { it.upvotes.size }
                    .thenByDescending { it.updatedAt }
            )
    }
    val highlightedCount = notes.count { it.highlighted }

    var showCreateDialog by remember { mutableStateOf(false) }
    var editingNote by remember { mutableStateOf<CollaborativeNote?>(null) }
    var curatingNote by remember { mutableStateOf<CollaborativeNote?>(null) }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        AgniCard(borderColor = AgniLine2) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("📝 Collaborative Notes", style = MaterialTheme.typography.titleLarge, color = AgniText)
                        StatusPill("${notes.size}", PillTone.Blue)
                    }
                    Text(
                        text = "$highlightedCount Teacher Pick(s) · Create, edit, and upvote study notes offline.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
                AgniPrimaryButton(
                    text = "+ Add note",
                    onClick = { showCreateDialog = true },
                    testTag = "add_collab_note_button"
                )
            }
            if (isTeacher) {
                Spacer(Modifier.height(8.dp))
                AgniSecondaryButton(
                    text = "⭐ Open Teacher Curation Dashboard",
                    onClick = { onOpenCurationDashboard(lesson.courseId, lesson.id) },
                    modifier = Modifier.fillMaxWidth(),
                    testTag = "open_curation_from_lesson_button"
                )
            }
        }

        if (notes.isEmpty()) {
            EmptyStateBox(
                emoji = "📝",
                message = "No collaborative notes on this lesson yet. Share a key takeaway or setup tip (+10 XP)!"
            )
        } else {
            notes.forEach { note ->
                CollaborativeNoteCard(
                    note = note,
                    snapshot = snapshot,
                    currentUser = currentUser,
                    onToggleUpvote = { onToggleUpvote(note.id) },
                    onEditClick = { editingNote = note },
                    onDeleteClick = { onDeleteNote(note.id) },
                    onCurateClick = { curatingNote = note }
                )
            }
        }
    }

    if (showCreateDialog) {
        CollabNoteEditorDialog(
            dialogTitle = "Add collaborative note",
            initialTitle = "",
            initialContent = "",
            confirmLabel = "Save note",
            onDismiss = { showCreateDialog = false },
            onSave = { title, content ->
                onCreateNote(lessonId, title, content)
                showCreateDialog = false
            }
        )
    }

    editingNote?.let { note ->
        CollabNoteEditorDialog(
            dialogTitle = "Edit collaborative note",
            initialTitle = note.title,
            initialContent = note.content,
            confirmLabel = "Update note",
            onDismiss = { editingNote = null },
            onSave = { title, content ->
                onEditNote(note.id, title, content)
                editingNote = null
            }
        )
    }

    curatingNote?.let { note ->
        TeacherCurateDialog(
            note = note,
            authorName = snapshot.users[note.authorId]?.name ?: "Student",
            onDismiss = { curatingNote = null },
            onSave = { highlighted, commentary ->
                onCurateNote(note.id, highlighted, commentary)
                curatingNote = null
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun NoteCurationScreen(
    initialCourseFilter: String,
    initialLessonFilter: String,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onBack: () -> Unit,
    onOpenLesson: (String) -> Unit,
    onCurateNote: (noteId: String, highlighted: Boolean, curatorNote: String) -> Unit,
    onEditNote: (noteId: String, title: String, content: String) -> Unit,
    onToggleUpvote: (noteId: String) -> Unit,
    onDeleteNote: (noteId: String) -> Unit
) {
    if (currentUser.role != "teacher") {
        EmptyStateBox(
            emoji = "🔒",
            message = "Teacher Curation Dashboard is only available to teacher accounts.",
            action = { AgniSecondaryButton("Back", onBack) }
        )
        return
    }

    var courseFilter by remember(initialCourseFilter) { mutableStateOf(initialCourseFilter) }
    var lessonFilter by remember(initialLessonFilter) { mutableStateOf(initialLessonFilter) }
    var statusFilter by remember { mutableStateOf("all") } // all | highlighted | unreviewed
    var query by remember { mutableStateOf("") }
    var curatingNote by remember { mutableStateOf<CollaborativeNote?>(null) }
    var editingNote by remember { mutableStateOf<CollaborativeNote?>(null) }

    val allNotes = remember(snapshot.collabNotes) { snapshot.collabNotes.values.toList() }
    val totalHighlighted = allNotes.count { it.highlighted }
    val lessonsCovered = allNotes.map { it.lessonId }.distinct().size
    val totalUpvotes = allNotes.sumOf { it.upvotes.size }

    val lessonsForFilter = remember(courseFilter, snapshot.courses, snapshot.lessons) {
        if (courseFilter.isBlank()) {
            snapshot.lessons.values.sortedBy { it.order }
        } else {
            snapshot.courses[courseFilter]?.lessons?.mapNotNull { snapshot.lessons[it] }?.sortedBy { it.order }
                ?: emptyList()
        }
    }

    val filtered = remember(allNotes, courseFilter, lessonFilter, statusFilter, query, snapshot.users) {
        val q = query.trim().lowercase()
        allNotes.filter { n ->
            if (courseFilter.isNotBlank() && n.courseId != courseFilter) return@filter false
            if (lessonFilter.isNotBlank() && n.lessonId != lessonFilter) return@filter false
            when (statusFilter) {
                "highlighted" -> if (!n.highlighted) return@filter false
                "needs_review" -> if (n.highlighted) return@filter false
            }
            if (q.isNotBlank()) {
                val author = snapshot.users[n.authorId]?.name?.lowercase().orEmpty()
                val hay = "${n.title} ${n.content} $author ${n.curatorNote}".lowercase()
                if (!hay.contains(q)) return@filter false
            }
            true
        }.sortedWith(
            compareByDescending<CollaborativeNote> { it.highlighted }
                .thenByDescending { it.upvotes.size }
                .thenByDescending { it.updatedAt }
        )
    }

    val groupedByLesson = remember(filtered) {
        filtered.groupBy { it.lessonId }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack) {
            Text("← Back", color = AgniMuted)
        }

        AgniCard(borderColor = AgniBrand.copy(alpha = 0.45f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("⭐", fontSize = 28.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text("Collaborative Notes Curation", style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text(
                        text = "Highlight top student-contributed notes as Teacher Picks for each lesson. Changes work offline and sync automatically.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
            }
            Spacer(Modifier.height(12.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StatTile("${allNotes.size}", "Total notes", modifier = Modifier.weight(1f))
                StatTile("$totalHighlighted", "Highlighted", modifier = Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StatTile("$lessonsCovered", "Lessons", modifier = Modifier.weight(1f))
                StatTile("$totalUpvotes", "Upvotes", modifier = Modifier.weight(1f))
            }

            Spacer(Modifier.height(12.dp))
            AgniTextField(
                value = query,
                onValueChange = { query = it },
                label = "",
                placeholder = "Search student notes or author…",
                modifier = Modifier.testTag("curation_search_input")
            )

            Spacer(Modifier.height(8.dp))
            Text("Course", style = MaterialTheme.typography.labelSmall, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = courseFilter.isBlank(),
                    onClick = {
                        courseFilter = ""
                        lessonFilter = ""
                    },
                    label = { Text("All courses") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                        selectedLabelColor = AgniBrand2
                    )
                )
                snapshot.courses.values.forEach { cs ->
                    FilterChip(
                        selected = courseFilter == cs.id,
                        onClick = {
                            courseFilter = cs.id
                            if (snapshot.lessons[lessonFilter]?.courseId != cs.id) {
                                lessonFilter = ""
                            }
                        },
                        label = { Text("${cs.emoji} ${cs.subject}") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                            selectedLabelColor = AgniBrand2
                        )
                    )
                }
            }

            Text("Lesson", style = MaterialTheme.typography.labelSmall, color = AgniFaint)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = lessonFilter.isBlank(),
                    onClick = { lessonFilter = "" },
                    label = { Text("All lessons") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniSky.copy(alpha = 0.2f),
                        selectedLabelColor = AgniSky
                    )
                )
                lessonsForFilter.forEach { l ->
                    FilterChip(
                        selected = lessonFilter == l.id,
                        onClick = { lessonFilter = l.id },
                        label = { Text(l.title.substringBefore(" — "), maxLines = 1) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniSky.copy(alpha = 0.2f),
                            selectedLabelColor = AgniSky
                        )
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(
                    "all" to "All (${allNotes.size})",
                    "highlighted" to "Teacher Picks ($totalHighlighted)",
                    "needs_review" to "Not Highlighted (${allNotes.size - totalHighlighted})"
                ).forEach { (key, label) ->
                    FilterChip(
                        selected = statusFilter == key,
                        onClick = { statusFilter = key },
                        label = { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AgniGreen.copy(alpha = 0.2f),
                            selectedLabelColor = AgniGreen
                        )
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            EmptyStateBox("⭐", "No student notes match the selected filters.")
        } else {
            groupedByLesson.forEach { (lid, lessonNotes) ->
                val lesson = snapshot.lessons[lid]
                val cs = lesson?.let { snapshot.courses[it.courseId] }
                SectionHeader(
                    title = "${cs?.emoji ?: "📖"} ${lesson?.title?.substringBefore(" — ") ?: lid}",
                    trailing = {
                        if (lesson != null) {
                            TextButton(onClick = { onOpenLesson(lesson.id) }) {
                                Text("Open lesson →", color = AgniBrand2)
                            }
                        }
                    }
                )
                lessonNotes.forEach { note ->
                    CollaborativeNoteCard(
                        note = note,
                        snapshot = snapshot,
                        currentUser = currentUser,
                        onToggleUpvote = { onToggleUpvote(note.id) },
                        onEditClick = { editingNote = note },
                        onDeleteClick = { onDeleteNote(note.id) },
                        onCurateClick = { curatingNote = note }
                    )
                }
            }
        }
    }

    curatingNote?.let { note ->
        TeacherCurateDialog(
            note = note,
            authorName = snapshot.users[note.authorId]?.name ?: "Student",
            onDismiss = { curatingNote = null },
            onSave = { highlighted, commentary ->
                onCurateNote(note.id, highlighted, commentary)
                curatingNote = null
            }
        )
    }

    editingNote?.let { note ->
        CollabNoteEditorDialog(
            dialogTitle = "Edit student note",
            initialTitle = note.title,
            initialContent = note.content,
            confirmLabel = "Save edits",
            onDismiss = { editingNote = null },
            onSave = { title, content ->
                onEditNote(note.id, title, content)
                editingNote = null
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CollaborativeNoteCard(
    note: CollaborativeNote,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onToggleUpvote: () -> Unit,
    onEditClick: () -> Unit,
    onDeleteClick: () -> Unit,
    onCurateClick: () -> Unit
) {
    val author = snapshot.users[note.authorId]
    val upvoted = note.upvotes.contains(currentUser.id)
    val canEdit = note.authorId == currentUser.id || currentUser.role == "teacher"
    val isTeacher = currentUser.role == "teacher"

    AgniCard(
        borderColor = if (note.highlighted) AgniBrand.copy(alpha = 0.65f) else AgniLine,
        containerColor = if (note.highlighted) AgniBrand.copy(alpha = 0.06f) else AgniCard,
        modifier = Modifier.testTag("collab_note_card_${note.id}")
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            AvatarCircle(author?.name ?: "?", isMe = note.authorId == currentUser.id, size = 30.dp)
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(author?.name ?: "Learner", style = MaterialTheme.typography.titleSmall, color = AgniText)
                    if (author?.role == "teacher") StatusPill("teacher", PillTone.Purple)
                }
                Text(fmtDateTime(note.updatedAt), style = MaterialTheme.typography.bodySmall, color = AgniFaint)
            }
            if (note.highlighted) {
                StatusPill("⭐ Teacher Pick", PillTone.Amber)
            }
        }

        Spacer(Modifier.height(10.dp))
        Text(note.title, style = MaterialTheme.typography.titleMedium, color = AgniText)
        Spacer(Modifier.height(4.dp))
        Text(note.content, style = MaterialTheme.typography.bodyMedium, color = AgniMuted)

        if (note.highlighted && note.curatorNote.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = AgniBg2,
                border = BorderStroke(1.dp, AgniBrand.copy(alpha = 0.35f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                val curatorName = note.curatedBy?.let { snapshot.users[it]?.name } ?: "Teacher"
                Column(modifier = Modifier.padding(10.dp)) {
                    Text(
                        text = "CURATOR NOTE · $curatorName",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = AgniBrand2
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(note.curatorNote, style = MaterialTheme.typography.bodySmall, color = AgniText)
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (upvoted) {
                AgniPrimaryButton(
                    text = "👍 ${note.upvotes.size}",
                    onClick = onToggleUpvote,
                    testTag = "upvote_collab_note_${note.id}"
                )
            } else {
                AgniSecondaryButton(
                    text = "👍 ${note.upvotes.size}",
                    onClick = onToggleUpvote,
                    testTag = "upvote_collab_note_${note.id}"
                )
            }
            if (canEdit) {
                AgniSecondaryButton(
                    text = "Edit",
                    onClick = onEditClick,
                    testTag = "edit_collab_note_${note.id}"
                )
            }
            if (isTeacher) {
                AgniSecondaryButton(
                    text = if (note.highlighted) "⭐ Curate / Unpin" else "⭐ Highlight",
                    onClick = onCurateClick,
                    testTag = "curate_collab_note_${note.id}"
                )
            }
            if (canEdit) {
                AgniSecondaryButton(
                    text = "Delete",
                    onClick = onDeleteClick,
                    danger = true,
                    testTag = "delete_collab_note_${note.id}"
                )
            }
        }
    }
}

@Composable
private fun CollabNoteEditorDialog(
    dialogTitle: String,
    initialTitle: String,
    initialContent: String,
    confirmLabel: String,
    onDismiss: () -> Unit,
    onSave: (title: String, content: String) -> Unit
) {
    var title by remember(initialTitle) { mutableStateOf(initialTitle) }
    var content by remember(initialContent) { mutableStateOf(initialContent) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AgniCard,
        title = { Text(dialogTitle, color = AgniText) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                AgniTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = "Note headline",
                    placeholder = "e.g. Docker RAM tip or key takeaway",
                    modifier = Modifier.testTag("collab_note_title_input")
                )
                AgniTextField(
                    value = content,
                    onValueChange = { content = it },
                    label = "Details",
                    placeholder = "Write a clear summary, command tip, or mental model for classmates…",
                    singleLine = false,
                    minLines = 4,
                    modifier = Modifier.testTag("collab_note_content_input")
                )
            }
        },
        confirmButton = {
            AgniPrimaryButton(
                text = confirmLabel,
                enabled = title.isNotBlank() && content.isNotBlank(),
                onClick = { onSave(title, content) },
                testTag = "collab_note_save_button"
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = AgniMuted) }
        }
    )
}

@Composable
private fun TeacherCurateDialog(
    note: CollaborativeNote,
    authorName: String,
    onDismiss: () -> Unit,
    onSave: (highlighted: Boolean, curatorNote: String) -> Unit
) {
    var highlighted by remember(note.id) { mutableStateOf(true) }
    var commentary by remember(note.id) { mutableStateOf(note.curatorNote) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AgniCard,
        title = { Text("Curate student note", color = AgniText) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "By $authorName · 👍 ${note.upvotes.size} upvotes",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted
                )
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AgniBg2,
                    border = BorderStroke(1.dp, AgniLine)
                ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                        Text(note.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                        Spacer(Modifier.height(4.dp))
                        Text(note.content, style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    }
                }
                FilterChip(
                    selected = highlighted,
                    onClick = { highlighted = !highlighted },
                    label = { Text(if (highlighted) "⭐ Highlighted as Teacher Pick" else "Not highlighted") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.22f),
                        selectedLabelColor = AgniBrand2
                    ),
                    modifier = Modifier.testTag("toggle_highlight_chip")
                )
                if (highlighted) {
                    AgniTextField(
                        value = commentary,
                        onValueChange = { commentary = it },
                        label = "Teacher commentary (optional)",
                        placeholder = "Why is this note helpful for classmates?",
                        singleLine = false,
                        minLines = 2,
                        modifier = Modifier.testTag("curator_commentary_input")
                    )
                }
            }
        },
        confirmButton = {
            AgniPrimaryButton(
                text = "Save curation",
                onClick = { onSave(highlighted, commentary) },
                testTag = "save_curation_button"
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = AgniMuted) }
        }
    )
}
