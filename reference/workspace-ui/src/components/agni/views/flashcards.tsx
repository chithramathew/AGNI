"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  Layers,
  RotateCcw,
  Check,
  X,
  ChevronRight,
  Brain,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ModelBadge } from "../model-badge";
import { useAgniStore } from "@/lib/store";
import { hybridGenerate, logUsage, type ModelSource } from "@/lib/hybrid-ai";
import type { FlashcardPair } from "@/lib/cloud-ai";
import {
  reviewCard as fsrsReview,
  freshCardState,
  isDue,
  intervalLabel,
  stateLabel,
  Rating as FSRSRating,
  type StoredCard,
} from "@/lib/srs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Deck {
  id: string;
  title: string;
  subject: string;
  source: string;
  _count: { cards: number };
}
interface CardT extends StoredCard {
  id: string;
  deckId: string;
  front: string;
  back: string;
}
interface DeckFull extends Deck {
  cards: CardT[];
}

const SUBJECTS = ["General", "Science", "Math", "History", "Language", "Code", "Vocab"];
const RATINGS: Array<{ q: FSRSRating; label: string; tone: string }> = [
  { q: FSRSRating.Again, label: "Again", tone: "bg-red-500/15 text-red-600 dark:text-red-400" },
  { q: FSRSRating.Hard, label: "Hard", tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  { q: FSRSRating.Good, label: "Good", tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  { q: FSRSRating.Easy, label: "Easy", tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
];

export function FlashcardsView() {
  const rc = useAgniStore((s) => s.remoteConfig);
  const recordRun = useAgniStore((s) => s.recordRun);

  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [active, setActive] = React.useState<DeckFull | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [genTopic, setGenTopic] = React.useState("");
  const [genCount, setGenCount] = React.useState(8);
  const [generating, setGenerating] = React.useState(false);
  const [reviewing, setReviewing] = React.useState(false);
  const [newFront, setNewFront] = React.useState("");
  const [newBack, setNewBack] = React.useState("");

  const loadDecks = React.useCallback(async () => {
    try {
      const r = await fetch("/api/decks");
      const d = (await r.json()) as { decks: Deck[] };
      setDecks(d.decks);
    } finally {
      setLoaded(true);
    }
  }, []);

  const loadDeck = React.useCallback(async (id: string) => {
    const r = await fetch(`/api/decks/${id}`);
    const d = (await r.json()) as { deck: DeckFull };
    setActive(d.deck);
  }, []);

  React.useEffect(() => {
    loadDecks();
  }, [loadDecks]);

  async function createDeck() {
    try {
      const r = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New deck", subject: "General", source: "manual" }),
      });
      const d = (await r.json()) as { deck: Deck };
      // POST returns the deck without the _count aggregate; add it so the list renders.
      const deck = { ...d.deck, _count: { cards: 0 } };
      setDecks((s) => [deck, ...s]);
      await loadDeck(deck.id);
      toast.success("Deck created.");
    } catch {
      toast.error("Could not create deck.");
    }
  }

  async function deleteDeck(id: string) {
    await fetch(`/api/decks/${id}`, { method: "DELETE" });
    setDecks((s) => s.filter((d) => d.id !== id));
    if (active?.id === id) setActive(null);
    toast.success("Deck deleted.");
  }

  async function addCard() {
    if (!active || !newFront.trim() || !newBack.trim()) return;
    const r = await fetch(`/api/decks/${active.id}/cards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ card: { front: newFront, back: newBack } }),
    });
    const d = (await r.json()) as { card: CardT };
    setActive((a) => (a ? { ...a, cards: [...a.cards, d.card], _count: { cards: a.cards.length + 1 } } : a));
    setNewFront("");
    setNewBack("");
    toast.success("Card added.");
  }

  async function generate() {
    if (!active || !genTopic.trim()) {
      toast.error("Enter a topic first.");
      return;
    }
    setGenerating(true);
    let sourceChosen: ModelSource = "cloud";
    try {
      const result = await hybridGenerate({
        messages: [
          {
            role: "system",
            content:
              "You generate concise study flashcards. Return STRICT JSON only: an array of objects " +
              "{front, back}. Front = short prompt/question; back = tight 1-2 sentence answer. " +
              "No markdown, no prose, no code fences.",
          },
          {
            role: "user",
            content: `Topic: ${genTopic}\nNumber of cards: ${genCount}\nReturn JSON array now.`,
          },
        ],
        feature: "flashcards",
        cloudEndpoint: "/api/ai/flashcards",
        remoteConfig: {
          onDeviceEnabled: rc.onDeviceEnabled,
          charBudget: rc.onDeviceCharBudget,
        },
        temperature: 0.6,
        onSource: (src) => {
          sourceChosen = src;
        },
      });

      let parsed: FlashcardPair[] = [];
      try {
        parsed = JSON.parse(result.text);
      } catch {
        const s = result.text;
        const start = s.indexOf("[");
        const end = s.lastIndexOf("]");
        if (start >= 0 && end > start) parsed = JSON.parse(s.slice(start, end + 1));
      }
      parsed = parsed.filter((c) => c?.front && c?.back);
      if (!parsed.length) throw new Error("Model returned no usable cards.");

      recordRun({ source: result.source, latencyMs: result.latencyMs });
      if (result.source === "on-device") {
        logUsage({
          source: result.source,
          modelName: result.modelName,
          feature: "flashcards",
          inputChars: result.inputChars,
          outputChars: result.outputChars,
          latencyMs: result.latencyMs,
          success: true,
        });
      }

      await fetch(`/api/decks/${active.id}/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: parsed }),
      });
      await loadDeck(active.id);

      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "flashcards",
          title: `Generated ${parsed.length} cards: ${genTopic}`,
          detail: `via ${result.modelName}`,
          xpEarned: 10,
          modelSource: result.source,
        }),
      });

      toast.success(
        result.source === "on-device" ? "Cards generated on-device" : "Cards generated via cloud",
        { description: `${parsed.length} cards · ${result.latencyMs}ms` }
      );
      setGenTopic("");
    } catch (err) {
      toast.error("Generation failed", { description: (err as Error).message });
    } finally {
      setGenerating(false);
    }
  }

  const dueCards = active?.cards.filter((c) => isDue(c.dueAt)) ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      {/* deck list */}
      <Card className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden">
        <div className="border-b border-border/60 p-3">
          <Button onClick={createDeck} size="sm" className="w-full">
            <Plus className="mr-1.5 h-4 w-4" /> New deck
          </Button>
        </div>
        <ScrollArea className="flex-1 agni-scroll">
          <div className="space-y-1 p-2">
            {!loaded && (
              <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
            )}
            {loaded && decks.length === 0 && (
              <div className="p-6 text-center">
                <Layers className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                <p className="text-xs text-muted-foreground">No decks yet.</p>
              </div>
            )}
            {decks.map((d) => (
              <button
                key={d.id}
                onClick={() => loadDeck(d.id)}
                className={cn(
                  "block w-full rounded-md border border-transparent p-2.5 text-left transition-colors",
                  active?.id === d.id ? "border-primary/30 bg-primary/10" : "hover:bg-muted/60"
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  <span className="truncate text-sm font-medium">{d.title}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {d.subject}
                  </Badge>
                  <span>{d._count?.cards ?? 0} cards</span>
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </Card>

      {/* deck detail / review */}
      <Card className="flex flex-col overflow-hidden">
        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <Brain className="h-12 w-12 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Select or create a deck to start reviewing.
            </p>
            <p className="max-w-xs text-[11px] text-muted-foreground">
              Scheduling (FSRS-6 via ts-fsrs) runs on your device — reviews work offline. Card generation
              uses the hybrid AI model.
            </p>
          </div>
        ) : reviewing ? (
          <ReviewSession
            deck={active}
            cards={dueCards}
            onExit={async () => {
              setReviewing(false);
              await loadDeck(active.id);
              await loadDecks();
            }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-border/60 p-3">
              <Input
                value={active.title}
                onChange={() => {}}
                className="min-w-[160px] flex-1 border-0 bg-transparent px-1 text-base font-semibold focus-visible:ring-0"
                readOnly
              />
              <Badge variant="secondary" className="capitalize">
                {active.source}
              </Badge>
              <Badge variant="outline">{active.cards.length} cards</Badge>
              <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400">
                <Clock className="mr-1 h-3 w-3" />
                {dueCards.length} due
              </Badge>
              <Button variant="ghost" size="icon" onClick={() => deleteDeck(active.id)} title="Delete deck">
                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-2">
              {/* left: generate + add */}
              <div className="flex flex-col gap-3 overflow-y-auto agni-scroll p-3">
                <div className="rounded-lg border border-border/60 bg-card/40 p-3">
                  <Label className="text-xs font-medium">Generate cards with AI</Label>
                  <Input
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    placeholder="e.g. French verbs, cell parts, Python keywords…"
                    className="mt-1.5"
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <Label className="text-xs">Count: {genCount}</Label>
                    <input
                      type="range"
                      min={3}
                      max={15}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value))}
                      className="flex-1 accent-primary"
                    />
                  </div>
                  <Button
                    onClick={generate}
                    disabled={generating}
                    size="sm"
                    className="mt-2 w-full bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                  >
                    {generating ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-1.5 h-4 w-4" />
                    )}
                    {generating ? "Generating…" : "Generate"}
                  </Button>
                </div>

                <div className="rounded-lg border border-border/60 bg-card/40 p-3">
                  <Label className="text-xs font-medium">Add a card manually</Label>
                  <Input
                    value={newFront}
                    onChange={(e) => setNewFront(e.target.value)}
                    placeholder="Front (question)"
                    className="mt-1.5"
                  />
                  <Textarea
                    value={newBack}
                    onChange={(e) => setNewBack(e.target.value)}
                    placeholder="Back (answer)"
                    className="mt-1.5 min-h-[60px] resize-none text-sm"
                  />
                  <Button
                    onClick={addCard}
                    disabled={!newFront.trim() || !newBack.trim()}
                    size="sm"
                    variant="outline"
                    className="mt-2 w-full"
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Add card
                  </Button>
                </div>
              </div>

              {/* right: cards list */}
              <div className="flex flex-col overflow-hidden border-t border-border/60 md:border-t-0 md:border-l">
                <div className="border-b border-border/40 px-3 py-2 text-xs font-medium text-muted-foreground">
                  Cards ({active.cards.length})
                </div>
                <div className="flex-1 overflow-y-auto agni-scroll p-2">
                  {active.cards.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
                      <Layers className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-xs text-muted-foreground">
                        No cards yet. Generate some with AI or add manually.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {active.cards.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-md border border-border/60 bg-card/40 p-2.5"
                        >
                          <div className="text-sm font-medium">{c.front}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">{c.back}</div>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-1.5 py-0 text-[9px]",
                                isDue(c.dueAt)
                                  ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                                  : "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                              )}
                            >
                              {isDue(c.dueAt) ? "due now" : `in ${intervalLabel(c.scheduledDays)}`}
                            </Badge>
                            <span>reps {c.reps}</span>
                            <span>stability {c.stability.toFixed(1)}d</span>
                            <span className="capitalize">{stateLabel(c.state)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* review button */}
            <div className="border-t border-border/60 p-3">
              <Button
                onClick={() => {
                  if (dueCards.length === 0) {
                    toast.info("No cards due right now.", {
                      description: "Come back later or add more cards.",
                    });
                    return;
                  }
                  setReviewing(true);
                }}
                disabled={dueCards.length === 0}
                className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 text-white"
              >
                <Brain className="mr-2 h-4 w-4" />
                Review {dueCards.length} due card{dueCards.length === 1 ? "" : "s"}
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function ReviewSession({
  deck,
  cards,
  onExit,
}: {
  deck: DeckFull;
  cards: CardT[];
  onExit: () => void;
}) {
  const [queue, setQueue] = React.useState<CardT[]>(cards);
  const [idx, setIdx] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [done, setDone] = React.useState(0);
  const [finished, setFinished] = React.useState(false);

  const current = queue[idx];

  async function rate(q: FSRSRating) {
    if (!current) return;
    const next = fsrsReview(
      {
        stability: current.stability,
        difficulty: current.difficulty,
        reps: current.reps,
        lapses: current.lapses,
        state: current.state,
        scheduledDays: current.scheduledDays,
        dueAt: current.dueAt,
        lastReview: current.lastReview,
      },
      q
    );
    await fetch(`/api/cards/${current.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    setDone((d) => d + 1);
    setFlipped(false);
    if (idx + 1 >= queue.length) {
      setFinished(true);
      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "flashcards",
          title: `Reviewed ${queue.length} cards: ${deck.title}`,
          detail: `${done + 1} reviews`,
          xpEarned: queue.length * 2,
          modelSource: "on-device",
        }),
      });
    } else {
      setIdx((i) => i + 1);
    }
  }

  if (finished) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-500/20 to-amber-500/20">
          <Check className="h-8 w-8 text-emerald-500" />
        </div>
        <h3 className="text-lg font-semibold">Session complete!</h3>
        <p className="text-sm text-muted-foreground">
          You reviewed {done} cards. FSRS rescheduled each one on your device.
        </p>
        <div className="flex gap-2">
          <Button onClick={onExit} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
            Back to deck
          </Button>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-sm text-muted-foreground">Nothing to review.</p>
        <Button onClick={onExit} variant="outline">Back</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Layers className="h-3.5 w-3.5 text-primary" />
          <span className="font-medium">{deck.title}</span>
          <span>·</span>
          <span>{idx + 1} / {queue.length}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onExit}>
          <X className="mr-1 h-4 w-4" /> Exit
        </Button>
      </div>

      {/* card */}
      <div className="flex flex-1 items-center justify-center">
        <button
          onClick={() => setFlipped((f) => !f)}
          className="group relative flex min-h-[280px] w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-2xl border border-border/60 bg-card p-8 text-center shadow-lg transition-all hover:border-primary/40"
        >
          <div className="absolute left-3 top-3 text-[10px] uppercase tracking-wide text-muted-foreground">
            {flipped ? "Back" : "Front"}
          </div>
          <div className="absolute right-3 top-3">
            <Badge variant="outline" className="text-[10px]">
              reps {current.reps} · S {current.stability.toFixed(1)}d · {stateLabel(current.state)}
            </Badge>
          </div>
          <p className="text-lg font-medium">{flipped ? current.back : current.front}</p>
          {!flipped && (
            <p className="mt-4 text-xs text-muted-foreground">
              Tap to reveal answer
            </p>
          )}
          <ChevronRight className="absolute bottom-3 right-3 h-4 w-4 rotate-90 text-muted-foreground transition-transform group-hover:translate-y-0.5" />
        </button>
      </div>

      {/* rating */}
      <div className="mt-4">
        {!flipped ? (
          <Button
            onClick={() => setFlipped(true)}
            variant="outline"
            className="w-full"
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Reveal answer
          </Button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <button
                key={r.label}
                onClick={() => rate(r.q)}
                className={cn(
                  "rounded-lg border border-border/60 px-2 py-2.5 text-sm font-medium transition-transform active:scale-95",
                  r.tone
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Rating runs FSRS locally — your next review is scheduled offline.
        </p>
      </div>
    </div>
  );
}
