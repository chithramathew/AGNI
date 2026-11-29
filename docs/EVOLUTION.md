# AGNI — Offline-First Hybrid Learning OS

## Architecture decisions

Preserve Next.js 16, React 19, TypeScript, Prisma/SQLite, Firebase AI Logic PREFER_ON_DEVICE and FSRS-6. Keep the standalone education SPA as a separate module while evolving shared data and authentication. The supplied Huly Platform archive is an architectural reference only (EPL-2.0; archive README reports frozen maintenance status). AGNI retains its original Apache-2.0 license.

## Local implementation checkpoint (not yet imported into this repository)

- Verified Firebase ID-token login with Google sign-in, expiring signed sessions, randomized nonces and production secret requirements.
- Unknown hybrid execution provenance instead of guessing from latency; provider and data-transfer metadata.
- Unverified progress submissions no longer award XP.
- Service worker caches the standalone education module.
- Initial IndexedDB repository with atomic document and outbox writes, partition keys and revision metadata. UI and real remote synchronization are not yet implemented.

## Verification

Local source package: AGNI-evolution-phase-01.zip. TypeScript syntax checks passed (109 TS/TSX files), standalone repository type check passed, two session tests passed, service-worker and education JavaScript syntax passed. Local browser test blocked by browser policy. Full build and live Firebase integration have not been tested.

## Next phases

1. Import the consolidated source into a development branch and run full build and authentication tests.
2. Complete session revocation, authorization and production App Check configuration.
3. Integrate IndexedDB with notes, course content, assessments and reviews.
4. Implement authenticated synchronization with idempotency, revision conflicts, retry and recovery.
5. Add provider-independent AI routing and explicit privacy permissions.
6. Expand educator, learner and institutional workflows, self-hosting and regression tests.

## Release gate

This documentation is not a production release. Do not deploy before full dependency, build, security, migration and offline/reconnect testing. No full application source is claimed to be present in this commit.
