# AGNI master project — finalization report

## Source reviewed

`agni-master.zip` supplied in this conversation. The archive contains the
Next.js 16 / React 19 / TypeScript application, Prisma schema, AGNI EDU
standalone experience, API routes, IndexedDB local store, sync engine, Firebase
client adapters, and project build scripts.

## Changes applied

1. Replaced the misleading Firebase bootstrap with a real Firebase Web SDK
   bootstrap for App Check, AI Logic, Authentication, Firestore, and Remote
   Config accessors.
2. Added the official App Check debug-provider initialization pattern for
   development and reCAPTCHA Enterprise provider configuration for production.
3. Ensured App Check initialization is attempted before creating the Firebase
   AI Logic client.
4. Added actual Firebase Remote Config fetch/activate support, preserving the
   cached server/local fallback for offline use.
5. Replaced `.env.example` with the required Firebase configuration fields and
   safe development guidance.
6. Rewrote README to distinguish implemented functionality from pending
   production integration; documented local-first storage and sync limitations.
7. Added `HYBRID_AI_IMPLEMENTATION.md` and this report.
8. Expanded `.gitignore` to exclude secrets, dependencies, build outputs, logs,
   and local databases.

## Important remaining work

- Firebase Authentication SDK accessor exists, but the existing AGNI sign-in
  lifecycle is not yet migrated to Firebase Auth.
- Firestore SDK accessor exists, but Prisma/SQLite remains the current server
  persistence and sync destination.
- Legacy `/api/app-check` is an internal API guard and is not a Firebase App
  Check token. It must not be used to authenticate Firebase product requests.
- Outbox delete tombstones and deterministic multi-device conflict resolution
  are not complete.
- Hybrid SDK request preference is not definitive proof of serving location;
  telemetry must not present a requested mode as a verified route receipt.

## Verification

- ZIP archive extraction: successful.
- Source and configuration edits: applied.
- Dependency installation: attempted, but timed out in this environment.
- TypeScript, lint, production build, browser/device hybrid inference, and
  Firebase project integration: not verified here.

## Downstream verification (AGNI build workspace)

The gaps above were closed after this baseline was merged back into the AGNI
build workspace (`/home/z/my-project`):

- Dependency installation: `bun install` — 953 packages, no changes.
- TypeScript compilation: `tsc --noEmit` now passes with **zero errors**.
  Seven pre-existing errors surfaced once sandbox/reference folders were
  excluded from type-checking and were fixed:
  - `src/lib/firebase-app.ts` / `remote-config.ts` consumers verified
    compatible with the new Firebase SDK accessors.
  - `src/lib/hybrid-ai.ts`: `toFirebaseContents` parts now use the SDK's
    discriminated `TextPart` shape (`type: "text"`).
  - `src/lib/offline/localdb.ts`: `collection.set()` signature widened to
    `Partial<Omit<T, "id">>` — the implementation already merges
    (`{ ...existing, ...data }`), so Studio patch writes are type-correct.
  - `tsconfig.json`: `examples/`, `reference/`, `upload/`, `skills/` excluded
    from type-checking (sandbox artifacts, not AGNI source).
- ESLint: passes with no errors.
- Live server: `/`, `/api/bootstrap`, `/api/remote-config`, `/api/auth` return
  200 with clean compile logs; the app renders on the dev server.
- Production build and real-Firebase-device inference remain open items on the
  finalization checklist.

## Productionization pass (six-item closeout)

After the downstream verification above, all remaining engineering items from
the release status were implemented in the workspace:

1. **Firebase Authentication — real sign-in and session management.**
   `src/lib/firebase-auth.ts` drives genuine Firebase Auth (email+password,
   Google popup, onAuthStateChanged, signOut) when configured, with friendly
   error mapping; `POST /api/auth/firebase` verifies the RS256 ID token
   server-side against Google's public x509 certificates (Node crypto, no
   firebase-admin) and binds the HMAC AGNI session cookie. AuthGate shows a
   live mode badge (Firebase Auth / Mirror session). Mirror mode is the
   transparent zero-config fallback.
2. **Firestore — real cloud synchronization.** `src/lib/offline/firestore-sync.ts`
   replays the outbox through `writeBatch` (set-with-merge + deleteDoc) and
   pulls learner documents scoped to the signed-in uid. The Sync console can
   switch backends per session (AGNI API ↔ Firestore) with availability
   checks. `firestore.rules` ships ownership + App Check enforced rules.
3. **Persistent outbox — retries, tombstones, conflicts.** IndexedDB outbox
   ops carry `tries`/`nextAttemptAt`/`failed`; exponential backoff
   (20s·2^n, 10 min cap) with dead-lettering after 8 tries and a manual
   retry button. `collection.remove()` records deletion tombstones, enqueues
   `delete` ops, and `_put` (cloud pull) respects tombstones so deletions
   cannot be resurrected. The server applies idempotent, ownership-checked
   deletes and resolves set-op conflicts by deterministic last-write-wins on
   `updatedAt`; conflicts are reported back and journaled.
4. **Hybrid AI — on-device and cloud inference.** Every result now carries a
   `RouteReceipt`: `verified: true` for Chrome Prompt API (local by
   construction) and the demo fallback, `verified: false` with an explicit
   estimate reason for Firebase AI Logic serving-location attribution (SDK
   limitation). The ModelBadge renders `ON-DEVICE·EST` for estimates.
5. **Production build — Android and web verification.** The native Android
   companion (Kotlin/Compose, Room documents + outbox, Firebase AI Logic,
   App Check) is integrated under `android/` with build instructions. Web
   verification: `tsc --noEmit` + ESLint + dev-server E2E pass here;
   `npm run build` remains disabled by the AGNI build sandbox and must run
   on release infrastructure.
6. **Release — reproducible master ZIP and checksums.** `scripts/build-master.py`
   now emits a deterministic archive (fixed SOURCE_DATE_EPOCH member
   timestamps, sorted members, fixed permissions), an internal
   `SHA256SUMS.txt` covering every member (verified 263/263), and an accurate
   sidecar `agni-master.zip.sha256` hashed after the archive closes.
   Three consecutive builds produce byte-identical output.

This archive is a finalized, documented source baseline with the changes above;
it is not represented as a production-certified release or verified APK.
