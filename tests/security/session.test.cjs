// Run with Node >=22 and TypeScript installed: node --test tests/security/session.test.cjs
const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),Module=require('node:module');
const crypto=require('node:crypto');
const source=ts.transpileModule(fs.readFileSync('src/lib/session.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const mod=new Module('session-test',module); mod._compile(source,'session-test.cjs');
const {signUid,verifySession}=mod.exports;
process.env.AGNI_SESSION_SECRET='test-only-secret-at-least-thirty-two-characters';
test('valid, unique, expiring signed cookies',()=>{const a=signUid('user1'),b=signUid('user1');assert.notEqual(a,b);assert.equal(verifySession(a),'user1');assert.equal(verifySession(a.replace('user1','user2')),null);assert.equal(verifySession('user1.legacy'),null);const payload='user1.1.'+'0'.repeat(32);const sig=crypto.createHmac('sha256',process.env.AGNI_SESSION_SECRET).update(payload).digest('hex');assert.equal(verifySession(payload+'.'+sig),null);});
test('production rejects missing secret',()=>{const old=process.env.NODE_ENV,sec=process.env.AGNI_SESSION_SECRET;process.env.NODE_ENV='production';delete process.env.AGNI_SESSION_SECRET;try{assert.throws(()=>signUid('user1'),/AGNI_SESSION_SECRET/);}finally{process.env.AGNI_SESSION_SECRET=sec;if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old;}});

test("production rejects example placeholder",()=>{const old=process.env.NODE_ENV,sec=process.env.AGNI_SESSION_SECRET;process.env.NODE_ENV="production";process.env.AGNI_SESSION_SECRET="replace-with-openssl-rand-base64-48";try{assert.throws(()=>signUid("user1"),/AGNI_SESSION_SECRET/);}finally{process.env.AGNI_SESSION_SECRET=sec;if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old;}});
