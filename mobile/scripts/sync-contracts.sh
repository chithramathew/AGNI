#!/usr/bin/env bash
# Copies the canonical contract artefacts into every platform that vendors them.
# Run after changing contracts/ or tools/reference.py; CI fails if it was skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ regenerating vectors from the reference implementation"
python3 tools/reference.py contracts/vectors >/dev/null
python3 tools/gen_models.py >/dev/null

echo "→ vendoring into Android, iOS and web"
mkdir -p android/app/src/main/assets ios/Sources/AgniUI/Resources ios/Tests/AgniCoreTests/Vectors
cp contracts/seed/curriculum.json android/app/src/main/assets/curriculum.json
cp contracts/seed/curriculum.json ios/Sources/AgniUI/Resources/curriculum.json
cp contracts/seed/curriculum.json web/curriculum.json
cp contracts/vectors/*.json ios/Tests/AgniCoreTests/Vectors/

echo "→ verifying"
python3 tools/verify_contracts.py
