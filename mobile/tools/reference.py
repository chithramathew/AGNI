"""AGNI reference implementation (A1-A8 of docs/ALGORITHMS.md).

This module is the normative oracle: it generates contracts/vectors/*.json and
re-derives them during verification. Kotlin, Swift and JavaScript ports are
tested against the output of this file, not against each other.
"""
from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass, field
from typing import Any

# ── shared constants ────────────────────────────────────────────────────────
DAY_MS = 86_400_000
W = [0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069, 1.5261,
     0.112, 1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191, 3.0004, 0.7536,
     0.3332, 0.1437, 0.2]
DECAY = -0.5
FACTOR = 19.0 / 81.0
R_TARGET = 0.9
MIN_INTERVAL_DAYS = 1
MAX_INTERVAL_DAYS = 36500
STATE_NEW, STATE_LEARNING, STATE_REVIEW, STATE_RELEARNING = 0, 1, 2, 3
GRADE_AGAIN, GRADE_HARD, GRADE_GOOD, GRADE_EASY = 1, 2, 3, 4


def round6(x: float) -> float:
    """Round half up to 6 decimals (identical in Kotlin/Swift/JS)."""
    return math.floor(x * 1_000_000 + 0.5) / 1_000_000


def clamp(x: float, lo: float, hi: float) -> float:
    return lo if x < lo else hi if x > hi else x


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


# ── A1: AGNI-SRS v1 ─────────────────────────────────────────────────────────
def retrievability(elapsed_days: float, stability: float) -> float:
    if elapsed_days <= 0 or stability <= 0:
        return 1.0
    return (1.0 + FACTOR * elapsed_days / stability) ** DECAY


def initial_difficulty(grade: int) -> float:
    return clamp(W[4] - math.exp(W[5] * (grade - 1)) + 1.0, 1.0, 10.0)


def interval_days(stability: float) -> int:
    raw = stability / FACTOR * (R_TARGET ** (1.0 / DECAY) - 1.0)
    return int(clamp(round_half_up(raw), MIN_INTERVAL_DAYS, MAX_INTERVAL_DAYS))


def new_srs_state() -> dict[str, Any]:
    return {"stability": 0.0, "difficulty": 0.0, "reps": 0, "lapses": 0,
            "state": STATE_NEW, "scheduledDays": 0, "lastReview": None}


def review(card: dict[str, Any], grade: int, now_ms: int) -> dict[str, Any]:
    """Advance one card by one graded review. Pure: (card, grade, now) -> card'."""
    if grade < 1 or grade > 4:
        raise ValueError("grade must be 1..4")
    s = float(card["stability"])
    d = float(card["difficulty"])
    reps = int(card["reps"])
    lapses = int(card["lapses"])
    state = int(card["state"])
    last = card.get("lastReview")

    if state == STATE_NEW or reps == 0:
        s_new = W[grade - 1]
        d_new = initial_difficulty(grade)
        state_new = STATE_LEARNING if grade == GRADE_AGAIN else STATE_REVIEW
        scheduled = 0 if grade == GRADE_AGAIN else interval_days(s_new)
        return {"stability": round6(s_new), "difficulty": round6(d_new),
                "reps": 1, "lapses": 0, "state": state_new,
                "scheduledDays": scheduled, "lastReview": now_ms}

    elapsed = (now_ms - int(last)) / DAY_MS if last is not None else 0.0
    r = retrievability(elapsed, s)
    d_new = round6(clamp(W[7] * initial_difficulty(4) + (1 - W[7]) * (d - W[6] * (grade - 3)), 1.0, 10.0))

    if grade == GRADE_AGAIN:
        s_new = round6(W[11] * (d_new ** -W[12]) * (((s + 1) ** W[13]) - 1.0) * math.exp(W[14] * (1.0 - r)))
        return {"stability": s_new, "difficulty": d_new, "reps": reps + 1,
                "lapses": lapses + 1, "state": STATE_RELEARNING,
                "scheduledDays": 1, "lastReview": now_ms}

    hard = W[15] if grade == GRADE_HARD else 1.0
    easy = W[16] if grade == GRADE_EASY else 1.0
    s_new = round6(s * (1.0 + math.exp(W[8]) * (11.0 - d_new) * (s ** -W[9]) *
                        (math.exp(W[10] * (1.0 - r)) - 1.0) * hard * easy))
    return {"stability": s_new, "difficulty": d_new, "reps": reps + 1,
            "lapses": lapses, "state": STATE_REVIEW,
            "scheduledDays": interval_days(s_new), "lastReview": now_ms}


# ── A2: quiz marking ────────────────────────────────────────────────────────
MARKS_CORRECT, MARKS_WRONG, MARKS_SKIPPED, PASS_RATIO = 3, -1, 0, 0.6


def grade_quiz(questions: list[dict[str, Any]], selected: list[int | None]) -> dict[str, Any]:
    answers, score, total = [], 0, 0
    correct = wrong = skipped = 0
    for i, q in enumerate(questions):
        total += int(q.get("marks", MARKS_CORRECT))
        sel = selected[i] if i < len(selected) else None
        if sel is None or sel < 0:
            skipped += 1
            answers.append({"questionId": q["id"], "selected": None, "correct": False})
            score += MARKS_SKIPPED
            continue
        ok = int(sel) == int(q["correctIndex"])
        if ok:
            correct += 1
            score += int(q.get("marks", MARKS_CORRECT))
        else:
            wrong += 1
            score -= int(q.get("negativeMarks", 1))
        answers.append({"questionId": q["id"], "selected": int(sel), "correct": ok})
    n = len(questions)
    return {"score": score, "totalMarks": total, "correctCount": correct,
            "wrongCount": wrong, "skippedCount": skipped,
            "passed": n > 0 and (correct / n) >= PASS_RATIO, "answers": answers}


# ── A3: XP / level / streak ─────────────────────────────────────────────────
XP_TABLE = {
    "lesson_first": (10, None), "lesson_repeat": (2, 20), "quiz_passed": (20, 60),
    "quiz_perfect_bonus": (15, 45), "flashcard_per5": (1, 15), "note_created": (3, 20),
    "tutor_question": (2, 10), "doubt_accepted": (15, 45), "streak_day": (1, 10),
}


def level_for(xp: int) -> int:
    return int(math.floor(math.sqrt(max(xp, 0) / 100.0))) + 1


def xp_for_level(level: int) -> int:
    return 100 * (level - 1) ** 2


def award_xp(event: str, earned_today: int, repeat: bool = False, streak: int = 0,
             perfect: bool = False) -> dict[str, Any]:
    if event == "lesson_completed":
        amount, cap = XP_TABLE["lesson_repeat"] if repeat else XP_TABLE["lesson_first"]
        key = "lesson_repeat" if repeat else "lesson_first"
    elif event == "quiz_completed":
        if perfect:
            amount, cap = XP_TABLE["quiz_passed"][0] + XP_TABLE["quiz_perfect_bonus"][0], XP_TABLE["quiz_passed"][1]
        else:
            amount, cap = XP_TABLE["quiz_passed"]
        key = "quiz_passed"
    elif event == "flashcards_reviewed":
        key, amount, cap = "flashcard_per5", 1, XP_TABLE["flashcard_per5"][1]
    elif event == "note_created":
        amount, cap = XP_TABLE["note_created"]
        key = "note_created"
    elif event == "tutor_question":
        amount, cap = XP_TABLE["tutor_question"]
        key = "tutor_question"
    elif event == "doubt_accepted":
        amount, cap = XP_TABLE["doubt_accepted"]
        key = "doubt_accepted"
    elif event == "streak_day":
        key, amount, cap = "streak_day", min(streak, 10), 10
    else:
        raise ValueError(f"unknown xp event {event}")
    if cap is None:
        return {"awarded": amount, "capped": False, "cap": None, "key": key}
    remaining = max(cap - earned_today, 0)
    awarded = min(amount, remaining)
    return {"awarded": awarded, "capped": awarded < amount, "cap": cap, "key": key}


def update_streak(last_active: str | None, today: str, streak: int) -> dict[str, Any]:
    """Dates are YYYY-MM-DD in the learner's local calendar."""
    if last_active == today:
        return {"streak": streak, "changed": False, "reset": False}
    if last_active is None:
        return {"streak": 1, "changed": True, "reset": True}
    from datetime import date
    d1 = date.fromisoformat(last_active)
    d2 = date.fromisoformat(today)
    gap = (d2 - d1).days
    if gap == 1:
        return {"streak": streak + 1, "changed": True, "reset": False}
    return {"streak": 1, "changed": True, "reset": True}


# ── A4: outbox backoff ──────────────────────────────────────────────────────
MAX_TRIES = 8
MAX_DELAY_S = 600


def backoff_seconds(tries: int) -> int:
    if tries <= 0:
        return 0
    return int(min(20 * (2 ** (tries - 1)), MAX_DELAY_S))


def next_attempt_at(tries: int, now_ms: int) -> dict[str, Any]:
    delay = backoff_seconds(tries)
    return {"delaySeconds": delay, "nextAttemptAt": now_ms + delay * 1000,
            "dead": tries >= MAX_TRIES}


# ── A5: conflict resolution ─────────────────────────────────────────────────
LOCAL_WINS, REMOTE_WINS, TOMBSTONED = "local_wins", "remote_wins", "tombstoned"


def resolve_conflict(local: dict[str, Any], remote: dict[str, Any],
                     tombstone: dict[str, Any] | None = None) -> str:
    if tombstone is not None and tombstone.get("deletedAt") and \
            str(tombstone["deletedAt"]) >= str(remote.get("updatedAt", "")):
        return TOMBSTONED
    lu, ru = str(local.get("updatedAt", "")), str(remote.get("updatedAt", ""))
    if lu > ru:
        return LOCAL_WINS
    if lu == ru:
        ld, rd = str(local.get("deviceId", "")), str(remote.get("deviceId", ""))
        if ld != rd:
            return LOCAL_WINS if ld > rd else REMOTE_WINS
        return LOCAL_WINS if str(local.get("opId", "")) >= str(remote.get("opId", "")) else REMOTE_WINS
    return REMOTE_WINS


# ── A6: redaction ───────────────────────────────────────────────────────────
REDACTION_RULES: list[tuple[str, str]] = [
    ("[EMAIL]", r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}"),
    ("[SECRET]", r"\b(?:sk-[A-Za-z0-9_\-]{8,}|AIza[0-9A-Za-z_\-]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9._\-]{20,}|Bearer\s+[A-Za-z0-9._\-]{10,})\b"),
    ("[CARD]", r"\b\d(?:[ -]?\d){12,18}\b"),
    ("[AADHAAR]", r"\b\d{4}\s?\d{4}\s?\d{4}\b"),
    ("[PAN]", r"\b[A-Z]{5}\d{4}[A-Z]\b"),
    ("[PHONE]", r"\b(?:\+\d{1,3}[ -]?)?(?:\d{10}|\d{5}[ -]\d{5})\b"),
    ("[IP]", r"\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b"),
    ("[URL]", r"https?://[^\s<>\"']+"),
]
REDACTION_ORDER = [t for t, _ in REDACTION_RULES]


def redact(text: str, keep_urls: bool = False) -> str:
    out = text
    for token, pattern in REDACTION_RULES:
        if token == "[URL]" and keep_urls:
            continue
        out = re.sub(pattern, token, out)
    return out


# ── A7: hybrid AI routing ───────────────────────────────────────────────────
ON_DEVICE, CLOUD, OFFLINE_CACHE, BLOCKED = "on_device", "cloud", "offline_cache", "blocked"
MODE_LOCAL_ONLY, MODE_PREFER_LOCAL, MODE_PREFER_CLOUD, MODE_CLOUD_ONLY = (
    "LOCAL_ONLY", "PREFER_LOCAL", "PREFER_CLOUD", "CLOUD_ONLY")


def _cloud_allowed(r: dict[str, Any]) -> bool:
    return bool(r["cloudConsent"]) and bool(r["online"]) and not bool(r["forceOffline"]) \
        and int(r["cloudBudgetRemaining"]) > 0


def decide_route(r: dict[str, Any]) -> dict[str, Any]:
    if not r.get("coreConsent", True):
        return {"route": BLOCKED, "reason": "policy_blocked", "verified": True}
    mode = r["mode"]
    if mode == MODE_LOCAL_ONLY:
        if r["onDeviceReady"]:
            return {"route": ON_DEVICE, "reason": "local_model_ready", "verified": True}
        return {"route": OFFLINE_CACHE, "reason": "local_model_unavailable", "verified": True}
    if mode == MODE_CLOUD_ONLY:
        if not r["cloudConsent"]:
            return {"route": BLOCKED, "reason": "cloud_consent_denied", "verified": True}
        if not r["online"] or r["forceOffline"]:
            return {"route": OFFLINE_CACHE, "reason": "offline_network", "verified": True}
        if int(r["cloudBudgetRemaining"]) <= 0:
            return {"route": OFFLINE_CACHE, "reason": "budget_exhausted", "verified": True}
        return {"route": CLOUD, "reason": "cloud_consent_granted", "verified": True}
    if mode == MODE_PREFER_LOCAL:
        if r["onDeviceReady"] and int(r["promptChars"]) <= int(r["localMaxChars"]):
            return {"route": ON_DEVICE, "reason": "local_model_ready", "verified": True}
        if _cloud_allowed(r):
            return {"route": CLOUD, "reason": "cloud_consent_granted", "verified": True}
        return {"route": OFFLINE_CACHE, "reason": "local_model_unavailable", "verified": True}
    if mode == MODE_PREFER_CLOUD:
        if _cloud_allowed(r):
            return {"route": CLOUD, "reason": "cloud_consent_granted", "verified": True}
        if r["onDeviceReady"]:
            return {"route": ON_DEVICE, "reason": "local_model_ready", "verified": True}
        return {"route": OFFLINE_CACHE, "reason": "local_model_unavailable", "verified": True}
    raise ValueError(f"unknown mode {mode}")


# ── A8: consent gating ──────────────────────────────────────────────────────
PURPOSES = ["core_local", "cloud_ai", "analytics", "crash", "personalisation"]
FEATURE_REQUIREMENTS = {
    "app": ["core_local"],
    "cloud_ai": ["core_local", "cloud_ai"],
    "analytics_upload": ["core_local", "analytics"],
    "crash_upload": ["core_local", "crash"],
    "personalisation": ["core_local", "personalisation", "cloud_ai"],
}


def can_use(feature: str, purposes: dict[str, bool]) -> bool:
    req = FEATURE_REQUIREMENTS.get(feature)
    if req is None:
        raise ValueError(f"unknown feature {feature}")
    return all(purposes.get(p) is True for p in req)


# ── vector generation ───────────────────────────────────────────────────────
def _gen_fsrs() -> dict[str, Any]:
    base = 1_760_000_000_000  # 2025-10-09T08:53:20Z
    cases = []
    seen = {
        "review_30d": {"stability": 30.0, "difficulty": 5.0, "reps": 4, "lapses": 0,
                       "state": 2, "scheduledDays": 30, "lastReview": base - 30 * DAY_MS},
        "review_200d": {"stability": 200.0, "difficulty": 7.2, "reps": 11, "lapses": 2,
                        "state": 2, "scheduledDays": 200, "lastReview": base - 190 * DAY_MS},
        "learning": {"stability": 0.2172, "difficulty": 6.4, "reps": 1, "lapses": 0,
                     "state": 1, "scheduledDays": 0, "lastReview": base - 2 * DAY_MS},
        "relearning": {"stability": 1.9, "difficulty": 8.4, "reps": 6, "lapses": 3,
                       "state": 3, "scheduledDays": 1, "lastReview": base - 1 * DAY_MS},
    }
    for g in (1, 2, 3, 4):
        cases.append({"name": f"new_grade{g}", "card": new_srs_state(), "grade": g,
                      "now": base, "expected": review(new_srs_state(), g, base)})
    for name, card in seen.items():
        for g in (1, 2, 3, 4):
            cases.append({"name": f"{name}_grade{g}", "card": card, "grade": g,
                          "now": base, "expected": review(card, g, base)})
    # sequence: 4 consecutive Good reviews from new
    seq, card = [], new_srs_state()
    for i in range(4):
        card = review(card, 3, base + i * 3 * DAY_MS)
        seq.append({"step": i, "card": card})
    return {"spec": "AGNI-SRS v1", "weights": W, "constants": {
        "DECAY": DECAY, "FACTOR": FACTOR, "R_TARGET": R_TARGET,
        "MIN_INTERVAL_DAYS": MIN_INTERVAL_DAYS, "MAX_INTERVAL_DAYS": MAX_INTERVAL_DAYS,
        "DAY_MS": DAY_MS}, "cases": cases, "sequence_good_x4": seq}


def _gen_grading() -> dict[str, Any]:
    qs = [
        {"id": "q1", "correctIndex": 1, "marks": 3, "negativeMarks": 1},
        {"id": "q2", "correctIndex": 0, "marks": 3, "negativeMarks": 1},
        {"id": "q3", "correctIndex": 2, "marks": 3, "negativeMarks": 1},
        {"id": "q4", "correctIndex": 3, "marks": 3, "negativeMarks": 1},
        {"id": "q5", "correctIndex": 1, "marks": 3, "negativeMarks": 1},
    ]
    sets = {
        "all_correct": [1, 0, 2, 3, 1],
        "all_wrong": [0, 1, 0, 0, 0],
        "three_correct_pass": [1, 0, 2, 0, 0],
        "two_correct_fail": [1, 0, 0, 0, 0],
        "skipped_mix": [1, None, 2, None, 0],
        "all_skipped": [None, None, None, None, None],
        "out_of_range": [1, 0, 2, 3],
    }
    return {"questions": qs, "cases": [
        {"name": n, "selected": s, "expected": grade_quiz(qs, s)} for n, s in sets.items()]}


def _gen_xp() -> dict[str, Any]:
    return {
        "table": {k: {"amount": v[0], "cap": v[1]} for k, v in XP_TABLE.items()},
        "level_cases": [{"xp": x, "level": level_for(x)} for x in
                        [0, 99, 100, 399, 400, 900, 1000, 2500, 10000]],
        "award_cases": [
            {"name": "lesson_first", "event": "lesson_completed", "earnedToday": 0, "expected": award_xp("lesson_completed", 0)},
            {"name": "lesson_repeat_capped", "event": "lesson_completed", "repeat": True, "earnedToday": 18, "expected": award_xp("lesson_completed", 18, repeat=True)},
            {"name": "quiz_passed", "event": "quiz_completed", "earnedToday": 0, "expected": award_xp("quiz_completed", 0)},
            {"name": "quiz_perfect", "event": "quiz_completed", "perfect": True, "earnedToday": 0, "expected": award_xp("quiz_completed", 0, perfect=True)},
            {"name": "quiz_capped", "event": "quiz_completed", "earnedToday": 55, "expected": award_xp("quiz_completed", 55)},
            {"name": "flashcards", "event": "flashcards_reviewed", "earnedToday": 0, "expected": award_xp("flashcards_reviewed", 0)},
            {"name": "flashcards_exhausted", "event": "flashcards_reviewed", "earnedToday": 15, "expected": award_xp("flashcards_reviewed", 15)},
            {"name": "note", "event": "note_created", "earnedToday": 0, "expected": award_xp("note_created", 0)},
            {"name": "tutor", "event": "tutor_question", "earnedToday": 8, "expected": award_xp("tutor_question", 8)},
            {"name": "doubt", "event": "doubt_accepted", "earnedToday": 0, "expected": award_xp("doubt_accepted", 0)},
            {"name": "streak_day_7", "event": "streak_day", "earnedToday": 0, "streak": 7, "expected": award_xp("streak_day", 0, streak=7)},
            {"name": "streak_day_30", "event": "streak_day", "earnedToday": 0, "streak": 30, "expected": award_xp("streak_day", 0, streak=30)},
        ],
        "streak_cases": [
            {"name": "same_day", "last": "2026-12-01", "today": "2026-12-01", "streak": 5, "expected": update_streak("2026-12-01", "2026-12-01", 5)},
            {"name": "consecutive", "last": "2026-11-30", "today": "2026-12-01", "streak": 5, "expected": update_streak("2026-11-30", "2026-12-01", 5)},
            {"name": "gap_two_days", "last": "2026-11-29", "today": "2026-12-01", "streak": 5, "expected": update_streak("2026-11-29", "2026-12-01", 5)},
            {"name": "first_ever", "last": None, "today": "2026-12-01", "streak": 0, "expected": update_streak(None, "2026-12-01", 0)},
            {"name": "month_boundary", "last": "2026-11-30", "today": "2026-12-01", "streak": 30, "expected": update_streak("2026-11-30", "2026-12-01", 30)},
        ],
    }


def _gen_outbox() -> dict[str, Any]:
    now = 1_760_000_000_000
    return {"maxTries": MAX_TRIES, "maxDelaySeconds": MAX_DELAY_S,
            "cases": [dict({"tries": t}, **next_attempt_at(t, now)) for t in range(0, 10)]}


def _gen_conflict() -> dict[str, Any]:
    cases = [
        ("local_newer", {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devA"},
         {"updatedAt": "2026-12-01T09:00:00.000Z", "deviceId": "devB"}, None, LOCAL_WINS),
        ("remote_newer", {"updatedAt": "2026-12-01T09:00:00.000Z", "deviceId": "devA"},
         {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devB"}, None, REMOTE_WINS),
        ("tie_higher_device", {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devB"},
         {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devA"}, None, LOCAL_WINS),
        ("tie_lower_device", {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devA"},
         {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devB"}, None, REMOTE_WINS),
        ("tombstone_wins", {"updatedAt": "2026-12-01T11:00:00.000Z", "deviceId": "devA"},
         {"updatedAt": "2026-12-01T10:00:00.000Z", "deviceId": "devB"},
         {"deletedAt": "2026-12-01T10:30:00.000Z"}, TOMBSTONED),
        ("stale_tombstone", {"updatedAt": "2026-12-01T11:00:00.000Z", "deviceId": "devA"},
         {"updatedAt": "2026-12-01T12:00:00.000Z", "deviceId": "devB"},
         {"deletedAt": "2026-12-01T10:30:00.000Z"}, REMOTE_WINS),
    ]
    return {"cases": [{"name": n, "local": l, "remote": r, "tombstone": t,
                       "expected": resolve_conflict(l, r, t)} for n, l, r, t, _ in cases],
            "decisions": [LOCAL_WINS, REMOTE_WINS, TOMBSTONED]}


def _gen_redaction() -> dict[str, Any]:
    samples = [
        "Contact me at priya.sharma@example.com or 9876543210.",
        "Card 4111 1111 1111 1111 exp 12/28, Aadhaar 1234 5678 9012, PAN ABCDE1234F.",
        "Server 10.0.4.19 and key sk-live-abcdef123456 plus AIzaSyD-EXAMPLE1234567890",
        "Reach +91 98765 43210, mirror at https://agni.dev/lessons/42?token=abc",
        "Student id 2026CS1043 scored 88 in Physics — nothing sensitive here.",
        "JWT eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig and ghp_abcdefghij1234567890",
    ]
    return {"rules": REDACTION_ORDER, "cases": [
        {"name": f"sample_{i}", "input": s, "keepUrls": False, "expected": redact(s)} for i, s in enumerate(samples)
    ] + [
        {"name": "keep_urls", "input": "see https://agni.dev/x for 9876543210",
         "keepUrls": True, "expected": redact("see https://agni.dev/x for 9876543210", keep_urls=True)},
        {"name": "idempotent", "input": redact(samples[0]), "keepUrls": False,
         "expected": redact(redact(samples[0]))},
    ]}


def _gen_routing() -> dict[str, Any]:
    def r(mode, **kw):
        base = {"mode": mode, "cloudConsent": True, "coreConsent": True,
                "onDeviceReady": True, "online": True, "promptChars": 400,
                "localMaxChars": 2000, "cloudBudgetRemaining": 10, "forceOffline": False}
        base.update(kw)
        return base
    combos = [
        ("local_only_ready", r("LOCAL_ONLY")),
        ("local_only_missing_model", r("LOCAL_ONLY", onDeviceReady=False)),
        ("local_only_no_consent_ok", r("LOCAL_ONLY", cloudConsent=False)),
        ("cloud_only_ok", r("CLOUD_ONLY")),
        ("cloud_only_no_consent", r("CLOUD_ONLY", cloudConsent=False)),
        ("cloud_only_offline", r("CLOUD_ONLY", online=False)),
        ("cloud_only_budget_out", r("CLOUD_ONLY", cloudBudgetRemaining=0)),
        ("prefer_local_short", r("PREFER_LOCAL")),
        ("prefer_local_long_prompt", r("PREFER_LOCAL", promptChars=2500)),
        ("prefer_local_long_offline", r("PREFER_LOCAL", promptChars=2500, online=False)),
        ("prefer_local_no_model_cloud_ok", r("PREFER_LOCAL", onDeviceReady=False)),
        ("prefer_local_no_model_no_consent", r("PREFER_LOCAL", onDeviceReady=False, cloudConsent=False)),
        ("prefer_cloud_ok", r("PREFER_CLOUD")),
        ("prefer_cloud_no_consent_local_ok", r("PREFER_CLOUD", cloudConsent=False)),
        ("prefer_cloud_no_consent_no_model", r("PREFER_CLOUD", cloudConsent=False, onDeviceReady=False)),
        ("prefer_cloud_force_offline", r("PREFER_CLOUD", forceOffline=True)),
        ("core_consent_missing", r("PREFER_CLOUD", coreConsent=False)),
    ]
    return {"cases": [{"name": n, "input": i, "expected": decide_route(i)} for n, i in combos]}


def _gen_consent() -> dict[str, Any]:
    sets = {
        "all_granted": {p: True for p in PURPOSES},
        "none_set": {p: False for p in PURPOSES},
        "core_only": {**{p: False for p in PURPOSES}, "core_local": True},
        "core_and_analytics": {**{p: False for p in PURPOSES}, "core_local": True, "analytics": True},
        "all_but_personalisation": {**{p: True for p in PURPOSES}, "personalisation": False},
        "cloud_without_core": {**{p: True for p in PURPOSES}, "core_local": False},
    }
    cases = []
    for name, purposes in sets.items():
        cases.append({"name": name, "purposes": purposes,
                      "expected": {f: can_use(f, purposes) for f in FEATURE_REQUIREMENTS}})
    return {"purposes": PURPOSES, "features": list(FEATURE_REQUIREMENTS), "cases": cases}


GENERATORS = {
    "fsrs": _gen_fsrs, "grading": _gen_grading, "xp": _gen_xp, "outbox": _gen_outbox,
    "conflict": _gen_conflict, "redaction": _gen_redaction, "routing": _gen_routing,
    "consent": _gen_consent,
}


def build_all() -> dict[str, Any]:
    return {name: fn() for name, fn in GENERATORS.items()}


def write_vectors(out_dir: str) -> list[str]:
    import os
    os.makedirs(out_dir, exist_ok=True)
    written = []
    for name, payload in build_all().items():
        path = os.path.join(out_dir, f"{name}.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, indent=1, sort_keys=False, ensure_ascii=False)
            fh.write("\n")
        written.append(path)
    return written


if __name__ == "__main__":
    import sys
    target = sys.argv[1] if len(sys.argv) > 1 else "contracts/vectors"
    for p in write_vectors(target):
        print("wrote", p)
