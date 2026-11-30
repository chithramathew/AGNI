import test from 'node:test';
import assert from 'node:assert/strict';
import {executionSource,chooseHybridMode} from '../../src/lib/ai/inference-policy.ts';
test('only documented SDK values establish execution source',()=>{
  assert.equal(executionSource('on_device'),'on-device');
  assert.equal(executionSource('in_cloud'),'cloud');
  for(const value of [undefined,null,'','cloud','unexpected',42]) assert.equal(executionSource(value),'unknown');
});
test('hybrid respects device enable switch and prompt budget',()=>{
  assert.equal(chooseHybridMode(true,4000,4000),'hybrid');
  assert.equal(chooseHybridMode(true,4001,4000),'cloud');
  assert.equal(chooseHybridMode(false,1,4000),'cloud');
});
