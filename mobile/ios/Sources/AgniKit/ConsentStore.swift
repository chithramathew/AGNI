import Foundation
import AgniCore

/// Consent receipts. Stored locally in `UserDefaults` (never in the Keychain:
/// a consent record is not a secret, and it must survive a device restore so the
/// learner does not have to re-consent to what they already agreed to).
public final class ConsentStore: ObservableObject, @unchecked Sendable {
    @Published public private(set) var state: ConsentState
    @Published public private(set) var history: [ConsentReceipt] = []

    private let defaults: UserDefaults
    private let key = "agni.consent.v1"
    private let historyKey = "agni.consent.history.v1"

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        if let data = defaults.data(forKey: key),
           let decoded = try? JSONDecoder().decode([String: Bool].self, from: data) {
            var purposes: [ConsentPurpose: Bool] = [:]
            for (raw, granted) in decoded {
                if let purpose = ConsentPurpose(rawValue: raw) { purposes[purpose] = granted }
            }
            self.state = ConsentState(purposes: purposes)
        } else {
            self.state = ConsentState()
        }
        if let data = defaults.data(forKey: historyKey),
           let decoded = try? JSONDecoder().decode([ConsentReceipt].self, from: data) {
            self.history = decoded
        }
    }

    @discardableResult
    public func apply(_ change: [ConsentPurpose: Bool], policyVersion: String,
                      appVersion: String, now: Date = Date()) -> [ConsentPurpose] {
        let before = state
        let after = Consent.apply(before, change: change)
        state = after
        persist()

        let receipt = ConsentReceipt(
            id: UUID().uuidString,
            policyVersion: policyVersion,
            policyHash: "sha256:policy-\(policyVersion)",
            purposes: Dictionary(uniqueKeysWithValues: ConsentPurpose.allCases.map { ($0.rawValue, after.isGranted($0)) }),
            action: after.grantedPurposes.isEmpty ? "withdraw" : (before.purposes.isEmpty ? "grant" : "update"),
            appVersion: appVersion,
            createdAt: AgniTime.iso(now)
        )
        history.append(receipt)
        if let data = try? JSONEncoder().encode(history) { defaults.set(data, forKey: historyKey) }
        return Consent.purgedOnWithdraw(before: before, after: after)
    }

    public func grantAll(policyVersion: String, appVersion: String) {
        var change: [ConsentPurpose: Bool] = [:]
        for purpose in ConsentPurpose.allCases { change[purpose] = true }
        apply(change, policyVersion: policyVersion, appVersion: appVersion)
    }

    public func canUse(_ feature: Feature) -> Bool { Consent.canUse(feature, state) }

    private func persist() {
        let raw = Dictionary(uniqueKeysWithValues: state.purposes.map { ($0.key.rawValue, $0.value) })
        if let data = try? JSONEncoder().encode(raw) { defaults.set(data, forKey: key) }
    }
}

public struct ConsentReceipt: Codable, Identifiable, Sendable {
    public let id: String
    public let policyVersion: String
    public let policyHash: String
    public let purposes: [String: Bool]
    public let action: String
    public let appVersion: String
    public let createdAt: String
}
