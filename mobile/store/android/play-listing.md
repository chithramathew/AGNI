# Google Play listing — AGNI

## App details

| Field | Value |
| --- | --- |
| App name | AGNI — Offline Learning |
| Package | `dev.agni.learn` |
| Default language | English (India) — `en-IN` |
| Category | Education |
| Tags | offline learning, study, flashcards, exam prep |
| Contact email | support@agni.dev |
| Privacy policy | https://agni.dev/privacy |
| Content rating | Everyone (see `content-rating.md`) |
| Ads | None |
| In-app purchases | None |

## Short description (80 chars max)

> Learn offline. Quizzes, flashcards and an AI tutor that works without a network.

## Full description (4000 chars max)

AGNI is an open-source learning app built for learners who cannot rely on a
stable connection.

**Everything works offline.** The app ships with the full curriculum — 4
courses, 12 chapters, 36 lessons and 60 explained questions — plus spaced
repetition flashcards scheduled with FSRS-6 on your device. Write a quiz in
flight mode and it is marked instantly, with an explanation for every wrong
answer.

**A tutor that tells you where the answer came from.** Every AI answer carries a
badge: ON-DEVICE, CLOUD or OFFLINE. Where the app cannot prove where inference
happened, the badge says EST instead of pretending. You choose the mode: local
only, prefer on-device, prefer cloud, or cloud only.

**Privacy is a setting, not a paragraph.** Each purpose — on-device learning,
cloud AI, analytics, crash reports, personalised practice — has its own switch,
and everything optional starts off. Turn any of them off and queued data for
that purpose is deleted immediately. You can export everything as JSON or delete
your account and all data from inside the app.

**Built in the open.** Apache-2.0 licensed. The algorithm specification, the test
vectors that keep Android, iOS and web in agreement, and the security rules are
all in the repository.

What AGNI does not do: no advertising, no tracking across apps, no location or
contact access, no selling of data.

## Graphics checklist

| Asset | Size | Status |
| --- | --- | --- |
| App icon | 512×512 PNG | `android/app/src/main/res/mipmap-*/ic_launcher.png` → export |
| Feature graphic | 1024×500 PNG | pending design |
| Phone screenshots | 8 × 1080×1920 | capture from `DashboardScreen`, `LessonScreen`, `QuizScreen`, `FlashcardsScreen`, `TutorScreen`, `PrivacyCentreScreen` |
| 7-inch tablet | 4 × 1200×1920 | same screens, tablet layout |
| 10-inch tablet | 4 × 1600×2560 | same screens |

## Release track plan

1. **Internal testing** — 5 testers, App Check debug tokens, `agni.buildEnv=dev`.
2. **Closed testing** — 50 learners, production App Check, real Play Integrity.
3. **Open testing** — staged rollout 10% → 50% → 100%, watching crash-free rate
   and `syncPush` rejection rate.

## Pre-launch report expectations

- No crashes on the 12 reference devices (Pixel 6/7/8, Galaxy A14/S23, Redmi 12,
  Moto G54, plus 4 tablets).
- Startup under 2s cold on a mid-range device.
- Every lesson readable in airplane mode after first launch.
