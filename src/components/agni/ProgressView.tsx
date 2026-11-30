"use client";

import * as React from "react";
import {
  Flame,
  Zap,
  Cpu,
  Cloud,
  TrendingUp,
  Trophy,
  Clock,
  Activity,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ModelBadge } from "./ModelBadge";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import type { ModelSource } from "@/lib/hybrid-ai";
import { cn } from "@/lib/utils";

interface ProgressData {
  sessions: Array<{
    id: string;
    type: string;
    title: string;
    detail: string;
    xpEarned: number;
    modelSource: string;
    createdAt: string;
  }>;
  usage: {
    total: number;
    onDevice: number;
    cloud: number;
    onDeviceAvgLatency: number;
    cloudAvgLatency: number;
    onDeviceChars: number;
    cloudChars: number;
    byFeature: Record<string, { onDevice: number; cloud: number }>;
  } | null;
  days: Array<{ date: string; count: number }>;
  user: { streak: number; xp: number; name: string; lastActive: string | null } | null;
}

export function ProgressView() {
  const user = useAgniStore((s) => s.user);
  const [data, setData] = React.useState<ProgressData | null>(null);

  React.useEffect(() => {
    fetch("/api/progress")
      .then((r) => r.json())
      .then((d) => setData(d as ProgressData));
  }, []);

  const usage = data?.usage;
  const onDevicePct =
    usage && usage.total > 0 ? Math.round((usage.onDevice / usage.total) * 100) : 0;

  const maxDay = Math.max(1, ...(data?.days ?? []).map((d) => d.count));

  return (
    <AccountGate title="Progress tracking needs an account">
      <div className="space-y-6">
        {/* Top stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Flame className="h-5 w-5 text-orange-500" />}
            label="Day streak"
            value={`${data?.user?.streak ?? user?.streak ?? 0}`}
            hint="Keep learning daily"
          />
          <StatCard
            icon={<Zap className="h-5 w-5 text-amber-500" />}
            label="Total XP"
            value={`${data?.user?.xp ?? user?.xp ?? 0}`}
            hint="Earned from learning"
          />
          <StatCard
            icon={<Activity className="h-5 w-5 text-emerald-500" />}
            label="AI runs"
            value={`${usage?.total ?? 0}`}
            hint="Across all features"
          />
          <StatCard
            icon={<Cpu className="h-5 w-5 text-primary" />}
            label="On-device %"
            value={`${onDevicePct}%`}
            hint={`${usage?.onDevice ?? 0} of ${usage?.total ?? 0}`}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Activity heatmap */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4.5 w-4.5 text-primary" /> 21-day activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {data?.days.map((d) => {
                  const intensity = d.count / maxDay;
                  return (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.count} sessions`}
                      className={cn(
                        "h-9 w-9 rounded-md border border-border/40",
                        d.count === 0
                          ? "bg-muted/40"
                          : intensity > 0.66
                          ? "bg-gradient-to-br from-orange-500 to-red-600"
                          : intensity > 0.33
                          ? "bg-gradient-to-br from-amber-500 to-orange-500"
                          : "bg-amber-500/40"
                      )}
                    />
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>3 weeks ago</span>
                <div className="flex items-center gap-1.5">
                  <span>Less</span>
                  <div className="h-3 w-3 rounded bg-muted/40" />
                  <div className="h-3 w-3 rounded bg-amber-500/40" />
                  <div className="h-3 w-3 rounded bg-gradient-to-br from-amber-500 to-orange-500" />
                  <div className="h-3 w-3 rounded bg-gradient-to-br from-orange-500 to-red-600" />
                  <span>More</span>
                </div>
                <span>Today</span>
              </div>
            </CardContent>
          </Card>

          {/* Hybrid usage donut-ish */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Hybrid split</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {usage && usage.total > 0 ? (
                <>
                  <div className="flex items-center justify-center">
                    <Donut onDevicePct={onDevicePct} />
                  </div>
                  <div className="space-y-2">
                    <Row
                      icon={<Cpu className="h-4 w-4 text-emerald-500" />}
                      label="On-device"
                      value={usage.onDevice}
                      pct={onDevicePct}
                    />
                    <Row
                      icon={<Cloud className="h-4 w-4 text-amber-500" />}
                      label="Cloud"
                      value={usage.cloud}
                      pct={100 - onDevicePct}
                    />
                  </div>
                </>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No AI runs yet. Use the tutor, notes, or summarizer to populate this.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Feature breakdown */}
        {usage && usage.total > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Usage by feature</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                {Object.entries(usage.byFeature).map(([feat, counts]) => {
                  const total = counts.onDevice + counts.cloud;
                  const pct = total ? Math.round((counts.onDevice / total) * 100) : 0;
                  return (
                    <div
                      key={feat}
                      className="rounded-lg border border-border/60 bg-card/40 p-4"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-medium capitalize">{feat}</span>
                        <Badge variant="secondary">{total} runs</Badge>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <Cpu className="h-3 w-3" /> {counts.onDevice}
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <Cloud className="h-3 w-3" /> {counts.cloud}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent sessions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent learning sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-80 space-y-2 overflow-y-auto agni-scroll">
              {data?.sessions.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No sessions yet. Start learning!
                </p>
              )}
              {data?.sessions.slice(0, 25).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3"
                >
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{s.detail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">
                      {s.type}
                    </Badge>
                    <ModelBadge source={(s.modelSource as ModelSource) ?? "cloud"} />
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Zap className="h-3 w-3 text-amber-500" />
                      {s.xpEarned}
                    </span>
                    <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:inline-flex">
                      <Clock className="h-3 w-3" />
                      {new Date(s.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AccountGate>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          {icon}
        </div>
        <div className="mt-2 text-2xl font-bold">{value}</div>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Donut({ onDevicePct }: { onDevicePct: number }) {
  const cloud = 100 - onDevicePct;
  const circ = 2 * Math.PI * 42;
  const onDevArc = (onDevicePct / 100) * circ;
  return (
    <div className="relative h-32 w-32">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="12" className="text-amber-500/30" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          className="text-emerald-500"
          strokeDasharray={`${onDevArc} ${circ}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold">{onDevicePct}%</span>
        <span className="text-[10px] text-muted-foreground">on-device</span>
      </div>
      <span className="sr-only">On-device {onDevicePct} percent, cloud {cloud} percent</span>
    </div>
  );
}

function Row({
  icon,
  label,
  value,
  pct,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  pct: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          {icon} {label}
        </span>
        <span className="font-semibold">
          {value} · {pct}%
        </span>
      </div>
      <Progress value={pct} className="mt-1 h-1.5" />
    </div>
  );
}
