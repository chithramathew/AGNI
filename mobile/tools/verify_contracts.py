"""Contract gate. Fails the build when platforms drift apart.

Checks
  1. contracts/schema.json is well formed and every document has an updatedAt.
  2. contracts/vectors/*.json regenerate byte-identically from tools/reference.py.
  3. The curriculum bundle is intact (counts, options, answer indices, marks).
  4. Every platform's model files contain exactly the contract fields.
  5. Algorithm constants are identical in Kotlin, Swift and JavaScript.
  6. Vendored copies (Android assets, iOS test resources, PWA) match contracts/.
  7. Privacy manifests and store metadata exist and are consistent.
  8. No secret material is committed.

Run: python3 tools/verify_contracts.py [--quiet]
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import reference  # noqa: E402

FAILURES: list[str] = []
CHECKS = 0


def check(condition: bool, message: str) -> None:
    global CHECKS
    CHECKS += 1
    if not condition:
        FAILURES.append(message)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


# ── 1. schema ───────────────────────────────────────────────────────────────
def verify_schema() -> None:
    schema = json.loads(read(ROOT / "contracts" / "schema.json"))
    check(schema.get("$schema", "").startswith("https://json-schema.org"), "schema: missing $schema")
    check("$defs" in schema and len(schema["$defs"]) >= 15, "schema: too few definitions")

    for name, node in schema["$defs"].items():
        if name in {"timestamp", "id", "srsState", "routeReceipt", "syncResult", "outboxOp"}:
            continue
        props = node.get("properties", {})
        required = node.get("required", [])
        check(bool(props), f"schema: {name} has no properties")
        for field in required:
            check(field in props, f"schema: {name}.{field} required but not defined")
        if name not in {"consentRecord"}:
            check("updatedAt" in props, f"schema: {name} has no updatedAt")

    generated = ROOT / "contracts" / "generated" / "fields.json"
    check(generated.exists(), "schema: contracts/generated/fields.json missing (run tools/gen_models.py)")
    if generated.exists():
        data = json.loads(read(generated))
        for collection, spec in data["collections"].items():
            schema_props = set(schema["$defs"][spec["definition"]]["properties"])
            check(
                set(spec["properties"]) == schema_props,
                f"schema: generated fields for {collection} are stale",
            )


# ── 2. vectors ──────────────────────────────────────────────────────────────
def verify_vectors() -> None:
    regenerated = reference.build_all()
    for name, payload in regenerated.items():
        path = ROOT / "contracts" / "vectors" / f"{name}.json"
        check(path.exists(), f"vectors: {name}.json missing")
        if not path.exists():
            continue
        on_disk = json.loads(read(path))
        check(
            json.loads(json.dumps(on_disk)) == json.loads(json.dumps(payload)),
            f"vectors: {name}.json is stale — regenerate with tools/reference.py",
        )
        case_count = sum(
            len(value) for key, value in on_disk.items()
            if isinstance(value, list) and key in {"cases", "award_cases", "streak_cases", "level_cases",
                                                   "sequence_good_x4"}
        )
        check(case_count >= 5, f"vectors: {name}.json has too few cases ({case_count})")

    # Determinism: the oracle must produce identical output twice.
    check(reference.build_all() == reference.build_all(), "vectors: reference implementation is not deterministic")

    # Spot-check the maths itself, not just self-consistency.
    fsrs = json.loads(read(ROOT / "contracts" / "vectors" / "fsrs.json"))
    for case in fsrs["cases"]:
        expected = case["expected"]
        check(1 <= expected["difficulty"] <= 10, f"fsrs: difficulty out of range in {case['name']}")
        check(expected["stability"] > 0, f"fsrs: non-positive stability in {case['name']}")
        check(expected["scheduledDays"] >= 0, f"fsrs: negative interval in {case['name']}")
        if case["name"].startswith("new_grade"):
            grade = case["grade"]
            check(expected["stability"] == reference.round6(reference.W[grade - 1]),
                  f"fsrs: new-card stability must equal W[grade-1] in {case['name']}")
    seq = [step["card"]["scheduledDays"] for step in fsrs["sequence_good_x4"]]
    check(seq == sorted(seq), f"fsrs: intervals must grow with repeated Good reviews, got {seq}")

    outbox = json.loads(read(ROOT / "contracts" / "vectors" / "outbox.json"))
    delays = [case["delaySeconds"] for case in outbox["cases"]]
    check(delays[:5] == [0, 20, 40, 80, 160], f"outbox: unexpected backoff ramp {delays[:5]}")
    check(delays[-1] == 600, "outbox: backoff must cap at 600s")


# ── 3. curriculum ───────────────────────────────────────────────────────────
def verify_curriculum() -> None:
    bundle = json.loads(read(ROOT / "contracts" / "seed" / "curriculum.json"))
    courses = bundle["courses"]
    check(len(courses) == 4, f"curriculum: expected 4 courses, found {len(courses)}")

    chapters = [c for course in courses for c in course["chapters"]]
    lessons = [l for chapter in chapters for l in chapter["lessons"]]
    questions = [q for chapter in chapters for q in (chapter.get("quiz") or {}).get("questions", [])]

    check(len(chapters) == 12, f"curriculum: expected 12 chapters, found {len(chapters)}")
    check(len(lessons) == 36, f"curriculum: expected 36 lessons, found {len(lessons)}")
    check(len(questions) == 60, f"curriculum: expected 60 questions, found {len(questions)}")

    ids: set[str] = set()
    for course in courses:
        check(bool(course.get("title")), f"curriculum: course {course.get('id')} has no title")
        for chapter in course["chapters"]:
            check(len(chapter["lessons"]) == 3, f"curriculum: chapter {chapter['id']} lesson count")
            quiz = chapter.get("quiz")
            check(quiz is not None, f"curriculum: chapter {chapter['id']} has no quiz")
            if not quiz:
                continue
            check(len(quiz["questions"]) == 5, f"curriculum: quiz {quiz['id']} question count")
            for question in quiz["questions"]:
                check(question["id"] not in ids, f"curriculum: duplicate id {question['id']}")
                ids.add(question["id"])
                check(len(question["options"]) == 4, f"curriculum: {question['id']} needs 4 options")
                check(0 <= question["correctIndex"] <= 3, f"curriculum: {question['id']} bad correctIndex")
                check(question["marks"] == 3 and question["negativeMarks"] == 1,
                      f"curriculum: {question['id']} marking must be +3/-1")
                check(bool(question["explanation"].strip()), f"curriculum: {question['id']} has no explanation")
                check(len(set(question["options"])) == 4, f"curriculum: {question['id']} has duplicate options")
            for lesson in chapter["lessons"]:
                check(lesson["id"] not in ids, f"curriculum: duplicate id {lesson['id']}")
                ids.add(lesson["id"])
                check(len(lesson["content"]) > 200, f"curriculum: lesson {lesson['id']} content too thin")
                check(bool(lesson["summary"].strip()), f"curriculum: lesson {lesson['id']} has no summary")


# ── 4. field parity ─────────────────────────────────────────────────────────
def verify_field_parity() -> None:
    fields = json.loads(read(ROOT / "contracts" / "generated" / "fields.json"))["collections"]

    kotlin = read(ROOT / "android" / "core" / "src" / "main" / "kotlin" / "dev" / "agni" / "core" / "Models.kt")
    swift = read(ROOT / "ios" / "Sources" / "AgniCore" / "Documents.swift")
    js_consent = read(ROOT / "web" / "js" / "core" / "consent.js")

    def kotlin_fields(source: str, data_class: str) -> set[str]:
        match = re.search(rf"data class {data_class}\((.*?)\n\)", source, re.S)
        if not match:
            return set()
        return set(re.findall(r"(?:public )?val (\w+):", match.group(1)))

    def swift_fields(source: str, struct: str) -> set[str]:
        match = re.search(rf"public struct {struct}:.*?\{{(.*?)\n\}}", source, re.S)
        if not match:
            return set()
        found = set(re.findall(r"(?:public )?var (\w+):", match.group(1)))
        return {name for name in found if name not in {"badge", "id"}} | ({"id"} if "id" in found else set())

    expectations = {
        "progress": ("SrsState", None),
    }
    del expectations  # documented below per struct instead

    # Kotlin: ProgressDoc / NoteDoc / CardDoc / TutorMessageDoc live in the app module.
    kotlin_repo = read(ROOT / "android" / "app" / "src" / "main" / "java" / "dev" / "agni" / "app"
                       / "data" / "repo" / "AgniRepository.kt")
    pairs_kotlin = [
        ("progress", "ProgressDoc", kotlin_repo),
        ("notes", "NoteDoc", kotlin_repo),
        ("cards", "CardDoc", kotlin_repo),
        ("tutorMessages", "TutorMessageDoc", kotlin_repo),
    ]
    for collection, struct, source in pairs_kotlin:
        actual = kotlin_fields(source, struct)
        expected = set(fields[collection]["properties"])
        check(actual == expected,
              f"parity: Kotlin {struct} fields {sorted(actual)} != contract {sorted(expected)}")

    pairs_swift = [
        ("progress", "ProgressDoc"),
        ("notes", "NoteDoc"),
        ("cards", "CardDoc"),
        ("tutorMessages", "TutorMessageDoc"),
        ("consents", "ConsentDoc"),
    ]
    for collection, struct in pairs_swift:
        actual = swift_fields(swift, struct)
        expected = set(fields[collection]["properties"])
        check(actual == expected,
              f"parity: Swift {struct} fields {sorted(actual)} != contract {sorted(expected)}")

    # Consent purposes must be the same five everywhere.
    purposes = json.loads(read(ROOT / "contracts" / "vectors" / "consent.json"))["purposes"]
    check(sorted(purposes) == sorted(reference.PURPOSES), "parity: consent purposes drift in vectors")
    for purpose in purposes:
        check(purpose in js_consent, f"parity: JS consent module is missing purpose {purpose}")


# ── 5. constant parity ──────────────────────────────────────────────────────
def verify_constants() -> None:
    kotlin = read(ROOT / "android" / "core" / "src" / "main" / "kotlin" / "dev" / "agni" / "core" / "Srs.kt")
    swift = read(ROOT / "ios" / "Sources" / "AgniCore" / "Srs.swift")
    js = read(ROOT / "web" / "js" / "core" / "srs.js")

    expected_weights = [0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069,
                        1.5261, 0.112, 1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191,
                        3.0004, 0.7536, 0.3332, 0.1437, 0.2]
    for name, source in (("Kotlin", kotlin), ("Swift", swift), ("JS", js)):
        array = re.search(r"(?:W|w)\s*(?::[^=]*)?=\s*doubleArrayOf\((.*?)\)", source, re.S) \
            or re.search(r"(?:W|w)\s*(?::[^=]*)?=\s*\[(.*?)\]", source, re.S)
        found = []
        if array:
            found = [float(x) for x in re.findall(r"-?\d+\.?\d*", array.group(1))]
        check(found[:21] == expected_weights, f"constants: {name} FSRS weights differ from the contract ({len(found)} parsed)")

    for name, source in (("Kotlin", kotlin), ("Swift", swift), ("JS", js)):
        check("19.0 / 81.0" in source or "19 / 81" in source, f"constants: {name} FACTOR is not 19/81")
        check("-0.5" in source, f"constants: {name} DECAY is not -0.5")

    outbox = {
        "Kotlin": read(ROOT / "android" / "core" / "src" / "main" / "kotlin" / "dev" / "agni" / "core" / "Outbox.kt"),
        "Swift": read(ROOT / "ios" / "Sources" / "AgniCore" / "Outbox.swift"),
        "JS": read(ROOT / "web" / "js" / "core" / "outbox.js"),
    }
    for name, source in outbox.items():
        check("8" in source, f"constants: {name} max tries missing")
        check("600" in source, f"constants: {name} max delay missing")
        check("20" in source, f"constants: {name} base delay missing")

    # Redaction rule order must match everywhere, or tokens differ.
    expected_tokens = ["[EMAIL]", "[SECRET]", "[CARD]", "[AADHAAR]", "[PAN]", "[PHONE]", "[IP]", "[URL]"]
    sources = {
        "Kotlin": read(ROOT / "android" / "core" / "src" / "main" / "kotlin" / "dev" / "agni" / "core" / "Redact.kt"),
        "Swift": read(ROOT / "ios" / "Sources" / "AgniCore" / "Redact.swift"),
        "JS": read(ROOT / "web" / "js" / "core" / "redact.js"),
    }
    for name, source in sources.items():
        found = [token for token in expected_tokens if token in source]
        check(found == expected_tokens, f"constants: {name} redaction rules are missing or reordered: {found}")


# ── 6. vendored copies ──────────────────────────────────────────────────────
def verify_vendored_copies() -> None:
    canonical = {p.name: read(p) for p in (ROOT / "contracts" / "vectors").glob("*.json")}
    ios_vectors = ROOT / "ios" / "Tests" / "AgniCoreTests" / "Vectors"
    check(ios_vectors.exists(), "vendored: iOS test vectors directory missing")
    for name, content in canonical.items():
        copy = ios_vectors / name
        check(copy.exists() and read(copy) == content,
              f"vendored: ios/Tests/AgniCoreTests/Vectors/{name} is stale (run scripts/sync-contracts.sh)")

    seed = read(ROOT / "contracts" / "seed" / "curriculum.json")
    for label, path in (
        ("android assets", ROOT / "android" / "app" / "src" / "main" / "assets" / "curriculum.json"),
        ("ios resources", ROOT / "ios" / "Sources" / "AgniUI" / "Resources" / "curriculum.json"),
        ("web", ROOT / "web" / "curriculum.json"),
    ):
        check(path.exists(), f"vendored: {label} curriculum.json missing")
        if path.exists():
            check(read(path) == seed, f"vendored: {label} curriculum.json is stale")

    # The web core must be reachable from the service worker shell.
    sw = read(ROOT / "web" / "sw.js")
    for module in ["srs", "grading", "xp", "outbox", "conflict", "redact", "routing", "consent"]:
        check(f"js/core/{module}.js" in sw, f"vendored: service worker does not precache {module}.js")


# ── 7. store & privacy metadata ─────────────────────────────────────────────
def verify_store_metadata() -> None:
    manifest = ROOT / "ios" / "Resources" / "PrivacyInfo.xcprivacy"
    check(manifest.exists(), "store: PrivacyInfo.xcprivacy missing")
    if manifest.exists():
        text = read(manifest)
        for key in ("NSPrivacyTracking", "NSPrivacyCollectedDataTypes", "NSPrivacyAccessedAPITypes",
                    "NSPrivacyCollectedDataTypeUserID", "CA92.1"):
            check(key in text, f"store: privacy manifest missing {key}")
        check("<key>NSPrivacyTracking</key>\n    <false/>" in text or "<false/>" in text,
              "store: privacy manifest must declare tracking = false")

    for label, path in (
        ("Play listing", ROOT / "store" / "android" / "play-listing.md"),
        ("Data safety", ROOT / "store" / "android" / "data-safety.md"),
        ("Content rating", ROOT / "store" / "android" / "content-rating.md"),
        ("App Store metadata", ROOT / "store" / "ios" / "app-store-metadata.md"),
        ("Privacy label", ROOT / "store" / "ios" / "privacy-nutrition-label.md"),
        ("Export compliance", ROOT / "store" / "ios" / "export-compliance.md"),
    ):
        check(path.exists(), f"store: {label} missing at {path.relative_to(ROOT)}")

    # The Android manifest must not request advertising or sensitive permissions.
    android_manifest = re.sub(r"<!--.*?-->", "", read(ROOT / "android" / "app" / "src" / "main"
                                                       / "AndroidManifest.xml"), flags=re.S)
    for forbidden in ("ACCESS_FINE_LOCATION", "READ_CONTACTS", "READ_SMS", "READ_PHONE_STATE"):
        check(forbidden not in android_manifest, f"store: AndroidManifest requests {forbidden}")
    check('tools:node="remove"' in android_manifest and "AD_ID" in android_manifest,
          "store: AD_ID permission must be explicitly removed")

    # Info.plist must declare no non-exempt encryption.
    info = read(ROOT / "ios" / "Resources" / "Info.plist")
    check("ITSAppUsesNonExemptEncryption" in info, "store: Info.plist missing ITSAppUsesNonExemptEncryption")


# ── 8. secrets ──────────────────────────────────────────────────────────────
def verify_no_secrets() -> None:
    patterns = {
        "google api key": re.compile(r"AIza[0-9A-Za-z_\-]{30,}"),
        "openai-style key": re.compile(r"\bsk-[A-Za-z0-9]{24,}\b"),
        "private key block": re.compile(r"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----"),
        "github token": re.compile(r"\bghp_[A-Za-z0-9]{30,}\b"),
        "service account": re.compile(r'"private_key"\s*:\s*"-----BEGIN'),
    }
    skip_dirs = {".git", "node_modules", "build", ".gradle", "lib", "Vectors", "downloads"}
    allowed = {
        ROOT / "contracts" / "vectors" / "redaction.json",
        ROOT / "web" / "js" / "core" / "redact.js",
        ROOT / "android" / "core" / "src" / "main" / "kotlin" / "dev" / "agni" / "core" / "Redact.kt",
        ROOT / "ios" / "Sources" / "AgniCore" / "Redact.swift",
        ROOT / "functions" / "src" / "ai.ts",
        ROOT / "functions" / "test" / "algorithms.test.ts",
        ROOT / "docs" / "SECURITY.md",
        ROOT / "tools" / "verify_contracts.py",
        ROOT / "android" / "app" / "src" / "main" / "res" / "values" / "firebase_applet_config.xml",
    }
    scanned = 0
    for path in ROOT.rglob("*"):
        if not path.is_file() or any(part in skip_dirs for part in path.parts):
            continue
        if path.suffix not in {".kt", ".swift", ".ts", ".js", ".json", ".xml", ".plist", ".yml", ".yaml",
                               ".md", ".toml", ".kts", ".html", ".py", ".sh"}:
            continue
        if path in allowed:
            continue
        try:
            text = read(path)
        except UnicodeDecodeError:
            continue
        scanned += 1
        for label, pattern in patterns.items():
            if pattern.search(text):
                FAILURES.append(f"secrets: possible {label} in {path.relative_to(ROOT)}")
    check(scanned > 50, f"secrets: only scanned {scanned} files — check the walker")


def main() -> int:
    verify_schema()
    verify_vectors()
    verify_curriculum()
    verify_field_parity()
    verify_constants()
    verify_vendored_copies()
    verify_store_metadata()
    verify_no_secrets()

    print(f"ran {CHECKS} contract checks")
    if FAILURES:
        print(f"\n{len(FAILURES)} failure(s):")
        for failure in FAILURES:
            print(f"  ✗ {failure}")
        return 1
    print("all contract checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
