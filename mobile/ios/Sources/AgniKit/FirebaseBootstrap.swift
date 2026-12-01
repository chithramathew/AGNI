import Foundation
import FirebaseCore
import FirebaseAppCheck
import FirebaseRemoteConfig

/// Everything Firebase, initialised once and in a fixed order.
///
/// App Check comes before any read or write: the backend rejects unattested
/// traffic, so a client that skipped this would simply fail. Analytics,
/// Crashlytics and Messaging are *not* configured here — they start only after
/// the matching consent (see `ConsentGate`), which is why the SDKs are not even
/// linked into the app target.
public final class FirebaseBootstrap: @unchecked Sendable {
    public static let shared = FirebaseBootstrap()

    public private(set) var isConfigured = false
    public private(set) var flags = AgniFlags()

    private lazy var remoteConfig = RemoteConfig.remoteConfig()

    private init() {}

    /// Returns `false` when `GoogleService-Info.plist` is missing, which is the
    /// expected state for a source checkout without a Firebase project. The app
    /// then runs fully offline instead of crashing.
    @discardableResult
    public func configure() -> Bool {
        guard !isConfigured else { return true }
        if FirebaseApp.app() == nil {
            guard let path = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist"),
                  let options = FirebaseOptions(contentsOfFile: path) else {
                isConfigured = false
                return false
            }
            FirebaseApp.configure(options: options)
        }
        guard FirebaseApp.app() != nil else { return false }
        #if DEBUG
        AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
        #else
        AppCheck.setAppCheckProviderFactory(AppAttestProviderFactory())
        #endif
        isConfigured = true
        return true
    }

    public func refreshFlags() async -> AgniFlags {
        guard isConfigured else { return flags }
        let settings = RemoteConfigSettings()
        settings.minimumFetchInterval = 3600
        remoteConfig.configSettings = settings
        remoteConfig.setDefaults([
            "ai_enabled": NSNumber(value: true),
            "ai_local_max_chars": NSNumber(value: 2000),
            "ai_cloud_daily_budget": NSNumber(value: 40),
            "policy_version": "2026-12-01" as NSString,
        ])
        _ = try? await remoteConfig.fetchAndActivate()
        flags = AgniFlags(
            aiEnabled: remoteConfig.configValue(forKey: "ai_enabled").boolValue,
            localMaxChars: remoteConfig.configValue(forKey: "ai_local_max_chars").numberValue.intValue,
            cloudDailyBudget: remoteConfig.configValue(forKey: "ai_cloud_daily_budget").numberValue.intValue,
            policyVersion: remoteConfig.configValue(forKey: "policy_version").stringValue ?? "2026-12-01"
        )
        return flags
    }
}

public struct AgniFlags: Sendable {
    public var aiEnabled = true
    public var localMaxChars = 2000
    public var cloudDailyBudget = 40
    public var policyVersion = "2026-12-01"

    public init(aiEnabled: Bool = true, localMaxChars: Int = 2000,
                cloudDailyBudget: Int = 40, policyVersion: String = "2026-12-01") {
        self.aiEnabled = aiEnabled
        self.localMaxChars = localMaxChars
        self.cloudDailyBudget = cloudDailyBudget
        self.policyVersion = policyVersion
    }
}
