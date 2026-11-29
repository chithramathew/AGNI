/** Pure policies shared by the actual browser synchronization engine and tests. */
export type QueueItem = { id: string; createdAt: number };
export function planBatch<T extends QueueItem>(items: readonly T[], limit = 50): T[] {
  return [...items].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)).slice(0, limit);
}
export function matchedAcknowledgements(batch: readonly QueueItem[], response: unknown): Set<string> {
  if (!Array.isArray(response) || response.some(value => typeof value !== "string")) throw new Error("Invalid sync acknowledgement");
  const known = new Set(batch.map(item => item.id));
  return new Set(response.filter((id: string) => known.has(id)));
}
export function nextMutationTime(previous: number, now: number): number {
  return Math.max(now, previous + 1);
}
