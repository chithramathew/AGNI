import SwiftUI
import AgniCore
import AgniKit

public struct SettingsView: View {
    @EnvironmentObject private var model: AppModel
    @State private var confirmDelete = false

    public var body: some View {
        List {
            Section("Account") {
                if model.signedIn {
                    LabeledContent("Status", value: "Signed in")
                    Button("Sign out") { model.signOut() }
                } else {
                    LabeledContent("Status", value: "Working offline")
                    Button("Sync now") { Task { await model.flush() } }
                }
                Text(model.signedIn
                     ? "Your documents sync to your own Firestore area. Signing out keeps everything on this device."
                     : "No account is needed. Add one only for multi-device sync.")
                    .font(.caption).foregroundStyle(.secondary)
            }

            Section("Privacy") {
                NavigationLink("Privacy centre") { PrivacyCentreView() }
                NavigationLink("Sync console") { SyncConsoleView() }
            }

            Section("About") {
                LabeledContent("Version", value: model.appVersion)
                LabeledContent("Licence", value: "Apache-2.0")
                LabeledContent("Curriculum", value: "4 courses · 36 lessons · 60 questions")
                LabeledContent("AI", value: "Foundation Models + Gemini")
            }

            Section {
                Button("Delete account and all data", role: .destructive) { confirmDelete = true }
            }
        }
        .navigationTitle("Settings")
        .alert("Delete everything?", isPresented: $confirmDelete) {
            Button("Cancel", role: .cancel) {}
            Button("Delete", role: .destructive) { Task { await model.deleteEverything() } }
        } message: {
            Text("This erases your cloud documents, your account and the local database on this device. It cannot be undone.")
        }
    }
}

public struct PrivacyCentreView: View {
    @EnvironmentObject private var model: AppModel
    @State private var export: String?

    public var body: some View {
        List {
            Section {
                Text("Purpose-wise consent under India's DPDP Act 2023 and GDPR. Withdrawal is immediate and takes effect on the next request.")
                    .font(.caption).foregroundStyle(.secondary)
            }

            Section("Consent") {
                ForEach(ConsentPurpose.allCases, id: \.self) { purpose in
                    Toggle(isOn: Binding(
                        get: { model.consentState.isGranted(purpose) },
                        set: { model.setPurpose(purpose, granted: $0) }
                    )) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(title(purpose)).font(.subheadline)
                            Text(detail(purpose)).font(.caption2).foregroundStyle(.secondary)
                        }
                    }
                    .disabled(purpose == .coreLocal)
                }
            }

            Section("What is stored on this device") {
                LabeledContent("Notes", value: "\(model.notes.count) documents")
                LabeledContent("Flashcards", value: "\(model.cards.count) cards")
                LabeledContent("Progress", value: "\(model.progress.count) lessons")
                LabeledContent("Outbox", value: "\(model.pendingOps) queued writes")
                Text("No location, contacts, advertising identifier or device identifier is collected. The only identifier is a random per-install id used to order conflicting edits.")
                    .font(.caption2).foregroundStyle(.secondary)
            }

            Section("Your rights") {
                Button("Export my data (JSON)") {
                    Task { export = await model.exportData() }
                }
                if let export {
                    ShareLink(item: export) { Text("Share export (\(export.count) characters)") }
                }
                Text("Erasure is in Settings → Delete account and all data. It removes Firestore documents and the Auth record before wiping the local store.")
                    .font(.caption2).foregroundStyle(.secondary)
            }
        }
        .navigationTitle("Privacy centre")
    }

    private func title(_ purpose: ConsentPurpose) -> String {
        switch purpose {
        case .coreLocal: return "On-device learning (required)"
        case .cloudAI: return "Cloud AI"
        case .analytics: return "Usage analytics"
        case .crash: return "Crash reports"
        case .personalisation: return "Personalised practice"
        }
    }

    private func detail(_ purpose: ConsentPurpose) -> String {
        switch purpose {
        case .coreLocal: return "Stores lessons, notes and progress on this device."
        case .cloudAI: return "Sends your redacted question to Gemini through our Cloud Function."
        case .analytics: return "Anonymous feature counts. No content, no identifiers."
        case .crash: return "Stack traces when the app fails."
        case .personalisation: return "Uses progress + AI to choose what to practise next."
        }
    }
}

public struct SyncConsoleView: View {
    @EnvironmentObject private var model: AppModel

    public var body: some View {
        List {
            Section {
                LabeledContent("Queued", value: "\(model.pendingOps)")
                LabeledContent("Network", value: model.isOnline ? "online" : "offline")
                Button("Flush now") { Task { await model.flush() } }
            }
            Section("How sync behaves") {
                Text("Writes are queued locally with exponential backoff (20s × 2ⁿ, capped at 10 min) and dead-lettered after 8 attempts. Deletions leave a tombstone that survives pulls. Conflicts resolve last-write-wins on updatedAt, then by device id.")
                    .font(.caption)
            }
        }
        .navigationTitle("Sync console")
    }
}

#if DEBUG
#Preview("Settings") {
    NavigationStack { SettingsView() }.environmentObject(PreviewSupport.model())
}

#Preview("Privacy") {
    NavigationStack { PrivacyCentreView() }.environmentObject(PreviewSupport.model())
}
#endif
