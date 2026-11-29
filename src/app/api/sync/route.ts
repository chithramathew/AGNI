import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";

const Event = z.object({
  id: z.string().min(1).max(120), entity: z.literal("note"), entityId: z.string().min(1).max(120),
  operation: z.enum(["upsert", "delete"]), payload: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.number().int().positive(), attempts: z.number().int().min(0).optional(),
  status: z.enum(["pending", "syncing", "failed"]).optional(),
});
const Body = z.object({ accountId: z.string().min(1).max(120), events: z.array(Event).min(1).max(50) });

/** Apply local-first mutations with per-user idempotency and ownership checks. */
export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid sync batch" }, { status: 400 });
  if (parsed.data.accountId !== userId) return NextResponse.json({ error: "account changed" }, { status: 409 });
  const accepted: string[] = [];
  for (const event of parsed.data.events) {
    try {
      await db.$transaction(async (tx) => {
        const prior = await tx.syncEvent.findUnique({ where: { userId_eventId: { userId, eventId: event.id } } });
        if (prior) return;
        if (event.operation === "delete") {
          await tx.note.deleteMany({ where: { id: event.entityId, userId } });
        } else {
          const p = event.payload ?? {};
          const title = typeof p.title === "string" ? p.title.slice(0, 200) : "Untitled note";
          const content = typeof p.content === "string" ? p.content.slice(0, 50000) : "";
          const subject = typeof p.subject === "string" ? p.subject.slice(0, 60) : "General";
          const summary = typeof p.summary === "string" ? p.summary.slice(0, 50000) : null;
          const pinned = typeof p.pinned === "boolean" ? p.pinned : false;
          const existing = await tx.note.findUnique({ where: { id: event.entityId } });
          if (existing && existing.userId !== userId) throw new Error("resource ownership conflict");
          if (existing) await tx.note.update({ where: { id: event.entityId }, data: { title, content, summary, subject, pinned, charCount: content.length } });
          else await tx.note.create({ data: { id: event.entityId, userId, title, content, summary, subject, pinned, charCount: content.length } });
        }
        await tx.syncEvent.create({ data: { userId, eventId: event.id, entity: event.entity } });
      });
      accepted.push(event.id);
    } catch {
      // A concurrent retry may have committed the unique idempotency record.
      const committed = await db.syncEvent.findUnique({ where: { userId_eventId: { userId, eventId: event.id } } }).catch(() => null);
      if (committed) accepted.push(event.id);
      else { console.warn("AGNI sync event deferred", event.id); break; }
    }
  }
  return NextResponse.json({ accepted, rejected: parsed.data.events.length - accepted.length });
}
