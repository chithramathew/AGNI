# AGNI release gate checklist

Status: preview. No GitHub release has been published. A clean local audit was run against the current `main` snapshot on 2026-12-01.

| Gate | Evidence / status |
|---|---|
| Root web typecheck | Passed locally after generating the Prisma client |
| Root web lint | Passed locally with zero warnings |
| Root web tests | 9/9 shared learning-core tests passed |
| Root production build | Passed locally; Next.js built the web routes and standalone output |
| Root dependency audit | `npm audit --audit-level=high` reports zero vulnerabilities after refreshing the lockfile |
| Mobile contract and static checks | 785 contract checks and 467 static checks passed |
| Mobile web core | 9/9 shared learning-core tests passed |
| Mobile functions | Typecheck passed; 8/8 tests passed; production dependency audit reported zero vulnerabilities |
| Android build/tests | Must pass in the `AGNI Mobile Workspace` workflow before release |
| iOS build/tests | Must pass in the `AGNI Mobile Workspace` workflow; local XCTest is unavailable in the current toolchain |
| Firestore/Storage rules emulator | Must pass in CI with Java 21; this workstation currently has Java 17 |
| GitHub Actions | Root web jobs now use `npm ci`, matching the lockfile maintained by Dependabot; the checksum check is retained for source changes and skipped for Dependabot PRs. Fresh PR checks are pending. |
| Firebase live services | Not proven by local build checks. Confirm real authentication, Firestore sync, AI Logic, App Check enforcement, and Remote Config separately. |
| Hosting | Oracle full-stack endpoint and health endpoint returned HTTP 200. GitHub Pages returns HTTP 200 for a separate static offline demo; it is not the Next.js backend. |

## Before tagging a preview

- Verify the root and mobile workflows pass on the exact commit to be tagged.
- Confirm all changes to hashed source files refresh `SHA256SUMS.txt`.
- Inspect workflow artifacts and confirm no secrets were included.
- Publish as a clearly labelled preview while live Firebase and physical-device checks remain incomplete.

## Before public full-stack rollout

- Read the Firebase agent skills and confirm project access and billing approval.
- Verify registered apps, authentication providers, and App Check enforcement in Firebase Console.
- Apply reviewed PostgreSQL migrations to staging; do not use destructive schema pushes.
- Run Firestore rules tests and multi-device conflict/recovery tests.
- Verify live cloud inference, privacy/consent behavior, supported physical devices, and rollback.
- Use Firebase App Hosting or the maintained Oracle deployment for Next.js SSR and APIs; GitHub Pages serves only static content.
