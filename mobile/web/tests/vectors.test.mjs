// Replays every golden vector against the JavaScript core (the PWA runtime).
// Run: node --test web/tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as core from '../js/core/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const vectorsDir = join(here, '..', '..', 'contracts', 'vectors');
const load = (name) => JSON.parse(readFileSync(join(vectorsDir, `${name}.json`), 'utf8'));

const closeTo = (actual, expected, label, eps = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= eps, `${label}: ${actual} != ${expected}`);
};
const sameCard = (actual, expected, label) => {
  closeTo(actual.stability, expected.stability, `${label}.stability`);
  closeTo(actual.difficulty, expected.difficulty, `${label}.difficulty`);
  assert.equal(actual.reps, expected.reps, `${label}.reps`);
  assert.equal(actual.lapses, expected.lapses, `${label}.lapses`);
  assert.equal(actual.state, expected.state, `${label}.state`);
  assert.equal(actual.scheduledDays, expected.scheduledDays, `${label}.scheduledDays`);
  assert.equal(actual.lastReview, expected.lastReview, `${label}.lastReview`);
};

test('fsrs: all review vectors', () => {
  const v = load('fsrs');
  for (const c of v.cases) sameCard(core.review(c.card, c.grade, c.now), c.expected, c.name);
});

test('fsrs: four consecutive Good reviews', () => {
  const v = load('fsrs');
  let card = core.newSrsState();
  v.sequence_good_x4.forEach((step, i) => {
    card = core.review(card, core.GRADE.GOOD, 1760000000000 + i * 3 * core.DAY_MS);
    sameCard(card, step.card, `seq${i}`);
  });
});

test('grading: every marking case', () => {
  const v = load('grading');
  for (const c of v.cases) assert.deepEqual(core.gradeQuiz(v.questions, c.selected), c.expected, c.name);
});

test('xp: levels, awards, streaks', () => {
  const v = load('xp');
  for (const c of v.level_cases) assert.equal(core.levelFor(c.xp), c.level, `level(${c.xp})`);
  for (const c of v.award_cases) {
    assert.deepEqual(core.awardXp(c.event, c.earnedToday, { repeat: c.repeat, perfect: c.perfect, streak: c.streak }), c.expected, c.name);
  }
  for (const c of v.streak_cases) assert.deepEqual(core.updateStreak(c.last, c.today, c.streak), c.expected, c.name);
});

test('outbox: backoff and dead-lettering', () => {
  const v = load('outbox');
  for (const c of v.cases) {
    assert.deepEqual(core.nextAttemptAt(c.tries, 1760000000000),
      { delaySeconds: c.delaySeconds, nextAttemptAt: c.nextAttemptAt, dead: c.dead }, `tries=${c.tries}`);
  }
});

test('conflict: deterministic resolution', () => {
  const v = load('conflict');
  for (const c of v.cases) assert.equal(core.resolveConflict(c.local, c.remote, c.tombstone), c.expected, c.name);
});

test('redaction: every rule and idempotency', () => {
  const v = load('redaction');
  for (const c of v.cases) assert.equal(core.redact(c.input, { keepUrls: c.keepUrls }), c.expected, c.name);
});

test('routing: every hybrid decision', () => {
  const v = load('routing');
  for (const c of v.cases) assert.deepEqual(core.decideRoute(c.input), c.expected, c.name);
});

test('consent: purpose gating', () => {
  const v = load('consent');
  for (const c of v.cases) {
    for (const [feature, allowed] of Object.entries(c.expected)) {
      assert.equal(core.canUse(feature, c.purposes), allowed, `${c.name}.${feature}`);
    }
  }
});
