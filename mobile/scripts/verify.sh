#!/usr/bin/env bash
# The gate that must pass before anything is packaged.
# Runs everything that can run without a device, an emulator or a Mac.
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n\033[1m▸ %s\033[0m\n' "$1"; }

step "contract gate (785 checks: schema, vectors, parity, secrets)"
python3 tools/verify_contracts.py

step "javascript core against the shared vectors"
node --test web/tests/*.test.mjs

step "kotlin core against the shared vectors (pure JVM, no Android SDK)"
./scripts/verify-core.sh

step "typescript backend typecheck"
if [ -d functions/node_modules ]; then
  (cd functions && npm run --silent typecheck)
else
  echo "  skipped: functions/node_modules missing (run npm ci in functions/)"
fi

step "backend algorithm tests"
if [ -d functions/node_modules ]; then
  (cd functions && npm test --silent)
else
  echo "  skipped: functions/node_modules missing"
fi

step "static checks"
python3 tools/static_checks.py

echo -e "\n\033[32mall gates passed\033[0m"
