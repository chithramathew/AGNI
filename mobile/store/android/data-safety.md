# Play Console — Data safety form

Answers below match `AndroidManifest.xml`, `store/ios/privacy-nutrition-label.md`
and `PRIVACY.md`. Change all four together or the declarations become false.

## Does your app collect or share any of the required user data types?

**Yes** — collected, not shared with third parties for advertising. No data is
sold. No data is used for tracking.

| Data type | Collected | Shared | Ephemeral | Required? | Purpose |
| --- | --- | --- | --- | --- | --- |
| Email address | Yes (only if the learner creates an account) | No | No | No — guest mode exists | Account management, sync |
| User IDs (Firebase uid, random install id) | Yes | No | No | Yes for sync | App functionality |
| Other user-generated content (notes, answers, flashcards) | Yes | No | No | No | App functionality, sync |
| App interactions (feature counts) | Yes — only if analytics consent | No | No | No | Analytics |
| Crash logs | Yes — only if crash consent | No | No | No | App functionality |

## Data types explicitly NOT collected

Location, contacts, calendar, SMS/call logs, photos, files, health, financial
info, web browsing history, installed apps, device or advertising identifiers.
`com.google.android.gms.permission.AD_ID` is removed in the manifest with
`tools:node="remove"`.

## Security practices

- Data is encrypted in transit (TLS 1.2+, enforced by Firebase).
- Learners can request deletion: **in-app, Settings → Delete account and all data**.
- Deletion removes Firestore documents, Storage objects, quota records and the
  Auth record before wiping the local database.
- Data is not transferred to third parties except the AI provider when the
  learner enables Cloud AI (a service provider, not a data sale).

## Prominent disclosure

Cloud AI is described in the consent screen with the exact consequence ("sends
your question to Google's Gemini") and is **off by default**. Analytics and crash
reporting are off by default too.

## Families policy

The app is not directed at children. Content rating: Everyone; target audience
18+ in the store listing (higher-education learners), which keeps it outside the
Families self-certification requirement.

## Account deletion URL

https://agni.dev/delete-account (the web form calls the same `deleteAccount`
callable).
