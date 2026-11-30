"use client";

import * as React from "react";
import {
  LayoutDashboard,
  MessagesSquare,
  NotebookPen,
  ListChecks,
  FileText,
  Layers,
  BookOpen,
  GraduationCap,
  PencilLine,
  Award,
  TrendingUp,
  Settings,
  ArrowDownUp,
  Flame,
  LogOut,
  Sun,
  Moon,
  Github,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAgniStore, type Section } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AgniLogo, ModelStatusPill } from "./model-badge";
import { AuthGate } from "./auth-gate";
import { DashboardView } from "./views/dashboard";
import { TutorView } from "./views/tutor";
import { NotesView } from "./views/notes";
import { QuizView } from "./views/quiz";
import { DocumentsView } from "./views/documents";
import { ProgressView } from "./views/progress";
import { SettingsView } from "./views/settings";
import { FlashcardsView } from "./views/flashcards";
import { ResourcesView } from "./views/resources";
import { ClassroomView } from "./views/classroom";
import { WhiteboardView } from "./views/whiteboard";
import { ProfileView } from "./views/profile";
import { SyncView } from "./SyncView";
import { PwaInstall } from "./pwa-install";
import { toast } from "sonner";

const NAV: Array<{ id: Section; label: string; icon: React.ReactNode }> = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4.5 w-4.5" /> },
  { id: "tutor", label: "AI Tutor", icon: <MessagesSquare className="h-4.5 w-4.5" /> },
  { id: "notes", label: "Study Notes", icon: <NotebookPen className="h-4.5 w-4.5" /> },
  { id: "flashcards", label: "Flashcards", icon: <Layers className="h-4.5 w-4.5" /> },
  { id: "quiz", label: "Quiz Arena", icon: <ListChecks className="h-4.5 w-4.5" /> },
  { id: "documents", label: "Summarizer", icon: <FileText className="h-4.5 w-4.5" /> },
  { id: "classroom", label: "Classroom", icon: <GraduationCap className="h-4.5 w-4.5" /> },
  { id: "whiteboard", label: "Whiteboard", icon: <PencilLine className="h-4.5 w-4.5" /> },
  { id: "resources", label: "Resources", icon: <BookOpen className="h-4.5 w-4.5" /> },
  { id: "progress", label: "Progress", icon: <TrendingUp className="h-4.5 w-4.5" /> },
  { id: "profile", label: "Profile", icon: <Award className="h-4.5 w-4.5" /> },
  { id: "sync", label: "Cloud & Sync", icon: <ArrowDownUp className="h-4.5 w-4.5" /> },
  { id: "settings", label: "Settings", icon: <Settings className="h-4.5 w-4.5" /> },
];

export function AppShell() {
  return (
    <AuthGate>
      <ShellInner />
    </AuthGate>
  );
}

function ShellInner() {
  const section = useAgniStore((s) => s.section);
  const setSection = useAgniStore((s) => s.setSection);
  const user = useAgniStore((s) => s.user);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  const current = NAV.find((n) => n.id === section) ?? NAV[0];

  // Deep-link from PWA manifest shortcuts: /?section=tutor etc.
  React.useEffect(() => {
    const valid = NAV.map((n) => n.id);
    const q = new URLSearchParams(window.location.search).get("section");
    if (q && valid.includes(q as Section)) setSection(q as Section);
  }, [setSection]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* ambient glow on hero sections only */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-72 agni-glow opacity-60" />
      <PwaInstall />

      <div className="flex flex-1">
        {/* Sidebar — desktop */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 bg-sidebar/60 backdrop-blur lg:flex">
          <SidebarContent />
        </aside>

        {/* Sidebar — mobile drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-background/70 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="absolute left-0 top-0 flex h-full w-72 flex-col border-r border-border bg-sidebar shadow-2xl">
              <SidebarContent onNavigate={() => setMobileNavOpen(false)} />
            </aside>
          </div>
        )}

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/80 px-4 backdrop-blur-md lg:px-6">
            <button
              className="grid h-9 w-9 place-items-center rounded-md border border-border lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Flame className="h-4 w-4 text-primary" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base font-semibold sm:text-lg">
                {current.label}
              </h2>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {SUBTITLES[section]}
              </p>
            </div>
            <ModelStatusPill />
            <ThemeToggle />
            <div className="hidden items-center gap-2 rounded-full border border-border/60 bg-muted/40 px-3 py-1 text-xs sm:flex">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span className="font-semibold">{user?.streak ?? 0}</span>
              <span className="text-muted-foreground">day streak</span>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-6xl">
              {section === "dashboard" && <DashboardView />}
              {section === "tutor" && <TutorView />}
              {section === "notes" && <NotesView />}
              {section === "flashcards" && <FlashcardsView />}
              {section === "quiz" && <QuizView />}
              {section === "documents" && <DocumentsView />}
              {section === "classroom" && <ClassroomView />}
              {section === "whiteboard" && <WhiteboardView />}
              {section === "resources" && <ResourcesView />}
              {section === "progress" && <ProgressView />}
              {section === "profile" && <ProfileView />}
              {section === "sync" && <SyncView />}
              {section === "settings" && <SettingsView />}
            </div>
          </main>

          {/* Sticky footer */}
          <footer className="mt-auto border-t border-border/60 bg-background/80 px-4 py-4 backdrop-blur lg:px-8">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
              <div className="flex items-center gap-2">
                <AgniLogo />
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  Hybrid AI learning · Firebase AI Logic
                </span>
              </div>
              <div className="flex items-center gap-4">
                <a
                  href="https://firebase.google.com/products/ai"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                >
                  Firebase AI Logic
                </a>
                <a
                  href="https://devpost.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                >
                  #BuildHybridAI
                </a>
                <a
                  href="#"
                  className="inline-flex items-center gap-1 hover:text-foreground"
                  onClick={(e) => {
                    e.preventDefault();
                    toast.info("Open-source repo link is in the submission.");
                  }}
                >
                  <Github className="h-3.5 w-3.5" /> Source
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const section = useAgniStore((s) => s.section);
  const setSection = useAgniStore((s) => s.setSection);
  const user = useAgniStore((s) => s.user);
  const setUser = useAgniStore((s) => s.setUser);

  async function signOut() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
    toast.success("Signed out.");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-border/60 px-4">
        <AgniLogo />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 agni-scroll">
        {NAV.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setSection(item.id);
                onNavigate?.();
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-gradient-to-r from-orange-500/15 to-amber-500/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <span className={cn(active ? "text-primary" : "")}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
              {active && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-border/60 p-3">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <Avatar className="h-9 w-9 border border-border">
            <AvatarFallback className="bg-gradient-to-br from-amber-500 to-red-600 text-xs font-bold text-white">
              {user?.name?.slice(0, 2).toUpperCase() ?? "AG"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground"
            onClick={signOut}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs">
          <span className="text-muted-foreground">XP</span>
          <span className="font-semibold text-primary">{user?.xp ?? 0}</span>
        </div>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      title="Toggle theme"
    >
      {mounted && theme === "dark" ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </Button>
  );
}

const SUBTITLES: Record<Section, string> = {
  dashboard: "Your hybrid AI learning overview",
  tutor: "Chat with AGNI — on-device first, cloud when needed",
  notes: "Capture and summarize study notes",
  flashcards: "FSRS-6 spaced repetition (ts-fsrs) — runs offline, cards via AI",
  quiz: "Generate and take quizzes from any topic",
  documents: "Summarize long documents with hybrid routing",
  classroom: "Courses, lessons & assignments — XP shared across AGNI",
  whiteboard: "Sketch ideas — canvas draw, save & load boards",
  resources: "Free, openly-licensed learning sources (link-only)",
  progress: "Track streaks, XP, and on-device vs cloud usage",
  profile: "Your XP, level, streak & badges",
  sync: "Offline-first outbox, sync engine, and storage",
  settings: "Remote Config, model preferences, and App Check",
};
