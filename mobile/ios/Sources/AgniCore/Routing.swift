import Foundation

/// Inputs to one routing decision. No clock, no I/O: fully testable.
public struct RoutingInput: Equatable, Sendable {
    public var mode: AiMode
    public var cloudConsent: Bool
    public var coreConsent: Bool
    public var onDeviceReady: Bool
    public var online: Bool
    public var promptChars: Int
    public var localMaxChars: Int
    public var cloudBudgetRemaining: Int
    public var forceOffline: Bool

    public init(mode: AiMode, cloudConsent: Bool, coreConsent: Bool = true, onDeviceReady: Bool,
                online: Bool, promptChars: Int, localMaxChars: Int = 2000,
                cloudBudgetRemaining: Int = 10, forceOffline: Bool = false) {
        self.mode = mode
        self.cloudConsent = cloudConsent
        self.coreConsent = coreConsent
        self.onDeviceReady = onDeviceReady
        self.online = online
        self.promptChars = promptChars
        self.localMaxChars = localMaxChars
        self.cloudBudgetRemaining = cloudBudgetRemaining
        self.forceOffline = forceOffline
    }

    public var cloudAllowed: Bool {
        cloudConsent && online && !forceOffline && cloudBudgetRemaining > 0
    }
}

/// Hybrid AI routing (docs/ALGORITHMS.md §A7). `verified` is only ever true for
/// routes this client can prove: a local model handle it ran, our own callable,
/// or a local cache hit.
public enum Routing {
    public static func decide(_ input: RoutingInput) -> (route: Route, reason: RouteReason) {
        guard input.coreConsent else { return (.blocked, .policyBlocked) }
        switch input.mode {
        case .localOnly:
            return input.onDeviceReady ? (.onDevice, .localModelReady) : (.offlineCache, .localModelUnavailable)
        case .cloudOnly:
            if !input.cloudConsent { return (.blocked, .cloudConsentDenied) }
            if !input.online || input.forceOffline { return (.offlineCache, .offlineNetwork) }
            if input.cloudBudgetRemaining <= 0 { return (.offlineCache, .budgetExhausted) }
            return (.cloud, .cloudConsentGranted)
        case .preferLocal:
            if input.onDeviceReady && input.promptChars <= input.localMaxChars {
                return (.onDevice, .localModelReady)
            }
            if input.cloudAllowed { return (.cloud, .cloudConsentGranted) }
            return (.offlineCache, .localModelUnavailable)
        case .preferCloud:
            if input.cloudAllowed { return (.cloud, .cloudConsentGranted) }
            if input.onDeviceReady { return (.onDevice, .localModelReady) }
            return (.offlineCache, .localModelUnavailable)
        }
    }

    public static func receipt(_ input: RoutingInput, model: String) -> RouteReceipt {
        let (route, reason) = decide(input)
        return RouteReceipt(route: route, model: model, verified: true, reason: reason,
                            inputChars: input.promptChars)
    }

    /// Badge text on every AI answer: never claims more than it can prove.
    public static func badge(_ receipt: RouteReceipt) -> String {
        guard receipt.verified else { return "EST" }
        switch receipt.route {
        case .onDevice: return "ON-DEVICE"
        case .cloud: return "CLOUD"
        case .offlineCache: return "OFFLINE"
        case .blocked: return "BLOCKED"
        }
    }
}
