import test from 'node:test';
import assert from 'node:assert/strict';
import { planBatch, matchedAcknowledgements, nextMutationTime } from '../../src/lib/offline/outbox-policy.ts';

test('actual batch policy retries interrupted and failed mutations in FIFO order', () => {
  const events = [{id:'b',createdAt:2,status:'failed'},{id:'a',createdAt:1,status:'syncing'},{id:'c',createdAt:3,status:'pending'}];
  assert.deepEqual(planBatch(events, 2).map(x => x.id), ['a','b']);
  assert.equal(events[0].id, 'b');
});
test('acknowledgements only remove known unique event ids', () => {
  const events = [{id:'a',createdAt:1},{id:'b',createdAt:2}];
  assert.deepEqual([...matchedAcknowledgements(events,['a','a','foreign'])],['a']);
  assert.throws(() => matchedAcknowledgements(events, null), /Invalid/);
  assert.throws(() => matchedAcknowledgements(events, [42]), /Invalid/);
});
test('transaction clock remains strictly monotonic across equal or backward wall clock values', () => {
  assert.equal(nextMutationTime(100, 100), 101);
  assert.equal(nextMutationTime(101, 1), 102);
  assert.equal(nextMutationTime(102, 1000), 1000);
});
