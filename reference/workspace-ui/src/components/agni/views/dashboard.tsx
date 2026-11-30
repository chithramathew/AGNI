"use client";

import * as React from "react";
import {
  Flame,
  Cpu,
  Cloud,
  Sparkles,
  MessagesSquare,
  NotebookPen,
  ListChecks,
  FileText,
  GraduationCap,
  ArrowRight,
  Zap,
  ShieldCheck,
  Gauge,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAgniStore, type Section } from "@/lib/store";
import { AgniLogo, ModelBadge } from "../model-badge";
import { toast } from "sonner";

interface UsageSummary {
  total: number;
  onDevice: number;
  cloud: number;
  onDeviceAvgLatency: number;
  cloudAvgLatency: number;
  onDeviceChars: number;
  cloudChars: number;
  byFeature: Record<string, { onDevice: number; cloud: number }>;
}

export function DashboardView() {
  const user = useAgniStore((s) => s.user);
  const caps = useAgniStore((s) => s.onDeviceCaps);
  const rc = useAgniStore((s) => s.remoteConfig);
  const setSection = useAgniStore((s) => s.setSection);
  const [usage, setUsage] = React.useState<UsageSummary | null>(null);
  const [sessionsToday, setSessionsToday] = React.useState(0);

  React.useEffect(() => {
    (async () => {
      try {
        const [u, p] = await Promise.all([
          fetch("/api/ai/usage").then((r) => r.json()),
          fetch("/api/progress").then((r) => r.json()),
        ]);
        setUsage(u as UsageSummary);
        const today = new Date().toISOString().slice(0, 10);
        const count = (p.sessions ?? []).filter(
          (s: { createdAt: string }) => s.createdAt?.slice(0, 10) === today
        ).length;
        setSessionsToday(count);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const onDevicePct =
    usage && usage.total > 0
      ? Math.round((usage.onDevice / usage.total) * 100)
      : 0;
  const goalPct = Math.min(
    100,
    Math.round((sessionsToday / Math.max(1, rc.dailyGoalSessions)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Card className="overflow-hidden border-border/60">
        <div className="agni-glow relative">
          <CardContent className="relative p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Firebase AI Logic · Hybrid Inference
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Welcome back, {user?.name?.split(" ")[0] ?? "learner"}.
                </h1>
                <p className="max-w-xl text-sm text-muted-foreground">
                  AGNI runs your prompts on-device with Gemini Nano when it can, and falls
                  back to the cloud when it must. Everything you do here is private, fast,
                  and free.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => setSection("tutor")}
                    className="bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 text-white hover:opacity-90"
                  >
                    <MessagesSquare className="mr-2 h-4 w-4" /> Ask AGNI
                  </Button>
                  <Button variant="outline" onClick={() => setSection("notes")}>
                    <NotebookPen className="mr-2 h-4 w-4" /> New note
                  </Button>
                </div>
              </div>
              <AgniLogo className="hidden text-3xl lg:block" />
            </div>
          </CardContent>
        </div>
      </Card>

      {/* Stat row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Flame className="h-5 w-5 text-orange-500" />}
          label="Day streak"
          value={`${user?.streak ?? 0}`}
          hint="Keep it burning"
        />
        <StatCard
          icon={<Zap className="h-5 w-5 text-amber-500" />}
          label="Total XP"
          value={`${user?.xp ?? 0}`}
          hint="Earn more by learning"
        />
        <StatCard
          icon={<Gauge className="h-5 w-5 text-emerald-500" />}
          label="Daily goal"
          value={`${sessionsToday}/${rc.dailyGoalSessions}`}
          hint="sessions today"
          progress={goalPct}
        />
        <StatCard
          icon={<Cpu className="h-5 w-5 text-primary" />}
          label="On-device model"
          value={caps.available ? "Ready" : "Cloud only"}
          hint={
            caps.available
              ? "Gemini Nano on this device"
              : "Nano not installed — prompts go to cloud"
          }
        />
      </div>

      {/* Hybrid breakdown + quick actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Hybrid inference breakdown</CardTitle>
            {usage && usage.total > 0 && (
              <ModelBadge source={onDevicePct >= 50 ? "on-device" : "cloud"} />
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {usage && usage.total > 0 ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Cpu className="h-4 w-4 text-emerald-500" /> On-device
                    </span>
                    <span className="font-semibold">
                      {usage.onDevice} runs · {onDevicePct}%
                    </span>
                  </div>
                  <Progress value={onDevicePct} className="h-2" />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Cloud className="h-4 w-4 text-amber-500" /> Cloud fallback
                    </span>
                    <span className="font-semibold">
                      {usage.cloud} runs · {100 - onDevicePct}%
                    </span>
                  </div>
                  <Progress value={100 - onDevicePct} className="h-2" />
                </div>
                <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                  <MiniStat
                    label="Avg latency"
                    value={`${usage.onDeviceAvgLatency || 0}ms`}
                    sub="on-device"
                    tone="emerald"
                  />
                  <MiniStat
                    label="Avg latency"
                    value={`${usage.cloudAvgLatency || 0}ms`}
                    sub="cloud"
                    tone="amber"
                  />
                  <MiniStat
                    label="Total runs"
                    value={`${usage.total}`}
                    sub="all features"
                    tone="neutral"
                  />
                </div>
                <FeatureUsageGrid byFeature={usage.byFeature} />
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-muted">
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No AI runs yet. Start a chat or summarize a document to see your hybrid
                  inference split here.
                </p>
                <Button
                  size="sm"
                  onClick={() => setSection("tutor")}
                  className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                >
                  Try the AI Tutor <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <QuickAction
              icon={<MessagesSquare className="h-4 w-4" />}
              label="Ask the AI tutor"
              desc="Conversational learning"
              onClick={() => setSection("tutor")}
            />
            <QuickAction
              icon={<NotebookPen className="h-4 w-4" />}
              label="Summarize a note"
              desc="On-device or cloud"
              onClick={() => setSection("notes")}
            />
            <QuickAction
              icon={<ListChecks className="h-4 w-4" />}
              label="Generate a quiz"
              desc="From any topic"
              onClick={() => setSection("quiz")}
            />
            <QuickAction
              icon={<FileText className="h-4 w-4" />}
              label="Summarize a document"
              desc="Long docs → cloud"
              onClick={() => setSection("documents")}
            />
            <QuickAction
              icon={<GraduationCap className="h-4 w-4" />}
              label="Open Classroom"
              desc="Courses, lessons, XP"
              onClick={() => setSection("classroom")}
            />
          </CardContent>
        </Card>
      </div>

      {/* How hybrid works */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">How AGNI&apos;s hybrid AI works</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <Step
              n={1}
              icon={<ShieldCheck className="h-5 w-5" />}
              title="App Check"
              body="Every AI request is guarded by Firebase App Check. A debug token is accepted for this submission."
            />
            <Step
              n={2}
              icon={<Cpu className="h-5 w-5" />}
              title="On-device first"
              body="AGNI probes Chrome's built-in Gemini Nano. Short prompts run locally — private, fast, offline-capable."
            />
            <Step
              n={3}
              icon={<Cloud className="h-5 w-5" />}
              title="Cloud fallback"
              body="When Nano is missing or the prompt is too large, AGNI transparently falls back to the cloud model."
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  progress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  progress?: number;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          {icon}
        </div>
        <div className="mt-2 text-2xl font-bold">{value}</div>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        {progress !== undefined && (
          <Progress value={progress} className="mt-2 h-1.5" />
        )}
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "emerald" | "amber" | "neutral";
}) {
  const tones = {
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    neutral: "text-foreground",
  };
  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className={`text-sm font-bold ${tones[tone]}`}>{value}</div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function FeatureUsageGrid({
  byFeature,
}: {
  byFeature: Record<string, { onDevice: number; cloud: number }>;
}) {
  const rows = Object.entries(byFeature);
  if (!rows.length) return null;
  return (
    <div className="grid grid-cols-3 gap-2 pt-2">
      {rows.map(([feat, counts]) => (
        <div
          key={feat}
          className="rounded-lg border border-border/60 bg-card/60 p-2.5 text-center"
        >
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
            {feat}
          </div>
          <div className="mt-1 flex items-center justify-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Cpu className="h-3 w-3" />
              {counts.onDevice}
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Cloud className="h-3 w-3" />
              {counts.cloud}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function QuickAction({
  icon,
  label,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
    >
      <span className="grid h-9 w-9 place-items-center rounded-md bg-muted text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

function Step({
  n,
  icon,
  title,
  body,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="relative rounded-lg border border-border/60 bg-card/40 p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
          {n}
        </span>
        <span className="text-primary">{icon}</span>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

// re-export type to satisfy the imported identifier usage
export type { Section };
