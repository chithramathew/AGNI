# Firebase data model

## Paths

```
users/{uid}                        profile: displayName, xp, streak, createdAt, schemaVersion
users/{uid}/progress/{lessonId}    { payload, updatedAt, deviceId, deleted }
users/{uid}/attempts/{attemptId}
users/{uid}/notes/{noteId}
users/{uid}/decks/{deckId}
users/{uid}/cards/{cardId}
users/{uid}/tutorMessages/{messageId}
users/{uid}/sessions/{sessionId}
users/{uid}/usage/{usageId}
users/{uid}/consents/{receiptId}
users/{uid}/opJournal/{opId}       idempotency record (server-only)
doubts/{doubtId}                   community Q&A (server-write only)
doubts/{doubtId}/answers/{id}
leaderboard/{uid}                  public projection: displayName, xp, level
quotas/{uid}_{yyyymmdd}            AI quota (server-only)
ratelimits/{uid}_{epochMinute}     write rate limit (server-only)
```

## Document envelope

Every learner document has the same three wrapper fields plus the payload:

```json
{
  "payload": { "…the contract document…": true },
  "updatedAt": "2026-12-01T10:00:00.000Z",
  "deviceId": "9f2c…",
  "deleted": false,
  "deletedAt": "2026-12-01T10:00:00.000Z"
}
```

Wrapping rather than flattening means a new field in `contracts/schema.json`
never requires a Firestore index or a backfill: the payload is opaque to the
database and typed by the contract.

## Server-authoritative fields

| Field | Written by | Client may write? |
| --- | --- | --- |
| `users/{uid}.xp` | Not synced; local-only until verifiable scoring exists | No (`allow write: if false`) |
| `users/{uid}.streak` | Not synced; local-only until verifiable scoring exists | No |
| `leaderboard/*` | function | No |
| `doubts.authorId`, `upvotes`, `acceptedAnswerId` | callables | No |
| `quotas/*`, `ratelimits/*`, `opJournal/*` | functions | No |

## Indexes

`firebase/firestore.indexes.json` declares the four composite indexes the queries
need (doubts by subject+date, cards by deleted+dueAt, consents by date, usage by
date+route). Everything else is a single-field query served automatically.

## App Check

Enforcement is a console setting for Firestore and Storage, and a per-callable
option (`enforceAppCheck: true`) for Functions. Both are required; the code in
this repository covers the second, and `docs/RELEASE.md` makes the first a release
gate.
