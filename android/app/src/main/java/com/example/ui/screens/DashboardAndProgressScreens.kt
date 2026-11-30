package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.Course
import com.example.data.model.Lesson
import com.example.data.model.UserProfile
import com.example.data.repository.AgniRepository
import com.example.data.repository.AgniSnapshot
import com.example.ui.AgniScreen
import com.example.ui.components.AgniCard
import com.example.ui.components.AgniPrimaryButton
import com.example.ui.components.AgniProgressBar
import com.example.ui.components.AgniSecondaryButton
import com.example.ui.components.AvatarCircle
import com.example.ui.components.CourseCardView
import com.example.ui.components.EmptyStateBox
import com.example.ui.components.PillTone
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatTile
import com.example.ui.components.StatusPill
import com.example.ui.components.fmtDate
import com.example.ui.theme.AgniBg2
import com.example.ui.theme.AgniBrand
import com.example.ui.theme.AgniBrand2
import com.example.ui.theme.AgniCard
import com.example.ui.theme.AgniFaint
import com.example.ui.theme.AgniGreen
import com.example.ui.theme.AgniLine
import com.example.ui.theme.AgniLine2
import com.example.ui.theme.AgniMuted
import com.example.ui.theme.AgniText
import java.util.Calendar
import kotlin.math.roundToInt

private fun findNextLesson(user: UserProfile, snapshot: AgniSnapshot): Pair<Course, Lesson>? {
    for (cid in user.curriculum) {
        val cs = snapshot.courses[cid] ?: continue
        val pr = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == cid }
        val done = pr?.completed ?: emptyList()
        val lessons = cs.lessons.mapNotNull { snapshot.lessons[it] }.sortedBy { it.order }
        val next = lessons.firstOrNull { !done.contains(it.id) }
        if (next != null) return cs to next
    }
    return null
}

@Composable
fun DashboardScreen(
    user: UserProfile,
    snapshot: AgniSnapshot,
    onNavigate: (AgniScreen) -> Unit
) {
    if (user.role == "teacher") {
        TeacherDashboardScreen(user, snapshot, onNavigate)
        return
    }
    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    val greet = when {
        hour < 12 -> "Good morning"
        hour < 18 -> "Good afternoon"
        else -> "Good evening"
    }
    val myCourses = remember(user.curriculum, snapshot.courses) {
        user.curriculum.mapNotNull { snapshot.courses[it] }
    }
    val nextPair = remember(user, snapshot) { findNextLesson(user, snapshot) }
    val pendingAssignments = remember(myCourses, snapshot.assignments, snapshot.submissions, user.id) {
        snapshot.assignments.values
            .filter { a -> a.published && myCourses.any { it.id == a.courseId } }
            .filter { a -> snapshot.submissions.values.none { s -> s.assignmentId == a.id && s.studentId == user.id } }
            .sortedBy { it.due }
    }
    val level = AgniRepository.level(user.xp)

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Welcome Hero
        AgniCard(
            borderColor = AgniLine2,
            containerColor = AgniCard
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("🔥", fontSize = 32.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "$greet, ${user.name.substringBefore(" ")}!",
                        style = MaterialTheme.typography.headlineSmall,
                        color = AgniText
                    )
                    Text(
                        text = if (user.streak > 0) "You're on a ${user.streak}-day streak — keep it alive today." else "Start learning today to begin a streak.",
                        style = MaterialTheme.typography.bodySmall,
                        color = AgniMuted
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                StatTile("${user.xp}", "Total XP", modifier = Modifier.weight(1f))
                StatTile("$level", "Level", modifier = Modifier.weight(1f))
                StatTile("${user.badges.size}", "Badges", modifier = Modifier.weight(1f))
            }
        }

        if (nextPair != null) {
            val (cs, lesson) = nextPair
            AgniCard(borderColor = AgniBrand.copy(alpha = 0.45f)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text("▶️", fontSize = 28.sp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Pick up where you left off", style = MaterialTheme.typography.titleMedium, color = AgniText)
                        Text(
                            text = "${cs.title} → ${lesson.title} · ~${lesson.durationMin} min",
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniMuted
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                AgniPrimaryButton(
                    text = "Continue lesson",
                    onClick = { onNavigate(AgniScreen.LessonPlayer(lesson.id)) },
                    modifier = Modifier.fillMaxWidth(),
                    testTag = "continue_lesson_button"
                )
            }
        }

        SectionHeader(
            title = "Your courses",
            trailing = {
                TextButton(onClick = { onNavigate(AgniScreen.Courses) }) {
                    Text("Browse all →", color = AgniBrand2)
                }
            }
        )
        if (myCourses.isEmpty()) {
            EmptyStateBox("📚", "No courses yet — browse the library!")
        } else {
            myCourses.forEach { cs ->
                val pr = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == cs.id }
                CourseCardView(
                    course = cs,
                    completedCount = pr?.completed?.size ?: 0,
                    isTeacher = false,
                    onClick = { onNavigate(AgniScreen.CourseDetail(cs.id)) }
                )
            }
        }

        SectionHeader("Upcoming assignments")
        if (pendingAssignments.isEmpty()) {
            EmptyStateBox("✅", "Nothing due — nice work!")
        } else {
            pendingAssignments.take(3).forEach { a ->
                val cs = snapshot.courses[a.courseId]
                val urgent = (a.due - System.currentTimeMillis()) < 86_400_000L
                AgniCard(onClick = { onNavigate(AgniScreen.AssignmentDetail(a.id)) }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(cs?.emoji ?: "📝", fontSize = 22.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(a.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text(cs?.title ?: "", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                        }
                        StatusPill("due ${fmtDate(a.due)}", if (urgent) PillTone.Red else PillTone.Blue)
                    }
                }
            }
        }

        SectionHeader("Quick links")
        val openDoubts = snapshot.doubts.values.count { it.status == "open" }
        val upcomingLive = snapshot.liveClasses.values.count { it.status == "scheduled" || it.status == "live" }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            QuickLinkTile("🔥", "Ecosystem Registry", "20 verified sources", Modifier.weight(1f)) {
                onNavigate(AgniScreen.Registry)
            }
            QuickLinkTile("📡", "Live Classes", "$upcomingLive upcoming", Modifier.weight(1f)) {
                onNavigate(AgniScreen.LiveClasses)
            }
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            QuickLinkTile("🙋", "Doubts Board", "$openDoubts open", Modifier.weight(1f)) {
                onNavigate(AgniScreen.Doubts())
            }
            QuickLinkTile("📑", "Notes Library", "${snapshot.notes.size} files", Modifier.weight(1f)) {
                onNavigate(AgniScreen.NotesLibrary())
            }
        }
        QuickLinkTile(
            emoji = "🤖",
            title = "AI Study Partner",
            sub = "Socratic hints & personalized tips from your quiz scores",
            modifier = Modifier.fillMaxWidth().testTag("dashboard_ai_partner_tile")
        ) {
            onNavigate(AgniScreen.StudyPartner(nextPair?.second?.id))
        }

        SectionHeader("Recent class activity")
        AgniCard {
            val events = snapshot.events.take(5)
            if (events.isEmpty()) {
                Text("No activity yet.", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
            } else {
                events.forEachIndexed { idx, ev ->
                    val icon = when (ev.type) {
                        "quiz" -> "🎯"
                        "lesson" -> "📖"
                        "join" -> "➕"
                        else -> "🏅"
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(icon)
                        Text(ev.text, style = MaterialTheme.typography.bodySmall, color = AgniText, modifier = Modifier.weight(1f))
                        Text(fmtDate(ev.ts), style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    }
                    if (idx < events.lastIndex) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(AgniLine))
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickLinkTile(
    emoji: String,
    title: String,
    sub: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    AgniCard(modifier = modifier, onClick = onClick, contentPadding = 14.dp) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(emoji, fontSize = 26.sp)
            Spacer(Modifier.height(4.dp))
            Text(title, style = MaterialTheme.typography.titleSmall, color = AgniText, textAlign = TextAlign.Center)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = AgniFaint, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun TeacherDashboardScreen(
    user: UserProfile,
    snapshot: AgniSnapshot,
    onNavigate: (AgniScreen) -> Unit
) {
    val mine = remember(snapshot.courses, user.id) {
        snapshot.courses.values.filter { it.teacherId == user.id }
    }
    val studentCount = remember(mine) {
        mine.flatMap { it.enrolled }.toSet().size
    }
    val toGrade = remember(snapshot.submissions, snapshot.assignments, user.id) {
        snapshot.submissions.values.filter { s ->
            val a = snapshot.assignments[s.assignmentId]
            a != null && a.teacherId == user.id && s.status == "submitted"
        }
    }
    val msgCount = remember(snapshot.messages, snapshot.conversations, user.id) {
        snapshot.messages.values.count { m ->
            snapshot.conversations[m.convoId]?.participants?.contains(user.id) == true
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(borderColor = AgniLine2) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("🧑🏫", fontSize = 32.sp)
                Column(modifier = Modifier.weight(1f)) {
                    Text("Welcome back, ${user.name.substringBefore(" ")}!", style = MaterialTheme.typography.headlineSmall, color = AgniText)
                    Text("${mine.size} courses · $studentCount students enrolled", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                }
            }
            Spacer(Modifier.height(12.dp))
            AgniPrimaryButton(
                text = "Open Course Studio",
                onClick = { onNavigate(AgniScreen.Studio) },
                modifier = Modifier.fillMaxWidth(),
                testTag = "open_studio_button"
            )
            Spacer(Modifier.height(8.dp))
            val collabCount = snapshot.collabNotes.size
            val highlightedCount = snapshot.collabNotes.values.count { it.highlighted }
            AgniSecondaryButton(
                text = "⭐ Curate Student Notes ($highlightedCount/$collabCount picks)",
                onClick = { onNavigate(AgniScreen.NoteCuration()) },
                modifier = Modifier.fillMaxWidth(),
                testTag = "open_note_curation_button"
            )
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${mine.size}", "My courses", modifier = Modifier.weight(1f))
            StatTile("$studentCount", "Students", modifier = Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${toGrade.size}", "To grade", modifier = Modifier.weight(1f))
            StatTile("$msgCount", "Messages", modifier = Modifier.weight(1f))
        }

        SectionHeader("Needs your attention")
        if (toGrade.isEmpty()) {
            EmptyStateBox("🎉", "All caught up — no submissions waiting.")
        } else {
            toGrade.forEach { s ->
                val a = snapshot.assignments[s.assignmentId]
                val st = snapshot.users[s.studentId]
                AgniCard(onClick = { onNavigate(AgniScreen.AssignmentDetail(s.assignmentId)) }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        AvatarCircle(st?.name ?: "?", size = 32.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${st?.name ?: "Student"} — ${a?.title ?: ""}", style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text("submitted ${fmtDate(s.submittedAt)}", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                        AgniPrimaryButton("Grade", onClick = { onNavigate(AgniScreen.AssignmentDetail(s.assignmentId)) })
                    }
                }
            }
        }

        SectionHeader("My courses")
        mine.forEach { cs ->
            CourseCardView(
                course = cs,
                completedCount = null,
                isTeacher = true,
                onClick = { onNavigate(AgniScreen.CourseDetail(cs.id)) }
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProgressScreen(
    user: UserProfile,
    snapshot: AgniSnapshot,
    onOpenQuiz: (String) -> Unit
) {
    if (user.role == "teacher") {
        TeacherProgressScreen(user, snapshot)
        return
    }
    val courses = user.curriculum.mapNotNull { snapshot.courses[it] }
    val rows = courses.map { cs ->
        val pr = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == cs.id }
        val scores = pr?.quizScores?.values?.toList() ?: emptyList()
        Triple(cs, pr?.completed?.size ?: 0, scores)
    }
    val allScores = rows.flatMap { it.third }
    val avg = if (allScores.isNotEmpty()) allScores.average().roundToInt() else null

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${user.xp}", "Total XP", modifier = Modifier.weight(1f))
            StatTile("${AgniRepository.level(user.xp)}", "Level", modifier = Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${user.streak}🔥", "Day streak", modifier = Modifier.weight(1f))
            StatTile(if (avg != null) "$avg%" else "—", "Avg quiz score", modifier = Modifier.weight(1f))
        }

        SectionHeader("Course progress")
        if (rows.isEmpty()) {
            EmptyStateBox("📈", "Enroll in a course to see progress.")
        } else {
            rows.forEach { (cs, done, scores) ->
                val total = cs.lessons.size
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(cs.emoji, fontSize = 22.sp)
                        Text(cs.title, style = MaterialTheme.typography.titleSmall, color = AgniText, modifier = Modifier.weight(1f))
                        StatusPill("$done/$total", if (done >= total && total > 0) PillTone.Green else PillTone.Amber)
                    }
                    Spacer(Modifier.height(10.dp))
                    AgniProgressBar(
                        progress = if (total > 0) done.toFloat() / total else 0f,
                        tone = if (done >= total && total > 0) PillTone.Green else PillTone.Amber
                    )
                    Spacer(Modifier.height(8.dp))
                    if (scores.isEmpty()) {
                        Text("No quiz attempts yet", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                    } else {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            scores.forEachIndexed { i, sc ->
                                StatusPill("quiz ${i + 1}: $sc%", if (sc >= 70) PillTone.Green else PillTone.Red)
                            }
                        }
                    }
                }
            }
        }

        SectionHeader("Weak spots to practise")
        val weak = mutableListOf<Triple<Course, com.example.data.model.Quiz, Int>>()
        courses.forEach { cs ->
            val pr = snapshot.progress.values.firstOrNull { it.userId == user.id && it.courseId == cs.id } ?: return@forEach
            cs.quizIds.forEach { qid ->
                val sc = pr.quizScores[qid]
                val q = snapshot.quizzes[qid]
                if (sc != null && sc < 70 && q != null) {
                    weak += Triple(cs, q, sc)
                }
            }
        }
        if (weak.isEmpty()) {
            EmptyStateBox("💪", "No weak spots — keep it up!")
        } else {
            weak.forEach { (cs, q, sc) ->
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("🎯", fontSize = 20.sp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(q.title, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text(cs.title, style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                        }
                        StatusPill("$sc%", PillTone.Red)
                        AgniSecondaryButton("Retake", onClick = { onOpenQuiz(q.id) })
                    }
                }
            }
        }
    }
}

@Composable
private fun TeacherProgressScreen(user: UserProfile, snapshot: AgniSnapshot) {
    val mine = snapshot.courses.values.filter { it.teacherId == user.id }
    val students = mine.flatMap { it.enrolled }.distinct().mapNotNull { snapshot.users[it] }
    val totalSubs = snapshot.submissions.values.count { s ->
        snapshot.assignments[s.assignmentId]?.teacherId == user.id
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${students.size}", "Students", modifier = Modifier.weight(1f))
            StatTile("${mine.size}", "Courses", modifier = Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${mine.sumOf { it.lessons.size }}", "Lessons", modifier = Modifier.weight(1f))
            StatTile("$totalSubs", "Submissions", modifier = Modifier.weight(1f))
        }

        SectionHeader("Student progress")
        if (students.isEmpty()) {
            EmptyStateBox("👥", "No students enrolled yet.")
        } else {
            students.forEach { st ->
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        AvatarCircle(st.name, size = 34.dp)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(st.name, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            Text("${st.xp} XP · ${st.streak}🔥 streak", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    mine.forEach { cs ->
                        val pr = snapshot.progress.values.firstOrNull { it.userId == st.id && it.courseId == cs.id }
                        val total = cs.lessons.size
                        val done = pr?.completed?.size ?: 0
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(vertical = 3.dp)
                        ) {
                            Text("${cs.emoji} ${cs.subject}", style = MaterialTheme.typography.bodySmall, color = AgniMuted, modifier = Modifier.width(120.dp))
                            AgniProgressBar(progress = if (total > 0) done.toFloat() / total else 0f, modifier = Modifier.weight(1f))
                            Text("$done/$total", style = MaterialTheme.typography.bodySmall, color = AgniFaint)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun LeaderboardScreen(
    currentUserId: String,
    snapshot: AgniSnapshot
) {
    val users = remember(snapshot.users) {
        snapshot.users.values.sortedByDescending { it.xp }
    }
    val myRank = users.indexOfFirst { it.id == currentUserId } + 1

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(borderColor = AgniLine2) {
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("🏅", fontSize = 36.sp)
                Spacer(Modifier.height(6.dp))
                Text("School leaderboard", style = MaterialTheme.typography.titleLarge, color = AgniText)
                Text(
                    text = "You are ranked #$myRank of ${users.size} learners",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted
                )
            }
        }

        users.forEachIndexed { idx, u ->
            val isMe = u.id == currentUserId
            val rankLabel = when (idx) {
                0 -> "🥇"
                1 -> "🥈"
                2 -> "🥉"
                else -> "#${idx + 1}"
            }
            AgniCard(
                borderColor = if (isMe) AgniBrand else AgniLine,
                containerColor = if (isMe) AgniBrand.copy(alpha = 0.08f) else AgniCard
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(rankLabel, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.width(30.dp))
                    AvatarCircle(u.name, isMe = isMe, size = 34.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(u.name, style = MaterialTheme.typography.titleSmall, color = AgniText)
                            if (isMe) StatusPill("you", PillTone.Amber)
                        }
                        Text(
                            text = "${u.role.replaceFirstChar { it.uppercase() }} · L${AgniRepository.level(u.xp)} · ${u.badges.size} badges",
                            style = MaterialTheme.typography.bodySmall,
                            color = AgniFaint
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("${u.xp} XP", style = MaterialTheme.typography.titleSmall, color = AgniBrand2)
                        Text("${u.streak}🔥", style = MaterialTheme.typography.bodySmall, color = AgniMuted)
                    }
                }
            }
        }
    }
}

@Composable
fun ProfileScreen(
    user: UserProfile,
    snapshot: AgniSnapshot,
    onSignOut: () -> Unit
) {
    val level = AgniRepository.level(user.xp)
    val floor = AgniRepository.levelFloor(user.xp)
    val ceil = AgniRepository.levelCeil(user.xp)
    val pct = if (ceil > floor) ((user.xp - floor).toFloat() / (ceil - floor)).coerceIn(0f, 1f) else 0f
    val coursesCount = if (user.role == "student") user.curriculum.size else snapshot.courses.values.count { it.teacherId == user.id }
    val msgCount = snapshot.messages.values.count { it.from == user.id }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AgniCard(borderColor = AgniLine2) {
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                AvatarCircle(user.name, isMe = true, size = 68.dp)
                Spacer(Modifier.height(10.dp))
                Text(user.name, style = MaterialTheme.typography.headlineSmall, color = AgniText)
                Text(
                    text = "${user.email} · ${user.role} · member since ${fmtDate(user.createdAt)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniMuted,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(14.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    AgniProgressBar(progress = pct, modifier = Modifier.weight(1f))
                    Text("L$level", style = MaterialTheme.typography.titleSmall, color = AgniBrand2)
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "${user.xp} XP · ${(ceil - user.xp).coerceAtLeast(0)} XP to level ${level + 1}",
                    style = MaterialTheme.typography.bodySmall,
                    color = AgniFaint
                )
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("${user.streak}🔥", "Current streak", modifier = Modifier.weight(1f))
            StatTile("${user.badges.size}", "Badges earned", modifier = Modifier.weight(1f))
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatTile("$coursesCount", if (user.role == "student") "Courses enrolled" else "Courses taught", modifier = Modifier.weight(1f))
            StatTile("$msgCount", "Messages sent", modifier = Modifier.weight(1f))
        }

        SectionHeader("Badges")
        AgniRepository.BADGES.chunked(2).forEach { pair ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEach { badge ->
                    val unlocked = user.badges.contains(badge.id)
                    AgniCard(
                        modifier = Modifier.weight(1f).alpha(if (unlocked) 1f else 0.45f),
                        borderColor = if (unlocked) AgniBrand.copy(alpha = 0.45f) else AgniLine,
                        contentPadding = 14.dp
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(badge.emoji, fontSize = 32.sp)
                            Spacer(Modifier.height(6.dp))
                            Text(badge.name, style = MaterialTheme.typography.titleSmall, color = AgniText, textAlign = TextAlign.Center)
                            Spacer(Modifier.height(4.dp))
                            Text(badge.desc, style = MaterialTheme.typography.bodySmall, color = AgniFaint, textAlign = TextAlign.Center)
                            if (!unlocked) {
                                Spacer(Modifier.height(8.dp))
                                StatusPill("locked", PillTone.Gray)
                            }
                        }
                    }
                }
                if (pair.size == 1) Spacer(Modifier.weight(1f))
            }
        }

        SectionHeader("Account")
        AgniSecondaryButton(
            text = "Sign out",
            onClick = onSignOut,
            danger = true,
            modifier = Modifier.fillMaxWidth(),
            testTag = "sign_out_button"
        )
    }
}
