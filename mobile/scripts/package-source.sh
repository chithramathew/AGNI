#!/usr/bin/env bash
# Deterministic source archive: sorted members, fixed mtimes, fixed permissions,
# no build output, no secrets. Two runs produce byte-identical files.
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="${1:-dist/agni-mobile-source.zip}"
mkdir -p "$(dirname "$OUT")"
rm -f "$OUT"

python3 - "$OUT" <<'PY'
import os, sys, zipfile, hashlib, stat
from pathlib import Path

root = Path.cwd()
out = Path(sys.argv[1]).resolve()
EXCLUDE_DIRS = {".git", "node_modules", "build", ".gradle", "lib", "dist", "__pycache__",
                ".idea", ".next", ".build", ".tooling", "DerivedData", "Pods", ".swiftpm", "Carthage"}
# Build outputs are excluded, but the Gradle wrapper jar is part of the source:
# without it `./gradlew` cannot bootstrap.
EXCLUDE_SUFFIX = {".aab", ".apk", ".ipa", ".class", ".jar", ".log", ".DS_Store"}
KEEP_NAMES = {"gradle-wrapper.jar", "gradlew"}
EXCLUDE_NAMES = {"GoogleService-Info.plist", "google-services.json", ".env", "local.properties"}

members = []
for path in sorted(root.rglob("*")):
    rel = path.relative_to(root)
    if any(part in EXCLUDE_DIRS for part in rel.parts):
        continue
    if not path.is_file():
        continue
    if path.name in KEEP_NAMES:
        members.append(rel)
        continue
    if path.suffix in EXCLUDE_SUFFIX or path.name in EXCLUDE_NAMES:
        continue
    members.append(rel)

stamp = (2026, 12, 1, 0, 0, 0)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel in members:
        source = root / rel
        info = zipfile.ZipInfo(str(rel), date_time=stamp)
        # Store Unix mode bits so the wrapper and maintenance scripts remain
        # executable after unzip. Normal files stay 0644; executable source
        # files retain their source mode. Setting create_system is required for
        # Unix unzip tools to honor these attributes.
        mode = stat.S_IFREG | (source.stat().st_mode & 0o777)
        info.create_system = 3
        info.external_attr = mode << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        zf.writestr(info, source.read_bytes())

digest = hashlib.sha256(out.read_bytes()).hexdigest()
print(f"{len(members)} files -> {out.name}")
print(f"sha256 {digest}")
Path(str(out) + ".sha256").write_text(f"{digest}  {out.name}\n")
PY
