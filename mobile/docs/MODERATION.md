# Community content moderation

Applies to the doubts board (the only user-to-user surface). Required by both
stores once user-generated content exists.

## Write path

Content is created **only** through Cloud Functions (`postDoubt`, `answerDoubt`),
so every post is attributable, rate-limited (120 writes/minute/learner) and
schema-validated. Clients cannot write to the `doubts` collection directly —
`firestore.rules` denies it.

## Detection and triage

| Signal | Action |
| --- | --- |
| 3 unresolved reports on one document | Automatically hidden pending review (scheduled function) |
| 10+ posts per learner per hour | Rate limit refuses further posts |
| Reported content reviewed | Restored or deleted by a moderator, with the reporter notified in-app |
| Account deletion | Author detached (`authorId: "deleted-user"`, name anonymised); the thread stays for the people who answered |

## Policy

Not allowed: harassment, hate speech, sexual content, personal data of others
(doxxing), spam, academic-integrity violations (posting live exam questions),
impersonation.

## Reporting UX

Every doubt and answer carries a report action that files a `reports` document
with the reporter uid, the target path and a reason code. Reporters never see who
else reported.

## Appeals

A deletion can be appealed to moderation@agni.dev within 30 days; a human decides.
The decision and the reason are recorded with the document.

## Known gap

There is no client screen for the doubts board in this build (see
`docs/FEATURE_PARITY.md`). The backend, rules and moderation path exist so that
enabling the screen does not require re-architecting moderation — but until the
screen ships, the store declaration should say the app has **no** user-generated
content, and this document should be read as the readiness plan.
