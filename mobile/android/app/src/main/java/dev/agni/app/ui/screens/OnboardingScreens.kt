package dev.agni.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.CustomCredential
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import dev.agni.app.BuildConfig
import dev.agni.app.ui.components.AgniCard
import dev.agni.core.ConsentPurpose
import dev.agni.core.ConsentState
import kotlinx.coroutines.launch

/**
 * First run: consent, then identity. Both are explicit choices.
 *
 * The consent screen is not a wall of text with one "accept" button: each
 * purpose is a separate switch, everything optional defaults to off, and the
 * learner can start using the app without an account at all.
 */
@Composable
fun ConsentScreen(
    consent: ConsentState,
    onToggle: (ConsentPurpose, Boolean) -> Unit,
    onAcceptAll: () -> Unit,
    onContinue: () -> Unit,
) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("AGNI", style = MaterialTheme.typography.displaySmall)
        Text(
            "Open source learning intelligence. Learn, teach and revise offline — the AI is optional.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        AgniCard {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Your data, your call", style = MaterialTheme.typography.titleLarge)
                Text(
                    "Nothing optional is switched on until you switch it on. You can change or withdraw any of this later in the Privacy centre, and withdrawal takes effect immediately.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        PurposeRow(
            title = "On-device learning (required)",
            body = "Lessons, quizzes, flashcards and notes are stored on this device. AGNI cannot run without this.",
            checked = consent.isGranted(ConsentPurpose.CORE_LOCAL),
            locked = true,
            onCheckedChange = { onToggle(ConsentPurpose.CORE_LOCAL, it) },
        )
        PurposeRow(
            title = "Cloud AI",
            body = "Sends your question (personal details removed first) to Google's Gemini to answer. Off means the tutor answers from your offline library only.",
            checked = consent.isGranted(ConsentPurpose.CLOUD_AI),
            onCheckedChange = { onToggle(ConsentPurpose.CLOUD_AI, it) },
        )
        PurposeRow(
            title = "Usage analytics",
            body = "Anonymous feature counts, so we know which lessons need work. No content, no identifiers.",
            checked = consent.isGranted(ConsentPurpose.ANALYTICS),
            onCheckedChange = { onToggle(ConsentPurpose.ANALYTICS, it) },
        )
        PurposeRow(
            title = "Crash reports",
            body = "A stack trace when the app fails, so it can be fixed. Off by default.",
            checked = consent.isGranted(ConsentPurpose.CRASH),
            onCheckedChange = { onToggle(ConsentPurpose.CRASH, it) },
        )
        PurposeRow(
            title = "Personalised practice",
            body = "Uses your progress and AI to pick what to practise next. Requires Cloud AI.",
            checked = consent.isGranted(ConsentPurpose.PERSONALISATION),
            onCheckedChange = { onToggle(ConsentPurpose.PERSONALISATION, it) },
        )

        Button(onClick = onContinue, modifier = Modifier.fillMaxWidth().height(52.dp)) {
            Text("Continue with these choices")
        }
        TextButton(onClick = { onAcceptAll(); onContinue() }, modifier = Modifier.fillMaxWidth()) {
            Text("Turn everything on")
        }
        Text(
            "Policy version ${dev.agni.app.data.repo.AgniRepository.POLICY_VERSION} · " +
                "Full text at agni.dev/privacy. You can export or delete everything at any time.",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun PurposeRow(
    title: String,
    body: String,
    checked: Boolean,
    locked: Boolean = false,
    onCheckedChange: (Boolean) -> Unit,
) {
    AgniCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(2.dp))
                Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Spacer(Modifier.height(0.dp))
            if (locked) {
                Checkbox(checked = true, onCheckedChange = null, enabled = false)
            } else {
                Switch(checked = checked, onCheckedChange = onCheckedChange)
            }
        }
    }
}

@Composable
fun AuthScreen(
    busy: Boolean,
    onSignIn: (String, String, Boolean, String) -> Unit,
    onGoogleSignIn: (String) -> Unit,
    onContinueOffline: () -> Unit,
    onSkip: () -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var isNew by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Sign in to sync", style = MaterialTheme.typography.headlineMedium)
        Text(
            "An account is only needed for multi-device sync and the doubts board. Everything else works without one.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        if (isNew) {
            OutlinedTextField(name, { name = it }, label = { Text("Display name") }, modifier = Modifier.fillMaxWidth())
        }
        OutlinedTextField(
            email, { email = it },
            label = { Text("Email") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            password, { password = it },
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            modifier = Modifier.fillMaxWidth(),
        )

        Button(
            onClick = { onSignIn(email, password, isNew, name) },
            enabled = !busy && email.isNotBlank() && password.length >= 6,
            modifier = Modifier.fillMaxWidth().height(52.dp),
        ) {
            if (busy) CircularProgressIndicator(Modifier.height(20.dp)) else Text(if (isNew) "Create account" else "Sign in")
        }

        if (BuildConfig.GOOGLE_WEB_CLIENT_ID.isNotBlank()) {
            TextButton(
                onClick = {
                    scope.launch {
                        runCatching {
                            val manager = CredentialManager.create(context)
                            val request = GetCredentialRequest.Builder()
                                .addCredentialOption(
                                    GetGoogleIdOption.Builder()
                                        .setServerClientId(BuildConfig.GOOGLE_WEB_CLIENT_ID)
                                        .setFilterByAuthorizedAccounts(false)
                                        .build(),
                                )
                                .build()
                            val response: GetCredentialResponse = manager.getCredential(context, request)
                            val credential = response.credential
                            if (credential is CustomCredential &&
                                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                            ) {
                                val googleId = GoogleIdTokenCredential.createFrom(credential.data)
                                onGoogleSignIn(googleId.idToken)
                            }
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text("Continue with Google") }
        }

        TextButton(onClick = { isNew = !isNew }, modifier = Modifier.fillMaxWidth()) {
            Text(if (isNew) "I already have an account" else "Create an account instead")
        }
        TextButton(onClick = onContinueOffline, modifier = Modifier.fillMaxWidth()) { Text("Continue without an account") }
        TextButton(onClick = onSkip, modifier = Modifier.fillMaxWidth()) { Text("Skip — stay fully offline") }
    }
}
