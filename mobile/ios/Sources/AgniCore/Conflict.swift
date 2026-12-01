import Foundation

public enum ConflictDecision: String, Sendable { case localWins = "local_wins", remoteWins = "remote_wins", tombstoned }

public struct DocEnvelope: Equatable, Sendable {
    public let updatedAt: String
    public let deviceId: String
    public let opId: String

    public init(updatedAt: String, deviceId: String = "", opId: String = "") {
        self.updatedAt = updatedAt
        self.deviceId = deviceId
        self.opId = opId
    }
}

public struct Tombstone: Equatable, Sendable {
    public let deletedAt: String
    public init(deletedAt: String) { self.deletedAt = deletedAt }
}

/// Deterministic last-write-wins with tombstones (docs/ALGORITHMS.md §A5).
/// The client applies exactly what `syncPush` applies, so the UI can predict the
/// outcome offline instead of finding out after the fact.
public enum Conflict {
    public static func resolve(local: DocEnvelope, remote: DocEnvelope, tombstone: Tombstone? = nil) -> ConflictDecision {
        if let tombstone, tombstone.deletedAt >= remote.updatedAt { return .tombstoned }
        if local.updatedAt > remote.updatedAt { return .localWins }
        if local.updatedAt == remote.updatedAt {
            if local.deviceId != remote.deviceId {
                return local.deviceId > remote.deviceId ? .localWins : .remoteWins
            }
            return local.opId >= remote.opId ? .localWins : .remoteWins
        }
        return .remoteWins
    }
}
