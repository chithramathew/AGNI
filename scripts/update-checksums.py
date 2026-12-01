#!/usr/bin/env python3
"""Refresh the repository integrity list used by the CI checksum gate."""
from __future__ import annotations

import hashlib
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parent.parent
raw = subprocess.check_output(
    ["git", "ls-files", "-z", "-c", "-o", "--exclude-standard"], cwd=root
)
paths = sorted({Path(item.decode()) for item in raw.split(b"\0") if item})
paths = [path for path in paths if path.as_posix() != "SHA256SUMS.txt"]
lines = []
for path in paths:
    digest = hashlib.sha256((root / path).read_bytes()).hexdigest()
    lines.append(f"{digest}  {path.as_posix()}\n")
(root / "SHA256SUMS.txt").write_text("".join(lines), encoding="utf-8")
print(f"updated SHA256SUMS.txt with {len(lines)} files")
