# Changelog

## 1.0.0 — 2026-12-01

First complete mobile release: Android, iOS, PWA and Firebase backend.

### Added

- **Shared contract** (`contracts/`): JSON schema for every synced document, eight
  golden-vector suites, and the offline curriculum bundle (4 courses, 12 chapters,
  36 lessons, 60 explained questions).
- **AGNI-SRS v1** — FSRS-6 core equations with published default weights, pinned
  rounding, no fuzzing, identical in Kotlin, Swift, JavaScript and the Python
  reference.
- **Android app** (`android/`): Compose UI, Room document store with an atomic
  outbox, hybrid AI with route receipts, consent gate and privacy centre, sync
  console, WorkManager sync, Play Integrity App Check, Remote Config.
- **iOS app** (`ios/`): SwiftUI, file-backed offline store, Foundation Models
  on-device inference on iOS 26+, Sign in with Apple, App Attest, privacy manifest.
- **Backend** (`functions/`): `syncPush`/`syncPull` with idempotency, tombstones and
  deterministic conflict resolution; `aiTutor` gateway with consent re-check,
  quota, server-side redaction and usage records; `deleteAccount`/`exportData` for
  DPDP and GDPR rights; community doubts callables.
- **Rules** (`firebase/`): ownership-scoped Firestore, server-only community and
  quota collections, uid-scoped Storage.
- **PWA** (`web/`): installable offline app sharing the same core modules, plus the
  privacy notice page.
- **Gates**: `tools/verify_contracts.py` (785 checks), `tools/static_checks.py`,
  five CI workflows, deterministic source packaging.
- **Store material**: Play listing, data safety, content rating; App Store
  metadata, privacy label, export compliance.

### Known limitations

- Doubts board, leaderboard and certificates have backend and rules but no client
  screens (`docs/FEATURE_PARITY.md`).
- Swift was not compiled in the build environment used for this release; CI is the
  first place it is compiled. See `docs/VERIFICATION_REPORT.md`.
- No end-to-end encryption of synced documents (documented in `docs/THREAT_MODEL.md`).
