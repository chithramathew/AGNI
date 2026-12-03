// AGNI — Lesson view: markdown content with offline mark-complete and
// AI actions (notes digest, generated quiz, tutor handoff).

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpenCheck,
  CircleCheck,
  Gamepad2,
  Loader2,
  MessageCircle,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Target,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";
import { getAppCheckToken } from "@/lib/remote-config";
import { syncEngine } from "@/lib/offline/sync";
import { useAgniStore } from "@/lib/store";
import {
  AIQuizDoc,
  ContentBundle,
  ExplorationPlayDoc,
  NoteDoc,
  ProgressDoc,
  TutorPrefs,
} from "@/lib/types";
import { Markdown } from "./Markdown";
import { View } from "./AgniApp";

export function LessonView({
  bundle,
  lessonId,
  navigate,
  notes,
}: {
  bundle: ContentBundle;
  lessonId: string;
  navigate: (v: View) => void;
  notes: NoteDoc[];
}) {
  const { prefs, markActivity, setLastLesson } = useAgniStore();
  const [generating, setGenerating] = useState<"notes" | "quiz" | null>(null);

  // resolve lesson + chapter + course from the offline bundle
  let lesson: ContentBundle["courses"][number]["chapters"][number]["lessons"][number] | null = null;
  let chapter: ContentBundle["courses"][number]["chapters"][number] | null = null;
  let course: ContentBundle["courses"][number] | null = null;
  for (const c of bundle.courses) {
    for (const ch of c.chapters) {
      const l = ch.lessons.find((x) => x.id === lessonId);
      if (l) {
        lesson = l;
        chapter = ch;
        course = c;
      }
    }
  }

  if (!lesson || !chapter || !course) {
    return <p className="text-muted-foreground">Lesson not found in offline cache.</p>;
  }

  const progressCol = collection<ProgressDoc>("progress");
  const existing = progressCol.getDoc(lesson.id);
  const note = notes.find((n) => n.lessonId === lesson.id);
  const savedPlay = lesson.exploration
    ? collection<ExplorationPlayDoc>("explorations").getDoc(lesson.id)
    : null;
  const playPct = savedPlay
    ? savedPlay.finished
      ? 100
      : savedPlay.checkpointsTotal > 0
        ? Math.round((savedPlay.checkpointsDone / savedPlay.checkpointsTotal) * 100)
        : 0
    : 0;

  const markComplete = (completed: boolean) => {
    progressCol.set(
      lesson!.id,
      {
        lessonId: lesson!.id,
        completed,
        progressPct: completed ? 100 : 0,
        updatedAt: Date.now(),
      },
    );
    if (completed) {
      markActivity();
      toast.success("Lesson completed", {
        description: "Saved offline — will sync to the cloud automatically.",
      });
    }
  };

  const generateNotes = async () => {
    setGenerating("notes");
    try {
      const appCheckToken = await getAppCheckToken();
      const res = await fetch("/api/ai/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(appCheckToken ? { "x-app-check": appCheckToken } : {}) },
        body: JSON.stringify({
          lesson: { title: lesson!.title, content: lesson!.content },
          prefs,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      collection<NoteDoc>("notes").set(
        lesson!.id,
        {
          lessonId: lesson!.id,
          lessonTitle: lesson!.title,
          content: data.notes,
          createdAt: Date.now(),
        },
        { sync: false },
      );
      toast.success("Revision notes cached", {
        description: "They now live on your device — readable offline forever.",
      });
    } catch {
      toast.error("Could not generate notes", {
        description: "AI actions need a connection. Your lesson still works offline.",
      });
    } finally {
      setGenerating(null);
    }
  };

  const generateQuiz = async () => {
    setGenerating("quiz");
    try {
      const appCheckToken = await getAppCheckToken();
      const res = await fetch("/api/ai/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(appCheckToken ? { "x-app-check": appCheckToken } : {}) },
        body: JSON.stringify({
          lesson: { title: lesson!.title, content: lesson!.content },
          count: 5,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const doc: Omit<AIQuizDoc, "id"> = {
        lessonId: lesson!.id,
        lessonTitle: lesson!.title,
        title: data.quiz.title,
        description: data.quiz.description,
        durationMin: data.quiz.durationMin,
        questions: data.quiz.questions,
        createdAt: Date.now(),
      };
      const saved = collection<AIQuizDoc>("ai-quizzes").add(doc, { sync: false });
      toast.success("AI quiz ready", { description: "Cached offline · +3/−1 marking." });
      navigate({ t: "quiz", quizId: saved.id });
    } catch {
      toast.error("Could not generate a quiz", {
        description: "Try again when you're online.",
      });
    } finally {
      setGenerating(null);
    }
  };

  const isComplete = existing?.completed ?? false;

  return (
    <div className="space-y-5 max-w-3xl">
      {/* ── Context header ── */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Button variant="ghost" size="sm" className="gap-1.5 px-2" onClick={() => navigate({ t: "course", courseId: course!.id })}>
          <ArrowLeft className="size-4" /> {course!.title}
        </Button>
        <span aria-hidden>·</span>
        <span className="truncate">{chapter!.title}</span>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{lesson.title}</h1>
        <p className="text-sm text-muted-foreground mt-1.5">{lesson.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            <Sparkles className="size-3 text-primary" /> Lesson {lesson.order} of {chapter.lessons.length}
          </span>
          {isComplete && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <CircleCheck className="size-3" /> Completed
            </span>
          )}
        </div>
      </motion.div>

      {/* ── Interactive lesson ── */}
      {lesson.exploration && (
        <Card className="py-0 border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent overflow-hidden">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15">
              <Gamepad2 className="size-6 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm">
                {savedPlay && !savedPlay.finished
                  ? "Resume the interactive lesson"
                  : savedPlay?.finished
                    ? "Replay the interactive lesson"
                    : "Play the interactive lesson"}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                A guided story with questions, hints and checkpoints — works fully offline.
              </p>
              {savedPlay && !savedPlay.finished && savedPlay.checkpointsTotal > 0 && (
                <div className="mt-2 flex items-center gap-2 max-w-xs">
                  <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${playPct}%` }} />
                  </div>
                  <span className="text-[10px] font-bold text-muted-foreground tabular-nums shrink-0">
                    {savedPlay.checkpointsDone}/{savedPlay.checkpointsTotal} checkpoints
                  </span>
                </div>
              )}
            </div>
            <Button
              size="lg"
              className="gap-2 font-bold shrink-0"
              onClick={() => navigate({ t: "exploration", lessonId: lesson!.id })}
            >
              {savedPlay && !savedPlay.finished ? (
                <>
                  <RotateCcw className="size-4" /> Resume
                </>
              ) : (
                <>
                  <Gamepad2 className="size-4" /> Play
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Lesson body ── */}
      <Card className="py-0">
        <CardContent className="p-5 sm:p-7">
          <Markdown content={lesson.content} />
        </CardContent>
      </Card>

      {/* ── AI actions ── */}
      <Card className="py-0 border-primary/25 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-primary">
            <Sparkles className="size-4" /> AGNI AI toolkit
            <span className="ml-auto text-[11px] font-medium text-muted-foreground">
              needs connection · results cached offline
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Button
              variant="outline"
              className="justify-start gap-2 h-auto py-3"
              disabled={generating !== null}
              onClick={generateNotes}
            >
              {generating === "notes" ? <Loader2 className="size-4 animate-spin" /> : <NotebookPen className="size-4" />}
              <span className="text-left leading-tight">
                <span className="block text-xs font-bold">{note ? "Regenerate notes" : "AI revision notes"}</span>
                <span className="block text-[10px] font-normal opacity-70">structured digest of this lesson</span>
              </span>
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2 h-auto py-3"
              disabled={generating !== null}
              onClick={generateQuiz}
            >
              {generating === "quiz" ? <Loader2 className="size-4 animate-spin" /> : <Target className="size-4" />}
              <span className="text-left leading-tight">
                <span className="block text-xs font-bold">Generate practice quiz</span>
                <span className="block text-[10px] font-normal opacity-70">fresh MCQs · +3/−1 marking</span>
              </span>
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2 h-auto py-3"
              onClick={() => navigate({ t: "tutor", lessonId: lesson!.id })}
            >
              <MessageCircle className="size-4" />
              <span className="text-left leading-tight">
                <span className="block text-xs font-bold">Ask AGNI about this</span>
                <span className="block text-[10px] font-normal opacity-70">tutor grounded in this lesson</span>
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Cached notes ── */}
      {note && (
        <Card className="py-0">
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <NotebookPen className="size-4 text-primary" /> Your revision notes
              </div>
              <span className="text-[11px] text-muted-foreground">cached offline</span>
            </div>
            <Markdown content={note.content} />
          </CardContent>
        </Card>
      )}

      {/* ── Complete + navigation ── */}
      <div className="flex flex-wrap items-center gap-2.5 pb-2">
        <Button
          size="lg"
          className={cn("gap-2 font-bold", isComplete && "variant-outline")}
          variant={isComplete ? "outline" : "default"}
          onClick={() => markComplete(!isComplete)}
        >
          {isComplete ? (
            <>
              <Undo2 className="size-4" /> Mark incomplete
            </>
          ) : (
            <>
              <BookOpenCheck className="size-4" /> Mark complete
            </>
          )}
        </Button>
        {!isComplete && (
          <Button
            size="lg"
            variant="ghost"
            className="gap-2"
            onClick={() => {
              markComplete(true);
              // jump to the next unfinished lesson in this chapter/course
              const next = chapter!.lessons.find((l) => l.order > lesson!.order && l.id !== lesson!.id);
              if (next) {
                setLastLesson(next.id);
                navigate({ t: "lesson", lessonId: next.id });
              } else {
                navigate({ t: "course", courseId: course!.id });
              }
            }}
          >
            Complete &amp; next <ArrowLeft className="size-4 rotate-180" />
          </Button>
        )}
      </div>
    </div>
  );
}

// keep a reference so the sync engine is bundled with this view (it is used
// indirectly via localdb writes — noop guard for tree-shaking clarity)
void syncEngine;
