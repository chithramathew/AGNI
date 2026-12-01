# Technical verification

## Source inspected

- The supplied archive extracts a Next.js 16 / React 19 / TypeScript app in `agni/`.
- Application entry point: `src/app/page.tsx`, which mounts `AgniApp`.
- Firebase SDK dependency: `firebase` in `package.json`.

## Results

| Area | Source evidence | Live result |
|---|---|---|
| Firebase AI Logic | `src/lib/firebase-app.ts` initializes `getAI(..., GoogleAIBackend)` and `src/lib/hybrid-ai.ts` calls `getGenerativeModel(...).generateContent(...)`. Default cloud model is `gemini-4-hydrogen`. | **Not verified live.** Firebase API key, project ID, and app ID are empty in the supplied `.env`. A tutor request returned AGNI's offline-service error. |
| Authentication | `src/lib/firebase-auth.ts` implements Firebase email/password, Google sign-in, auth-state observation, sign-out, and ID-token binding. | **Not verified live.** The app rendered “Mirror session”; Firebase configuration is absent. No Firebase sign-in was performed. |
| App Check | `src/lib/firebase-app.ts` initializes App Check with reCAPTCHA Enterprise and calls it before AI initialization when configured; development has a debug-provider switch. | **Not verified live.** The reCAPTCHA Enterprise site key is empty and no registered project/debug token was available. |
| Firestore | `src/lib/offline/firestore-sync.ts` implements authenticated Firestore sync and batched writes. | **Not verified live.** No Firebase project/authenticated Firebase user was available. No Firestore read or write was claimed. |
| Remote Config | `src/lib/firebase-app.ts` initializes Remote Config and calls `fetchAndActivate`; `src/lib/remote-config.ts` provides a local/server fallback. | **Not verified live.** No Firebase project was configured, so the Firebase SDK fetch/activation path was not confirmed. |
| Offline learning | Guest onboarding and dashboard loaded from the running app. The UI showed the local learning dashboard and “Nano not installed — prompts go to cloud.” | **Partially verified.** Rendering and onboarding work; offline persistence and a local model were not independently tested in this recording. |
| Error handling | Tutor UI returned a visible “I couldn't reach the AI service” message after the submitted prompt. | **Verified for this failed request only.** No successful inference is claimed. |

## Browser run

- App: `http://127.0.0.1:3000/`
- Browser: Brave on macOS.
- Guest onboarding completed with a demo display name.
- Prompt sent: “Explain photosynthesis in simple language. Include the main stages, one practical example, and three questions to test understanding.”
- Result: app displayed an offline-service error.

## Firebase model name

The source's default model value `gemini-4-hydrogen` appears in Firebase's current supported-model documentation. This confirms the identifier is recognized by the docs; it does not confirm that this project is provisioned, enabled, or authorized to call it.

## Limitations

No AI Logic provisioning, Firebase Console setup, model request success, App Check attestation, Firebase Auth session, Firestore operation, or Firebase Remote Config activation was verified. The final video shows the running application and its actual fallback state. It does not stage a successful Firebase transaction.
