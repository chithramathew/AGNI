# Sync protocol

## Write path

```
UI action
  → repository.write(collection, docId, payload)
      → document + outbox entry committed in ONE transaction
          → (online + signed in) outbox drains on the next tick / worker / app foreground
              → syncPush(callable) applies ops in order, returns a status per op
                  → applied / stale_ignored / conflict_server_won / tombstoned: op removed
                  → rejected: op kept, retried with backoff, shown in the sync console
```

A write never waits for the network. The document is readable immediately after
the transaction commits.

## Operation

```json
{
  "opId": "uuid",
  "collection": "notes",
  "docId": "uuid",
  "kind": "set",
  "payload": { "...": "the document", "updatedAt": "2026-12-01T10:00:00.000Z" },
  "baseUpdatedAt": "2026-12-01T10:00:00.000Z",
  "deviceId": "uuid",
  "createdAt": "2026-12-01T10:00:00.000Z"
}
```

`kind: "delete"` carries no payload and leaves a tombstone server-side:
`{ deleted: true, deletedAt: <updatedAt> }`.

## Statuses

| Status | Meaning | Client action |
| --- | --- | --- |
| `applied` | Written | Remove op, mark document clean |
| `stale_ignored` | A delete arrived for an already-deleted document | Remove op |
| `conflict_server_won` | Server copy is newer | Remove op, adopt server document on the next pull |
| `tombstoned` | Document was deleted after this write | Remove op, keep it deleted locally |
| `rejected` | Schema, size, ownership or device mismatch | Keep op, retry with backoff, surface in console |

## Backoff and dead letters

```
delaySeconds(tries) = min(20 × 2^(tries−1), 600)
dead after 8 tries
```

Dead ops are never dropped silently: the sync console lists them with a manual
retry that resets the counter.

## Read path

`syncPull(cursor)` returns documents changed since the cursor, plus tombstones:

```json
{
  "documents": { "notes": { "<docId>": "<json string>" } },
  "tombstones": { "notes": { "<docId>": "<deletedAt>" } },
  "cursor": "1764580800000"
}
```

The client applies a pulled document only if conflict resolution says the remote
wins, and never resurrects a document it holds a tombstone for.

## Idempotency

`syncPush` writes an `opJournal/{opId}` record in the same transaction as the
document. A retried batch therefore cannot double-apply, which matters because a
dropped response is indistinguishable from a dropped request.

## Why not `onSnapshot` on the user tree

A realtime listener on `users/{uid}` would stream every document on every write
and make the outbox redundant. Pull-on-demand keeps the client simple, keeps
battery and data use low, and means the conflict rules are exercised in one place
instead of being split between a listener and a batch write.
