import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBatch } from '../../src/lib/server/sync-contract.ts';
const op={id:'mutation-1',col:'notes',docId:'note-1',op:'set',payload:{title:'Test'},queuedAt:1,tries:0};
test('accepts note and delete, strips untrusted identity',()=>{const [x,y]=parseBatch({ops:[{...op,uid:'other'},{...op,id:'mutation-2',op:'delete'}]});assert.equal(x.uid,undefined);assert.equal(y.payload,undefined);});
test('rejects path injection, duplicate ids, unknown and private collections',()=>{for(const ops of [[{...op,docId:'a/b'}],[op,op],[{...op,col:'users'}],[{...op,col:'chats'}],[{...op,col:'studioProjects'}]])assert.throws(()=>parseBatch({ops}));});
test('rejects oversized batches, payloads and invalid operation',()=>{for(const ops of [Array(51).fill(op),[{...op,payload:{x:'a'.repeat(100001)}}],[{...op,op:'update'}]])assert.throws(()=>parseBatch({ops}));});
