// AGNI — Home dashboard: greeting hero, streak stats, continue-learning and
// the gradient subject grid, plus recent test results.

"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Cpu,
  Flame,
  FolderKanban,
  GraduationCap,
  Layers,
  ListChecks,
  MessageCircle,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useEffect, useState } from "react";
import { ContentBundle, ProgressDoc, AttemptDoc, CardDoc, UsageSummary } from "@/lib/types";
import { useAgniStore } from "@/lib/store";
import { computeStreak, useCollection, useSyncStatus } from "@/lib/offline/hooks";
import { GradientCard, ScoreBadge, SectionTitle, StatChip, greeting, timeAgo } from "./shared";
import { ModelBadge } from "./ModelBadge";
import { View } from "./AgniApp";

export function HomeView({
  bundle,
  progress,
  attempts,
  navigate,
}: {
  bundle: ContentBundle;
  progress: ProgressDoc[];
  attempts: AttemptDoc[];
  navigate: (v: View) => void;
}) {
  const { name, streakDates, lastLessonId } = useAgniStore();
  const streak = computeStreak(streakDates);
  const cards = useCollection<CardDoc>("cards");
  const sync = useSyncStatus();
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  useEffect(() => {
    if (!sync.online) return;
    let alive = true;
    fetch("/api/ai/usage", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) setUsage(d as UsageSummary);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [sync.online]);

  const cardsDue = cards.filter((c) => c.dueAt <= Date.now()).length;

  const allLessons = bundle.courses.flatMap((c) => c.chapters.flatMap((ch) => ch.lessons));
  const completedIds = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const doneCount = allLessons.filter((l) => completedIds.has(l.id)).length;
  const recentAttempts = [...attempts].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  const avgPct =
    attempts.length > 0
      ? Math.round(
          (attempts.reduce((s, a) => s + (a.totalMarks ? a.score / a.totalMarks : 0), 0) / attempts.length) * 100,
        )
      : 0;

  // continue-learning target
  const lastLesson = lastLessonId ? allLessons.find((l) => l.id === lastLessonId) : null;
  const nextLesson =
    allLessons.find((l) => !completedIds.has(l.id)) ?? allLessons[0];

  const courseProgress = (courseId: string) => {
    const lessons = bundle.courses
      .find((c) => c.id === courseId)!
      .chapters.flatMap((ch) => ch.lessons);
    const done = lessons.filter((l) => completedIds.has(l.id)).length;
    return { done, total: lessons.length, pct: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
  };

  return (
    <div className="space-y-7">
      {/* ── Hero ── */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border bg-card"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-primary/90 via-orange-600/85 to-rose-700/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.25),transparent_50%)]" />
        {typeof window !== "undefined" && (
          <div className="absolute right-0 top-0 bottom-0 w-1/2 agni-hero-mask hidden sm:block">
            <Image
              src="/assets/agni-hero.png"
              alt=""
              fill
              className="object-cover object-right"
              sizes="(max-width: 1024px) 480px, 560px"
              priority
            />
          </div>
        )}
        <div className="relative p-6 sm:p-8 max-w-xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-bold text-white">
              <Flame className="size-3.5" /> {streak}-day streak
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-bold text-white">
              <ListChecks className="size-3.5" /> {doneCount}/{allLessons.length} lessons
            </span>
            {attempts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-bold text-white">
                <Target className="size-3.5" /> {avgPct}% avg
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {greeting()}, {name || "learner"}!
          </h1>
          <p className="mt-1.5 text-sm text-white/85">
            Everything on this page works offline. Your progress syncs to the cloud the moment
            you&apos;re back online.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              size="lg"
              variant="secondary"
              className="gap-2 font-bold"
              onClick={() =>
                (lastLesson ?? nextLesson) &&
                navigate({ t: "lesson", lessonId: (lastLesson ?? nextLesson).id })
              }
            >
              <PlayCircle className="size-5" />
              {lastLesson ? "Continue learning" : "Start first lesson"}
            </Button>
            <Button
              size="lg"
              onClick={() => navigate({ t: "tutor" })}
              className="gap-2 font-bold bg-white/15 hover:bg-white/25 border border-white/30 backdrop-blur-sm text-white"
            >
              <MessageCircle className="size-5" /> Ask AGNI
            </Button>
            {cardsDue > 0 && (
              <Button
                size="lg"
                onClick={() => navigate({ t: "cards" })}
                className="gap-2 font-bold bg-white/15 hover:bg-white/25 border border-white/30 backdrop-blur-sm text-white"
              >
                <Sparkles className="size-5" /> {cardsDue} cards due
              </Button>
            )}
          </div>
        </div>
      </motion.section>

      {/* ── Stats ── */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatChip label="day streak" value={streak} icon={Flame} tone="fire" />
        <StatChip label="lessons done" value={doneCount} icon={ListChecks} tone="success" />
        <StatChip label="tests taken" value={attempts.length} icon={GraduationCap} />
        <StatChip label="avg score" value={`${avgPct}%`} icon={TrendingUp} tone={attempts.length ? "warn" : "default"} />
        <button
          className="text-left focus-visible:outline-2 focus-visible:outline-ring rounded-xl"
          onClick={() => navigate({ t: "cards" })}
          aria-label="Review flashcards"
        >
          <StatChip
            label="cards due"
            value={cardsDue}
            icon={RotateCcw}
            tone={cardsDue > 0 ? "fire" : "default"}
          />
        </button>
      </section>

      {/* ── Hybrid AI engine split (Firebase AI Logic telemetry) ── */}
      <section>
        <SectionTitle
          action={
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <ModelBadge source="on-device" /> + <ModelBadge source="cloud" />
            </span>
          }
        >
          Hybrid AI engine
        </SectionTitle>
        <Card className="mt-3">
          <CardContent className="p-4 space-y-3">
            {usage && usage.total > 0 ? (
              <>
                <div className="flex items-baseline justify-between">
                  <div className="text-2xl font-extrabold tabular-nums">
                    {usage.total > 0 ? Math.round((usage.onDevice / usage.total) * 100) : 0}%
                    <span className="text-sm font-semibold text-muted-foreground"> on-device</span>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {usage.onDevice} on-device · {usage.cloud} cloud
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-sky-500/20 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${usage.total ? (usage.onDevice / usage.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-emerald-500/10 px-3 py-2">
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      {usage.onDeviceAvgLatency}ms avg
                    </div>
                    <div className="text-muted-foreground">on-device latency (private, free)</div>
                  </div>
                  <div className="rounded-lg bg-sky-500/10 px-3 py-2">
                    <div className="font-bold text-sky-700 dark:text-sky-300">
                      {usage.cloudAvgLatency}ms avg
                    </div>
                    <div className="text-muted-foreground">cloud latency (full power)</div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10">
                  <Cpu className="size-5 text-primary" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold">
                    {usage ? "No AI calls logged yet" : "Hybrid telemetry"}
                  </p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    Ask the tutor or generate flashcards — AGNI runs short prompts on-device
                    (Gemini Nano, private &amp; free) and falls back to the cloud for long ones,
                    then shows you the split here.
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ── Continue learning ── */}
      {(lastLesson ?? nextLesson) && (
        <section>
          <SectionTitle>Pick up where you left off</SectionTitle>
          <Card className="mt-3 hover:border-primary/40 transition-colors">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="hidden sm:grid size-14 place-items-center rounded-2xl bg-primary/10">
                <Layers className="size-7 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide text-primary">
                  {lastLesson ? "Continue" : "Up next"}
                </div>
                <div className="font-bold truncate">{(lastLesson ?? nextLesson).title}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {(lastLesson ?? nextLesson).summary}
                </div>
              </div>
              <Button className="shrink-0 gap-1.5" onClick={() => navigate({ t: "lesson", lessonId: (lastLesson ?? nextLesson).id })}>
                Resume <ArrowRight className="size-4" />
              </Button>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ── Subject grid ── */}
      <section>
        <SectionTitle
          action={
            <span className="text-xs text-muted-foreground">
              {bundle.courses.length} courses · cached offline
            </span>
          }
        >
          Explore subjects
        </SectionTitle>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bundle.courses.map((course, i) => {
            const p = courseProgress(course.id);
            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <GradientCard
                  gradient={course.gradient}
                  icon={course.icon}
                  onClick={() => navigate({ t: "course", courseId: course.id })}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {course.track} · {course.gradeRange}
                  </div>
                  <div className="mt-1 text-lg font-extrabold leading-snug">{course.title}</div>
                  <div className="mt-1 text-xs text-white/80 line-clamp-2">{course.description}</div>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-semibold text-white/90 mb-1">
                      <span>
                        {course.chapters.length} chapters · {p.total} lessons
                      </span>
                      <span className="tabular-nums">{p.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
                      <div className="h-full rounded-full bg-white transition-all" style={{ width: `${p.pct}%` }} />
                    </div>
                  </div>
                </GradientCard>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ── Community Studio shortcut ── */}
      <section>
        <SectionTitle
          action={
            <span className="text-xs text-muted-foreground">private · offline · receipts</span>
          }
        >
          Community Studio
        </SectionTitle>
        <Card className="mt-3 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="hidden sm:grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-md shadow-orange-900/20">
              <FolderKanban className="size-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-primary">
                New · offline-capable
              </div>
              <div className="font-bold">Draft sensitive community plans</div>
              <div className="text-xs text-muted-foreground">
                On-device first, redacted cloud AI second, route receipts on every answer — plus
                opt-in grounded funding research.
              </div>
            </div>
            <Button className="shrink-0 gap-1.5" onClick={() => navigate({ t: "studio" })}>
              Open Studio <ArrowRight className="size-4" />
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* ── Recent tests ── */}
      {recentAttempts.length > 0 && (
        <section>
          <SectionTitle>Recent test results</SectionTitle>
          <div className="mt-3 space-y-2">
            {recentAttempts.map((a) => (
              <Card key={a.id} className="py-0">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10">
                    <Target className="size-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{a.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {timeAgo(a.createdAt)} · {a.correctCount} correct · {a.wrongCount} wrong ·{" "}
                      {a.skippedCount} skipped
                      {a.syncedAt ? "" : " · ⌁ queued"}
                    </div>
                  </div>
                  <ScoreBadge score={a.score} total={a.totalMarks} />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
