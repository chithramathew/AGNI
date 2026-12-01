# Feature parity

The target was full parity with the AGNI web product (which had 20+ features) on
two native platforms. This is what actually exists, per platform, with the reason
where something is absent.

## Learning

| Feature | Android | iOS | Web | Notes |
| --- | --- | --- | --- | --- |
| Course catalogue | ✅ 4 courses | ✅ | ✅ | Bundled, immutable |
| Chapters | ✅ 12 | ✅ | ✅ | |
| Lessons with markdown | ✅ 36 | ✅ | ✅ | Minimal renderer (headings, bullets, bold) |
| Mark complete + XP | ✅ | ✅ | ✅ | First time 10 XP, repeat 2 XP (capped) |
| Chapter quizzes | ✅ 60 questions | ✅ | ✅ | +3/−1, 60% to pass |
| Offline grading | ✅ | ✅ | ✅ | `Grading` in the shared core |
| Explanations after marking | ✅ | ✅ | ✅ | Never behind a network |
| Resume progress | ✅ | ✅ | ✅ | Progress document per lesson |

## Practice

| Feature | Android | iOS | Web | Notes |
| --- | --- | --- | --- | --- |
| Flashcards | ✅ | ✅ | ✅ | |
| FSRS-6 scheduling | ✅ | ✅ | ✅ | Identical weights, 20 vector cases |
| Again/Hard/Good/Easy | ✅ | ✅ | ✅ | |
| Due queue ordering | ✅ | ✅ | ✅ | due time, then id |
| Manual card creation | ✅ | ✅ | ✅ | |
| AI-generated cards | ➖ | ➖ | ➖ | Needs the quiz/flashcard generator endpoint; `aiTutor` has the `feature` field ready |
| Notes | ✅ | ✅ | ✅ | |
| Note search | ✅ | ✅ | ➖ | PWA shows the list only |
| Note delete | ✅ | ✅ | ➖ | Tombstoned, survives pulls |
| AI summary of a note | ➖ | ➖ | ➖ | `summarize` feature is plumbed in the schema, no UI yet |

## AI

| Feature | Android | iOS | Web | Notes |
| --- | --- | --- | --- | --- |
| Four routing modes | ✅ | ✅ | ✅ | Local only / prefer local / prefer cloud / cloud only |
| On-device inference | ✅ Firebase AI Logic | ✅ Foundation Models (iOS 26+) | ✅ browser model if present | |
| Cloud inference via gateway | ✅ | ✅ | ➖ | PWA build ships without a backend |
| Route receipt on every answer | ✅ | ✅ | ✅ | `verified` only where provable |
| `EST` badge where unprovable | ✅ | ✅ | ✅ | Firebase AI Logic / browser API |
| Offline library answers | ✅ | ✅ | ✅ | Keyword match over the bundle |
| Redaction before send | ✅ | ✅ | ✅ | Plus server-side redaction |
| Daily quota | ✅ server | ✅ server | ➖ | |
| Usage dashboard | ✅ (counts) | ✅ | ➖ | `aiUsage` callable exists |
| Doubts board (community Q&A) | ➖ | ➖ | ➖ | Backend callables `postDoubt`/`answerDoubt`/`acceptAnswer` implemented; no client screen yet |

## Platform and privacy

| Feature | Android | iOS | Web | Notes |
| --- | --- | --- | --- | --- |
| Consent gate on first run | ✅ | ✅ | ✅ | Five purposes, optional off |
| Consent receipts synced | ✅ | ✅ | ➖ | Document per change |
| Privacy centre | ✅ | ✅ | ✅ | Inventory + toggles |
| Export JSON | ✅ | ✅ | ✅ | |
| Delete account + data | ✅ | ✅ | ✅ (local) | |
| Offline banner | ✅ | ✅ | ✅ | |
| Sync console | ✅ | ✅ | ➖ | Outbox, dead letters, retry |
| Conflict outcome visibility | ✅ | ✅ | ➖ | |
| Push notifications | ➖ | ➖ | ➖ | FCM/APNs dependency linked, no reminder UI yet |
| Sign in with Apple | ➖ | ✅ | ➖ | Required by App Review when other social logins exist |
| Google sign-in | ✅ | ➖ | ➖ | Credential Manager, needs a web client id per build |
| Guest/anonymous | ✅ | ✅ | n/a | |
| Leaderboard | ➖ | ➖ | ➖ | Server projection written; no client screen |
| Certificates | ➖ | ➖ | ➖ | Storage rules ready |

## Honest summary

**Complete:** offline learning, practice, notes, hybrid AI with receipts,
consent/privacy centre, sync engine with outbox semantics, erasure and export.

**Backend-complete, client-pending:** doubts board, leaderboard, certificates,
AI-generated quizzes and summaries. The Cloud Functions and rules for these exist
and are tested; the screens are not built. They are listed here rather than
implied by a feature grid that marks everything green.
