// AGNI — Exploration player: the interactive lesson view powered by the
// Exploration player. State-graph cards, answer classification with feedback,
// tagged misconceptions, progressive hints, solution unlock, checkpoints,
// resume and a completion celebration — all running fully offline.

"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  BookOpenCheck,
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";
import { useAgniStore } from "@/lib/store";
import { useSyncStatus } from "@/lib/offline/hooks";
import {
  ContentBundle,
  ExplorationDoc,
  ExplorationOutcome,
  ExplorationPlayDoc,
  ProgressDoc,
} from "@/lib/types";
import {
  answersForCurrentCard,
  applyAnswer,
  canRevealSolution,
  explorationProgressPct,
  newPlay,
  revealHint,
  revealSolution,
  type SubmittedAnswer,
} from "@/lib/engine/exploration";
import { Markdown } from "./Markdown";
import { View } from "./AgniApp";

type LessonOfBundle = NonNullable<
  ContentBundle["courses"][number]["chapters"][number]["lessons"][number]
>;

interface Pending {
  play: ExplorationPlayDoc;
  outcome: ExplorationOutcome;
  moved: boolean;
  answerDisplay: string;
}

export function ExplorationView({
  bundle,
  lessonId,
  navigate,
}: {
  bundle: ContentBundle;
  lessonId: string;
  navigate: (v: View) => void;
}) {
  const { markActivity, setLastLesson } = useAgniStore();
  const sync = useSyncStatus();

  // resolve lesson + chapter + course
  let lesson: LessonOfBundle | null = null;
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

  const exploration = (lesson?.exploration ?? null) as ExplorationDoc | null;

  const plays = collection<ExplorationPlayDoc>("explorations");
  const [play, setPlay] = useState<ExplorationPlayDoc | null>(() => {
    // lazy client-side init (this view only renders post-hydration — AgniApp
    // gates on mount) — checkpoint resume, no effect needed
    if (!exploration || !lesson) return null;
    const saved = plays.getDoc(lesson.id);
    return saved ?? newPlay(lesson.id, exploration);
  });
  const [pending, setPending] = useState<Pending | null>(null);
  const [mcqPick, setMcqPick] = useState<number | null>(null);
  const [textVal, setTextVal] = useState("");
  const [numVal, setNumVal] = useState("");
  const [fracNum, setFracNum] = useState("");
  const [fracDen, setFracDen] = useState("");

  const state = useMemo(
    () => (play && exploration ? exploration.states[play.stateName] : null),
    [play, exploration],
  );

  if (!lesson || !chapter || !course || !exploration) {
    return <p className="text-muted-foreground">Lesson not found in offline cache.</p>;
  }
  if (!play || !state) {
    return <p className="text-muted-foreground">Resuming your exploration…</p>;
  }

  const persist = (next: ExplorationPlayDoc) => {
    setPlay(next);
    plays.set(next.lessonId, next); // local-first + outbox → hybrid cloud
  };

  /** Persist a play doc and fire the once-only completion side effects. */
  const commit = (next: ExplorationPlayDoc) => {
    const finishing = next.finished && !play.finished;
    persist(next);
    if (finishing) {
      markActivity();
      setLastLesson(lesson.id);
      collection<ProgressDoc>("progress").set(lesson.id, {
        lessonId: lesson.id,
        completed: true,
        progressPct: 100,
        updatedAt: Date.now(),
      });
      toast.success("Interactive lesson complete!", {
        description: "Saved offline — will sync to the cloud automatically.",
      });
    }
  };

  // ── answer submission ──
  const buildAnswer = (): SubmittedAnswer | null => {
    const kind = state.interaction.id;
    if (kind === "Continue") return { kind: "Continue" };
    if (kind === "MultipleChoiceInput")
      return mcqPick === null ? null : { kind, index: mcqPick };
    if (kind === "TextInput")
      return textVal.trim() ? { kind, text: textVal.trim() } : null;
    if (kind === "NumericInput") {
      const v = parseFloat(numVal);
      return Number.isFinite(v) ? { kind, value: v } : null;
    }
    if (kind === "FractionInput") {
      const n = parseInt(fracNum, 10);
      const d = parseInt(fracDen, 10);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return { kind, num: n, den: d };
      return null;
    }
    return null;
  };

  const submit = () => {
    const answer = buildAnswer();
    if (!answer) {
      toast.error("Give an answer first", { description: "The exploration needs your input." });
      return;
    }
    const result = applyAnswer(play, exploration, answer);
    const answerDisplay =
      result.play.answers[result.play.answers.length - 1]?.answer ?? "";
    // Continue interactions advance immediately (no feedback pause) — real
    // answers pause so the learner reads the feedback first.
    if (result.moved && state.interaction.id !== "Continue") {
      setPending({ ...result, answerDisplay });
    } else {
      commit(result.play);
    }
    setMcqPick(null);
    setTextVal("");
    setNumVal("");
    setFracNum("");
    setFracDen("");
  };

  const advance = () => {
    if (!pending) return;
    commit(pending.play);
    setPending(null);
  };

  const restart = () => {
    persist(newPlay(lesson.id, exploration));
    setPending(null);
  };

  // ── help actions (HelpIndex port) ──
  const doHint = () => {
    const { play: next, hint } = revealHint(play, exploration);
    if (hint === null) return;
    persist(next);
  };
  const doSolution = () => {
    if (!canRevealSolution(play, exploration)) {
      toast.info("Reveal all hints first", {
        description: "The solution unlocks only after every hint.",
      });
      return;
    }
    persist(revealSolution(play));
  };

  const cardAnswers = answersForCurrentCard(play);
  const hintsShown = play.nextHint;
  const totalHints = state.interaction.hints.length;
  const pct = explorationProgressPct(play);

  // ── completion celebration ──
  if (play.finished && !pending) {
    const correctCount = play.answers.filter((a) => a.correct).length;
    const misconceptionCount = play.answers.filter((a) => a.misconception).length;
    return (
      <div className="max-w-2xl mx-auto">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 16 }}
        >
          <Card className="py-0 border-primary/30 bg-gradient-to-b from-primary/10 to-transparent overflow-hidden">
            <CardContent className="p-8 text-center space-y-5">
              <motion.div
                animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.12, 1] }}
                transition={{ repeat: Infinity, duration: 2.2 }}
                className="mx-auto grid size-20 place-items-center rounded-full bg-primary/15"
              >
                <Trophy className="size-10 text-primary" />
              </motion.div>
              <div>
                <h1 className="text-2xl font-extrabold">Exploration complete!</h1>
                <p className="text-sm text-muted-foreground mt-1.5">
                  {lesson.title} · {course.title}
                </p>
              </div>
              <div className="flex justify-center gap-3 flex-wrap">
                {[
                  { label: "checkpoints", value: `${play.checkpointsDone}/${play.checkpointsTotal}` },
                  { label: "correct answers", value: correctCount },
                  { label: "misconceptions flagged", value: misconceptionCount },
                  { label: "answers given", value: play.answers.length },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-secondary px-4 py-2.5">
                    <div className="text-lg font-extrabold tabular-nums">{s.value}</div>
                    <div className="text-[10px] font-medium text-muted-foreground">{s.label}</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Saved offline · replayed to the hybrid cloud outbox-style {sync.online ? "" : "(queued until online)"}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <Button onClick={restart} variant="outline" className="gap-2">
                  <RotateCcw className="size-4" /> Replay
                </Button>
                <Button
                  className="gap-2"
                  onClick={() => navigate({ t: "lesson", lessonId: lesson.id })}
                >
                  <BookOpenCheck className="size-4" /> Read the full lesson
                </Button>
                <Button variant="ghost" onClick={() => navigate({ t: "course", courseId: course.id })}>
                  Back to course
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // ── player ──
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* context + checkpoint progress */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 px-2"
          onClick={() => navigate({ t: "course", courseId: course.id })}
        >
          <ArrowLeft className="size-4" /> {course.title}
        </Button>
        <span aria-hidden>·</span>
        <span className="truncate">{chapter.title}</span>
        <span className="ml-auto inline-flex items-center gap-1 font-bold text-primary">
          <Flame className="size-3.5" /> Interactive
        </span>
      </div>

      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{lesson.title}</h1>
        <div className="mt-2.5 flex items-center gap-2.5">
          <span className="text-[11px] font-bold text-muted-foreground shrink-0">
            {play.checkpointsDone}/{play.checkpointsTotal} checkpoints
          </span>
          <div className="flex-1 flex gap-1">
            {Array.from({ length: play.checkpointsTotal }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  i < play.checkpointsDone ? "bg-primary" : "bg-secondary",
                )}
              />
            ))}
          </div>
          <span className="text-[11px] font-bold text-muted-foreground tabular-nums shrink-0">{pct}%</span>
        </div>
        {!sync.online && (
          <p className="mt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            Playing offline — checkpoints save on this device and sync later.
          </p>
        )}
      </div>

      {/* previous responses on this card (response stack) */}
      {cardAnswers.length > 0 && (
        <div className="space-y-1.5">
          {cardAnswers.map((a, i) => (
            <div key={i} className="rounded-xl border bg-secondary/30 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                {a.correct ? (
                  <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="size-3.5 text-red-500 shrink-0" />
                )}
                <span className="font-semibold">You answered: {a.answer}</span>
              </div>
              <div className="mt-1 text-muted-foreground leading-snug">{a.feedback}</div>
            </div>
          ))}
        </div>
      )}

      {/* current card */}
      <Card className="py-0">
        <CardContent className="p-5 sm:p-6">
          <Markdown content={state.content} />

          {/* interaction */}
          <div className="mt-5 border-t pt-4">
            {state.interaction.id === "Continue" && (
              <Button size="lg" className="w-full font-bold" onClick={submit}>
                Continue
              </Button>
            )}

            {state.interaction.id === "MultipleChoiceInput" && (
              <div className="space-y-2" role="radiogroup" aria-label="Choose an answer">
                {state.interaction.choices?.map((choice, i) => (
                  <button
                    key={i}
                    role="radio"
                    aria-checked={mcqPick === i}
                    onClick={() => setMcqPick(i)}
                    className={cn(
                      "w-full text-left rounded-xl border px-4 py-3 text-sm font-semibold transition-all",
                      mcqPick === i
                        ? "border-primary bg-primary/10 text-primary shadow-sm"
                        : "hover:border-primary/40 hover:bg-secondary/50",
                    )}
                  >
                    <span className="mr-2 inline-grid size-5 place-items-center rounded-full border text-[10px] tabular-nums align-middle">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {choice}
                  </button>
                ))}
                <Button size="lg" className="w-full font-bold mt-2" disabled={mcqPick === null} onClick={submit}>
                  Submit answer
                </Button>
              </div>
            )}

            {(state.interaction.id === "TextInput" ||
              state.interaction.id === "NumericInput") && (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <Input
                    value={state.interaction.id === "TextInput" ? textVal : numVal}
                    onChange={(e) =>
                      state.interaction.id === "TextInput"
                        ? setTextVal(e.target.value)
                        : setNumVal(e.target.value)
                    }
                    placeholder={state.interaction.placeholder ?? "Your answer"}
                    type={state.interaction.id === "NumericInput" ? "number" : "text"}
                    inputMode={state.interaction.id === "NumericInput" ? "decimal" : "text"}
                    onKeyDown={(e) => e.key === "Enter" && submit()}
                    aria-label="Your answer"
                  />
                  <Button className="font-bold" onClick={submit}>
                    Submit
                  </Button>
                </div>
              </div>
            )}

            {state.interaction.id === "FractionInput" && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 justify-center">
                  <Input
                    value={fracNum}
                    onChange={(e) => setFracNum(e.target.value)}
                    placeholder="num"
                    type="number"
                    className="w-24 text-center"
                    aria-label="Numerator"
                  />
                  <span className="text-xl font-bold text-muted-foreground">/</span>
                  <Input
                    value={fracDen}
                    onChange={(e) => setFracDen(e.target.value)}
                    placeholder="den"
                    type="number"
                    className="w-24 text-center"
                    aria-label="Denominator"
                  />
                  <Button className="font-bold" onClick={submit}>
                    Submit
                  </Button>
                </div>
                {state.interaction.placeholder && (
                  <p className="text-[11px] text-muted-foreground text-center">
                    {state.interaction.placeholder}
                  </p>
                )}
              </div>
            )}

            {/* feedback + continue (pending move) */}
            {pending && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "mt-4 rounded-xl border px-4 py-3 text-sm leading-relaxed",
                  pending.outcome.correct
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-amber-500/40 bg-amber-500/10",
                )}
              >
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  {pending.outcome.correct ? (
                    <>
                      <BadgeCheck className="size-4 text-emerald-500" /> Correct
                    </>
                  ) : (
                    <>
                      <XCircle className="size-4 text-amber-500" /> Try again
                    </>
                  )}
                </div>
                <div className="text-foreground/90">{pending.outcome.feedback}</div>
                <Button size="lg" className="w-full mt-3 font-bold" onClick={advance}>
                  {pending.outcome.dest === "END" ? "Finish lesson" : "Continue"}
                </Button>
              </motion.div>
            )}

            {/* hints + solution (HelpIndex) */}
            {!pending && (totalHints > 0 || state.interaction.solution) && (
              <div className="mt-4 border-t pt-3 space-y-2">
                {hintsShown > 0 && (
                  <div className="space-y-1.5">
                    {Array.from({ length: hintsShown }).map((_, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 flex gap-2"
                      >
                        <Lightbulb className="size-3.5 shrink-0 mt-0.5" />
                        <span>{state.interaction.hints[i].content}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {hintsShown < totalHints && (
                    <Button variant="outline" size="sm" className="gap-2 h-8" onClick={doHint}>
                      <Lightbulb className="size-3.5" /> Hint ({hintsShown}/{totalHints})
                    </Button>
                  )}
                  {state.interaction.solution && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 h-8"
                      onClick={doSolution}
                      disabled={!canRevealSolution(play, exploration)}
                    >
                      <Sparkles className="size-3.5" /> Solution
                    </Button>
                  )}
                </div>
                {play.solutionShown && state.interaction.solution && (
                  <div className="rounded-lg bg-primary/10 border border-primary/25 px-3 py-2 text-xs">
                    <span className="font-bold text-primary">
                      Solution: {state.interaction.solution.answer}
                    </span>
                    <span className="block text-muted-foreground mt-0.5">
                      {state.interaction.solution.explanation}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <p className="text-[11px] text-muted-foreground text-center pb-2">
        State-graph lessons with answer classification, hints and checkpoints — works fully
        offline.
      </p>
    </div>
  );
}
