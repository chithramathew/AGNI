# Security Policy

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories on `chithramathew/AGNI` rather than opening a public issue.

## Security Controls in This Codebase
- **Authentication:** Firebase ID tokens verified server-side; `AGNI_SESSION_SECRET` (>= 32 chars, no hardcoded fallback) signs `HttpOnly`, `SameSite=Lax`, expiring cookies with persistent `RevokedSession` storage.
- **Sync Authorization:** `/api/sync` requires an authenticated session, validates payloads with Zod, and executes ownership checks and mutations inside `db.$transaction`.
- **Firestore Rules:** Owner-scoped reads/writes with immutable `ownerUid`, field-count/type checks, append-only `attempts`, and `consentToCloudSync == true` on `chats`.
- **App Check:** Firebase App Check JWKS verification on server AI routes; Play Integrity (Android), App Attest (iOS/macOS), and reCAPTCHA Enterprise (Web).
