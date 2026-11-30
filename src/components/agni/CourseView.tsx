// AGNI — Course view: expandable chapter cards with lesson lists and test
// entry.

"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpenCheck,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  FileText,
  Gamepad2,
  ListChecks,
  PlayCircle,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { AttemptDoc, ContentBundle, ProgressDoc } from "@/lib/types";
import { IconFor, SectionTitle } from "./shared";
import { LessonPlanDialog } from "./LessonPlanDialog";
import { View } from "./AgniApp";

export function CourseView({
  bundle,
  courseId,
  progress,
  attempts,
  navigate,
}: {
  bundle: ContentBundle;
  courseId: string;
  progress: ProgressDoc[];
  attempts: AttemptDoc[];
  navigate: (v: View) => void;
}) {
  const course = bundle.courses.find((c) => c.id === courseId);
  const [open, setOpen] = useState<string | null>(course?.chapters[0]?.id ?? null);
  const [planFor, setPlanFor] = useState<string | null>(null);

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.lessonId)),
    [progress],
  );

  if (!course) {
    return <p className="text-muted-foreground">Course not found in offline cache.</p>;
  }

  const lessons = course.chapters.flatMap((ch) => ch.lessons);
  const done = lessons.filter((l) => completedIds.has(l.id)).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const bestAttempt = (quizId: string) =>
    attempts
      .filter((a) => a.quizId === quizId)
      .sort((a, b) => b.score - a.score)[0];

  return (
    <div className="space-y-5">
      {/* ── Course header ── */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn("relative overflow-hidden rounded-3xl bg-gradient-to-br p-6 sm:p-7 text-white", course.gradient)}
      >
        <div aria-hidden className="absolute -right-8 -top-8 size-40 rounded-full bg-white/15 blur-lg" />
        <div className="relative flex items-start gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20 backdrop-blur-sm">
            <IconFor name={course.icon} className="size-8" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
              {course.subject} · {course.gradeRange} · {course.track}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight mt-0.5">{course.title}</h1>
            <p className="text-sm text-white/85 mt-1 max-w-lg">{course.description}</p>
            <div className="mt-3.5 flex items-center gap-3 max-w-sm">
              <Progress value={pct} className="h-2 bg-white/25" />
              <span className="text-xs font-bold tabular-nums shrink-0">
                {done}/{lessons.length}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ── Chapters (expandable cards) ── */}
      <section className="space-y-3">
        <SectionTitle>Chapters</SectionTitle>
        {course.chapters.map((chapter) => {
          const chDone = chapter.lessons.filter((l) => completedIds.has(l.id)).length;
          const chPct = chapter.lessons.length
            ? Math.round((chDone / chapter.lessons.length) * 100)
            : 0;
          const isOpen = open === chapter.id;
          const best = bestAttempt(chapter.quiz.id);

          const chLessons = chDone;
          return (
            <Card key={chapter.id} className={cn("py-0 overflow-hidden transition-shadow", isOpen && "shadow-md")}>
              <button
                className="w-full text-left p-4 sm:p-5 flex items-center gap-4 hover:bg-secondary/40 transition-colors"
                onClick={() => setOpen(isOpen ? null : chapter.id)}
                aria-expanded={isOpen}
              >
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 font-extrabold text-primary tabular-nums">
                  {chapter.order}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold truncate">{chapter.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{chapter.description}</div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1 max-w-[160px] h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${chPct}%` }} />
                    </div>
                    <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                      {chLessons}/{chapter.lessons.length} done
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[11px] text-muted-foreground">
                    {chapter.quiz.questions.length} Qs · +3/−1
                  </span>
                  {best && (
                    <span className="text-[11px] font-bold text-primary tabular-nums">
                      Best: {best.score}/{best.totalMarks}
                    </span>
                  )}
                </div>
                <ChevronDown
                  className={cn("size-5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")}
                />
              </button>

              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  className="border-t"
                >
                  <div className="p-3 sm:p-4 space-y-1.5 bg-secondary/20">
                    {chapter.lessons.map((lesson) => {
                      const isDone = completedIds.has(lesson.id);
                      const isInteractive = !!lesson.exploration;
                      return (
                        <button
                          key={lesson.id}
                          onClick={() =>
                            navigate(
                              isInteractive
                                ? { t: "exploration", lessonId: lesson.id }
                                : { t: "lesson", lessonId: lesson.id },
                            )
                          }
                          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-background hover:shadow-sm transition-all"
                        >
                          {isDone ? (
                            <CircleCheck className="size-5 shrink-0 text-emerald-500" />
                          ) : isInteractive ? (
                            <Gamepad2 className="size-5 shrink-0 text-primary" />
                          ) : (
                            <PlayCircle className="size-5 shrink-0 text-primary" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className={cn("text-sm font-semibold truncate flex items-center gap-1.5", isDone && "text-muted-foreground")}>
                              <span className="truncate">{lesson.title}</span>
                              {isInteractive && (
                                <span className="shrink-0 rounded-full bg-primary/10 text-primary px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide">
                                  Interactive
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{lesson.summary}</div>
                          </div>
                          {isInteractive ? (
                            <Gamepad2 className="size-4 shrink-0 text-muted-foreground/50" />
                          ) : (
                            <FileText className="size-4 shrink-0 text-muted-foreground/50" />
                          )}
                        </button>
                      );
                    })}

                    <div className="grid sm:grid-cols-2 gap-2 mt-2">
                      <Button
                        variant="outline"
                        className="justify-between border-primary/30 text-primary hover:bg-primary/5 hover:text-primary"
                        onClick={() => navigate({ t: "quiz", quizId: chapter.quiz.id })}
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <Target className="size-4" />
                          Chapter test
                        </span>
                        <span className="text-xs font-bold">
                          {chapter.quiz.questions.length} Qs · {chapter.quiz.durationMin} min
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        className="justify-between"
                        onClick={() => setPlanFor(chapter.id)}
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <ClipboardList className="size-4" />
                          Lesson plan
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">teacher · AI</span>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </Card>
          );
        })}
      </section>

      {/* ── Course meta ── */}
      <section className="grid grid-cols-3 gap-3 text-center">
        {[
          { icon: BookOpenCheck, value: course.chapters.length, label: "chapters" },
          { icon: ListChecks, value: course.chapters.reduce((s, ch) => s + ch.quiz.questions.length, 0), label: "practice questions" },
          { icon: Target, value: course.chapters.length, label: "chapter tests" },
        ].map((s) => (
          <Card key={s.label} className="py-0">
            <CardContent className="p-4 flex flex-col items-center gap-1">
              <s.icon className="size-5 text-primary" />
              <span className="text-xl font-extrabold tabular-nums">{s.value}</span>
              <span className="text-[11px] text-muted-foreground font-medium">{s.label}</span>
            </CardContent>
          </Card>
        ))}
      </section>
      {/* teacher lesson-plan dialog */}
      {planFor && (
        <LessonPlanDialog
          course={course}
          chapter={course.chapters.find((ch) => ch.id === planFor)!}
          open={!!planFor}
          onOpenChange={(v) => !v && setPlanFor(null)}
        />
      )}
    </div>
  );
}
