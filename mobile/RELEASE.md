# Release runbook

## Gates (all must be green)

| Gate | Command | Blocks |
| --- | --- | --- |
| R1 Contract | `python3 tools/verify_contracts.py` | Everything |
| R2 Core tests | `./scripts/verify-core.sh`, `swift test`, `node --test web/tests/*.test.mjs` | Store upload |
| R3 Static | `python3 tools/static_checks.py` | Store upload |
| R4 Dependency review | Confirm `firebase-ai` (Android) and `firebase-ios-sdk` versions against current release notes | Store upload |
| R5 Privacy | Re-read `PRIVACY.md` against the store forms; they must match exactly | Store upload |
| R6 Signing | Release keystore and provisioning profile present in CI secrets | Store upload |
| R7 Device pass | Install on a mid-range Android and an older supported iPhone; fly-mode test | Rollout |

## Versioning

`major.minor.patch` in four places, changed together:
`android/app/build.gradle.kts` (`versionName`/`versionCode`),
`ios/project.yml` (`CFBundleShortVersionString`), `web/manifest.webmanifest`
(implicit), `CHANGELOG.md`.

## Android

```bash
cd android
./gradlew :app:bundleRelease -Pagni.buildEnv=prod
# → app/build/outputs/bundle/release/app-release.aab
```

1. Upload to Internal testing first; verify App Check passes in production mode
   (Play Integrity needs the app to be installed from Play).
2. Check the pre-launch report for crashes on the reference device list.
3. Staged rollout: 10% → 50% → 100%, watching crash-free sessions and the
   `syncPush` rejection rate in Cloud Logging.

## iOS

```bash
./scripts/generate-ios-project.sh
cd ios && xcodebuild -project Agni.xcodeproj -scheme Agni -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/Agni.xcarchive archive
```

1. Validate the archive, then upload to TestFlight.
2. Confirm the privacy manifest is present in the built product
   (`PrivacyInfo.xcprivacy` inside the bundle) — App Review rejects apps whose
   declared reasons do not match their SDKs.
3. Attach the reviewer notes from `store/ios/app-store-metadata.md`.

## Backend

```bash
npx firebase-tools deploy --only functions,firestore:rules,firestore:indexes,storage --project <prod>
```

Deploy the backend **before** the client that depends on it. Rules changes are
backwards compatible by policy: never remove a collection the shipped client
still writes.

## Rollback

| Layer | Rollback |
| --- | --- |
| Functions | `firebase functions:rollback` (or redeploy the previous tag) |
| Rules | Re-deploy the previous `firestore.rules` from git; no data migration involved |
| Android | Halt the staged rollout; ship a patch build |
| iOS | Remove from sale if severe; TestFlight build for a fix |
| Data | `syncPush` is idempotent and tombstoned, so a client rollback replays safely |

## Post-release checks (first 24h)

- Crash-free sessions ≥ 99.5%.
- `syncPush` rejection rate < 0.5% (a spike means a schema drift).
- AI quota exhaustion rate < 5% of active learners.
- No App Check failures in production (a spike means an attestation misconfiguration).

## Recommended Firebase Extensions (not installed)

`firestore-bigquery-export` for cohort analytics, `delete-user-data` as a
backstop for erasure, `firestore-shorten-urls` for share links. Each is a billing
and residency decision, so they are deliberately left to the deployment owner.
