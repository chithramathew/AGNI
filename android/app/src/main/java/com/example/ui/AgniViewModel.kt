package com.example.ui

import android.app.Application
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.ai.StudyPartnerService
import com.example.data.model.CloudLogLine
import com.example.data.model.OutboxOp
import com.example.data.model.StudyPartnerMessage
import com.example.data.model.UserProfile
import com.example.data.model.WhiteboardStroke
import com.example.data.repository.AgniRepository
import com.example.data.repository.AgniSnapshot
import com.example.data.repository.ToastEvent
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface AgniScreen {
    val title: String

    data object Registry : AgniScreen { override val title = "Ecosystem Registry" }
    data object Dashboard : AgniScreen { override val title = "Dashboard" }
    data object Courses : AgniScreen { override val title = "My Courses" }
    data class CourseDetail(val courseId: String) : AgniScreen { override val title = "Course" }
    data class LessonPlayer(val lessonId: String) : AgniScreen { override val title = "Lesson Player" }
    data class QuizPlayer(val quizId: String) : AgniScreen { override val title = "Quiz" }
    data class QuizResult(
        val quizId: String,
        val score: Int,
        val correct: Int,
        val total: Int,
        val answers: List<Int?>
    ) : AgniScreen { override val title = "Quiz Result" }
    data object Studio : AgniScreen { override val title = "Course Studio" }
    data object Whiteboard : AgniScreen { override val title = "Whiteboard" }
    data class Messages(val convoId: String? = null) : AgniScreen { override val title = "Messages" }
    data object Progress : AgniScreen { override val title = "Progress" }
    data object Assignments : AgniScreen { override val title = "Assignments" }
    data class AssignmentDetail(val assignmentId: String) : AgniScreen { override val title = "Assignment" }
    data object CloudConsole : AgniScreen { override val title = "Cloud & Sync Console" }
    data object Profile : AgniScreen { override val title = "Profile & Badges" }
    data object Leaderboard : AgniScreen { override val title = "Leaderboard" }
    data class Doubts(val courseId: String = "") : AgniScreen { override val title = "Doubts Board" }
    data class DoubtDetail(val doubtId: String) : AgniScreen { override val title = "Doubt" }
    data object LiveClasses : AgniScreen { override val title = "Live Classes" }
    data class NotesLibrary(val courseId: String = "") : AgniScreen { override val title = "Notes Library" }
    data class Certificate(val courseId: String) : AgniScreen { override val title = "Certificate" }
    data object Search : AgniScreen { override val title = "Search" }
    data class StudyPartner(val lessonId: String? = null) : AgniScreen { override val title = "AI Study Partner" }
    data class NoteCuration(val courseId: String = "", val lessonId: String = "") : AgniScreen { override val title = "Note Curation" }
}

sealed interface StudyPartnerStatus {
    data object Idle : StudyPartnerStatus
    data object Loading : StudyPartnerStatus
    data class Streaming(val partialText: String) : StudyPartnerStatus
    data object Success : StudyPartnerStatus
    data class Error(val message: String) : StudyPartnerStatus
}

data class RegistryFilter(
    val status: String = "all",    // all | verified | corrected | replaced | low
    val license: String = "all",   // all | permissive | restricted | unlicensed
    val category: String = "all",  // all | courseId
    val query: String = ""
)

data class ExplorationAnswer(
    val pickedIndex: Int,
    val isCorrect: Boolean
)

data class AgniUiState(
    val snapshot: AgniSnapshot = AgniSnapshot(),
    val currentUser: UserProfile? = null,
    val onboarded: Boolean = false,
    val isOnline: Boolean = true,
    val isDataSaver: Boolean = false,
    val outbox: List<OutboxOp> = emptyList(),
    val cloudLogs: List<CloudLogLine> = emptyList(),
    val typingConvoIds: Set<String> = emptySet(),
    val backStack: List<AgniScreen> = listOf(AgniScreen.Dashboard),
    val registryFilter: RegistryFilter = RegistryFilter(),
    val explorationAnswers: Map<String, ExplorationAnswer> = emptyMap(),
    val searchQuery: String = ""
) {
    val currentScreen: AgniScreen get() = backStack.lastOrNull() ?: AgniScreen.Dashboard
    val pendingOutboxCount: Int get() = outbox.count { it.status == "pending" || it.status == "syncing" }
}

class AgniViewModel(application: Application) : AndroidViewModel(application) {
    val repo = AgniRepository(application)
    private val studyPartnerService = StudyPartnerService()

    private val _backStack = MutableStateFlow<List<AgniScreen>>(listOf(AgniScreen.Dashboard))
    private val _registryFilter = MutableStateFlow(RegistryFilter())
    private val _explorations = MutableStateFlow<Map<String, ExplorationAnswer>>(emptyMap())
    private val _searchQuery = MutableStateFlow("")

    // AI Study Partner state (per-lesson chat sessions + streaming status)
    private val _studyChats = MutableStateFlow<Map<String, List<StudyPartnerMessage>>>(emptyMap())
    val studyChats: StateFlow<Map<String, List<StudyPartnerMessage>>> = _studyChats.asStateFlow()
    private val _studyStatus = MutableStateFlow<StudyPartnerStatus>(StudyPartnerStatus.Idle)
    val studyStatus: StateFlow<StudyPartnerStatus> = _studyStatus.asStateFlow()
    private var studyStreamJob: Job? = null

    // Whiteboard transient canvas state
    private val _wbStrokes = MutableStateFlow<List<WhiteboardStroke>>(emptyList())
    val wbStrokes: StateFlow<List<WhiteboardStroke>> = _wbStrokes.asStateFlow()
    private val _wbRedoStack = MutableStateFlow<List<WhiteboardStroke>>(emptyList())
    val wbRedoStack: StateFlow<List<WhiteboardStroke>> = _wbRedoStack.asStateFlow()
    private val _wbTargetId = MutableStateFlow<String?>(null)
    val wbTargetId: StateFlow<String?> = _wbTargetId.asStateFlow()
    private val _wbTitle = MutableStateFlow("")
    val wbTitle: StateFlow<String> = _wbTitle.asStateFlow()

    val toasts: SharedFlow<ToastEvent> = repo.toasts

    private val coreFlow = combine(
        repo.snapshot,
        repo.currentUserId,
        repo.onboarded,
        repo.isOnline,
        repo.isDataSaver
    ) { snap, uid, onboarded, online, saver ->
        CoreStateTuple(snap, uid, onboarded, online, saver)
    }

    private val syncFlow = combine(
        repo.outbox,
        repo.cloudLogs,
        repo.typingConvoIds
    ) { outbox, logs, typing ->
        Triple(outbox, logs, typing)
    }

    private val navFlow = combine(
        _backStack,
        _registryFilter,
        _explorations,
        _searchQuery
    ) { stack, regFilter, explorations, search ->
        NavStateTuple(stack, regFilter, explorations, search)
    }

    val uiState: StateFlow<AgniUiState> = combine(coreFlow, syncFlow, navFlow) { core, sync, nav ->
        val user = core.uid?.let { core.snap.users[it] }
        AgniUiState(
            snapshot = core.snap,
            currentUser = user,
            onboarded = core.onboarded,
            isOnline = core.online,
            isDataSaver = core.saver,
            outbox = sync.first,
            cloudLogs = sync.second,
            typingConvoIds = sync.third,
            backStack = nav.stack,
            registryFilter = nav.regFilter,
            explorationAnswers = nav.explorations,
            searchQuery = nav.search
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AgniUiState())

    fun navigateTo(screen: AgniScreen) {
        val cur = _backStack.value
        if (cur.lastOrNull() == screen) return
        _backStack.value = cur + screen
    }

    fun switchRoot(screen: AgniScreen) {
        _backStack.value = listOf(screen)
    }

    fun goBack(): Boolean {
        val cur = _backStack.value
        return if (cur.size > 1) {
            _backStack.value = cur.dropLast(1)
            true
        } else if (cur.firstOrNull() != AgniScreen.Dashboard) {
            _backStack.value = listOf(AgniScreen.Dashboard)
            true
        } else {
            false
        }
    }

    // Auth
    suspend fun signIn(email: String, password: String): Result<UserProfile> {
        val res = repo.signIn(email, password)
        if (res.isSuccess) _backStack.value = listOf(AgniScreen.Dashboard)
        return res
    }

    suspend fun signUp(name: String, email: String, password: String, role: String): Result<UserProfile> {
        val res = repo.signUp(name, email, password, role)
        if (res.isSuccess) _backStack.value = listOf(AgniScreen.Dashboard)
        return res
    }

    fun signOut() {
        repo.signOut()
        _backStack.value = listOf(AgniScreen.Dashboard)
    }

    fun completeOnboarding() = repo.completeOnboarding()

    // Network
    fun toggleOnline() = repo.toggleOnline()
    fun toggleDataSaver() = repo.toggleDataSaver()
    fun replaySync() = repo.replaySync()

    // Registry filters
    fun toggleRegistryStatus(status: String) {
        val cur = _registryFilter.value
        _registryFilter.value = cur.copy(status = if (cur.status == status) "all" else status)
    }

    fun setRegistryStatus(status: String) {
        _registryFilter.value = _registryFilter.value.copy(status = status)
    }

    fun setRegistryLicense(license: String) {
        _registryFilter.value = _registryFilter.value.copy(license = license)
    }

    fun setRegistryCategory(category: String) {
        _registryFilter.value = _registryFilter.value.copy(category = category)
    }

    fun setRegistryQuery(query: String) {
        _registryFilter.value = _registryFilter.value.copy(query = query)
    }

    fun resetRegistryFilters() {
        _registryFilter.value = RegistryFilter()
    }

    fun setSearchQuery(q: String) {
        _searchQuery.value = q
    }

    // Lessons & Quizzes
    fun answerExploration(lessonId: String, blockIdx: Int, picked: Int, correctIdx: Int) {
        val key = "${lessonId}_$blockIdx"
        if (_explorations.value.containsKey(key)) return
        val isRight = picked == correctIdx
        val next = _explorations.value + (key to ExplorationAnswer(picked, isRight))
        _explorations.value = next
        repo.recordExploration(isRight, next.size)
    }

    fun completeLesson(lessonId: String) = repo.completeLesson(lessonId)

    fun finishCourse(courseId: String) {
        val cs = uiState.value.snapshot.courses[courseId] ?: return
        val quizIds = cs.quizIds
        if (quizIds.isNotEmpty()) {
            navigateTo(AgniScreen.CourseDetail(courseId))
        } else {
            repo.finishQuizFreeCourse(courseId)
            navigateTo(AgniScreen.Certificate(courseId))
        }
    }

    fun submitQuiz(quizId: String, answers: List<Int?>) {
        val (score, correct) = repo.submitQuiz(quizId, answers)
        val total = uiState.value.snapshot.quizzes[quizId]?.questions?.size ?: answers.size
        _backStack.value = _backStack.value.dropLast(1) + AgniScreen.QuizResult(quizId, score, correct, total, answers)
    }

    fun enrollCourse(courseId: String) = repo.enrollCourse(courseId)

    // Whiteboard
    fun addWbStroke(stroke: WhiteboardStroke) {
        _wbStrokes.value = _wbStrokes.value + stroke
        _wbRedoStack.value = emptyList()
    }

    fun updateLastWbStroke(pts: List<Float>) {
        val cur = _wbStrokes.value
        if (cur.isEmpty()) return
        val last = cur.last().copy(pts = pts)
        _wbStrokes.value = cur.dropLast(1) + last
    }

    fun undoWb() {
        val cur = _wbStrokes.value
        if (cur.isEmpty()) return
        _wbRedoStack.value = _wbRedoStack.value + cur.last()
        _wbStrokes.value = cur.dropLast(1)
    }

    fun redoWb() {
        val redo = _wbRedoStack.value
        if (redo.isEmpty()) return
        _wbStrokes.value = _wbStrokes.value + redo.last()
        _wbRedoStack.value = redo.dropLast(1)
    }

    fun clearWb() {
        val cur = _wbStrokes.value
        if (cur.isEmpty()) return
        _wbRedoStack.value = cur.reversed()
        _wbStrokes.value = emptyList()
    }

    fun setWbTitle(title: String) {
        _wbTitle.value = title
    }

    fun saveWb() {
        val id = repo.saveWhiteboard(_wbTargetId.value, _wbTitle.value, _wbStrokes.value)
        if (id != null) _wbTargetId.value = id
    }

    fun loadWb(id: String) {
        val wb = uiState.value.snapshot.whiteboards[id] ?: return
        _wbStrokes.value = wb.strokes
        _wbRedoStack.value = emptyList()
        _wbTargetId.value = wb.id
        _wbTitle.value = wb.title
    }

    fun deleteWb(id: String) {
        repo.deleteWhiteboard(id)
        if (_wbTargetId.value == id) _wbTargetId.value = null
    }

    // Teacher Studio & Assignments
    fun createCourse(title: String, subject: String, grad: String, desc: String, emoji: String, color0: String, color1: String) {
        val id = repo.createCourse(title, subject, grad, desc, emoji, color0, color1)
        if (id != null) navigateTo(AgniScreen.CourseDetail(id))
    }

    fun updateCourse(courseId: String, title: String, desc: String, published: Boolean) =
        repo.updateCourse(courseId, title, desc, published)

    fun deleteCourse(courseId: String) {
        repo.deleteCourse(courseId)
        switchRoot(AgniScreen.Studio)
    }

    fun createLesson(
        courseId: String,
        title: String,
        durationMin: Int,
        order: Int,
        body: String,
        code: String,
        question: String,
        optionsCsv: String,
        correctIdx1Based: Int,
        why: String
    ) = repo.createLesson(courseId, title, durationMin, order, body, code, question, optionsCsv, correctIdx1Based, why)

    fun updateQuizPassScore(quizId: String, passScore: Int) = repo.updateQuizPassScore(quizId, passScore)

    fun createAssignment(courseId: String, title: String, instructions: String, dueDays: Int, points: Int) =
        repo.createAssignment(courseId, title, instructions, dueDays, points)

    fun submitAssignment(assignmentId: String, text: String) = repo.submitAssignment(assignmentId, text)
    fun reopenSubmission(submissionId: String) = repo.reopenSubmission(submissionId)
    fun gradeSubmission(submissionId: String, grade: Int, feedback: String) = repo.gradeSubmission(submissionId, grade, feedback)

    // Doubts
    fun createDoubt(courseId: String, title: String, body: String) {
        val did = repo.createDoubt(courseId, title, body)
        navigateTo(AgniScreen.DoubtDetail(did))
    }

    fun incrementDoubtView(doubtId: String) = repo.incrementDoubtView(doubtId)
    fun toggleUpvoteDoubt(doubtId: String) = repo.toggleUpvoteDoubt(doubtId)
    fun postDoubtAnswer(doubtId: String, text: String) = repo.postDoubtAnswer(doubtId, text)
    fun toggleUpvoteAnswer(doubtId: String, answerId: String) = repo.toggleUpvoteAnswer(doubtId, answerId)
    fun acceptDoubtAnswer(doubtId: String, answerId: String) = repo.acceptDoubtAnswer(doubtId, answerId)

    // Live, Notes, Chat
    fun toggleLiveRsvp(liveId: String) = repo.toggleLiveRsvp(liveId)
    fun createLiveClass(courseId: String, title: String, agenda: String, hoursFromNow: Int, durationMin: Int) =
        repo.createLiveClass(courseId, title, agenda, hoursFromNow, durationMin)

    fun onNoteOpened() = repo.onNoteOpened()
    fun markConversationRead(convoId: String) = repo.markConversationRead(convoId)
    fun logTypingEphemeral() = repo.logTypingEphemeral()
    fun sendMessage(convoId: String, text: String) = repo.sendMessage(convoId, text)

    // Collaborative Notes (Offline-First)
    fun createCollabNote(lessonId: String, title: String, content: String) =
        repo.createCollabNote(lessonId, title, content)

    fun editCollabNote(noteId: String, title: String, content: String) =
        repo.editCollabNote(noteId, title, content)

    fun toggleUpvoteCollabNote(noteId: String) =
        repo.toggleUpvoteCollabNote(noteId)

    fun curateCollabNote(noteId: String, highlighted: Boolean, curatorNote: String) =
        repo.curateCollabNote(noteId, highlighted, curatorNote)

    fun deleteCollabNote(noteId: String) =
        repo.deleteCollabNote(noteId)

    // AI Study Partner (Firebase AI Logic)
    fun sendStudyPartnerMessage(lessonId: String?, rawPrompt: String) {
        val prompt = rawPrompt.trim()
        if (prompt.isBlank()) return
        val current = uiState.value
        val user = current.currentUser ?: return
        if (!current.isOnline) {
            _studyStatus.value = StudyPartnerStatus.Error(
                "Offline mode is active. Switch back online to chat with your AI Study Partner — offline Collaborative Notes remain available."
            )
            return
        }

        val sessionKey = lessonId ?: "general"
        val snap = current.snapshot
        val lesson = lessonId?.let { snap.lessons[it] }
        val course = lesson?.let { snap.courses[it.courseId] }
        val priorHistory = _studyChats.value[sessionKey].orEmpty()

        val userMsg = StudyPartnerMessage(
            id = "sp_u_${System.currentTimeMillis()}",
            role = "user",
            text = prompt
        )
        _studyChats.value = _studyChats.value + (sessionKey to (priorHistory + userMsg))
        _studyStatus.value = StudyPartnerStatus.Loading

        studyStreamJob?.cancel()
        studyStreamJob = viewModelScope.launch {
            var latestPartial = ""
            try {
                studyPartnerService.streamResponse(
                    user = user,
                    lesson = lesson,
                    course = course,
                    snapshot = snap,
                    priorHistory = priorHistory,
                    userMessage = prompt
                ).collect { accumulated ->
                    latestPartial = accumulated
                    _studyStatus.value = StudyPartnerStatus.Streaming(accumulated)
                }

                val replyMsg = StudyPartnerMessage(
                    id = "sp_a_${System.currentTimeMillis()}",
                    role = "assistant",
                    text = latestPartial.trim()
                )
                val updatedList = _studyChats.value[sessionKey].orEmpty() + replyMsg
                _studyChats.value = _studyChats.value + (sessionKey to updatedList)
                _studyStatus.value = StudyPartnerStatus.Success
            } catch (e: TimeoutCancellationException) {
                Log.e("AgniViewModel", "Study Partner timed out", e)
                _studyStatus.value = StudyPartnerStatus.Error(
                    "Study Partner timed out after 60 seconds. Check your connection and try again."
                )
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e("AgniViewModel", "Study Partner error", e)
                _studyStatus.value = StudyPartnerStatus.Error(
                    e.localizedMessage ?: "Study Partner request failed."
                )
            }
        }
    }

    fun clearStudyPartnerError() {
        if (_studyStatus.value is StudyPartnerStatus.Error) {
            _studyStatus.value = StudyPartnerStatus.Idle
        }
    }

    fun resetStudyPartnerSession(lessonId: String?) {
        studyStreamJob?.cancel()
        val sessionKey = lessonId ?: "general"
        _studyChats.value = _studyChats.value - sessionKey
        _studyStatus.value = StudyPartnerStatus.Idle
    }
}

private data class CoreStateTuple(
    val snap: AgniSnapshot,
    val uid: String?,
    val onboarded: Boolean,
    val online: Boolean,
    val saver: Boolean
)

private data class NavStateTuple(
    val stack: List<AgniScreen>,
    val regFilter: RegistryFilter,
    val explorations: Map<String, ExplorationAnswer>,
    val search: String
)
