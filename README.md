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

## Current status — Preview

The root application and mobile workspace have passed prior branch CI builds; the combined release must pass fresh checks. The target Firebase project is `agni-f6867`. Live project access, App Check enforcement, all authentication providers, device inference, multi-device conflict testing and public full-stack rollout remain unverified. Do not use for sensitive production workloads yet.

[![Release gate](https://github.com/chithramathew/AGNI/actions/workflows/ci.yml/badge.svg)](https://github.com/chithramathew/AGNI/actions/workflows/ci.yml) [![Mobile workspace](https://github.com/chithramathew/AGNI/actions/workflows/mobile-source.yml/badge.svg)](https://github.com/chithramathew/AGNI/actions/workflows/mobile-source.yml)

[Static project preview](https://chithramathew.github.io/AGNI/) (not the full-stack service; availability not verified here). See [release checklist](docs/RELEASE_CHECKLIST.md), [security](SECURITY.md) and [contributing](CONTRIBUTING.md).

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

## Firebase AI Logic and hybrid AI

The browser integration uses the Firebase AI Logic Web SDK (`firebase/ai`). When Firebase is configured, AGNI can request an inference mode such as `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE`, or `PREFER_IN_CLOUD`. A Chrome built-in AI path and a clearly labelled server fallback are also present. Model availability and the request route depend on browser support, device eligibility, network, and Firebase configuration.

The SDK does not provide a definitive per-response indicator for whether a `PREFER_ON_DEVICE` request was served locally or in the cloud. AGNI marks that route attribution as an estimate rather than presenting the requested mode as proof.

The core request path in [`src/lib/hybrid-ai.ts`](src/lib/hybrid-ai.ts) is:

```ts
const ai = getAgnI();
if (!ai) return null;

const model = getFirebaseModel(ai, systemInstruction, temperature, mode);
const contents = toFirebaseContents(messages);
const result = await model.generateContent({ contents, systemInstruction });
```

The Firebase client bootstrap in [`src/lib/firebase-app.ts`](src/lib/firebase-app.ts) initializes the configured app and exposes Firebase AI Logic, Authentication, Firestore, App Check, and Remote Config accessors. Firebase AI Logic uses `GoogleAIBackend`; App Check initialization is attempted before the AI client is created.

### Firebase integration status

| Service | Implemented path | Demo verification |
| --- | --- | --- |
| Firebase AI Logic | Web SDK model adapter and `generateContent` request | Not verified live; no Firebase project configuration was available |
| Firebase Authentication | Firebase Auth client and session integration paths | Not verified with a Firebase account |
| App Check | Official SDK path for reCAPTCHA Enterprise and development debug mode | Not verified; no site key or registered project was available |
| Cloud Firestore | Auth-scoped client sync adapter and security rules | Not verified; no Firebase-authenticated session was available |
| Remote Config | SDK initialization and `fetchAndActivate`, with local/server defaults | Not verified against a Firebase project |

See [`HYBRID_AI_IMPLEMENTATION.md`](HYBRID_AI_IMPLEMENTATION.md) and [`docs/TECHNICAL-VERIFICATION.md`](docs/TECHNICAL-VERIFICATION.md) for implementation details and the limits of the recorded run.

## Architecture

```text
                       AGNI learning application
                                   │
                  ┌────────────────┴────────────────┐
                  │                                 │
         Local learning data                 Hybrid AI adapter
      IndexedDB · cached content        ┌──────────┼───────────┐
         queued sync work               │          │           │
                                 Firebase AI   Chrome built-in  Clearly labelled
                                 Logic SDK      AI, if available  server fallback
                                     │
                           on-device preference or
                              configured cloud path
```

Local persistence and cloud inference are separate concerns: offline-capable app workflows do not imply that AI inference is available offline. AGNI also includes an AGNI API backed by Prisma/SQLite; that mirror is not Firebase Firestore.

## Technology

- Next.js 16, React 19, and TypeScript
- Prisma and SQLite for the AGNI API persistence path
- IndexedDB and a queued synchronization outbox
- Firebase JavaScript SDK: AI Logic, Authentication, App Check, Firestore, and Remote Config
- Tailwind CSS, Zustand, and a progressive web app shell
- Android companion under [`android/`](android/)
- Shared-contract offline-first Android, iOS, and PWA workspace under [`mobile/`](mobile/)

See [`package.json`](package.json) and the platform documentation for exact versions and setup.

## Run locally

Requirements: Node.js 24 and Bun 1.4.5 (the CI toolchain).

```bash
bun install --frozen-lockfile
cp .env.example .env
bun run db:generate
bun run db:push
bun run dev
```

Open <http://localhost:3000>. If using SQLite, check that `DATABASE_URL` in `.env` points to a writable local database path. The example environment file contains placeholders only.

## Configure Firebase

1. Use the existing Firebase project `agni-f6867` and register or reuse the web app.
2. Enable Firebase AI Logic and select a supported provider in the Firebase console.
3. Set the `NEXT_PUBLIC_FIREBASE_*` values from your registered web app in local environment configuration.
4. Configure the Authentication providers and App Check provider required by your deployment.
5. Review and deploy `firestore.rules` before using Firestore sync.
6. Add and publish the Remote Config parameters used by the app if you need remotely managed defaults.

Never commit a production `.env`, service account key, private token, or App Check debug token. Client configuration and project provisioning do not prove that a model request or Firebase product operation succeeds; verify each service in the intended Firebase project.

## Offline-first mobile workspace

[`mobile/`](mobile/README.md) contains an additional, self-contained Android
(Compose), iOS (SwiftUI), and installable PWA implementation. It shares its
curriculum and algorithm contract across the clients and includes a Firebase
Functions backend and a Firestore rules smoke test. The root Next.js app remains
the main web application; the mobile PWA is a separate client and does not yet
share the root app's sign-in or Firestore-sync adapter.

Start with [`mobile/README.md`](mobile/README.md) and its
[`feature parity report`](mobile/docs/FEATURE_PARITY.md). Offline learning works
without Firebase configuration. Cloud sync and cloud AI require the mobile apps
to be registered against the intended Firebase project and configured in the
console. The mobile implementation does not yet include phone sign-in or Google
sign-in on iOS.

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

## Verification

Run `bun run typecheck`, `bun run lint`, `bun run test`, `bun run test:coverage` and `bun run build`. Coverage currently measures the shared mobile/PWA JavaScript algorithm suite, not the entire Next.js application. CI runs separate database and native build gates. The full Next.js service requires App Hosting or a Node server; GitHub Pages serves static content only.

## License

The root application is distributed under the [MIT License](LICENSE). The
separate offline-first mobile workspace is licensed under Apache-2.0; see
[`mobile/LICENSE`](mobile/LICENSE) and [`mobile/NOTICE`](mobile/NOTICE).

## Links

- [Source repository](https://github.com/chithramathew/AGNI)
- [Firebase AI Logic documentation](https://firebase.google.com/docs/ai-logic)
- [Firebase documentation](https://firebase.google.com/docs)
- [Three-minute AGNI demo](https://youtu.be/D10UsWjCdRs)
