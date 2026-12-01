#!/usr/bin/env bash
# Regenerates Agni.xcodeproj from project.yml. The .xcodeproj is never committed.
set -euo pipefail
cd "$(dirname "$0")/../ios"

command -v xcodegen >/dev/null 2>&1 || {
  echo "xcodegen is required: brew install xcodegen" >&2
  exit 1
}

xcodegen generate --spec project.yml
echo "→ Agni.xcodeproj generated"
