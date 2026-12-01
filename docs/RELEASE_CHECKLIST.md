# AGNI release gate checklist

Status: preview; production release not certified.

| Gate | Evidence / status |
|---|---|
| Prior V9 CI | [Seven jobs passed](https://github.com/chithramathew/AGNI/actions/runs/46446428503) |
| Mobile workspace | [PR #4](https://github.com/chithramathew/AGNI/pull/4) merged after successful branch workflows |
| Combined revision | Fresh CI required |
| Firebase Web auth | Email/password, Google and phone code paths present; live providers not verified |
| Mobile auth | See mobile/docs/FINAL_READINESS_AUDIT.md; parity incomplete |
| Mirror auth | Server rejects in production; runtime regression test required |
| Sync | Session binding and ownership checks present; collection payload schemas, consent, rate limiting, authoritative assessment and multi-device tests require review |
| Live Firebase | Blocked by project access; target agni-f6867 |
| App Check | Console enforcement not verified |
| Hybrid inference | Device eligibility and live fallback require verification |
| Deployment | Full-stack staging and rollback not verified |

## Before tagging

- Run frozen install, typecheck, lint, tests, coverage and both database builds.
- Refresh source checksums using `python3 scripts/update-checksums.py`.
- Verify all CI jobs on the exact release commit; inspect artifacts.
- Publish only a clearly labelled preview until live security and deployment gates pass.

## Before public full-stack rollout

- Read official Firebase agent skills; confirm project access and billing approval.
- Verify existing app registrations, provider settings and App Check enforcement.
- Apply reviewed PostgreSQL migrations to staging; do not use destructive schema pushes.
- Run Firestore rules tests and multi-device conflict/recovery tests.
- Verify live cloud inference, strict privacy, supported physical devices and rollback.
- GitHub Pages is static only; use App Hosting for Next.js SSR and APIs.
