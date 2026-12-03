/** Remove private attachment bodies before any queued Studio project is sent to cloud storage. */
export function sanitizeCloudSyncOps<T extends { col: string; op: string; payload?: unknown }>(ops: T[]): T[] {
  return ops.map((op) => {
    if (op.col !== "studioProjects" || op.op === "delete" || !op.payload || typeof op.payload !== "object") return op;
    const project = op.payload as { files?: Array<{ id: string; name: string; include: boolean }> };
    return {
      ...op,
      payload: {
        ...(op.payload as Record<string, unknown>),
        files: (project.files ?? []).map(({ id, name, include }) => ({ id, name, include })),
      },
    };
  });
}
