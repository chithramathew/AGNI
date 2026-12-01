# Privacy notice (source of truth)

Version `2026-12-01`. The in-app text, `web/privacy.html`, the App Store privacy
label and the Play data-safety form all derive from this file.

## Summary

- **No account needed.** Guest mode is a first-class path, not a trial.
- **No advertising, no tracking, no data sale.** No advertising SDK is linked;
  `AD_ID` is explicitly removed from the Android manifest.
- **Consent is purpose-wise and off by default.** Five purposes, five switches.
- **Prompts are redacted twice** — on the device and again in the Cloud Function.
- **Export and erasure are in the app**, not behind an email request.

## Purposes

| Purpose | Required | What it does | Where data goes |
| --- | --- | --- | --- |
| `core_local` | Yes | Lessons, notes, flashcards, progress on the device | Device only (plus Firestore if signed in) |
| `cloud_ai` | No | Answers a tutor question with a cloud model | Gemini API via our Cloud Function |
| `analytics` | No | Anonymous feature counts | Firebase Analytics |
| `crash` | No | Stack traces on failure | Crashlytics |
| `personalisation` | No | Chooses what to practise next (requires `cloud_ai`) | Device + Cloud Function |

`unset` is never treated as granted. Withdrawal is immediate: queued events for
that purpose are purged and no new ones are created.

## Data inventory

| Data | Collected | Linked to you | Purpose | Retention |
| --- | --- | --- | --- | --- |
| Email (optional) | On account creation | Yes | Sign-in, sync | Until deletion |
| Firebase uid | Always when signed in | Yes | Sync scoping | Until deletion |
| Random install id | Always | No | Conflict ordering | Until app data cleared |
| Notes, answers, flashcard text | On use | Yes (if signed in) | Core functionality | Until deletion |
| Consent receipts | On consent change | Yes | Legal record of consent | Until deletion |
| AI usage rows (feature, route, latency, char counts) | On AI use | Yes | Quota + your own dashboard | 90 days |
| Crash traces (optional) | On crash | No | Stability | 90 days |
| Feature counts (optional) | On use | No | Product analytics | 14 months |

No location, contacts, calendar, SMS, call logs, photos, health, financial data,
browsing history, installed-app list, or advertising identifier.

## Redaction before any cloud call

Emails, card numbers, Aadhaar-shaped numbers, PAN, phone numbers, API keys, JWTs,
IP addresses and URLs are replaced with typed tokens (`[EMAIL]`, `[CARD]`, …)
before the prompt leaves the device, and the Cloud Function redacts again. The
rule set is in `docs/ALGORITHMS.md` §A6 and is covered by shared test vectors.

## Your rights

| Right | Where |
| --- | --- |
| Access | Privacy centre → Export my data (JSON, complete) |
| Rectification | Edit or delete any note, card or account detail |
| Erasure | Settings → Delete account and all data |
| Withdraw consent | Privacy centre → any switch |
| Portability | The JSON export is the portability format |
| Complaint | privacy@agni.dev, then the Data Protection Board of India |

Erasure order is deliberate: Firestore documents → Storage objects → quota
records → Auth record → local database. If the Auth deletion fails, nothing is
half-erased and the learner can retry.

## Children

The app is aimed at higher-education learners and is not directed at children.
No child-directed content, no behavioural advertising, no age-gated features. If
a deployment targets under-18 learners, parental consent and a stricter data
minimisation pass are required and are **not** implemented here.

## Processors

Google Cloud (Firebase Auth, Firestore, Cloud Functions, App Check, Remote
Config, Storage — region `asia-south1`) and the Gemini API for cloud AI. No other
sub-processor receives learner data.
