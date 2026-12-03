#!/usr/bin/env bash
set -euo pipefail

LIVE_URL="${1:?Usage: ./scripts/verify-live.sh https://your-live-domain.com}"
LIVE_URL="${LIVE_URL%/}"

check_status() {
  local label="$1" expected="$2" url="$3" method="$4" body="$5"
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' -X "$method" "$url" \
    -H 'Content-Type: application/json' --data "$body")"
  printf '%s -> HTTP %s (expected %s)\n' "$label" "$code" "$expected"
  case "$expected" in
    401) [[ "$code" == "401" ]] ;;
    401-or-403) [[ "$code" == "401" || "$code" == "403" ]] ;;
    *) return 2 ;;
  esac
}

check_status "/api/ai/tutor" 401 "$LIVE_URL/api/ai/tutor" POST '{"prompt":"anonymous perimeter check"}'
check_status "/api/sync" 401 "$LIVE_URL/api/sync" POST '{"deviceId":"probe","ops":[]}'
check_status "/api/remote-config" 401-or-403 "$LIVE_URL/api/remote-config" POST '{"key":"onDeviceEnabled","value":"false"}'

zip_probe="$(mktemp)"
trap 'rm -f "$zip_probe"' EXIT
curl -sS --range 0-1 --max-time 20 --max-filesize 1024 -o "$zip_probe" "$LIVE_URL/agni-master.zip" 2>/dev/null || true
zip_magic="$(od -An -N2 -tx1 "$zip_probe" | tr -d ' \n')"
if [[ "$zip_magic" == "504b" ]]; then
  echo "Source ZIP is publicly exposed at /agni-master.zip." >&2
  exit 1
fi
echo "Source ZIP is not served as a public ZIP download."
echo "Perimeter checks passed. Separately sign in, issue a tutor request and sync, then confirm verified App Check traffic in Firebase Console before enabling enforcement."
