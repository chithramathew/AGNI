#!/usr/bin/env python3
"""Verify AGNI release sidecar, embedded checksums, and packaging exclusions."""
import hashlib
import pathlib
import sys
import zipfile

archive = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "dist/agni-master.zip")
sidecar = pathlib.Path(str(archive) + ".sha256")
expected = sidecar.read_text(encoding="utf-8").split()[0]
actual = hashlib.sha256(archive.read_bytes()).hexdigest()
if actual != expected:
    raise SystemExit(f"archive SHA-256 mismatch: {actual} != {expected}")

with zipfile.ZipFile(archive) as package:
    names = package.namelist()
    if "AGNI/SHA256SUMS.txt" not in names:
        raise SystemExit("archive is missing AGNI/SHA256SUMS.txt")
    manifest = package.read("AGNI/SHA256SUMS.txt").decode("utf-8").splitlines()
    for line in manifest:
        digest, member = line.split("  ", 1)
        if hashlib.sha256(package.read(member)).hexdigest() != digest:
            raise SystemExit(f"member checksum mismatch: {member}")

    forbidden = [
        name for name in names
        if name.rsplit("/", 1)[-1] in {".env", ".env.local", ".env.production"}
        or name.endswith((".db", ".sqlite", ".sqlite-journal", ".log"))
        or "/node_modules/" in name
        or "/.next/" in name
    ]
    if forbidden:
        raise SystemExit(f"release contains excluded local files: {forbidden[:10]}")

    manifest_text = package.read("AGNI/AGNI-MANIFEST.txt").decode("utf-8")
    if "licensed under MIT" not in manifest_text:
        raise SystemExit("release manifest does not match the MIT project license")

print(f"Verified {len(names)} archive members and {len(manifest)} embedded checksums.")
print(f"SHA-256: {actual}")
