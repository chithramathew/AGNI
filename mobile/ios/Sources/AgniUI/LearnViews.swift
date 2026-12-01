import SwiftUI
import AgniCore

public struct DashboardView: View {
    @EnvironmentObject private var model: AppModel

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Namaste 👋").font(.caption).foregroundStyle(.secondary)
                        Text("Your learning today").font(.largeTitle.weight(.bold))
                    }
                    Spacer()
                    NavigationLink { SettingsView() } label: {
                        Image(systemName: "gearshape")
                    }
                }

                AgniCard {
                    HStack {
                        StatPill(label: "Level \(Xp.level(for: model.xp))", value: "\(model.xp)")
                        StatPill(label: "Streak", value: "\(model.streak) d")
                        StatPill(label: "Due", value: "\(model.dueCards.count)")
                        StatPill(label: "Cards", value: "\(model.cards.count)")
                    }
                }

                VStack(alignment: .leading, spacing: 6) {
                    ProgressBar(value: Xp.progressToNextLevel(model.xp))
                    Text("\(max(0, Xp.xp(forLevel: Xp.level(for: model.xp) + 1) - model.xp)) XP to level \(Xp.level(for: model.xp) + 1)")
                        .font(.caption2).foregroundStyle(.secondary)
                }

                NavigationLink { TutorView() } label: {
                    AgniCard {
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Ask the tutor").font(.headline)
                                Text("On-device first, then cloud if you allow it — every answer says which.")
                                    .font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "play.circle.fill").font(.title2).foregroundStyle(AgniTheme.ember)
                        }
                    }
                }
                .buttonStyle(.plain)

                Text("Courses").font(.headline)

                ForEach(model.courses) { course in
                    NavigationLink { CourseView(course: course) } label: {
                        AgniCard {
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    Text(course.title).font(.headline)
                                    Spacer()
                                    Text("\(completedCount(course))/\(course.lessonCount)")
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                                Text(course.description).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                                ProgressBar(value: course.lessonCount == 0 ? 0 :
                                    Double(completedCount(course)) / Double(course.lessonCount))
                            }
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(16)
        }
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func completedCount(_ course: Course) -> Int {
        course.chapters.flatMap { $0.lessons }.filter { model.progress[$0.id]?.completed == true }.count
    }
}

struct CourseView: View {
    @EnvironmentObject private var model: AppModel
    let course: Course

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ForEach(course.chapters.sorted { $0.order < $1.order }) { chapter in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(chapter.title).font(.headline)
                        Text(chapter.description).font(.subheadline).foregroundStyle(.secondary)

                        ForEach(chapter.lessons.sorted { $0.order < $1.order }) { lesson in
                            NavigationLink { LessonView(course: course, lesson: lesson) } label: {
                                AgniCard {
                                    HStack(spacing: 12) {
                                        Image(systemName: model.progress[lesson.id]?.completed == true
                                              ? "checkmark.circle.fill" : "circle")
                                            .foregroundStyle(model.progress[lesson.id]?.completed == true
                                                             ? AgniTheme.sage : Color.secondary)
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(lesson.title).font(.subheadline.weight(.semibold))
                                            Text(lesson.summary).font(.caption).foregroundStyle(.secondary).lineLimit(2)
                                        }
                                        Spacer()
                                    }
                                }
                            }
                            .buttonStyle(.plain)
                        }

                        if let quiz = chapter.quiz {
                            NavigationLink { QuizView(quiz: quiz) } label: {
                                Text("Quiz · \(quiz.questions.count) questions · \(quiz.durationMin) min")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                }
            }
            .padding(16)
        }
        .navigationTitle(course.title)
    }
}

struct LessonView: View {
    @EnvironmentObject private var model: AppModel
    let course: Course
    let lesson: Lesson

    private var done: Bool { model.progress[lesson.id]?.completed == true }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(lesson.title).font(.title2.weight(.bold))
                Text(lesson.summary).foregroundStyle(.secondary)
                Divider()
                MarkdownText(markdown: lesson.content)
            }
            .padding(20)
        }
        .safeAreaInset(edge: .bottom) {
            Button {
                model.completeLesson(courseId: course.id, lesson: lesson)
            } label: {
                Text(done ? "Completed ✓" : "Mark complete · +10 XP").frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(done)
            .padding(16)
            .background(.thinMaterial)
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Minimal markdown: headings, bullets and paragraphs — the subset the bundle uses.
public struct MarkdownText: View {
    let markdown: String

    public init(markdown: String) { self.markdown = markdown }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(markdown.split(separator: "\n", omittingEmptySubsequences: false).enumerated()), id: \.offset) { entry in
                markdownLine(String(entry.element).trimmingCharacters(in: .whitespaces))
            }
        }
    }

    @ViewBuilder
    private func markdownLine(_ line: String) -> some View {
        if line.hasPrefix("### ") {
            Text(String(line.dropFirst(4))).font(.headline)
        } else if line.hasPrefix("## ") {
            Text(String(line.dropFirst(3))).font(.title3.weight(.semibold))
        } else if line.hasPrefix("# ") {
            Text(String(line.dropFirst(2))).font(.title2.weight(.bold))
        } else if line.hasPrefix("- ") || line.hasPrefix("* ") {
            HStack(alignment: .top, spacing: 8) {
                Text("•").foregroundStyle(AgniTheme.ember)
                Text(clean(String(line.dropFirst(2))))
            }
        } else if line.isEmpty {
            EmptyView()
        } else {
            Text(clean(line)).font(.body)
        }
    }

    private func clean(_ text: String) -> String {
        text.replacingOccurrences(of: "**", with: "")
            .replacingOccurrences(of: "`", with: "")
            .replacingOccurrences(of: "__", with: "")
    }
}

#if DEBUG
#Preview("Dashboard") {
    NavigationStack { DashboardView() }.environmentObject(PreviewSupport.model())
}
#endif
