# AGNI Deployment Guide (Firebase App Hosting + Cloud Firestore)

1. **Secrets in Google Cloud Secret Manager:**
   - `AGNI_SESSION_SECRET` (cryptographically random >= 32 bytes)
   - `FIREBASE_SERVICE_ACCOUNT_JSON`
   - `DATABASE_URL` (managed PostgreSQL connection string)
   - `NEXT_PUBLIC_FIREBASE_*` and `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`
2. **Database Migration:**
   ```bash
   npx prisma migrate dev --schema=prisma/schema.postgres.prisma --name init_postgres
   bun run db:deploy:postgres
   ```
3. **Firestore Rules & Indexes:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. **App Hosting:** Connect `chithramathew/AGNI` (`release/firebase-hybrid`) in Firebase Console -> App Hosting (`apphosting.yaml` sets `FIREBASE_APP_HOSTING=1` at build time so `bun run build` generates the PostgreSQL Prisma client).
