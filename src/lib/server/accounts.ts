/**
 * AGNI — server-side accounts + Firestore-mirror layer (merged edition).
 *
 * Ported in from the Firebase AI Logic build (sources/agni-final-mac) and
 * adapted to the merged Prisma schema:
 *   - AiQuiz / AiQuizAttempt        (topic-generated quizzes, account lineage)
 *   - ClassCourse / ClassLesson     (authored classroom, coexists with the
 *                                    seeded Library catalog Course/Lesson)
 *
 * App Check + Firebase AI Logic run CLIENT-SIDE via the real Firebase SDK
 * (see src/lib/firebase-app.ts and src/lib/hybrid-ai.ts). This server module
 * covers the account-backed Firebase products AGNI mirrors:
 *
 *   - Authentication: email/name session via an HMAC-SIGNED cookie
 *     (src/lib/session.ts) — not the raw uid.
 *   - Firestore: mirrored onto Prisma (SQLite) with the same document shape,
 *     ownership-checked on every read/update/delete. Swap for
 *     `firebase/firestore` in production.
 *
 * Remote Config lives in src/lib/server/firebase.ts (shared by both lineages).
 */

import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/* ----------------------------------------------------------------------------
 * Authentication  (Firebase Auth mirror)
 * ------------------------------------------------------------------------- */

export async function getOrCreateUserByFirebaseUid(
  firebaseUid: string,
  email: string,
  name: string,
  emailVerified: boolean,
) {
  return db.$transaction(async (tx) => {
    const byUid = await tx.user.findUnique({ where: { firebaseUid } });
    if (byUid) {
      return tx.user.update({
        where: { id: byUid.id },
        data: { name, lastActive: new Date() },
      });
    }

    const byEmail = await tx.user.findUnique({ where: { email } });
    if (byEmail) {
      if (!emailVerified) {
        throw new Error("Email ownership must be verified before linking an existing account.");
      }
      const linked = await tx.user.updateMany({
        where: { id: byEmail.id, firebaseUid: null },
        data: { firebaseUid, name, lastActive: new Date() },
      });
      if (linked.count === 0) {
        throw new Error("Account email is already bound to a different Firebase UID.");
      }
      const updated = await tx.user.findUnique({ where: { id: byEmail.id } });
      if (!updated) throw new Error("Account linking failed.");
      return updated;
    }

    return tx.user.create({ data: { id: firebaseUid, firebaseUid, email, name } });
  });
}

export async function getOrCreateUser(email: string, name: string) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return await db.user.update({
      where: { id: existing.id },
      data: { name, lastActive: new Date() },
    });
  }
  return db.user.create({ data: { email, name } });
}

export async function getUser(id: string) {
  return db.user.findUnique({ where: { id } });
}

/** Admin emails (env-configured) may write Remote Config. */
export function isAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = (process.env.AGNI_ADMINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.length > 0 && admins.includes(email.toLowerCase());
}

/* ----------------------------------------------------------------------------
 * Streak / XP maintenance (server-side — never trusted from the client)
 * ------------------------------------------------------------------------- */

/** Server-side XP per learning action. */
export function xpFor(type: string): number {
  switch (type) {
    case "chat": return 5;
    case "summarize": return 12;
    case "quiz": return 20;
    case "flashcards": return 8;
    case "lesson": return 15;
    case "assignment": return 25;
    case "course": return 50;
    case "doubt": return 5;    // asking a question on the Doubts Board
    case "answer": return 10;  // answering someone's doubt
    default: return 0;
  }
}

/** Bump the user's streak + XP (used by the AI fallback routes). */
export async function touchUser(userId: string, xp: number) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  const now = new Date();
  const last = user.lastActive;
  let streak = user.streak;
  if (last) {
    const lastDay = new Date(last); lastDay.setHours(0, 0, 0, 0);
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - lastDay.getTime()) / 86400000);
    if (diff === 1) streak += 1;
    else if (diff > 1) streak = 1;
  } else {
    streak = 1;
  }
  return db.user.update({
    where: { id: userId },
    data: { streak, xp: user.xp + xp, lastActive: now },
  });
}

/* ----------------------------------------------------------------------------
 * Firestore mirror helpers (Prisma persistence shaped like Firestore docs)
 * ------------------------------------------------------------------------- */

export const firestore = {
  decks: {
    list: (userId: string) =>
      db.deck.findMany({ where: { userId }, include: { _count: { select: { cards: true } } } }),
    get: (id: string, userId: string) =>
      db.deck.findUnique({ where: { id, userId }, include: { cards: true } }),
    create: (userId: string, data: { title: string; subject: string; source: string }) =>
      db.deck.create({ data: { id: randomUUID(), userId, ...data } }),
    remove: async (id: string, userId: string) =>
      (await db.deck.deleteMany({ where: { id, userId } })).count > 0,
    addCard: (id: string, userId: string, front: string, back: string) =>
      db.$transaction(async (tx) => {
        if (!(await tx.deck.findUnique({ where: { id, userId } }))) return null;
        return tx.card.create({ data: { id: randomUUID(), deckId: id, front, back } });
      }),
    addCards: (id: string, userId: string, cards: { front: string; back: string }[]) =>
      db.$transaction(async (tx) => {
        if (!(await tx.deck.findUnique({ where: { id, userId } }))) return null;
        return tx.card.createMany({
          data: cards.map((card) => ({ id: randomUUID(), deckId: id, ...card })),
        });
      }),
    reviewCard: (id: string, userId: string, data: Prisma.CardUpdateManyMutationInput) =>
      db.$transaction(async (tx) => {
        const updated = await tx.card.updateMany({ where: { id, deck: { userId } }, data });
        return updated.count ? tx.card.findUnique({ where: { id } }) : null;
      }),
  },
  notes: {
    list: (userId: string) =>
      db.note.findMany({
        where: { userId },
        orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      }),
    get: (id: string, userId: string) =>
      db.note.findFirst({ where: { id, userId } }),
    create: (userId: string, data: { title: string; subject: string; content: string }) =>
      db.note.create({
        data: {
          userId,
          title: data.title,
          subject: data.subject,
          content: data.content,
          charCount: data.content.length,
        },
      }),
    /** Ownership-checked update: refuses if the note belongs to another user. */
    update: async (id: string, userId: string, data: Partial<{ title: string; subject: string; content: string; summary: string; pinned: boolean; tags: string }>) => {
      const owned = await db.note.findFirst({ where: { id, userId } });
      if (!owned) return null;
      return db.note.update({
        where: { id },
        data: {
          ...data,
          ...(data.content !== undefined ? { charCount: data.content.length } : {}),
        },
      });
    },
    /** Ownership-checked delete. */
    remove: async (id: string, userId: string) => {
      const owned = await db.note.findFirst({ where: { id, userId } });
      if (!owned) return null;
      return db.note.delete({ where: { id } });
    },
  },
  chats: {
    list: (userId: string) =>
      db.chatSession.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      }),
    create: (userId: string, title: string, topic: string) =>
      db.chatSession.create({ data: { userId, title, topic } }),
    /** Ownership-checked get. */
    get: async (id: string, userId: string) => {
      const s = await db.chatSession.findUnique({
        where: { id },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      });
      if (!s || s.userId !== userId) return null;
      return s;
    },
    /** Persist a message — only for CLOUD runs (on-device content stays local). */
    addMessage: async (sessionId: string, userId: string, msg: { role: string; content: string; modelSource: string; modelName: string; tokens: number; latencyMs: number }) => {
      const s = await db.chatSession.findUnique({ where: { id: sessionId } });
      if (!s || s.userId !== userId) return null;
      const message = await db.chatMessage.create({ data: { sessionId, ...msg } });
      await db.chatSession.update({ where: { id: sessionId }, data: { updatedAt: new Date() } });
      return message;
    },
    /** Ownership-checked delete. */
    remove: async (id: string, userId: string) => {
      const s = await db.chatSession.findUnique({ where: { id } });
      if (!s || s.userId !== userId) return null;
      return db.chatSession.delete({ where: { id } });
    },
  },
  quizzes: {
    list: (userId: string) =>
      db.aiQuiz.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    /** Ownership-checked get. */
    get: async (id: string, userId: string) => {
      const q = await db.aiQuiz.findUnique({ where: { id }, include: { attempts: { orderBy: { createdAt: "desc" } } } });
      if (!q || q.userId !== userId) return null;
      return q;
    },
    create: (userId: string, data: { title: string; topic: string; source: string; sourceId: string | null; questionsJson: string; modelSource: string; difficulty: string }) =>
      db.aiQuiz.create({ data: { userId, ...data } }),
  },
  attempts: {
    create: async (userId: string, data: { quizId: string; score: number; total: number; answersJson: string; durationSec: number }) => {
      const q = await db.aiQuiz.findUnique({ where: { id: data.quizId } });
      if (!q || q.userId !== userId) return null;
      return db.aiQuizAttempt.create({ data: { userId, ...data } });
    },
  },
  sessions: {
    /** XP is computed server-side, not trusted from the client. */
    log: (userId: string, data: { type: string; title: string; detail: string; modelSource: string }) =>
      db.learningSession.create({ data: { userId, type: data.type, title: data.title, detail: data.detail, modelSource: data.modelSource, xpEarned: xpFor(data.type) } }),
    list: (userId: string) =>
      db.learningSession.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
  },
  usage: {
    log: (data: { userId: string | null; source: string; modelName: string; feature: string; inputChars: number; outputChars: number; latencyMs: number; success: boolean }) =>
      db.modelUsageLog.create({ data }),
    summary: async (userId: string | null) => {
      const where = userId ? { userId } : {};
      const rows = await db.modelUsageLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 2000 });
      const onDevice = rows.filter((r) => r.source === "on-device");
      const cloud = rows.filter((r) => r.source === "cloud");
      const sumLat = (arr: typeof rows) => arr.reduce((s, r) => s + r.latencyMs, 0);
      const features = ["chat", "summarize", "quiz", "flashcards", "notes"];
      const byFeature: Record<string, { onDevice: number; cloud: number }> = {};
      for (const f of features) {
        byFeature[f] = {
          onDevice: rows.filter((r) => r.feature === f && r.source === "on-device").length,
          cloud: rows.filter((r) => r.feature === f && r.source === "cloud").length,
        };
      }
      return {
        total: rows.length,
        onDevice: onDevice.length,
        cloud: cloud.length,
        onDeviceAvgLatency: onDevice.length ? Math.round(sumLat(onDevice) / onDevice.length) : 0,
        cloudAvgLatency: cloud.length ? Math.round(sumLat(cloud) / cloud.length) : 0,
        onDeviceChars: onDevice.reduce((s, r) => s + r.outputChars, 0),
        cloudChars: cloud.reduce((s, r) => s + r.outputChars, 0),
        byFeature,
      };
    },
  },
};

/* ----------------------------------------------------------------------------
 * Classroom  (ownership-checked; ClassCourse/ClassLesson models)
 * ------------------------------------------------------------------------- */

export const classroom = {
  /** List all courses (seeded + user-authored). */
  list: async (userId: string) => {
    const authored = db.classCourse.findMany({
      where: { authorId: userId },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { lessons: true, assignments: true } } },
    });
    const seeded = db.classCourse.findMany({
      where: { seeded: true },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { lessons: true, assignments: true } } },
    });
    const [a, s] = await Promise.all([authored, seeded]);
    return [...s, ...a];
  },
  get: async (id: string) =>
    db.classCourse.findUnique({
      where: { id },
      include: {
        lessons: { orderBy: { order: "asc" } },
        assignments: { orderBy: { createdAt: "asc" } },
      },
    }),
  create: (userId: string, data: { title: string; subject: string; description: string }) =>
    db.classCourse.create({ data: { authorId: userId, ...data } }),
  /** Ownership-checked delete (seeded courses may be removed by any signed-in user, as in the source build). */
  remove: async (id: string, userId: string) => {
    const c = await db.classCourse.findUnique({ where: { id } });
    if (!c || c.seeded || c.authorId !== userId) return null;
    return db.classCourse.delete({ where: { id } });
  },
  addLesson: async (courseId: string, userId: string, data: { title: string; body: string }) => {
    const c = await db.classCourse.findUnique({ where: { id: courseId } });
    if (!c || c.authorId !== userId) return null;
    const count = await db.classLesson.count({ where: { courseId } });
    return db.classLesson.create({ data: { courseId, title: data.title, body: data.body, order: count } });
  },
  addAssignment: async (courseId: string, userId: string, data: { title: string; prompt: string; points: number }) => {
    const c = await db.classCourse.findUnique({ where: { id: courseId } });
    if (!c || c.authorId !== userId) return null;
    return db.assignment.create({ data: { courseId, ...data } });
  },
  /** Enroll a user in a course (idempotent). */
  enroll: async (userId: string, courseId: string) => {
    const existing = await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
    if (existing) return existing;
    return db.enrollment.create({ data: { userId, courseId } });
  },
  /** Get a user's enrollment + progress for a course. */
  enrollment: async (userId: string, courseId: string) =>
    db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }),
  /** Mark a lesson complete (+XP server-side); returns updated completed ids. */
  completeLesson: async (userId: string, courseId: string, lessonId: string) => {
    const lesson = await db.classLesson.findFirst({ where: { id: lessonId, courseId } });
    if (!lesson) return null;
    const e = await classroom.enroll(userId, courseId);
    if (!e) return null;
    const done = e.completedLessonIds ? e.completedLessonIds.split(",").filter(Boolean) : [];
    if (done.includes(lessonId)) return { completedLessonIds: done, alreadyDone: true };
    done.push(lessonId);
    const all = done.length;
    await db.enrollment.update({
      where: { id: e.id },
      data: { completedLessonIds: done.join(",") },
    });
    // +XP for the lesson
    const user = await db.user.findUnique({ where: { id: userId } });
    if (user) {
      await db.user.update({ where: { id: userId }, data: { xp: user.xp + xpFor("lesson") } });
    }
    // log learning session
    await firestore.sessions.log(userId, {
      type: "lesson",
      title: `Completed lesson`,
      detail: `course ${courseId}`,
      modelSource: "cloud",
    });
    // check course completion
    const course = await db.classCourse.findUnique({ where: { id: courseId }, include: { lessons: true } });
    const totalLessons = course?.lessons.length ?? 0;
    let finished = false;
    if (all >= totalLessons && totalLessons > 0) {
      await db.enrollment.update({ where: { id: e.id }, data: { finishedAt: new Date() } });
      if (user) {
        await db.user.update({ where: { id: userId }, data: { xp: user.xp + xpFor("lesson") + xpFor("course") } });
      }
      finished = true;
    }
    return { completedLessonIds: done, alreadyDone: false, finished, totalLessons };
  },
  /** List submissions for an assignment (author only). */
  submissions: async (assignmentId: string, userId: string) => {
    const a = await db.assignment.findUnique({ where: { id: assignmentId }, include: { course: true } });
    if (!a || a.course.authorId !== userId) return null;
    return db.submission.findMany({ where: { assignmentId }, include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: "desc" } });
  },
  /** Submit work for an assignment (+XP). */
  submit: async (userId: string, assignmentId: string, body: string) => {
    const a = await db.assignment.findUnique({ where: { id: assignmentId } });
    if (!a) return null;
    const existingSub = await db.submission.findUnique({
      where: { userId_assignmentId: { userId, assignmentId } },
      select: { id: true },
    });
    const sub = await db.submission.upsert({
      where: { userId_assignmentId: { userId, assignmentId } },
      update: { body },
      create: { userId, assignmentId, body },
    });
    if (!existingSub) {
      await touchUser(userId, xpFor("assignment"));
    }
    await firestore.sessions.log(userId, {
      type: "lesson",
      title: `Submitted: ${a.title}`,
      detail: `${body.length} chars`,
      modelSource: "cloud",
    });
    return sub;
  },
};
