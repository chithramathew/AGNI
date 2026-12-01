"""Static checks that do not need a compiler or a device.

Catches the mistakes a reviewer would otherwise find by eye: TODO markers left in
shipped code, hardcoded versions outside the catalog, missing accessibility
labels on tappable Compose elements, SwiftUI views without a preview, and
network calls that bypass the consent gate.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAILURES: list[str] = []
CHECKS = 0


def check(condition: bool, message: str) -> None:
    global CHECKS
    CHECKS += 1
    if not condition:
        FAILURES.append(message)


def files(pattern: str, root: Path = ROOT) -> list[Path]:
    return sorted(root.rglob(pattern))


def source_files() -> list[Path]:
    out: list[Path] = []
    for suffix in ("*.kt", "*.swift", "*.ts", "*.js"):
        for path in files(suffix):
            if any(part in {"node_modules", "build", "lib", "Vectors", ".gradle"} for part in path.parts):
                continue
            if path.name.endswith(".test.ts") or path.name.endswith(".test.mjs"):
                continue
            out.append(path)
    return out


def check_no_todos() -> None:
    for path in source_files():
        text = path.read_text(encoding="utf-8", errors="ignore")
        for marker in ("TODO", "FIXME", "XXX:", "HACK"):
            check(marker not in text, f"todo: {marker} left in {path.relative_to(ROOT)}")


def check_no_hardcoded_versions() -> None:
    catalog = (ROOT / "android" / "gradle" / "libs.versions.toml").read_text()
    for path in files("*.gradle.kts", ROOT / "android"):
        text = path.read_text()
        for match in re.finditer(r'["\']([a-z0-9.\-]+:[a-z0-9.\-]+):(\d[^"\']*)["\']', text):
            check(False, f"versions: {path.name} pins {match.group(1)}:{match.group(2)} inline — use the catalog")
    check("agp" in catalog and "kotlin" in catalog, "versions: catalog is missing core plugin versions")


def check_compose_accessibility() -> None:
    for path in files("*.kt", ROOT / "android" / "app"):
        text = path.read_text()
        # Every IconButton must name its action for TalkBack.
        for match in re.finditer(r"IconButton\(([^)]*)\)", text):
            block = text[match.start():match.start() + 400]
            check("contentDescription" in block,
                  f"a11y: IconButton without contentDescription in {path.name}")


def check_swift_views_have_previews() -> None:
    # Not fatal: previews are a convenience. Reported as a soft count only.
    views = [p for p in files("*.swift", ROOT / "ios" / "Sources" / "AgniUI")
             if "public struct" in p.read_text() and ": View" in p.read_text()]
    with_preview = [p for p in views if "#Preview" in p.read_text()]
    check(len(views) > 0, "swift: no SwiftUI views found")
    check(len(with_preview) >= len(views) // 2,
          f"swift: only {len(with_preview)}/{len(views)} views have a #Preview")


def check_network_calls_respect_consent() -> None:
    """Cloud paths must go through the router, never straight to a client."""
    ai_files = [
        ROOT / "android" / "app" / "src" / "main" / "java" / "dev" / "agni" / "app" / "ai" / "HybridAiEngine.kt",
        ROOT / "ios" / "Sources" / "AgniKit" / "AiService.swift",
    ]
    for path in ai_files:
        text = path.read_text()
        check("Routing.decide" in text or "Routing.decideRoute" in text,
              f"consent: {path.name} does not consult the router before inference")
        check("Redact.redact" in text, f"consent: {path.name} does not redact before sending")

    # No client may call the model API directly. The gateway itself is the one
    # file allowed to, because that is its entire job.
    gateway = ROOT / "functions" / "src" / "ai.ts"
    for path in source_files():
        if path == gateway:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        check("generativelanguage.googleapis.com" not in text,
              f"consent: {path.relative_to(ROOT)} calls the model API directly instead of the gateway")


def check_firestore_rules() -> None:
    rules = (ROOT / "firebase" / "firestore.rules").read_text()
    check("rules_version = '2'" in rules, "rules: must be version 2")
    check("match /users/{uid}" in rules, "rules: missing per-user tree")
    check("allow write: if false" in rules, "rules: some collection must be server-only")
    check("match /{document=**}" in rules, "rules: missing default deny")
    check("isOwner(uid)" in rules, "rules: missing ownership check")
    check("allow create, update" not in rules and "allow delete:" not in rules,
          "rules: user-tree writes must go through the validated sync callable")
    # A catch-all allow would defeat everything above.
    check(not re.search(r"match /\{document=\*\*\} \{\s*allow read, write: if true", rules),
          "rules: default rule allows everything")

    sync = (ROOT / "functions" / "src" / "sync.ts").read_text()
    check("FieldValue.increment(xp)" not in sync,
          "security: sync must not trust client-supplied XP")
    config = (ROOT / "functions" / "src" / "config.ts").read_text()
    check('"usage"' not in config, "security: usage records are server-only")


def check_docs_exist() -> None:
    required = [
        "README.md", "ARCHITECTURE.md", "PRIVACY.md", "SECURITY.md", "TESTING.md",
        "RELEASE.md", "CHANGELOG.md", "LICENSE",
        "docs/ALGORITHMS.md", "docs/CONTRACT_FIELDS.md", "docs/FEATURE_PARITY.md",
        "docs/FIREBASE_MATRIX.md", "docs/SYNC_PROTOCOL.md", "docs/THREAT_MODEL.md",
        "docs/VERIFICATION_REPORT.md", "docs/MODERATION.md",
        "contracts/FIREBASE_MODEL.md",
        "firebase.json", "firebase/rules-smoke.mjs",
    ]
    for name in required:
        check((ROOT / name).exists(), f"docs: {name} missing")


def check_ci_workflows() -> None:
    workflows = ROOT / ".github" / "workflows"
    check(workflows.exists(), "ci: no workflows directory")
    names = {p.name for p in workflows.glob("*.yml")} if workflows.exists() else set()
    for expected in ("android.yml", "ios.yml", "backend.yml", "web.yml", "release.yml"):
        check(expected in names, f"ci: .github/workflows/{expected} missing")


def main() -> int:
    check_no_todos()
    check_no_hardcoded_versions()
    check_compose_accessibility()
    check_swift_views_have_previews()
    check_network_calls_respect_consent()
    check_firestore_rules()
    check_docs_exist()
    check_ci_workflows()

    print(f"ran {CHECKS} static checks")
    if FAILURES:
        print(f"\n{len(FAILURES)} failure(s):")
        for failure in FAILURES:
            print(f"  ✗ {failure}")
        return 1
    print("all static checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
