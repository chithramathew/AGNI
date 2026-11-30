import { NextResponse } from 'next/server';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import { adminApp, verifyBearerIdToken, verifyAppCheck } from '@/lib/server/firebase-admin';
import { parseBatch } from '@/lib/server/sync-contract';
export const dynamic = 'force-dynamic';
export async function POST(req:Request) {
  const user = await verifyBearerIdToken(req);
  if (!user?.emailVerified) return NextResponse.json({error:'Verified Firebase identity required'},{status:401});
  if (process.env.AGNI_REQUIRE_APP_CHECK === 'true' && !await verifyAppCheck(req)) return NextResponse.json({error:'App Check required'},{status:403});
  let body; let ops;
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 1000000) return NextResponse.json({error:'Batch too large'},{status:413});
    body = JSON.parse(raw);
    ops = parseBatch(body);
  } catch { return NextResponse.json({error:'Invalid sync batch'},{status:400}); }
  if (body.accountId !== user.uid) return NextResponse.json({error:'Account changed'},{status:409});
  const root = getFirestore(adminApp()).collection('users').doc(user.uid);
  const accepted:string[] = [];
  for (const op of ops) {
    const ref = root.collection('sync_'+op.col).doc(op.docId);
    const receipt = root.collection('mutationReceipts').doc(op.id);
    const digest = createHash('sha256').update(JSON.stringify([op.col,op.docId,op.op,op.payload,op.queuedAt])).digest('hex');
    try {
      await root.firestore.runTransaction(async tx => {
        const prior = await tx.get(receipt);
        if (prior.exists) {
          if (prior.get('digest') !== digest) throw new Error('Mutation ID reused');
          return;
        }
        // Server commit order wins. Progress and quiz results are unverified personal records, never XP or grades.
        if (op.op === 'delete') tx.set(ref,{deleted:true,updatedAt:FieldValue.serverTimestamp()});
        else tx.set(ref,{data:op.payload,deleted:false,updatedAt:FieldValue.serverTimestamp()});
        tx.create(receipt,{digest,createdAt:FieldValue.serverTimestamp()});
      });
      accepted.push(op.id);
    } catch { break; }
  }
  return NextResponse.json({ok:accepted.length === ops.length,accepted,applied:accepted.length,serverTime:Date.now()});
}
