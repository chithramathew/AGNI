# Architecture

## Shape

```
┌──────────────────────────── clients (offline-first) ───────────────────────────┐
│  Android (Kotlin/Compose)      iOS (SwiftUI)           PWA (ES modules)         │
│  ┌───────────────┐             ┌───────────────┐       ┌───────────────┐        │
│  │ :core  (pure) │             │  AgniCore     │       │  js/core      │        │
│  │ FSRS, marking │             │  same maths   │       │  same maths   │        │
│  │ XP, outbox,   │             │  Foundation   │       │  IndexedDB    │        │
│  │ routing,      │             │  only         │       │               │        │
│  │ redaction     │             └───────────────┘       └───────────────┘        │
│  └───────┬───────┘                     │                        │               │
│   Room   │  document store + outbox    │  file store + outbox   │  IDB + outbox │
└──────────┴─────────────────────────────┴────────────────────────┴───────────────┘
                                    │  syncPush / syncPull (callables)
┌───────────────────────────────────▼────────────────────────────────────────────┐
│ Cloud Functions v2 (asia-south1)                                                │
│   syncPush  ownership · idempotency · tombstones · LWW conflicts · XP projection │
│   syncPull  changed documents since cursor                                      │
│   aiTutor   consent check · quota · redaction · model call · usage record        │
│   deleteAccount / exportData   DPDP + GDPR rights                               │
│   postDoubt / answerDoubt / acceptAnswer   community Q&A                        │
└───────────────┬──────────────────────────────┬─────────────────────────────────┘
                │                              │
        Firestore (users/{uid}/…)        App Check (Play Integrity / App Attest)
        Storage (users/{uid}/…)          Remote Config (budgets, limits)
```

## Why a document store instead of a table per entity

Learner data is read as a whole and written per document. A single
`documents(collection, docId, json, updatedAt, deleted, dirty)` table means:

- a new feature needs **no migration** — only a new collection name in the contract;
- the outbox is trivially consistent, because the document and its queued write
  commit in one transaction (Android) or one atomic file write (iOS);
- the same JSON payload is what the server stores, so a bug cannot be "the client
  and server disagree about the shape" — that is caught by `verify_contracts.py`.

The cost is that queries happen in memory. At the scale of one learner's notes,
cards and progress (hundreds to low thousands of documents) that is the right
trade. The bundled catalogue is immutable and read straight from assets.

## The three planes

**1. Local plane — always available.** Curriculum assets, documents, outbox,
consent receipts. Every write lands here first. Nothing in this plane can fail
because of the network.

**2. Sync plane — optional.** The outbox drains through `syncPush` when the
learner is signed in and online. Retry with exponential backoff, dead-lettering
after 8 attempts, tombstones that survive pulls, deterministic conflict
resolution identical on client and server.

**3. AI plane — optional and explicit.** Four modes (local only, prefer local,
prefer cloud, cloud only). The router refuses cloud calls without consent and
falls back to the offline library rather than failing. Every answer carries a
receipt; the UI shows `EST` where the platform cannot prove the serving location.

## Server-authoritative values

XP, streaks and leaderboard position are computed server-side from documents the
client cannot forge: `sessions` carry `xpEarned` (clamped to 0–200), `attempts`
are counted, `progress` completions are counted. A client can still cheat *its own*
local view — it owns that data — but the leaderboard and certificates read the
server projection.

## Failure behaviour

| Failure | Behaviour |
| --- | --- |
| No network | Everything local keeps working; sync waits; AI uses local/library |
| Firebase not configured | App runs offline-only; sync and cloud AI disabled with a clear reason |
| App Check rejected | Callables fail closed; the client shows "could not verify this app" |
| Outbox op rejected by server | Marked `rejected`, retried with backoff, visible in the sync console |
| Conflict | Last-write-wins on `updatedAt`, tie-broken by device id then op id |
| Model unavailable | Falls through the routing chain to the offline library |
| Crash mid-write | Atomic write means the previous document survives; the op is replayed |

## Deliberate non-goals

- **No offline write of community content.** Doubts and answers require a
  connection, because moderation and attribution require a server round trip.
  The UI says so instead of queueing a post that might never appear.
- **No end-to-end encrypted sync.** It would make the tutor unable to read a
  learner's own notes and would break server-side XP. Documented as a known
  limitation in `docs/THREAT_MODEL.md` rather than implied by silence.
- **No cross-platform UI framework.** The two native apps share algorithms and
  data, not rendering: the offline guarantees depend on platform storage.
