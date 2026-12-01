import Foundation

/// Purpose-wise consent (docs/ALGORITHMS.md §A8).
///
/// DPDP Act 2023 and GDPR both require granular, purpose-limited consent with
/// withdrawal as easy as grant. "Not asked" and "denied" are the same value
/// here: nothing optional is on until the learner turns it on.
public struct ConsentState: Equatable, Sendable {
    public var purposes: [ConsentPurpose: Bool]

    public init(purposes: [ConsentPurpose: Bool] = [:]) { self.purposes = purposes }

    public func isGranted(_ purpose: ConsentPurpose) -> Bool { purposes[purpose] == true }
    public var coreGranted: Bool { isGranted(.coreLocal) }
    public var grantedPurposes: [ConsentPurpose] { ConsentPurpose.allCases.filter(isGranted) }
}

public enum Feature: String, CaseIterable, Sendable {
    case app, cloudAI = "cloud_ai", analyticsUpload = "analytics_upload"
    case crashUpload = "crash_upload", personalisation

    public var requiredPurposes: [ConsentPurpose] {
        switch self {
        case .app: return [.coreLocal]
        case .cloudAI: return [.coreLocal, .cloudAI]
        case .analyticsUpload: return [.coreLocal, .analytics]
        case .crashUpload: return [.coreLocal, .crash]
        case .personalisation: return [.coreLocal, .personalisation, .cloudAI]
        }
    }
}

public enum Consent {
    public static func canUse(_ feature: Feature, _ state: ConsentState) -> Bool {
        feature.requiredPurposes.allSatisfy(state.isGranted)
    }

    /// Withdrawing `core_local` is a request to leave, not a degraded mode.
    public static func apply(_ current: ConsentState, change: [ConsentPurpose: Bool]) -> ConsentState {
        var next = current.purposes
        for (purpose, granted) in change { next[purpose] = granted }
        if next[.coreLocal] != true {
            for purpose in ConsentPurpose.allCases where purpose != .coreLocal { next[purpose] = false }
        }
        return ConsentState(purposes: next)
    }

    /// Purposes that moved granted → denied; their local queues must be purged.
    public static func purgedOnWithdraw(before: ConsentState, after: ConsentState) -> [ConsentPurpose] {
        ConsentPurpose.allCases.filter { purpose in
            purpose != .coreLocal && before.isGranted(purpose) && !after.isGranted(purpose)
        }
    }

    public static func summary(_ state: ConsentState) -> String {
        ConsentPurpose.allCases
            .map { "\($0.rawValue)=\(state.isGranted($0) ? "on" : "off")" }
            .joined(separator: ", ")
    }
}
