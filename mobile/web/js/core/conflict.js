// Deterministic last-write-wins with tombstones. Mirrors §A5.
export const DECISION = { LOCAL_WINS: 'local_wins', REMOTE_WINS: 'remote_wins', TOMBSTONED: 'tombstoned' };
const s = (v) => (v == null ? '' : String(v));

export function resolveConflict(local, remote, tombstone = null) {
  if (tombstone && tombstone.deletedAt && s(tombstone.deletedAt) >= s(remote.updatedAt)) return DECISION.TOMBSTONED;
  const lu = s(local.updatedAt), ru = s(remote.updatedAt);
  if (lu > ru) return DECISION.LOCAL_WINS;
  if (lu === ru) {
    const ld = s(local.deviceId), rd = s(remote.deviceId);
    if (ld !== rd) return ld > rd ? DECISION.LOCAL_WINS : DECISION.REMOTE_WINS;
    return s(local.opId) >= s(remote.opId) ? DECISION.LOCAL_WINS : DECISION.REMOTE_WINS;
  }
  return DECISION.REMOTE_WINS;
}
