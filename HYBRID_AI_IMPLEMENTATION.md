# AGNI hybrid AI and Firebase integration notes

## What is implemented in this source tree

- `src/lib/hybrid-ai.ts`: hybrid inference adapter, Chrome Prompt API path,
  Firebase AI Logic path, and explicit fallback behavior.
- `src/lib/firebase-app.ts`: Firebase app bootstrap, App Check initialization,
  AI Logic, Authentication, Firestore, and Remote Config SDK accessors.
- `src/lib/remote-config.ts`: Firebase Remote Config fetch/activate with the
  existing cached local/server fallback.
- `src/lib/offline/localdb.ts`: IndexedDB document store and persistent outbox.
- `src/lib/offline/sync.ts`: reconnect-driven sync against AGNI `/api/sync`.

## Required configuration

See `.env.example`. Firebase App Check requires the reCAPTCHA Enterprise site
key and Firebase Console configuration. In local development, enable the
official Firebase App Check debug provider with
`NEXT_PUBLIC_APPCHECK_DEBUG=true`; safelist the generated token in the console.
Never publish a debug token.

## Explicitly not claimed as complete

- Firebase Authentication is not yet the authoritative app login/session.
- Firestore is not yet the canonical sync store; current sync writes to Prisma /
  SQLite through the AGNI API.
- The old `/api/app-check` endpoint is an internal legacy API guard, not a
  Firebase-issued App Check token. Do not use it for Firebase product calls.
- Hybrid request-mode selection is not proof of which model actually served a
  response. Do not claim a local inference event solely from PREFER_ON_DEVICE.
- Outbox deletes/tombstones and multi-device conflict resolution need work.
- No production build or device/browser validation is asserted by this note.
