#!/usr/bin/env python3
"""Regenerate the repository integrity manifest for included source files."""

from __future__ import annotations

import hashlib
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "SHA256SUMS.txt"


def main() -> None:
    raw_paths = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        cwd=ROOT,
    )
    paths = sorted(
        {
            Path(raw.decode("utf-8"))
            for raw in raw_paths.split(b"\0")
            if raw and raw.decode("utf-8") != "SHA256SUMS.txt"
        },
        key=lambda path: path.as_posix(),
    )

    lines = []
    for relative in paths:
        full = ROOT / relative
        if full.is_file():
            digest = hashlib.sha256(full.read_bytes()).hexdigest()
            lines.append(f"{digest}  {relative.as_posix()}\n")

    MANIFEST.write_text("".join(lines), encoding="utf-8")
    print(f"Updated {MANIFEST.name}: {len(lines)} files")


if __name__ == "__main__":
    main()
