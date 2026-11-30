import SwiftUI

struct AgniHomeView: View {
    @StateObject private var router = HybridFoundationRouter()
    @StateObject private var store = AgniOfflineStore()
    @State private var prompt = "Summarize offline-first hybrid AI in 3 bullets."
    @State private var inferenceMode: AgniInferenceMode = .preferOnDevice
    @State private var errorMessage: String?

    var body: some View {
        List {
            Section("AGNI Hybrid AI (iOS / macOS)") {
                Picker("Inference Mode", selection: $inferenceMode) {
                    ForEach(AgniInferenceMode.allCases) { mode in
                        Text(mode.rawValue).tag(mode)
                    }
                }
                TextField("Ask AGNI Tutor...", text: $prompt, axis: .vertical)
                    .lineLimit(2...5)
                Button(router.isStreaming ? "Generating..." : "Ask Hybrid Tutor") {
                    Task {
                        errorMessage = nil
                        do {
                            _ = try await router.respondHybrid(prompt: prompt, mode: inferenceMode)
                        } catch {
                            errorMessage = error.localizedDescription
                        }
                    }
                }
                .disabled(router.isStreaming || prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)

                if let route = router.lastRoute {
                    Text("Route: \(route.rawValue)")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                if !router.streamedText.isEmpty {
                    Text(router.streamedText)
                        .font(.body)
                }
                if let errorMessage {
                    Text(errorMessage)
                        .font(.caption)
                        .foregroundStyle(.red)
                }
            }

            Section("Offline Notes (\(store.notes.count))") {
                Button("Save Last AI Note Offline") {
                    guard !router.streamedText.isEmpty else { return }
                    store.addNote(title: prompt, body: router.streamedText)
                }
                .disabled(router.streamedText.isEmpty)

                ForEach(store.notes) { note in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(note.title).font(.headline)
                        Text(note.body).font(.subheadline).lineLimit(3)
                    }
                }
            }
        }
        .navigationTitle("AGNI EDU")
    }
}
