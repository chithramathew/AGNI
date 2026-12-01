package dev.agni.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.AgniCard
import dev.agni.app.ui.components.EmptyState
import dev.agni.app.ui.components.SectionTitle
import dev.agni.core.Grade

/**
 * Flashcards (AGNI-SRS v1) and notes. Both are pure local features: the SRS
 * schedule is computed on device, so reviews never need a network.
 */
@Composable
fun FlashcardsScreen(vm: AgniViewModel) {
    val due by vm.dueCards.collectAsState()
    val all by vm.cards.collectAsState()
    var revealed by remember { mutableStateOf(false) }
    var showCreate by remember { mutableStateOf(false) }
    var front by remember { mutableStateOf("") }
    var back by remember { mutableStateOf("") }
    var deckTitle by remember { mutableStateOf("My deck") }

    val card = due.firstOrNull()

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            SectionTitle("Flashcards", trailing = "${due.size} due · ${all.size} total")
            Spacer(Modifier.height(4.dp))
            Text(
                "Scheduled with FSRS-6 on this device. Reviewing in flight mode counts exactly the same.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        item {
            if (card == null) {
                EmptyState(
                    "Nothing due",
                    if (all.isEmpty()) "Add a card to start a deck." else "You are caught up. Come back tomorrow — the scheduler will bring cards back at the right moment.",
                )
            } else {
                AgniCard(Modifier.clickable { revealed = true }) {
                    Column {
                        Text("FRONT", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.height(6.dp))
                        Text(card.front, style = MaterialTheme.typography.titleLarge)
                        if (revealed) {
                            Spacer(Modifier.height(14.dp))
                            Text("BACK", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.tertiary)
                            Spacer(Modifier.height(6.dp))
                            Text(card.back, style = MaterialTheme.typography.bodyLarge)
                        } else {
                            Spacer(Modifier.height(14.dp))
                            Text("Tap to reveal", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
                if (revealed) {
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(
                            "Again" to Grade.AGAIN,
                            "Hard" to Grade.HARD,
                            "Good" to Grade.GOOD,
                            "Easy" to Grade.EASY,
                        ).forEach { (label, grade) ->
                            OutlinedButton(
                                onClick = { vm.reviewCard(card, grade); revealed = false },
                                modifier = Modifier.weight(1f),
                            ) { Text(label, style = MaterialTheme.typography.labelLarge) }
                        }
                    }
                }
            }
        }

        item {
            TextButton(onClick = { showCreate = !showCreate }) {
                Text(if (showCreate) "Cancel" else "+ New deck / card")
            }
            if (showCreate) {
                AgniCard {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(deckTitle, { deckTitle = it }, label = { Text("Deck") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(front, { front = it }, label = { Text("Front") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(back, { back = it }, label = { Text("Back") }, modifier = Modifier.fillMaxWidth())
                        Button(
                            onClick = {
                                if (front.isNotBlank() && back.isNotBlank()) {
                                    vm.createDeck(deckTitle, "General", front, back)
                                    front = ""; back = ""; showCreate = false
                                }
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) { Text("Save card") }
                    }
                }
            }
        }

        items(all.take(20)) { item ->
            AgniCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(item.front, style = MaterialTheme.typography.titleMedium, maxLines = 1)
                        Text(
                            "S ${"%.1f".format(item.srs.stability)} · D ${"%.1f".format(item.srs.difficulty)} · ${item.srs.reps} reps",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Text("${item.srs.scheduledDays}d", style = MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable
fun NotesScreen(vm: AgniViewModel) {
    val notes by vm.notes.collectAsState()
    var editingId by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    var composing by remember { mutableStateOf(false) }

    val filtered = notes.filter {
        query.isBlank() || it.title.contains(query, true) || it.content.contains(query, true)
    }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("Notes", trailing = "${notes.size} saved")
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            query, { query = it },
            label = { Text("Search notes") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(8.dp))

        if (composing) {
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                OutlinedTextField(title, { title = it }, label = { Text("Title") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    body, { body = it },
                    label = { Text("Note (markdown)") },
                    minLines = 8,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            vm.saveNote(editingId, title, body, "General", emptyList())
                            composing = false; editingId = null; title = ""; body = ""
                        },
                        modifier = Modifier.weight(1f),
                    ) { Text("Save") }
                    OutlinedButton(onClick = { composing = false; editingId = null; title = ""; body = "" }, modifier = Modifier.weight(1f)) {
                        Text("Cancel")
                    }
                }
            }
        } else {
            Button(onClick = { composing = true }, modifier = Modifier.fillMaxWidth()) { Text("+ New note") }
            Spacer(Modifier.height(8.dp))
            LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (filtered.isEmpty()) {
                    item { EmptyState("No notes yet", "Write one — it is saved on this device immediately and syncs later.") }
                }
                items(filtered) { note ->
                    AgniCard(
                        Modifier.clickable {
                            editingId = note.id; title = note.title; body = note.content; composing = true
                        },
                    ) {
                        Column {
                            Text(note.title, style = MaterialTheme.typography.titleMedium)
                            Text(
                                note.content.take(140),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 3,
                            )
                            Spacer(Modifier.height(6.dp))
                            Row {
                                Text(note.subject, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { vm.deleteNote(note.id) }) { Text("Delete", style = MaterialTheme.typography.labelSmall) }
                            }
                        }
                    }
                }
            }
        }
    }
}
