import Foundation
import FirebaseAuth
import FirebaseFunctions
import AgniCore

public struct SyncResult: Codable, Sendable {
    public let opId: String
    public let status: String
    public let serverUpdatedAt: String?
    public let detail: String?
}

public struct TutorResponse: Codable, Sendable {
    public let text: String
    public let model: String
    public let verified: Bool
    public let reason: String
    public let budgetRemaining: Int

    enum CodingKeys: String, CodingKey {
        case text, model, verified, reason, budgetRemaining
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        text = try c.decode(String.self, forKey: .text)
        model = try c.decodeIfPresent(String.self, forKey: .model) ?? "gemini-cloud"
        verified = try c.decodeIfPresent(Bool.self, forKey: .verified) ?? true
        reason = try c.decodeIfPresent(String.self, forKey: .reason) ?? "cloud_consent_granted"
        budgetRemaining = try c.decodeIfPresent(Int.self, forKey: .budgetRemaining) ?? 0
    }
}

/// Server communication. Writes go through callables (the server owns XP,
/// ownership checks and rate limits); reads of the learner's own documents also
/// come through a callable so the client never needs broad Firestore access.
public actor SyncService {
    private let functions: Functions
    private var budget: Int = Int.max

    public init() {
        self.functions = Functions.functions(region: "asia-south1")
    }

    public func budgetRemaining() -> Int { budget }

    public func syncPush(_ ops: [OutboxEntry]) async throws -> [SyncResult] {
        let payload = ops.map { op in
            var dict: [String: Any] = [
                "opId": op.opId,
                "collection": op.collection.rawValue,
                "docId": op.docId,
                "kind": op.kind.rawValue,
                "deviceId": op.deviceId,
                "createdAt": AgniTime.iso(ms: op.createdAt),
            ]
            if let json = op.payloadJSON, let data = json.data(using: .utf8),
               let object = try? JSONSerialization.jsonObject(with: data) {
                dict["payload"] = object
            }
            if let base = op.baseUpdatedAt { dict["baseUpdatedAt"] = base }
            return dict
        }

        let result = try await functions.httpsCallable("syncPush").call(["ops": payload])
        guard let data = result.data as? [String: Any],
              let raw = data["results"] as? [[String: Any]] else { return [] }
        return raw.compactMap { item in
            guard let opId = item["opId"] as? String, let status = item["status"] as? String else { return nil }
            return SyncResult(opId: opId, status: status,
                              serverUpdatedAt: item["serverUpdatedAt"] as? String,
                              detail: item["detail"] as? String)
        }
    }

    public struct PullPage: Sendable {
        public let documents: [String: [String: String]]
        public let tombstones: [String: [String: String]]
        public let cursor: String?
    }

    public func syncPull(cursor: String? = nil) async throws -> PullPage {
        let result = try await functions.httpsCallable("syncPull").call(["cursor": cursor ?? ""])
        let data = result.data as? [String: Any] ?? [:]
        return PullPage(
            documents: data["documents"] as? [String: [String: String]] ?? [:],
            tombstones: data["tombstones"] as? [String: [String: String]] ?? [:],
            cursor: data["cursor"] as? String
        )
    }

    public func askTutor(prompt: String, mode: AiMode) async throws -> TutorResponse {
        let result = try await functions.httpsCallable("aiTutor").call([
            "feature": "tutor",
            "prompt": prompt,
            "mode": mode.rawValue,
        ])
        guard let data = result.data else { throw AgniSyncError.emptyResponse }
        let json = try JSONSerialization.data(withJSONObject: data)
        let response = try JSONDecoder().decode(TutorResponse.self, from: json)
        budget = response.budgetRemaining
        return response
    }

    public func exportData() async throws -> String {
        let result = try await functions.httpsCallable("exportData").call()
        let json = try JSONSerialization.data(withJSONObject: result.data ?? [:], options: [.prettyPrinted])
        return String(decoding: json, as: UTF8.self)
    }

    /// Server-side erasure: Firestore documents, Storage objects, then the Auth record.
    public func deleteAccount() async throws {
        _ = try await functions.httpsCallable("deleteAccount").call()
        if let user = Auth.auth().currentUser { try await user.delete() }
    }
}

public enum AgniSyncError: LocalizedError {
    case emptyResponse

    public var errorDescription: String? {
        switch self {
        case .emptyResponse: return "The server returned an empty response."
        }
    }
}
