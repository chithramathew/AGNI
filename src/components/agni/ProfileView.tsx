"use client";

import * as React from "react";
import {
  Flame,
  Zap,
  Trophy,
  Lock,
  Award,
  Target,
  Brain,
  PencilLine,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface Session {
  type: string;
  title: string;
}
interface ProgressData {
  sessions: Session[];
  user: { streak: number; xp: number; name: string } | null;
}

const BADGES: Array<{
  id: string;
  name: string;
  desc: string;
  icon: React.ReactNode;
  check: (d: { sessions: Session[]; streak: number }) => boolean;
}> = [
  {
    id: "first",
    name: "First Steps",
    desc: "Complete your first learning action",
    icon: <Sparkles className="h-5 w-5" />,
    check: (d) => d.sessions.length >= 1,
  },
  {
    id: "quiz-ace",
    name: "Quiz Ace",
    desc: "Take a quiz",
    icon: <Target className="h-5 w-5" />,
    check: (d) => d.sessions.some((s) => s.type === "quiz"),
  },
  {
    id: "on-fire",
    name: "On Fire",
    desc: "Reach a 3-day streak",
    icon: <Flame className="h-5 w-5" />,
    check: (d) => d.streak >= 3,
  },
  {
    id: "explorer",
    name: "Explorer",
    desc: "Use 3 different AGNI features",
    icon: <Brain className="h-5 w-5" />,
    check: (d) => new Set(d.sessions.map((s) => s.type)).size >= 3,
  },
  {
    id: "whiteboard",
    name: "Whiteboard Wiz",
    desc: "Save a whiteboard",
    icon: <PencilLine className="h-5 w-5" />,
    check: (d) => d.sessions.some((s) => s.title?.toLowerCase().includes("whiteboard")),
  },
  {
    id: "note-taker",
    name: "Note-taker",
    desc: "Summarize a note or document",
    icon: <Award className="h-5 w-5" />,
    check: (d) => d.sessions.some((s) => s.type === "summarize"),
  },
  {
    id: "course-done",
    name: "Course-done",
    desc: "Complete a course lesson",
    icon: <GraduationCap className="h-5 w-5" />,
    check: (d) => d.sessions.some((s) => s.type === "lesson"),
  },
];

export function ProfileView() {
  const user = useAgniStore((s) => s.user);
  const [data, setData] = React.useState<ProgressData | null>(null);

  React.useEffect(() => {
    fetch("/api/progress")
      .then((r) => r.json())
      .then((d) => setData(d as ProgressData));
  }, []);

  const xp = data?.user?.xp ?? user?.xp ?? 0;
  const streak = data?.user?.streak ?? user?.streak ?? 0;
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;
  const sessions = data?.sessions ?? [];
  const unlockedCount = BADGES.filter((b) =>
    b.check({ sessions, streak })
  ).length;

  return (
    <AccountGate title="Your profile needs an account">
      <div className="space-y-6">
        {/* header */}
        <Card className="overflow-hidden border-border/60">
          <div className="agni-glow relative">
            <CardContent className="relative p-6">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar className="h-16 w-16 border-2 border-primary/30">
                  <AvatarFallback className="bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-lg font-bold text-white">
                    {user?.name?.slice(0, 2).toUpperCase() ?? "AG"}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h2 className="text-xl font-bold">{user?.name}</h2>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="h-4 w-4 text-amber-500" />
                      <strong>{xp}</strong> XP
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 text-primary" />
                      Level <strong>{level}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Flame className="h-4 w-4 text-orange-500" />
                      <strong>{streak}</strong> day streak
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-emerald-500" />
                      <strong>{unlockedCount}</strong>/{BADGES.length} badges
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Level {level}</span>
                  <span>{xpInLevel}/100 to Level {level + 1}</span>
                </div>
                <Progress value={xpInLevel} className="h-2" />
              </div>
            </CardContent>
          </div>
        </Card>

        {/* badges */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4.5 w-4.5 text-primary" /> Badges
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {BADGES.map((b) => {
                const unlocked = b.check({ sessions, streak });
                return (
                  <div
                    key={b.id}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-3 transition-all",
                      unlocked
                        ? "border-primary/40 bg-primary/5"
                        : "border-border/60 bg-muted/20 opacity-70"
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-lg",
                        unlocked
                          ? "bg-gradient-to-br from-amber-500/20 to-orange-600/20 text-primary"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {unlocked ? b.icon : <Lock className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold">{b.name}</span>
                        {unlocked && (
                          <Badge className="bg-emerald-500/15 px-1.5 py-0 text-[9px] text-emerald-600 dark:text-emerald-400">
                            unlocked
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{b.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* recent activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-60 space-y-1.5 overflow-y-auto agni-scroll">
              {sessions.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No activity yet. Start learning to earn XP and badges!
                </p>
              )}
              {sessions.slice(0, 15).map((s, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-md border border-border/40 bg-card/40 p-2 text-xs"
                >
                  <Badge variant="secondary" className="capitalize">{s.type}</Badge>
                  <span className="truncate">{s.title}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AccountGate>
  );
}
