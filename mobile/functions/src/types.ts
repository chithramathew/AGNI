export type SyncStatus =
  | "applied"
  | "stale_ignored"
  | "conflict_server_won"
  | "rejected"
  | "tombstoned";

export interface SyncOp {
  opId: string;
  collection: string;
  docId: string;
  kind: "set" | "delete";
  payload?: Record<string, unknown> | null;
  baseUpdatedAt?: string | null;
  deviceId: string;
  createdAt: string;
}

export interface SyncResult {
  opId: string;
  status: SyncStatus;
  serverUpdatedAt?: string;
  detail?: string;
}

export interface TutorRequest {
  feature?: "tutor" | "summarize" | "quiz_gen" | "flashcard_gen" | "notes";
  prompt: string;
  mode: "LOCAL_ONLY" | "PREFER_LOCAL" | "PREFER_CLOUD" | "CLOUD_ONLY";
  context?: string;
}

export interface TutorReply {
  text: string;
  model: string;
  route: "cloud";
  verified: boolean;
  reason: string;
  latencyMs: number;
  budgetRemaining: number;
}

/** Callable errors surfaced to the client with a stable code. */
export class AgniError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = "invalid-argument") {
    super(message);
    this.name = "AgniError";
  }
}
