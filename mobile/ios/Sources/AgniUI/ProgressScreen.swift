import SwiftUI
import AgniCore

public struct ProgressScreen: View {
    @EnvironmentObject private var model: AppModel

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Progress").font(.title2.weight(.bold))
                    Spacer()
                    Text("Level \(Xp.level(for: model.xp))").font(.caption).foregroundStyle(.secondary)
                }

                AgniCard {
                    HStack {
                        StatPill(label: "XP", value: "\(model.xp)")
                        StatPill(label: "Streak", value: "\(model.streak)")
                        StatPill(label: "Lessons", value: "\(completedLessons)")
                        StatPill(label: "Queued", value: "\(model.pendingOps)")
                    }
                }

                ProgressBar(value: Xp.progressToNextLevel(model.xp))

                Text("Last 28 days").font(.headline)
                AgniCard {
                    VStack(alignment: .leading, spacing: 6) {
                        ForEach(0..<4, id: \.self) { week in
                            HStack(spacing: 6) {
                                ForEach(0..<7, id: \.self) { day in
                                    let offset = week * 7 + day
                                    let date = Calendar.current.date(byAdding: .day, value: offset - 27, to: Date()) ?? Date()
                                    let active = activeDays.contains(dayKey(date))
                                    RoundedRectangle(cornerRadius: 8)
                                        .fill(active ? AgniTheme.ember.opacity(0.85) : Color(.tertiarySystemFill))
                                        .frame(height: 34)
                                }
                            }
                        }
                        Text("Each square is a day with study activity recorded on this device.")
                            .font(.caption2).foregroundStyle(.secondary)
                    }
                }

                Text("Badges").font(.headline)
                AgniCard {
                    VStack(alignment: .leading, spacing: 10) {
                        badge("First spark", "Complete a lesson", completedLessons > 0)
                        badge("Week one", "7-day streak", model.streak >= 7)
                        badge("Exam ready", "Complete 3 lessons", completedLessons >= 3)
                        badge("Level 3", "Reach 400 XP", model.xp >= Xp.xp(forLevel: 3))
                    }
                }

                Text("Data & privacy").font(.headline)
                AgniCard {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Your XP, streak and progress are computed on this device. Sync is optional and carries only documents you already own.")
                            .font(.subheadline).foregroundStyle(.secondary)
                        NavigationLink("Open settings & privacy centre") { SettingsView() }
                            .buttonStyle(.bordered)
                    }
                }
            }
            .padding(16)
        }
        .navigationTitle("Progress")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var completedLessons: Int { model.progress.values.filter(\.completed).count }

    private var activeDays: Set<String> {
        Set(model.progress.values.compactMap { $0.updatedAt.split(separator: "T").first.map(String.init) })
    }

    private func dayKey(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    private func badge(_ title: String, _ requirement: String, _ earned: Bool) -> some View {
        HStack(spacing: 10) {
            Circle().fill(earned ? AgniTheme.sage : Color(.tertiarySystemFill)).frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(.subheadline.weight(.semibold))
                Text(requirement).font(.caption2).foregroundStyle(.secondary)
            }
            Spacer()
            Text(earned ? "Earned" : "Locked")
                .font(.caption2)
                .foregroundStyle(earned ? AgniTheme.sage : .secondary)
        }
    }
}

#if DEBUG
#Preview("Progress") {
    NavigationStack { ProgressScreen() }.environmentObject(PreviewSupport.model())
}
#endif
