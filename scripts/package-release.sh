#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mkdir -p dist
python3 scripts/update-checksums.py
python3 - <<'PY'
from pathlib import Path
for name in (
    "public/agni-master.zip",
    "public/agni-master.zip.sha256",
    "dist/agni-master.zip",
    "dist/agni-master.zip.sha256",
):
    Path(name).unlink(missing_ok=True)
PY

echo "[1/4] Typecheck"
npm run typecheck
echo "[2/4] Lint and production build"
npm run lint
npm run build
echo "[3/4] Production security regression tests"
npm test
echo "[4/4] Build and verify the release archive"
python3 scripts/build-master.py
python3 scripts/verify-release.py dist/agni-master.zip

echo "Release ready: $ROOT_DIR/dist/agni-master.zip"
