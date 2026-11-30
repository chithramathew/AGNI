package com.example.ui.components

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.OpenInNew
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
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
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.Course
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
import com.example.ui.theme.AgniTerminalBg
import com.example.ui.theme.AgniTerminalText
import com.example.ui.theme.AgniText
import com.example.ui.theme.MonoFontFamily
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun fmtTime(ts: Long): String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(ts))
fun fmtDate(ts: Long): String = SimpleDateFormat("MMM d", Locale.getDefault()).format(Date(ts))
fun fmtDateTime(ts: Long): String = SimpleDateFormat("MMM d HH:mm", Locale.getDefault()).format(Date(ts))

fun initialsOf(name: String?): String {
    if (name.isNullOrBlank()) return "?"
    return name.trim().split(Regex("\\s+")).take(2).joinToString("") { it.take(1).uppercase() }
}

fun parseHexColor(hex: String, fallback: Color = AgniBrand): Color {
    return runCatching {
        Color(android.graphics.Color.parseColor(hex))
    }.getOrDefault(fallback)
}

enum class PillTone { Amber, Green, Red, Blue, Purple, Gray }

@Composable
fun StatusPill(
    text: String,
    tone: PillTone = PillTone.Gray,
    modifier: Modifier = Modifier
) {
    val (bg, fg) = when (tone) {
        PillTone.Amber -> AgniBrand.copy(alpha = 0.16f) to AgniBrand2
        PillTone.Green -> AgniGreen.copy(alpha = 0.16f) to AgniGreen
        PillTone.Red -> AgniRed.copy(alpha = 0.16f) to AgniRed
        PillTone.Blue -> AgniSky.copy(alpha = 0.16f) to AgniSky
        PillTone.Purple -> AgniPurple.copy(alpha = 0.16f) to AgniPurple
        PillTone.Gray -> AgniCard2 to AgniMuted
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(99.dp))
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 3.dp)
    ) {
        Text(
            text = text,
            color = fg,
            style = MaterialTheme.typography.labelMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

fun statusPillTone(status: String): PillTone = when {
    status.startsWith("VERIFIED") -> PillTone.Green
    status.startsWith("LOW") -> PillTone.Gray
    status.startsWith("REPLACED") || status.startsWith("SHELVED") -> PillTone.Red
    else -> PillTone.Amber
}

fun licensePillTone(license: String): PillTone =
    if (license == "MIT" || license == "Apache-2.0") PillTone.Blue else PillTone.Red

@Composable
fun AgniCard(
    modifier: Modifier = Modifier,
    borderColor: Color = AgniLine,
    containerColor: Color = AgniCard,
    onClick: (() -> Unit)? = null,
    contentPadding: Dp = 16.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(14.dp)
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clip(shape).clickable(onClick = onClick) else Modifier),
        shape = shape,
        color = containerColor,
        border = BorderStroke(1.dp, borderColor)
    ) {
        Column(
            modifier = Modifier.padding(contentPadding),
            content = content
        )
    }
}

@Composable
fun AgniPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    testTag: String? = null
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .minimumInteractiveComponentSize()
            .then(if (testTag != null) Modifier.testTag(testTag) else Modifier),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = AgniBrand,
            contentColor = AgniBrandInk,
            disabledContainerColor = AgniLine2,
            disabledContentColor = AgniFaint
        )
    ) {
        Text(text, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun AgniSecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    danger: Boolean = false,
    testTag: String? = null
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .minimumInteractiveComponentSize()
            .then(if (testTag != null) Modifier.testTag(testTag) else Modifier),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, if (danger) AgniRed.copy(alpha = 0.5f) else AgniLine2),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = if (danger) AgniRed.copy(alpha = 0.1f) else AgniCard2,
            contentColor = if (danger) AgniRed else AgniText
        )
    ) {
        Text(text, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun AgniProgressBar(
    progress: Float,
    modifier: Modifier = Modifier,
    tone: PillTone = PillTone.Amber
) {
    val clamped = progress.coerceIn(0f, 1f)
    val brush = when (tone) {
        PillTone.Green -> Brush.horizontalGradient(listOf(Color(0xFF059669), AgniGreen))
        PillTone.Blue -> Brush.horizontalGradient(listOf(Color(0xFF0EA5E9), AgniSky))
        else -> Brush.horizontalGradient(listOf(AgniBrand, AgniBrand2))
    }
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(8.dp)
            .clip(RoundedCornerShape(99.dp))
            .background(AgniBg2)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(clamped)
                .height(8.dp)
                .clip(RoundedCornerShape(99.dp))
                .background(brush)
        )
    }
}

@Composable
fun AvatarCircle(
    name: String,
    isMe: Boolean = false,
    size: Dp = 36.dp,
    modifier: Modifier = Modifier
) {
    val brush = if (isMe) {
        Brush.linearGradient(listOf(AgniBrand, Color(0xFFD97706)))
    } else {
        Brush.linearGradient(listOf(AgniBrand2, Color(0xFF0369A1)))
    }
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(brush),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initialsOf(name),
            color = if (isMe) AgniBrandInk else Color.White,
            fontWeight = FontWeight.Bold,
            fontSize = (size.value * 0.36f).sp
        )
    }
}

@Composable
fun StatTile(
    value: String,
    label: String,
    modifier: Modifier = Modifier,
    active: Boolean = false,
    onClick: (() -> Unit)? = null
) {
    AgniCard(
        modifier = modifier,
        borderColor = if (active) AgniBrand else AgniLine,
        containerColor = if (active) AgniBrand.copy(alpha = 0.1f) else AgniCard,
        onClick = onClick,
        contentPadding = 12.dp
    ) {
        Text(
            text = value,
            style = MaterialTheme.typography.headlineSmall,
            color = if (active) AgniBrand2 else AgniText,
            fontWeight = FontWeight.ExtraBold
        )
        Spacer(Modifier.height(2.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = AgniMuted,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun SectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 14.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = AgniText,
            modifier = Modifier.weight(1f)
        )
        if (trailing != null) trailing()
    }
}

@Composable
fun EmptyStateBox(
    emoji: String,
    message: String,
    modifier: Modifier = Modifier,
    action: (@Composable () -> Unit)? = null
) {
    AgniCard(modifier = modifier) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(emoji, fontSize = 36.sp)
            Spacer(Modifier.height(8.dp))
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                color = AgniFaint,
                textAlign = TextAlign.Center
            )
            if (action != null) {
                Spacer(Modifier.height(12.dp))
                action()
            }
        }
    }
}

@Composable
fun OfflineSyncBanner(
    pendingCount: Int,
    onGoCloud: () -> Unit
) {
    Surface(
        color = AgniBrand.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, AgniBrand.copy(alpha = 0.4f)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onGoCloud)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Outlined.CloudOff,
                contentDescription = "Offline mode",
                tint = AgniBrand2,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = "Offline mode — reads work locally and ${if (pendingCount > 0) "$pendingCount queued writes" else "writes"} will sync when reconnected.",
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFFFDE68A),
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
fun TerminalCodeBlock(
    code: String,
    label: String = "Run it",
    modifier: Modifier = Modifier
) {
    val clipboard = LocalClipboardManager.current
    var copied by remember(code) { mutableStateOf(false) }

    Column(modifier = modifier.fillMaxWidth()) {
        if (label.isNotBlank()) {
            Text(
                text = label.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = AgniBrand2,
                modifier = Modifier.padding(bottom = 6.dp)
            )
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(AgniTerminalBg)
                .border(1.dp, AgniLine2, RoundedCornerShape(12.dp))
                .animateContentSize()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(0.dp, Color.Transparent)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Box(Modifier.size(9.dp).clip(CircleShape).background(AgniRed))
                    Box(Modifier.size(9.dp).clip(CircleShape).background(AgniBrand2))
                    Box(Modifier.size(9.dp).clip(CircleShape).background(AgniGreen))
                }
                Spacer(Modifier.width(10.dp))
                Text(
                    text = "TERMINAL",
                    style = MaterialTheme.typography.labelSmall,
                    color = AgniBrand2,
                    modifier = Modifier.weight(1f)
                )
                Surface(
                    onClick = {
                        clipboard.setText(AnnotatedString(code))
                        copied = true
                    },
                    shape = RoundedCornerShape(7.dp),
                    color = AgniCard2,
                    border = BorderStroke(1.dp, if (copied) AgniGreen else AgniLine2),
                    modifier = Modifier.testTag("copy_code_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = if (copied) Icons.Outlined.Check else Icons.Outlined.ContentCopy,
                            contentDescription = "Copy terminal commands",
                            tint = if (copied) AgniGreen else AgniText,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = if (copied) "Copied" else "Copy",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (copied) AgniGreen else AgniText
                        )
                    }
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(AgniLine)
            )
            Text(
                text = code,
                fontFamily = MonoFontFamily,
                fontSize = 12.5.sp,
                lineHeight = 20.sp,
                color = AgniTerminalText,
                modifier = Modifier.padding(14.dp)
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RepoMetaBar(
    repo: String,
    status: String,
    license: String,
    kind: String,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = AgniBg2,
        border = BorderStroke(1.dp, AgniLine)
    ) {
        FlowRow(
            modifier = Modifier.padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .clickable {
                        runCatching {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/$repo"))
                            context.startActivity(intent)
                        }
                    }
                    .padding(vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = "github.com/$repo",
                    fontFamily = MonoFontFamily,
                    fontSize = 12.5.sp,
                    color = AgniBrand2,
                    textDecoration = TextDecoration.Underline
                )
                Icon(
                    imageVector = Icons.Outlined.OpenInNew,
                    contentDescription = "Open GitHub repository",
                    tint = AgniBrand2,
                    modifier = Modifier.size(13.dp)
                )
            }
            StatusPill(status, statusPillTone(status))
            StatusPill(license, licensePillTone(license))
            StatusPill(kind, PillTone.Gray)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CourseCardView(
    course: Course,
    completedCount: Int?,
    isTeacher: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val c0 = parseHexColor(course.color0, AgniBrand)
    val c1 = parseHexColor(course.color1, AgniBrand2)
    val total = course.lessons.size
    val pct = if (total > 0 && completedCount != null) (100f * completedCount / total).toInt() else 0

    AgniCard(
        modifier = modifier.testTag("course_card_${course.id}"),
        onClick = onClick,
        contentPadding = 14.dp
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(82.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Brush.linearGradient(listOf(c0, c1))),
            contentAlignment = Alignment.Center
        ) {
            Text(course.emoji, fontSize = 34.sp)
        }
        Spacer(Modifier.height(10.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            StatusPill(course.subject, PillTone.Gray)
            StatusPill(course.grad, PillTone.Gray)
            if (!course.published) StatusPill("Draft", PillTone.Amber)
        }
        Spacer(Modifier.height(8.dp))
        Text(
            text = course.title,
            style = MaterialTheme.typography.titleMedium,
            color = AgniText,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = "🧑🏫 ${course.teacherName} · 📖 $total lessons" + if (isTeacher) " · 👥 ${course.enrolled.size}" else "",
            style = MaterialTheme.typography.bodySmall,
            color = AgniMuted
        )
        if (!isTeacher && completedCount != null) {
            Spacer(Modifier.height(10.dp))
            AgniProgressBar(progress = if (total > 0) completedCount.toFloat() / total else 0f)
            Spacer(Modifier.height(4.dp))
            Text(
                text = "$pct% complete",
                style = MaterialTheme.typography.bodySmall,
                color = AgniFaint
            )
        }
    }
}
