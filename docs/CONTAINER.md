# Container preview

The Dockerfile builds the PostgreSQL Next.js standalone application and runs as an unprivileged user. It is a draft build configuration, not a verified image. Supply public Firebase SDK build arguments from the registered app and inject runtime secrets via your deployment platform. Apply reviewed PostgreSQL migrations separately before starting. Do not pass service account credentials or database passwords as Docker build arguments. Verify image scanning, runtime smoke checks and secret handling before production.

Build: `docker build -t agni:preview .` (provide required public Firebase build arguments for live authentication).
