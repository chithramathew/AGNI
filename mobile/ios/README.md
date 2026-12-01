# AGNI for iOS

SwiftUI app over the shared `AgniCore` algorithms. Same features, same data
contract and same test vectors as the Android app.

## Build

```bash
# 1. Generate the Xcode project from project.yml (never commit the .xcodeproj)
brew install xcodegen
scripts/generate-ios-project.sh

# 2. Drop your Firebase iOS config in place (not committed)
cp ~/Downloads/GoogleService-Info.plist Resources/

# 3. Open and run
open Agni.xcodeproj
```

Without `GoogleService-Info.plist` the app still builds and runs: it starts in
fully offline mode, which is the product's default state anyway.

## Test

```bash
swift test            # AgniCore: the shared golden vectors
```

The vector files live in `Tests/AgniCoreTests/Vectors/` and are copied from
`contracts/vectors/` by `scripts/sync-contracts.sh`. CI fails if they drift.

## Layout

| Target | Contains |
| --- | --- |
| `AgniCore` | Models, FSRS-6 scheduler, marking, XP, outbox policy, conflict resolution, redaction, routing, consent. Foundation only — no UIKit, no Firebase. |
| `AgniKit` | Firebase (Auth, App Check, Remote Config, Functions), the file-backed offline store, consent receipts, hybrid AI (Foundation Models + cloud). |
| iOS app target | SwiftUI screens, theme, view model. The app sources are compiled by XcodeGen for iOS; the Swift package stays cross-platform for core and Firebase service checks. |

## On-device AI

`AiService` uses Apple's **Foundation Models** framework on iOS 26+ and reports
`verified = true` only when it actually held the model session. Below iOS 26 the
tutor falls back to the cloud path (if consented) or the offline library, and the
badge says so. Firebase AI Logic's `PREFER_ON_DEVICE` mode is not used for the
on-device claim because it cannot prove where inference ran.
