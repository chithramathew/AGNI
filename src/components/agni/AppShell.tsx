// AGNI — application shell: header (logo, model status, AI mode, sync badge,
// theme), grouped desktop side rail + mobile bottom nav with More sheet,
// user/guest chip, sticky footer.

"use client";

import { useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  BookOpen,
  CloudOff,
  Cloud,
  Database,
  Flame,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Library,
  ListChecks,
  Loader2,
  LogIn,
  LogOut,
  Medal,
  Moon,
  NotebookPen,
  PencilLine,
  RefreshCw,
  Search,
  Settings,
  Sun,
  TrendingUp,
  Users,
  WifiOff,
  Award,
  FileText,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useSyncStatus } from "@/lib/offline/hooks";
import { useAgniStore } from "@/lib/store";
import { timeAgo } from "./shared";
import { ModeChip, ModeSwitchPanel } from "./studio/ModeSwitch";
import { ModelStatusPill } from "./ModelBadge";
import { PwaInstall } from "./PwaInstall";
import { View } from "./AgniApp";

type NavItem = { key: View["t"]; label: string; icon: typeof BookOpen };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Learn",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { key: "tutor", label: "AI Tutor", icon: Flame },
      { key: "notes", label: "Notes", icon: NotebookPen },
      { key: "cards", label: "Cards", icon: Layers },
      { key: "quizarena", label: "Quiz Arena", icon: ListChecks },
      { key: "summarizer", label: "Summarizer", icon: FileText },
      { key: "doubts", label: "Doubts", icon: HelpCircle },
    ],
  },
  {
    title: "Teach",
    items: [
      { key: "classroom", label: "Classroom", icon: GraduationCap },
      { key: "classes", label: "Live Rooms", icon: Users },
      { key: "studio", label: "Studio", icon: FolderKanban },
      { key: "whiteboard", label: "Whiteboard", icon: PencilLine },
    ],
  },
  {
    title: "Discover",
    items: [
      { key: "search", label: "Search", icon: Search },
      { key: "library", label: "Library", icon: BookOpen },
      { key: "sources", label: "Sources", icon: Library },
    ],
  },
  {
    title: "You",
    items: [
      { key: "progress", label: "Progress", icon: TrendingUp },
      { key: "leaderboard", label: "Leaderboard", icon: Medal },
      { key: "profile", label: "Profile", icon: Award },
      { key: "sync", label: "Sync", icon: Database },
      { key: "settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const SUBTITLES: Partial<Record<View["t"], string>> = {
  dashboard: "Your hybrid AI learning overview",
  library: "The offline lesson catalog — courses, chapters & interactive explorations",
  tutor: "Chat with AGNI — on-device first, cloud when needed",
  notes: "Capture and summarize study notes",
  cards: "FSRS-6 spaced repetition — reviews run offline",
  quizarena: "Generate and take quizzes from any topic",
  summarizer: "Summarize long documents with hybrid routing",
  classroom: "Courses, lessons & assignments — XP shared across AGNI",
  classes: "Live teaching rooms with hand-raise",
  studio: "Sensitive community plans — four AI modes, route receipts",
  whiteboard: "Sketch ideas — canvas draw, save & load boards",
  sources: "The verified ecosystem registry + free, openly-licensed sources",
  doubts: "Ask anything — teachers and classmates answer, best explanation wins",
  leaderboard: "Every learner ranked by XP — earned across all of AGNI",
  search: "One box across lessons, registry sources, notes, classroom & doubts",
  progress: "Track streaks, XP, and on-device vs cloud usage",
  profile: "Your XP, level, streak & badges",
  sync: "IndexedDB outbox, network simulator, storage & device identity",
  settings: "Remote Config, model preferences, and App Check",
};

/** Mobile bottom-nav picks (6 + More). */
const MOBILE_NAV: View["t"][] = ["dashboard", "tutor", "cards", "quizarena", "classroom", "library"];

export function AppShell({
  view,
  navigate,
  children,
}: {
  view: View;
  navigate: (v: View) => void;
  children: React.ReactNode;
}) {
  const sync = useSyncStatus();
  const { theme, setTheme } = useTheme();
  const [pullSpin, setPullSpin] = useState(false);
  const user = useAgniStore((s) => s.user);
  const setUser = useAgniStore((s) => s.setUser);

  const current = ALL_NAV.find((n) => n.key === view.t);
  const activeTab = ALL_NAV.some((n) => n.key === view.t) ? view.t : "dashboard";

  const badgeTone = !sync.online
    ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
    : sync.pending > 0 || sync.syncing
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";

  const badgeIcon = !sync.online ? (
    <WifiOff className="size-3.5" />
  ) : sync.syncing ? (
    <Loader2 className="size-3.5 animate-spin" />
  ) : sync.pending > 0 ? (
    <CloudOff className="size-3.5" />
  ) : (
    <Cloud className="size-3.5" />
  );

  const badgeText = !sync.online
    ? "Offline"
    : sync.syncing
      ? "Syncing"
      : sync.pending > 0
        ? `${sync.pending} queued`
        : "Synced";

  async function signOut() {
    const { agniSignOut } = await import("@/lib/firebase-auth");
    await agniSignOut().catch(() => void 0);
    await setUser(null);
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <PwaInstall />

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => navigate({ t: "dashboard" })}
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
            aria-label="AGNI home"
          >
            <span className="relative size-9 rounded-xl overflow-hidden agni-fire-ring">
              <Image src="/assets/agni-logo.png" alt="" fill className="object-cover" sizes="36px" priority />
            </span>
            <span className="leading-none">
              <span className="block text-lg font-extrabold agni-gradient-text">AGNI</span>
              <span className="hidden sm:block text-[10px] font-medium text-muted-foreground tracking-wide uppercase">
                Open Source Learning Intelligence
              </span>
            </span>
          </button>

          <div className="flex-1" />

          <Button
            variant="ghost"
            size="icon"
            aria-label="Search AGNI"
            onClick={() => navigate({ t: "search" })}
          >
            <Search className="size-4" />
          </Button>

          <div className="hidden md:block">
            <ModelStatusPill />
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <div className="rounded-lg">
                <ModeChip />
              </div>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-2">
                <div className="text-xs font-bold text-muted-foreground">
                  AI mode — how should AGNI route your AI work?
                </div>
                <ModeSwitchPanel />
                <p className="text-[10px] text-muted-foreground leading-snug border-t pt-2">
                  Local only never silently falls back to the cloud. Cloud and Cloud-first send
                  ordinary briefs to the cloud by design.
                </p>
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <button
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-secondary/60",
                  badgeTone,
                )}
                aria-label="Sync status"
              >
                {badgeIcon}
                <span className="tabular-nums hidden min-[380px]:inline">{badgeText}</span>
                <span className="min-[380px]:hidden" aria-hidden>
                  {sync.pending > 0 ? sync.pending : ""}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
              <div className="space-y-3">
                <div className="text-sm font-bold flex items-center gap-2">
                  {sync.online ? <Cloud className="size-4 text-emerald-500" /> : <WifiOff className="size-4 text-red-500" />}
                  {sync.online ? "Online — hybrid cloud reachable" : "Offline — learning continues"}
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Pending writes</span>
                    <span className="font-semibold tabular-nums text-foreground">{sync.pending}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last sync</span>
                    <span className="font-semibold text-foreground">{sync.lastSyncAt ? timeAgo(sync.lastSyncAt) : "never"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Catalog version</span>
                    <span className="font-semibold text-foreground tabular-nums">{sync.contentVersion ?? "—"}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1" onClick={sync.flushNow} disabled={!sync.online || sync.syncing || sync.pending === 0}>
                    <RefreshCw className={cn("size-3.5", sync.syncing && "animate-spin")} /> Sync now
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={!sync.online || pullSpin}
                    onClick={() => {
                      setPullSpin(true);
                      sync.pullNow();
                      setTimeout(() => setPullSpin(false), 1500);
                    }}
                  >
                    <Database className={cn("size-3.5", pullSpin && "animate-pulse")} /> Refresh
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Writes are local-first and replayed to the cloud outbox-style — Firestore
                  semantics, offline guarantees.
                </p>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="size-4 dark:hidden" />
            <Moon className="hidden size-4 dark:block" />
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl w-full flex-1 flex">
        {/* ── Desktop side rail ── */}
        <nav aria-label="Primary" className="hidden lg:flex flex-col gap-0.5 w-48 shrink-0 pt-6 pr-3 sticky top-14 self-start max-h-[calc(100dvh-3.5rem)] overflow-y-auto agni-scroll">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="mb-2">
              <p className="px-3.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => navigate({ t: item.key } as View)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors",
                        active
                          ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      <item.icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* user / guest chip */}
          <div className="mt-auto pb-6 pt-3">
            {user ? (
              <div className="rounded-xl border bg-card p-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-amber-500 to-red-600 text-[11px] font-black text-white">
                    {user.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold">{user.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{user.email}</p>
                  </div>
                  <button
                    onClick={signOut}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Sign out"
                    title="Sign out"
                  >
                    <LogOut className="size-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="size-3 text-orange-500" />
                    <span className="font-bold text-foreground tabular-nums">{user.streak}</span> day streak
                  </span>
                  <span>
                    <span className="font-bold text-primary tabular-nums">{user.xp}</span> XP
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border bg-card p-3 text-center">
                <p className="text-[11px] font-semibold">Guest mode</p>
                <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
                  Offline-first. Sign in to unlock cloud features.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 w-full text-xs font-bold"
                  onClick={() => navigate({ t: "settings" })}
                >
                  <LogIn className="size-3.5" /> Account & settings
                </Button>
              </div>
            )}
            <p className="mt-2 px-1 text-[10px] leading-relaxed text-muted-foreground/70">
              <span className="font-semibold text-primary/80">{sync.online ? "☁" : "⌁"}</span>{" "}
              Device data stays local; account data syncs.
            </p>
          </div>
        </nav>

        {/* ── Main content ── */}
        <main className="flex-1 min-w-0 px-4 pt-5 pb-28 lg:pb-10">
          {current && (
            <div className="mb-4 hidden sm:block">
              <h1 className="text-xl font-extrabold tracking-tight">{current.label}</h1>
              <p className="text-xs text-muted-foreground">{SUBTITLES[current.key]}</p>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* ── Footer (sticky to bottom) ── */}
      <footer className="mt-auto border-t bg-background">
        <div className="mx-auto max-w-6xl px-4 py-4 pb-20 lg:pb-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>
            <span className="font-bold agni-gradient-text">AGNI</span> — Open Source Learning
            Intelligence · offline-first hybrid Learning OS · powered by Firebase AI Logic ·
            one app, one data model, multiple AI providers
          </p>
          <p className="tabular-nums">
            {sync.online ? "☁ cloud reachable" : "⌁ offline mode"} · device data stays local
          </p>
        </div>
      </footer>

      {/* ── Mobile bottom nav ── */}
      <nav
        aria-label="Primary mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-background/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-7 h-16">
          {MOBILE_NAV.map((key) => {
            const item = ALL_NAV.find((n) => n.key === key)!;
            const active = activeTab === key;
            return (
              <button
                key={key}
                onClick={() => navigate({ t: key } as View)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] min-[380px]:text-[11px] font-semibold transition-colors min-w-0",
                  active ? "text-primary" : "text-muted-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <item.icon className={cn("size-5 shrink-0", active && "drop-shadow-[0_0_6px_var(--primary)]")} />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
          <Popover>
            <PopoverTrigger asChild>
              <button
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] min-[380px]:text-[11px] font-semibold transition-colors",
                  !ALL_NAV.some((n) => n.key === view.t) || MOBILE_NAV.includes(view.t)
                    ? "text-muted-foreground"
                    : "text-primary",
                )}
                aria-label="More sections"
              >
                <MoreHorizontal className="size-5 shrink-0" />
                More
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" side="top" className="w-64 p-3">
              <div className="space-y-3">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title}>
                    <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-2 gap-1">
                      {group.items.map((item) => (
                        <button
                          key={item.key}
                          onClick={() => navigate({ t: item.key } as View)}
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                            activeTab === item.key
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                          )}
                        >
                          <item.icon className="size-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </nav>
    </div>
  );
}
