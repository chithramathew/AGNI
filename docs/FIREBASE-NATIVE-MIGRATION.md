# AGNI Firebase-native migration checkpoint

Primary source: AGNI-Final-P0-patched.zip. Preserve the web learning application, offline features, Firebase AI Logic and original licensing.

## Local candidate scope
All direct AI consumers (quiz analysis, lesson notes, lesson quizzes, lesson plans, flashcards and funding assistance) migrated to the browser inference engine. Removed obsolete AI and Studio generation routes, cloud-ai.ts, ai/llm.ts and the z-ai SDK dependency. Funding assistance uses only a bundled catalog; not live web search. Added output schema validation and explicit unknown inference attribution. Legacy AI tutor API removed; usage endpoint scoped to session account. SDK cloud-only mode is ONLY_IN_CLOUD. Existing Chrome direct local inference remains an optional on-device fallback.

## Remote scope
This commit transfers the generation helper, inference policy and its tests, and this document. It is NOT a complete application import. The rest of the candidate is in the separately supplied ZIP. Do not merge or deploy the incomplete branch. Existing v2.1 patches must be reconciled with Final's schema and UI during source import.

## Verification
146 TS/TSX files reported no transpilation syntax diagnostics. Two pure inference policy tests passed using Node 22 type stripping. Dependency installation was blocked (npm cache unavailable; container DNS cannot resolve GitHub). Full type checking, build, runtime inference, App Check enforcement and cloud data-consent verification are not complete. The old lockfile did not match the patched dependency manifest and must be regenerated with network access.

## Next steps
1. Import the full application and regenerate dependency lockfile; build and test.
2. Verify Firebase UID binding, revocation, session expiry and account isolation throughout the app.
3. Implement real Firestore storage, security rules and emulator tests.
4. Restore safe PWA caching and prove offline reload/reconnect.
5. Replace remaining Remote Config mock and validate production Firebase configuration.
6. Demonstrate actual Nano and Firebase cloud inference on supported Chrome.

Do not claim production readiness or a fully Firebase-native data layer yet.
