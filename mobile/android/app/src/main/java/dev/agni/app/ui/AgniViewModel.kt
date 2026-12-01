package dev.agni.app.ui

import android.app.Application
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import dev.agni.app.AgniApplication
import dev.agni.app.ai.AiAnswer
import dev.agni.app.data.local.OutboxEntity
import dev.agni.app.data.remote.SyncOpDto
import dev.agni.app.data.repo.CardDoc
import dev.agni.app.data.repo.DeckDoc
import dev.agni.app.data.repo.NoteDoc
import dev.agni.app.data.repo.ProgressDoc
import dev.agni.app.data.repo.TutorMessageDoc
import dev.agni.app.data.repo.XpOutcome
import dev.agni.app.data.seed.Course
import dev.agni.app.data.seed.Quiz
import dev.agni.app.data.repo.wire
import dev.agni.core.AiMode
import dev.agni.core.Consent
import dev.agni.core.ConsentPurpose
import dev.agni.core.ConsentState
import dev.agni.core.Grade
import dev.agni.core.Grading
import dev.agni.core.Question
import dev.agni.core.QuizResult
import dev.agni.core.Xp
import java.time.Instant
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json

data class TutorUiState(
    val sessionId: String = UUID.randomUUID().toString(),
    val mode: AiMode = AiMode.PREFER_LOCAL,
    val input: String = "",
    val sending: Boolean = false,
    val lastReceiptLabel: String? = null,
)

data class QuizUiState(
    val quiz: Quiz? = null,
    val selected: Map<String, Int> = emptyMap(),
    val result: QuizResult? = null,
    val startedAt: Long = System.currentTimeMillis(),
)

data class UiMessage(val text: String, val isError: Boolean = false)

class AgniViewModel(private val app: AgniApplication) : ViewModel() {
    private val repo = app.repository
    private val firebase = app.firebase
    private val ai = app.aiEngine
    private val json = Json { ignoreUnknownKeys = true }

    val courses: List<Course> = repo.courses

    private val _consent = MutableStateFlow(ConsentState())
    val consent: StateFlow<ConsentState> = _consent.asStateFlow()

    private val _online = MutableStateFlow(app.isOnline())
    val online: StateFlow<Boolean> = _online.asStateFlow()

    private val _signedIn = MutableStateFlow(firebase.isSignedIn)
    val signedIn: StateFlow<Boolean> = _signedIn.asStateFlow()

    private val _message = MutableStateFlow<UiMessage?>(null)
    val message: StateFlow<UiMessage?> = _message.asStateFlow()

    private val _tutor = MutableStateFlow(TutorUiState())
    val tutor: StateFlow<TutorUiState> = _tutor.asStateFlow()

    private val _quiz = MutableStateFlow(QuizUiState())
    val quiz: StateFlow<QuizUiState> = _quiz.asStateFlow()

    private val _authBusy = MutableStateFlow(false)
    val authBusy: StateFlow<Boolean> = _authBusy.asStateFlow()

    val progress: StateFlow<Map<String, ProgressDoc>> = repo.progressFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyMap())

    val notes: StateFlow<List<NoteDoc>> = repo.notesFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val decks: StateFlow<List<DeckDoc>> = repo.decksFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val cards: StateFlow<List<CardDoc>> = repo.cardsFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val dueCards: StateFlow<List<CardDoc>> = repo.dueCards()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val outbox: StateFlow<List<OutboxEntity>> = repo.outboxFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val xp: StateFlow<Int> = repo.xpFlow().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)
    val streak: StateFlow<Int> = repo.streakFlow().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    val messages: StateFlow<List<TutorMessageDoc>> = _tutor
        .map { it.sessionId }
        .distinctUntilChanged()
        .flatMapLatest { sessionId -> repo.messagesFlow(sessionId) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val completionPct: StateFlow<Int> = combine(progress, _signedIn) { map, _ ->
        if (courses.isEmpty()) 0 else {
            val total = courses.sumOf { c -> c.chapters.sumOf { it.lessons.size } }
            val done = map.values.count { it.completed }
            if (total == 0) 0 else done * 100 / total
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    val level: StateFlow<Int> = xp.map { Xp.levelFor(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 1)

    init {
        viewModelScope.launch { _consent.value = repo.consent() }
        repo.consentFlow().let { flow ->
            viewModelScope.launch { flow.collect { _consent.value = it } }
        }
    }

    // ── consent ─────────────────────────────────────────────────────────────
    fun setPurpose(purpose: ConsentPurpose, granted: Boolean) {
        viewModelScope.launch {
            val before = _consent.value
            val after = Consent.apply(before, mapOf(purpose to granted))
            val action = if (after.grantedPurposes().isEmpty()) "withdraw" else "update"
            repo.setConsent(after, action, dev.agni.app.data.repo.AgniRepository.POLICY_VERSION,
                dev.agni.app.data.repo.AgniRepository.POLICY_HASH)
            _consent.value = after
            val purged = Consent.purgedOnWithdraw(before, after)
            if (purged.isNotEmpty()) {
                _message.value = UiMessage(
                    "Withdrawn: ${purged.joinToString { it.name.lowercase() }}. Queued events for those purposes were dropped.",
                )
            }
        }
    }

    fun grantAll() {
        viewModelScope.launch {
            val all = ConsentState(ConsentPurpose.entries.associateWith { true })
            repo.setConsent(all, "grant", dev.agni.app.data.repo.AgniRepository.POLICY_VERSION,
                dev.agni.app.data.repo.AgniRepository.POLICY_HASH)
            _consent.value = all
        }
    }

    // ── auth ────────────────────────────────────────────────────────────────
    fun signIn(email: String, password: String, isNew: Boolean, displayName: String = "") {
        viewModelScope.launch {
            _authBusy.value = true
            runCatching {
                if (isNew) firebase.signUpWithEmail(email, password, displayName.ifBlank { email.substringBefore("@") })
                else firebase.signInWithEmail(email, password)
            }.onSuccess {
                _signedIn.value = true
                _message.value = UiMessage("Signed in. Your learning syncs across devices.")
            }.onFailure { error ->
                _message.value = UiMessage(friendlyAuthError(error.message), isError = true)
            }
            _authBusy.value = false
        }
    }

    fun continueOffline() {
        viewModelScope.launch {
            runCatching { firebase.signInAnonymously() }
                .onSuccess { _signedIn.value = true }
                .onFailure {
                    _signedIn.value = false
                    _message.value = UiMessage("Staying offline. Everything local still works; sync resumes when you sign in.")
                }
        }
    }

    fun signInWithGoogle(idToken: String) {
        viewModelScope.launch {
            _authBusy.value = true
            runCatching { firebase.signInWithGoogle(idToken) }
                .onSuccess { _signedIn.value = true }
                .onFailure { _message.value = UiMessage(friendlyAuthError(it.message), isError = true) }
            _authBusy.value = false
        }
    }

    fun signOut() {
        firebase.signOut()
        _signedIn.value = false
    }

    fun refreshConnectivity() {
        _online.value = app.isOnline()
        if (_online.value) viewModelScope.launch { flushOutbox() }
    }

    // ── learning ────────────────────────────────────────────────────────────
    fun completeLesson(courseId: String, lessonId: String, pct: Int) {
        viewModelScope.launch {
            val outcome = repo.markLesson(lessonId, courseId, pct)
            announceXp(outcome)
        }
    }

    fun startQuiz(quiz: Quiz) {
        _quiz.value = QuizUiState(quiz = quiz, startedAt = System.currentTimeMillis())
    }

    fun answer(questionId: String, optionIndex: Int) {
        _quiz.value = _quiz.value.copy(selected = _quiz.value.selected + (questionId to optionIndex))
    }

    fun submitQuiz() {
        val state = _quiz.value
        val quiz = state.quiz ?: return
        val questions = quiz.questions.map {
            Question(it.id, it.prompt, it.options, it.correctIndex, it.explanation, it.marks, it.negativeMarks)
        }
        val selected = quiz.questions.map { state.selected[it.id] }
        val result = Grading.grade(questions, selected)
        _quiz.value = state.copy(result = result)

        viewModelScope.launch {
            val allCorrect = result.correctCount == quiz.questions.size
            val outcome = if (result.passed) repo.awardQuiz(perfect = allCorrect) else XpOutcome(0, "quiz_not_passed")
            val seconds = ((System.currentTimeMillis() - state.startedAt) / 1000).toInt()
            repo.recordAttempt(quiz.id, quiz.title, result, seconds)
            announceXp(outcome)
            if (outcome.awarded > 0) _message.value = UiMessage("Quiz passed — +${outcome.awarded} XP")
        }
    }

    fun resetQuiz() {
        _quiz.value = QuizUiState()
    }

    fun reviewCard(card: CardDoc, grade: Grade) {
        viewModelScope.launch {
            repo.reviewCard(card, grade)
            if (dueCards.value.isEmpty()) {
                val outcome = repo.awardFlashcards(cards.value.size.coerceAtLeast(5))
                announceXp(outcome)
            }
        }
    }

    fun saveNote(id: String?, title: String, content: String, subject: String, tags: List<String>) {
        viewModelScope.launch {
            repo.saveNote(id, title, content, subject, tags)
            _message.value = UiMessage("Note saved offline. It syncs when you are online.")
        }
    }

    fun deleteNote(id: String) {
        viewModelScope.launch { repo.deleteNote(id) }
    }

    fun createDeck(title: String, subject: String, front: String, back: String) {
        viewModelScope.launch {
            val deck = repo.createDeck(title, subject)
            repo.addCard(deck.id, front, back)
            _message.value = UiMessage("Deck created with 1 card.")
        }
    }

    // ── tutor ───────────────────────────────────────────────────────────────
    fun setTutorMode(mode: AiMode) {
        _tutor.value = _tutor.value.copy(mode = mode)
    }

    fun setTutorInput(text: String) {
        _tutor.value = _tutor.value.copy(input = text)
    }

    fun sendTutorMessage() {
        val state = _tutor.value
        val prompt = state.input.trim()
        if (prompt.isEmpty() || state.sending) return
        viewModelScope.launch {
            _tutor.value = state.copy(input = "", sending = true)
            val previousMessages = messages.value.takeLast(12)
            val context = previousMessages.takeIf { it.isNotEmpty() }?.joinToString("\n") { message ->
                "${message.role}: ${message.content}"
            }?.takeLast(4_000)
            repo.appendMessage(state.sessionId, "user", prompt)
            // Hybrid/on-device generation is single-turn. Follow-ups use the
            // cloud callable with bounded conversation context and require consent.
            val effectiveMode = if (context != null) AiMode.CLOUD_ONLY else state.mode
            val answer: AiAnswer = ai.ask(prompt, effectiveMode, _consent.value, context)
            repo.appendMessage(
                sessionId = state.sessionId,
                role = "assistant",
                content = answer.text,
                route = answer.receipt.route.name.lowercase(),
                model = answer.receipt.model,
                verified = answer.receipt.verified,
                reason = answer.receipt.reason.name.lowercase(),
            )
            if (answer.receipt.route != dev.agni.core.Route.BLOCKED) {
                announceXp(repo.awardTutor())
            }
            _tutor.value = _tutor.value.copy(
                sending = false,
                lastReceiptLabel = dev.agni.core.Routing.badge(answer.receipt),
            )
        }
    }

    fun newTutorSession() {
        _tutor.value = TutorUiState(mode = _tutor.value.mode)
    }

    // ── sync ────────────────────────────────────────────────────────────────
    fun flushOutbox() {
        viewModelScope.launch {
            if (!firebase.isSignedIn) {
                _message.value = UiMessage("Sign in to sync. Local changes are queued and safe.")
                return@launch
            }
            val ops = repo.readyOps()
            if (ops.isEmpty()) return@launch
            runCatching {
                firebase.syncPush(
                    ops.map { op ->
                        SyncOpDto(
                            opId = op.opId, collection = op.collection, docId = op.docId, kind = op.kind,
                            payload = op.payloadJson?.let { runCatching { json.parseToJsonElement(it) }.getOrNull() },
                            baseUpdatedAt = op.baseUpdatedAt, deviceId = op.deviceId,
                            createdAt = Instant.ofEpochMilli(op.createdAt).toString(),
                        )
                    },
                )
            }.onSuccess { response ->
                response.results.forEach { result ->
                    val op = ops.firstOrNull { it.opId == result.opId } ?: return@forEach
                    if (result.status == "rejected") {
                        repo.onOpFailed(op)
                    } else {
                        dev.agni.core.SyncCollection.entries.firstOrNull { it.wire() == op.collection }
                            ?.let { repo.onOpSucceeded(op.opId, it, op.docId) }
                    }
                }
                _message.value = UiMessage("Synced ${response.results.count { it.status == "applied" }} changes.")
            }.onFailure { error ->
                ops.forEach { repo.onOpFailed(it) }
                _message.value = UiMessage("Sync paused: ${error.message ?: "network error"}. Will retry with backoff.", isError = true)
            }
        }
    }

    fun retryOp(op: OutboxEntity) {
        viewModelScope.launch {
            repo.retryOp(op)
            flushOutbox()
        }
    }

    // ── data rights ─────────────────────────────────────────────────────────
    fun exportData(onReady: (String) -> Unit) {
        viewModelScope.launch {
            onReady(repo.exportJson())
        }
    }

    fun deleteEverything(onDone: () -> Unit) {
        viewModelScope.launch {
            runCatching { if (firebase.isSignedIn) firebase.deleteAccount() }
            repo.wipeLocal()
            firebase.signOut()
            _signedIn.value = false
            _message.value = UiMessage("Account and data deleted.")
            onDone()
        }
    }

    fun clearMessage() {
        _message.value = null
    }

    private fun announceXp(outcome: XpOutcome) {
        if (outcome.awarded > 0) _message.value = UiMessage("+${outcome.awarded} XP")
    }

    private fun friendlyAuthError(raw: String?): String = when {
        raw == null -> "Something went wrong. Try again."
        raw.contains("password is invalid", true) || raw.contains("INVALID_LOGIN", true) ->
            "That email and password do not match."
        raw.contains("no user record", true) -> "No account for that email. Create one first."
        raw.contains("already in use", true) -> "That email already has an account."
        raw.contains("network", true) -> "No connection. Try again when you are online."
        else -> raw
    }

    companion object {
        fun factory(app: Application): ViewModelProvider.Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T =
                AgniViewModel(app as AgniApplication) as T
        }
    }
}

private fun ConsentState.grantedPurposes(): List<ConsentPurpose> =
    ConsentPurpose.entries.filter { isGranted(it) }
