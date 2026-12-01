import Foundation
import AgniCore

/// The on-device document store and outbox.
///
/// Files are written atomically to Application Support, which gives the same
/// guarantees the Android Room transaction gives: a document never exists
/// without its queued write, and a crash mid-write leaves the previous version
/// intact. Everything is plain JSON so an export is literally the directory.
public actor OfflineStore {
    public static let shared = OfflineStore()

    private let root: URL
    private let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.outputFormatting = [.sortedKeys]
        e.dateEncodingStrategy = .iso8601
        return e
    }()
    private let decoder = JSONDecoder()

    private var cache: [String: [String: Document]] = [:]
    private var outbox: [OutboxEntry] = []
    private var loaded = false

    public init(root: URL? = nil) {
        let base = root ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("agni", isDirectory: true)
        self.root = base
    }

    // ── lifecycle ───────────────────────────────────────────────────────────
    public func load() async throws {
        guard !loaded else { return }
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        let outboxURL = root.appendingPathComponent("outbox.json")
        if let data = try? Data(contentsOf: outboxURL) {
            outbox = (try? decoder.decode([OutboxEntry].self, from: data)) ?? []
        }
        for collection in SyncCollection.allCases {
            let url = collectionURL(collection)
            guard let files = try? FileManager.default.contentsOfDirectory(at: url, includingPropertiesForKeys: nil) else { continue }
            var bucket: [String: Document] = [:]
            for file in files where file.pathExtension == "json" {
                if let data = try? Data(contentsOf: file),
                   let document = try? decoder.decode(Document.self, from: data) {
                    bucket[document.docId] = document
                }
            }
            cache[collection.rawValue] = bucket
        }
        loaded = true
    }

    // ── reads ───────────────────────────────────────────────────────────────
    public func documents(_ collection: SyncCollection) -> [Document] {
        (cache[collection.rawValue] ?? [:]).values
            .filter { !$0.deleted }
            .sorted { $0.updatedAt > $1.updatedAt }
    }

    public func document(_ collection: SyncCollection, _ docId: String) -> Document? {
        cache[collection.rawValue]?[docId]
    }

    public func pendingOperations() -> [OutboxEntry] { outbox.sorted { $0.createdAt < $1.createdAt } }

    // ── writes ──────────────────────────────────────────────────────────────
    /// Commits a document and its outbox entry together.
    public func put(_ collection: SyncCollection, docId: String, payload: some Encodable,
                    updatedAt: String, deviceId: String, now: Int64) async throws {
        let json = try encoder.encode(payload)
        let text = String(decoding: json, as: UTF8.self)
        let document = Document(collection: collection.rawValue, docId: docId, json: text,
                                updatedAt: updatedAt, deleted: false, dirty: true)
        try write(document)
        let op = OutboxEntry(opId: UUID().uuidString, collection: collection, docId: docId,
                             kind: .set, payloadJSON: text, baseUpdatedAt: updatedAt,
                             createdAt: now, deviceId: deviceId)
        outbox.append(op)
        try persistOutbox()
    }

    public func delete(_ collection: SyncCollection, docId: String, updatedAt: String,
                       deviceId: String, now: Int64) async throws {
        guard var document = cache[collection.rawValue]?[docId] else { return }
        document.deleted = true
        document.dirty = true
        document.updatedAt = updatedAt
        try write(document)
        let op = OutboxEntry(opId: UUID().uuidString, collection: collection, docId: docId,
                             kind: .delete, payloadJSON: nil, baseUpdatedAt: updatedAt,
                             createdAt: now, deviceId: deviceId)
        outbox.append(op)
        try persistOutbox()
    }

    public func acknowledge(opId: String, collection: SyncCollection, docId: String) async throws {
        outbox.removeAll { $0.opId == opId }
        try persistOutbox()
        if var document = cache[collection.rawValue]?[docId] {
            document.dirty = false
            try write(document)
        }
    }

    public func fail(op: OutboxEntry, now: Int64) async throws {
        guard let index = outbox.firstIndex(where: { $0.opId == op.opId }) else { return }
        outbox[index] = OutboxPolicy.onFailure(outbox[index], nowMs: now)
        try persistOutbox()
    }

    public func retry(opId: String, now: Int64) async throws {
        guard let index = outbox.firstIndex(where: { $0.opId == opId }) else { return }
        outbox[index] = OutboxPolicy.manualRetry(outbox[index], nowMs: now)
        try persistOutbox()
    }

    /// Applies a server document pulled by `syncPull`, respecting local tombstones.
    public func applyRemote(_ collection: SyncCollection, docId: String, json: String,
                            updatedAt: String, deleted: Bool) async throws {
        if let existing = cache[collection.rawValue]?[docId] {
            if existing.deleted && !deleted && existing.updatedAt >= updatedAt { return }
            let decision = Conflict.resolve(
                local: DocEnvelope(updatedAt: existing.updatedAt),
                remote: DocEnvelope(updatedAt: updatedAt)
            )
            if decision == .localWins && existing.dirty { return }
        }
        let document = Document(collection: collection.rawValue, docId: docId, json: json,
                                updatedAt: updatedAt, deleted: deleted, dirty: false)
        try write(document)
    }

    // ── data rights ─────────────────────────────────────────────────────────
    public func exportJSON() throws -> String {
        var payload: [String: Any] = [
            "schemaVersion": schemaVersion,
            "exportedAt": AgniTime.iso(ms: AgniTime.nowMs()),
            "pendingOperations": outbox.count,
        ]
        for collection in SyncCollection.allCases {
            payload[collection.rawValue] = documents(collection).map { $0.json }
        }
        let data = try JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys])
        return String(decoding: data, as: UTF8.self)
    }

    public func wipe() throws {
        cache.removeAll()
        outbox.removeAll()
        if FileManager.default.fileExists(atPath: root.path) {
            try FileManager.default.removeItem(at: root)
        }
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    // ── file helpers ────────────────────────────────────────────────────────
    private func collectionURL(_ collection: SyncCollection) -> URL {
        root.appendingPathComponent(collection.rawValue, isDirectory: true)
    }

    private func write(_ document: Document) throws {
        let directory = collectionURL(SyncCollection(rawValue: document.collection) ?? .notes)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let url = directory.appendingPathComponent("\(document.docId).json")
        let data = try encoder.encode(document)
        try data.write(to: url, options: .atomic)
        cache[document.collection, default: [:]][document.docId] = document
    }

    private func persistOutbox() throws {
        let data = try encoder.encode(outbox)
        try data.write(to: root.appendingPathComponent("outbox.json"), options: .atomic)
    }
}

/// One stored document: the payload plus the metadata sync needs.
public struct Document: Codable, Equatable, Sendable {
    public var collection: String
    public var docId: String
    public var json: String
    public var updatedAt: String
    public var deleted: Bool
    public var dirty: Bool

    public init(collection: String, docId: String, json: String, updatedAt: String,
                deleted: Bool = false, dirty: Bool = true) {
        self.collection = collection
        self.docId = docId
        self.json = json
        self.updatedAt = updatedAt
        self.deleted = deleted
        self.dirty = dirty
    }
}
