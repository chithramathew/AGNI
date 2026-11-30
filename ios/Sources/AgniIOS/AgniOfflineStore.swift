import Foundation
import Combine

struct AgniLocalNote: Identifiable, Codable {
    let id: UUID
    var title: String
    var body: String
    var updatedAt: Date
    var pendingSync: Bool
}

/// Offline-first local store so AGNI lessons and notes work without network or AI.
@MainActor
final class AgniOfflineStore: ObservableObject {
    @Published private(set) var notes: [AgniLocalNote] = []
    private let storageKey = "agni.ios.offline.notes.v1"

    init() {
        load()
    }

    func addNote(title: String, body: String) {
        let note = AgniLocalNote(
            id: UUID(),
            title: title,
            body: body,
            updatedAt: Date(),
            pendingSync: true
        )
        notes.insert(note, at: 0)
        save()
    }

    private func load() {
        guard let data = UserDefaults.standard.data(forKey: storageKey),
              let decoded = try? JSONDecoder().decode([AgniLocalNote].self, from: data) else {
            return
        }
        notes = decoded
    }

    private func save() {
        if let encoded = try? JSONEncoder().encode(notes) {
            UserDefaults.standard.set(encoded, forKey: storageKey)
        }
    }
}
