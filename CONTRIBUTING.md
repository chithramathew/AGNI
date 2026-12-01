# Contributing to AGNI

1. Fork or branch from `main` on `https://github.com/chithramathew/AGNI`.
2. Use Node.js 24 and install the root application with `npm ci`.
3. Generate the Prisma client with `npm run db:generate`.
4. Before opening a pull request, run `npm run typecheck`, `npm run lint -- --max-warnings=0`, `npm run test:coverage`, and `npm run build`. For mobile changes, also run the checks described in `.github/workflows/mobile-source.yml`.
5. Keep offline-first guarantees intact: core learning workflows must remain useful without network or AI availability.
6. After source changes, refresh `SHA256SUMS.txt` with `python3 scripts/update-checksums.py` and include it in the same commit. Dependabot pull requests are checked by the normal test jobs; the checksum step is skipped for those PRs because Dependabot cannot regenerate that manifest.
