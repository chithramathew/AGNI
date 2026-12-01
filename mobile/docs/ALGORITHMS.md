# AGNI algorithms — normative specification

Four implementations must agree bit-for-bit: Python (`tools/reference.py`,
generates the vectors), Kotlin (`android/core`), Swift (`ios/Sources/AgniCore`),
JavaScript (`web/js/core`). Any change here requires regenerating
`contracts/vectors/*.json` and updating all four.

Floating point is pinned: every implementation uses IEEE-754 double, the same
operation order as written, and **round-half-up to 6 decimals** after each
stability/difficulty update:

```
round6(x) = floor(x * 1_000_000 + 0.5) / 1_000_000
```

No randomness, no jitter, no clock reads inside a pure function. Time is always
passed in as an explicit epoch-millisecond argument.

---

## A1. AGNI-SRS v1 (FSRS-6 core equations)

Spaced repetition for flashcards. Runs entirely on device, so review works in
flight mode.

**Weights** (FSRS-6 published defaults, 21 values):

```
0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966, 0.0069, 1.5261, 0.112,
1.0178, 1.849, 0.1133, 0.3127, 2.2934, 0.2191, 3.0004, 0.7536, 0.3332, 0.1437, 0.2
```

**Constants:** `DECAY = -0.5`, `FACTOR = 19/81`, `R_TARGET = 0.9`,
`MIN_INTERVAL_DAYS = 1`, `MAX_INTERVAL_DAYS = 36500`, `DAY_MS = 86400000`.

**States:** `0 = New`, `1 = Learning`, `2 = Review`, `3 = Relearning`.
**Grades:** `1 = Again`, `2 = Hard`, `3 = Good`, `4 = Easy`.

**Retrievability** for elapsed days `t` and stability `S`:

```
R(t, S) = (1 + FACTOR * t / S) ^ DECAY        (t <= 0 → R = 1)
```

**Initial difficulty** for grade `g`:

```
D0(g) = clamp(W[4] - exp(W[5] * (g - 1)) + 1, 1, 10)
```

**Review of a New card (state 0):**

```
S' = W[g - 1]
D' = D0(g)
state' = 1 if g == 1 else 2
scheduledDays' = 0 if g == 1 else interval(S')
reps' = 1, lapses' = 0
```

**Review of a seen card:**

```
R  = R(elapsedDays, S)
D' = round6(clamp(W[7] * D0(4) + (1 - W[7]) * (D - W[6] * (g - 3)), 1, 10))
if g == 1:                                  # lapse
    S' = round6(W[11] * D'^(-W[12]) * ((S + 1)^W[13] - 1) * exp(W[14] * (1 - R)))
    state' = 3, lapses' = lapses + 1, scheduledDays' = 1
else:                                       # recall
    hard = W[15] if g == 2 else 1
    easy = W[16] if g == 4 else 1
    S' = round6(S * (1 + exp(W[8]) * (11 - D') * S^(-W[9]) *
                     (exp(W[10] * (1 - R)) - 1) * hard * easy))
    state' = 2, scheduledDays' = interval(S')
reps' = reps + 1
```

**Interval:**

```
interval(S) = clamp(round_half_up(S / FACTOR * (R_TARGET^(1 / DECAY) - 1)),
                    MIN_INTERVAL_DAYS, MAX_INTERVAL_DAYS)
```

`dueAt = now + scheduledDays * DAY_MS`, `lastReview = now`. The card is due
immediately (same-day queue) when `scheduledDays == 0`.

---

## A2. Quiz marking

`marks = 3` for correct, `-1` for wrong, `0` for skipped/blank (the reference
product's +3/−1 scheme). `score = Σ awarded`, `totalMarks = Σ marks`.
`passed = correctCount / questionCount >= 0.6`. Marking is pure and offline:
an exam can be written and graded in flight mode.

---

## A3. XP, level, streak

| Event | XP | Daily cap |
| --- | --- | --- |
| Lesson completed (first time) | 10 | — |
| Lesson revised (repeat) | 2 | 20 |
| Quiz passed | 20 | 60 |
| Quiz perfect (all correct) | +15 bonus | 45 |
| Flashcard review, per 5 cards | 1 | 15 |
| Note created | 3 | 20 |
| Tutor question asked | 2 | 10 |
| Answer accepted on doubts board | 15 | 45 |
| Streak day bonus | `min(streak, 10)` | 10 |

`level(xp) = floor(sqrt(xp / 100)) + 1`, so level thresholds are
`100 * (level - 1)^2`.

Streak rule: activity on `today` continues the streak if the last active date is
`today` (no change) or `yesterday` (`streak + 1`); any larger gap resets to `1`.
Dates are the learner's local calendar date, passed in as `YYYY-MM-DD`.

---

## A4. Outbox retry backoff

```
delaySeconds(tries) = min(20 * 2^(tries - 1), 600)      # tries >= 1
nextAttemptAt = now + delaySeconds * 1000
dead = tries >= 8
```

Dead ops stay visible in the Sync console with a manual retry that resets
`tries` to 0. Nothing is silently dropped.

---

## A5. Sync conflict resolution

Applied per document by the `syncPush` callable, mirroring the client so the UI
can predict the outcome:

```
1. tombstone exists and tombstone.deletedAt >= remote.updatedAt  → TOMBSTONED
2. local.updatedAt > remote.updatedAt                            → LOCAL_WINS
3. local.updatedAt == remote.updatedAt:
     higher deviceId (lexicographic) wins, tie → higher opId wins → LOCAL_WINS / REMOTE_WINS
4. otherwise                                                     → REMOTE_WINS
```

Timestamps are ISO-8601 UTC with millisecond precision, compared as strings
(lexicographic order equals chronological order in that format).

---

## A6. Deterministic redaction

Applied in order before any text leaves the device for cloud AI, and before a
Studio draft is stored. Each rule is a fixed regular expression and a fixed
replacement token:

| # | Token | Matches |
| --- | --- | --- |
| 1 | `[EMAIL]` | email addresses |
| 2 | `[SECRET]` | `sk-…`, `AIza…` (20+ chars), `ghp_…`, JWT (`eyJ…`), `Bearer …` |
| 3 | `[CARD]` | 13–19 digit card numbers, spaces/dashes allowed |
| 4 | `[AADHAAR]` | 12-digit Aadhaar-shaped numbers (spaced or solid) |
| 5 | `[PAN]` | Indian PAN `AAAAA9999A` |
| 6 | `[PHONE]` | 10-digit or 5-5 split numbers, optional `+CC` |
| 7 | `[IP]` | IPv4 / IPv6 literals |
| 8 | `[URL]` | URLs (kept only if `keepUrls` is set) |

Output is idempotent: redacting an already-redacted string returns it unchanged.

---

## A7. Hybrid AI routing

Inputs: `mode ∈ {LOCAL_ONLY, PREFER_LOCAL, PREFER_CLOUD, CLOUD_ONLY}`,
`cloudConsent`, `coreConsent`, `onDeviceReady`, `online`, `promptChars`,
`localMaxChars`, `cloudBudgetRemaining`, `forceOffline`.

Evaluation, first match wins:

```
1. !coreConsent                                   → BLOCKED   (policy_blocked, verified=true)
2. mode == LOCAL_ONLY:
     onDeviceReady                                → ON_DEVICE (local_model_ready, verified=true)
     else                                         → OFFLINE_CACHE (local_model_unavailable, verified=true)
3. mode == CLOUD_ONLY:
     !cloudConsent                                → BLOCKED   (cloud_consent_denied, verified=true)
     !online or forceOffline                      → OFFLINE_CACHE (offline_network, verified=true)
     cloudBudgetRemaining <= 0                    → OFFLINE_CACHE (budget_exhausted, verified=true)
     else                                         → CLOUD     (cloud_consent_granted, verified=true)
4. mode == PREFER_LOCAL:
     onDeviceReady and promptChars <= localMaxChars → ON_DEVICE (local_model_ready, verified=true)
     else if cloud allowed (consent, online, budget) → CLOUD (cloud_consent_granted, verified=true)
     else                                         → OFFLINE_CACHE (local_model_unavailable, verified=true)
5. mode == PREFER_CLOUD:
     cloud allowed                                → CLOUD     (cloud_consent_granted, verified=true)
     else if onDeviceReady                        → ON_DEVICE (local_model_ready, verified=true)
     else                                         → OFFLINE_CACHE (local_model_unavailable, verified=true)
```

### A7b. Receipts for engines that cannot prove the route

`decide` returns the *intended* route. The engine that actually serves the call
sets `verified`:

| Engine | route | verified | reason |
| --- | --- | --- | --- |
| Local runtime that reports a live model handle (Gemini Nano via AICore, Foundation Models, Chrome Prompt API) | `on_device` | `true` | `local_model_ready` |
| Our own Cloud Function calling a cloud model | `cloud` | `true` | `cloud_consent_granted` |
| Local cache hit (bundled lesson answer) | `offline_cache` | `true` | `cached_answer` |
| Firebase AI Logic Hybrid SDK response with `inferenceSource` | `on_device` or `cloud` | `true` | `local_model_ready` or `cloud_consent_granted` |

The Android hybrid route trusts Firebase AI Logic's `inferenceSource`, which
reports `ON_DEVICE` or `IN_CLOUD`. AGNI only enables `PREFER_ON_DEVICE` when the
learner granted `cloud_ai` consent, is online, the feature flag is enabled and
the session budget is nonzero. Without that consent the SDK is configured as
`ONLY_ON_DEVICE`; a local failure then falls back to the bundled curriculum.
Multi-turn chat and advanced requests continue through the consent-checked,
rate-limited callable with bounded conversation context. The Chrome Prompt API
may still report an estimate where the browser does not expose a serving source.

---

## A8. Consent gating

Purposes: `core_local` (always required to use the app), `cloud_ai`,
`analytics`, `crash`, `personalisation`. Each is `granted | denied | unset`.

```
canUseCloudAI      = core_local && cloud_ai
canUploadAnalytics = core_local && analytics
canUploadCrash     = core_local && crash
canPersonalise     = core_local && personalisation && cloud_ai
canUseApp          = core_local
```

Withdrawal is immediate: the queue for that purpose is purged and no new events
of that purpose are created. `unset` is never treated as granted.
