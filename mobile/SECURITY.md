# Security

## Reporting

security@agni.dev. Please do not open a public issue for a vulnerability. We aim
to acknowledge within 72 hours and to ship a fix or mitigation within 30 days for
high-severity findings.

## Controls implemented here

| Area | Control |
| --- | --- |
| App integrity | App Check enforced on every callable (`enforceAppCheck: true`); Play Integrity in release, App Attest on iOS, debug provider only in debug builds |
| Identity | Firebase Auth (email+password, Sign in with Apple on iOS, Google on Android, anonymous guest). No password is ever stored or logged by AGNI |
| Authorisation | Documents live under `users/{uid}`; rules require `request.auth.uid == uid`; server-only collections (`quotas`, `ratelimits`, `opJournal`) are write-denied to clients |
| Input validation | Zod schemas, `.strict()` (unknown keys rejected), id regex, payload and batch size caps, prompt length cap |
| Abuse | Per-learner write rate limit (120/min), AI quota per UTC day, 2s AI cooldown, `maxInstances` cap |
| Injection | No SQL, no shell; Firestore paths are built from validated ids only |
| Secrets | Nothing in the repository. Model key lives in Secret Manager (`GEMINI_API_KEY`); Firebase config is injected per build |
| Transport | TLS only, enforced by Firebase SDKs |
| PII | Redaction on device and again server-side; logs never contain prompt text |
| Data rights | Server-side erasure covering documents, Storage and the Auth record |
| Supply chain | Pinned dependency catalog, `npm ci`, no postinstall scripts relied on |

## What is deliberately not claimed

- **No end-to-end encryption of synced documents.** Firestore at rest is
  encrypted by Google, but AGNI's own backend can read document payloads. This is
  required for server-side XP and for the tutor to use a learner's own notes.
- **No certificate pinning.** Pinning Firebase endpoints breaks on rotation and
  is a common source of outages; the trust anchor is the platform store.
- **No jailbreak/root attestation.** Play Integrity and App Attest cover the
  realistic abuse cases; a determined attacker with a rooted device can still
  tamper with the local database, which only affects their own data.
- **No WAF.** The attack surface is callables behind App Check with schema
  validation; a WAF would add cost without changing that.

## Threat model

See [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) for the enumerated threats,
likelihood, impact and the mitigation that covers each one.

## Release security checklist

1. App Check enforced in the Firebase console for Firestore, Storage and Functions.
2. Firestore and Storage rules deployed from this repository (never edited in the console).
3. `GEMINI_API_KEY` set in Secret Manager with the model API restricted to the
   project's key.
4. Android API key restricted to `dev.agni.learn` + the release SHA-256.
5. iOS bundle id and team id match the Firebase app registration.
6. ProGuard/R8 enabled on release; mapping file uploaded to Play.
7. `google-services.json` / `GoogleService-Info.plist` verified against the
   release project, not a development one.
