# Verification report

Generated 2026-12-01. This report distinguishes the original package run from
the follow-up archive review and records each attempted check as it actually
ran. Nothing here is inferred from "it should work".

## Summary

| Gate | Result | Detail |
| --- | --- | --- |
| Contract gate (`tools/verify_contracts.py`) | **PASS** | 785 checks across schema, vectors, curriculum, field parity, constant parity, vendored copies, store metadata, secrets |
| Static checks (`tools/static_checks.py`) | **PASS** | 467 checks: TODOs, inline versions, Compose a11y, Swift previews, consent routing, rules shape, docs, CI, sync trust boundaries |
| Kotlin core tests (JVM) | **PASS** | 9/9 test methods, replaying all 20 FSRS vectors + sequences and every other suite |
| JavaScript core tests (Node) | **PASS** | 9/9 suites, same vectors |
| Backend typecheck (`tsc --noEmit`, strict) | **PASS** | 0 errors on Firebase Admin 14, Functions 7, and Zod 4 |
| Backend tests (Node test runner) | **PASS** | 7/7, including strict consent validation and server-only sync collections |
| PWA offline smoke (Playwright + Chromium) | **PASS** | 11/11: consent gate, curriculum load, offline reload, offline write queued |
| Production dependency audit | **PASS** | `npm audit --omit=dev`: 0 vulnerabilities |
| Android Kotlin syntax (kotlinc, no deps) | **PASS** | 0 syntax errors; only unresolved-reference errors, which is the expected result without the Android SDK |
| Android application build | **NOT VERIFIED** | `:app:assembleDebug` passed plugin resolution but dependency resolution hit `ENOSPC`; no APK was produced |
| Swift package tests | **NOT VERIFIED** | SwiftPM fetched Firebase dependencies, then could not write compiler manifest files after disk exhaustion |
| Firestore rules emulator smoke | **PASS** | Auth emulator minted a learner token; Firestore emulator denied a direct write to the learner tree |
| iOS build / UI tests | **NOT RUN** | Xcode is not installed; only Swift command-line tools are present |
| Firebase deployment | **NOT RUN** | No authenticated access to the target Firebase project in this session |
| Real device / on-device model | **NOT RUN** | No device, and Gemini Nano / Foundation Models availability is device-specific |

The follow-up review ran on macOS with Android SDK 35, Swift 6.1 command-line
tools, and JDK 17. The earlier Kotlin-core, JS-core, and PWA results were
reproduced, and the Auth/Firestore rules smoke ran against local emulators. Native
app checks and any live Firebase deployment are reported separately.

## What each gate actually did

### Contract gate — 785 checks

- `contracts/schema.json` parses, has 17 definitions, every document declares
  `updatedAt`, and every required field is defined.
- `contracts/generated/fields.json` is regenerated from the schema and matches it.
- All eight vector files regenerate **byte-identically** from `tools/reference.py`
  — the vectors are not hand-written and cannot drift from the oracle.
- The oracle is deterministic: two consecutive `build_all()` calls compare equal.
- The maths is spot-checked against its own definitions, not just itself:
  new-card stability equals `W[grade-1]`, difficulty stays in `[1,10]`, intervals
  grow across four Good reviews (`3, 11, 19, 26` days), the backoff ramp is
  `0, 20, 40, 80, 160 …` and caps at 600s.
- Curriculum: 4 courses, 12 chapters, 36 lessons, 60 questions; every question has
  exactly 4 unique options, a valid `correctIndex`, `+3/−1` marking and a
  non-empty explanation; every lesson has >200 characters of content; no duplicate ids.
- Field parity: the Kotlin and Swift document models contain **exactly** the
  contract's field names (this caught a real drift during the build — the tutor
  message had been flattened in code and nested in the schema).
- Constant parity: the 21 FSRS weights, `FACTOR = 19/81`, `DECAY = −0.5`, the
  outbox limits and the redaction rule **order** are identical in Kotlin, Swift and JS.
- Vendored copies: Android assets, iOS test resources, iOS UI resources and the PWA
  bundle all equal `contracts/`; the service worker precaches every core module.
- Store metadata: privacy manifest declares tracking = false and the four
  required-reason APIs; six store documents exist; the Android manifest requests
  no sensitive permission and explicitly removes `AD_ID`.
- Secrets: 200+ source files scanned for API keys, private keys, GitHub tokens and
  service-account JSON.

### Kotlin core — 9/9

`VectorTest` replays every vector file. This is a genuine compile of
`android/core` (9 files, `explicitApi()` mode, kotlinx-serialization plugin) and a
genuine run of the JUnit 5 suite against the real files in `contracts/vectors`.

### JavaScript core — 9/9

Same vectors through `web/js/core`. This is the same code the PWA ships, so the
browser app's algorithms are the ones under test.

### Backend — typecheck + 7/7

`tsc --noEmit` under `strict`, `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes` passes. The tests cover server-side conflict
resolution against the shared vectors, status mapping, server redaction (including
the stricter URL rule), and Zod rejection of unknown keys, unknown collections and
malformed ids.

### PWA offline smoke — 11/11

A real headless Chromium loads the app, grants consent, sees all four courses,
then **the network is cut** and the page is reloaded: the service worker serves the
shell, the offline banner appears, a note is written and the outbox shows it as
queued. This is the product's core promise, tested rather than asserted.

## What is not verified, and what that means

| Unverified | Consequence | How to close it |
| --- | --- | --- |
| Swift compilation | SwiftPM resolved the Firebase packages but hit disk exhaustion while compiling a dependency manifest; AGNI Swift sources did not complete compilation. | Re-run `swift test` with adequate free disk; `ios.yml` runs it on every push |
| Android app build | Plugin resolution was fixed; `:app:assembleDebug` then hit disk exhaustion while resolving dependencies, so no APK was produced. | Re-run `./gradlew :app:assembleDebug` with adequate free disk; `android.yml` |
| Gradle build here | Gradle could not resolve the Android Gradle Plugin through the sandbox proxy, so the wrapper was never exercised. | Same as above |
| Full Firebase sync integration | The direct-write deny rule passed an Auth/Firestore emulator smoke test; full callable sync and the target project were not exercised. | Extend `firebase/rules-smoke.mjs` and run the Functions emulator suite |
| On-device model | Gemini Nano (Android) and Foundation Models (iOS 26) availability is device- and OS-specific; the routing falls back cleanly if absent, but the happy path is untested. | Device pass in `RELEASE.md` gate R7 |
| Sync against a live project | `syncPush`/`syncPull` are typechecked and their pure logic is tested, but no request has hit a real Firestore. | Emulator integration run, then a staging project |
| Signing, store upload | Keys and store accounts are not in this repository by design. | `RELEASE.md` gates R6/R7 |

## Honest status

**Verified in this environment:** the shared contract, all four implementations of
every algorithm (three of them executed), the backend's types and logic, and the
offline behaviour of the web client in a real browser.

**Not verified:** anything that requires a compiler for Android or Apple
platforms, a device, or a Firebase project. The code is written to be buildable
there — the CI workflows are the first place those builds will run — but this
report does not claim they pass.

The product claim that matters most — *the app works with no network* — is the one
that was actually exercised end to end.
