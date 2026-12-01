#!/usr/bin/env python3
"""Build the full downloadable AGNI master zip (public/agni-master.zip).

This is the canonical, REPRODUCIBLE release build for the complete AGNI
project — the single archive submitted to the Firebase Studio hackathon.

Reproducibility guarantees:
  - fixed member order (sorted paths)
  - fixed member timestamps (SOURCE_DATE_EPOCH, default 2026-01-01T00:00:00Z)
  - fixed create system + permissions, UTF-8 names
  - SHA256SUMS.txt inside the archive covers every member
  - same tree + same zlib  =>  byte-identical zip (verify the sidecar hash)

What goes in:
  - AGNI/                    <- everything extracts into one clean folder
  - src/                     <- all application code (React views, API routes, libs)
  - prisma/                  <- database schema
  - public/                  <- assets, fonts, PWA files + agni-edu.html standalone SPA
  - scripts/                 <- this builder + helpers
  - android/                 <- native Kotlin/Compose companion app (Room + Firebase AI Logic)
  - mini-services/           <- optional service scaffolding
  - firestore.rules          <- production Firestore security rules
  - db/.gitkeep              <- so the SQLite folder exists on first run
  - all root configs: package.json, bun.lock, next.config.ts, tsconfig.json,
    tailwind.config.ts, postcss.config.mjs, components.json, eslint.config.mjs,
    Caddyfile, .env.example, .gitignore, next-env.d.ts
  - README.md, LICENSE, NOTICE, AGNI-FINALIZATION-REPORT.md,
    HYBRID_AI_IMPLEMENTATION.md

What stays out:
  node_modules, .next, .git, reference/ (upstream study repos), tool-results/,
  upload/, download/, examples/, tests/, skills/, .zscripts,
  dev/server logs, databases, any .zip (no nested archives).
"""

import hashlib
import os
import stat
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "agni-master.zip")
TOP = "AGNI"

# Reproducible timestamp (UTC): 2026-01-01T00:00:00Z
FIXED_EPOCH = (2026, 1, 1, 0, 0, 0)

INCLUDE_DIRS = ["src", "prisma", "public", "scripts", "android", "mobile", "mini-services", "db"]
INCLUDE_FILES = [
    "README.md",
    "LICENSE",
    "NOTICE",
    "package.json",
    "bun.lock",
    "next.config.ts",
    "next-env.d.ts",
    "tsconfig.json",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "components.json",
    "eslint.config.mjs",
    "firestore.rules",
    "Caddyfile",
    ".env.example",
    ".gitignore",
    "AGNI-FINALIZATION-REPORT.md",
    "HYBRID_AI_IMPLEMENTATION.md",
]
EXCLUDE_DIRS = {
    "node_modules",
    ".next",
    ".git",
    "__pycache__",
    "tool-results",
    "reference",
    "upload",
    "download",
    "examples",
    "tests",
    "skills",
    ".zscripts",
    "assets_readme",
    "build",
    ".build",
    ".tooling",
    ".gradle",
    "Carthage",
}
EXCLUDE_SUFFIXES = (".zip", ".db", ".log", ".tsbuildinfo", ".sqlite", "-journal", ".sha256")


def should_include(path: str) -> bool:
    name = os.path.basename(path)
    rel_parts = os.path.relpath(path, ROOT).split(os.sep)
    if rel_parts[:3] == ["mobile", "functions", "lib"]:
        return False
    if name in EXCLUDE_DIRS:
        return False
    if path.endswith(EXCLUDE_SUFFIXES):
        return False
    return True


def collect() -> list[str]:
    """Return sorted list of (absolute_path, archive_path) tuples."""
    entries: list[tuple[str, str]] = []

    for dirname in INCLUDE_DIRS:
        base = os.path.join(ROOT, dirname)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = sorted(d for d in dirnames if should_include(os.path.join(dirpath, d)))
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                if not should_include(full):
                    continue
                rel = os.path.relpath(full, ROOT)
                # keep db/.gitkeep but skip any real database content
                if rel.startswith("db/") and fn != ".gitkeep":
                    continue
                # android: skip gradle wrapper binaries if any appear
                if rel.startswith("android/") and fn in ("gradlew", "gradlew.bat"):
                    continue
                entries.append((full, rel))

    for fn in INCLUDE_FILES:
        full = os.path.join(ROOT, fn)
        if os.path.isfile(full):
            entries.append((full, fn))

    return sorted(entries, key=lambda e: e[1])


MANIFEST_HEADER = """AGNI — Open Source Learning Intelligence
Master archive manifest (reproducible release)
================================================

Build epoch: {epoch} (SOURCE_DATE_EPOCH — fixed for reproducibility)
Files     : {count} (see SHA256SUMS.txt for per-file checksums)
Zip SHA-256: see the agni-master.zip.sha256 sidecar distributed with this file
  (the archive cannot contain its own hash — SHA256SUMS.txt covers members).

Reproduce:
    SOURCE_DATE_EPOCH is fixed to {epoch} and member order is deterministic —
    rebuilding the same tree with `python3 scripts/build-master.py` yields a
    byte-identical archive. Compare with the .sha256 sidecar.

Quick start (inside this folder):
    bun install            # or npm install
    cp .env.example .env   # SQLite URL + optional Firebase config, no secrets
    bun run db:generate
    bun run db:push        # create the schema
    bun run dev            # http://localhost:3000

Optional real Firebase AI Logic: fill NEXT_PUBLIC_FIREBASE_* in .env from
your Firebase project. Without them AGNI runs on its own
Firebase-compatible backend with the same client API.

Also included:
  - public/agni-edu.html — fully self-contained offline single-file edition.
    Open it directly in any browser; no install, no server, no network.
  - android/ — native Kotlin/Compose companion app (Room offline store +
    outbox + Firebase AI Logic). See android/README.md.
  - mobile/ — shared-contract Android, iOS, and PWA clients with their own
    Firebase Functions backend. See mobile/README.md.
  - firestore.rules — production Firestore security rules (auth + ownership).

The root application is MIT-licensed (LICENSE). The mobile workspace is
Apache-2.0 licensed (mobile/LICENSE and mobile/NOTICE).
"""


def member_info(arcname: str, size: int, source_mode: int = 0o644) -> zipfile.ZipInfo:
    """Deterministic ZipInfo: fixed clock, permissions, and encoding flags."""
    zi = zipfile.ZipInfo(arcname, date_time=FIXED_EPOCH)
    zi.compress_type = zipfile.ZIP_DEFLATED
    zi.create_system = 3  # unix
    zi.external_attr = (stat.S_IFREG | (source_mode & 0o777)) << 16
    zi.flag_bits |= 0x800  # UTF-8 file names
    zi.file_size = size
    return zi


def main() -> None:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if os.path.exists(OUT):
        os.remove(OUT)

    entries = collect()

    # SHA256SUMS covers every member of the archive (computed pre-write).
    hashes = {rel: hashlib.sha256(open(full, "rb").read()).hexdigest() for full, rel in entries}
    sums_text = "".join(f"{digest}  AGNI/{rel}\n" for rel, digest in sorted(hashes.items()))

    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for full, rel in entries:
            data = open(full, "rb").read()
            source_mode = os.stat(full).st_mode & 0o777
            z.writestr(member_info(os.path.join(TOP, rel), len(data), source_mode), data)
        z.writestr(member_info(os.path.join(TOP, "SHA256SUMS.txt"), len(sums_text.encode())), sums_text)

        manifest = MANIFEST_HEADER.format(
            count=len(entries) + 2,
            epoch=f"{FIXED_EPOCH[0]}-{FIXED_EPOCH[1]:02d}-{FIXED_EPOCH[2]:02d}T{FIXED_EPOCH[3]:02d}:{FIXED_EPOCH[4]:02d}Z",
        )
        z.writestr(member_info(os.path.join(TOP, "AGNI-MANIFEST.txt"), len(manifest.encode())), manifest)

    # IMPORTANT: hash only after the ZipFile context closes — the central
    # directory is flushed on close, and hashing inside the block produced a
    # wrong digest (the pre-CD prefix).
    with open(OUT, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()

    size = os.path.getsize(OUT)
    sidecar = f"{sha}  agni-master.zip\n"
    with open(OUT + ".sha256", "w") as f:
        f.write(sidecar)

    print(f"built {OUT}: {len(entries) + 2} files, {size / 1024 / 1024:.2f} MB")
    print(f"sha256  {sha}")
    print(f"sidecar {OUT}.sha256")


if __name__ == "__main__":
    main()
