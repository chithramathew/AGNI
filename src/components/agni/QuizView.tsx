// AGNI — Quiz engine: instructions → timed runner → offline-graded results
// with per-question review and optional AI analysis. Grading is fully local
// so tests work offline.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  Flame,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";
import { syncEngine } from "@/lib/offline/sync";
import { getAppCheckToken } from "@/lib/remote-config";
import { useAgniStore } from "@/lib/store";
import { AIQuizDoc, AttemptAnswer, AttemptDoc, ContentBundle, QuizDTO } from "@/lib/types";
import { formatClock, ScoreBadge } from "./shared";
import { Markdown } from "./Markdown";
import { View } from "./AgniApp";

type Phase = "instructions" | "running" | "results";

export function QuizView({
  bundle,
  quizId,
  navigate,
}: {
  bundle: ContentBundle;
  quizId: string;
  navigate: (v: View) => void;
}) {
  const { markActivity } = useAgniStore();

  // resolve from the offline catalog or a locally-generated AI quiz
  const quiz: QuizDTO | null = useMemo(() => {
    for (const c of bundle.courses)
      for (const ch of c.chapters)
        if (ch.quiz.id === quizId) return ch.quiz;
    const ai = collection<AIQuizDoc>("ai-quizzes").getDoc(quizId);
    if (ai)
      return {
        id: ai.id,
        title: ai.title,
        description: ai.description,
        durationMin: ai.durationMin,
        questions: ai.questions,
      };
    return null;
  }, [bundle, quizId]);

  const [phase, setPhase] = useState<Phase>("instructions");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [attempt, setAttempt] = useState<AttemptDoc | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const submittedRef = useRef(false);

  const totalMarks = quiz ? quiz.questions.reduce((s, q) => s + q.marks, 0) : 0;

  const grade = useCallback(
    (final: (number | null)[]): AttemptDoc => {
      const qs = quiz!.questions;
      let score = 0;
      let correct = 0;
      let wrong = 0;
      let skipped = 0;
      const detail: AttemptAnswer[] = qs.map((q, i) => {
        const sel = final[i];
        if (sel === null || sel === undefined) {
          skipped++;
          return { questionId: q.id, selected: null, correct: false };
        }
        if (sel === q.correctIndex) {
          score += q.marks;
          correct++;
          return { questionId: q.id, selected: sel, correct: true };
        }
        score -= q.negativeMarks;
        wrong++;
        return { questionId: q.id, selected: sel, correct: false };
      });
      const doc = collection<AttemptDoc>("attempts").add({
        quizId: quiz!.id,
        title: quiz!.title,
        score,
        totalMarks,
        correctCount: correct,
        wrongCount: wrong,
        skippedCount: skipped,
        answers: detail,
        passed: score / totalMarks >= 0.5,
        createdAt: Date.now(),
      });
      return doc;
    },
    [quiz, totalMarks],
  );

  const submit = useCallback(
    (final = answers) => {
      if (submittedRef.current || !quiz) return;
      submittedRef.current = true;
      const doc = grade(final);
      setAttempt(doc);
      markActivity();
      setPhase("results");
    },
    [answers, grade, markActivity, quiz],
  );

  // countdown timer
  useEffect(() => {
    if (phase !== "running" || !quiz) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          submit();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, quiz, submit]);

  if (!quiz) {
    return <p className="text-muted-foreground">Quiz not found in offline cache.</p>;
  }

  const start = () => {
    setAnswers(new Array(quiz.questions.length).fill(null));
    setSecondsLeft(quiz.durationMin * 60);
    setCurrent(0);
    submittedRef.current = false;
    setAttempt(null);
    setAiAnalysis(null);
    setPhase("running");
  };

  const answeredCount = answers.filter((a) => a !== null).length;
  const q = quiz.questions[current];

  const runAIAnalysis = async () => {
    if (!attempt) return;
    setAnalyzing(true);
    try {
      const wrongs = attempt.answers
        .map((a, i) => ({ a, q: quiz.questions[i] }))
        .filter((x) => !x.a.correct)
        .slice(0, 5);
      const summary = wrongs
        .map((x) => `Q: ${x.q.prompt}\nStudent picked: ${x.a.selected === null ? "skipped" : x.q.options[x.a.selected]}\nCorrect: ${x.q.options[x.q.correctIndex]}`)
        .join("\n\n");
      const appCheckToken = await getAppCheckToken();
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(appCheckToken ? { "x-app-check": appCheckToken } : {}) },
        body: JSON.stringify({
          deviceId: syncEngine.deviceId,
          message: `I just scored ${attempt.score}/${attempt.totalMarks} on "${quiz.title}". Here are my mistakes:\n\n${summary || "I skipped or got everything right — celebrate briefly and stretch me with one harder challenge question."}\n\nGive me: (1) a kind one-line verdict, (2) what concept each mistake reveals, (3) a 3-step study plan.`,
          prefs: useAgniStore.getState().prefs,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setAiAnalysis(data.reply);
    } catch {
      setAiAnalysis(
        "⚠ Could not reach the AI right now. Your score and review below are saved offline — try the analysis again when online.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <AnimatePresence mode="wait">
        {/* ── Phase 1: instructions ── */}
        {phase === "instructions" && (
          <motion.div key="ins" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card className="py-0 overflow-hidden">
              <div className="bg-gradient-to-br from-primary to-rose-600 p-6 text-white">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/80">
                  <Target className="size-3.5" /> Chapter test
                </div>
                <h1 className="text-2xl font-extrabold mt-1">{quiz.title}</h1>
                <p className="text-sm text-white/85 mt-1">{quiz.description}</p>
              </div>
              <CardContent className="p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { icon: CircleCheck, value: quiz.questions.length, label: "questions" },
                    { icon: AlarmClock, value: `${quiz.durationMin} min`, label: "time limit" },
                    { icon: Flame, value: `+3 / −1`, label: "marking" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-secondary py-3 flex flex-col items-center gap-1">
                      <s.icon className="size-5 text-primary" />
                      <span className="text-lg font-extrabold tabular-nums">{s.value}</span>
                      <span className="text-[11px] font-medium text-muted-foreground">{s.label}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2.5 text-sm">
                  <div className="font-bold flex items-center gap-2 text-primary">
                    <Info className="size-4" /> Instructions
                  </div>
                  <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground marker:text-primary">
                    <li>Each correct answer earns <strong className="text-foreground">+3 marks</strong>.</li>
                    <li>Each wrong answer deducts <strong className="text-foreground">1 mark</strong> — answer carefully.</li>
                    <li>Skipped questions score <strong className="text-foreground">0</strong> — no penalty.</li>
                    <li>The test auto-submits when the timer ends. Leaving is allowed; progress isn&apos;t saved.</li>
                    <li>Works fully offline — your result is graded on-device and synced later.</li>
                  </ul>
                </div>

                <Button size="lg" className="w-full text-base font-bold" onClick={start}>
                  Start test <ArrowRight className="size-5" />
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ── Phase 2: runner ── */}
        {phase === "running" && (
          <motion.div key="run" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="sticky top-14 z-20 -mx-4 px-4 py-2.5 bg-background/90 backdrop-blur-md border-b">
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold tabular-nums">
                  Q{current + 1}
                  <span className="text-muted-foreground font-medium"> / {quiz.questions.length}</span>
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums",
                    secondsLeft < 60
                      ? "bg-red-500/10 text-red-600 dark:text-red-400 animate-pulse"
                      : "bg-secondary text-muted-foreground",
                  )}
                >
                  <AlarmClock className="size-3.5" /> {formatClock(secondsLeft)}
                </span>
                <span className="text-[11px] text-muted-foreground hidden sm:block">
                  {answeredCount}/{quiz.questions.length} answered
                </span>
                <div className="flex-1" />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost">Quit</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Quit this test?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Your answers so far will be graded and saved locally.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep going</AlertDialogCancel>
                      <AlertDialogAction onClick={() => submit()}>Quit &amp; grade</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              <Progress value={(answeredCount / quiz.questions.length) * 100} className="h-1 mt-2" />
            </div>

            <Card className="py-0">
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">+3 / −1</span>
                  <span className="text-[11px] text-muted-foreground">choose one option</span>
                </div>
                <h2 className="text-lg font-bold leading-snug">{q.prompt}</h2>
                <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Answer options">
                  {q.options.map((opt, i) => {
                    const selected = answers[current] === i;
                    return (
                      <button
                        key={i}
                        role="radio"
                        aria-checked={selected}
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = [...prev];
                            next[current] = i;
                            return next;
                          })
                        }
                        className={cn(
                          "w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-all",
                          selected
                            ? "border-primary bg-primary/5 text-foreground shadow-sm"
                            : "border-border hover:border-primary/40 hover:bg-secondary/50",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-6 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold",
                            selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                          )}
                        >
                          {selected ? <Check className="size-3.5" /> : String.fromCharCode(65 + i)}
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex items-center gap-2.5">
                  <Button variant="outline" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
                    <ChevronLeft className="size-4" /> Prev
                  </Button>
                  {current < quiz.questions.length - 1 ? (
                    <Button className="flex-1 sm:flex-none sm:min-w-32" onClick={() => setCurrent(current + 1)}>
                      Next <ArrowRight className="size-4" />
                    </Button>
                  ) : (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button className="flex-1 sm:flex-none sm:min-w-32 font-bold">
                          Submit test
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Submit your test?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {answeredCount}/{quiz.questions.length} answered
                            {answeredCount < quiz.questions.length &&
                              ` — ${quiz.questions.length - answeredCount} will score 0 (no penalty).`}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Review again</AlertDialogCancel>
                          <AlertDialogAction onClick={() => submit()}>Submit &amp; grade</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* palette */}
            <div className="flex flex-wrap gap-1.5">
              {quiz.questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrent(i)}
                  aria-label={`Go to question ${i + 1}`}
                  className={cn(
                    "size-8 rounded-lg text-xs font-bold tabular-nums border transition-colors",
                    i === current && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                    answers[i] !== null && answers[i] !== undefined
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-secondary text-muted-foreground border-transparent",
                  )}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── Phase 3: results ── */}
        {phase === "results" && attempt && (
          <motion.div key="res" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <Card className={cn("py-0 overflow-hidden", attempt.passed ? "border-emerald-500/30" : "border-amber-500/40")}>
              <div
                className={cn(
                  "p-6 text-white bg-gradient-to-br",
                  attempt.passed ? "from-emerald-500 to-teal-600" : "from-amber-500 to-rose-600",
                )}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                      {attempt.passed ? "Passed — well earned" : "Keep at it"}
                    </div>
                    <div className="text-4xl font-extrabold tabular-nums mt-1">
                      {attempt.score}
                      <span className="text-xl text-white/75">/{attempt.totalMarks}</span>
                    </div>
                    <div className="text-sm text-white/85 mt-1">{quiz.title}</div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { v: attempt.correctCount, l: "correct", icon: CircleCheck },
                      { v: attempt.wrongCount, l: "wrong", icon: X },
                      { v: attempt.skippedCount, l: "skipped", icon: CircleAlert },
                    ].map((s) => (
                      <div key={s.l} className="rounded-xl bg-white/15 backdrop-blur-sm px-3 py-2">
                        <s.icon className="size-4 mx-auto" />
                        <div className="text-lg font-extrabold tabular-nums leading-none mt-1">{s.v}</div>
                        <div className="text-[10px] font-semibold text-white/80">{s.l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <CardContent className="p-4 flex flex-wrap gap-2.5">
                <Button variant="outline" className="gap-2" onClick={start}>
                  <RotateCcw className="size-4" /> Retake
                </Button>
                <Button
                  className="gap-2"
                  variant={aiAnalysis ? "outline" : "default"}
                  disabled={analyzing}
                  onClick={runAIAnalysis}
                >
                  {analyzing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {aiAnalysis ? "Refresh AI analysis" : "AI analysis of my mistakes"}
                </Button>
                <span className="ml-auto self-center text-[11px] text-muted-foreground">
                  {attempt.syncedAt ? "☁ synced to cloud" : "⌁ saved offline, queued for sync"}
                </span>
              </CardContent>
            </Card>

            {aiAnalysis && (
              <Card className="py-0 border-primary/25">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-primary mb-3">
                    <Flame className="size-4" /> AGNI&apos;s coaching
                  </div>
                  <Markdown content={aiAnalysis} />
                </CardContent>
              </Card>
            )}

            {/* review */}
            <Card className="py-0">
              <CardContent className="p-5 sm:p-6 space-y-4">
                <div className="font-bold flex items-center gap-2">
                  <BookOpenCheck className="size-4 text-primary" /> Question review
                </div>
                {quiz.questions.map((qq, i) => {
                  const a = attempt.answers[i];
                  return (
                    <div
                      key={qq.id}
                      className={cn(
                        "rounded-xl border p-4 space-y-2.5",
                        a?.correct
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : a?.selected === null
                            ? "border-border bg-secondary/30"
                            : "border-red-500/30 bg-red-500/5",
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        {a?.correct ? (
                          <CircleCheck className="size-5 shrink-0 text-emerald-500 mt-0.5" />
                        ) : a?.selected === null ? (
                          <CircleAlert className="size-5 shrink-0 text-muted-foreground mt-0.5" />
                        ) : (
                          <X className="size-5 shrink-0 text-red-500 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold">
                            {i + 1}. {qq.prompt}
                          </div>
                          <div className="mt-2 space-y-1 text-xs">
                            {a?.selected !== null && a?.selected !== undefined && (
                              <div className={cn("font-medium", a.correct ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                                Your answer: {qq.options[a.selected]}
                              </div>
                            )}
                            {!a?.correct && (
                              <div className="font-medium text-emerald-600 dark:text-emerald-400">
                                Correct: {qq.options[qq.correctIndex]}
                              </div>
                            )}
                            <div className="text-muted-foreground leading-relaxed">{qq.explanation}</div>
                          </div>
                        </div>
                        <ScoreBadge score={a?.correct ? qq.marks : a?.selected !== null && a?.selected !== undefined ? -qq.negativeMarks : 0} total={qq.marks} />
                      </div>
                    </div>
                  );
                })}
                <Button variant="ghost" className="gap-2" onClick={() => navigate({ t: "library" })}>
                  <ArrowLeft className="size-4" /> Back to library
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
