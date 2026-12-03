# 🔥 AGNI — Open Source Learning Intelligence

<p align="center">
  <img src="docs/assets/agni-banner.jpg" alt="AGNI — Open Source Learning Intelligence" width="100%" />
</p>

<p align="center"><strong>Learn intelligently. Teach creatively. Build without boundaries.</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-orange?style=for-the-badge" alt="MIT License" />
  <img src="https://img.shields.io/badge/AI-Firebase%20AI%20Logic-blue?style=for-the-badge" alt="Firebase AI Logic integration" />
  <img src="https://img.shields.io/badge/Architecture-Hybrid%20AI-purple?style=for-the-badge" alt="Hybrid AI architecture" />
  <img src="https://img.shields.io/badge/Approach-Offline--First-green?style=for-the-badge" alt="Offline-first" />
</p>

<p align="center">
  <a href="https://github.com/chithramathew/AGNI">GitHub repository</a> ·
  <a href="https://firebase.google.com/docs/ai-logic">Firebase AI Logic</a> ·
  <a href="https://firebase.google.com/docs">Firebase documentation</a>
</p>

AGNI (*fire* in Sanskrit) is an open-source teaching and learning platform built around an offline-first product experience and a hybrid AI architecture. It brings together a tutor, notes, flashcards, quizzes, classroom tools, progress tracking, and optional Firebase services.

> **Demo status:** The recorded walkthrough shows the real AGNI application. The recording environment had no Firebase project configuration and no installed on-device model. A tutor prompt returned the app’s offline-service fallback; successful live Firebase inference, Firebase sign-in, App Check attestation, Firestore operations, and Remote Config activation were **not verified** in this demo.

## Demo

[![Watch the AGNI Firebase AI Logic integration demo](docs/assets/agni-youtube-thumbnail.jpg)](https://youtu.be/D10UsWjCdRs)

The thumbnail is also available as a [YouTube upload asset](docs/assets/agni-youtube-thumbnail.jpg). The dashboard image below is a genuine capture from the running app, not a mockup.

![AGNI dashboard from the recorded application](docs/assets/agni-dashboard.png)

## What AGNI includes

### Learn

- Lessons, quizzes, flashcards, notes, and a personal tutor.
- A Doubts Board for learner questions and explanations.
- Search across learning content and curated sources.
- Local learning workflows designed to remain useful without a connection.

### Teach

- Courses, lessons, assignments, submissions, and grading.
- Live teaching rooms, lesson planning, and a canvas whiteboard.

### Grow and discover

- Progress, streaks, XP, badges, and learning activity views.
- A library, curated open-education sources, and a verified project registry.
- A sync console for inspecting queued work and choosing the configured sync backend.

Feature availability depends on the current implementation, local environment, and any required service configuration. Firebase and on-device AI features are optional; their presence in the code does not mean a deployment is configured or that a particular model is available.

## Pages and deep links

Every learning view has a direct URL. App navigation, browser back/forward, and
refreshes keep the selected view in sync with the URL. Dynamic IDs use the
same IDs as the offline course catalog.

| View | Route |
| --- | --- |
| Dashboard | `/` or `/dashboard` |
| Library | `/library` |
| Course | `/course/:courseId` |
| Lesson | `/lesson/:lessonId` |
| Lesson exploration | `/exploration/:lessonId` |
| Quiz | `/quiz/:quizId` |
| Quiz Arena | `/quiz-arena` |
| Tutor | `/tutor` or `/tutor/:lessonId` |
| Notes and flashcards | `/notes`, `/flashcards` |
| Summarizer | `/summarizer` |
| Classroom and live rooms | `/classroom`, `/classes` |
| Studio and whiteboard | `/studio`, `/whiteboard` |
| Sources and doubts | `/sources`, `/doubts` |
| Search and leaderboard | `/search`, `/leaderboard` |
| Progress and profile | `/progress`, `/profile` |
| Sync and settings | `/sync`, `/settings` |

The server API remains under `/api/*`; these page routes use a validated
catch-all page handler, while each API route keeps its existing handler.
Account-backed screens continue to require sign-in; offline learning routes
remain available in guest mode.

## Firebase AI Logic and hybrid AI

The browser uses **WebLLM + Gemma 2 2B** for local inference. Gemma is Google's open model family; it is not Gemini. A learner must choose **Prepare local Gemma** in AI Tutor before model files are downloaded. The model is cached in the browser when storage permits and can then run without sending prompts to a server. This path requires WebGPU and compatible GPU memory.

Cloud Gemini requests use Firebase AI Logic (`firebase/ai`) and the configured model (default `gemini-4-hydrogen`). They are made only in the learner's selected Hybrid, Cloud-first, or Cloud mode. The fresh-install default is Local only. Firebase AI Logic is initialized with limited-use App Check tokens for replay protection.

The native apps have separate local runtimes: Android can use Firebase AI Logic on-device inference on eligible devices, and iOS can use Apple Foundation Models where available. These are distinct from browser WebLLM; a browser WebGPU model does not run inside a native app automatically.

The core policy-aware request path in [`src/lib/hybrid-ai.ts`](src/lib/hybrid-ai.ts) delegates to a local or cloud engine based on the saved learner choice. Local-only mode refuses to call cloud services when the model is unavailable. Cloud-enabled modes carry an App Check token to AGNI's server fallback.

### Firebase integration status

| Service | Implemented path | Demo verification |
| --- | --- | --- |
| Firebase AI Logic | Web and native SDK adapters, limited-use App Check tokens; browser-local WebLLM is separate | Cloud calls not verified against a configured project |
| Firebase Authentication | Web/native sign-in code paths | Not verified with a Firebase account |
| App Check | Web reCAPTCHA Enterprise path; Android debug/Play Integrity; iOS debug/App Attest; limited-use AI Logic tokens | Provider registration and enforcement depend on the target project |
| Cloud Firestore | Auth-scoped web sync, owner rules, chat consent marker | Not verified with a Firebase-authenticated session |
| Remote Config | SDK initialization and `fetchAndActivate`, with local defaults | Not verified against a Firebase project |
| Cloud Storage, Cloud Functions, Realtime Database, SQL Connect, Extensions, Phone Auth | Not connected in this codebase; see mobile readiness matrix | Requires product-specific project configuration and an approved data model |

See [`HYBRID_AI_IMPLEMENTATION.md`](HYBRID_AI_IMPLEMENTATION.md), [`docs/TECHNICAL-VERIFICATION.md`](docs/TECHNICAL-VERIFICATION.md), and [`docs/FIREBASE-AND-MOBILE-READINESS.md`](docs/FIREBASE-AND-MOBILE-READINESS.md) for implementation details and limits.

## Architecture

```text
                       AGNI learning application
                                   │
                  ┌────────────────┴────────────────┐
                  │                                 │
         Local learning data                 Privacy-aware AI
      IndexedDB · cached lessons            ┌──────────┴───────────┐
      queued writes · Room                  │                      │
                                     WebLLM Gemma local    Firebase AI Logic
                                     WebGPU, prompt stays   Gemini cloud with
                                     on this browser       explicit AI mode
                  │
       Optional account sync (opt-in per data type)
            Firebase Auth → Firestore
```

Local persistence, account sync, and AI inference are separate choices. AGNI also includes an AGNI API backed by Prisma/SQLite; that mirror is not Firebase Firestore.

## Technology

- Next.js 16, React 19, and TypeScript
- Prisma and SQLite for the AGNI API persistence path
- IndexedDB and a queued synchronization outbox
- Firebase JavaScript SDK: AI Logic, Authentication, App Check, Firestore, and Remote Config
- Tailwind CSS, Zustand, and a progressive web app shell
- Android companion under [`android/`](android/)
- iOS Swift package/source under [`ios/`](ios/)

See [`package.json`](package.json) and the platform documentation for exact versions and setup.

## Run locally

Requirements: Node.js 20 or newer and npm, pnpm, or Bun.

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run dev
```

Open <http://localhost:3000>. If using SQLite, check that `DATABASE_URL` in `.env` points to a writable local database path. The example environment file contains placeholders only.

## Verify and package a release

`npm test` starts the built production server on port 3099 and checks the anonymous AI, sync, and Remote Config guards, App Check project-claim matching, sync payload validation, Studio attachment redaction, and that the source ZIP is not served from `public/`. Run `npm run build` first when running the tests directly.

Run `./scripts/final-gate.sh` to execute typecheck, lint, production build, regression tests, and deterministic ZIP packaging. It writes `dist/agni-master.zip` and a SHA-256 sidecar; use `python3 scripts/verify-release.py dist/agni-master.zip` to recheck the embedded manifest. The release archive is not stored under `public/`.

The database-backed rate limiter shares atomic counters across instances that use the same database. Deploy the added table before relying on persistence: SQLite installs can run `npx prisma db push`; PostgreSQL installs should apply the migration with `npm run db:deploy:postgres`. If the database/table is unavailable, the service falls back to per-process memory limits.

After deployment, `./scripts/verify-live.sh https://your-domain.example` checks unauthenticated perimeter responses and confirms the source ZIP is not returned as a download. Firebase Console App Check metrics and enforcement remain a separate operator verification step.

## Configure Firebase

The current `agni-f6867` web setup and live deployment checks are recorded in
[`docs/DEPLOYMENT-STATUS.md`](docs/DEPLOYMENT-STATUS.md). The remaining web Auth
setup is the Google OAuth support contact; the sign-in UI keeps that option
hidden until it is configured.

1. Select a Firebase project and register each target app (web, Android, and iOS).
2. Enable Firebase AI Logic and select a supported provider in the Firebase console.
3. Set the `NEXT_PUBLIC_FIREBASE_*` values from your registered web app in local environment configuration.
4. Configure the Authentication providers and App Check provider required by your deployment.
5. Review and deploy `firestore.rules` before using Firestore sync.
6. Add and publish the Remote Config parameters used by the app if you need remotely managed defaults.
7. Follow [`docs/FIREBASE-AND-MOBILE-READINESS.md`](docs/FIREBASE-AND-MOBILE-READINESS.md) before provisioning optional backend products.

Never commit a production `.env`, service account key, private token, or App Check debug token. Client configuration and project provisioning do not prove that a model request or Firebase product operation succeeds; verify each service in the intended Firebase project.

## Security and known limits

- Firebase services require project configuration and console-side setup.
- The local Prisma/SQLite API is a separate persistence path from Firestore.
- Firebase AI Logic serving location may be estimated where the SDK does not expose a verifiable per-request route.
- App Check protections require correct provider setup and enforcement in Firebase Console.
- Production deployment, supported-device on-device inference, and multi-device sync should be validated in the target environment.

## Contributing

Contributions from developers, educators, learners, and researchers are welcome.

1. Fork the repository and create a feature branch.
2. Make a focused change and add or update relevant checks.
3. Run the checks for the area you changed.
4. Open a pull request with a clear description and verification notes.

## License

AGNI is distributed under the [MIT License](LICENSE).

## Links

- [Source repository](https://github.com/chithramathew/AGNI)
- [Firebase AI Logic documentation](https://firebase.google.com/docs/ai-logic)
- [Firebase documentation](https://firebase.google.com/docs)
- [Three-minute AGNI demo](https://youtu.be/D10UsWjCdRs)
