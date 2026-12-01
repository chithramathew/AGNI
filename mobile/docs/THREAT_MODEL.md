# Threat model

Scope: the mobile clients, the Cloud Functions backend, Firestore/Storage rules,
and the AI gateway. Assets are learner content (notes, answers), the account,
XP/certificate integrity, and the learner's privacy.

Rating: **L**ikelihood × **I**mpact, each 1–5, score = L×I. Anything ≥ 12 must
have a shipped mitigation.

| # | Threat | L | I | Score | Mitigation | Residual |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | Stolen device reads local notes | 3 | 4 | 12 | OS-level device encryption; no backup of the database (`allowBackup=false`, extraction rules exclude DB) | Unlocked device exposes data; acceptable for a study app |
| T2 | Attacker replays API calls from a script | 4 | 3 | 12 | App Check on every callable; per-learner write rate limit; per-learner AI quota; `maxInstances` cap | An attacker with a valid attested app can still consume their own quota |
| T3 | One learner reads another's documents | 2 | 5 | 10 | Path scoping `users/{uid}`; rules require `request.auth.uid == uid`; callables derive uid from the token, never from the request body | A rules regression would be catastrophic — covered by `verify_contracts.py` rules assertions and CI rules tests |
| T4 | Client forges XP / certificates | 4 | 3 | 12 | XP and completions projected server-side from `sessions`/`attempts`/`progress`; `xpEarned` clamped 0–200; profile writes denied to clients | A client can still inflate its own local XP display; leaderboard reads the server projection |
| T5 | PII leaks into a cloud prompt | 3 | 4 | 12 | Redaction on device **and** in the gateway; `verify_contracts.py` compares rule order across all four implementations | Novel PII formats (e.g. a passport number) are not covered |
| T6 | Consent withdrawn but data still sent | 3 | 5 | 15 | Router refuses cloud without `cloud_ai`; gateway re-checks the latest consent receipt and rejects; queue purged on withdrawal | A stale client version could keep sending until it is updated — `min_supported_version` forces upgrade |
| T7 | Deleted account data lingers | 2 | 5 | 10 | Erasure walks every subcollection recursively, detaches community posts, deletes Storage prefix, then the Auth record | Backups retain data until their retention window expires — documented in the privacy notice |
| T8 | Malicious community content (phishing, abuse) | 3 | 3 | 9 | Server-only writes with attribution, rate limits, reporting collection, 3-report auto-hide, accepted-answer chosen only by the asker | No automated NLP moderation |
| T9 | Prompt injection via a note or lesson | 3 | 2 | 6 | System prompt constrains scope; tool use is not exposed to the model; output is rendered as text, never HTML | Model may still be steered; it cannot act |
| T10 | Dependency compromise (npm / Maven / SPM) | 3 | 4 | 12 | Pinned catalog, `npm ci` with lockfile, no postinstall reliance, Dependabot-ready | No SBOM signing yet |
| T11 | Signing key compromise | 1 | 5 | 5 | Keys live in CI secrets, never in the repo; `verify_contracts.py` fails on key-shaped strings | Rotation runbook is manual (`docs/RELEASE.md`) |
| T12 | Local database tampering on a rooted device | 3 | 2 | 6 | Out of scope by design: tampering affects only that learner's own data | Server projection still protects the leaderboard |
| T13 | Denial of wallet (AI quota abuse) | 3 | 4 | 12 | Per-learner daily quota in a transaction, 2s cooldown, Remote Config budget, `maxInstances` | A botnet with many accounts could still cost money; budget alerts required |
| T14 | Model outage | 4 | 2 | 8 | Routing falls through to the offline library; the UI says why | Cloud answers unavailable during an outage |
| T15 | Clock skew breaks conflict resolution | 2 | 3 | 6 | `updatedAt` is client-generated but tie-broken by device id and op id; the server records its own `opJournal` timestamp | A client with a wildly wrong clock can win a conflict once |

## Not defended against, on purpose

- **A determined attacker with the device unlocked.** Local data is protected by
  the OS, not by an app-level PIN.
- **Server-side confidentiality from the operator.** Documents are readable by
  the backend, which is what makes server XP and tutor context possible.
- **Traffic analysis.** Requests are TLS; their timing and size are visible to
  the network.

## Review triggers

Re-run this model when any of these change: a new Firebase product is added, a
new collection is writable by clients, a new sub-processor is introduced, the
app starts targeting minors, or end-to-end encryption is proposed.
