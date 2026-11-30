# AGNI — Final Release Gate Checklist

1. **Import into GitHub (`release/firebase-hybrid`)**
   ```bash
   git checkout -b release/firebase-hybrid
   # Extract AGNI-MASTER-FIREBASE-HYBRID.zip into repo root
   sha256sum -c SHA256SUMS.txt
   ```
2. **Regenerate lockfile & verify Web build**
   ```bash
   bun install
   bun run db:generate
   bun run db:generate:postgres
   bun run typecheck && bun run lint && bun run build
   ```
3. **Create & deploy PostgreSQL migrations (App Hosting)**
   ```bash
   npx prisma migrate dev --schema=prisma/schema.postgres.prisma --name init_postgres
   bun run db:deploy:postgres
   ```
4. **Firebase Console & Emulator gates**
   - Update Remote Config `ai_cloud_model` / `cloudModel` to `gemini-4-hydrogen`.
   - Enforce App Check (reCAPTCHA Enterprise for Web, Play Integrity for Android, App Attest for iOS).
   - Deploy `firestore.rules` and run cross-account Firebase Emulator tests.
5. **Native builds & device verification**
   - **Android (`android/`)**: Run Gradle sync & assemble APK in Android Studio; test `HybridInferenceRouter` (`PREFER_ON_DEVICE` + cloud fallback).
   - **Apple (`ios/`)**: Add `GoogleService-Info.plist` and build in Xcode 27; test `HybridFoundationRouter` (`FoundationModels` + `gemini-4-hydrogen`).
