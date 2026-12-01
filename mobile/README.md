# AGNI — offline-first learning, Android · iOS · web

AGNI (Sanskrit: *fire*) is a learning app whose core promise is simple: **every
lesson, quiz, flashcard review and note works with no network at all.** AI is an
optional layer on top, and every AI answer says where it came from.

This repository is the mobile product: a Kotlin/Compose Android app, a SwiftUI
iOS app, a Firebase-native backend (Auth, Firestore, Cloud Functions, App Check,
Remote Config, Storage) and an installable PWA — all built on one shared contract
so the three clients cannot drift apart.

```
contracts/      schema, golden vectors, offline curriculum, Firebase model
  ├─ schema.json          every synced document
  ├─ vectors/*.json       one correct answer per algorithm case
  └─ seed/curriculum.json 4 courses · 12 chapters · 36 lessons · 60 questions
tools/          reference implementation (the oracle), generators, gates
android/        Kotlin · Compose · Room · Firebase · :core is pure JVM
ios/            Swift · SwiftUI · SwiftPM · Firebase · Foundation Models
functions/      TypeScript Cloud Functions v2 (sync, AI gateway, erasure)
firebase/       Firestore + Storage rules, indexes, Remote Config template
web/            installable PWA sharing the same core modules
store/          Play and App Store metadata, data safety, privacy labels
docs/           architecture, algorithms, threat model, verification report
```

## What is actually built

| Area | Android | iOS | Web |
| --- | --- | --- | --- |
| Offline curriculum (36 lessons, 60 questions) | ✅ bundled asset | ✅ bundled resource | ✅ cached |
| Quizzes, +3/−1, marked on device | ✅ | ✅ | ✅ |
| Flashcards, FSRS-6 scheduling | ✅ Room | ✅ file store | ✅ IndexedDB |
| Notes with search | ✅ | ✅ | ✅ |
| Hybrid AI tutor with route receipts | ✅ on-device + cloud | ✅ Foundation Models + cloud | ✅ browser model + library |
| Consent gate, privacy centre, export, erasure | ✅ | ✅ | ✅ |
| Outbox with backoff, tombstones, dead letters | ✅ | ✅ | ✅ |
| Sync console | ✅ | ✅ | — |

Feature-by-feature detail, including what is deliberately *not* there:
[`docs/FEATURE_PARITY.md`](docs/FEATURE_PARITY.md).

## Run it

```bash
# Web (no build step, no dependencies)
python3 -m http.server 8080 --directory web

# Android
cd android && ./gradlew :app:assembleDebug     # needs Android SDK 35 + JDK 17
./gradlew -Pagni.coreOnly=true :core:test      # pure-JVM algorithm tests, no SDK

# iOS
brew install xcodegen && ./scripts/generate-ios-project.sh
cd ios && swift test                            # algorithm tests
open Agni.xcodeproj                             # needs Xcode 16+, iOS 17+

# Backend and Firebase Hosting
cd functions && npm ci && npm run typecheck && npm test
cd .. && npx firebase-tools emulators:start --only auth,firestore,functions,hosting
# After adding Firebase app config and selecting a project:
npx firebase-tools deploy --only hosting,functions,firestore:rules,firestore:indexes,storage
```

The Firebase CLI example targets `agni-f6867`. Before deploying, register the
Android package `dev.agni.learn` and the iOS bundle ID in that project, download
their Firebase configuration files into the platform projects, enable the
implemented Authentication providers, create Firestore in the configured region,
enable Storage and App Check, and set the `GEMINI_API_KEY` Functions secret. The
mapping selects a target but does not register apps or enable cloud services.
Current provider coverage is partial: email/password and guest sign-in are on both
platforms, Google is Android-only, and Apple is iOS-only. iOS Google sign-in and
phone/SMS verification are not yet implemented.

On Android, the first short tutoring turn can use Firebase AI Logic Hybrid: it
prefers the on-device model and permits automatic Gemini cloud fallback only
when the learner granted `cloud_ai` consent. Follow-up turns send bounded,
redacted conversation context through the quota-limited Cloud Function and
require the same consent. The default model category is
`PREVIEW_FAST`, which can select Gemini Nano 4 Fast Preview on eligible devices
enrolled in the AICore developer preview. Multi-turn and advanced requests stay
on the guarded Cloud Function path. Hybrid inference is Experimental and
device-dependent; Remote Config can disable it or change the model category.

Firebase configuration is **not** in the repository. Drop
`android/app/google-services.json` and `ios/Resources/GoogleService-Info.plist`
in place, or run without them: the apps then start in fully offline mode, which
is a supported configuration rather than a broken one. Before deployment,
register the web, Android and Apple apps in your Firebase project, enable the
Auth providers you plan to use, and select the project with `firebase use
--add`. Do not commit service-account keys or the platform app config files.

## Verify it

```bash
./scripts/verify.sh
```

That runs the contract gate (785 checks), the JavaScript and Kotlin algorithm
suites against the same golden vectors, the backend typecheck and tests, and the
static checks. The current status of every check — including the ones that could
not run in the build environment — is in
[`docs/VERIFICATION_REPORT.md`](docs/VERIFICATION_REPORT.md).

## How the three clients stay honest

Every algorithm is specified once in [`docs/ALGORITHMS.md`](docs/ALGORITHMS.md),
implemented four times (Python reference, Kotlin, Swift, JavaScript), and tested
against one set of golden vectors in `contracts/vectors/`. `tools/reference.py`
generates those vectors, so a change to the maths that is not made everywhere
turns exactly one platform's suite red.

## Privacy, in one paragraph

Consent is purpose-wise and off by default: on-device learning (required to run),
cloud AI, analytics, crash reports, personalised practice. Prompts are redacted on
the device and again on the server before any model sees them. You can export
everything as JSON or delete your account and all data from inside the app. No
advertising, no tracking, no location or contact access. Details:
[`PRIVACY.md`](PRIVACY.md) and [`store/`](store/).

## Licence

Apache-2.0. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).
