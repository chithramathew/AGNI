# AGNI iOS / macOS Companion (Apple Foundation Models + Firebase AI Logic)

## Prerequisites
- Xcode 27+ and iOS 27 / macOS simulator or device
- `firebase-ios-sdk` `>= 12.19.0` (`FirebaseCore`, `FirebaseAILogic`, `FirebaseAppCheck`)
- `GoogleService-Info.plist` placed in your Xcode app target root

## Architecture
- `HybridFoundationRouter.swift`: Uses Apple Foundation Models on supported devices; cloud Gemini requests use Firebase AI Logic with limited-use App Check tokens.
- The iOS UI now defaults to on-device-only mode. The learner must choose a cloud-enabled mode before a prompt can leave the device.
- `AgniApp.swift`: Configures `AppCheckDebugProviderFactory` in `DEBUG` and `AppAttestProviderFactory` in release before `FirebaseApp.configure()`.
- `AgniOfflineStore.swift`: Preserves study notes locally when offline.

*Release status: this folder is a Swift package/source companion, not yet a signed App Store archive. The current workspace has command-line tools but no full Xcode installation, no registered iOS Firebase app config, no app signing team, and no App Store Connect metadata. Native UI, signing, privacy manifests, store screenshots, and device verification remain release gates.*
