// AGNI — Leaderboard: every learner ranked by XP with level, streak and
// community activity. Migrated from the AGNI EDU build ("School leaderboard").

"use client";

import * as React from "react";
import { Flame, Loader2, Medal, MessageCircle, Trophy, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAgniStore } from "@/lib/store";

interface Leader {
  rank: number;
  id: string;
  name: string;
  role: string;
  xp: number;
  streak: number;
  level: number;
  actions: number;
  doubtsAsked: number;
  answersGiven: number;
  memberSince: string;
}

export function LeaderboardView() {
  const me = useAgniStore((s) => s.user);
  const [leaders, setLeaders] = React.useState<Leader[] | null>(null);

  React.useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d) => setLeaders((d.leaders ?? []) as Leader[]))
      .catch(() => setLeaders([]));
  }, []);

  const myRank = leaders?.find((l) => l.id === me?.id)?.rank;

  return (
    <div className="max-w-3xl space-y-4">
      {/* hero */}
      <Card className="py-0 bg-gradient-to-br from-amber-500/10 via-transparent to-primary/5 border-amber-500/20">
        <CardContent className="p-6 text-center">
          <div className="text-4xl">🏅</div>
          <h2 className="mt-2 text-lg font-extrabold">AGNI leaderboard</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {me
              ? myRank
                ? <>You are ranked <strong className="text-foreground">#{myRank}</strong> of {leaders?.length ?? "—"} learners</>
                : "Start learning to enter the ranking"
              : "Sign in to compete — XP is earned across every AGNI feature"}
          </p>
        </CardContent>
      </Card>

      {leaders === null ? (
        <div className="py-16 grid place-items-center text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : leaders.length === 0 ? (
        <Card className="py-0">
          <CardContent className="p-12 text-center">
            <Trophy className="size-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-semibold">No learners yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              The board fills up as learners sign in and earn XP.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-secondary/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5 font-bold">#</th>
                  <th className="px-2 py-2.5 font-bold">Learner</th>
                  <th className="px-2 py-2.5 font-bold">Role</th>
                  <th className="px-2 py-2.5 font-bold text-right">XP</th>
                  <th className="px-2 py-2.5 font-bold text-right">Level</th>
                  <th className="px-2 py-2.5 font-bold text-right">Streak</th>
                  <th className="px-4 py-2.5 font-bold text-right hidden sm:table-cell">Community</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((l) => {
                  const isMe = l.id === me?.id;
                  return (
                    <tr
                      key={l.id}
                      className={cn(
                        "border-b last:border-0 transition-colors",
                        isMe ? "bg-primary/5" : "hover:bg-secondary/40",
                      )}
                    >
                      <td className="px-4 py-2.5 font-extrabold">
                        {l.rank === 1 ? "🥇" : l.rank === 2 ? "🥈" : l.rank === 3 ? "🥉" : l.rank}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar className="size-7 border shrink-0">
                            <AvatarFallback
                              className={cn(
                                "text-[10px] font-bold",
                                isMe
                                  ? "bg-gradient-to-br from-amber-500 to-red-600 text-white"
                                  : "bg-secondary",
                              )}
                            >
                              {l.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-semibold truncate max-w-32">{l.name}</span>
                          {isMe && (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[9px]">
                              you
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-xs capitalize text-muted-foreground">
                        {l.role === "educator" ? "educator" : l.role}
                      </td>
                      <td className="px-2 py-2.5 text-right font-extrabold tabular-nums">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Zap className="size-3 text-amber-500" /> {l.xp}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted-foreground">
                        L{l.level}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="size-3 text-orange-500" /> {l.streak}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-[11px] text-muted-foreground hidden sm:table-cell">
                        <span className="inline-flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1" title="doubts asked">
                            <MessageCircle className="size-3" /> {l.doubtsAsked}
                          </span>
                          <span className="inline-flex items-center gap-1" title="answers given">
                            <Medal className="size-3" /> {l.answersGiven}
                          </span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <p className="text-[11px] text-muted-foreground text-center">
        XP is computed server-side for every learning action — lessons, quizzes, flashcards,
        doubts and answers all feed the same score.
      </p>
    </div>
  );
}
