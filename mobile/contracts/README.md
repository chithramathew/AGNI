# AGNI shared contract

The single source of truth for every AGNI client (Android, iOS, PWA) and the
Firebase backend. Nothing in a client is allowed to invent a field, an
algorithm constant, or a Firestore path that is not defined here.

| File | Purpose |
| --- | --- |
| `schema.json` | JSON Schema (2020-12) for every synced entity and the outbox op. |
| `seed/curriculum.json` | The offline curriculum bundle (4 courses / 12 chapters / 36 lessons / 60 questions). |
| `vectors/*.json` | Golden vectors: inputs plus the one correct output. Every platform's test suite replays them. |
| `FIREBASE_MODEL.md` | Firestore paths, security ownership, server-authoritative fields. |
| `SYNC_PROTOCOL.md` | Outbox → `syncPush` → pull protocol, conflict rules, tombstones. |

## Rule: one algorithm, four implementations

Each algorithmic behaviour (SRS scheduling, quiz marking, XP, retry backoff,
conflict resolution, redaction, AI routing, consent gating) is defined once in
`docs/ALGORITHMS.md`, implemented in:

- `tools/reference.py` — the reference implementation (Python) that *generates* the vectors,
- `android/core` — Kotlin,
- `ios/Sources/AgniCore` — Swift,
- `web/js/core` — JavaScript (also the PWA runtime).

`tools/verify_contracts.py` re-derives every vector from the reference
implementation and fails the build if any platform's constants drift. This is
what makes "reproducible" checkable rather than aspirational.
