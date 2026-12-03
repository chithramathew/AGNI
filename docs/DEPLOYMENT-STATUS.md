# AGNI deployment status — 2026-12-01

## Live service

- URL: <https://129.225.99.127.nip.io/>
- Host: Oracle Cloud Always Free VM in `ap-hyderabad-1`.
- HTTPS: Caddy with an automatically renewed certificate; HTTP redirects to HTTPS.
- Data: SQLite persists on the VM in a directory separate from versioned app releases.
- Server-only session secret remains on the VM. No production `.env` or Firebase service-account key is part of the release archive.
- Ingress: HTTP and HTTPS are open publicly; SSH is enabled for administration.

## Firebase project `agni-f6867`

- Web app: `1:422596414618:web:7491e4ab9cf5738a59a323`.
- Firebase AI Logic: enabled for the registered web app.
- App Check: reCAPTCHA Enterprise is registered for the web app and restricted to `129.225.99.127.nip.io`.
- Authentication: Email/password and phone sign-in are enabled. The deployment hostname is authorized for redirects.
- Firestore: the existing `(default)` Native database is in `asia-south1`; `firestore.rules` compiled and is active.
- Google sign-in: not enabled. Firebase's Google OAuth brand needs a support contact; the app hides the Google button until the provider is configured.
- Billing: the project remains on Spark. reCAPTCHA Enterprise allows 10,000 assessments per month at no cost; on Spark, requests above the no-cost allowance fail rather than switch to paid billing.
- Firebase App Hosting: unavailable on Spark; the app is served from the Always Free Oracle VM instead.

## Verification

- `npm run build`: passed with Next.js production webpack build and TypeScript checks.
- Live browser: sign-in view rendered, phone-auth option visible, Google button hidden pending setup, no browser-console errors.
- Live application API returned HTTP 200 and its Firebase/status endpoint reported the local service routes healthy.
- Firestore rule deployment completed successfully; Firebase reported the checked rules were already current.

## Still to verify

- A successful end-user Firebase email/phone sign-in and a Firestore sync have not been exercised.
- A Gemini request through Firebase AI Logic and an App Check assessment have not been run from a signed-in session.
- Google sign-in needs the support email selected for its OAuth consent screen, then provider setup and a login test.
- Android and iOS store builds remain separate platform-release checks; this deployment is the web application.
