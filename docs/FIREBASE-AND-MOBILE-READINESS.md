# AGNI Firebase and mobile release readiness

This document separates code that is present from services that still need a Firebase project, operating decision, or native release environment. Firebase SDK configuration files alone do not enable a product or prove its requests work.

## Current application contract

- **Web:** Next.js + IndexedDB/outbox for learning data. Local AI uses WebLLM with `gemma-2-2b-it-q4f16_1-MLC`; model setup is a user action and requires WebGPU. Cloud Gemini uses Firebase AI Logic in an explicitly selected cloud-enabled mode.
- **Android:** Jetpack Compose + Room, Firebase Auth/Firestore/Remote Config dependencies, Firebase AI Logic, debug App Check in debug, Play Integrity in release. Native on-device inference availability depends on device support. Chat inference currently has a cloud path; release UX must expose the learner's local/cloud choice before sending a prompt.
- **iOS:** SwiftUI source + local notes, Apple Foundation Models when the OS/device supports them, Firebase AI Logic for the cloud path, debug App Check in debug, App Attest in release. The UI defaults to on-device-only. It is source-only today; there is no signed app target/archive in this repository.
- **Sync privacy:** Chat outbox records stay local until a learner enables “Sync chat history to my account.” The API requires an explicit consent bit before accepting chat operations, and Firestore chat documents carry the matching rule field. Disabling consent stops future uploads; it does not erase data already synced.

## Firebase product matrix

| Product | Current state | Decision before enablement |
| --- | --- | --- |
| Authentication | Web/native integration paths exist; project providers and end-to-end sign-in are unverified | Pick providers; verify account deletion, recovery, and native package IDs |
| App Check | Web reCAPTCHA Enterprise, Android Play Integrity, iOS App Attest, and debug providers are wired | Register every app; safelist only private debug tokens; monitor before enforcing non-AI APIs |
| Firebase AI Logic | Client SDK paths exist on web/native; web uses limited-use App Check tokens; Android/iOS updated to request limited-use tokens | Enable AI Logic for the selected project; set budget/usage limits and current model Remote Config |
| Firestore | Web sync adapter and owner-scoped rules exist; Android dependency exists but native Firestore sync is not implemented | Identify database edition/region; verify rules and indexes with an emulator and authenticated accounts |
| Remote Config | Web and Android SDK adapters exist; values are not verified against a project | Publish conservative defaults; never use Remote Config as user consent or an authorization control |
| App Hosting | `firebase.json` names an App Hosting backend; no deployment was verified | Confirm backend ID, region, billing, secrets, and deploy target before release |
| Firebase Hosting | Static hosting config exists, but it does not host the Next server-rendered app by itself | Use only for a static export or explicitly configure the Next/App Hosting architecture |
| Cloud Functions | Not configured | Add only when event-driven jobs or trusted server workflows need it; validate Auth/App Check and quotas |
| Cloud Storage | Not configured | Define MIME/type/size limits, user ownership paths, retention, and Storage rules before file uploads |
| Realtime Database | Not configured | Use only if a concrete low-latency presence/live-state feature needs it; keep rules and data separate from Firestore |
| Firebase Data Connect (SQL) | Not configured; AGNI's current API persistence is Prisma/SQLite | Select schema, Cloud SQL instance/region, access model, and migrations before replacing or bridging Prisma |
| Extensions | None installed | Choose a specific extension and review its permissions, billing, and data egress first |
| Phone number verification | No SMS provider flow is configured | Treat phone auth as optional; decide regional availability, SMS budget, abuse controls, and consent |

The listed products are not all required just because Firebase offers them. AGNI should avoid duplicate stores and extra privileged services unless a feature needs them.

## Store release gates

1. Select the production Firebase project, Firestore edition/region, and final Android/iOS app IDs.
2. Register web, Android, and iOS apps with that project; install the matching platform config files locally. Do not commit debug tokens or service-account credentials.
3. Deploy and test Firestore rules and indexes in the emulator; verify owner isolation, chat-consent enforcement, and account deletion behavior.
4. Exercise each AI mode on a real WebGPU browser, supported Android device, and supported Apple device. Verify that Local-only works offline and that cloud requests require the chosen mode and pass App Check.
5. Complete Android release signing, Gradle wrapper/build, Play Integrity registration, Play listing, data-safety form, and an AAB install test.
6. Add an iOS Xcode app target, bundle ID, entitlements, privacy manifest, Firebase plist, signing, App Store screenshots/metadata, and TestFlight/device validation.
7. Review model license/attribution and third-party notices for the downloaded WebLLM Gemma model; document model size and the fact that first-time setup needs a network connection.
8. Set production budgets, rate limits, crash reporting, deletion/retention policies, backup/recovery, and a rollback plan. Validate the exact deployment target before publishing.

## Verification limits in the current workspace

- No `.firebaserc` or target Firebase project ID is present, so no Firebase project/database could be inspected or provisioned.
- The Firebase CLI invocation currently fails from a broken temporary npm package cache (`registry-url` missing); remote project status and service deployment are not verified.
- This machine has Command Line Tools but no full Xcode developer directory; Xcode app build, simulator, signing, and TestFlight checks cannot run here.
- The Android folder has no Gradle wrapper and this machine has no Android SDK/Gradle installation, so APK/AAB compilation and device tests cannot run here.
- Cloud SDK calls and attestation cannot be declared live until the user's selected Firebase project and app registrations are supplied.
