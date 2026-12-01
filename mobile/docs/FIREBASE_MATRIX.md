# Firebase capability matrix

Every Firebase product named in the brief, and whether this build uses it. The
"not used" rows are decisions, not omissions.

| Product | Used | How, and why not |
| --- | --- | --- |
| **App Check** | ✅ | Play Integrity (Android release), App Attest (iOS release), debug providers in debug builds. Enforced on every callable; console enforcement documented for Firestore/Storage. |
| **App Hosting** | ❌ | This product is a static installable PWA, so Firebase Hosting serves it directly. App Hosting is for the server-rendered framework variant and is not configured in this source package. |
| **Authentication** | ⚠️ partial | Email+password and anonymous guests exist on both platforms; Google exists on Android and Apple on iOS. Google on iOS and phone/SMS verification are not implemented yet, despite the earlier requested cross-platform provider matrix. |
| **Cloud Functions** | ✅ | `syncPush`, `syncPull`, `aiTutor`, `aiUsage`, `exportData`, `deleteAccount`, `postDoubt`, `answerDoubt`, `acceptAnswer`. v2, `asia-south1`. |
| **Cloud Storage** | ✅ (scoped) | `users/{uid}/…` only, 5 MB cap, image/pdf only. For exported certificates and avatars. No learner content is stored there by default. |
| **SQL Connect** | ❌ | AGNI's data is document-shaped and read per learner. A relational layer would add a join-heavy schema, a migration story and cost, with no query the app needs. If cohort analytics are added later, BigQuery export from Firestore is the cheaper path. |
| **Extensions** | ❌ (recommended) | Not installed by this repository because each one is a billing and data-residency decision. Recommended when needed: `firestore-bigquery-export` (analytics), `delete-user-data` (backup erasure path), `firestore-shorten-urls`. All are documented in `docs/RELEASE.md`. |
| **Firestore** | ✅ | Primary cloud store. `users/{uid}/{collection}/{docId}` with `payload`, `updatedAt`, `deviceId`, `deleted`. Rules enforce ownership; community content is server-write-only. |
| **Hosting** | ✅ | Serves the PWA and the legal pages (privacy notice, delete-account form) with SSL. |
| **Phone Number Verification** | ❌ | Not implemented. The earlier requested provider matrix includes phone verification; this remains a release blocker until implemented and configured, or the product requirement is explicitly changed. |
| **Realtime Database** | ❌ | Live rooms / presence would be its only use. Firestore with a `presence` doc and `onDisconnect` equivalent via Cloud Functions covers it, and adding a second database means a second rules and backup story for one feature that is not in this build. |
| **Firebase AI Logic** | ⚠️ partial | Android uses the Hybrid SDK for single-turn `PREFER_LOCAL` tutoring, selects `PREVIEW_FAST` (Gemini Nano 4 Fast Preview on eligible enrolled devices), and uses the SDK's `inferenceSource` for truthful badges. Automatic cloud fallback is enabled only after `cloud_ai` consent and relies on Firebase AI Logic App Check enforcement; the client-side budget is a session cap, not a server-enforced per-user quota. Multi-turn/advanced tasks use the guarded, server-quota-limited callable. iOS on-device inference uses Apple's Foundation Models. The Android Hybrid SDK and Prompt API remain Experimental/beta and device-dependent. |
| **Remote Config** | ✅ | `ai_enabled`, `ai_hybrid_enabled`, `ai_local_model_category`, `ai_local_max_chars`, `ai_cloud_daily_budget`, `policy_version`, `min_supported_version`. The daily budget is enforced by the Cloud Function path; the Android Hybrid SDK also uses it as a per-session fallback cap. Template in `firebase/remoteconfig.template.json`; defaults keep the app working offline. |
| **Crashlytics / Analytics / FCM** | ✅ (opt-in) | Linked but **not initialised** until the matching consent is granted (`firebase_analytics_collection_enabled=false`, `firebase_messaging_auto_init_enabled=false` in the manifest). This is what makes the privacy label true. |
| **Emulator Suite** | ✅ | `firebase.json` configures auth/firestore/functions/storage emulators; CI runs rules and function tests against them. |

## Data residency

All Firebase resources are created in `asia-south1` (Mumbai). Cloud AI requests
leave that region to the Gemini API endpoint; this is disclosed in the privacy
notice and is the reason cloud AI is an explicit, revocable consent.
