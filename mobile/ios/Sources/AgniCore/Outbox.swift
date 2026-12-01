import Foundation

/// Persistent write queue policy (docs/ALGORITHMS.md §A4).
public enum OutboxPolicy {
    public static let maxTries = 8
    public static let maxDelaySeconds = 600
    public static let baseDelaySeconds = 20

    public static func backoffSeconds(tries: Int) -> Int {
        guard tries > 0 else { return 0 }
        let raw = Double(baseDelaySeconds) * pow(2, Double(tries - 1))
        return min(Int(raw), maxDelaySeconds)
    }

    public static func nextAttemptAt(tries: Int, nowMs: Int64) -> Int64 {
        nowMs + Int64(backoffSeconds(tries: tries)) * 1000
    }

    public static func isDead(tries: Int) -> Bool { tries >= maxTries }
    public static func isReady(_ op: OutboxEntry, nowMs: Int64) -> Bool { !op.dead && op.nextAttemptAt <= nowMs }

    public static func onFailure(_ op: OutboxEntry, nowMs: Int64) -> OutboxEntry {
        var next = op
        next.tries += 1
        next.nextAttemptAt = nextAttemptAt(tries: next.tries, nowMs: nowMs)
        next.dead = isDead(tries: next.tries)
        return next
    }

    public static func manualRetry(_ op: OutboxEntry, nowMs: Int64) -> OutboxEntry {
        var next = op
        next.tries = 0
        next.dead = false
        next.nextAttemptAt = nowMs
        return next
    }

    public static func readyQueue(_ ops: [OutboxEntry], nowMs: Int64) -> [OutboxEntry] {
        ops.filter { isReady($0, nowMs: nowMs) }.sorted { $0.createdAt < $1.createdAt }
    }
}

/// One queued write. `payloadJSON` is opaque to the core.
public struct OutboxEntry: Codable, Equatable, Identifiable, Sendable {
    public var opId: String
    public var collection: SyncCollection
    public var docId: String
    public var kind: OpKind
    public var payloadJSON: String?
    public var baseUpdatedAt: String?
    public var createdAt: Int64
    public var deviceId: String
    public var tries: Int
    public var nextAttemptAt: Int64
    public var dead: Bool

    public var id: String { opId }

    public init(opId: String, collection: SyncCollection, docId: String, kind: OpKind,
                payloadJSON: String? = nil, baseUpdatedAt: String? = nil, createdAt: Int64,
                deviceId: String, tries: Int = 0, nextAttemptAt: Int64 = 0, dead: Bool = false) {
        self.opId = opId
        self.collection = collection
        self.docId = docId
        self.kind = kind
        self.payloadJSON = payloadJSON
        self.baseUpdatedAt = baseUpdatedAt
        self.createdAt = createdAt
        self.deviceId = deviceId
        self.tries = tries
        self.nextAttemptAt = nextAttemptAt
        self.dead = dead
    }
}
