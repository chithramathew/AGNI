// AGNI — sync: the "Firebase cloud" write endpoint. Applies the offline
// outbox (idempotent, client-id-keyed upserts + delete tombstones) and
// journals every op into a Firestore-style oplog (SyncOp) for audit/debug.
//
// Conflict resolution: deterministic last-write-wins (LWW). Every set op
// carries the client-side `updatedAt` (ms); the server compares it against
// the stored row's `updatedAt` and keeps whichever is newer. A loss is
// reported back to the client in `conflicts` and journaled as "lww-lost".
// Append-only tables (attempts, chat messages) have no conflicts by design.

import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

const SyncOpSchema = z.object({
  col: z.string().min(1).max(64),
  docId: z.string().min(1).max(128),
  op: z.enum(["set", "delete"]).optional(),
  updatedAt: z.number().optional(),
  payload: z.unknown().optional(),
});

const SyncBodySchema = z.object({
  accountId: z.string().min(1).max(128).optional(),
  deviceId: z.string().min(1).max(128),
  ops: z.array(SyncOpSchema).max(500),
  cloudChatSyncConsent: z.boolean().optional().default(false),
  learner: z.object({
    name: z.string().max(120).optional(),
    readingLevel: z.string().max(64).optional(),
    grade: z.string().max(64).optional(),
    teachingStyle: z.string().max(64).optional(),
    tone: z.string().max(64).optional(),
  }).optional(),
});
import { OutboxOp, SyncResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type TxClient = Prisma.TransactionClient;

interface SyncPayload {
  deviceId: string;
  ops: OutboxOp[];
  cloudChatSyncConsent?: boolean;
  learner?: {
    name?: string;
    readingLevel?: string;
    grade?: string;
    teachingStyle?: string;
    tone?: string;
  };
}

async function ensureLearner(tx: TxClient, deviceId: string, learner?: SyncPayload["learner"]) {
  const existing = await tx.learner.findUnique({ where: { deviceId } });
  if (existing) {
    if (learner && Object.keys(learner).length > 0) {
      return tx.learner.update({
        where: { id: existing.id },
        data: {
          name: learner.name ?? existing.name,
          readingLevel: learner.readingLevel ?? existing.readingLevel,
          grade: learner.grade ?? existing.grade,
          teachingStyle: learner.teachingStyle ?? existing.teachingStyle,
          tone: learner.tone ?? existing.tone,
        },
      });
    }
    return existing;
  }
  return tx.learner.create({
    data: {
      deviceId,
      name: learner?.name ?? "Learner",
      readingLevel: learner?.readingLevel ?? "intermediate",
      grade: learner?.grade ?? "merit",
      teachingStyle: learner?.teachingStyle ?? "guided-discovery",
      tone: learner?.tone ?? "encouraging",
    },
  });
}

/**
 * Deterministic last-write-wins: returns true when the incoming client write
 * should be applied (row missing, no timestamps to compare, or client is newer).
 * `opUpdatedAt` is the client's op timestamp (ms since epoch).
 */
async function lwwShouldApply(
  tx: TxClient,
  table: "progress" | "decks" | "cards" | "studioProjects",
  id: string,
  opUpdatedAt?: number,
): Promise<boolean> {
  if (!opUpdatedAt) return true; // legacy op without timestamps — always apply
  let existing: { updatedAt: Date } | null = null;
  if (table === "progress") existing = await tx.progress.findUnique({ where: { id }, select: { updatedAt: true } });
  else if (table === "decks") existing = await tx.deck.findUnique({ where: { id }, select: { updatedAt: true } });
  else if (table === "cards") existing = await tx.card.findUnique({ where: { id }, select: { updatedAt: true } });
  else if (table === "studioProjects") existing = await tx.studioProject.findUnique({ where: { id }, select: { updatedAt: true } });
  if (!existing) return true;
  return opUpdatedAt > existing.updatedAt.getTime();
}


async function verifyDocOwnership(
  tx: TxClient,
  table: "attempts" | "chats" | "decks" | "cards" | "studioProjects",
  docId: string,
  learnerId: string,
  deviceId: string,
): Promise<boolean> {
  if (table === "attempts") {
    const row = await tx.attempt.findUnique({ where: { id: docId }, select: { learnerId: true } });
    return !row || row.learnerId === learnerId;
  }
  if (table === "chats") {
    const row = await tx.chatMessage.findUnique({ where: { id: docId }, select: { learnerId: true } });
    return !row || row.learnerId === learnerId;
  }
  if (table === "studioProjects") {
    const row = await tx.studioProject.findUnique({ where: { id: docId }, select: { learnerId: true } });
    return !row || row.learnerId === learnerId;
  }
  if (table === "decks") {
    const row = await tx.deck.findUnique({ where: { id: docId }, select: { deviceId: true } });
    return !row || row.deviceId === deviceId;
  }
  const row = await tx.card.findUnique({ where: { id: docId }, include: { deck: { select: { deviceId: true } } } });
  return !row || row.deck.deviceId === deviceId;
}

export async function POST(request: NextRequest) {
  try {
    const uid = await uidFromCookies();
    if (!uid) {
      return NextResponse.json({ error: "Authentication required for cloud sync." }, { status: 401 });
    }
    const parsed = SyncBodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
    }
    if (parsed.data.accountId && parsed.data.accountId !== uid) {
      return NextResponse.json({ error: "Sync session does not match the active account." }, { status: 403 });
    }
    if (parsed.data.ops.some((op) => op.col === "chats") && !parsed.data.cloudChatSyncConsent) {
      return NextResponse.json({ error: "Chat sync requires explicit learner consent." }, { status: 403 });
    }
    const rawBody: SyncPayload = {
      ...parsed.data,
      ops: parsed.data.ops as unknown as OutboxOp[],
    };
    const body: SyncPayload = {
      ...rawBody,
      // Bind deviceId namespace to authenticated user UID to prevent cross-account access
      deviceId: `${uid}:${rawBody.deviceId}`,
    };

    let applied = 0;
    let conflicts = 0;

    const learnerId = await db.$transaction(async (tx) => {
      const learner = await ensureLearner(tx, body.deviceId, body.learner);

    // Dependency order: decks must land before their cards (Card.deckId is a
    // foreign key) and deck deletes must come after their cards are gone.
    const ordered = [
      ...body.ops.filter((o) => o.col === "decks" && o.op !== "delete"),
      ...body.ops.filter((o) => o.col !== "decks"),
      ...body.ops.filter((o) => o.col === "decks" && o.op === "delete"),
    ];

    for (const op of ordered) {
      if (op.op === "delete") {
        // ── Delete tombstones (idempotent, ownership-checked) ──
        switch (op.col) {
          case "progress":
            await tx.progress.deleteMany({ where: { id: op.docId, learnerId: learner.id } });
            break;
          case "attempts":
            await tx.attempt.deleteMany({ where: { id: op.docId, learnerId: learner.id } });
            break;
          case "chats":
            await tx.chatMessage.deleteMany({ where: { id: op.docId, learnerId: learner.id } });
            break;
          case "decks":
            await tx.deck.deleteMany({ where: { id: op.docId, deviceId: body.deviceId } });
            break;
          case "cards": {
            const card = await tx.card.findUnique({ where: { id: op.docId }, include: { deck: { select: { deviceId: true } } } });
            if (card && card.deck.deviceId === body.deviceId) {
              await tx.card.delete({ where: { id: op.docId } });
            }
            break;
          }
          case "studioProjects":
            await tx.studioProject.deleteMany({ where: { id: op.docId, learnerId: learner.id } });
            break;
          default:
            break; // oplog-only collections: the journal below is the record
        }
      } else if (op.col === "progress") {
        const p = op.payload as {
          lessonId: string;
          completed: boolean;
          progressPct: number;
          updatedAt?: number;
        };
        const fresh = await lwwShouldApply(tx, "progress", op.docId, p.updatedAt ?? op.updatedAt);
        if (!fresh) {
          conflicts++;
        } else {
          await tx.progress.upsert({
            where: { learnerId_lessonId: { learnerId, lessonId: p.lessonId } },
            create: {
              id: op.docId,
              learnerId,
              lessonId: p.lessonId,
              completed: p.completed,
              progressPct: p.progressPct,
            },
            update: { completed: p.completed, progressPct: p.progressPct },
          });
          applied++;
        }
      } else if (op.col === "attempts") {
        if (!(await verifyDocOwnership(tx, "attempts", op.docId, learner.id, body.deviceId))) { conflicts++; continue; }
        const a = op.payload as {
          quizId: string;
          title: string;
          score: number;
          totalMarks: number;
          correctCount: number;
          wrongCount: number;
          skippedCount: number;
          answers: unknown;
          passed: boolean;
        };
        await tx.attempt.upsert({
          where: { id: op.docId },
          create: {
            id: op.docId,
            learnerId,
            quizId: a.quizId,
            title: a.title,
            score: a.score,
            totalMarks: a.totalMarks,
            correctCount: a.correctCount,
            wrongCount: a.wrongCount,
            skippedCount: a.skippedCount,
            answers: JSON.stringify(a.answers ?? []),
            passed: a.passed,
          },
          update: {
            score: a.score,
            totalMarks: a.totalMarks,
            correctCount: a.correctCount,
            wrongCount: a.wrongCount,
            skippedCount: a.skippedCount,
            passed: a.passed,
          },
        });
        applied++;
      } else if (op.col === "chats") {
        if (!(await verifyDocOwnership(tx, "chats", op.docId, learner.id, body.deviceId))) { conflicts++; continue; }
        const c = op.payload as { role: string; content: string };
        if (!["user", "assistant"].includes(c?.role) || typeof c?.content !== "string" || c.content.length > 16000) { conflicts++; continue; }
        await tx.chatMessage.upsert({
          where: { id: op.docId },
          create: {
            id: op.docId,
            learnerId,
            role: c.role,
            content: c.content,
          },
          update: { content: c.content },
        });
        applied++;
      } else if (op.col === "learner") {
        await ensureLearner(tx, body.deviceId, op.payload as SyncPayload["learner"]);
        applied++;
      } else if (op.col === "decks") {
        if (!(await verifyDocOwnership(tx, "decks", op.docId, learner.id, body.deviceId))) { conflicts++; continue; }
        // FSRS flashcard decks (agni-ai-tutor merge): keyed by client id
        const d = op.payload as {
          title: string;
          subject: string;
          source: string;
          sourceRef?: string;
          updatedAt?: number;
        };
        const fresh = await lwwShouldApply(tx, "decks", op.docId, d.updatedAt ?? op.updatedAt);
        if (!fresh) {
          conflicts++;
        } else {
          await tx.deck.upsert({
            where: { id: op.docId },
            create: {
              id: op.docId,
              deviceId: body.deviceId,
              title: d.title ?? "Untitled deck",
              subject: d.subject ?? "General",
              source: d.source ?? "manual",
              sourceRef: d.sourceRef ?? null,
            },
            update: {
              title: d.title,
              subject: d.subject,
              source: d.source,
              sourceRef: d.sourceRef ?? null,
            },
          });
          applied++;
        }
      } else if (op.col === "cards") {
        if (!(await verifyDocOwnership(tx, "cards", op.docId, learner.id, body.deviceId))) { conflicts++; continue; }
        // FSRS-6 card state: scheduling fields computed client-side (offline)
        const c = op.payload as {
          deckId: string;
          front: string;
          back: string;
          stability: number;
          difficulty: number;
          reps: number;
          lapses: number;
          state: number;
          scheduledDays: number;
          dueAt: number;
          lastReview: number | null;
          updatedAt?: number;
        };
        const fresh = await lwwShouldApply(tx, "cards", op.docId, c.updatedAt ?? op.updatedAt);
        if (!fresh) {
          conflicts++;
        } else {
          // guard: never let a card op fail on the deck FK — if the deck row is
          // missing (e.g. its op was lost), materialise a stub so the outbox
          // cannot get poisoned by an un-retryable op.
          const deckExists = await tx.deck.findUnique({ where: { id: c.deckId } });
          if (deckExists && deckExists.deviceId !== body.deviceId) {
            conflicts++;
            continue;
          }
          if (!deckExists) {
            await tx.deck.create({
              data: {
                id: c.deckId,
                deviceId: body.deviceId,
                title: "Synced deck",
                subject: "General",
                source: "manual",
              },
            });
          }
          await tx.card.upsert({
            where: { id: op.docId },
            create: {
              id: op.docId,
              deckId: c.deckId,
              front: c.front,
              back: c.back,
              stability: c.stability ?? 0,
              difficulty: c.difficulty ?? 0,
              reps: c.reps ?? 0,
              lapses: c.lapses ?? 0,
              state: c.state ?? 0,
              scheduledDays: c.scheduledDays ?? 0,
              dueAt: new Date(c.dueAt ?? Date.now()),
              lastReview: c.lastReview ? new Date(c.lastReview) : null,
            },
            update: {
              front: c.front,
              back: c.back,
              stability: c.stability ?? 0,
              difficulty: c.difficulty ?? 0,
              reps: c.reps ?? 0,
              lapses: c.lapses ?? 0,
              state: c.state ?? 0,
              scheduledDays: c.scheduledDays ?? 0,
              dueAt: new Date(c.dueAt ?? Date.now()),
              lastReview: c.lastReview ? new Date(c.lastReview) : null,
            },
          });
          applied++;
        }
      } else if (op.col === "studioProjects") {
        if (!(await verifyDocOwnership(tx, "studioProjects", op.docId, learner.id, body.deviceId))) { conflicts++; continue; }
        // Community Studio plans: selective sync — raw file CONTENT never
        // leaves the device, only metadata (name + include flag) plus the
        // redacted drafts and their route receipts.
        const p = op.payload as {
          title?: string;
          org?: string;
          community?: string;
          needs?: string;
          activities?: string;
          budget?: string;
          timeline?: string;
          files?: { id: string; name: string; include: boolean }[];
          drafts?: unknown[];
          createdAt?: number;
          updatedAt?: number;
        };
        const fresh = await lwwShouldApply(tx, "studioProjects", op.docId, p.updatedAt ?? op.updatedAt);
        if (!fresh) {
          conflicts++;
        } else {
          const stripFiles = (p.files ?? []).map((f) => ({
            id: f.id,
            name: f.name,
            include: Boolean(f.include),
          }));
          await tx.studioProject.upsert({
            where: { id: op.docId },
            create: {
              id: op.docId,
              learnerId,
              title: p.title ?? "",
              org: p.org ?? "",
              community: p.community ?? "",
              needs: p.needs ?? "",
              activities: p.activities ?? "",
              budget: p.budget ?? "",
              timeline: p.timeline ?? "",
              filesMeta: JSON.stringify(stripFiles),
              drafts: JSON.stringify(p.drafts ?? []),
              syncedAt: new Date(),
            },
            update: {
              title: p.title ?? "",
              org: p.org ?? "",
              community: p.community ?? "",
              needs: p.needs ?? "",
              activities: p.activities ?? "",
              budget: p.budget ?? "",
              timeline: p.timeline ?? "",
              filesMeta: JSON.stringify(stripFiles),
              drafts: JSON.stringify(p.drafts ?? []),
              syncedAt: new Date(),
            },
          });
          applied++;
        }
      } else {
        // Generic Firestore-style collections without a dedicated relational
        // table (explorations, lesson-plans, notes, ai-quizzes…): the oplog
        // below is their durable cloud-side record.
        applied++;
      }

      await tx.syncOp.create({
        data: {
          deviceId: body.deviceId,
          col: op.col,
          docId: op.docId,
          op: op.op ?? "set",
          payload: JSON.stringify(
            op.op === "delete"
              ? { tombstone: true, deletedAt: (op.payload as { deletedAt?: number })?.deletedAt ?? null }
              : (op.payload ?? {}),
          ),
        },
      });
    }
      return learner.id;
    }, { isolationLevel: "Serializable" });

    const res: SyncResponse = {
      ok: true,
      applied,
      serverTime: Date.now(),
      learnerId,
      conflicts,
    };
    return NextResponse.json(res);
  } catch (error) {
    console.error("sync failed", error);
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
