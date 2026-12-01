# Contributing to AGNI

1. Fork or branch from `release/firebase-hybrid` on `https://github.com/chithramathew/AGNI`.
2. Run `bun install` and `bun run db:generate`.
3. Verify `bun run typecheck`, `bun run lint`, and `bun run build` before opening a pull request.
4. Keep offline-first guarantees intact: core learning workflows must never require network or AI availability.
5. Run `python3 scripts/update-checksums.py` after source changes so the CI integrity gate remains current.
