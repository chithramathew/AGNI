package dev.agni.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.AgniCard
import dev.agni.app.ui.components.ProgressBar
import dev.agni.app.ui.components.SectionTitle
import dev.agni.app.ui.components.StatPill
import dev.agni.app.ui.theme.Ember
import dev.agni.app.ui.theme.Sage
import dev.agni.core.Xp
import java.time.LocalDate

@Composable
fun ProgressScreen(vm: AgniViewModel, onOpenSettings: () -> Unit) {
    val xp by vm.xp.collectAsState()
    val streak by vm.streak.collectAsState()
    val progress by vm.progress.collectAsState()
    val outbox by vm.outbox.collectAsState()

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp)) {
        item {
            SectionTitle("Progress", trailing = "Level ${Xp.levelFor(xp)}")
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                StatPill("XP", xp.toString())
                StatPill("Streak", "$streak days")
                StatPill("Lessons", progress.values.count { it.completed }.toString())
                StatPill("Queued", outbox.size.toString())
            }
            Spacer(Modifier.height(12.dp))
            ProgressBar((Xp.progressToNextLevel(xp) * 100).toInt())
            Spacer(Modifier.height(18.dp))
        }

        item {
            SectionTitle("Last 28 days")
            Spacer(Modifier.height(8.dp))
            AgniCard {
                Column {
                    // A deterministic heatmap from locally stored activity dates.
                    val days = (0 until 28).map { LocalDate.now().minusDays((27 - it).toLong()) }
                    val active = progress.values.mapNotNull { it.updatedAt.take(10).takeIf { s -> s.length == 10 } }.toSet()
                    days.chunked(7).forEach { week ->
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            week.forEach { day ->
                                val isActive = active.contains(day.toString())
                                Box(
                                    Modifier
                                        .size(34.dp)
                                        .background(
                                            if (isActive) Ember.copy(alpha = 0.85f) else MaterialTheme.colorScheme.surfaceVariant,
                                            RoundedCornerShape(8.dp),
                                        ),
                                )
                            }
                        }
                        Spacer(Modifier.height(6.dp))
                    }
                    Text(
                        "Each square is a day with study activity recorded on this device.",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            Spacer(Modifier.height(18.dp))
        }

        item {
            SectionTitle("Badges")
            Spacer(Modifier.height(8.dp))
            AgniCard {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    BadgeRow("First spark", "Complete a lesson", progress.values.any { it.completed })
                    BadgeRow("Week one", "7-day streak", streak >= 7)
                    BadgeRow("Exam ready", "Pass a chapter quiz", progress.values.count { it.completed } >= 3)
                    BadgeRow("Level 3", "Reach 400 XP", xp >= Xp.xpForLevel(3))
                    BadgeRow("Night owl", "Review after 22:00", false)
                }
            }
            Spacer(Modifier.height(18.dp))
        }

        item {
            SectionTitle("Data & privacy")
            Spacer(Modifier.height(8.dp))
            AgniCard {
                Column {
                    Text(
                        "Your XP, streak and progress are computed on this device. Sync is optional and only carries documents you already own.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(onClick = onOpenSettings, modifier = Modifier.fillMaxWidth()) {
                        Text("Open settings & privacy centre")
                    }
                }
            }
        }
    }
}

@Composable
private fun BadgeRow(title: String, requirement: String, earned: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.size(10.dp).background(
                if (earned) Sage else MaterialTheme.colorScheme.surfaceVariant,
                RoundedCornerShape(99.dp),
            ),
        )
        Spacer(Modifier.size(10.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(requirement, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(if (earned) "Earned" else "Locked", style = MaterialTheme.typography.labelSmall, color = if (earned) Sage else MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
