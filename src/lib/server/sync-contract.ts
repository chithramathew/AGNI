// Shared validation for the Firestore outbox. No client identity is trusted.
export const collections = ['notes','progress','attempts','chats','learner','explorations','lesson-plans','ai-quizzes','decks','cards','studioProjects'] as const;
export type Mutation = {id:string; col:string; docId:string; op:'set'|'delete'; payload?:Record<string,unknown>; queuedAt:number; tries:number};
const safeId = (v:unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 180 && !v.includes('/') && v !== '.' && v !== '..' && !/^__.*__$/.test(v);
export function parseBatch(value:unknown): Mutation[] {
  const ops = (value as {ops?:unknown} | null)?.ops;
  if (!Array.isArray(ops) || !ops.length || ops.length > 50) throw new Error('Invalid batch');
  const ids = new Set<string>();
  return ops.map(raw => {
    if (!raw || !safeId(raw.id) || !safeId(raw.docId) || !collections.includes(raw.col) || !['set','delete'].includes(raw.op) || !Number.isSafeInteger(raw.queuedAt) || raw.queuedAt < 0 || ids.has(raw.id)) throw new Error('Invalid mutation');
    ids.add(raw.id);
    if (raw.op === 'set' && (!raw.payload || typeof raw.payload !== 'object' || Array.isArray(raw.payload))) throw new Error('Invalid document');
    // Raw conversation and Studio source material stay local until explicit per-record consent exists.
    if (['chats','studioProjects'].includes(raw.col)) throw new Error('Private collection');
    const payload = raw.op === 'set' ? raw.payload : undefined;
    if (JSON.stringify(payload ?? {}).length > 100000) throw new Error('Document too large');
    return {id:raw.id,col:raw.col,docId:raw.docId,op:raw.op,payload,queuedAt:raw.queuedAt,tries:0};
  });
}
