#!/usr/bin/env bash
# Reproducible release build. Same inputs → same artefact hash.
#
# Environment that must be set for a signed build:
#   AGNI_ANDROID_KEYSTORE, AGNI_ANDROID_KEY_ALIAS, AGNI_KEYSTORE_PASSWORD,
#   AGNI_KEY_PASSWORD, AGNI_DEVELOPMENT_TEAM, AGNI_GOOGLE_WEB_CLIENT_ID
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="${1:-1.0.0}"
BUILD="${2:-1}"
STAMP="${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct 2>/dev/null || date +%s)}"
export SOURCE_DATE_EPOCH="$STAMP"

echo "▸ version $VERSION ($BUILD), SOURCE_DATE_EPOCH=$STAMP"

echo "▸ contract gate"
python3 tools/verify_contracts.py

echo "▸ android app bundle"
(cd android && ./gradlew --no-daemon :app:bundleRelease \
  -Pagni.buildEnv=prod \
  -PversionName="$VERSION" -PversionCode="$BUILD")

echo "▸ ios archive (requires macOS)"
if [[ "$(uname)" == "Darwin" ]]; then
  (cd ios && xcodebuild -project Agni.xcodeproj -scheme Agni \
    -configuration Release -destination 'generic/platform=iOS' \
    -archivePath "build/Agni-$VERSION.xcarchive" archive)
else
  echo "  skipped: not macOS — CI runs this on a macos runner"
fi

echo "▸ checksums"
mkdir -p dist
sha256sum android/app/build/outputs/bundle/release/app-release.aab > "dist/agni-$VERSION.sha256" 2>/dev/null || true
echo "done"
