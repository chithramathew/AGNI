# AGNI Firebase App Hosting deployment

Use a dedicated Firebase staging project on the Blaze plan and the App Hosting
backend `agni-v9-staging`. The application root is the repository root. Keep
automatic rollouts disabled until staging has been verified.

1. Configure Firebase Auth, AI Logic and App Check for the staging Web app.
   Bind the Web app settings, App Check site key, session secret, Firebase
   credentials and PostgreSQL URL listed in `apphosting.yaml` to staging-only
   secrets.
2. Apply the committed PostgreSQL migrations against the staging database
   with `bun run db:deploy:postgres`. Apply the Firestore rules and indexes
   to the staging project.
3. Create the App Hosting backend and connect `chithramathew/AGNI` at
   `release/firebase-hybrid` after billing and public rollout approval.
4. Roll out the verified commit. Smoke-test sign-in, lesson access, offline
   reload, two-account isolation, synchronization and all three AI modes.
   Record the backend URL and deployed revision in the release evidence.

App Hosting uses `package-lock.json` for its npm build. The repository's
local and CI workflows use the frozen `bun.lock`. The build flag in
`apphosting.yaml` selects the PostgreSQL Prisma client.
