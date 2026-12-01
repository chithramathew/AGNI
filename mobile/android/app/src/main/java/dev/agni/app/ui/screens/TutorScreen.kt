package dev.agni.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.RouteBadge
import dev.agni.core.AiMode

/**
 * The tutor. Every assistant message carries a receipt badge, so the learner can
 * always see whether the answer came from the device, the cloud, or the offline
 * library — and whether that claim is verified or an estimate.
 */
@Composable
fun TutorScreen(vm: AgniViewModel) {
    val state by vm.tutor.collectAsState()
    val messages by vm.messages.collectAsState()
    val consent by vm.consent.collectAsState()
    val online by vm.online.collectAsState()
    val listState = rememberLazyListState()

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Tutor", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                TextButton(onClick = vm::newTutorSession) { Text("New chat") }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                AiMode.entries.forEach { mode ->
                    val selected = state.mode == mode
                    Box(
                        Modifier
                            .background(
                                if (selected) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                                else MaterialTheme.colorScheme.surface,
                                RoundedCornerShape(99.dp),
                            )
                            .clickable { vm.setTutorMode(mode) }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Text(mode.displayName(), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(
                state.mode.description() + if (!online) " · offline right now" else "",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                "First-turn help can stay on-device. Follow-up chat uses cloud AI for conversation context and needs your Cloud AI consent.",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (!consent.isGranted(dev.agni.core.ConsentPurpose.CLOUD_AI)) {
                Text(
                    "Cloud AI is off, so answers come from this device or your offline library.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.secondary,
                )
            }
        }

        LazyColumn(
            Modifier.weight(1f),
            state = listState,
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (messages.isEmpty()) {
                item {
                    Column(Modifier.fillMaxWidth().padding(top = 24.dp)) {
                        Text("Ask anything from your courses", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "Try: \"Explain photosynthesis like I am new to biology\" or \"Why does a quadratic have two roots?\"",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            items(messages) { message ->
                val isUser = message.role == "user"
                Column(
                    Modifier
                        .fillMaxWidth(if (isUser) 0.88f else 1f)
                        .align(if (isUser) Alignment.End else Alignment.Start),
                ) {
                    Box(
                        Modifier
                            .background(
                                if (isUser) MaterialTheme.colorScheme.primary.copy(alpha = 0.14f)
                                else MaterialTheme.colorScheme.surface,
                                RoundedCornerShape(16.dp),
                            )
                            .padding(14.dp),
                    ) {
                        Text(message.content, style = MaterialTheme.typography.bodyLarge)
                    }
                    if (!isUser) {
                        Spacer(Modifier.height(4.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RouteBadge(
                                label = when (message.route) {
                                    "on_device" -> "ON-DEVICE"
                                    "cloud" -> "CLOUD"
                                    "offline_cache" -> "OFFLINE"
                                    "blocked" -> "BLOCKED"
                                    else -> "UNKNOWN"
                                },
                                verified = message.verified,
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                message.model.ifBlank { "model" },
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
            if (state.sending) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(Modifier.height(16.dp).width(16.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Thinking…", style = MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }

        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = state.input,
                onValueChange = vm::setTutorInput,
                placeholder = { Text("Ask a question…") },
                modifier = Modifier.weight(1f),
                maxLines = 4,
            )
            Spacer(Modifier.width(8.dp))
            Button(
                onClick = vm::sendTutorMessage,
                enabled = state.input.isNotBlank() && !state.sending,
            ) { Text("Send") }
        }
    }
}

private fun AiMode.displayName(): String = when (this) {
    AiMode.LOCAL_ONLY -> "Local only"
    AiMode.PREFER_LOCAL -> "Prefer local"
    AiMode.PREFER_CLOUD -> "Prefer cloud"
    AiMode.CLOUD_ONLY -> "Cloud only"
}

private fun AiMode.description(): String = when (this) {
    AiMode.LOCAL_ONLY -> "Use on-device help or the saved lesson library."
    AiMode.PREFER_LOCAL -> "Try on-device help first; use cloud only with your consent."
    AiMode.PREFER_CLOUD -> "Use cloud help first, with an offline fallback."
    AiMode.CLOUD_ONLY -> "Use cloud help; Cloud AI consent is required."
}
