"use client";

import * as React from "react";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  ListChecks,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ModelBadge } from "./ModelBadge";
import { Markdown } from "./Markdown";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import { hybridGenerate, logUsage, type ModelSource } from "@/lib/hybrid-ai";
import type { QuizQuestion } from "@/lib/cloud-ai";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Quiz {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  modelSource: string;
  questionsJson: string;
  createdAt: string;
}

const DIFFICULTIES = ["easy", "medium", "hard"];
const TOPIC_IDEAS = [
  "World Capitals",
  "Basic Fractions",
  "The Solar System",
  "Python Loops",
  "French Greetings",
  "Cell Biology Basics",
];

export function QuizArenaView() {
  const rc = useAgniStore((s) => s.remoteConfig);
  const recordRun = useAgniStore((s) => s.recordRun);

  const [topic, setTopic] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("medium");
  const [count, setCount] = React.useState(rc.quizQuestionsPerQuiz);
  const [generating, setGenerating] = React.useState(false);

  const [questions, setQuestions] = React.useState<QuizQuestion[] | null>(null);
  const [meta, setMeta] = React.useState<{ source: ModelSource; latency: number } | null>(null);
  const [answers, setAnswers] = React.useState<number[]>([]);
  const [submitted, setSubmitted] = React.useState(false);
  const [startedAt, setStartedAt] = React.useState<number>(0);

  const [history, setHistory] = React.useState<Quiz[]>([]);

  React.useEffect(() => {
    fetch("/api/aiquiz")
      .then((r) => r.json())
      .then((d: { quizzes: Quiz[] }) => setHistory(d.quizzes ?? []));
  }, []);

  async function generate(t?: string) {
    const tp = (t ?? topic).trim();
    if (!tp) {
      toast.error("Enter a topic first.");
      return;
    }
    setTopic(tp);
    setGenerating(true);
    setQuestions(null);
    setSubmitted(false);
    setAnswers([]);
    let sourceChosen: ModelSource = "cloud" as ModelSource;
    try {
      // Route hybrid: short topic strings can run on-device, the cloud generator
      // returns strict JSON. We keep on-device budget tight for quizzes.
      const result = await hybridGenerate({
        messages: [
          {
            role: "system",
            content:
              "You are a quiz generator. Produce exactly the requested number of multiple-choice questions. " +
              "Return STRICT JSON only: an array of objects {question, options[4], correctIndex (0-3), explanation}. " +
              "No markdown, no prose, no code fences.",
          },
          {
            role: "user",
            content: `Topic: ${tp}\nNumber of questions: ${count}\nDifficulty: ${difficulty}\nReturn JSON array now.`,
          },
        ],
        feature: "quiz",
        cloudEndpoint: "/api/ai/quiz",
        remoteConfig: {
          onDeviceEnabled: rc.onDeviceEnabled,
          charBudget: rc.onDeviceCharBudget,
        },
        temperature: 0.6,
        topic: tp,
        onSource: (src) => {
          sourceChosen = src;
        },
      });

      // The on-device model may not always return clean JSON; parse defensively.
      let rawQuestions: unknown = [];
      try {
        rawQuestions = JSON.parse(result.text);
      } catch {
        // try to extract array
        const s = result.text;
        const start = s.indexOf("[");
        const end = s.lastIndexOf("]");
        if (start >= 0 && end > start) rawQuestions = JSON.parse(s.slice(start, end + 1));
      }
      const parsed: QuizQuestion[] = [];
      if (Array.isArray(rawQuestions)) {
        for (const q of rawQuestions) {
          const correctIndex = q?.correctIndex ?? q?.answerIndex;
          if (typeof q?.question !== "string" ||
            !Array.isArray(q.options) || q.options.length < 2 ||
            !q.options.every((option: unknown) => typeof option === "string") ||
            !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= q.options.length) {
            continue;
          }
          parsed.push({
            question: q.question,
            options: q.options,
            correctIndex,
            explanation: typeof q.explanation === "string" ? q.explanation : undefined,
          });
        }
      }

      if (!parsed.length) {
        throw new Error("Model returned no usable questions.");
      }

      recordRun({ source: result.source, latencyMs: result.latencyMs });
      if (result.source === "on-device") {
        logUsage({
          source: result.source,
          modelName: result.modelName,
          feature: "quiz",
          inputChars: result.inputChars,
          outputChars: result.outputChars,
          latencyMs: result.latencyMs,
          success: true,
        });
      }

      setQuestions(parsed);
      setMeta({ source: result.source, latency: result.latencyMs });
      setAnswers(new Array(parsed.length).fill(-1));
      setStartedAt(Date.now());

      // persist quiz
      await fetch("/api/aiquiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${tp} · ${difficulty}`,
          topic: tp,
          source: "topic",
          sourceId: null,
          questionsJson: JSON.stringify(parsed),
          modelSource: result.source,
          difficulty,
        }),
      });
      fetch("/api/aiquiz")
        .then((r) => r.json())
        .then((d: { quizzes: Quiz[] }) => setHistory(d.quizzes ?? []));

      toast.success(
        result.source === "on-device" ? "Quiz generated on-device" : "Quiz generated via cloud",
        { description: `${parsed.length} questions · ${result.latencyMs}ms` }
      );
    } catch (err) {
      toast.error("Quiz generation failed", { description: (err as Error).message });
      logUsage({
        source: sourceChosen,
        modelName: sourceChosen === "on-device" ? "gemini-nano-4" : "gemini-cloud",
        feature: "quiz",
        inputChars: topic.length,
        outputChars: 0,
        latencyMs: 0,
        success: false,
      });
    } finally {
      setGenerating(false);
    }
  }

  async function submitQuiz() {
    if (!questions) return;
    const score = questions.reduce(
      (s, q, i) => s + (answers[i] === q.correctIndex ? 1 : 0),
      0
    );
    setSubmitted(true);
    const durationSec = Math.round((Date.now() - startedAt) / 1000);

    // persist attempt
    try {
      const r = await fetch("/api/aiquiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${topic} · ${difficulty}`,
          topic,
          source: "topic",
          sourceId: null,
          questionsJson: JSON.stringify(questions),
          modelSource: meta?.source ?? "cloud",
          difficulty,
        }),
      });
      const d = (await r.json()) as { quiz: Quiz };
      await fetch(`/api/aiquiz/${d.quiz.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score,
          total: questions.length,
          answersJson: JSON.stringify(answers),
          durationSec,
        }),
      });

      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "quiz",
          title: `${topic} (${difficulty})`,
          detail: `${score}/${questions.length} in ${durationSec}s`,
          xpEarned: score * 10,
          modelSource: meta?.source ?? "cloud",
        }),
      });

      toast.success(`You scored ${score}/${questions.length}!`, {
        description: `+${score * 10} XP`,
      });
    } catch {
      toast.error("Could not save your attempt.");
    }
  }

  function reset() {
    setQuestions(null);
    setAnswers([]);
    setSubmitted(false);
    setMeta(null);
  }

  const score = questions
    ? questions.reduce((s, q, i) => s + (answers[i] === q.correctIndex ? 1 : 0), 0)
    : 0;

  return (
    <AccountGate title="Quiz Arena needs an account">
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="h-4.5 w-4.5 text-primary" /> Generate a quiz
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Topic</Label>
                <Input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. The water cycle, Python loops, French verbs…"
                  onKeyDown={(e) => e.key === "Enter" && generate()}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TOPIC_IDEAS.map((t) => (
                    <button
                      key={t}
                      onClick={() => generate(t)}
                      className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Difficulty</Label>
                  <div className="flex gap-1.5">
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d}
                        onClick={() => setDifficulty(d)}
                        className={cn(
                          "flex-1 rounded-md border px-2 py-1.5 text-xs font-medium capitalize transition-colors",
                          difficulty === d
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:bg-muted/60"
                        )}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Questions: {count}</Label>
                  <input
                    type="range"
                    min={3}
                    max={10}
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </div>
              </div>

              <Button
                onClick={() => generate()}
                disabled={generating}
                className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 text-white"
              >
                {generating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                {generating ? "Generating…" : "Generate quiz"}
              </Button>
              <p className="text-[11px] text-muted-foreground">
                Quiz count default comes from Remote Config (currently{" "}
                {rc.quizQuestionsPerQuiz}). On-device budget: {rc.onDeviceCharBudget} chars.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent quizzes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.length === 0 && (
                <p className="text-xs text-muted-foreground">No quizzes yet.</p>
              )}
              <div className="max-h-72 space-y-2 overflow-y-auto agni-scroll">
                {history.slice(0, 12).map((q) => (
                  <div
                    key={q.id}
                    className="rounded-lg border border-border/60 bg-card/40 p-2.5"
                  >
                    <div className="truncate text-sm font-medium">{q.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px] capitalize">
                        {q.difficulty}
                      </Badge>
                      <ModelBadge source={(q.modelSource as ModelSource) ?? "cloud"} />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quiz player */}
        {questions && meta && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">{topic}</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {questions.length} questions · {difficulty}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ModelBadge source={meta.source} />
                {submitted && (
                  <Badge className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                    <Trophy className="mr-1 h-3 w-3" /> {score}/{questions.length}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {questions.map((q, qi) => {
                const correct = answers[qi] === q.correctIndex;
                return (
                  <div key={qi} className="rounded-lg border border-border/60 p-4">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">
                        {qi + 1}. {q.question}
                      </p>
                      {submitted &&
                        (correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-destructive" />
                        ))}
                    </div>
                    <div className="grid gap-2">
                      {q.options.map((opt, oi) => {
                        const selected = answers[qi] === oi;
                        const isAnswer = oi === q.correctIndex;
                        return (
                          <button
                            key={oi}
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))
                            }
                            className={cn(
                              "flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors",
                              !submitted && selected
                                ? "border-primary bg-primary/10"
                                : "border-border hover:bg-muted/60",
                              submitted && isAnswer && "border-emerald-500/50 bg-emerald-500/10",
                              submitted && selected && !isAnswer && "border-destructive/50 bg-destructive/10"
                            )}
                          >
                            <span
                              className={cn(
                                "grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                                selected ? "border-primary bg-primary text-primary-foreground" : "border-border"
                              )}
                            >
                              {String.fromCharCode(65 + oi)}
                            </span>
                            <span className="flex-1">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {submitted && q.explanation && (
                      <div className="mt-3 rounded-md bg-muted/40 p-2.5 text-xs">
                        <span className="font-medium text-primary">Explanation: </span>
                        <Markdown content={q.explanation} />
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {Math.round((Date.now() - startedAt) / 1000)}s elapsed
                </div>
                <div className="flex gap-2">
                  {submitted ? (
                    <Button onClick={reset} variant="outline">
                      <RotateCcw className="mr-2 h-4 w-4" /> New quiz
                    </Button>
                  ) : (
                    <Button
                      onClick={submitQuiz}
                      disabled={answers.includes(-1)}
                      className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                    >
                      Submit answers
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AccountGate>
  );
}
