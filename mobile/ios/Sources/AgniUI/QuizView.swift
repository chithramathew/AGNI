import SwiftUI
import AgniCore

public struct QuizView: View {
    @EnvironmentObject private var model: AppModel
    let quiz: Quiz

    @State private var selected: [String: Int] = [:]
    @State private var result: QuizResult?
    @State private var startedAt = Date()

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("\(quiz.questions.count) questions · +3 correct / −1 wrong")
                    .font(.caption).foregroundStyle(.secondary)

                ForEach(Array(quiz.questions.enumerated()), id: \.element.id) { index, question in
                    AgniCard {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Q\(index + 1)").font(.caption2).foregroundStyle(AgniTheme.ember)
                            Text(question.prompt).font(.headline)

                            ForEach(Array(question.options.enumerated()), id: \.offset) { optionIndex, option in
                                OptionRow(
                                    letter: String(UnicodeScalar(65 + optionIndex)!),
                                    text: option,
                                    state: state(for: question, option: optionIndex),
                                    onTap: { if result == nil { selected[question.id] = optionIndex } }
                                )
                            }

                            if let result,
                               let answer = result.answers.first(where: { $0.questionId == question.id }),
                               !answer.correct {
                                Text(question.explanation).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
            .padding(16)
        }
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: 8) {
                if let result {
                    AgniCard {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(result.passed ? "Passed" : "Not passed")
                                    .font(.headline)
                                    .foregroundStyle(result.passed ? AgniTheme.sage : AgniTheme.alert)
                                Text("\(result.score)/\(result.totalMarks) marks · \(result.correctCount) correct · \(result.wrongCount) wrong")
                                    .font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            RouteBadge(label: "OFFLINE", verified: true)
                        }
                    }
                } else {
                    Button {
                        let choices: [Int?] = quiz.questions.map { selected[$0.id] }
                        result = Grading.grade(questions: quiz.questions, selected: choices)
                        model.submitQuiz(quiz, selected: selected)
                    } label: {
                        Text(selected.count == quiz.questions.count
                             ? "Submit — marked offline"
                             : "\(selected.count)/\(quiz.questions.count) answered")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .disabled(selected.count != quiz.questions.count)
                }
            }
            .padding(16)
            .background(.thinMaterial)
        }
        .navigationTitle(quiz.title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private enum OptionState { case idle, chosen, correct, wrong }

    private func state(for question: QuizQuestion, option: Int) -> OptionState {
        if result != nil {
            if option == question.correctIndex { return .correct }
            if selected[question.id] == option { return .wrong }
            return .idle
        }
        return selected[question.id] == option ? .chosen : .idle
    }

    private struct OptionRow: View {
        let letter: String
        let text: String
        let state: OptionState
        let onTap: () -> Void

        private var tint: Color {
            switch state {
            case .correct: return AgniTheme.sage
            case .wrong: return AgniTheme.alert
            case .chosen: return AgniTheme.ember
            case .idle: return Color(.separator)
            }
        }

        var body: some View {
            Button(action: onTap) {
                HStack(alignment: .top, spacing: 10) {
                    Text(letter).font(.caption.weight(.bold)).foregroundStyle(tint).frame(width: 16)
                    Text(text).font(.subheadline).multilineTextAlignment(.leading)
                    Spacer()
                }
                .padding(10)
                .background(tint.opacity(state == .idle ? 0 : 0.10), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(tint, lineWidth: 1.2))
            }
            .buttonStyle(.plain)
        }
    }
}

#if DEBUG
#Preview("Quiz") {
    NavigationStack {
        QuizView(quiz: Quiz(id: "preview", title: "Preview quiz", description: "", durationMin: 10, questions: [
            QuizQuestion(id: "q1", prompt: "Which option is correct?", options: ["A", "B", "C", "D"],
                         correctIndex: 1, explanation: "Because B is right.")
        ]))
    }
    .environmentObject(PreviewSupport.model())
}
#endif
