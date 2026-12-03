# AGNI Android — native companion app

The Android edition of **AGNI — Open Source Learning Intelligence**: Kotlin +
Jetpack Compose, with the same offline-first architecture as the web app and
the same Firebase AI Logic cloud path with a Room-backed offline data store and on-device inference where supported.

The hybrid build requires Android 8.0 (API 26) or later, the minimum for the Firebase on-device SDK. On-device inference additionally requires a device supported by ML Kit GenAI.

## Architecture (mirrors the web app)

| Layer | Implementation |
|---|---|
| Local-first data plane | **Room** (`AgniRoom.kt`): `agni_documents` store + `agni_outbox` persistent queue — the Android counterpart of IndexedDB + outbox |
| Hybrid AI | **Firebase AI Logic** (`StudyPartnerService.kt`) — Gemini cloud inference with limited-use App Check tokens; quick-assist can prefer native on-device Gemini Nano when supported |
| App integrity | **Firebase App Check** (`AppCheckInit.kt`) — Debug provider in debug builds, Play Integrity in release builds |
| Identity | Firebase Authentication flows (`AuthAndOnboardingScreens.kt`) |
| Content | Verified ecosystem registry + courses + lessons + quizzes + whiteboard-style learning flows (`AgniSeedData.kt`, `RegistryAndCoursesScreens.kt`) |

## Build

Prerequisites: [Android Studio](https://developer.android.com/studio) (Ladybug
or newer, Android SDK 36).

1. Open Android Studio → **Open** → select this `android/` directory.
2. Let Android Studio sync Gradle and install any requested SDK components.
3. `google-services.json` is a demo registration. Replace it with configuration for the release package (`com.aistudio.agniedu.k7m2px` unless you intentionally change it). Register the app with Firebase AI Logic, Authentication and App Check; set Play Integrity to the actual distribution channel.
4. Debug build: `./gradlew assembleDebug` (or Run ▶ in Android Studio).
5. Release build: provide a keystore via `KEYSTORE_PATH`, `STORE_PASSWORD`,
   `KEY_ALIAS`, `KEY_PASSWORD` env vars, then `./gradlew assembleRelease`.

## Honest status

- The web app (repository root) is the primary, verified build.
- This Android project compiles the AGNI EDU learning experience as a native
  companion; it was **not compiled in the AGNI build workspace** (no Android
  SDK in the sandbox). Verify with Android Studio before release.
- `metadata.json` and the AI Studio banner in this README's history refer to
  the app's origin; the product identity is AGNI throughout.
