# App Store Connect — metadata

| Field | Value |
| --- | --- |
| App name (30) | AGNI: Offline Learning |
| Subtitle (30) | Study offline, AI when you want |
| Bundle ID | `dev.agni.learn` |
| Primary category | Education |
| Secondary category | Productivity |
| Age rating | 4+ (no objectionable content; user-generated content disclosed) |
| Price | Free |
| In-app purchases | None |
| Privacy policy URL | https://agni.dev/privacy |
| Support URL | https://agni.dev/support |
| Marketing URL | https://agni.dev |

## Promotional text (170 chars)

> Lessons, quizzes and FSRS flashcards that work in airplane mode. An AI tutor
> that shows whether an answer came from your device, the cloud, or your library.

## Description

AGNI is an open-source learning app for higher-education learners who cannot rely
on a stable connection.

Everything works offline: 4 courses, 12 chapters, 36 lessons and 60 explained
questions ship inside the app, and flashcards are scheduled with FSRS-6 on your
device. Write a quiz in airplane mode and it is marked instantly with an
explanation for every wrong answer.

Every AI answer carries a receipt. ON-DEVICE means Apple's on-device model
answered. CLOUD means our own function did. OFFLINE means the answer came from
the bundled library. Where the app cannot prove where inference ran, the badge
says EST rather than pretending.

Privacy is a setting. Each purpose has its own switch and everything optional
starts off. Turn one off and queued data for that purpose is deleted immediately.
Export everything as JSON, or delete your account and all data, from inside the
app.

No advertising. No tracking across apps. No location or contact access.

Apache-2.0 licensed, with the algorithm specification and cross-platform test
vectors published alongside the source.

## Keywords (100 chars)

offline,study,flashcards,exam,revision,learning,tutor,ai,spaced repetition,courses

## Screenshots required

| Device | Size | Scenes |
| --- | --- | --- |
| iPhone 6.9" | 1320×2868 | Dashboard, Lesson, Quiz result, Flashcards, Tutor with receipt badge, Privacy centre |
| iPhone 6.5" | 1242×2688 | same |
| iPad 13" | 2064×2752 | Dashboard, Lesson, Tutor |

Screenshot captions must not claim anything the app does not do — in particular
no "works everywhere" claim for cloud AI, which depends on consent and network.

## App Review notes (for the reviewer)

- No account is required: tap **Skip — stay fully offline** on the second
  onboarding screen.
- Cloud AI is off by default and needs consent; the offline tutor path is what
  the screenshots show.
- There is no login wall, no paywall and no ads.
- `GoogleService-Info.plist` is required for sync; without it the app runs fully
  offline, which is a supported configuration.
- User-generated content (doubts board) has reporting and blocking; see
  `docs/MODERATION.md`.

## Export compliance

`ITSAppUsesNonExemptEncryption` is `false`: the app uses only HTTPS (exempt) and
no custom cryptography. See `export-compliance.md`.
