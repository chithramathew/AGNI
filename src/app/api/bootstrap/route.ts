// AGNI — bootstrap: seeds the cloud catalog on first run and serves the
// content bundle for offline caching. `?v=<version>` enables ETag-style
// pull so clients only re-download when content changes.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { seedCourses } from "@/lib/seed-content";
import { seedExplorations } from "@/lib/seed-explorations";
import { ChapterDTO, ContentBundle, CourseDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Stable content version derived from the seed files themselves. */
function contentVersion(): number {
  let h = 7;
  for (const c of seedCourses) {
    h = (h * 31 + c.id.length + c.chapters.length) | 0;
    for (const ch of c.chapters) h = (h * 31 + ch.lessons.length + ch.quiz.questions.length) | 0;
  }
  // explorations change the catalog → fold them into the version hash
  for (const id of Object.keys(seedExplorations)) {
    h = (h * 31 + id.length + Object.keys(seedExplorations[id].states).length) | 0;
  }
  return Math.abs(h);
}

/**
 * Keep explorations current on databases seeded before the exploration merge:
 * upsert the exploration JSON whenever it differs from the seed. Cheap,
 * idempotent, and lets existing installs gain interactive lessons.
 */
async function syncExplorations() {
  for (const [lessonId, doc] of Object.entries(seedExplorations)) {
    const json = JSON.stringify(doc);
    const lesson = await db.lesson.findUnique({ where: { id: lessonId } });
    if (lesson && lesson.exploration !== json) {
      await db.lesson.update({ where: { id: lessonId }, data: { exploration: json } });
    }
  }
}

async function seedIfEmpty() {
  const count = await db.course.count();
  if (count > 0) return;

  for (const c of seedCourses) {
    await db.course.create({
      data: {
        id: c.id,
        title: c.title,
        subject: c.subject,
        gradeRange: c.gradeRange,
        track: c.track,
        description: c.description,
        icon: c.icon,
        gradient: c.gradient,
        chapters: {
          create: c.chapters.map((ch) => ({
            id: ch.id,
            title: ch.title,
            description: ch.description,
            order: ch.order,
            lessons: {
              create: ch.lessons.map((l) => ({
                id: l.id,
                title: l.title,
                summary: l.summary,
                content: l.content,
                exploration: seedExplorations[l.id]
                  ? JSON.stringify(seedExplorations[l.id])
                  : null,
                order: l.order,
              })),
            },
            quizzes: {
              create: {
                id: ch.quiz.id,
                title: ch.quiz.title,
                description: ch.quiz.description,
                durationMin: ch.quiz.durationMin,
                questions: {
                  create: ch.quiz.questions.map((q, i) => ({
                    id: q.id,
                    prompt: q.prompt,
                    options: JSON.stringify(q.options),
                    correctIndex: q.correctIndex,
                    explanation: q.explanation,
                    marks: q.marks,
                    negativeMarks: q.negativeMarks,
                    order: i,
                  })),
                },
              },
            },
          })),
        },
      },
    });
  }
}

async function buildBundle(): Promise<ContentBundle> {
  const courses = await db.course.findMany({
    orderBy: { id: "asc" },
    include: {
      chapters: {
        orderBy: { order: "asc" },
        include: {
          lessons: { orderBy: { order: "asc" } },
          quizzes: {
            include: { questions: { orderBy: { order: "asc" } } },
          },
        },
      },
    },
  });

  return {
    version: contentVersion(),
    courses: courses.map<CourseDTO>((c) => ({
      id: c.id,
      title: c.title,
      subject: c.subject,
      gradeRange: c.gradeRange,
      track: c.track,
      description: c.description,
      icon: c.icon,
      gradient: c.gradient,
      chapters: c.chapters.map<ChapterDTO>((ch) => ({
        id: ch.id,
        courseId: ch.courseId,
        title: ch.title,
        description: ch.description,
        order: ch.order,
        lessons: ch.lessons.map((l) => ({
          id: l.id,
          chapterId: l.chapterId,
          title: l.title,
          summary: l.summary,
          content: l.content,
          order: l.order,
          exploration: l.exploration
            ? (JSON.parse(l.exploration) as ContentBundle["courses"][number]["chapters"][number]["lessons"][number]["exploration"])
            : null,
        })),
        quiz: {
          id: ch.quizzes[0].id,
          title: ch.quizzes[0].title,
          description: ch.quizzes[0].description,
          durationMin: ch.quizzes[0].durationMin,
          questions: ch.quizzes[0].questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            options: JSON.parse(q.options) as string[],
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            marks: q.marks,
            negativeMarks: q.negativeMarks,
          })),
        },
      })),
    })),
  };
}

export async function GET(request: NextRequest) {
  try {
    await seedIfEmpty();
    await syncExplorations();
    const clientVersion = Number(request.nextUrl.searchParams.get("v") ?? -1);
    const version = contentVersion();
    if (clientVersion === version) {
      return NextResponse.json({ unchanged: true, version });
    }
    const bundle = await buildBundle();
    return NextResponse.json(bundle);
  } catch (error) {
    console.error("bootstrap failed", error);
    return NextResponse.json({ error: "Bootstrap failed" }, { status: 500 });
  }
}
