#!/usr/bin/env bash
# Compiles and tests the pure-Kotlin core without the Android SDK.
# Uses the Gradle wrapper when a JDK is present; the full Gradle build (with the
# Android app module) runs in CI on a runner that has the SDK.
set -euo pipefail
cd "$(dirname "$0")/../android"

if ! command -v java >/dev/null 2>&1; then
  echo "  skipped: no JDK on PATH"
  exit 0
fi

./gradlew --no-daemon -Pagni.coreOnly=true :core:test "$@"
