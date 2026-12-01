# Contributing to AGNI

1. Fork or branch from `main` on `https://github.com/chithramathew/AGNI`.
2. Use Node.js 24 and Bun 1.4.5; install with `bun install --frozen-lockfile`.
3. Generate the Prisma client with `bun run db:generate`.
4. Before opening a pull request, run `bun run typecheck`, `bun run lint --max-warnings=0`, `bun run test:coverage`, and `bun run build`. For mobile changes, also run the checks described in `.github/workflows/mobile-source.yml`.
5. Keep offline-first guarantees intact: core learning workflows must remain useful without network or AI availability.
6. After source changes, refresh `SHA256SUMS.txt` with `python3 scripts/update-checksums.py` and include it in the same commit. Dependabot updates are checked by the normal test jobs; the checksum step is skipped for its automated commits because Dependabot cannot regenerate that manifest.
