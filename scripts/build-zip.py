#!/usr/bin/env python3
"""Build the downloadable full-stack AGNI zip (public/agni-fullstack.zip).

Includes the complete Next.js + Prisma source; excludes build output,
dependencies, databases, uploads and the zip itself.
"""

import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "agni-fullstack.zip")

INCLUDE_DIRS = ["src", "prisma", "public", "db"]
INCLUDE_FILES = [
    "package.json",
    "bun.lock",
    "README.md",
    "LICENSE",
    "NOTICE",
    "next.config.ts",
    "tsconfig.json",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "components.json",
    "eslint.config.mjs",
    "Caddyfile",
]
EXCLUDE_NAMES = {"node_modules", ".next", ".git", "__pycache__"}
EXCLUDE_SUFFIXES = (".zip", ".db", ".log", ".tsbuildinfo")


def should_include(path: str) -> bool:
    name = os.path.basename(path)
    if name in EXCLUDE_NAMES:
        return False
    if path.endswith(EXCLUDE_SUFFIXES):
        return False
    return True


def main() -> None:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if os.path.exists(OUT):
        os.remove(OUT)

    count = 0
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for entry in INCLUDE_DIRS:
            base = os.path.join(ROOT, entry)
            if not os.path.isdir(base):
                continue
            for dirpath, dirnames, filenames in os.walk(base):
                dirnames[:] = [d for d in dirnames if should_include(os.path.join(dirpath, d))]
                for fn in sorted(filenames):
                    full = os.path.join(dirpath, fn)
                    if not should_include(full):
                        continue
                    rel = os.path.join("agni", os.path.relpath(full, ROOT))
                    z.write(full, rel)
                    count += 1

        for fn in INCLUDE_FILES:
            full = os.path.join(ROOT, fn)
            if os.path.isfile(full) and should_include(full):
                z.write(full, os.path.join("agni", fn))
                count += 1

    size = os.path.getsize(OUT)
    print(f"built {OUT}: {count} files, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
