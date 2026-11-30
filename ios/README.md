# AGNI iOS / macOS Companion (Apple Foundation Models + Firebase AI Logic)

## Prerequisites
- Xcode 27+ and iOS 27 / macOS simulator or device
- `firebase-ios-sdk` `>= 12.19.0` (`FirebaseCore`, `FirebaseAILogic`, `FirebaseAppCheck`)
- `GoogleService-Info.plist` placed in your Xcode app target root

## Architecture
- `HybridFoundationRouter.swift`: Uses Apple's `LanguageModelSession` on-device when `SystemLanguageModel.default.isAvailable` is true, and falls back to `gemini-4-hydrogen` via `FirebaseAI.firebaseAI(backend: .googleAI()).geminiLanguageModel(...)`.
- `AgniApp.swift`: Configures `AppCheckDebugProviderFactory` in `DEBUG` and `AppAttestProviderFactory` in release before `FirebaseApp.configure()`.
- `AgniOfflineStore.swift`: Preserves study notes locally when offline.

*Note: Xcode compilation and on-device simulator/device verification must be run on macOS.*
