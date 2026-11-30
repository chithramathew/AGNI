package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Badge
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.ai.RemoteConfigManager
import com.example.data.ai.configureAppCheck
import com.example.data.model.StudyPartnerMessage
import com.example.data.model.UserProfile
import com.example.data.repository.AgniRepository
import com.example.ui.AgniScreen
import com.example.ui.AgniUiState
import com.example.ui.AgniViewModel
import com.example.ui.StudyPartnerStatus
import com.example.ui.components.AgniProgressBar
import com.example.ui.components.AvatarCircle
import com.example.ui.components.OfflineSyncBanner
import com.example.ui.screens.AssignmentDetailScreen
import com.example.ui.screens.AssignmentsScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.CertificateScreen
import com.example.ui.screens.CloudConsoleScreen
import com.example.ui.screens.CourseDetailScreen
import com.example.ui.screens.CoursesScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.DoubtDetailScreen
import com.example.ui.screens.DoubtsBoardScreen
import com.example.ui.screens.LeaderboardScreen
import com.example.ui.screens.LessonPlayerScreen
import com.example.ui.screens.LiveClassesScreen
import com.example.ui.screens.MessagesScreen
import com.example.ui.screens.NoteCurationScreen
import com.example.ui.screens.NotesLibraryScreen
import com.example.ui.screens.OnboardingScreen
import com.example.ui.screens.ProfileScreen
import com.example.ui.screens.ProgressScreen
import com.example.ui.screens.QuizPlayerScreen
import com.example.ui.screens.QuizResultScreen
import com.example.ui.screens.RegistryScreen
import com.example.ui.screens.SearchScreen
import com.example.ui.screens.StudioScreen
import com.example.ui.screens.StudyPartnerScreen
import com.example.ui.screens.WhiteboardScreen
import com.example.ui.theme.AgniBg
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniCard
import com.example.ui.theme.AgniEduTheme
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniGreen
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniRed
import com.example.ui.theme.AgniText
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureAppCheck(this, intent)
        RemoteConfigManager.init()
        enableEdgeToEdge()
        setContent {
            AgniEduTheme {
                AgniEduApp()
            }
        }
    }
}

private data class DrawerNavItem(
    val section: String? = null,
    val screen: AgniScreen? = null,
    val emoji: String = "",
    val label: String = "",
    val isMessages: Boolean = false
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AgniEduApp(vm: AgniViewModel = viewModel()) {
    val state by vm.uiState.collectAsStateWithLifecycle()
    val wbStrokes by vm.wbStrokes.collectAsStateWithLifecycle()
    val wbTitle by vm.wbTitle.collectAsStateWithLifecycle()
    val studyChats by vm.studyChats.collectAsStateWithLifecycle()
    val studyStatus by vm.studyStatus.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(Unit) {
        vm.toasts.collect { ev ->
            snackbarHostState.currentSnackbarData?.dismiss()
            snackbarHostState.showSnackbar(ev.message)
        }
    }

    if (!state.snapshot.initialized) {
        Box(
            modifier = Modifier.fillMaxSize().background(AgniBg),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("🔥", fontSize = 42.sp)
                Spacer(Modifier.height(10.dp))
                Text("Loading AGNI EDU…", style = MaterialTheme.typography.titleMedium, color = AgniMuted)
            }
        }
        return
    }

    val user = state.currentUser
    if (user == null) {
        Scaffold(
            containerColor = AgniBg,
            snackbarHost = { SnackbarHost(snackbarHostState) }
        ) { _ ->
            AuthScreen(
                onSignIn = { e, p -> vm.signIn(e, p) },
                onSignUp = { n, e, p, r -> vm.signUp(n, e, p, r) }
            )
        }
        return
    }

    if (user.role == "student" && !state.onboarded) {
        OnboardingScreen(onFinish = { vm.completeOnboarding() })
        return
    }

    BackHandler(enabled = state.backStack.size > 1 || state.currentScreen != AgniScreen.Dashboard) {
        vm.goBack()
    }

    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val unreadMessages = remember(state.snapshot.conversations, state.snapshot.messages, user.id) {
        state.snapshot.conversations.values.count { cv ->
            if (!cv.participants.contains(user.id)) return@count false
            val last = state.snapshot.messages.values
                .filter { it.convoId == cv.id }
                .maxByOrNull { it.createdAt }
            last != null && last.from != user.id && !last.readBy.contains(user.id)
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            AgniDrawerSheet(
                user = user,
                currentScreen = state.currentScreen,
                unreadMessages = unreadMessages,
                onSelect = { scr ->
                    vm.switchRoot(scr)
                    scope.launch { drawerState.close() }
                }
            )
        }
    ) {
        Scaffold(
            containerColor = AgniBg,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = AgniBg.copy(alpha = 0.94f),
                        titleContentColor = AgniText
                    ),
                    navigationIcon = {
                        IconButton(
                            onClick = { scope.launch { drawerState.open() } },
                            modifier = Modifier.testTag("menu_drawer_button")
                        ) {
                            Icon(Icons.Outlined.Menu, contentDescription = "Open menu", tint = AgniText)
                        }
                    },
                    title = {
                        Text(
                            text = state.currentScreen.title,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    actions = {
                        IconButton(
                            onClick = { vm.navigateTo(AgniScreen.Search) },
                            modifier = Modifier.testTag("topbar_search_button")
                        ) {
                            Icon(Icons.Outlined.Search, contentDescription = "Search", tint = AgniMuted)
                        }
                        Surface(
                            onClick = { vm.toggleDataSaver() },
                            shape = RoundedCornerShape(99.dp),
                            color = if (state.isDataSaver) AgniBrand.copy(alpha = 0.14f) else AgniCard,
                            border = BorderStroke(1.dp, if (state.isDataSaver) AgniBrand.copy(alpha = 0.45f) else AgniLine),
                            modifier = Modifier.padding(end = 6.dp).testTag("topbar_datasaver_chip")
                        ) {
                            Text(
                                text = "🐌",
                                fontSize = 13.sp,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp)
                            )
                        }
                        Surface(
                            onClick = { vm.toggleOnline() },
                            shape = RoundedCornerShape(99.dp),
                            color = if (state.isOnline) AgniGreen.copy(alpha = 0.12f) else AgniBrand.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, if (state.isOnline) AgniGreen.copy(alpha = 0.4f) else AgniBrand.copy(alpha = 0.45f)),
                            modifier = Modifier.padding(end = 8.dp).testTag("topbar_network_chip")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(if (state.isOnline) AgniGreen else AgniRed)
                                )
                                Text(
                                    text = if (state.isOnline) "On" else "Off",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (state.isOnline) AgniGreen else AgniBrand2
                                )
                            }
                        }
                        Box(
                            modifier = Modifier
                                .padding(end = 10.dp)
                                .clickable { vm.navigateTo(AgniScreen.Profile) }
                        ) {
                            AvatarCircle(user.name, isMe = true, size = 32.dp)
                        }
                    }
                )
            },
            bottomBar = {
                AgniBottomNavBar(
                    isTeacher = user.role == "teacher",
                    currentScreen = state.currentScreen,
                    pendingCount = state.pendingOutboxCount,
                    onSelect = { vm.switchRoot(it) }
                )
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (!state.isOnline) {
                    OfflineSyncBanner(
                        pendingCount = state.pendingOutboxCount,
                        onGoCloud = { vm.navigateTo(AgniScreen.CloudConsole) }
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState()),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Column(
                        modifier = Modifier
                            .widthIn(max = 840.dp)
                            .fillMaxWidth()
                            .padding(16.dp)
                    ) {
                        AgniScreenContent(
                            state = state,
                            user = user,
                            wbStrokes = wbStrokes,
                            wbTitle = wbTitle,
                            studyChats = studyChats,
                            studyStatus = studyStatus,
                            vm = vm
                        )
                        Spacer(Modifier.height(18.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun AgniScreenContent(
    state: AgniUiState,
    user: UserProfile,
    wbStrokes: List<com.example.data.model.WhiteboardStroke>,
    wbTitle: String,
    studyChats: Map<String, List<StudyPartnerMessage>>,
    studyStatus: StudyPartnerStatus,
    vm: AgniViewModel
) {
    val snap = state.snapshot
    when (val scr = state.currentScreen) {
        is AgniScreen.Registry -> RegistryScreen(
            snapshot = snap,
            filter = state.registryFilter,
            onToggleStatusStat = vm::toggleRegistryStatus,
            onSetStatus = vm::setRegistryStatus,
            onSetLicense = vm::setRegistryLicense,
            onSetCategory = vm::setRegistryCategory,
            onSetQuery = vm::setRegistryQuery,
            onResetFilters = vm::resetRegistryFilters,
            onOpenLesson = { vm.navigateTo(AgniScreen.LessonPlayer(it)) }
        )
        is AgniScreen.Dashboard -> DashboardScreen(
            user = user,
            snapshot = snap,
            onNavigate = { vm.navigateTo(it) }
        )
        is AgniScreen.Courses -> CoursesScreen(
            snapshot = snap,
            currentUserId = user.id,
            isTeacher = user.role == "teacher",
            onOpenCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) }
        )
        is AgniScreen.CourseDetail -> CourseDetailScreen(
            courseId = scr.courseId,
            snapshot = snap,
            currentUserId = user.id,
            isTeacherRole = user.role == "teacher",
            onBack = { vm.goBack() },
            onEnroll = vm::enrollCourse,
            onOpenLesson = { vm.navigateTo(AgniScreen.LessonPlayer(it)) },
            onOpenQuiz = { vm.navigateTo(AgniScreen.QuizPlayer(it)) },
            onOpenAssignment = { vm.navigateTo(AgniScreen.AssignmentDetail(it)) },
            onOpenCertificate = { vm.navigateTo(AgniScreen.Certificate(it)) },
            onOpenDoubts = { vm.navigateTo(AgniScreen.Doubts(it)) },
            onOpenNotes = { vm.navigateTo(AgniScreen.NotesLibrary(it)) },
            onOpenLive = { vm.navigateTo(AgniScreen.LiveClasses) },
            onCreateLesson = vm::createLesson,
            onCreateAssignment = vm::createAssignment
        )
        is AgniScreen.LessonPlayer -> LessonPlayerScreen(
            lessonId = scr.lessonId,
            snapshot = snap,
            currentUser = user,
            explorations = state.explorationAnswers,
            onBackToCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) },
            onOpenLesson = { vm.navigateTo(AgniScreen.LessonPlayer(it)) },
            onAnswerExploration = vm::answerExploration,
            onCompleteLesson = vm::completeLesson,
            onFinishCourse = vm::finishCourse,
            onOpenStudyPartner = { lid, initialPrompt ->
                vm.navigateTo(AgniScreen.StudyPartner(lid))
                if (!initialPrompt.isNullOrBlank()) {
                    vm.sendStudyPartnerMessage(lid, initialPrompt)
                }
            },
            onCreateCollabNote = vm::createCollabNote,
            onEditCollabNote = vm::editCollabNote,
            onToggleUpvoteCollabNote = vm::toggleUpvoteCollabNote,
            onCurateCollabNote = vm::curateCollabNote,
            onDeleteCollabNote = vm::deleteCollabNote,
            onOpenCurationDashboard = { cid, lid ->
                vm.navigateTo(AgniScreen.NoteCuration(cid, lid))
            }
        )
        is AgniScreen.QuizPlayer -> QuizPlayerScreen(
            quizId = scr.quizId,
            snapshot = snap,
            onBackToCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) },
            onSubmitQuiz = vm::submitQuiz
        )
        is AgniScreen.QuizResult -> QuizResultScreen(
            quizId = scr.quizId,
            score = scr.score,
            correct = scr.correct,
            total = scr.total,
            answers = scr.answers,
            snapshot = snap,
            onRetake = { vm.navigateTo(AgniScreen.QuizPlayer(it)) },
            onBackToCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) }
        )
        is AgniScreen.Studio -> StudioScreen(
            snapshot = snap,
            currentUser = user,
            onOpenCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) },
            onCreateCourse = vm::createCourse,
            onUpdateCourse = vm::updateCourse,
            onDeleteCourse = vm::deleteCourse,
            onUpdateQuizPassScore = vm::updateQuizPassScore,
            onOpenCurationDashboard = { vm.navigateTo(AgniScreen.NoteCuration()) }
        )
        is AgniScreen.Whiteboard -> WhiteboardScreen(
            snapshot = snap,
            currentUser = user,
            strokes = wbStrokes,
            title = wbTitle,
            onTitleChange = vm::setWbTitle,
            onAddStroke = vm::addWbStroke,
            onUpdateLastStroke = vm::updateLastWbStroke,
            onUndo = vm::undoWb,
            onRedo = vm::redoWb,
            onClear = vm::clearWb,
            onSave = vm::saveWb,
            onLoad = vm::loadWb,
            onDelete = vm::deleteWb
        )
        is AgniScreen.Messages -> MessagesScreen(
            initialConvoId = scr.convoId,
            snapshot = snap,
            currentUser = user,
            isOnline = state.isOnline,
            typingConvoIds = state.typingConvoIds,
            onMarkRead = vm::markConversationRead,
            onTyping = vm::logTypingEphemeral,
            onSendMessage = vm::sendMessage
        )
        is AgniScreen.Progress -> ProgressScreen(
            user = user,
            snapshot = snap,
            onOpenQuiz = { vm.navigateTo(AgniScreen.QuizPlayer(it)) }
        )
        is AgniScreen.Assignments -> AssignmentsScreen(
            snapshot = snap,
            currentUser = user,
            onOpenAssignment = { vm.navigateTo(AgniScreen.AssignmentDetail(it)) },
            onCreateAssignment = vm::createAssignment
        )
        is AgniScreen.AssignmentDetail -> AssignmentDetailScreen(
            assignmentId = scr.assignmentId,
            snapshot = snap,
            currentUser = user,
            onBack = { vm.goBack() },
            onSubmitWork = vm::submitAssignment,
            onReopenSubmission = vm::reopenSubmission,
            onGradeSubmission = vm::gradeSubmission
        )
        is AgniScreen.CloudConsole -> CloudConsoleScreen(
            snapshot = snap,
            isOnline = state.isOnline,
            isDataSaver = state.isDataSaver,
            outbox = state.outbox,
            logs = state.cloudLogs,
            onToggleOnline = vm::toggleOnline,
            onToggleDataSaver = vm::toggleDataSaver,
            onReplaySync = vm::replaySync
        )
        is AgniScreen.Profile -> ProfileScreen(
            user = user,
            snapshot = snap,
            onSignOut = vm::signOut
        )
        is AgniScreen.Leaderboard -> LeaderboardScreen(
            currentUserId = user.id,
            snapshot = snap
        )
        is AgniScreen.Doubts -> DoubtsBoardScreen(
            initialCourseFilter = scr.courseId,
            snapshot = snap,
            onOpenDoubt = { vm.navigateTo(AgniScreen.DoubtDetail(it)) },
            onCreateDoubt = vm::createDoubt
        )
        is AgniScreen.DoubtDetail -> DoubtDetailScreen(
            doubtId = scr.doubtId,
            snapshot = snap,
            currentUser = user,
            onBack = { vm.goBack() },
            onIncrementView = vm::incrementDoubtView,
            onUpvoteDoubt = vm::toggleUpvoteDoubt,
            onPostAnswer = vm::postDoubtAnswer,
            onUpvoteAnswer = vm::toggleUpvoteAnswer,
            onAcceptAnswer = vm::acceptDoubtAnswer
        )
        is AgniScreen.LiveClasses -> LiveClassesScreen(
            snapshot = snap,
            currentUser = user,
            onToggleRsvp = vm::toggleLiveRsvp,
            onCreateLive = vm::createLiveClass
        )
        is AgniScreen.NotesLibrary -> NotesLibraryScreen(
            initialCourseFilter = scr.courseId,
            snapshot = snap,
            onNoteOpened = vm::onNoteOpened
        )
        is AgniScreen.Certificate -> CertificateScreen(
            courseId = scr.courseId,
            snapshot = snap,
            currentUser = user,
            onBackToCourse = { vm.navigateTo(AgniScreen.CourseDetail(it)) }
        )
        is AgniScreen.Search -> SearchScreen(
            query = state.searchQuery,
            snapshot = snap,
            onQueryChange = vm::setSearchQuery,
            onNavigate = { vm.navigateTo(it) }
        )
        is AgniScreen.StudyPartner -> StudyPartnerScreen(
            initialLessonId = scr.lessonId,
            snapshot = snap,
            currentUser = user,
            isOnline = state.isOnline,
            chatsBySession = studyChats,
            status = studyStatus,
            onBack = { vm.goBack() },
            onOpenLesson = { vm.navigateTo(AgniScreen.LessonPlayer(it)) },
            onSendMessage = vm::sendStudyPartnerMessage,
            onClearError = vm::clearStudyPartnerError,
            onResetSession = vm::resetStudyPartnerSession
        )
        is AgniScreen.NoteCuration -> NoteCurationScreen(
            initialCourseFilter = scr.courseId,
            initialLessonFilter = scr.lessonId,
            snapshot = snap,
            currentUser = user,
            onBack = { vm.goBack() },
            onOpenLesson = { vm.navigateTo(AgniScreen.LessonPlayer(it)) },
            onCurateNote = vm::curateCollabNote,
            onEditNote = vm::editCollabNote,
            onToggleUpvote = vm::toggleUpvoteCollabNote,
            onDeleteNote = vm::deleteCollabNote
        )
    }
}

@Composable
private fun AgniBottomNavBar(
    isTeacher: Boolean,
    currentScreen: AgniScreen,
    pendingCount: Int,
    onSelect: (AgniScreen) -> Unit
) {
    val items = listOf(
        Triple(AgniScreen.Registry, "🔥", "Registry"),
        Triple(AgniScreen.Dashboard, "🏠", "Home"),
        Triple(if (isTeacher) AgniScreen.Studio else AgniScreen.Courses, if (isTeacher) "🎬" else "📚", if (isTeacher) "Studio" else "Courses"),
        Triple(AgniScreen.Doubts(), "🙋", "Doubts"),
        Triple(AgniScreen.CloudConsole, "☁️", "Sync")
    )

    NavigationBar(
        containerColor = AgniBg2,
        contentColor = AgniText
    ) {
        items.forEach { (scr, emoji, label) ->
            val selected = currentScreen::class == scr::class
            NavigationBarItem(
                selected = selected,
                onClick = { onSelect(scr) },
                icon = {
                    if (scr is AgniScreen.CloudConsole && pendingCount > 0) {
                        Box {
                            Text(emoji, fontSize = 18.sp)
                            Badge(
                                containerColor = AgniRed,
                                modifier = Modifier.align(Alignment.TopEnd)
                            ) {
                                Text("$pendingCount", fontSize = 9.sp, color = Color.White)
                            }
                        }
                    } else {
                        Text(emoji, fontSize = 18.sp)
                    }
                },
                label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = AgniBrand2,
                    selectedTextColor = AgniBrand2,
                    unselectedIconColor = AgniMuted,
                    unselectedTextColor = AgniMuted,
                    indicatorColor = AgniBrand.copy(alpha = 0.16f)
                )
            )
        }
    }
}

@Composable
private fun AgniDrawerSheet(
    user: UserProfile,
    currentScreen: AgniScreen,
    unreadMessages: Int,
    onSelect: (AgniScreen) -> Unit
) {
    val navItems = if (user.role == "teacher") {
        listOf(
            DrawerNavItem(section = "TEACH"),
            DrawerNavItem(screen = AgniScreen.Registry, emoji = "🔥", label = "Ecosystem Registry"),
            DrawerNavItem(screen = AgniScreen.Dashboard, emoji = "🏠", label = "Dashboard"),
            DrawerNavItem(screen = AgniScreen.Studio, emoji = "🎬", label = "Course Studio"),
            DrawerNavItem(screen = AgniScreen.NoteCuration(), emoji = "⭐", label = "Note Curation"),
            DrawerNavItem(screen = AgniScreen.LiveClasses, emoji = "📡", label = "Live Classes"),
            DrawerNavItem(screen = AgniScreen.Assignments, emoji = "📝", label = "Assignments"),
            DrawerNavItem(screen = AgniScreen.Doubts(), emoji = "🙋", label = "Doubts Board"),
            DrawerNavItem(screen = AgniScreen.NotesLibrary(), emoji = "📑", label = "Notes Library"),
            DrawerNavItem(screen = AgniScreen.Messages(), emoji = "💬", label = "Messages", isMessages = true),
            DrawerNavItem(screen = AgniScreen.Progress, emoji = "📈", label = "Class Progress"),
            DrawerNavItem(section = "TOOLS"),
            DrawerNavItem(screen = AgniScreen.StudyPartner(), emoji = "🤖", label = "AI Study Partner"),
            DrawerNavItem(screen = AgniScreen.Whiteboard, emoji = "🎨", label = "Whiteboard"),
            DrawerNavItem(section = "ACCOUNT"),
            DrawerNavItem(screen = AgniScreen.Profile, emoji = "👤", label = "Profile & Badges"),
            DrawerNavItem(screen = AgniScreen.CloudConsole, emoji = "☁️", label = "Cloud & Sync")
        )
    } else {
        listOf(
            DrawerNavItem(section = "LEARN"),
            DrawerNavItem(screen = AgniScreen.Registry, emoji = "🔥", label = "Ecosystem Registry"),
            DrawerNavItem(screen = AgniScreen.Dashboard, emoji = "🏠", label = "Dashboard"),
            DrawerNavItem(screen = AgniScreen.Courses, emoji = "📚", label = "My Courses"),
            DrawerNavItem(screen = AgniScreen.LiveClasses, emoji = "📡", label = "Live Classes"),
            DrawerNavItem(screen = AgniScreen.Assignments, emoji = "📝", label = "Assignments"),
            DrawerNavItem(screen = AgniScreen.Doubts(), emoji = "🙋", label = "Doubts Board"),
            DrawerNavItem(screen = AgniScreen.NotesLibrary(), emoji = "📑", label = "Notes Library"),
            DrawerNavItem(screen = AgniScreen.Leaderboard, emoji = "🏅", label = "Leaderboard"),
            DrawerNavItem(screen = AgniScreen.Progress, emoji = "📈", label = "My Progress"),
            DrawerNavItem(section = "TOOLS"),
            DrawerNavItem(screen = AgniScreen.StudyPartner(), emoji = "🤖", label = "AI Study Partner"),
            DrawerNavItem(screen = AgniScreen.Whiteboard, emoji = "🎨", label = "Whiteboard"),
            DrawerNavItem(screen = AgniScreen.Messages(), emoji = "💬", label = "Messages", isMessages = true),
            DrawerNavItem(section = "ACCOUNT"),
            DrawerNavItem(screen = AgniScreen.Profile, emoji = "👤", label = "Profile & Badges"),
            DrawerNavItem(screen = AgniScreen.CloudConsole, emoji = "☁️", label = "Cloud & Sync")
        )
    }

    val level = AgniRepository.level(user.xp)
    val floor = AgniRepository.levelFloor(user.xp)
    val ceil = AgniRepository.levelCeil(user.xp)
    val pct = if (ceil > floor) ((user.xp - floor).toFloat() / (ceil - floor)).coerceIn(0f, 1f) else 0f

    ModalDrawerSheet(
        drawerContainerColor = AgniBg2,
        drawerContentColor = AgniText
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Logo header
            Row(
                modifier = Modifier.padding(horizontal = 18.dp, vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Brush.linearGradient(listOf(AgniBrand, Color(0xFFD97706)))),
                    contentAlignment = Alignment.Center
                ) {
                    Text("🔥", fontSize = 16.sp)
                }
                Text(
                    text = buildAnnotatedString {
                        withStyle(SpanStyle(color = AgniText, fontWeight = FontWeight.ExtraBold)) { append("AGNI") }
                        withStyle(SpanStyle(color = AgniBrand, fontWeight = FontWeight.ExtraBold)) { append("EDU") }
                    },
                    style = MaterialTheme.typography.titleLarge
                )
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 10.dp)
            ) {
                navItems.forEach { item ->
                    if (item.section != null) {
                        Text(
                            text = item.section,
                            style = MaterialTheme.typography.labelSmall,
                            color = AgniFaint,
                            modifier = Modifier.padding(start = 14.dp, top = 12.dp, bottom = 4.dp)
                        )
                    } else if (item.screen != null) {
                        val selected = currentScreen::class == item.screen::class
                        NavigationDrawerItem(
                            selected = selected,
                            onClick = { onSelect(item.screen) },
                            icon = { Text(item.emoji, fontSize = 16.sp) },
                            label = { Text(item.label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            badge = if (item.isMessages && unreadMessages > 0) {
                                {
                                    Badge(containerColor = AgniRed) {
                                        Text("$unreadMessages", color = Color.White)
                                    }
                                }
                            } else null,
                            colors = NavigationDrawerItemDefaults.colors(
                                selectedContainerColor = AgniBrand.copy(alpha = 0.16f),
                                selectedTextColor = AgniBrand2,
                                unselectedTextColor = AgniMuted
                            ),
                            shape = RoundedCornerShape(10.dp)
                        )
                    }
                }
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(AgniLine))
            Column(modifier = Modifier.padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    AvatarCircle(user.name, isMe = true, size = 34.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(user.name, style = MaterialTheme.typography.titleSmall, color = AgniText, maxLines = 1)
                        Text("${user.role.replaceFirstChar { it.uppercase() }} · Lvl $level", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    }
                }
                Spacer(Modifier.height(8.dp))
                AgniProgressBar(progress = pct)
                Spacer(Modifier.height(4.dp))
                Row {
                    Text("${user.xp} XP", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    Spacer(Modifier.weight(1f))
                    Text("${(pct * 100).toInt()}% to L${level + 1}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                }
            }
        }
    }
}
