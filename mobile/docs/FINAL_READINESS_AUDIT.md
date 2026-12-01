# AGNI final readiness audit

**Audit date:** 2026-12-01
**Scope:** repository source, reproducible local gates, Firebase rules and backend posture.
**Release decision:** **Not ready for production deployment or app-store submission.** The source package is substantially implemented, but required cloud ownership/configuration, provider coverage, native CI confirmation and release artifacts remain incomplete.

## Verified in this checkout

| Gate | Result |
| --- | --- |
| Shared schema, vectors, parity and secret checks | Pass — 785 checks |
| Web/core golden-vector tests | Pass — 9/9 |
| Cloud Functions TypeScript build and tests | Pass — 8/8 |
| Cloud Functions production dependency audit | Pass — 0 vulnerabilities |
| Static repository checks | Pass — 467 checks |
| Root repository npm audit | Pass — 0 vulnerabilities |
| Firebase emulator rules smoke | Pass in the prior audit run — Firestore direct writes denied; Storage owner/type/path cases enforced |
| Root Next.js typecheck, lint and production build | Pass in the prior audit run |
| AGNI Release Gate (PR run #34, commit `24fd182`) | Pass — checksums, Firestore rules, root Android APK/unit/emulator tests, both web database builds, iOS Simulator and macOS builds |
| Android/iOS mobile-source workflow (PR run #19, commit `60fd553`) | Contracts, backend/rules, PWA and shared Swift tests pass. Android production sources and JUnit 4 test compilation pass; Robolectric then starts the full app and WorkManager startup fails. The curriculum asset tests now use a plain `Application`, avoiding unrelated Firebase/sync startup; rerun pending |

## Release blockers

1. **Firebase project access and deployment:** The configured target is `agni-f6867`, but the available Firebase identity cannot see it and receives HTTP 403 for project resources. No platform apps could be registered, no Firestore/Storage/Hosting resources checked or created, no providers enabled, and no Functions secret or App Check enforcement configured. Deployment has not happened.
2. **Authentication coverage:** Email/password and guest auth are present on Android and iOS; Google is Android-only and Apple is iOS-only. iOS Google sign-in and phone/SMS verification are absent, although the requested provider matrix included Google and phone authentication. Do not represent provider coverage as complete.
3. **Native release verification:** AGNI Release Gate run #37 passed on commit `1af90e0`, but its Android job builds the repository's root `android/` target, not `mobile/android`. The dedicated mobile-source Android production sources and test compilation now pass; Robolectric failed when the test initialized `AgniApplication` and its WorkManager scheduler in run #19. The asset test now uses a plain `Application`; that correction is pending CI. A real Android device and supported Apple device still need to verify sign-in, offline behavior, sync, AI routing and data deletion.
4. **Store readiness:** Signing credentials, final bundle/application identifiers, store screenshots, privacy/data-safety declarations and submission metadata have not been validated against production builds. The iOS project is generated for local Xcode use and requires Xcode signing/archive validation.
5. **AI capability constraint:** Android single-turn `PREFER_LOCAL` tutoring now uses Firebase AI Logic Hybrid with the `PREVIEW_FAST` category; the SDK may select Gemini Nano 4 Fast Preview on an eligible, developer-preview-enrolled device. `PREFER_ON_DEVICE` is allowed only with `cloud_ai` consent; local-only requests use `ONLY_ON_DEVICE` and fall back to bundled curriculum. Hybrid cloud fallback uses Firebase AI Logic directly, so App Check enforcement must be enabled in the project; its budget is a per-session client cap, not a server-enforced per-user quota. Multi-turn and advanced tasks remain on the consent-checked, rate-limited callable. Hybrid inference and ML Kit Prompt API are Experimental/beta, and the selected on-device model requires supported hardware and enrollment. iOS local inference uses Apple's Foundation Models.

## Security posture assessment

```json
{
  "assessment": "AGNI Firebase security rules and service boundary",
  "score": 5,
  "max_score": 5,
  "status": "source-reviewed; emulator smoke verified; production enforcement unverified",
  "strengths": [
    "Firestore user data is owner-scoped and clients cannot write synced records directly",
    "Community writes are routed through authenticated, App Check-enforced callables",
    "Storage writes are restricted to owner avatar/certificate paths with size and MIME allowlists",
    "Functions validate request schemas, enforce per-user write limits, and use a bound Gemini secret",
    "Cloud AI prompts and context are redacted server-side as a defense in depth"
  ],
  "production_gaps": [
    "Firebase console rules/App Check enforcement and provider configuration cannot be verified without project access",
    "Google iOS and phone/SMS auth are not implemented",
    "The mobile-source Android workflow needs a rerun after the Room/KSP compatibility fix"
  ]
}
```

The score describes the reviewed source controls, not a production certification. Cloud deployment and console-side enforcement remain unverified.

## Exit criteria

- Restore Firebase access for `agni-f6867`; register Web, Android (`dev.agni.learn`) and iOS apps; install generated app configuration locally without committing it.
- Decide/implement the requested Google-on-iOS and phone/SMS providers, then enable and test them in Firebase Authentication.
- Configure Firestore in the intended region, Storage, Hosting, App Check enforcement and `GEMINI_API_KEY`; deploy rules, indexes, functions and Hosting; verify the deployed endpoints.
- Obtain passing Android and iOS CI on the final commit and run device-level acceptance tests.
- Sign release artifacts and complete Play/App Store privacy, metadata and review checks before calling the product store-ready.
