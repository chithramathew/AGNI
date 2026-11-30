# AGNI Android — #BuildHybridAI Integration Notes

## Changes Applied
- `gradle/libs.versions.toml` & `app/build.gradle.kts`: Enabled `firebase-firestore`, `firebase-auth`, `androidx-credentials`, `googleid`, and added `firebase-config` (Remote Config) alongside `firebase-ai` and App Check.
- `app/src/main/java/com/example/data/ai/HybridInferenceRouter.kt`: Added single-turn Firebase AI Logic Hybrid Inference (`InferenceMode.PREFER_ON_DEVICE` with `OnDeviceModelOption.PREVIEW_FAST` for Gemini Nano 4 Fast [Preview] and automatic cloud fallback).
- `app/src/main/java/com/example/data/ai/RemoteConfigManager.kt`: Added offline-safe Firebase Remote Config initialization and default routing flags (`ai_enabled`, `ai_hybrid_mode`, `ai_on_device_tier`, `ai_cloud_model`).
- `app/src/main/java/com/example/data/ai/StudyPartnerService.kt`: Added `generateQuickAssist(...)` backed by `HybridInferenceRouter` while keeping multi-turn Socratic chat on cloud inference.
- `app/src/main/java/com/example/MainActivity.kt`: Initialized `RemoteConfigManager.init()` on startup after `configureAppCheck(this, intent)`.

## Pending Verification
- Local Gradle / APK build was not run in this sandbox (no Gradle wrapper binary / offline environment).
- Verify `google-services.json`, App Check debug token safelisting, and Firestore/Auth migration in Android Studio on a physical or emulator device.
