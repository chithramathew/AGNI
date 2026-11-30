package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.theme.AgniBg
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniBrandInk
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniLine2
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniRed
import com.example.ui.theme.AgniText
import com.example.ui.theme.MonoFontFamily
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AuthScreen(
    onSignIn: suspend (String, String) -> Result<*>,
    onSignUp: suspend (String, String, String, String) -> Result<*>
) {
    var isSignUp by remember { mutableStateOf(false) }
    var role by remember { mutableStateOf("student") }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (loading) return
        loading = true
        errorMsg = null
        scope.launch {
            val res = if (isSignUp) onSignUp(name, email, password, role) else onSignIn(email, password)
            loading = false
            res.onFailure { errorMsg = it.message ?: "Authentication failed" }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(AgniBg, AgniBg2, AgniBg)
                )
            )
            .safeDrawingPadding()
            .imePadding(),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 540.dp)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Hero Banner Card
            AgniCard(contentPadding = 0.dp, borderColor = AgniLine2) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(148.dp)
                ) {
                    Image(
                        painter = painterResource(R.drawable.img_agni_hero),
                        contentDescription = "AGNI EDU hero artwork",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(
                                        AgniBg.copy(alpha = 0.25f),
                                        AgniBg2.copy(alpha = 0.92f)
                                    )
                                )
                            )
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(16.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Brush.linearGradient(listOf(AgniBrand, Color(0xFFD97706)))),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("🔥", fontSize = 16.sp)
                            }
                            Text(
                                text = buildAnnotatedString {
                                    withStyle(SpanStyle(color = AgniText, fontWeight = FontWeight.ExtraBold)) {
                                        append("AGNI")
                                    }
                                    withStyle(SpanStyle(color = AgniBrand, fontWeight = FontWeight.ExtraBold)) {
                                        append("EDU")
                                    }
                                },
                                style = MaterialTheme.typography.titleLarge
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Learn the AGNI ecosystem anywhere — even offline.",
                            style = MaterialTheme.typography.titleMedium,
                            color = AgniText
                        )
                    }
                }
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Twenty verified open-source projects — cloned, licensed and fact-checked — taught as interactive lessons across six courses.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("📴 Offline outbox", style = MaterialTheme.typography.labelMedium, color = AgniBrand2)
                        Text("☁️ Simulated sync", style = MaterialTheme.typography.labelMedium, color = AgniBrand2)
                        Text("🏅 XP & badges", style = MaterialTheme.typography.labelMedium, color = AgniBrand2)
                    }
                }
            }

            // Auth Form Card
            AgniCard(borderColor = AgniLine2) {
                Text(
                    text = if (isSignUp) "Create your account" else "Welcome back",
                    style = MaterialTheme.typography.headlineSmall,
                    color = AgniText
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (isSignUp) "Pick your role, then join AGNI EDU in seconds." else "Sign in to continue your learning.",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted
                )

                if (isSignUp) {
                    Spacer(Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        RoleCard(
                            emoji = "🎓",
                            title = "Student",
                            desc = "Learn & earn badges",
                            selected = role == "student",
                            onClick = { role = "student" },
                            modifier = Modifier.weight(1f).testTag("role_student")
                        )
                        RoleCard(
                            emoji = "🧑🏫",
                            title = "Teacher",
                            desc = "Build & grade courses",
                            selected = role == "teacher",
                            onClick = { role = "teacher" },
                            modifier = Modifier.weight(1f).testTag("role_teacher")
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    AgniTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = "Full name",
                        placeholder = "e.g. Kofi Mensah",
                        imeAction = ImeAction.Next,
                        modifier = Modifier.testTag("auth_name_input")
                    )
                }

                Spacer(Modifier.height(12.dp))
                AgniTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = "Email",
                    placeholder = "you@school.org",
                    keyboardType = KeyboardType.Email,
                    imeAction = ImeAction.Next,
                    modifier = Modifier.testTag("auth_email_input")
                )

                Spacer(Modifier.height(12.dp))
                AgniTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = "Password",
                    placeholder = "At least 4 characters",
                    isPassword = true,
                    imeAction = ImeAction.Done,
                    onDone = { submit() },
                    modifier = Modifier.testTag("auth_password_input")
                )

                if (errorMsg != null) {
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = errorMsg!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniRed
                    )
                }

                Spacer(Modifier.height(16.dp))
                AgniPrimaryButton(
                    text = if (loading) "Signing in…" else if (isSignUp) "Create account" else "Sign in",
                    onClick = { submit() },
                    enabled = !loading,
                    modifier = Modifier.fillMaxWidth(),
                    testTag = "auth_submit_button"
                )

                Spacer(Modifier.height(6.dp))
                TextButton(
                    onClick = {
                        isSignUp = !isSignUp
                        errorMsg = null
                    },
                    modifier = Modifier.align(Alignment.CenterHorizontally).testTag("auth_toggle_mode")
                ) {
                    Text(
                        text = if (isSignUp) "Already have an account? Sign in" else "New here? Create an account",
                        color = AgniBrand2
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(AgniLine)
                )
                Spacer(Modifier.height(12.dp))

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Quick demo accounts (password ",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                    Text(
                        text = "demo123",
                        fontFamily = MonoFontFamily,
                        fontSize = 12.sp,
                        color = AgniBrand2
                    )
                    Text("):", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                }
                Spacer(Modifier.height(8.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AgniSecondaryButton(
                        text = "🧑🏫 Teacher — Priya",
                        onClick = {
                            if (!loading) {
                                loading = true
                                scope.launch {
                                    onSignIn("teacher@agni.app", "demo123")
                                    loading = false
                                }
                            }
                        },
                        testTag = "demo_teacher_button"
                    )
                    AgniSecondaryButton(
                        text = "🎓 Student — Ada",
                        onClick = {
                            if (!loading) {
                                loading = true
                                scope.launch {
                                    onSignIn("student@agni.app", "demo123")
                                    loading = false
                                }
                            }
                        },
                        testTag = "demo_student_button"
                    )
                }
            }
        }
    }
}

@Composable
private fun RoleCard(
    emoji: String,
    title: String,
    desc: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(12.dp),
        color = if (selected) AgniBrand.copy(alpha = 0.1f) else AgniBg2,
        border = BorderStroke(1.dp, if (selected) AgniBrand else AgniLine)
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text("$emoji $title", style = MaterialTheme.typography.titleSmall, color = AgniText)
            Spacer(Modifier.height(2.dp))
            Text(desc, style = MaterialTheme.typography.bodySmall, color = AgniFaint)
        }
    }
}

@Composable
fun AgniTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    isPassword: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Default,
    onDone: () -> Unit = {}
) {
    Column(modifier = modifier.fillMaxWidth()) {
        if (label.isNotBlank()) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = AgniMuted,
                modifier = Modifier.padding(bottom = 5.dp)
            )
        }
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            placeholder = { Text(placeholder, color = AgniFaint) },
            singleLine = singleLine,
            minLines = minLines,
            visualTransformation = if (isPassword) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
            keyboardActions = KeyboardActions(onDone = { onDone() }),
            shape = RoundedCornerShape(10.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = AgniBg2,
                unfocusedContainerColor = AgniBg2,
                focusedBorderColor = AgniBrand,
                unfocusedBorderColor = AgniLine,
                focusedTextColor = AgniText,
                unfocusedTextColor = AgniText,
                cursorColor = AgniBrand
            ),
            modifier = Modifier.fillMaxWidth()
        )
    }
}

private data class OnboardSlide(val emoji: String, val title: String, val body: String)

private val ONBOARD_SLIDES = listOf(
    OnboardSlide("🔥", "Welcome to AGNI EDU", "Twenty ecosystem sources as interactive lessons — run commands, licenses and correction records included — all working even without internet."),
    OnboardSlide("📴", "Learn offline, sync later", "Open a lesson on the bus, take a quiz in the garden, message your teacher from anywhere. Every change is queued and syncs the moment you reconnect."),
    OnboardSlide("🙋", "Ask doubts, get answers", "Stuck on a question? Post it to the Doubts Board and get explanations from teachers and classmates."),
    OnboardSlide("🏅", "Earn XP, streaks & badges", "Every lesson and quiz grows your XP. Keep a daily streak, collect all 10 badges, and climb the ecosystem leaderboard!")
)

@Composable
fun OnboardingScreen(
    onFinish: () -> Unit
) {
    var index by remember { mutableIntStateOf(0) }
    val slide = ONBOARD_SLIDES[index]
    val isLast = index == ONBOARD_SLIDES.lastIndex

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(AgniBg)
            .safeDrawingPadding()
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        AgniCard(
            modifier = Modifier.widthIn(max = 460.dp),
            borderColor = AgniLine2,
            contentPadding = 26.dp
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(slide.emoji, fontSize = 64.sp)
                Spacer(Modifier.height(14.dp))
                Text(
                    text = slide.title,
                    style = MaterialTheme.typography.headlineSmall,
                    color = AgniText,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(10.dp))
                Text(
                    text = slide.body,
                    style = MaterialTheme.typography.bodyMedium,
                    color = AgniMuted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.height(84.dp)
                )
                Spacer(Modifier.height(12.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ONBOARD_SLIDES.indices.forEach { j ->
                        Box(
                            modifier = Modifier
                                .width(if (j == index) 24.dp else 8.dp)
                                .height(8.dp)
                                .clip(RoundedCornerShape(99.dp))
                                .background(if (j == index) AgniBrand else AgniLine2)
                        )
                    }
                }
                Spacer(Modifier.height(22.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    AgniSecondaryButton(
                        text = "Skip",
                        onClick = onFinish,
                        testTag = "onboarding_skip_button"
                    )
                    AgniPrimaryButton(
                        text = if (isLast) "Start learning 🚀" else "Next",
                        onClick = {
                            if (isLast) onFinish() else index++
                        },
                        modifier = Modifier.weight(1f),
                        testTag = "onboarding_next_button"
                    )
                }
                Spacer(Modifier.height(14.dp))
                Text(
                    text = "🔥 AGNI EDU · ecosystem learning",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniFaint
                )
            }
        }
    }
}
