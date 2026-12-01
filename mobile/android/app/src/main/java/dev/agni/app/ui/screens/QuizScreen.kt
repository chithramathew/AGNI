package dev.agni.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.agni.app.ui.AgniViewModel
import dev.agni.app.ui.components.AgniCard
import dev.agni.app.ui.components.EmptyState
import dev.agni.app.ui.components.RouteBadge
import dev.agni.app.ui.theme.Alert
import dev.agni.app.ui.theme.Ember
import dev.agni.app.ui.theme.Sage

/**
 * Quiz runner. Grading happens on the device through `dev.agni.core.Grading`,
 * so an exam can be written and marked in flight mode; the attempt is queued for
 * sync afterwards.
 */
@Composable
fun QuizScreen(vm: AgniViewModel, quizId: String, onBack: () -> Unit) {
    val state by vm.quiz.collectAsState()
    val quiz = state.quiz?.takeIf { it.id == quizId }
        ?: vm.courses.flatMap { it.chapters }.mapNotNull { it.quiz }.firstOrNull { it.id == quizId }

    LaunchedEffect(quizId) {
        if (state.quiz?.id != quizId && quiz != null) vm.startQuiz(quiz)
    }

    if (quiz == null) {
        EmptyState("Quiz not found", "This quiz is not in the offline bundle.")
        return
    }

    val result = state.result

    Column(Modifier.fillMaxSize()) {
        Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
            Column(Modifier.weight(1f)) {
                Text(quiz.title, style = MaterialTheme.typography.titleMedium)
                Text(
                    "${quiz.questions.size} questions · +3 correct / −1 wrong",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            itemsIndexed(quiz.questions) { index, question ->
                val chosen = state.selected[question.id]
                val answer = result?.answers?.firstOrNull { it.questionId == question.id }
                AgniCard {
                    Column {
                        Text("Q${index + 1}", style = MaterialTheme.typography.labelSmall, color = Ember)
                        Spacer(Modifier.height(4.dp))
                        Text(question.prompt, style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(10.dp))
                        question.options.forEachIndexed { optionIndex, option ->
                            val isChosen = chosen == optionIndex
                            val isCorrect = result != null && optionIndex == question.correctIndex
                            val isWrongPick = result != null && isChosen && !isCorrect
                            val border = when {
                                isCorrect -> Sage
                                isWrongPick -> Alert
                                isChosen -> Ember
                                else -> MaterialTheme.colorScheme.surfaceVariant
                            }
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 3.dp)
                                    .border(1.5.dp, border, RoundedCornerShape(12.dp))
                                    .background(
                                        if (isChosen || isCorrect) border.copy(alpha = 0.10f) else MaterialTheme.colorScheme.surface,
                                        RoundedCornerShape(12.dp),
                                    )
                                    .clickable(enabled = result == null) { vm.answer(question.id, optionIndex) }
                                    .padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(('A' + optionIndex).toString(), style = MaterialTheme.typography.labelLarge, color = border)
                                Spacer(Modifier.height(0.dp))
                                Text("  $option", style = MaterialTheme.typography.bodyLarge)
                            }
                        }
                        if (result != null && answer != null && !answer.correct) {
                            Spacer(Modifier.height(8.dp))
                            Text(question.explanation, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }

        Column(Modifier.padding(16.dp)) {
            if (result == null) {
                Button(
                    onClick = { vm.submitQuiz() },
                    enabled = state.selected.size == quiz.questions.size,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                ) {
                    Text(
                        if (state.selected.size == quiz.questions.size) "Submit — marked offline"
                        else "${state.selected.size}/${quiz.questions.size} answered",
                    )
                }
            } else {
                AgniCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                if (result.passed) "Passed" else "Not passed",
                                style = MaterialTheme.typography.titleLarge,
                                color = if (result.passed) Sage else Alert,
                            )
                            Text(
                                "${result.score}/${result.totalMarks} marks · ${result.correctCount} correct · " +
                                    "${result.wrongCount} wrong · ${result.skippedCount} skipped",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        RouteBadge("OFFLINE", verified = true)
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { vm.startQuiz(quiz) }, modifier = Modifier.weight(1f)) { Text("Retry") }
                    Button(onClick = onBack, modifier = Modifier.weight(1f)) { Text("Done") }
                }
            }
        }
    }
}
