# AGNI — Open Source Learning Intelligence

**Offline-first Hybrid Learning OS · Learn · Teach · Grow**

AGNI (Sanskrit: *fire*) is a unified open-source learning application built on
the AGNI Final mac Next.js foundation and the strongest AGNI EDU learning
experiences. Core learning functionality has **no mandatory cloud dependency** —
every lesson, quiz, flashcard review, note and whiteboard works offline, and
everything syncs when you come back online.

> **Core product promise:** learning records and core learning workflows remain
> usable without a network connection. AI inference and cross-device cloud sync
> are optional services; neither is a prerequisite for opening saved lessons,
> notes, flashcards, and cached learning content.

## Product architecture

```text
AGNI React application (Next.js 16 / React 19 / TypeScript)
  ├─ Learn: courses · lessons · quizzes · FSRS-6 · notes · AI tutor
  ├─ Teach: classroom · assignments · lesson plans · whiteboard
  ├─ Grow: progress · XP · streaks · badges · certificates
  └─ Discover: library · sources · ecosystem registry

Local-first data plane
  ├─ IndexedDB document store + in-memory read mirror
  ├─ persistent write outbox + retry metadata
  ├─ BroadcastChannel cross-tab notifications
  └─ cached content bundle + localStorage migration

Optional cloud services
  ├─ Firebase AI Logic (Web SDK) + App Check
  ├─ Firebase Remote Config (when Firebase is configured)
  └─ AGNI application API + Prisma / SQLite persistence
```

## What's inside

### Learn
- **Interactive exploration lessons** — state-graph cards, answer
  classification, progressive hints, solution unlocks, checkpoints & resume.
- **Quizzes** with +3/−1 marking, graded fully on-device (flight-mode exams).
- **FSRS-6 spaced-repetition flashcards** — ts-fsrs runs client-side.
- **Personal AI tutor** — four AI modes (Local only / Hybrid / Cloud first /
  Cloud); answers from cached lessons when offline. No silent fallbacks —
  route receipts on every call.
- **Notes + Summarizer · Quiz Arena** — capture, tag and summarize study
  notes; AI-generated quizzes from any topic or note.
- **Doubts Board** — community Q&A: ask (+5 XP), answer (+10 XP), upvote,
  accept the best explanation (+15 XP to the answerer).
- **Global search** — one box across lessons, registry sources, notes,
  classroom courses and doubts; the Library and Registry search fully offline.

### Teach
- **Classroom** — authored courses, lessons, assignments, submissions and
  grading; XP shared across all of AGNI; completion certificates.
- **Live Rooms** — open teaching rooms, join codes, raised hands.
- **Studio** — sensitive community plans with four AI modes, deterministic
  redaction, precise submission previews and route receipts.
- **Whiteboard** — canvas draw, multi-color, save & load boards (offline).

### Discover
- **Verified Ecosystem Registry** — 20 open-source projects cloned, read and
  verified before they earned a page: 11 verified, 5 corrected, 3 replaced,
  1 low-confidence, with licenses and status notes from the repos themselves.
- **Sources directory** — 48 curated open-education projects + 10
  research topics + 20 external top picks, all offline.

### Grow
- **Dashboard & Progress** — streaks, XP, activity heatmap, on-device vs cloud
  usage analytics.
- **Leaderboard** — every learner ranked by server-computed XP.
- **Profile & badges** — levels, badges, recent activity.
- **Sync console** — outbox inspection, manual flush/pull, storage quota +
  persistence, network simulator, JSON export, wipe, backend switcher,
  tombstone/dead-letter/conflict stats and a manual retry.

### Platform
- **Firebase Authentication (real)** — email + password and Google sign-in via
  the Firebase Auth SDK when configured; the verified RS256 ID token is bound
  to the HMAC session cookie by `/api/auth/firebase` (Google
  public-certificate verification, no firebase-admin needed). Without
  config, the same UI runs on the AGNI mirror session.
- **Firestore cloud sync (real)** — switch the sync backend in the Sync
  console: AGNI API (Prisma/SQLite mirror, zero-config) or **Firestore**
  (writeBatch merge-writes, deleteDoc tombstones, auth-scoped pull). Ships
  with `firestore.rules` (ownership + App Check enforced).
- **Persistent outbox (production-grade)** — IndexedDB-queued ops with
  exponential-backoff retries, dead-lettering after 8 tries, deletion
  tombstones that survive pulls, and deterministic last-write-wins conflict
  resolution.
- **Route receipts** — every AI answer carries a serving receipt: provable
  for Chrome Prompt API and the demo fallback, honestly marked
  `ON-DEVICE·EST` where the Firebase SDK can only estimate serving location.
- **Firebase-compatible server** — HMAC session cookies, Firestore-mirrored
  Prisma persistence, Remote Config, App Check, reCAPTCHA-ready.
- **PWA** — installable, service-worker app-shell cache, offline assets.
- **Android companion** — native Kotlin/Compose app under `android/` with the
  same architecture: Room document store + outbox, Firebase AI Logic, App
  Check (see `android/README.md`).

## Hybrid AI

The browser AI adapter is in `src/lib/hybrid-ai.ts`. The Firebase Web SDK
(`firebase/ai`) is the intended primary inference path. The project also has a
Chrome Prompt API on-device adapter and a clearly identified server-side demo
fallback for environments where Firebase is not configured.

For the Firebase hybrid path, use a supported desktop Chrome version and
Firebase AI Logic Web SDK version documented by Firebase. Firebase's current
web hybrid guide specifies Chrome desktop 139+ for Prompt API on-device
inference and SDK 12.5.0+. Model availability is device/browser dependent; do
not assume every visitor has Gemini Nano installed or eligible.

**Important implementation limitation:** Firebase AI Logic's SDK does not
expose a reliable per-response indicator of whether a `PREFER_ON_DEVICE`
request was served locally or in the cloud in this application's current
adapter. Any source badge or telemetry derived from the requested mode is an
estimate, not authoritative proof of the serving location. Treat it as such
until the SDK exposes a verifiable route receipt or the adapter is revised.

## Firebase products and integration status

| Product | Current project state |
|---|---|
| Firebase AI Logic | Web SDK adapter live in `hybrid-ai.ts`; requires Firebase project configuration; serving receipts marked estimate-vs-verified |
| App Check | Official Web SDK initialization (reCAPTCHA Enterprise / debug flow); requires Firebase Console setup |
| Remote Config | Real Web SDK fetch/activate with cached server/local fallback |
| Authentication | **Real sign-in implemented**: email+password, Google popup, `onAuthStateChanged`; ID tokens verified server-side (RS256 + Google certs) and bound to the AGNI session. Activates with Firebase config; mirror session otherwise |
| Firestore | **Real sync adapter implemented**: writeBatch merge/deletes + auth-scoped pull, selectable per session in the Sync console; requires Firebase config + sign-in; `firestore.rules` included |
| Outbox | **Production-grade**: retries with exponential backoff, dead-letter queue, delete tombstones, deterministic LWW conflict resolution |

Do not describe the Prisma/SQLite mirror as Firestore, or the local API debug
header as a Firebase App Check token. The legacy `/api/app-check` endpoint is
only an internal development guard for legacy AGNI API routes; Firebase AI
Logic uses the official Firebase App Check SDK. Before production, replace the
legacy API guard with verified Firebase App Check tokens (Firebase Admin SDK or
trusted backend verification) and enforce server-side authorization.

## Offline data and synchronization

The browser data engine is implemented in `src/lib/offline/localdb.ts` and
`src/lib/offline/sync.ts`:

- IndexedDB stores documents and the `_outbox` persistently.
- A memory mirror keeps UI reads synchronous after hydration.
- Writes update the local mirror and queue a pending sync operation.
- BroadcastChannel notifies other tabs about changed collections.
- Cached content bundles support previously downloaded learning content.
- When online, the client posts queued operations to `/api/sync` and pulls
  content versions from `/api/bootstrap`.

The current cloud sync destination defaults to the AGNI Next.js API backed by
Prisma and SQLite; switching the backend to **Firestore** in the Sync console
routes the same outbox through the real Firebase cloud (writeBatch merge
writes + deleteDoc) once Firebase is configured and you are signed in.
Conflict handling is deterministic on both backends: last-write-wins on
`updatedAt`, delete tombstones that prevent resurrection, exponential-backoff
retries with a dead-letter queue surfaced in the Sync console.

Remaining for a fully cloud-native deployment: migrate the AGNI API's
relational mirror itself to Firestore server-side, and add automated
multi-device conflict test suites.

## Run locally

Requirements: Node.js 20+ (or a compatible Bun release), and a supported
package manager.

```bash
bun install                 # or npm install
cp .env.example .env
bun run db:generate
bun run db:push
bun run dev                 # http://localhost:3000
```

If using npm, the equivalent commands are `npm install`, `npx prisma generate`,
`npx prisma db push`, and `npm run dev`.

## Firebase setup

1. Create a Firebase project and register the Web app.
2. Enable Firebase AI Logic and choose the Gemini API provider in the Firebase
   Console guided setup.
3. Add the Web app configuration values from `.env.example`.
4. Configure App Check with reCAPTCHA Enterprise and add its site key.
5. For local development, set `NEXT_PUBLIC_APPCHECK_DEBUG=true`, run the app,
   copy the debug token printed in the browser console, and safelist it under
   Firebase Console → App Check → your app → Debug tokens.
6. Configure Remote Config keys used by AGNI. Cached defaults remain available
   when Remote Config cannot be reached.
7. Configure Authentication providers and Firestore rules before wiring those
   services into the app's canonical identity and sync flows.

Never commit a real App Check debug token, service account, API secret, or
production environment file. Debug tokens are for development only. Production
web clients must use an appropriate attestation provider and App Check must be
enforced for Firebase AI Logic.

## Technology stack

- Next.js 16 · React 19 · TypeScript
- Prisma · SQLite · Zustand
- IndexedDB · BroadcastChannel · PWA service worker
- Firebase JavaScript SDK · Firebase AI Logic · App Check · Remote Config
- ts-fsrs (FSRS-6) · Tailwind CSS 4 · shadcn/ui primitives · framer-motion

## Finalization checklist

- [x] Configure-or-fallback code paths for Firebase AI Logic, App Check and
      Remote Config (activates automatically with NEXT_PUBLIC_FIREBASE_*).
- [x] Real Firebase Authentication sign-in + session management, with
      server-side ID-token verification binding the AGNI session cookie.
- [x] Real Firestore sync adapter (client writeBatch/deletes + pull) with
      `firestore.rules`, selectable per session alongside the AGNI API backend.
- [x] Persistent outbox: exponential-backoff retries, dead-letter queue,
      deletion tombstones, deterministic last-write-wins conflict resolution.
- [x] Hybrid AI serving receipts: verified for provable routes, honestly
      marked as estimates where the SDK cannot prove serving location.
- [x] Release: reproducible master zip (fixed epoch, sorted members),
      SHA256SUMS.txt for every member + sidecar hash, Android companion
      included.
- [ ] Run the production build and end-to-end tests on release infrastructure
      (`npm run build` is disabled in the AGNI build sandbox; typecheck, lint
      and dev-server E2E are verified here).
- [ ] Verify hybrid inference on supported Chrome hardware and record only
      serving-source telemetry that can be proven.

Verified in this workspace: dependency install, `tsc --noEmit` typecheck,
ESLint, dev-server render and end-to-end route smoke tests (see
AGNI-FINALIZATION-REPORT.md).

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Registry ground rules: MIT / Apache-2.0 sources may be adapted with
attribution. GPL-3.0, CC BY-NC 4.0, custom-license and unlicensed repos are
linked and referenced only — their code is never incorporated into AGNI.
