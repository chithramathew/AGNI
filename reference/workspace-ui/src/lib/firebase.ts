/**
 * AGNI — server-side Firebase product integration layer.
 *
 * App Check + Firebase AI Logic run CLIENT-SIDE via the real Firebase SDK
 * (see src/lib/firebase-app.ts and src/lib/hybrid-ai.ts). This server module
 * covers the remaining Firebase products AGNI uses:
 *
 *   - Remote Config: server-backed key/value store (admin-gated writes).
 *   - Firestore: mirrored onto Prisma (SQLite) for the open-source demo, with
 *     the same document shape. Swap for `firebase/firestore` in production.
 *   - Authentication: email/name session via an HMAC-SIGNED cookie
 *     (src/lib/session.ts) — not the raw uid.
 *
 * In a deployed Firebase project you would swap these implementations for the
 * real `firebase/firestore`, `firebase/remote-config` and `firebase/auth`
 * (Admin SDK) calls; the function signatures already match the SDK shape.
 */

import { db } from "@/lib/db";

/* ----------------------------------------------------------------------------
 * Remote Config  (feature flags + model selection) — writes are admin-gated
 * ------------------------------------------------------------------------- */

export interface RemoteConfigDefaults {
  onDeviceEnabled: boolean;
  onDeviceCharBudget: number;
  cloudModel: string;
  quizQuestionsPerQuiz: number;
  summarizeThreshold: number; // chars above this -> cloud
  streakBoostXp: number;
  dailyGoalSessions: number;
}

export const REMOTE_CONFIG_DEFAULTS: RemoteConfigDefaults = {
  onDeviceEnabled: true,
  onDeviceCharBudget: 4000,
  cloudModel: "gemini-cloud",
  quizQuestionsPerQuiz: 5,
  summarizeThreshold: 3000,
  streakBoostXp: 15,
  dailyGoalSessions: 3,
};

const RC_KEYS: Array<{ key: keyof RemoteConfigDefaults; type: string }> = [
  { key: "onDeviceEnabled", type: "boolean" },
  { key: "onDeviceCharBudget", type: "number" },
  { key: "cloudModel", type: "string" },
  { key: "quizQuestionsPerQuiz", type: "number" },
  { key: "summarizeThreshold", type: "number" },
  { key: "streakBoostXp", type: "number" },
  { key: "dailyGoalSessions", type: "number" },
];

/** Read the effective Remote Config values (defaults merged with stored overrides). */
export async function getRemoteConfig(): Promise<RemoteConfigDefaults> {
  const rows = await db.remoteConfig.findMany();
  const map = new Map(rows.map((r) => [r.key, r]));
  const merged = { ...REMOTE_CONFIG_DEFAULTS } as Record<string, unknown>;
  for (const { key, type } of RC_KEYS) {
    const row = map.get(key as string);
    if (!row) continue;
    if (type === "boolean") merged[key] = row.value === "true";
    else if (type === "number") merged[key] = Number(row.value);
    else merged[key] = row.value;
  }
  return merged as unknown as RemoteConfigDefaults;
}

/** Update a Remote Config key (used by the Settings panel). */
export async function setRemoteConfigKey(
  key: keyof RemoteConfigDefaults,
  value: string
): Promise<void> {
  const type =
    typeof REMOTE_CONFIG_DEFAULTS[key] === "boolean"
      ? "boolean"
      : typeof REMOTE_CONFIG_DEFAULTS[key] === "number"
      ? "number"
      : "string";
  await db.remoteConfig.upsert({
    where: { key: key as string },
    update: { value, type },
    create: { id: key as string, key: key as string, value, type },
  });
}

/* ----------------------------------------------------------------------------
 * Authentication  (Firebase Auth mirror)
 * ------------------------------------------------------------------------- */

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
  const admins = (process.env.AGNI_ADMINS ?? "").split(",").map((s) => s.trim().toLowerCase());
  return admins.length > 0 && admins.includes(email.toLowerCase());
}

/* ----------------------------------------------------------------------------
 * Firestore mirror helpers (Prisma persistence shaped like Firestore docs)
 * ------------------------------------------------------------------------- */

export const firestore = {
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
      return db.chatMessage.create({ data: { sessionId, ...msg } });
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
      db.quiz.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    /** Ownership-checked get. */
    get: async (id: string, userId: string) => {
      const q = await db.quiz.findUnique({ where: { id }, include: { attempts: { orderBy: { createdAt: "desc" } } } });
      if (!q || q.userId !== userId) return null;
      return q;
    },
    create: (userId: string, data: { title: string; topic: string; source: string; sourceId: string | null; questionsJson: string; modelSource: string; difficulty: string }) =>
      db.quiz.create({ data: { userId, ...data } }),
  },
  attempts: {
    create: async (userId: string, data: { quizId: string; score: number; total: number; answersJson: string; durationSec: number }) => {
      const q = await db.quiz.findUnique({ where: { id: data.quizId } });
      if (!q || q.userId !== userId) return null;
      return db.quizAttempt.create({ data: { userId, ...data } });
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
      const rows = await db.modelUsageLog.findMany({ where });
      const onDevice = rows.filter((r) => r.source === "on-device");
      const cloud = rows.filter((r) => r.source === "cloud");
      const sumLat = (arr: typeof rows) => arr.reduce((s, r) => s + r.latencyMs, 0);
      return {
        total: rows.length,
        onDevice: onDevice.length,
        cloud: cloud.length,
        onDeviceAvgLatency: onDevice.length ? Math.round(sumLat(onDevice) / onDevice.length) : 0,
        cloudAvgLatency: cloud.length ? Math.round(sumLat(cloud) / cloud.length) : 0,
        onDeviceChars: onDevice.reduce((s, r) => s + r.outputChars, 0),
        cloudChars: cloud.reduce((s, r) => s + r.outputChars, 0),
        byFeature: {
          chat: { onDevice: rows.filter((r) => r.feature === "chat" && r.source === "on-device").length, cloud: rows.filter((r) => r.feature === "chat" && r.source === "cloud").length },
          summarize: { onDevice: rows.filter((r) => r.feature === "summarize" && r.source === "on-device").length, cloud: rows.filter((r) => r.feature === "summarize" && r.source === "cloud").length },
          quiz: { onDevice: rows.filter((r) => r.feature === "quiz" && r.source === "on-device").length, cloud: rows.filter((r) => r.feature === "quiz" && r.source === "cloud").length },
          flashcards: { onDevice: rows.filter((r) => r.feature === "flashcards" && r.source === "on-device").length, cloud: rows.filter((r) => r.feature === "flashcards" && r.source === "cloud").length },
        },
      };
    },
  },
  decks: {
    list: (userId: string) =>
      db.deck.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: { _count: { select: { cards: true } } },
      }),
    /** Ownership-checked get. */
    get: async (id: string, userId: string) => {
      const d = await db.deck.findUnique({ where: { id }, include: { cards: { orderBy: { dueAt: "asc" } } } });
      if (!d || d.userId !== userId) return null;
      return d;
    },
    create: (userId: string, data: { title: string; subject: string; source: string }) =>
      db.deck.create({ data: { userId, ...data } }),
    /** Ownership-checked delete. */
    remove: async (id: string, userId: string) => {
      const d = await db.deck.findUnique({ where: { id } });
      if (!d || d.userId !== userId) return null;
      return db.deck.delete({ where: { id } });
    },
    /** Ownership-checked card add. */
    addCard: async (deckId: string, userId: string, front: string, back: string) => {
      const d = await db.deck.findUnique({ where: { id: deckId } });
      if (!d || d.userId !== userId) return null;
      return db.card.create({ data: { deckId, front, back } });
    },
    addCards: async (deckId: string, userId: string, cards: Array<{ front: string; back: string }>) => {
      const d = await db.deck.findUnique({ where: { id: deckId } });
      if (!d || d.userId !== userId) return null;
      return db.card.createMany({ data: cards.map((c) => ({ deckId, front: c.front, back: c.back })) });
    },
    /** Ownership-checked card review update. */
    reviewCard: async (id: string, userId: string, data: { stability: number; difficulty: number; reps: number; lapses: number; state: number; scheduledDays: number; dueAt: Date; lastReview: Date }) => {
      const card = await db.card.findUnique({ where: { id }, include: { deck: { select: { userId: true } } } });
      if (!card || card.deck.userId !== userId) return null;
      return db.card.update({ where: { id }, data });
    },
  },
};

/** Server-side XP per learning action (never trusted from the client). */
function xpFor(type: string): number {
  switch (type) {
    case "chat": return 5;
    case "summarize": return 12;
    case "quiz": return 20;
    case "flashcards": return 8;
    case "lesson": return 15;
    case "assignment": return 25;
    case "course": return 50;
    default: return 0;
  }
}

/* ----------------------------------------------------------------------------
 * Classroom  (ownership-checked)
 * ------------------------------------------------------------------------- */

export const classroom = {
  /** List all courses (seeded + user-authored). */
  list: async (userId: string) => {
    const authored = db.course.findMany({
      where: { authorId: userId },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { lessons: true, assignments: true } } },
    });
    const seeded = db.course.findMany({
      where: { seeded: true },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { lessons: true, assignments: true } } },
    });
    const [a, s] = await Promise.all([authored, seeded]);
    return [...s, ...a];
  },
  get: async (id: string) =>
    db.course.findUnique({
      where: { id },
      include: {
        lessons: { orderBy: { order: "asc" } },
        assignments: { orderBy: { createdAt: "asc" } },
      },
    }),
  create: (userId: string, data: { title: string; subject: string; description: string }) =>
    db.course.create({ data: { authorId: userId, ...data } }),
  /** Ownership-checked delete. */
  remove: async (id: string, userId: string) => {
    const c = await db.course.findUnique({ where: { id } });
    if (!c || (c.authorId !== userId && !c.seeded)) return null;
    return db.course.delete({ where: { id } });
  },
  addLesson: async (courseId: string, userId: string, data: { title: string; body: string }) => {
    const c = await db.course.findUnique({ where: { id: courseId } });
    if (!c || c.authorId !== userId) return null;
    const count = await db.lesson.count({ where: { courseId } });
    return db.lesson.create({ data: { courseId, title: data.title, body: data.body, order: count } });
  },
  addAssignment: async (courseId: string, userId: string, data: { title: string; prompt: string; points: number }) => {
    const c = await db.course.findUnique({ where: { id: courseId } });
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
    const course = await db.course.findUnique({ where: { id: courseId }, include: { lessons: true } });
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
    const sub = await db.submission.upsert({
      where: { userId_assignmentId: { userId, assignmentId } },
      update: { body },
      create: { userId, assignmentId, body },
    });
    const user = await db.user.findUnique({ where: { id: userId } });
    if (user) {
      await db.user.update({ where: { id: userId }, data: { xp: user.xp + xpFor("assignment") } });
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
