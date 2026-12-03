import Foundation
import Combine
import FoundationModels
import FirebaseCore
import FirebaseAILogic

enum AgniInferenceMode: String, CaseIterable, Identifiable {
    case onlyOnDevice = "Private (On-Device Only)"
    case preferOnDevice = "Hybrid (Prefer On-Device)"
    case onlyInCloud = "Cloud (Gemini 4 Hydrogen)"

    var id: String { rawValue }
}

enum AgniInferenceRoute: String {
    case onDeviceAppleFM = "on-device (Apple Foundation Models)"
    case cloudGemini = "cloud (Firebase AI Logic)"
}

struct AgniHybridResponse {
    let text: String
    let route: AgniInferenceRoute
}

@MainActor
final class HybridFoundationRouter: ObservableObject {
    @Published var lastRoute: AgniInferenceRoute?
    @Published var isStreaming = false
    @Published var streamedText = ""

    private let cloudModelName: String

    init(cloudModelName: String = "gemini-4-hydrogen") {
        self.cloudModelName = cloudModelName
    }

    func respondHybrid(prompt: String, mode: AgniInferenceMode = .preferOnDevice) async throws -> AgniHybridResponse {
        isStreaming = true
        streamedText = ""
        defer { isStreaming = false }

        if mode != .onlyInCloud && SystemLanguageModel.default.isAvailable {
            let session = LanguageModelSession()
            let stream = session.streamResponse(to: prompt)
            var latest = ""
            for try await snapshot in stream {
                latest = snapshot.content
                streamedText = latest
            }
            lastRoute = .onDeviceAppleFM
            return AgniHybridResponse(text: latest, route: .onDeviceAppleFM)
        }

        if mode == .onlyOnDevice {
            throw NSError(
                domain: "AgniHybrid",
                code: 503,
                userInfo: [NSLocalizedDescriptionKey: "On-device Apple Foundation Models unavailable and Private (On-Device Only) mode is active."]
            )
        }

        let ai = FirebaseAI.firebaseAI(backend: .googleAI(), useLimitedUseAppCheckTokens: true)
        let model = ai.geminiLanguageModel(name: cloudModelName)
        let session = LanguageModelSession(model: model)
        let stream = session.streamResponse(to: prompt)
        var latest = ""
        for try await snapshot in stream {
            latest = snapshot.content
            streamedText = latest
        }
        lastRoute = .cloudGemini
        return AgniHybridResponse(text: latest, route: .cloudGemini)
    }
}
