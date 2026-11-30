# AGNI master integration report

Date: 2026-11-30

## Inputs and comparison

- `agni-master 350)(2).zip` — 265 files.
- `workspace-927b91e0-6784-4786-b7ec-583fde3d6abf.tar` — 156 files (excluding `.git`).
- Relative-path comparison: 104 common paths, 69 byte-identical, 35 differing, 161 ZIP-only, 52 TAR-only.

## Merge decisions

- ZIP is the application baseline because it contains the larger finalized AGNI application, Android companion, Firebase adapters, Firestore sync, outbox tombstones/retries, and route-receipt telemetry.
- Kept ZIP versions of all 35 conflicting files. The ZIP's hybrid adapter includes explicit route receipts and the local database/sync implementation includes delete tombstones, retry/backoff and conflict metadata that are absent from the TAR versions.
- Removed `typescript.ignoreBuildErrors: true` from `next.config.ts`. Type errors must fail the production build rather than be hidden.
- Added TAR-only API route handlers, PWA manifest/service worker/icons, websocket examples and runtime test scripts.
- Preserved TAR-only alternate AppShell/views and its legacy Firebase/seed modules under `reference/workspace-ui/`; these are not wired into the active ZIP app because their state/API contracts differ from the selected master implementation.
- Did not copy `.git` or sandbox-specific `.zscripts`/PID state.

## Static audit findings

### Architecture
- Next.js 16 App Router + React 19 + TypeScript; Prisma/SQLite server persistence; IndexedDB offline cache/outbox; optional direct Firestore sync; Firebase client SDK integration.
- Android Kotlin/Compose companion is retained from the ZIP.
- The TAR's alternate AppShell is preserved as reference material, not activated.

### Firebase AI Logic / Firebase products
- The active hybrid adapter imports `firebase/ai`, selects `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE`, or `PREFER_IN_CLOUD`, and has a Chrome Prompt API path plus explicit demo fallback.
- Route receipts correctly mark Firebase hybrid serving location as estimated because the SDK response does not expose a definitive per-request serving-location field.
- Firebase Auth client integration and server-side ID-token verification are present; App Check and Remote Config bootstrap/accessors are present.
- Firestore direct sync is available only when Firebase is configured and a Firebase Auth user is signed in.
- Prisma/SQLite remains the fallback/server API persistence path; this is not a Firestore-only architecture.

### Security and production gaps requiring attention
- `/api/sync` accepts `deviceId` and operations in the request body and does not require the signed AGNI session. This endpoint needs authenticated ownership binding, strict Zod validation and payload/operation limits before public production use.
- `/api/auth` mirror mode accepts email + display name without password. It is a convenience/demo fallback, not an acceptable production identity provider. Require Firebase Auth or disable mirror sign-in in production.
- `firestore.rules` ownership rules are a necessary layer, but App Check enforcement must also be enabled in Firebase Console for the relevant products; rules comments alone do not enforce App Check.
- Firebase Authentication, Firestore, App Check and Remote Config require real Firebase project configuration and console-side setup. No credentials are included in `.env.example`.
- The Android `google-services.json` is a project-specific Firebase client configuration. Verify that its project/package identifiers match the intended release project before publishing; client API keys are not server secrets, but must have appropriate API restrictions.
- Multi-device Firestore sync, offline browser/device behavior and real on-device model availability still require end-to-end validation on supported Chrome/device versions.

## Validation status in this environment

- Both archives extracted and inventories/checksums compared successfully.
- Candidate merge assembled; stale source-tree checksum/manifest files regenerated for this release.
- `next.config.ts` no longer suppresses TypeScript build errors.
- Dependency installation was attempted but timed out; Bun is not installed in this environment.
- Therefore `tsc --noEmit`, ESLint, Next production build, Prisma generation/migrations, Android Gradle build, and Firebase/browser/device integration tests were **not run**. No claim of production-build success is made.

## Required release gate

On a network-enabled build host with Bun or Node/npm:
1. `bun install` (or `npm install`)
2. `bun run db:generate`
3. `bun run typecheck`
4. `bun run lint`
5. `bun run build`
6. Run API/auth/sync tests against a disposable database.
7. Configure Firebase Auth, AI Logic, App Check, Firestore rules and Remote Config; verify on-device and cloud paths separately.
8. Build and test Android with the intended Firebase project configuration.
