// AGNI — root client application: auth gate (online-first), onboarding,
// content bootstrap from the offline cache, view routing and the splash.
//
// Merged edition: the offline-first Library/Studio lineage (device identity,
// outbox sync) + the online-first account lineage (User, XP/streak, cloud
// features) live side by side. Sign in for the full experience; guests keep
// the offline-first core.

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useAgniStore, type AgniUser } from "@/lib/store";
import { syncEngine } from "@/lib/offline/sync";
import { useCollection, useMounted } from "@/lib/offline/hooks";
import { getCachedBundle } from "@/lib/offline/localdb";
import { AttemptDoc, ContentBundle, ProgressDoc, NoteDoc } from "@/lib/types";
import { registerNavigator } from "@/lib/nav";
import { firebaseConfigured, getAppCheck } from "@/lib/firebase-app";
import { getOnDeviceCapabilities } from "@/lib/hybrid-ai";
import { Onboarding } from "./Onboarding";
import { AppShell } from "./AppShell";
import { SignIn } from "./AuthGate";
import { HomeView } from "./HomeView";
import { CourseView } from "./CourseView";
import { LessonView } from "./LessonView";
import { ExplorationView } from "./ExplorationView";
import { QuizView } from "./QuizView";
import { TutorView } from "./TutorView";
import { FlashcardsView } from "./FlashcardsView";
import { ClassesView } from "./ClassesView";
import { SyncView } from "./SyncView";
import { SourcesView } from "./SourcesView";
import { StudioView } from "./StudioView";
// Ported from the Firebase AI Logic build (account lineage)
import { DashboardView } from "./DashboardView";
import { NotesView } from "./NotesView";
import { SummarizerView } from "./SummarizerView";
import { QuizArenaView } from "./QuizArenaView";
import { ClassroomView } from "./ClassroomView";
import { WhiteboardView } from "./WhiteboardView";
import { ProgressView } from "./ProgressView";
import { ProfileView } from "./ProfileView";
import { SettingsView } from "./SettingsView";
// Unified edition: experiences migrated from AGNI EDU
import { DoubtsView } from "./DoubtsView";
import { LeaderboardView } from "./LeaderboardView";
import { SearchView } from "./SearchView";
import { pathForView, viewFromPath } from "@/lib/view-routes";

export type View =
  | { t: "dashboard" }
  | { t: "library" }
  | { t: "course"; courseId: string }
  | { t: "lesson"; lessonId: string }
  | { t: "exploration"; lessonId: string }
  | { t: "quiz"; quizId: string }
  | { t: "quizarena" }
  | { t: "tutor"; lessonId?: string }
  | { t: "notes" }
  | { t: "cards" }
  | { t: "summarizer" }
  | { t: "classroom" }
  | { t: "classes" }
  | { t: "studio" }
  | { t: "whiteboard" }
  | { t: "sources" }
  | { t: "doubts" }
  | { t: "leaderboard" }
  | { t: "search" }
  | { t: "progress" }
  | { t: "profile" }
  | { t: "sync" }
  | { t: "settings" };

export function AgniApp({ initialPath = "/" }: { initialPath?: string }) {
  const router = useRouter();
  const { onboarded } = useAgniStore();
  const user = useAgniStore((s) => s.user);
  const setUser = useAgniStore((s) => s.setUser);
  const guestMode = useAgniStore((s) => s.guestMode);
  const hydrated = useAgniStore((s) => s.hydrated);
  const mounted = useMounted();
  const [view, setView] = useState<View>(() => {
    const pathname = typeof window === "undefined" ? initialPath : window.location.pathname;
    return viewFromPath(pathname) ?? { t: "dashboard" };
  });
  const [history, setHistory] = useState<View[]>([]);
  const [authBootstrapped, setAuthBootstrapped] = useState(false);
  // hydrate from the offline cache instantly (SSR-safe: null on the server)
  const [bundle, setBundle] = useState<ContentBundle | null>(() =>
    getCachedBundle<ContentBundle>(),
  );
  const [bootError, setBootError] = useState<string | null>(null);

  // Initialize reCAPTCHA Enterprise App Check before Firebase products can
  // issue requests from this browser session.
  useEffect(() => {
    if (firebaseConfigured) getAppCheck();
  }, []);

  useEffect(() => {
    const syncViewFromUrl = () => {
      const next = viewFromPath(window.location.pathname);
      if (next) {
        setHistory([]);
        setView(next);
      }
    };
    window.addEventListener("popstate", syncViewFromUrl);
    return () => window.removeEventListener("popstate", syncViewFromUrl);
  }, []);

  // refresh the catalog from the cloud in the background (never blocks UI)
  useEffect(() => {
    let alive = true;
    syncEngine.start();
    syncEngine
      .ensureContent()
      .then((b) => {
        if (alive) setBundle(b);
      })
      .catch(() => {
        if (alive && !getCachedBundle<ContentBundle>()) {
          setBootError("Could not load the lesson catalog.");
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  // ── online-first bootstrap: session, Firebase readiness, RC, on-device ──
  useEffect(() => {
    let alive = true;
    // 1. Resolve the signed-in account (HMAC session cookie).
    fetch("/api/auth")
      .then((r) => r.json())
      .then(async (d: { user: AgniUser | null }) => {
        if (alive && d.user) await setUser(d.user);
      })
      .catch(() => void 0)
      .finally(() => {
        if (alive) setAuthBootstrapped(true);
      });
    // 2. Real Firebase AI Logic SDK configured?
    useAgniStore.getState().setFirebaseReady(firebaseConfigured);
    // 3. Remote Config mirror into the store (ported views read it).
    fetch("/api/remote-config")
      .then((r) => r.json())
      .then((rc) => {
        if (alive && rc && typeof rc === "object") useAgniStore.getState().setRemoteConfig(rc);
      })
      .catch(() => void 0);
    // 4. Probe the on-device model (Chrome built-in AI / Gemini Nano).
    getOnDeviceCapabilities()
      .then((caps) => {
        if (alive) {
          useAgniStore.getState().setOnDeviceCaps({
            available: caps.available,
            availability: caps.availability,
            probedAt: Date.now(),
          });
        }
      })
      .catch(() => void 0);
    return () => {
      alive = false;
    };
  }, [setUser]);

  const navigate = (next: View) => {
    setHistory((h) => [view, ...h].slice(0, 20));
    setView(next);
    if (typeof window !== "undefined") {
      const path = pathForView(next);
      if (window.location.pathname !== path) router.push(path, { scroll: false });
      window.scrollTo({ top: 0 });
    }
  };

  // expose the router to ported views (see lib/nav.ts)
  useEffect(() => {
    registerNavigator(navigate);
    return () => registerNavigator(null);
  });

  const back = () => {
    const [prev, ...rest] = history;
    if (prev) {
      setView(prev);
      setHistory(rest);
      router.push(pathForView(prev), { scroll: false });
    } else {
      const dashboard: View = { t: "dashboard" };
      setView(dashboard);
      router.push(pathForView(dashboard), { scroll: false });
    }
  };

  const progress = useCollection<ProgressDoc>("progress");
  const attempts = useCollection<AttemptDoc>("attempts");
  const notes = useCollection<NoteDoc>("notes");
  // warm the hybrid AI + remote-config caches on boot
  useEffect(() => {
    void import("@/lib/remote-config").then((m) => void m.getRemoteConfig());
  }, []);

  const lastTutorLesson = useMemo(
    () => (view.t === "tutor" ? view.lessonId : undefined),
    [view],
  );

  // ── boot splash / error / pre-hydration ──
  if (!mounted || !bundle) {
    return (
      <div className="min-h-dvh grid place-items-center bg-background px-6">
        <div className="text-center space-y-5">
          <motion.div
            animate={{ scale: [1, 1.07, 1], rotate: [0, 1.5, -1.5, 0] }}
            transition={{ repeat: Infinity, duration: 2.6 }}
            className="relative size-28 rounded-3xl overflow-hidden agni-fire-ring mx-auto"
          >
            <Image src="/assets/agni-logo.png" alt="AGNI" fill className="object-cover" sizes="112px" priority />
          </motion.div>
          <div>
            <h1 className="text-3xl font-extrabold agni-gradient-text">AGNI</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {bootError ?? "Loading your offline lesson library…"}
            </p>
          </div>
          {bootError && (
            <button
              className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-bold"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── auth gate (online-first; guests keep the offline-first core) ──
  if (!hydrated || !authBootstrapped) {
    return (
      <div className="min-h-dvh grid place-items-center bg-background">
        <div className="text-center space-y-4">
          <motion.div
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="relative size-20 rounded-2xl overflow-hidden agni-fire-ring mx-auto"
          >
            <Image src="/assets/agni-logo.png" alt="AGNI" fill className="object-cover" sizes="80px" priority />
          </motion.div>
          <p className="text-sm text-muted-foreground">Igniting AGNI…</p>
        </div>
      </div>
    );
  }
  if (!user && !guestMode) return <SignIn />;

  // ── onboarding gate (after hydration) ──
  if (!onboarded) return <Onboarding />;

  // ── main app ──
  return (
    <AppShell view={view} navigate={navigate}>
      {/* back button for pushed views */}
      {["course", "lesson", "exploration", "quiz"].includes(view.t) && (
        <button
          onClick={back}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back
        </button>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={JSON.stringify(view)}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {view.t === "dashboard" && (
            <DashboardView bundle={bundle} progress={progress} attempts={attempts} navigate={navigate} />
          )}
          {view.t === "library" && (
            <HomeView bundle={bundle} progress={progress} attempts={attempts} navigate={navigate} />
          )}
          {view.t === "course" && (
            <CourseView bundle={bundle} courseId={view.courseId} progress={progress} attempts={attempts} navigate={navigate} />
          )}
          {view.t === "lesson" && (
            <LessonView bundle={bundle} lessonId={view.lessonId} navigate={navigate} notes={notes} />
          )}
          {view.t === "exploration" && (
            <ExplorationView bundle={bundle} lessonId={view.lessonId} navigate={navigate} />
          )}
          {view.t === "quiz" && <QuizView bundle={bundle} quizId={view.quizId} navigate={navigate} />}
          {view.t === "quizarena" && <QuizArenaView />}
          {view.t === "tutor" && (
            <TutorView bundle={bundle} lessonId={lastTutorLesson} navigate={navigate} />
          )}
          {view.t === "notes" && <NotesView />}
          {view.t === "cards" && <FlashcardsView bundle={bundle} navigate={navigate} />}
          {view.t === "summarizer" && <SummarizerView />}
          {view.t === "classroom" && <ClassroomView />}
          {view.t === "classes" && <ClassesView />}
          {view.t === "studio" && <StudioView />}
          {view.t === "whiteboard" && <WhiteboardView />}
          {view.t === "sources" && <SourcesView />}
          {view.t === "doubts" && <DoubtsView />}
          {view.t === "leaderboard" && <LeaderboardView />}
          {view.t === "search" && <SearchView />}
          {view.t === "progress" && <ProgressView />}
          {view.t === "profile" && <ProfileView />}
          {view.t === "sync" && <SyncView />}
          {view.t === "settings" && <SettingsView />}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
