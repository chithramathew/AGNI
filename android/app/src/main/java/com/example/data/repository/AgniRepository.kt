package com.example.data.repository

import android.content.Context
import com.example.data.local.AgniDatabase
import com.example.data.local.AgniDocumentEntity
import com.example.data.local.AppPrefEntity
import com.example.data.local.OutboxOpEntity
import com.example.data.model.ActivityEvent
import com.example.data.model.Assignment
import com.example.data.model.BadgeDef
import com.example.data.model.ChatMessage
import com.example.data.model.CloudLogLine
import com.example.data.model.CollaborativeNote
import com.example.data.model.Conversation
import com.example.data.model.Course
import com.example.data.model.CourseProgress
import com.example.data.model.Doubt
import com.example.data.model.DoubtAnswer
import com.example.data.model.Lesson
import com.example.data.model.LessonBlock
import com.example.data.model.LiveClass
import com.example.data.model.OutboxOp
import com.example.data.model.Quiz
import com.example.data.model.StudyNote
import com.example.data.model.Submission
import com.example.data.model.UserProfile
import com.example.data.model.Whiteboard
import com.example.data.model.WhiteboardStroke
import com.example.data.seed.AgniSeedData
import com.squareup.moshi.JsonAdapter
import com.squareup.moshi.Moshi
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlin.math.floor
import kotlin.math.sqrt
import kotlin.random.Random

data class AgniSnapshot(
    val initialized: Boolean = false,
    val users: Map<String, UserProfile> = emptyMap(),
    val courses: Map<String, Course> = emptyMap(),
    val lessons: Map<String, Lesson> = emptyMap(),
    val quizzes: Map<String, Quiz> = emptyMap(),
    val progress: Map<String, CourseProgress> = emptyMap(),
    val conversations: Map<String, Conversation> = emptyMap(),
    val messages: Map<String, ChatMessage> = emptyMap(),
    val assignments: Map<String, Assignment> = emptyMap(),
    val submissions: Map<String, Submission> = emptyMap(),
    val whiteboards: Map<String, Whiteboard> = emptyMap(),
    val doubts: Map<String, Doubt> = emptyMap(),
    val liveClasses: Map<String, LiveClass> = emptyMap(),
    val notes: Map<String, StudyNote> = emptyMap(),
    val events: List<ActivityEvent> = emptyList(),
    val collabNotes: Map<String, CollaborativeNote> = emptyMap()
)

data class ToastEvent(val message: String, val kind: String = "info")

class AgniRepository(context: Context) {

    private val dao = AgniDatabase.getInstance(context).agniDao()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val moshi: Moshi = Moshi.Builder().build()

    private val userAdapter: JsonAdapter<UserProfile> = moshi.adapter(UserProfile::class.java)
    private val courseAdapter: JsonAdapter<Course> = moshi.adapter(Course::class.java)
    private val lessonAdapter: JsonAdapter<Lesson> = moshi.adapter(Lesson::class.java)
    private val quizAdapter: JsonAdapter<Quiz> = moshi.adapter(Quiz::class.java)
    private val progressAdapter: JsonAdapter<CourseProgress> = moshi.adapter(CourseProgress::class.java)
    private val convoAdapter: JsonAdapter<Conversation> = moshi.adapter(Conversation::class.java)
    private val msgAdapter: JsonAdapter<ChatMessage> = moshi.adapter(ChatMessage::class.java)
    private val assignAdapter: JsonAdapter<Assignment> = moshi.adapter(Assignment::class.java)
    private val subAdapter: JsonAdapter<Submission> = moshi.adapter(Submission::class.java)
    private val wbAdapter: JsonAdapter<Whiteboard> = moshi.adapter(Whiteboard::class.java)
    private val doubtAdapter: JsonAdapter<Doubt> = moshi.adapter(Doubt::class.java)
    private val liveAdapter: JsonAdapter<LiveClass> = moshi.adapter(LiveClass::class.java)
    private val noteAdapter: JsonAdapter<StudyNote> = moshi.adapter(StudyNote::class.java)
    private val eventAdapter: JsonAdapter<ActivityEvent> = moshi.adapter(ActivityEvent::class.java)
    private val collabNoteAdapter: JsonAdapter<CollaborativeNote> = moshi.adapter(CollaborativeNote::class.java)

    private val _snapshot = MutableStateFlow(AgniSnapshot())
    val snapshot: StateFlow<AgniSnapshot> = _snapshot.asStateFlow()

    private val _outbox = MutableStateFlow<List<OutboxOp>>(emptyList())
    val outbox: StateFlow<List<OutboxOp>> = _outbox.asStateFlow()

    private val _cloudLogs = MutableStateFlow<List<CloudLogLine>>(emptyList())
    val cloudLogs: StateFlow<List<CloudLogLine>> = _cloudLogs.asStateFlow()

    private val _isOnline = MutableStateFlow(true)
    val isOnline: StateFlow<Boolean> = _isOnline.asStateFlow()

    private val _isDataSaver = MutableStateFlow(false)
    val isDataSaver: StateFlow<Boolean> = _isDataSaver.asStateFlow()

    private val _currentUserId = MutableStateFlow<String?>(null)
    val currentUserId: StateFlow<String?> = _currentUserId.asStateFlow()

    private val _onboarded = MutableStateFlow(false)
    val onboarded: StateFlow<Boolean> = _onboarded.asStateFlow()

    private val _typingConvoIds = MutableStateFlow<Set<String>>(emptySet())
    val typingConvoIds: StateFlow<Set<String>> = _typingConvoIds.asStateFlow()

    private val _toasts = MutableSharedFlow<ToastEvent>(extraBufferCapacity = 16)
    val toasts: SharedFlow<ToastEvent> = _toasts.asSharedFlow()

    @Volatile
    private var syncRunning = false

    companion object {
        private const val PREF_SEED_VERSION = "seed_version"
        private const val PREF_SESSION_UID = "session_uid"
        private const val PREF_ONBOARDED = "onboarded"

        val BADGES = listOf(
            BadgeDef("first-lesson", "🌱", "First Steps", "Complete your first lesson"),
            BadgeDef("quiz-ace", "🎯", "Quiz Ace", "Score 100% on a quiz"),
            BadgeDef("streak-3", "🔥", "On Fire", "3-day learning streak"),
            BadgeDef("explorer", "🧭", "Explorer", "Try 3 interactive explorations"),
            BadgeDef("whiteboard", "🎨", "Whiteboard Wizard", "Save a whiteboard"),
            BadgeDef("helper", "🤝", "Class Helper", "Send 5 messages in class chat"),
            BadgeDef("course-done", "🏆", "Course Champion", "Finish every lesson in a course"),
            BadgeDef("night-owl", "🦉", "Night Owl", "Study while offline and sync later"),
            BadgeDef("note-taker", "📑", "Note-Taker", "Open a document from the Notes Library"),
            BadgeDef("doubt-solver", "🧠", "Doubt Solver", "Post an answer on the Doubts Board")
        )

        fun level(xp: Int): Int = floor(sqrt(xp.coerceAtLeast(0) / 50.0)).toInt() + 1
        fun levelFloor(xp: Int): Int {
            val l = level(xp)
            return (l - 1) * (l - 1) * 50
        }
        fun levelCeil(xp: Int): Int {
            val l = level(xp)
            return l * l * 50
        }
    }

    init {
        scope.launch {
            initializeStore()
        }
        scope.launch {
            dao.observeAllDocuments().collect { docs ->
                _snapshot.value = parseSnapshot(docs)
            }
        }
        scope.launch {
            dao.observeOutbox().collect { ops ->
                _outbox.value = ops.map {
                    OutboxOp(
                        id = it.id,
                        col = it.col,
                        docId = it.docId,
                        op = it.op,
                        queuedAt = it.queuedAt,
                        syncedAt = it.syncedAt,
                        status = it.status,
                        tries = it.tries,
                        meta = it.meta
                    )
                }
            }
        }
    }

    private suspend fun initializeStore() {
        val ver = dao.getPref(PREF_SEED_VERSION)?.toIntOrNull()
        val existingDocs = dao.getAllDocumentsOnce()
        if ((ver != AgniSeedData.SEED_VERSION && ver != 21) || existingDocs.isEmpty()) {
            dao.clearAllDocuments()
            dao.clearOutbox()
            val bundle = AgniSeedData.create()
            val entities = mutableListOf<AgniDocumentEntity>()
            bundle.users.forEach { entities += AgniDocumentEntity("users", it.id, userAdapter.toJson(it), it.updatedAt) }
            bundle.courses.forEach { entities += AgniDocumentEntity("courses", it.id, courseAdapter.toJson(it), it.updatedAt) }
            bundle.lessons.forEach { entities += AgniDocumentEntity("lessons", it.id, lessonAdapter.toJson(it), it.updatedAt) }
            bundle.quizzes.forEach { entities += AgniDocumentEntity("quizzes", it.id, quizAdapter.toJson(it), it.updatedAt) }
            bundle.progress.forEach { entities += AgniDocumentEntity("progress", it.id, progressAdapter.toJson(it), it.updatedAt) }
            bundle.conversations.forEach { entities += AgniDocumentEntity("conversations", it.id, convoAdapter.toJson(it), it.updatedAt) }
            bundle.messages.forEach { entities += AgniDocumentEntity("messages", it.id, msgAdapter.toJson(it), it.createdAt) }
            bundle.assignments.forEach { entities += AgniDocumentEntity("assignments", it.id, assignAdapter.toJson(it), it.updatedAt) }
            bundle.submissions.forEach { entities += AgniDocumentEntity("submissions", it.id, subAdapter.toJson(it), it.updatedAt) }
            bundle.doubts.forEach { entities += AgniDocumentEntity("doubts", it.id, doubtAdapter.toJson(it), it.createdAt) }
            bundle.liveClasses.forEach { entities += AgniDocumentEntity("liveclasses", it.id, liveAdapter.toJson(it), it.updatedAt) }
            bundle.notes.forEach { entities += AgniDocumentEntity("notes", it.id, noteAdapter.toJson(it), it.updatedAt) }
            bundle.events.forEach { entities += AgniDocumentEntity("events", it.id, eventAdapter.toJson(it), it.ts) }
            bundle.collabNotes.forEach { entities += AgniDocumentEntity("collab_notes", it.id, collabNoteAdapter.toJson(it), it.updatedAt) }
            dao.upsertDocuments(entities)
            dao.setPref(AppPrefEntity(PREF_SEED_VERSION, AgniSeedData.SEED_VERSION.toString()))
            log("info", "Database seeded locally (v${AgniSeedData.SEED_VERSION}) — snapshot written to Room")
        } else {
            val hasCollab = existingDocs.any { it.collection == "collab_notes" }
            if (!hasCollab) {
                val collabSeed = AgniSeedData.create().collabNotes.map {
                    AgniDocumentEntity("collab_notes", it.id, collabNoteAdapter.toJson(it), it.updatedAt)
                }
                if (collabSeed.isNotEmpty()) dao.upsertDocuments(collabSeed)
            }
            val outboxCount = dao.getOutboxOnce().size
            log("info", "Local Room store restored (${existingDocs.size} docs, $outboxCount queued writes)")
        }

        val sessionUid = dao.getPref(PREF_SESSION_UID)
        val onboardedVal = dao.getPref(PREF_ONBOARDED) == "1"
        _onboarded.value = onboardedVal
        _snapshot.value = parseSnapshot(dao.getAllDocumentsOnce())
        if (sessionUid != null && _snapshot.value.users.containsKey(sessionUid)) {
            _currentUserId.value = sessionUid
            val email = _snapshot.value.users[sessionUid]?.email ?: sessionUid
            log("info", "Session restored for $email")
        }
        kickSync()
    }

    private fun parseSnapshot(docs: List<AgniDocumentEntity>): AgniSnapshot {
        val users = LinkedHashMap<String, UserProfile>()
        val courses = LinkedHashMap<String, Course>()
        val lessons = LinkedHashMap<String, Lesson>()
        val quizzes = LinkedHashMap<String, Quiz>()
        val progress = LinkedHashMap<String, CourseProgress>()
        val conversations = LinkedHashMap<String, Conversation>()
        val messages = LinkedHashMap<String, ChatMessage>()
        val assignments = LinkedHashMap<String, Assignment>()
        val submissions = LinkedHashMap<String, Submission>()
        val whiteboards = LinkedHashMap<String, Whiteboard>()
        val doubts = LinkedHashMap<String, Doubt>()
        val liveClasses = LinkedHashMap<String, LiveClass>()
        val notes = LinkedHashMap<String, StudyNote>()
        val events = ArrayList<ActivityEvent>()
        val collabNotes = LinkedHashMap<String, CollaborativeNote>()

        for (d in docs) {
            runCatching {
                when (d.collection) {
                    "users" -> userAdapter.fromJson(d.json)?.let { users[it.id] = it }
                    "courses" -> courseAdapter.fromJson(d.json)?.let { courses[it.id] = it }
                    "lessons" -> lessonAdapter.fromJson(d.json)?.let { lessons[it.id] = it }
                    "quizzes" -> quizAdapter.fromJson(d.json)?.let { quizzes[it.id] = it }
                    "progress" -> progressAdapter.fromJson(d.json)?.let { progress[it.id] = it }
                    "conversations" -> convoAdapter.fromJson(d.json)?.let { conversations[it.id] = it }
                    "messages" -> msgAdapter.fromJson(d.json)?.let { messages[it.id] = it }
                    "assignments" -> assignAdapter.fromJson(d.json)?.let { assignments[it.id] = it }
                    "submissions" -> subAdapter.fromJson(d.json)?.let { submissions[it.id] = it }
                    "whiteboards" -> wbAdapter.fromJson(d.json)?.let { whiteboards[it.id] = it }
                    "doubts" -> doubtAdapter.fromJson(d.json)?.let { doubts[it.id] = it }
                    "liveclasses" -> liveAdapter.fromJson(d.json)?.let { liveClasses[it.id] = it }
                    "notes" -> noteAdapter.fromJson(d.json)?.let { notes[it.id] = it }
                    "events" -> eventAdapter.fromJson(d.json)?.let { events += it }
                    "collab_notes" -> collabNoteAdapter.fromJson(d.json)?.let { collabNotes[it.id] = it }
                }
            }
        }
        events.sortByDescending { it.ts }
        return AgniSnapshot(
            initialized = true,
            users = users,
            courses = courses,
            lessons = lessons,
            quizzes = quizzes,
            progress = progress,
            conversations = conversations,
            messages = messages,
            assignments = assignments,
            submissions = submissions,
            whiteboards = whiteboards,
            doubts = doubts,
            liveClasses = liveClasses,
            notes = notes,
            events = events,
            collabNotes = collabNotes
        )
    }

    private fun uid(prefix: String): String {
        val rand = (100000..999999).random().toString(36)
        val ts = (System.currentTimeMillis() and 0xfffff).toString(36)
        return "${prefix}_$rand$ts"
    }

    private fun log(tag: String, msg: String) {
        val line = CloudLogLine(uid("log"), System.currentTimeMillis(), tag, msg)
        val next = (_cloudLogs.value + line).takeLast(250)
        _cloudLogs.value = next
    }

    private fun emitToast(msg: String, kind: String = "info") {
        _toasts.tryEmit(ToastEvent(msg, kind))
    }

    private suspend fun simulatedDelay() {
        var minMs = 240L
        var maxMs = 620L
        if (_isDataSaver.value) {
            minMs *= 3
            maxMs *= 4
        }
        delay(Random.nextLong(minMs, maxMs))
    }

    fun toggleOnline() {
        val next = !_isOnline.value
        _isOnline.value = next
        log(
            if (next) "ok" else "err",
            if (next) "Network ONLINE — sync engine will drain outbox" else "Network OFFLINE — writes are queued locally (offline-first)"
        )
        emitToast(
            if (next) "Back online — syncing queued writes…" else "You are offline. Everything still works — writes are queued.",
            "info"
        )
        if (next) kickSync()
    }

    fun toggleDataSaver() {
        val next = !_isDataSaver.value
        _isDataSaver.value = next
        log(
            "info",
            "Data-saver " + if (next) "ON — sync throttled to conserve bandwidth (low-internet mode)" else "OFF — normal sync speed"
        )
        emitToast(
            if (next) "Data-saver on — syncs throttled to save bandwidth" else "Data-saver off",
            "info"
        )
    }

    fun replaySync() {
        scope.launch {
            val ops = dao.getOutboxOnce().map {
                if (it.status == "done") it.copy(status = "pending") else it
            }
            if (ops.isNotEmpty()) {
                dao.upsertOutboxOps(ops)
                emitToast("Re-queued completed ops — syncing again.", "info")
                kickSync()
            } else {
                emitToast("Outbox is empty — make an edit or complete a lesson first.", "info")
            }
        }
    }

    private fun kickSync() {
        if (!_isOnline.value || syncRunning) return
        scope.launch {
            if (!_isOnline.value || syncRunning) return@launch
            syncRunning = true
            try {
                while (_isOnline.value) {
                    val nextOp = dao.getOutboxOnce().firstOrNull { it.status == "pending" } ?: break
                    dao.upsertOutboxOp(nextOp.copy(status = "syncing"))
                    simulatedDelay()

                    var updatedOp = nextOp
                    if (nextOp.col == "messages" && Random.nextFloat() < 0.12f) {
                        val tries = nextOp.tries + 1
                        log("err", "Transient conflict on ${nextOp.col}/${nextOp.docId} — retrying (attempt $tries)")
                        updatedOp = nextOp.copy(tries = tries, status = "syncing")
                        dao.upsertOutboxOp(updatedOp)
                        simulatedDelay()
                    }

                    val syncedTime = System.currentTimeMillis()
                    dao.upsertOutboxOp(updatedOp.copy(status = "done", syncedAt = syncedTime))
                    if (nextOp.col == "messages") {
                        _snapshot.value.messages[nextOp.docId]?.let { m ->
                            if (m.status != "synced") {
                                val syncedMsg = m.copy(status = "synced")
                                dao.upsertDocument(
                                    AgniDocumentEntity("messages", syncedMsg.id, msgAdapter.toJson(syncedMsg), syncedTime)
                                )
                            }
                        }
                    }
                    log("ok", "Synced → ${nextOp.col}/${nextOp.docId}" + if (nextOp.meta.isNotBlank()) " (${nextOp.meta})" else "")
                }
                val all = dao.getOutboxOnce()
                if (all.size > 40) {
                    val now = System.currentTimeMillis()
                    val staleIds = all.filter { it.status == "done" && (it.syncedAt ?: 0L) < now - 60_000L }.map { it.id }
                    if (staleIds.isNotEmpty()) dao.deleteOutboxOps(staleIds)
                }
            } finally {
                syncRunning = false
            }
        }
    }

    private suspend fun <T> writeDoc(
        col: String,
        id: String,
        doc: T,
        adapter: JsonAdapter<T>,
        meta: String = "",
        updatedAt: Long = System.currentTimeMillis()
    ) {
        dao.upsertDocument(AgniDocumentEntity(col, id, adapter.toJson(doc), updatedAt))
        val op = OutboxOpEntity(
            id = uid("op"),
            col = col,
            docId = id,
            op = "set",
            queuedAt = updatedAt,
            syncedAt = null,
            status = "pending",
            tries = 0,
            meta = meta
        )
        dao.upsertOutboxOp(op)
        if (_isOnline.value) {
            kickSync()
        } else {
            log("write", "Queued offline write: $col/$id" + if (meta.isNotBlank()) " ($meta)" else "")
        }
    }

    private suspend fun addEvent(type: String, who: String, text: String) {
        val ev = ActivityEvent(uid("ev"), System.currentTimeMillis(), type, who, text)
        dao.upsertDocument(AgniDocumentEntity("events", ev.id, eventAdapter.toJson(ev), ev.ts))
    }

    // ---------------- Auth & Onboarding ----------------
    suspend fun signIn(emailRaw: String, password: String): Result<UserProfile> {
        val email = emailRaw.trim().lowercase()
        if (email.isBlank() || password.isBlank()) {
            return Result.failure(IllegalArgumentException("Email and password are required."))
        }
        simulatedDelay()
        val user = _snapshot.value.users.values.firstOrNull { it.email == email }
        val hash = AgniSeedData.hashPassword(password)
        if (user == null || user.passHash != hash) {
            return Result.failure(IllegalArgumentException("Invalid email or password."))
        }
        dao.setPref(AppPrefEntity(PREF_SESSION_UID, user.id))
        _currentUserId.value = user.id
        log("ok", "Auth: signed in ${user.email} (${user.role})")
        emitToast("Welcome, ${user.name}!", "green")
        return Result.success(user)
    }

    suspend fun signUp(nameRaw: String, emailRaw: String, password: String, role: String): Result<UserProfile> {
        val name = nameRaw.trim()
        val email = emailRaw.trim().lowercase()
        if (name.isBlank() || email.isBlank() || password.isBlank()) {
            return Result.failure(IllegalArgumentException("All fields are required."))
        }
        if (password.length < 4) {
            return Result.failure(IllegalArgumentException("Password must be at least 4 characters."))
        }
        if (_snapshot.value.users.values.any { it.email == email }) {
            return Result.failure(IllegalArgumentException("An account with this email already exists."))
        }
        simulatedDelay()
        val now = System.currentTimeMillis()
        val user = UserProfile(
            id = uid("usr"),
            email = email,
            name = name,
            role = role,
            passHash = AgniSeedData.hashPassword(password),
            createdAt = now,
            updatedAt = now
        )
        dao.upsertDocument(AgniDocumentEntity("users", user.id, userAdapter.toJson(user), now))
        dao.setPref(AppPrefEntity(PREF_SESSION_UID, user.id))
        _currentUserId.value = user.id
        log("ok", "Auth: new ${user.role} account created — ${user.email}")
        emitToast("Welcome, ${user.name}!", "green")
        return Result.success(user)
    }

    fun signOut() {
        scope.launch {
            val email = _currentUserId.value?.let { _snapshot.value.users[it]?.email } ?: ""
            log("info", "Auth: signed out $email")
            dao.deletePref(PREF_SESSION_UID)
            _currentUserId.value = null
            emitToast("Signed out. See you soon!", "info")
        }
    }

    fun completeOnboarding() {
        scope.launch {
            dao.setPref(AppPrefEntity(PREF_ONBOARDED, "1"))
            _onboarded.value = true
        }
    }

    // ---------------- Gamification ----------------
    private suspend fun awardBadge(userId: String, badgeId: String) {
        val u = dao.getAllDocumentsOnce()
            .firstOrNull { it.collection == "users" && it.docId == userId }
            ?.let { userAdapter.fromJson(it.json) } ?: _snapshot.value.users[userId] ?: return
        if (u.badges.contains(badgeId)) return
        val updated = u.copy(badges = u.badges + badgeId, updatedAt = System.currentTimeMillis())
        writeDoc("users", userId, updated, userAdapter, "badge")
        val badge = BADGES.firstOrNull { it.id == badgeId }
        if (badge != null) {
            emitToast("${badge.emoji} Badge earned: ${badge.name}!", "green")
        }
    }

    private suspend fun addXP(userId: String, amount: Int, reason: String) {
        val u = dao.getAllDocumentsOnce()
            .firstOrNull { it.collection == "users" && it.docId == userId }
            ?.let { userAdapter.fromJson(it.json) } ?: _snapshot.value.users[userId] ?: return
        val updated = u.copy(xp = u.xp + amount, updatedAt = System.currentTimeMillis())
        writeDoc("users", userId, updated, userAdapter, "xp")
        if (reason.isNotBlank()) emitToast("+$amount XP — $reason", "green")
    }

    private suspend fun touchStreak(userId: String) {
        val u = dao.getAllDocumentsOnce()
            .firstOrNull { it.collection == "users" && it.docId == userId }
            ?.let { userAdapter.fromJson(it.json) } ?: _snapshot.value.users[userId] ?: return
        val now = System.currentTimeMillis()
        val today = AgniSeedData.dayKey(now)
        if (u.lastActiveDay == today) return
        val yesterday = AgniSeedData.dayKey(now - 86_400_000L)
        val nextStreak = if (u.lastActiveDay == yesterday) u.streak + 1 else 1
        val updated = u.copy(streak = nextStreak, lastActiveDay = today, updatedAt = now)
        writeDoc("users", userId, updated, userAdapter, "streak")
        if (nextStreak >= 3) awardBadge(userId, "streak-3")
        if (nextStreak > 1) emitToast("🔥 $nextStreak-day streak!", "green")
    }

    // ---------------- Learning Actions ----------------
    fun enrollCourse(courseId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val snap = _snapshot.value
            val course = snap.courses[courseId] ?: return@launch
            val user = snap.users[uid] ?: return@launch
            if (!course.enrolled.contains(uid)) {
                val updatedCourse = course.copy(enrolled = course.enrolled + uid, updatedAt = System.currentTimeMillis())
                writeDoc("courses", courseId, updatedCourse, courseAdapter, "enroll")
            }
            if (!user.curriculum.contains(courseId)) {
                val updatedUser = user.copy(curriculum = user.curriculum + courseId, updatedAt = System.currentTimeMillis())
                writeDoc("users", uid, updatedUser, userAdapter, "curriculum")
            }
            addEvent("join", uid, "${user.name} enrolled in ${course.title}")
            emitToast("Enrolled in ${course.title}!", "green")
        }
    }

    fun recordExploration(correct: Boolean, totalTriedCount: Int) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            if (correct) {
                addXP(uid, 5, "correct exploration")
                if (totalTriedCount >= 3) awardBadge(uid, "explorer")
            } else {
                emitToast("Read the feedback and try the next one!", "info")
            }
        }
    }

    fun completeLesson(lessonId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val snap = _snapshot.value
            val lesson = snap.lessons[lessonId] ?: return@launch
            val course = snap.courses[lesson.courseId] ?: return@launch
            val user = snap.users[uid] ?: return@launch
            val existing = snap.progress.values.firstOrNull { it.userId == uid && it.courseId == course.id }
            val pr = existing ?: CourseProgress(uid("prg"), uid, course.id, emptyList(), emptyMap(), System.currentTimeMillis())
            if (pr.completed.contains(lessonId)) return@launch

            val updatedPr = pr.copy(completed = pr.completed + lessonId, updatedAt = System.currentTimeMillis())
            writeDoc("progress", pr.id, updatedPr, progressAdapter, "lesson-complete")

            val xpGain = 20 + lesson.blocks.count { it.kind == "exploration" } * 5
            addXP(uid, xpGain, "lesson complete")
            awardBadge(uid, "first-lesson")
            touchStreak(uid)
            if (!_isOnline.value) awardBadge(uid, "night-owl")
            addEvent("lesson", uid, "${user.name} completed “${lesson.title}”")
            if (updatedPr.completed.size >= course.lessons.size) {
                awardBadge(uid, "course-done")
            }
            emitToast("Lesson complete! +$xpGain XP", "green")
        }
    }

    fun finishQuizFreeCourse(courseId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            awardBadge(uid, "course-done")
            emitToast("Course finished! 🏆", "green")
        }
    }

    fun submitQuiz(quizId: String, answers: List<Int?>): Pair<Int, Int> {
        val snap = _snapshot.value
        val quiz = snap.quizzes[quizId] ?: return 0 to 0
        val uid = _currentUserId.value ?: return 0 to 0
        val course = snap.courses[quiz.courseId]
        val user = snap.users[uid]
        val correct = quiz.questions.indices.count { i -> answers.getOrNull(i) == quiz.questions[i].a }
        val score = if (quiz.questions.isNotEmpty()) ((100.0 * correct) / quiz.questions.size).toInt().let {
            kotlin.math.round(100.0 * correct / quiz.questions.size).toInt()
        } else 100

        scope.launch {
            if (course != null) {
                val existing = snap.progress.values.firstOrNull { it.userId == uid && it.courseId == course.id }
                val pr = existing ?: CourseProgress(uid("prg"), uid, course.id, emptyList(), emptyMap(), System.currentTimeMillis())
                val prev = pr.quizScores[quizId]
                val nextScores = pr.quizScores.toMutableMap()
                if (prev == null || score > prev) {
                    nextScores[quizId] = score
                }
                val updatedPr = pr.copy(quizScores = nextScores, updatedAt = System.currentTimeMillis())
                writeDoc("progress", pr.id, updatedPr, progressAdapter, "quiz-score")
            }
            addXP(uid, 10 + correct * 5, "quiz submitted")
            touchStreak(uid)
            if (!_isOnline.value) awardBadge(uid, "night-owl")
            if (score == 100) awardBadge(uid, "quiz-ace")
            if (user != null) addEvent("quiz", uid, "${user.name} scored $score% on ${quiz.title}")
        }
        return score to correct
    }

    // ---------------- Teacher Studio ----------------
    fun createCourse(title: String, subject: String, grad: String, description: String, emoji: String, color0: String, color1: String): String? {
        val uid = _currentUserId.value ?: return null
        val user = _snapshot.value.users[uid] ?: return null
        val id = uid("crs")
        val course = Course(
            id = id,
            title = title.trim(),
            subject = subject,
            emoji = emoji.ifBlank { "📘" },
            grad = grad,
            teacherId = uid,
            teacherName = user.name,
            color0 = color0,
            color1 = color1,
            description = description.trim().ifBlank { "A new AGNI EDU course." },
            lessons = emptyList(),
            quizIds = emptyList(),
            published = false,
            updatedAt = System.currentTimeMillis(),
            enrolled = emptyList()
        )
        scope.launch {
            writeDoc("courses", id, course, courseAdapter, "course-created")
            emitToast("Course created (draft). Add lessons next!", "green")
        }
        return id
    }

    fun updateCourse(courseId: String, title: String, description: String, published: Boolean) {
        scope.launch {
            val cs = _snapshot.value.courses[courseId] ?: return@launch
            val updated = cs.copy(
                title = title.trim().ifBlank { cs.title },
                description = description.trim(),
                published = published,
                updatedAt = System.currentTimeMillis()
            )
            writeDoc("courses", courseId, updated, courseAdapter, "course-updated")
            emitToast("Course saved.", "green")
        }
    }

    fun deleteCourse(courseId: String) {
        scope.launch {
            val cs = _snapshot.value.courses[courseId] ?: return@launch
            cs.lessons.forEach { dao.deleteDocument("lessons", it) }
            dao.deleteDocument("courses", courseId)
            log("info", "Course deleted: ${cs.title}")
            emitToast("Course deleted.", "red")
        }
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
    ) {
        scope.launch {
            val cs = _snapshot.value.courses[courseId] ?: return@launch
            val blocks = mutableListOf<LessonBlock>()
            if (body.isNotBlank()) blocks += LessonBlock(kind = "text", label = "What it is", body = body.trim())
            if (code.isNotBlank()) blocks += LessonBlock(kind = "code", label = "Run it", body = code.trim())
            val opts = optionsCsv.split(",").map { it.trim() }.filter { it.isNotEmpty() }
            if (question.isNotBlank() && opts.size >= 2) {
                val ansIdx = (correctIdx1Based - 1).coerceIn(0, opts.size - 1)
                blocks += LessonBlock(
                    kind = "exploration",
                    label = "Check your understanding",
                    prompt = question.trim(),
                    options = opts,
                    answer = ansIdx,
                    why = why.trim().ifBlank { "Review the README to confirm." }
                )
            }
            val lid = uid("les")
            val lesson = Lesson(
                id = lid,
                courseId = courseId,
                order = order,
                title = title.trim(),
                durationMin = durationMin,
                blocks = blocks,
                updatedAt = System.currentTimeMillis()
            )
            writeDoc("lessons", lid, lesson, lessonAdapter, "lesson-created")
            val updatedCourse = cs.copy(lessons = cs.lessons + lid, updatedAt = System.currentTimeMillis())
            writeDoc("courses", courseId, updatedCourse, courseAdapter, "lesson-added")
            log("write", "New lesson created: $title")
            emitToast("Lesson created!", "green")
        }
    }

    fun updateQuizPassScore(quizId: String, passScore: Int) {
        scope.launch {
            val q = _snapshot.value.quizzes[quizId] ?: return@launch
            val updated = q.copy(passScore = passScore.coerceIn(30, 100), updatedAt = System.currentTimeMillis())
            writeDoc("quizzes", quizId, updated, quizAdapter, "quiz-updated")
            emitToast("Quiz saved.", "green")
        }
    }

    // ---------------- Assignments ----------------
    fun createAssignment(courseId: String, title: String, instructions: String, dueDays: Int, points: Int) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val now = System.currentTimeMillis()
            val a = Assignment(
                id = uid("asg"),
                courseId = courseId,
                teacherId = uid,
                title = title.trim(),
                due = now + dueDays.coerceIn(1, 60) * 86_400_000L,
                instructions = instructions.trim().ifBlank { "See class chat for details." },
                points = points.coerceIn(1, 100),
                published = true,
                updatedAt = now
            )
            writeDoc("assignments", a.id, a, assignAdapter, "assignment-created")
            emitToast("Assignment published!", "green")
        }
    }

    fun submitAssignment(assignmentId: String, text: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val now = System.currentTimeMillis()
            val s = Submission(
                id = uid("sub"),
                assignmentId = assignmentId,
                studentId = uid,
                text = text.trim(),
                status = "submitted",
                submittedAt = now,
                updatedAt = now
            )
            writeDoc("submissions", s.id, s, subAdapter, "submission")
            addXP(uid, 15, "assignment submitted")
            if (!_isOnline.value) awardBadge(uid, "night-owl")
            emitToast("Submitted! +15 XP", "green")
        }
    }

    fun reopenSubmission(submissionId: String) {
        scope.launch {
            dao.deleteDocument("submissions", submissionId)
            emitToast("Reopened — submit again below.", "info")
        }
    }

    fun gradeSubmission(submissionId: String, grade: Int, feedback: String) {
        scope.launch {
            val s = _snapshot.value.submissions[submissionId] ?: return@launch
            val updated = s.copy(
                grade = grade,
                feedback = feedback.trim(),
                status = "graded",
                updatedAt = System.currentTimeMillis()
            )
            writeDoc("submissions", submissionId, updated, subAdapter, "graded")
            addXP(s.studentId, grade * 2, "assignment graded")
            emitToast("Graded and synced.", "green")
        }
    }

    // ---------------- Doubts ----------------
    fun createDoubt(courseId: String, title: String, body: String): String {
        val uid = _currentUserId.value ?: ""
        val did = uid("dbt")
        scope.launch {
            val now = System.currentTimeMillis()
            val d = Doubt(
                id = did,
                courseId = courseId,
                authorId = uid,
                title = title.trim(),
                body = body.trim().ifBlank { title.trim() },
                createdAt = now,
                status = "open",
                updatedAt = now
            )
            writeDoc("doubts", did, d, doubtAdapter, "doubt-posted")
            addXP(uid, 5, "asking a doubt")
            emitToast("Doubt posted! +5 XP", "green")
        }
        return did
    }

    fun incrementDoubtView(doubtId: String) {
        scope.launch {
            val d = _snapshot.value.doubts[doubtId] ?: return@launch
            val updated = d.copy(views = d.views + 1)
            dao.upsertDocument(AgniDocumentEntity("doubts", doubtId, doubtAdapter.toJson(updated), d.updatedAt))
        }
    }

    fun toggleUpvoteDoubt(doubtId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val d = _snapshot.value.doubts[doubtId] ?: return@launch
            val next = if (d.upvotes.contains(uid)) d.upvotes - uid else d.upvotes + uid
            writeDoc("doubts", doubtId, d.copy(upvotes = next, updatedAt = System.currentTimeMillis()), doubtAdapter, "doubt-upvote")
        }
    }

    fun postDoubtAnswer(doubtId: String, text: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val d = _snapshot.value.doubts[doubtId] ?: return@launch
            val now = System.currentTimeMillis()
            val ans = DoubtAnswer(id = uid("ans"), authorId = uid, text = text.trim(), createdAt = now)
            val updated = d.copy(answers = d.answers + ans, updatedAt = now)
            writeDoc("doubts", doubtId, updated, doubtAdapter, "answer-posted")
            addXP(uid, 10, "answering a doubt")
            awardBadge(uid, "doubt-solver")
            if (!_isOnline.value) awardBadge(uid, "night-owl")
            emitToast("Answer posted! +10 XP", "green")
        }
    }

    fun toggleUpvoteAnswer(doubtId: String, answerId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val d = _snapshot.value.doubts[doubtId] ?: return@launch
            val nextAnswers = d.answers.map { a ->
                if (a.id == answerId) {
                    val ups = if (a.upvotes.contains(uid)) a.upvotes - uid else a.upvotes + uid
                    a.copy(upvotes = ups)
                } else a
            }
            writeDoc("doubts", doubtId, d.copy(answers = nextAnswers, updatedAt = System.currentTimeMillis()), doubtAdapter, "answer-upvote")
        }
    }

    fun acceptDoubtAnswer(doubtId: String, answerId: String) {
        scope.launch {
            val d = _snapshot.value.doubts[doubtId] ?: return@launch
            var acceptedAuthorId: String? = null
            val nextAnswers = d.answers.map { a ->
                val isAcc = a.id == answerId
                if (isAcc) acceptedAuthorId = a.authorId
                a.copy(accepted = isAcc)
            }
            writeDoc("doubts", doubtId, d.copy(answers = nextAnswers, status = "answered", updatedAt = System.currentTimeMillis()), doubtAdapter, "answer-accepted")
            acceptedAuthorId?.let { addXP(it, 15, "accepted answer") }
            emitToast("Answer accepted!", "green")
        }
    }

    // ---------------- Live Classes & Notes ----------------
    fun toggleLiveRsvp(liveClassId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val l = _snapshot.value.liveClasses[liveClassId] ?: return@launch
            val joined = l.attendees.contains(uid)
            val next = if (joined) l.attendees - uid else l.attendees + uid
            writeDoc("liveclasses", liveClassId, l.copy(attendees = next, updatedAt = System.currentTimeMillis()), liveAdapter, "live-rsvp")
            emitToast(if (joined) "Cancelled RSVP" else "Seat reserved!", "green")
        }
    }

    fun createLiveClass(courseId: String, title: String, agenda: String, hoursFromNow: Int, durationMin: Int) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val now = System.currentTimeMillis()
            val lc = LiveClass(
                id = uid("lvc"),
                courseId = courseId,
                teacherId = uid,
                title = title.trim(),
                startsAt = now + hoursFromNow.coerceAtLeast(1) * 3_600_000L,
                durationMin = durationMin.coerceIn(15, 180),
                agenda = agenda.trim().ifBlank { "Live walkthrough and Q&A." },
                status = "scheduled",
                updatedAt = now
            )
            writeDoc("liveclasses", lc.id, lc, liveAdapter, "live-created")
            emitToast("Live class scheduled!", "green")
        }
    }

    fun onNoteOpened() {
        val uid = _currentUserId.value ?: return
        scope.launch { awardBadge(uid, "note-taker") }
    }

    // ---------------- Whiteboard ----------------
    fun saveWhiteboard(existingId: String?, title: String, strokes: List<WhiteboardStroke>): String? {
        val uid = _currentUserId.value ?: return null
        if (strokes.isEmpty()) {
            emitToast("Draw something first!", "red")
            return null
        }
        val id = existingId ?: uid("wb")
        scope.launch {
            val now = System.currentTimeMillis()
            val wb = Whiteboard(
                id = id,
                ownerId = uid,
                title = title.trim().ifBlank { "Untitled board" },
                strokes = strokes,
                updatedAt = now
            )
            writeDoc("whiteboards", id, wb, wbAdapter, if (existingId != null) "board-updated" else "board-created")
            awardBadge(uid, "whiteboard")
            emitToast("Board saved & queued for sync.", "green")
        }
        return id
    }

    fun deleteWhiteboard(wbId: String) {
        scope.launch {
            dao.deleteDocument("whiteboards", wbId)
            emitToast("Board deleted.", "red")
        }
    }

    // ---------------- Messages ----------------
    fun markConversationRead(convoId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val msgs = _snapshot.value.messages.values.filter {
                it.convoId == convoId && it.from != uid && !it.readBy.contains(uid)
            }
            if (msgs.isEmpty()) return@launch
            msgs.forEach { m ->
                val updated = m.copy(readBy = m.readBy + uid)
                dao.upsertDocument(AgniDocumentEntity("messages", m.id, msgAdapter.toJson(updated), m.createdAt))
            }
        }
    }

    fun logTypingEphemeral() {
        log("info", "Typing indicator sent (ephemeral — not persisted, not queued)")
    }

    fun sendMessage(convoId: String, text: String) {
        val uid = _currentUserId.value ?: return
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return
        scope.launch {
            val snap = _snapshot.value
            val cv = snap.conversations[convoId] ?: return@launch
            val now = System.currentTimeMillis()
            val msg = ChatMessage(
                id = uid("msg"),
                convoId = convoId,
                from = uid,
                text = trimmed,
                createdAt = now,
                status = "pending",
                readBy = listOf(uid),
                updatedAt = now
            )
            writeDoc("messages", msg.id, msg, msgAdapter, "message")
            writeDoc("conversations", cv.id, cv.copy(updatedAt = now), convoAdapter, "convo-activity")
            val sentCount = _snapshot.value.messages.values.count { it.from == uid } + 1
            if (sentCount >= 5) awardBadge(uid, "helper")

            if (cv.kind == "dm" && _isOnline.value) {
                val otherId = cv.participants.firstOrNull { it != uid }
                if (otherId != null) {
                    launch {
                        delay(1800)
                        _typingConvoIds.value = _typingConvoIds.value + convoId
                        delay(2200)
                        _typingConvoIds.value = _typingConvoIds.value - convoId
                        if (_isOnline.value) {
                            val replies = listOf(
                                "Good point — let me check the README for that 🤔",
                                "Yes! Exactly what I meant.",
                                "Can we go over it once more after class?",
                                "That makes sense now, thanks!",
                                "I will run the quick start and show you tomorrow."
                            )
                            val replyTime = System.currentTimeMillis()
                            val reply = ChatMessage(
                                id = uid("msg"),
                                convoId = convoId,
                                from = otherId,
                                text = replies.random(),
                                createdAt = replyTime,
                                status = "synced",
                                readBy = listOf(otherId),
                                updatedAt = replyTime
                            )
                            writeDoc("messages", reply.id, reply, msgAdapter, "message")
                            writeDoc("conversations", cv.id, cv.copy(updatedAt = replyTime), convoAdapter, "convo-activity")
                        }
                    }
                }
            }
        }
    }

    // ---------------- Collaborative Lesson Notes (Offline-First) ----------------
    fun createCollabNote(lessonId: String, title: String, content: String) {
        val uid = _currentUserId.value ?: return
        val cleanTitle = title.trim()
        val cleanContent = content.trim()
        if (cleanTitle.isBlank() || cleanContent.isBlank()) return
        scope.launch {
            val snap = _snapshot.value
            val lesson = snap.lessons[lessonId] ?: return@launch
            val user = snap.users[uid] ?: return@launch
            val now = System.currentTimeMillis()
            val note = CollaborativeNote(
                id = uid("cn"),
                lessonId = lessonId,
                courseId = lesson.courseId,
                authorId = uid,
                title = cleanTitle,
                content = cleanContent,
                upvotes = listOf(uid),
                highlighted = false,
                curatedBy = null,
                curatorNote = "",
                createdAt = now,
                updatedAt = now
            )
            writeDoc("collab_notes", note.id, note, collabNoteAdapter, "collab-note-created")
            addXP(uid, 10, "shared a lesson note")
            awardBadge(uid, "note-taker")
            if (!_isOnline.value) awardBadge(uid, "night-owl")
            addEvent("lesson", uid, "${user.name} shared a note on “${lesson.title}”")
            emitToast("Note saved & queued for sync (+10 XP)!", "green")
        }
    }

    fun editCollabNote(noteId: String, title: String, content: String) {
        val uid = _currentUserId.value ?: return
        val cleanTitle = title.trim()
        val cleanContent = content.trim()
        if (cleanTitle.isBlank() || cleanContent.isBlank()) return
        scope.launch {
            val snap = _snapshot.value
            val existing = snap.collabNotes[noteId] ?: return@launch
            val user = snap.users[uid] ?: return@launch
            if (existing.authorId != uid && user.role != "teacher") return@launch
            val updated = existing.copy(
                title = cleanTitle,
                content = cleanContent,
                updatedAt = System.currentTimeMillis()
            )
            writeDoc("collab_notes", noteId, updated, collabNoteAdapter, "collab-note-edited")
            emitToast("Collaborative note updated.", "green")
        }
    }

    fun toggleUpvoteCollabNote(noteId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val existing = _snapshot.value.collabNotes[noteId] ?: return@launch
            val upvoted = existing.upvotes.contains(uid)
            val next = if (upvoted) existing.upvotes - uid else existing.upvotes + uid
            val updated = existing.copy(upvotes = next, updatedAt = System.currentTimeMillis())
            writeDoc("collab_notes", noteId, updated, collabNoteAdapter, "collab-note-upvote")
        }
    }

    fun curateCollabNote(noteId: String, highlighted: Boolean, curatorNote: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val snap = _snapshot.value
            val teacher = snap.users[uid] ?: return@launch
            if (teacher.role != "teacher") return@launch
            val existing = snap.collabNotes[noteId] ?: return@launch
            val wasHighlighted = existing.highlighted
            val updated = existing.copy(
                highlighted = highlighted,
                curatedBy = if (highlighted) uid else null,
                curatorNote = if (highlighted) curatorNote.trim() else "",
                updatedAt = System.currentTimeMillis()
            )
            writeDoc("collab_notes", noteId, updated, collabNoteAdapter, "collab-note-curated")
            if (highlighted && !wasHighlighted && existing.authorId != uid) {
                addXP(existing.authorId, 15, "teacher highlighted your note")
                val authorName = snap.users[existing.authorId]?.name ?: "a student"
                val lessonTitle = snap.lessons[existing.lessonId]?.title ?: "a lesson"
                addEvent("badge", uid, "${teacher.name} highlighted $authorName's note in “$lessonTitle”")
            }
            emitToast(
                if (highlighted) "⭐ Note highlighted as Teacher Pick!" else "Highlight removed.",
                if (highlighted) "green" else "info"
            )
        }
    }

    fun deleteCollabNote(noteId: String) {
        val uid = _currentUserId.value ?: return
        scope.launch {
            val snap = _snapshot.value
            val existing = snap.collabNotes[noteId] ?: return@launch
            val user = snap.users[uid] ?: return@launch
            if (existing.authorId != uid && user.role != "teacher") return@launch
            dao.deleteDocument("collab_notes", noteId)
            emitToast("Collaborative note deleted.", "red")
        }
    }
}

