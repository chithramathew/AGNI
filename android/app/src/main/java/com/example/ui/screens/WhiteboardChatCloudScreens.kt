package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.CloudLogLine
import com.example.data.model.OutboxOp
import com.example.data.model.UserProfile
import com.example.data.model.WhiteboardStroke
import com.example.data.repository.AgniSnapshot
import com.example.ui.AgniScreen
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.AvatarCircle
import com.example.ui.components.CourseCardView
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtDateTime
import com.example.ui.components.fmtTime
import com.example.ui.components.parseHexColor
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
import com.example.ui.theme.AgniRed
import com.example.ui.theme.AgniSky
import com.example.ui.theme.AgniTerminalBg
import com.example.ui.theme.AgniText
import com.example.ui.theme.MonoFontFamily

/* ---------------- Interactive Whiteboard ---------------- */
private val WB_COLORS = listOf(
    "#1E293B", "#DC2626", "#F59E0B", "#16A34A",
    "#2563EB", "#7C3AED", "#EC4899", "#FFFFFF"
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WhiteboardScreen(
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    strokes: List<WhiteboardStroke>,
    title: String,
    onTitleChange: (String) -> Unit,
    onAddStroke: (WhiteboardStroke) -> Unit,
    onUpdateLastStroke: (List<Float>) -> Unit,
    onUndo: () -> Unit,
    onRedo: () -> Unit,
    onClear: () -> Unit,
    onSave: () -> Unit,
    onLoad: (String) -> Unit,
    onDelete: (String) -> Unit
) {
    var tool by remember { mutableStateOf("pen") }
    var colorHex by remember { mutableStateOf("#1E293B") }
    var brushSize by remember { mutableFloatStateOf(5f) }
    var activePts by remember { mutableStateOf<List<Float>>(emptyList()) }

    val myBoards = remember(snapshot.whiteboards, currentUser.id) {
        snapshot.whiteboards.values.filter { it.ownerId == currentUser.id }.sortedByDescending { it.updatedAt }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Text("Interactive whiteboard", style = MaterialTheme.typography.titleLarge, color = AgniText)
            Text(
                text = "Explain, sketch and save boards as vector strokes so they sync efficiently offline.",
                style = MaterialTheme.typography.bodySmall,
                color = AgniMuted
            )
            Spacer(Modifier.height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChip(
                    selected = tool == "pen",
                    onClick = { tool = "pen" },
                    label = { Text("✏️ Pen") }
                )
                FilterChip(
                    selected = tool == "eraser",
                    onClick = { tool = "eraser" },
                    label = { Text("🧽 Eraser") }
                )
                AgniSecondaryButton("↩️", onClick = onUndo)
                AgniSecondaryButton("↪️", onClick = onRedo)
                AgniSecondaryButton("🗑️", onClick = onClear)
            }
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                WB_COLORS.forEach { hex ->
                    val col = parseHexColor(hex)
                    val active = colorHex == hex && tool == "pen"
                    Box(
                        modifier = Modifier
                            .size(if (active) 30.dp else 26.dp)
                            .clip(CircleShape)
                            .background(col)
                            .border(
                                width = if (active) 2.5.dp else 1.dp,
                                color = if (active) AgniBrand else AgniFaint,
                                shape = CircleShape
                            )
                            .clickable {
                                colorHex = hex
                                tool = "pen"
                            }
                    )
                }
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("Size ${brushSize.toInt()}", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                Slider(
                    value = brushSize,
                    onValueChange = { brushSize = it },
                    valueRange = 2f..24f,
                    colors = SliderDefaults.colors(thumbColor = AgniBrand, activeTrackColor = AgniBrand),
                    modifier = Modifier.weight(1f)
                )
            }
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AgniTextField(
                    value = title,
                    onValueChange = onTitleChange,
                    label = "",
                    placeholder = "Board title…",
                    modifier = Modifier.weight(1f)
                )
                AgniPrimaryButton("💾 Save", onClick = onSave, testTag = "wb_save_button")
            }
        }

        // Drawing Canvas
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = Color.White,
            border = BorderStroke(1.dp, AgniLine2),
            modifier = Modifier.fillMaxWidth()
        ) {
            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(290.dp)
                    .pointerInput(tool, colorHex, brushSize) {
                        detectTapGestures { offset ->
                            val strokeCol = if (tool == "eraser") "#FFFFFF" else colorHex
                            onAddStroke(
                                WhiteboardStroke(
                                    tool = tool,
                                    colorHex = strokeCol,
                                    size = brushSize,
                                    pts = listOf(offset.x, offset.y)
                                )
                            )
                        }
                    }
                    .pointerInput(tool, colorHex, brushSize) {
                        detectDragGestures(
                            onDragStart = { offset ->
                                val strokeCol = if (tool == "eraser") "#FFFFFF" else colorHex
                                val pts = listOf(offset.x, offset.y)
                                activePts = pts
                                onAddStroke(WhiteboardStroke(tool, strokeCol, brushSize, pts))
                            },
                            onDrag = { change, _ ->
                                change.consume()
                                val next = activePts + listOf(change.position.x, change.position.y)
                                activePts = next
                                onUpdateLastStroke(next)
                            },
                            onDragEnd = { activePts = emptyList() },
                            onDragCancel = { activePts = emptyList() }
                        )
                    }
            ) {
                drawRect(Color.White)
                strokes.forEach { s ->
                    val col = parseHexColor(s.colorHex, Color.Black)
                    val n = s.pts.size / 2
                    if (n == 1) {
                        drawCircle(
                            color = col,
                            radius = s.size / 2f,
                            center = androidx.compose.ui.geometry.Offset(s.pts[0], s.pts[1])
                        )
                    } else if (n > 1) {
                        val path = Path().apply {
                            moveTo(s.pts[0], s.pts[1])
                            for (i in 1 until n) {
                                lineTo(s.pts[i * 2], s.pts[i * 2 + 1])
                            }
                        }
                        drawPath(
                            path = path,
                            color = col,
                            style = Stroke(
                                width = s.size,
                                cap = StrokeCap.Round,
                                join = StrokeJoin.Round
                            )
                        )
                    }
                }
            }
        }
        Text(
            text = "Strokes: ${strokes.size} · Saved as vector stroke JSON for offline-first sync.",
            style = MaterialTheme.typography.bodySmall,
            color = AgniFaint
        )

        SectionHeader("Saved boards")
        if (myBoards.isEmpty()) {
            EmptyStateBox("🎨", "No saved boards yet — draw something!")
        } else {
            myBoards.forEach { w ->
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("🖼️", fontSize = 22.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(w.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text("${w.strokes.size} strokes · saved ${fmtDateTime(w.updatedAt)}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                        AgniSecondaryButton("Open", onClick = { onLoad(w.id) })
                        AgniSecondaryButton("Delete", onClick = { onDelete(w.id) }, danger = true)
                    }
                }
            }
        }
    }
}

/* ---------------- Messages ---------------- */
@Composable
fun MessagesScreen(
    initialConvoId: String?,
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    isOnline: Boolean,
    typingConvoIds: Set<String>,
    onMarkRead: (String) -> Unit,
    onTyping: () -> Unit,
    onSendMessage: (String, String) -> Unit
) {
    val convos = remember(snapshot.conversations, currentUser.id) {
        snapshot.conversations.values
            .filter { it.participants.contains(currentUser.id) }
            .sortedByDescending { it.updatedAt }
    }
    var activeConvoId by remember(initialConvoId, convos) {
        mutableStateOf(
            if (initialConvoId != null && convos.any { it.id == initialConvoId }) initialConvoId
            else convos.firstOrNull()?.id
        )
    }
    val activeConvo = convos.firstOrNull { it.id == activeConvoId }

    LaunchedEffect(activeConvo?.id, snapshot.messages.size) {
        activeConvo?.id?.let { onMarkRead(it) }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (convos.isEmpty()) {
            EmptyStateBox("💬", "No conversations yet.")
            return
        }

        // Conversation chips strip
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            convos.forEach { cv ->
                val other = if (cv.kind == "dm") {
                    cv.participants.firstOrNull { it != currentUser.id }?.let { snapshot.users[it] }
                } else null
                val label = if (cv.kind == "dm") (other?.name ?: cv.title) else cv.title
                val isTyping = typingConvoIds.contains(cv.id)
                FilterChip(
                    selected = cv.id == activeConvo?.id,
                    onClick = { activeConvoId = cv.id },
                    label = {
                        Text(
                            text = if (isTyping) "$label (typing…)" else label,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AgniBrand.copy(alpha = 0.2f),
                        selectedLabelColor = AgniBrand2
                    )
                )
            }
        }

        if (activeConvo != null) {
            val msgs = remember(snapshot.messages, activeConvo.id) {
                snapshot.messages.values.filter { it.convoId == activeConvo.id }.sortedBy { it.createdAt }
            }
            val others = activeConvo.participants.filter { it != currentUser.id }.mapNotNull { snapshot.users[it] }
            val headerTitle = if (activeConvo.kind == "dm") (others.firstOrNull()?.name ?: activeConvo.title) else activeConvo.title
            val isTyping = typingConvoIds.contains(activeConvo.id)
            var draft by remember { mutableStateOf("") }

            AgniCard(borderColor = AgniLine2) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    AvatarCircle(if (activeConvo.kind == "group") "CC" else headerTitle, size = 36.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(headerTitle, style = MaterialTheme.typography.titleMedium, color = AgniText)
                        Text(
                            text = when {
                                isTyping -> "typing…"
                                activeConvo.kind == "group" -> "${activeConvo.participants.size} participants"
                                else -> "direct message"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isTyping) AgniGreen else AgniFaint
                        )
                    }
                    StatusPill(if (isOnline) "live" else "offline queue", if (isOnline) PillTone.Green else PillTone.Amber)
                }

                Spacer(Modifier.height(10.dp))
                Box(Modifier.fillMaxWidth().height(1.dp).background(AgniLine))
                Spacer(Modifier.height(10.dp))

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(340.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (msgs.isEmpty()) {
                        Text("No messages yet — say hello!", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    } else {
                        msgs.forEach { m ->
                            val isMe = m.from == currentUser.id
                            val senderName = snapshot.users[m.from]?.name?.substringBefore(" ") ?: "?"
                            val pending = isMe && m.status != "synced"
                            val tick = if (isMe) {
                                when {
                                    pending -> " ⏳"
                                    m.readBy.any { it != currentUser.id } -> " ✓✓"
                                    else -> " ✓"
                                }
                            } else ""

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = if (isMe) Arrangement.End else Arrangement.Start
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(
                                        topStart = 14.dp,
                                        topEnd = 14.dp,
                                        bottomStart = if (isMe) 14.dp else 4.dp,
                                        bottomEnd = if (isMe) 4.dp else 14.dp
                                    ),
                                    color = if (isMe) Color(0xFFB45309) else AgniCard2,
                                    border = if (isMe) null else BorderStroke(1.dp, AgniLine),
                                    modifier = Modifier.widthIn(max = 280.dp)
                                ) {
                                    Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                                        Text(m.text, style = MaterialTheme.typography.bodyMedium, color = AgniText)
                                        Spacer(Modifier.height(3.dp))
                                        Text(
                                            text = "$senderName · ${fmtTime(m.createdAt)}$tick",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = AgniText.copy(alpha = 0.7f)
                                        )
                                    }
                                }
                            }
                        }
                        if (isTyping) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = AgniCard2,
                                border = BorderStroke(1.dp, AgniLine)
                            ) {
                                Text(
                                    text = "•••",
                                    color = AgniGreen,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AgniTextField(
                        value = draft,
                        onValueChange = {
                            draft = it
                            onTyping()
                        },
                        label = "",
                        placeholder = "Write a message… (works offline)",
                        modifier = Modifier.weight(1f).testTag("chat_message_input")
                    )
                    IconButton(
                        onClick = {
                            if (draft.isNotBlank()) {
                                onSendMessage(activeConvo.id, draft)
                                draft = ""
                            }
                        },
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(AgniBrand)
                            .testTag("chat_send_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Send,
                            contentDescription = "Send message",
                            tint = AgniBrandInk
                        )
                    }
                }
            }
        }
    }
}

/* ---------------- Cloud & Sync Console ---------------- */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CloudConsoleScreen(
    snapshot: AgniSnapshot,
    isOnline: Boolean,
    isDataSaver: Boolean,
    outbox: List<OutboxOp>,
    logs: List<CloudLogLine>,
    onToggleOnline: () -> Unit,
    onToggleDataSaver: () -> Unit,
    onReplaySync: () -> Unit
) {
    val pending = outbox.count { it.status == "pending" }
    val syncing = outbox.count { it.status == "syncing" }
    val colCounts = remember(snapshot) {
        listOf(
            "users" to snapshot.users.size,
            "courses" to snapshot.courses.size,
            "lessons" to snapshot.lessons.size,
            "quizzes" to snapshot.quizzes.size,
            "progress" to snapshot.progress.size,
            "doubts" to snapshot.doubts.size,
            "liveclasses" to snapshot.liveClasses.size,
            "notes" to snapshot.notes.size,
            "collab_notes" to snapshot.collabNotes.size,
            "assignments" to snapshot.assignments.size,
            "submissions" to snapshot.submissions.size,
            "messages" to snapshot.messages.size,
            "whiteboards" to snapshot.whiteboards.size
        )
    }
    val totalDocs = colCounts.sumOf { it.second }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(
            borderColor = if (isOnline) AgniSky.copy(alpha = 0.45f) else AgniBrand.copy(alpha = 0.5f),
            containerColor = if (isOnline) AgniSky.copy(alpha = 0.07f) else AgniBrand.copy(alpha = 0.08f)
        ) {
            Text(
                text = if (isOnline) "☁️ Connected to the AGNI cloud (simulated)." else "📴 You are offline.",
                style = MaterialTheme.typography.titleSmall,
                color = AgniText
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (pending > 0) "$pending write(s) queued in the local Room outbox and will sync automatically on reconnect."
                else "The outbox is empty — everything is synced.",
                style = MaterialTheme.typography.bodySmall,
                color = AgniMuted
            )
        }

        AgniCard {
            Text("Sync status", style = MaterialTheme.typography.titleMedium, color = AgniText)
            Spacer(Modifier.height(10.dp))
            KeyValueRow("Network", if (isOnline) "🟢 online" else "🔴 offline")
            KeyValueRow("Data saver", if (isDataSaver) "🐌 throttled" else "normal")
            KeyValueRow("Outbox", "${outbox.size} ops")
            KeyValueRow("Pending", "$pending")
            KeyValueRow("In flight", "$syncing")
            KeyValueRow("Conflict policy", "Last-write-wins")
            KeyValueRow("Storage", "Room SQLite (offline-first)")
            Spacer(Modifier.height(12.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                AgniPrimaryButton(
                    text = if (isOnline) "Simulate going offline" else "Reconnect now",
                    onClick = onToggleOnline,
                    testTag = "cloud_toggle_online_button"
                )
                AgniSecondaryButton(
                    text = if (isDataSaver) "Disable data-saver" else "Enable data-saver",
                    onClick = onToggleDataSaver
                )
                AgniSecondaryButton(
                    text = "Replay sync",
                    onClick = onReplaySync
                )
            }
        }

        AgniCard {
            Text("Collections (local Room snapshot)", style = MaterialTheme.typography.titleMedium, color = AgniText)
            Spacer(Modifier.height(8.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                colCounts.forEach { (name, count) ->
                    StatusPill("$name · $count", PillTone.Blue)
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = "$totalDocs documents cached locally. Every screen reads the Room snapshot first — instant online or offline.",
                style = MaterialTheme.typography.bodySmall,
                color = AgniMuted
            )
        }

        SectionHeader("Outbox — queued writes")
        AgniCard {
            val recentOps = outbox.reversed().take(25)
            if (recentOps.isEmpty()) {
                EmptyStateBox("✅", "No queued operations — everything is synced.")
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    recentOps.forEach { op ->
                        val tone = when (op.status) {
                            "done" -> PillTone.Green
                            "syncing" -> PillTone.Amber
                            else -> PillTone.Red
                        }
                        AgniCard(containerColor = AgniBg2, contentPadding = 10.dp) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = "${op.col}/${op.docId.take(12)}",
                                    fontFamily = MonoFontFamily,
                                    fontSize = 12.sp,
                                    color = AgniText,
                                    modifier = Modifier.weight(1f)
                                )
                                StatusPill(op.status, tone)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = (op.meta.ifBlank { "set" }) + " · " + if (op.status == "done" && op.syncedAt != null) "synced ${fmtTime(op.syncedAt)}" else "queued ${fmtTime(op.queuedAt)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = AgniFaint
                            )
                        }
                    }
                }
            }
        }

        SectionHeader("Cloud console log")
        Surface(
            shape = RoundedCornerShape(12.dp),
            color = AgniTerminalBg,
            border = BorderStroke(1.dp, AgniLine),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .padding(12.dp)
                    .height(220.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                logs.forEach { line ->
                    val tagCol = when (line.tag) {
                        "ok" -> AgniGreen
                        "err" -> AgniRed
                        "write" -> AgniBrand2
                        else -> AgniSky
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(fmtTime(line.ts), fontFamily = MonoFontFamily, fontSize = 11.sp, color = AgniFaint)
                        Text(line.tag.uppercase(), fontFamily = MonoFontFamily, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = tagCol)
                        Text(line.msg, fontFamily = MonoFontFamily, fontSize = 11.sp, color = AgniMuted)
                    }
                }
            }
        }
    }
}

@Composable
private fun KeyValueRow(k: String, v: String) {
    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(k, style = MaterialTheme.typography.bodySmall, color = AgniMuted, modifier = Modifier.width(120.dp))
        Text(v, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold, color = AgniText)
    }
}

/* ---------------- Course Studio (Teacher) ---------------- */
@Composable
fun StudioScreen(
    snapshot: AgniSnapshot,
    currentUser: UserProfile,
    onOpenCourse: (String) -> Unit,
    onCreateCourse: (String, String, String, String, String, String, String) -> Unit,
    onUpdateCourse: (String, String, String, Boolean) -> Unit,
    onDeleteCourse: (String) -> Unit,
    onUpdateQuizPassScore: (String, Int) -> Unit,
    onOpenCurationDashboard: () -> Unit
) {
    val mine = snapshot.courses.values.filter { it.teacherId == currentUser.id }
    var showNewCourse by remember { mutableStateOf(false) }
    var editCourseId by remember { mutableStateOf<String?>(null) }
    var editQuizId by remember { mutableStateOf<String?>(null) }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Course Studio", style = MaterialTheme.typography.titleLarge, color = AgniText)
                    Text("Drafts work offline and sync automatically when reconnected.", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                }
                AgniPrimaryButton("+ New", onClick = { showNewCourse = true })
            }
            Spacer(Modifier.height(10.dp))
            val picks = snapshot.collabNotes.values.count { it.highlighted }
            AgniSecondaryButton(
                text = "⭐ Curate Student Notes ($picks/${snapshot.collabNotes.size} highlighted)",
                onClick = onOpenCurationDashboard,
                modifier = Modifier.fillMaxWidth(),
                testTag = "studio_open_curation_button"
            )
        }

        mine.forEach { cs ->
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                CourseCardView(
                    course = cs,
                    completedCount = null,
                    isTeacher = true,
                    onClick = { onOpenCourse(cs.id) }
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AgniSecondaryButton("Open", onClick = { onOpenCourse(cs.id) }, modifier = Modifier.weight(1f))
                    AgniSecondaryButton("Edit", onClick = { editCourseId = cs.id }, modifier = Modifier.weight(1f))
                    AgniSecondaryButton("Delete", onClick = { onDeleteCourse(cs.id) }, danger = true)
                }
            }
        }

        SectionHeader("Quiz builder")
        snapshot.quizzes.values.forEach { q ->
            val cs = snapshot.courses[q.courseId]
            AgniCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(q.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                        Text("${cs?.title ?: "—"} · ${q.questions.size} questions · pass ${q.passScore}%", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    }
                    AgniSecondaryButton("Edit", onClick = { editQuizId = q.id })
                }
            }
        }
    }

    if (showNewCourse) {
        var title by remember { mutableStateOf("") }
        var subject by remember { mutableStateOf("Document AI") }
        var desc by remember { mutableStateOf("") }
        var emoji by remember { mutableStateOf("📘") }
        AlertDialog(
            onDismissRequest = { showNewCourse = false },
            containerColor = AgniCard,
            title = { Text("Create a new course", color = AgniText) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    AgniTextField(title, { title = it }, "Course title", placeholder = "e.g. Local RAG Workflows")
                    AgniTextField(subject, { subject = it }, "Subject")
                    AgniTextField(emoji, { emoji = it }, "Emoji")
                    AgniTextField(desc, { desc = it }, "Description", singleLine = false, minLines = 3)
                }
            },
            confirmButton = {
                AgniPrimaryButton("Create course", onClick = {
                    if (title.isNotBlank()) {
                        onCreateCourse(title, subject, "Ecosystem", desc, emoji, "#FF7A1A", "#B45309")
                        showNewCourse = false
                    }
                })
            },
            dismissButton = { TextButton(onClick = { showNewCourse = false }) { Text("Cancel", color = AgniMuted) } }
        )
    }

    editCourseId?.let { cid ->
        val cs = snapshot.courses[cid]
        if (cs != null) {
            var title by remember(cid) { mutableStateOf(cs.title) }
            var desc by remember(cid) { mutableStateOf(cs.description) }
            var pub by remember(cid) { mutableStateOf(cs.published) }
            AlertDialog(
                onDismissRequest = { editCourseId = null },
                containerColor = AgniCard,
                title = { Text("Edit course", color = AgniText) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        AgniTextField(title, { title = it }, "Title")
                        AgniTextField(desc, { desc = it }, "Description", singleLine = false, minLines = 3)
                        FilterChip(
                            selected = pub,
                            onClick = { pub = !pub },
                            label = { Text(if (pub) "Published — visible to students" else "Draft — teacher only") }
                        )
                    }
                },
                confirmButton = {
                    AgniPrimaryButton("Save", onClick = {
                        onUpdateCourse(cid, title, desc, pub)
                        editCourseId = null
                    })
                },
                dismissButton = { TextButton(onClick = { editCourseId = null }) { Text("Cancel", color = AgniMuted) } }
            )
        }
    }

    editQuizId?.let { qid ->
        val q = snapshot.quizzes[qid]
        if (q != null) {
            var passText by remember(qid) { mutableStateOf(q.passScore.toString()) }
            AlertDialog(
                onDismissRequest = { editQuizId = null },
                containerColor = AgniCard,
                title = { Text("Edit ${q.title}", color = AgniText) },
                text = {
                    AgniTextField(passText, { passText = it }, "Pass score (%)")
                },
                confirmButton = {
                    AgniPrimaryButton("Save", onClick = {
                        onUpdateQuizPassScore(qid, passText.toIntOrNull() ?: q.passScore)
                        editQuizId = null
                    })
                },
                dismissButton = { TextButton(onClick = { editQuizId = null }) { Text("Cancel", color = AgniMuted) } }
            )
        }
    }
}

/* ---------------- Global Search ---------------- */
@Composable
fun SearchScreen(
    query: String,
    snapshot: AgniSnapshot,
    onQueryChange: (String) -> Unit,
    onNavigate: (AgniScreen) -> Unit
) {
    val q = query.trim().lowercase()
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard {
            AgniTextField(
                value = query,
                onValueChange = onQueryChange,
                label = "Search everything offline",
                placeholder = "Search courses, repos, lessons, doubts, notes…"
            )
        }
        if (q.isBlank()) {
            EmptyStateBox("🔍", "Type a keyword (e.g. WebGPU, FSRS, OpenTutor, Ollama) to search across the entire AGNI ecosystem.")
        } else {
            val courses = snapshot.courses.values.filter { it.title.lowercase().contains(q) || it.description.lowercase().contains(q) }
            val lessons = snapshot.lessons.values.filter { it.title.lowercase().contains(q) || it.repo.lowercase().contains(q) }
            val doubts = snapshot.doubts.values.filter { it.title.lowercase().contains(q) || it.body.lowercase().contains(q) }
            val notes = snapshot.notes.values.filter { it.title.lowercase().contains(q) || it.body.lowercase().contains(q) }

            if (courses.isEmpty() && lessons.isEmpty() && doubts.isEmpty() && notes.isEmpty()) {
                EmptyStateBox("🔍", "No results for “$query”.")
            } else {
                if (courses.isNotEmpty()) {
                    SectionHeader("Courses (${courses.size})")
                    courses.forEach { cs ->
                        AgniCard(onClick = { onNavigate(AgniScreen.CourseDetail(cs.id)) }) {
                            Text("${cs.emoji} ${cs.title}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text(cs.description, style = MaterialTheme.typography.bodySmall, color = AgniMuted, maxLines = 2)
                        }
                    }
                }
                if (lessons.isNotEmpty()) {
                    SectionHeader("Ecosystem Lessons (${lessons.size})")
                    lessons.forEach { l ->
                        AgniCard(onClick = { onNavigate(AgniScreen.LessonPlayer(l.id)) }) {
                            Text(l.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            if (l.repo.isNotBlank()) {
                                Text(l.repo, fontFamily = MonoFontFamily, fontSize = 12.sp, color = AgniBrand2)
                            }
                        }
                    }
                }
                if (doubts.isNotEmpty()) {
                    SectionHeader("Doubts (${doubts.size})")
                    doubts.forEach { d ->
                        AgniCard(onClick = { onNavigate(AgniScreen.DoubtDetail(d.id)) }) {
                            Text("🙋 ${d.title}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                        }
                    }
                }
                if (notes.isNotEmpty()) {
                    SectionHeader("Notes (${notes.size})")
                    notes.forEach { n ->
                        AgniCard(onClick = { onNavigate(AgniScreen.NotesLibrary(n.courseId)) }) {
                            Text("📑 ${n.title}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                        }
                    }
                }
            }
        }
    }
}
