package dev.agni.app.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Style
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import dev.agni.app.AgniApplication
import dev.agni.app.ui.components.OfflineBanner
import dev.agni.app.ui.screens.AuthScreen
import dev.agni.app.ui.screens.ConsentScreen
import dev.agni.app.ui.screens.DashboardScreen
import dev.agni.app.ui.screens.FlashcardsScreen
import dev.agni.app.ui.screens.LearnScreen
import dev.agni.app.ui.screens.LessonScreen
import dev.agni.app.ui.screens.NotesScreen
import dev.agni.app.ui.screens.PrivacyCentreScreen
import dev.agni.app.ui.screens.ProgressScreen
import dev.agni.app.ui.screens.QuizScreen
import dev.agni.app.ui.screens.SettingsScreen
import dev.agni.app.ui.screens.SyncConsoleScreen
import dev.agni.app.ui.screens.TutorScreen
import dev.agni.core.Consent

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab("home", "Learn", Icons.Filled.School),
    Tab("practice", "Practice", Icons.Filled.Style),
    Tab("notes", "Notes", Icons.Filled.EditNote),
    Tab("tutor", "Tutor", Icons.Filled.AutoAwesome),
    Tab("progress", "Progress", Icons.Filled.BarChart),
)

@Composable
fun AgniRoot(vm: AgniViewModel, app: AgniApplication) {
    val consent by vm.consent.collectAsState()
    val online by vm.online.collectAsState()
    val signedIn by vm.signedIn.collectAsState()
    val outbox by vm.outbox.collectAsState()
    val message by vm.message.collectAsState()
    val authBusy by vm.authBusy.collectAsState()

    val nav = rememberNavController()
    val snackbar = remember { SnackbarHostState() }
    var onboarded by rememberSaveable { mutableStateOf(false) }

    // Consent gate: nothing optional runs until the learner has made a choice.
    val needsOnboarding = !Consent.canUse(dev.agni.core.Feature.APP, consent) || !onboarded

    LaunchedEffect(message) {
        message?.let {
            snackbar.showSnackbar(it.text)
            vm.clearMessage()
        }
    }
    LaunchedEffect(online) { vm.refreshConnectivity() }
    LaunchedEffect(signedIn) { if (signedIn) onboarded = true }

    if (needsOnboarding) {
        Column(Modifier.fillMaxSize()) {
            OfflineBanner(visible = !online, pendingOps = outbox.size)
            var step by rememberSaveable { mutableStateOf("consent") }
            when (step) {
                "consent" -> ConsentScreen(
                    consent = consent,
                    onToggle = vm::setPurpose,
                    onAcceptAll = vm::grantAll,
                    onContinue = { step = "auth" },
                )
                else -> AuthScreen(
                    busy = authBusy,
                    onSignIn = { email, password, isNew, name ->
                        vm.signIn(email, password, isNew, name)
                        onboarded = true
                    },
                    onGoogleSignIn = { idToken ->
                        vm.signInWithGoogle(idToken)
                        onboarded = true
                    },
                    onContinueOffline = {
                        vm.continueOffline()
                        onboarded = true
                    },
                    onSkip = {
                        onboarded = true
                        step = "done"
                    },
                )
            }
        }
        return
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            NavigationBar {
                val current = nav.currentBackStackEntryAsState().value?.destination?.route
                tabs.forEach { tab ->
                    NavigationBarItem(
                        selected = current == tab.route,
                        onClick = {
                            nav.navigate(tab.route) {
                                popUpTo(nav.graph.startDestinationId) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label) },
                    )
                }
            }
        },
    ) { padding ->
        Column(Modifier.padding(padding)) {
            OfflineBanner(visible = !online, pendingOps = outbox.size)
            NavHost(nav, startDestination = "home", modifier = Modifier.fillMaxSize()) {
                composable("home") {
                    DashboardScreen(
                        vm = vm,
                        onOpenCourse = { courseId -> nav.navigate("course/$courseId") },
                        onOpenSettings = { nav.navigate("settings") },
                        onOpenTutor = { nav.navigate("tutor") },
                    )
                }
                composable("course/{courseId}") { entry ->
                    LearnScreen(
                        vm = vm,
                        courseId = entry.arguments?.getString("courseId").orEmpty(),
                        onOpenLesson = { id -> nav.navigate("lesson/${entry.arguments?.getString("courseId")}/$id") },
                        onOpenQuiz = { quizId -> nav.navigate("quiz/$quizId") },
                        onBack = { nav.popBackStack() },
                    )
                }
                composable("lesson/{courseId}/{lessonId}") { entry ->
                    LessonScreen(
                        vm = vm,
                        courseId = entry.arguments?.getString("courseId").orEmpty(),
                        lessonId = entry.arguments?.getString("lessonId").orEmpty(),
                        onBack = { nav.popBackStack() },
                        onTakeQuiz = { quizId -> nav.navigate("quiz/$quizId") },
                    )
                }
                composable("quiz/{quizId}") { entry ->
                    QuizScreen(
                        vm = vm,
                        quizId = entry.arguments?.getString("quizId").orEmpty(),
                        onBack = { nav.popBackStack() },
                    )
                }
                composable("practice") { FlashcardsScreen(vm) }
                composable("notes") { NotesScreen(vm) }
                composable("tutor") { TutorScreen(vm) }
                composable("progress") {
                    ProgressScreen(vm, onOpenSettings = { nav.navigate("settings") })
                }
                composable("settings") {
                    SettingsScreen(
                        vm = vm,
                        signedIn = signedIn,
                        onBack = { nav.popBackStack() },
                        onOpenPrivacy = { nav.navigate("privacy") },
                        onOpenSync = { nav.navigate("sync") },
                    )
                }
                composable("privacy") { PrivacyCentreScreen(vm, onBack = { nav.popBackStack() }) }
                composable("sync") { SyncConsoleScreen(vm, onBack = { nav.popBackStack() }) }
            }
        }
    }
}
