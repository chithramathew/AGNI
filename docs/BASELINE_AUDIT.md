# AGNI V9 Baseline Audit

## Resolved in Source
- **P0:** Removed `z-ai-web-dev-sdk` from `package.json` and `src/` (replaced with Firebase AI Logic + Gemini REST fallback).
- **P0:** Removed hardcoded session secret; enforced >= 32-char secret, explicit 7-day expiration, `jti` revocation, and fail-closed production check (`RevokedSession`).
- **P0:** Added `firebaseUid` unique column, `email_verified` check, and atomic `updateMany` linking in `accounts.ts`.
- **P0:** Wrapped `/api/sync` ownership checks, LWW checks, mutations, and `syncOp` logging in `db.$transaction` and removed duplicate deck filter.
- **P0:** Updated deprecated `gemini-2.5-flash` defaults to `gemini-4-hydrogen` across Web, Android, and iOS.
- **P1:** Added `apphosting.yaml`, `firebase.json`, `firestore.indexes.json`, `prisma/schema.postgres.prisma`, `Combine` imports in `ios/`, and split CI jobs (`web-sqlite`, `web-postgres`, `firestore-rules`, `android-verify`, `apple-verify`).

## Blocked / Pending Execution Gates (Require Networked Build Host)
- Regenerate `bun.lock` via `bun install` (removes stale `z-ai-web-dev-sdk` lockfile entry).
- Execute `bun run typecheck`, `bun run lint`, `bun run build`, and `bun run build:apphosting`.
- Generate and test PostgreSQL migrations (`prisma migrate dev --schema=prisma/schema.postgres.prisma`).
- Run Firebase Emulator security tests, Android Gradle APK build, Xcode 27 iOS/macOS builds, and real-device Gemini Nano / Foundation Models inference.
- Import complete tree into `chithramathew/AGNI` (`release/firebase-hybrid`) and deploy to Firebase App Hosting.
