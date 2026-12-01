package dev.agni.app.ui.screens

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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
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
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.AgniCard
import dev.agni.app.ui.components.Divider
import dev.agni.app.ui.components.SectionTitle
import dev.agni.core.ConsentPurpose

@Composable
fun SettingsScreen(
    vm: AgniViewModel,
    signedIn: Boolean,
    onBack: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onOpenSync: () -> Unit,
) {
    val xp by vm.xp.collectAsState()
    var confirmDelete by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
            Text("Settings", style = MaterialTheme.typography.titleLarge)
        }
        Spacer(Modifier.height(12.dp))

        AgniCard {
            Column {
                Text(if (signedIn) "Signed in" else "Working offline", style = MaterialTheme.typography.titleMedium)
                Text(
                    if (signedIn) "Your documents sync to your own Firestore area. Signing out keeps everything on this device."
                    else "No account is needed. Add one only if you want multi-device sync or the doubts board.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(8.dp))
                if (signedIn) {
                    OutlinedButton(onClick = vm::signOut) { Text("Sign out") }
                } else {
                    Button(onClick = vm::flushOutbox) { Text("Sync now") }
                }
            }
        }
        Spacer(Modifier.height(12.dp))

        AgniCard {
            Column {
                Text("Privacy centre", style = MaterialTheme.typography.titleMedium)
                Text(
                    "See exactly what is stored, change consent, export or delete everything.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(8.dp))
                OutlinedButton(onClick = onOpenPrivacy, modifier = Modifier.fillMaxWidth()) { Text("Open privacy centre") }
            }
        }
        Spacer(Modifier.height(12.dp))

        AgniCard {
            Column {
                Text("Sync console", style = MaterialTheme.typography.titleMedium)
                Text(
                    "Inspect the outbox, retry dead-lettered writes, see conflict outcomes.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(8.dp))
                OutlinedButton(onClick = onOpenSync, modifier = Modifier.fillMaxWidth()) { Text("Open sync console") }
            }
        }
        Spacer(Modifier.height(12.dp))

        AgniCard {
            Column {
                Text("About", style = MaterialTheme.typography.titleMedium)
                Text(
                    "AGNI 1.0.0 · Apache-2.0 · $xp XP on this device\n" +
                        "Curriculum bundle: 4 courses, 12 chapters, 36 lessons, 60 questions\n" +
                        "AI: Firebase AI Logic (on-device) + Gemini via Cloud Functions",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        Spacer(Modifier.height(12.dp))

        OutlinedButton(onClick = { confirmDelete = true }, modifier = Modifier.fillMaxWidth()) {
            Text("Delete account and all data")
        }
        Spacer(Modifier.height(24.dp))
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Delete everything?") },
            text = {
                Text(
                    "This erases your cloud documents, your account and the local database on this device. " +
                        "It cannot be undone. Consider exporting first.",
                )
            },
            confirmButton = {
                TextButton(onClick = { confirmDelete = false; vm.deleteEverything { } }) { Text("Delete") }
            },
            dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("Cancel") } },
        )
    }
}

@Composable
fun PrivacyCentreScreen(vm: AgniViewModel, onBack: () -> Unit) {
    val consent by vm.consent.collectAsState()
    val notes by vm.notes.collectAsState()
    val cards by vm.cards.collectAsState()
    val clipboard = LocalClipboardManager.current
    var exported by remember { mutableStateOf<String?>(null) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
            Text("Privacy centre", style = MaterialTheme.typography.titleLarge)
        }
        Spacer(Modifier.height(8.dp))
        Text(
            "Purpose-wise consent under India's DPDP Act 2023 and GDPR. Withdrawal is immediate and takes effect on the next request.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(14.dp))

        SectionTitle("Consent")
        Spacer(Modifier.height(8.dp))
        ConsentPurpose.entries.forEach { purpose ->
            val locked = purpose == ConsentPurpose.CORE_LOCAL
            AgniCard(Modifier.padding(bottom = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(purposeTitle(purpose), style = MaterialTheme.typography.titleMedium)
                        Text(
                            purposeBody(purpose),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = consent.isGranted(purpose),
                        enabled = !locked,
                        onCheckedChange = { vm.setPurpose(purpose, it) },
                    )
                }
            }
        }

        Spacer(Modifier.height(14.dp))
        SectionTitle("What is stored on this device")
        Spacer(Modifier.height(8.dp))
        AgniCard {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                DataRow("Notes", "${notes.size} documents")
                DataRow("Flashcards", "${cards.size} cards with schedules")
                DataRow("Progress", "lesson completion and percentages")
                DataRow("Outbox", "queued writes, retry counters")
                DataRow("Consent receipts", "version, purposes, timestamp")
                Divider()
                Text(
                    "No location, contacts, advertising ID or device identifiers are collected. " +
                        "The only identifier is a random per-install id used to order conflicting edits.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        Spacer(Modifier.height(14.dp))
        SectionTitle("Your rights")
        Spacer(Modifier.height(8.dp))
        AgniCard {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { vm.exportData { json -> exported = json; clipboard.setText(AnnotatedString(json)) } },
                    modifier = Modifier.fillMaxWidth(),
                ) { Text("Export my data (JSON, copied to clipboard)") }
                if (exported != null) {
                    Text(
                        "Exported ${exported!!.length} characters. Paste it anywhere safe — it contains only your own documents.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.tertiary,
                    )
                }
                Text(
                    "Deletion is available in Settings → Delete account and all data. " +
                        "Erasure removes Firestore documents, Storage objects and the Auth record before the local database is wiped.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
fun SyncConsoleScreen(vm: AgniViewModel, onBack: () -> Unit) {
    val outbox by vm.outbox.collectAsState()
    val online by vm.online.collectAsState()
    val dead = outbox.count { it.dead }

    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
            Column(Modifier.weight(1f)) {
                Text("Sync console", style = MaterialTheme.typography.titleLarge)
                Text(
                    "${outbox.size} queued · $dead dead-lettered · ${if (online) "online" else "offline"}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            TextButton(onClick = vm::flushOutbox) { Text("Flush") }
        }
        Spacer(Modifier.height(8.dp))

        LazyColumn(contentPadding = PaddingValues(vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (outbox.isEmpty()) {
                item {
                    AgniCard {
                        Text(
                            "Nothing queued. Every local change is already acknowledged by the server.",
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
            items(outbox) { op ->
                AgniCard {
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("${op.kind.uppercase()} ${op.collection}/${op.docId.take(8)}", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            Text(
                                if (op.dead) "DEAD" else "tries ${op.tries}",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (op.dead) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Text(
                            "next attempt ${java.time.Instant.ofEpochMilli(op.nextAttemptAt)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        if (op.dead) {
                            TextButton(onClick = { vm.retryOp(op) }) { Text("Retry now") }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DataRow(label: String, value: String) {
    Row {
        Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        Text(value, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun purposeTitle(purpose: ConsentPurpose): String = when (purpose) {
    ConsentPurpose.CORE_LOCAL -> "On-device learning (required)"
    ConsentPurpose.CLOUD_AI -> "Cloud AI"
    ConsentPurpose.ANALYTICS -> "Usage analytics"
    ConsentPurpose.CRASH -> "Crash reports"
    ConsentPurpose.PERSONALISATION -> "Personalised practice"
}

private fun purposeBody(purpose: ConsentPurpose): String = when (purpose) {
    ConsentPurpose.CORE_LOCAL -> "Stores lessons, notes and progress on this device. Turning this off means leaving the app."
    ConsentPurpose.CLOUD_AI -> "Sends your (redacted) question to Gemini through our Cloud Function."
    ConsentPurpose.ANALYTICS -> "Anonymous feature counts. No content, no identifiers."
    ConsentPurpose.CRASH -> "Stack traces when the app fails."
    ConsentPurpose.PERSONALISATION -> "Uses progress + AI to choose what to practise next."
}
