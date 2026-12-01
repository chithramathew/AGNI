import type { SyncOp, SyncStatus } from "./types.js";

export interface ServerDoc {
  updatedAt: string;
  deviceId?: string;
}

export interface TombstoneDoc {
  deletedAt: string;
}

/**
 * The same rule the clients implement (docs/ALGORITHMS.md §A5). Kept here as a
 * pure function so it can be unit-tested without Firestore and so the server can
 * never drift from the three client implementations.
 */
export function resolveConflict(
  local: { updatedAt: string; deviceId?: string; opId?: string },
  remote: { updatedAt: string; deviceId?: string },
  tombstone?: TombstoneDoc | null,
): "local_wins" | "remote_wins" | "tombstoned" {
  if (tombstone && tombstone.deletedAt >= remote.updatedAt) return "tombstoned";
  if (local.updatedAt > remote.updatedAt) return "local_wins";
  if (local.updatedAt === remote.updatedAt) {
    const localDevice = local.deviceId ?? "";
    const remoteDevice = remote.deviceId ?? "";
    if (localDevice !== remoteDevice) {
      return localDevice > remoteDevice ? "local_wins" : "remote_wins";
    }
    return (local.opId ?? "") >= "" ? "local_wins" : "remote_wins";
  }
  return "remote_wins";
}

/** Maps a resolved decision to the status the client records in its journal. */
export function statusFor(
  decision: ReturnType<typeof resolveConflict>,
  kind: SyncOp["kind"],
): SyncStatus {
  if (decision === "tombstoned") return "tombstoned";
  if (decision === "local_wins") return "applied";
  return kind === "delete" ? "stale_ignored" : "conflict_server_won";
}
