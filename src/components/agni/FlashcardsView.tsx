// AGNI — Flashcards view: FSRS-6 spaced repetition (ts-fsrs), fully offline.
//
// Merged in from the "agni ai tutor" build + ts-fsrs reference repo
// (sources/cloned/ts-fsrs). Decks and cards live in the offline-first
// localdb ("decks" / "cards" collections) and sync through the outbox like
// every other AGNI document. Card generation runs through the hybrid AI
// engine (on-device Gemini Nano first, cloud fallback) so the learner always
// sees which model built their deck.

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Brain,
  CheckCheck,
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";
import { useCollection, useSyncStatus } from "@/lib/offline/hooks";
import { syncEngine } from "@/lib/offline/sync";
import { hybridGenerate, logUsage, parseJsonArray } from "@/lib/hybrid-ai";
import { getRemoteConfig, getAppCheckToken } from "@/lib/remote-config";
import {
  Rating,
  freshCardState,
  reviewCard,
  previewGrades,
  intervalLabel,
  stateLabel,
  type StoredCard,
} from "@/lib/srs";
import { CardDoc, ContentBundle, DeckDoc } from "@/lib/types";
import { ModelBadge, OnDeviceStatusPill } from "./ModelBadge";
import { SectionTitle, timeAgo } from "./shared";
import type { View } from "./AgniApp";

interface FlashcardPair {
  front: string;
  back: string;
}

export function FlashcardsView({
  bundle,
  navigate,
}: {
  bundle: ContentBundle;
  navigate: (v: View) => void;
}) {
  const decks = useCollection<DeckDoc>("decks");
  const cards = useCollection<CardDoc>("cards");
  const sync = useSyncStatus();

  const [mode, setMode] = useState<"list" | "review" | "gen">("list");
  const [activeDeck, setActiveDeck] = useState<DeckDoc | null>(null);
  const [genOpen, setGenOpen] = useState(false);

  const deckCards = useMemo(
    () => (activeDeck ? cards.filter((c) => c.deckId === activeDeck.id) : []),
    [cards, activeDeck],
  );

  const dueCards = useMemo(
    () => deckCards.filter((c) => c.dueAt <= Date.now()).sort((a, b) => a.dueAt - b.dueAt),
    [deckCards],
  );

  const totalDue = useMemo(
    () => cards.filter((c) => c.dueAt <= Date.now()).length,
    [cards],
  );

  const startReview = (deck: DeckDoc) => {
    setActiveDeck(deck);
    setMode("review");
  };

  if (mode === "review" && activeDeck) {
    return (
      <ReviewSession
        deck={activeDeck}
        cards={dueCards}
        onExit={() => {
          setMode("list");
          setActiveDeck(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ── header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Flashcards <span className="agni-gradient-text">· FSRS-6</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Spaced repetition that runs entirely on your device — reviews work offline,
            decks sync when you connect. Generate decks with hybrid AI (on-device first).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setGenOpen(true)}>
            <Wand2 className="size-4" /> AI deck
          </Button>
        </div>
      </div>

      {/* ── stats strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat icon={Layers} label="Decks" value={decks.length} />
        <MiniStat icon={Brain} label="Cards" value={cards.length} />
        <MiniStat icon={RotateCcw} label="Due now" value={totalDue} tone={totalDue > 0 ? "fire" : "default"} />
        <MiniStat
          icon={CheckCheck}
          label="Mastered"
          value={cards.filter((c) => c.state === 2 && c.scheduledDays >= 21).length}
          tone="success"
        />
      </div>

      {/* ── decks grid ── */}
      <SectionTitle>Your decks</SectionTitle>
      {decks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10">
              <Layers className="size-7 text-primary" />
            </div>
            <div className="space-y-1">
              <p className="font-bold">No decks yet</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Create your first deck from any topic or lesson — AI writes the cards,
                FSRS schedules your reviews.
              </p>
            </div>
            <Button onClick={() => setGenOpen(true)} className="agni-fire-btn">
              <Sparkles className="size-4" /> Generate a deck
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence>
            {decks
              .slice()
              .sort((a, b) => b.updatedAt - a.updatedAt)
              .map((deck) => {
                const dCards = cards.filter((c) => c.deckId === deck.id);
                const due = dCards.filter((c) => c.dueAt <= Date.now()).length;
                const learning = dCards.filter((c) => c.state === 1 || c.state === 3).length;
                const mastery =
                  dCards.length > 0
                    ? Math.round(
                        (dCards.reduce((s, c) => s + Math.min(1, c.scheduledDays / 21), 0) /
                          dCards.length) *
                          100,
                      )
                    : 0;
                return (
                  <motion.div
                    key={deck.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                  >
                    <Card className="group h-full flex flex-col overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5">
                      <button
                        className="flex-1 text-left p-4 focus-visible:outline-2 focus-visible:outline-rounded-xl focus-visible:outline-ring"
                        onClick={() => startReview(deck)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold truncate">{deck.title}</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {deck.subject} · {dCards.length} cards ·{" "}
                              {deck.source === "lesson"
                                ? "from lesson"
                                : deck.source === "ai"
                                  ? "AI-generated"
                                  : "manual"}
                            </p>
                          </div>
                          <div className="shrink-0 flex flex-col items-end gap-1">
                            {due > 0 && (
                              <span className="rounded-full bg-primary/10 text-primary text-[11px] font-bold px-2 py-0.5 tabular-nums">
                                {due} due
                              </span>
                            )}
                            {learning > 0 && (
                              <span className="text-[10px] text-muted-foreground">
                                {learning} learning
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-3 space-y-1.5">
                          <Progress value={mastery} className="h-1.5" />
                          <div className="flex justify-between text-[10px] text-muted-foreground">
                            <span>{mastery}% mastery</span>
                            <span>reviewed {timeAgo(deck.updatedAt)}</span>
                          </div>
                        </div>
                      </button>
                      <div className="border-t px-3 py-2 flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground/70">
                          {sync.online ? "syncs when online" : "offline-safe"}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-[11px]"
                            disabled={due === 0}
                            onClick={() => startReview(deck)}
                          >
                            {due > 0 ? (
                              <>
                                Review <ChevronRight className="size-3" />
                              </>
                            ) : (
                              "All caught up"
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-red-500"
                            aria-label={`Delete ${deck.title}`}
                            onClick={() => {
                              cards
                                .filter((c) => c.deckId === deck.id)
                                .forEach((c) => collection<CardDoc>("cards").remove(c.id));
                              collection<DeckDoc>("decks").remove(deck.id);
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
          </AnimatePresence>
        </div>
      )}

      {/* ── how it works ── */}
      <Card className="border-dashed">
        <CardContent className="p-4 grid gap-3 sm:grid-cols-3 text-xs text-muted-foreground">
          <div className="flex gap-2">
            <Cpu_ className="mt-0.5 text-primary shrink-0" />
            <p>
              <span className="font-bold text-foreground">Hybrid generation.</span> Cards are
              written on-device by Gemini Nano when available, cloud otherwise — you always
              see which.
            </p>
          </div>
          <div className="flex gap-2">
            <RotateCcw className="mt-0.5 size-3.5 text-primary shrink-0" />
            <p>
              <span className="font-bold text-foreground">FSRS-6 scheduling.</span> The same
              scheduler as Anki&apos;s modern algorithm (ts-fsrs, MIT) runs locally — reviews
              never need the network.
            </p>
          </div>
          <div className="flex gap-2">
            <BookOpen className="mt-0.5 size-3.5 text-primary shrink-0" />
            <p>
              <span className="font-bold text-foreground">Grounded decks.</span> Generate from
              any lesson in your offline library, or from a raw topic.
            </p>
          </div>
        </CardContent>
      </Card>

      <GenerateDeckDialog
        open={genOpen}
        onOpenChange={setGenOpen}
        bundle={bundle}
      />
    </div>
  );
}

function Cpu_({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn("size-3.5", className)} aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2" />
    </svg>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: typeof Layers;
  label: string;
  value: number;
  tone?: "default" | "fire" | "success";
}) {
  const tones = {
    default: "bg-secondary text-secondary-foreground",
    fire: "bg-primary/10 text-primary",
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  };
  return (
    <div className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2.5", tones[tone])}>
      <Icon className="size-4 shrink-0" />
      <div className="leading-tight">
        <div className="text-lg font-bold tabular-nums">{value}</div>
        <div className="text-[11px] font-medium opacity-70">{label}</div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
 * Review session — flip card + FSRS grading
 * ───────────────────────────────────────────────────────────────────────── */

function ReviewSession({
  deck,
  cards,
  onExit,
}: {
  deck: DeckDoc;
  cards: CardDoc[];
  onExit: () => void;
}) {
  const queue = useRef(cards.slice(0, 30));
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const card = queue.current[idx];
  const cardsCol = collection<CardDoc>("cards");
  const decksCol = collection<DeckDoc>("decks");

  const previews = useMemo(() => {
    if (!card) return [];
    return previewGrades(toStored(card));
  }, [card]);

  const grade = (g: Rating) => {
    if (!card) return;
    const next = reviewCard(toStored(card), g);
    cardsCol.set(card.id, {
      ...card,
      stability: next.stability,
      difficulty: next.difficulty,
      reps: next.reps,
      lapses: next.lapses,
      state: next.state,
      scheduledDays: next.scheduledDays,
      dueAt: new Date(next.dueAt).getTime(),
      lastReview: Date.now(),
      updatedAt: Date.now(),
    });
    decksCol.set(deck.id, { ...deck, updatedAt: Date.now() });
    setFlipped(false);
    setDone((d) => d + 1);
    // small delay so the flip-back animation reads before the next card
    setTimeout(() => setIdx((i) => i + 1), 160);
  };

  const finished = !card;
  const total = queue.current.length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" /> Decks
        </button>
        <div className="text-xs text-muted-foreground tabular-nums">
          {Math.min(idx, total)} / {total} reviewed
        </div>
      </div>

      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{deck.title}</h1>
        <Progress value={total ? (Math.min(idx, total) / total) * 100 : 0} className="mt-2 h-1.5" />
      </div>

      {finished ? (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-12 text-center space-y-4">
              <motion.div
                animate={{ rotate: [0, 8, -8, 0] }}
                transition={{ repeat: 1, duration: 0.8 }}
                className="mx-auto text-5xl"
              >
                🔥
              </motion.div>
              <div className="space-y-1">
                <p className="text-lg font-extrabold">Session complete</p>
                <p className="text-sm text-muted-foreground">
                  {done} card{done === 1 ? "" : "s"} reviewed — FSRS scheduled the next
                  repetition for each one. Nothing else to do today for this deck.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button onClick={onExit} className="agni-fire-btn">
                  Back to decks
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {/* flip card */}
          <div className="[perspective:1200px]">
            <motion.button
              onClick={() => setFlipped((f) => !f)}
              className={cn(
                "relative w-full min-h-64 sm:min-h-72 rounded-3xl transition-transform duration-300 [transform-style:preserve-3d]",
                flipped && "[transform:rotateX(180deg)]",
              )}
              aria-label={flipped ? "Show question" : "Reveal answer"}
            >
              <div className="absolute inset-0 grid place-items-center p-8 rounded-3xl border-2 bg-card [backface-visibility:hidden] shadow-lg">
                <div className="text-center space-y-3">
                  <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                    Question · {stateLabel(card.state)} · rep {card.reps + 1}
                  </span>
                  <p className="text-xl sm:text-2xl font-bold leading-snug">{card.front}</p>
                  <span className="text-[11px] text-muted-foreground">
                    tap to reveal the answer
                  </span>
                </div>
              </div>
              <div className="absolute inset-0 grid place-items-center p-8 rounded-3xl border-2 border-primary/40 bg-primary/5 [backface-visibility:hidden] [transform:rotateX(180deg)] shadow-lg">
                <div className="text-center space-y-3 overflow-y-auto max-h-64">
                  <span className="text-[10px] font-bold tracking-widest text-primary uppercase">
                    Answer
                  </span>
                  <p className="text-lg sm:text-xl font-semibold leading-snug">{card.back}</p>
                </div>
              </div>
            </motion.button>
          </div>

          {/* FSRS grading — always visible; grading reveals comprehension, not memory */}
          <div>
            <p className="text-center text-xs text-muted-foreground mb-2">
              How well did you know it? FSRS-6 picks the next interval.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {previews.map((p) => {
                const meta = {
                  [Rating.Again]: { label: "Again", cls: "border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10" },
                  [Rating.Hard]: { label: "Hard", cls: "border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10" },
                  [Rating.Good]: { label: "Good", cls: "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10" },
                  [Rating.Easy]: { label: "Easy", cls: "border-sky-500/40 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10" },
                }[p.grade];
                return (
                  <button
                    key={p.grade}
                    onClick={() => grade(p.grade)}
                    disabled={!flipped}
                    className={cn(
                      "rounded-xl border-2 bg-card px-3 py-2.5 text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed",
                      meta.cls,
                    )}
                  >
                    {meta.label}
                    <span className="block text-[10px] font-medium opacity-70">
                      {intervalLabel(p.intervalDays)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function toStored(c: CardDoc): StoredCard {
  return {
    stability: c.stability,
    difficulty: c.difficulty,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    scheduledDays: c.scheduledDays,
    dueAt: new Date(c.dueAt).toISOString(),
    lastReview: c.lastReview ? new Date(c.lastReview).toISOString() : null,
  };
}

/* ─────────────────────────────────────────────────────────────────────────
 * AI deck generation (hybrid engine)
 * ───────────────────────────────────────────────────────────────────────── */

function GenerateDeckDialog({
  open,
  onOpenChange,
  bundle,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  bundle: ContentBundle;
}) {
  const [source, setSource] = useState<"topic" | "lesson">("topic");
  const [topic, setTopic] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [count, setCount] = useState("8");
  const [busy, setBusy] = useState(false);
  const [modelInfo, setModelInfo] = useState<{ source: "on-device" | "cloud"; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sync = useSyncStatus();

  const lessons = useMemo(() => {
    const out: { id: string; title: string; course: string; content: string }[] = [];
    for (const c of bundle.courses)
      for (const ch of c.chapters)
        for (const l of ch.lessons)
          out.push({ id: l.id, title: l.title, course: c.title, content: l.content });
    return out;
  }, [bundle]);

  const generate = async () => {
    setError(null);
    setModelInfo(null);
    if (source === "topic" && !topic.trim()) {
      setError("Give me a topic first.");
      return;
    }
    if (source === "lesson" && !lessonId) {
      setError("Pick a lesson.");
      return;
    }
    const lesson = source === "lesson" ? lessons.find((l) => l.id === lessonId) : null;
    const material = lesson
      ? `Lesson: ${lesson.title}\n\n${lesson.content}`.slice(0, 5000)
      : topic.trim();

    setBusy(true);
    try {
      const rc = await getRemoteConfig();
      const appCheckToken = await getAppCheckToken();
      const n = Math.min(Math.max(parseInt(count, 10) || 8, 3), 20);
      const deckTitle = lesson ? lesson.title : topic.trim().slice(0, 60);

      const result = await hybridGenerate({
        messages: [
          {
            role: "system",
            content:
              "You generate concise study flashcards. Return STRICT JSON only: an array of objects " +
              "{front, back}. The front is a short question; the back a tight 1-2 sentence answer. " +
              "No markdown, no prose, no code fences.",
          },
          {
            role: "user",
            content: `Create ${n} flashcards from this material:\n\n${material}\n\nReturn the JSON array now.`,
          },
        ],
        feature: "flashcards",
        cloudEndpoint: "/api/ai/flashcards",
        remoteConfig: { onDeviceEnabled: rc.onDeviceEnabled, charBudget: rc.onDeviceCharBudget },
        temperature: 0.6,
        deviceId: syncEngine.deviceId,
        appCheckToken,
        onSource: (s) => setModelInfo({ source: s, name: s === "on-device" ? "gemini-nano (on-device)" : "gemini-cloud" }),
      });

      let pairs: FlashcardPair[] = [];
      try {
        pairs = parseJsonArray<FlashcardPair>(result.text);
      } catch {
        pairs = [];
      }
      // cloud endpoint returns cards directly (hybrid runCloud passes text through;
      // the endpoint wraps them as {cards}). If text parsing failed while cloud
      // served us, fetch the structured form once more.
      if (pairs.length === 0 && result.source === "cloud") {
        const res = await fetch("/api/ai/flashcards", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(appCheckToken ? { "x-app-check": appCheckToken } : {}),
          },
          body: JSON.stringify({ topic: material, count: n, deviceId: syncEngine.deviceId }),
        });
        if (res.ok) {
          const data = (await res.json()) as { cards?: FlashcardPair[] };
          pairs = data.cards ?? [];
        }
      }

      if (pairs.length === 0) {
        setError("The model returned no usable cards — try again or rephrase the topic.");
        return;
      }

      // persist deck + cards local-first (outbox syncs them later)
      const deck = collection<DeckDoc>("decks").add({
        title: deckTitle,
        subject: lesson ? "From lessons" : "General",
        source: lesson ? "lesson" : "ai",
        sourceRef: lesson ? lesson.id : topic.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const now = Date.now();
      pairs.forEach((p) => {
        const fresh = freshCardState();
        collection<CardDoc>("cards").add({
          deckId: deck.id,
          front: p.front,
          back: p.back,
          stability: fresh.stability,
          difficulty: fresh.difficulty,
          reps: fresh.reps,
          lapses: fresh.lapses,
          state: fresh.state,
          scheduledDays: fresh.scheduledDays,
          dueAt: now,
          lastReview: null,
          createdAt: now,
          updatedAt: now,
        });
      });

      void logUsage({
        source: result.source,
        modelName: result.modelName,
        feature: "flashcards",
        inputChars: result.inputChars,
        outputChars: result.outputChars,
        latencyMs: result.latencyMs,
        success: true,
        deviceId: syncEngine.deviceId,
      });

      onOpenChange(false);
      setTopic("");
      setLessonId("");
    } catch (e) {
      setError(
        sync.online
          ? "Generation failed — the AI service hiccuped. Try again."
          : "You're offline. AI deck generation needs a connection (reviews and lessons still work).",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="size-5 text-primary" /> Generate a deck
          </DialogTitle>
          <DialogDescription>
            Hybrid AI writes the cards — on-device (Gemini Nano) when your browser has it,
            cloud otherwise. You&apos;ll see which engine ran.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={source === "topic" ? "default" : "outline"}
              size="sm"
              onClick={() => setSource("topic")}
              className={source === "topic" ? "agni-fire-btn" : ""}
            >
              From a topic
            </Button>
            <Button
              variant={source === "lesson" ? "default" : "outline"}
              size="sm"
              onClick={() => setSource("lesson")}
              className={source === "lesson" ? "agni-fire-btn" : ""}
            >
              From my lessons
            </Button>
          </div>

          {source === "topic" ? (
            <div className="space-y-2">
              <Label htmlFor="topic">Topic</Label>
              <Input
                id="topic"
                placeholder="e.g. Photosynthesis, French verbs, Newton's laws…"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !busy && generate()}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Lesson</Label>
              <Select value={lessonId} onValueChange={setLessonId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a lesson from your library" />
                </SelectTrigger>
                <SelectContent>
                  <ScrollArea className="h-64">
                    {lessons.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="font-medium">{l.title}</span>
                        <span className="text-muted-foreground"> — {l.course}</span>
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Cards</Label>
            <Select value={count} onValueChange={setCount}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["5", "8", "10", "12", "16"].map((n) => (
                  <SelectItem key={n} value={n}>
                    {n} cards
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {modelInfo && !error && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ModelBadge source={modelInfo.source} modelName={modelInfo.name} />
              <span>building your deck…</span>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={generate} disabled={busy} className="agni-fire-btn">
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Generating…
              </>
            ) : (
              <>
                <Sparkles className="size-4" /> Generate
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
