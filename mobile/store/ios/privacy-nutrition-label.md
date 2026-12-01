# App Store — privacy "nutrition label"

Matches `ios/Resources/PrivacyInfo.xcprivacy`. Apple's manifest is authoritative;
this page explains it for the reviewer and for the team.

## Tracking

**No.** `NSPrivacyTracking = false`, `NSPrivacyTrackingDomains` is empty. No ATT
prompt is shown because there is nothing to track.

## Data Linked to You

| Category | Detail | Purpose |
| --- | --- | --- |
| Contact info → Email address | Only if the learner creates an account | App functionality |
| Identifiers → User ID | Firebase uid | App functionality |
| User content → Other user content | Notes, answers, flashcard text | App functionality |

## Data Not Linked to You

| Category | Detail | Purpose |
| --- | --- | --- |
| Usage → Product interaction | Feature counts, only with analytics consent | Analytics |
| Diagnostics → Crash data | Only with crash consent | App functionality |

## Data NOT collected

Location, contacts, health, financial info, browsing history, search history,
photos, audio, advertising identifier, device fingerprint, precise location.

## Required-reason APIs declared

| API category | Reason code | Why |
| --- | --- | --- |
| UserDefaults | `CA92.1` | Storing consent receipts, XP and streak on-device |
| File timestamp | `C617.1` | Comparing document timestamps for sync ordering |
| Disk space | `E174.1` | Checking free space before writing an export |
| System boot time | `35F9.1` | Elapsed-time measurement for AI latency receipts |

## Third-party SDKs

Firebase Auth, Firestore, Functions, App Check, Remote Config, Storage. Each
publishes its own privacy manifest; the union is what this label describes. No
advertising or analytics SDK is linked.
