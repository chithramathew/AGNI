// AGNI — AI Tutor view: personalised chat (education-resources matrix),
// lesson grounding, and an offline fallback tutor that answers from cached
// lessons so the fire never goes out.

"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  BookOpen,
  Flame,
  Loader2,
  Send,
  Settings2,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { collection, getMeta, setMeta } from "@/lib/offline/localdb";
import { syncEngine } from "@/lib/offline/sync";
import { useCollection, useSyncStatus } from "@/lib/offline/hooks";
import { useAgniStore } from "@/lib/store";
import { GRADE_BANDS, READING_LEVELS, TEACHING_STYLES, TONES, buildTutorSystemPrompt } from "@/lib/ai/education";
import { getOnDeviceCapabilities, hybridGenerate, logUsage } from "@/lib/hybrid-ai";
import { LOCAL_MODEL_DOWNLOAD_NOTE, prepareLocalGemmaModel } from "@/lib/webllm-local";
import { getRemoteConfig, getAppCheckToken } from "@/lib/remote-config";
import { ChatDoc, ContentBundle, TutorPrefs } from "@/lib/types";
import { Markdown } from "./Markdown";
import { ModelBadge, OnDeviceStatusPill } from "./ModelBadge";
import { View } from "./AgniApp";

export function TutorView({
  bundle,
  lessonId,
  navigate,
}: {
  bundle: ContentBundle;
  lessonId?: string;
  navigate: (v: View) => void;
}) {
  const { prefs, setPrefs, name, aiMode } = useAgniStore();
  const sync = useSyncStatus();
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [engineNote, setEngineNote] = useState<string | null>(null);
  const [modelProgress, setModelProgress] = useState<number | null>(null);
  const [modelSetupError, setModelSetupError] = useState<string | null>(null);
  const [onDeviceAvail, setOnDeviceAvail] = useState<
    "available" | "downloadable" | "downloading" | "unavailable" | "checking"
  >("checking");
  const scrollRef = useRef<HTMLDivElement>(null);
  const chats = collection<ChatDoc>("chats");
  const messages = useCollection<ChatDoc>("chats");

  // probe the on-device engine once per tutor session (hybrid AI indicator)
  useEffect(() => {
    let alive = true;
    void import("@/lib/hybrid-ai").then(async (m) => {
      const caps = await m.getOnDeviceCapabilities();
      if (alive) setOnDeviceAvail(caps.availability);
    });
    return () => {
      alive = false;
    };
  }, []);

  // ── welcome DM: exactly-once, durable flag ──
  useEffect(() => {
    if (getMeta<boolean>("tutorWelcomed", false)) return;
    setMeta("tutorWelcomed", true);
    chats.add({
      role: "assistant",
      content: `## Welcome, ${name || "learner"}! 👋
I'm **AGNI**, your personal tutor — the fire that keeps your learning lit.

I adapt to *your* reading level, grade band, teaching style and tone (tune me with **Tune tutor**). Ask me anything, or try the quick actions below:

**1.** Explain something simply
**2.** Quiz you on a topic
**3.** Work through an example
**4.** Plan your revision

Local-only keeps prompts on this device. Prepare Gemma once while online, then it can answer offline. 🔥`,
      createdAt: Date.now(),
      offline: true,
    });
  }, []);

  // grounding lesson
  const lesson = (() => {
    if (!lessonId) return null;
    for (const c of bundle.courses)
      for (const ch of c.chapters) {
        const l = ch.lessons.find((x) => x.id === lessonId);
        if (l) return { title: l.title, content: l.content, id: l.id };
      }
    return null;
  })();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    await sendText(text);
  };

  const sendText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || thinking) return;
    const userMsg = chats.add({ role: "user", content: text, createdAt: Date.now() });
    void userMsg;

    // ── offline fallback tutor: retrieval over cached lessons ──
    if (!sync.online && aiMode !== "local") {
      setTimeout(() => {
        const words = text.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        let best: { title: string; excerpt: string; id: string; score: number } | null = null;
        for (const c of bundle.courses)
          for (const ch of c.chapters)
            for (const l of ch.lessons) {
              const hay = `${l.title} ${l.summary} ${l.content}`.toLowerCase();
              const score = words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
              if (score > 0 && (!best || score > best.score)) {
                best = {
                  title: l.title,
                  id: l.id,
                  excerpt: l.summary,
                  score,
                };
              }
            }
        const reply = best
          ? `## Offline answer — from your cached lessons\nI found the closest match to **"${text}"** in your offline library:\n\n**${best.title}** — ${best.excerpt}\n\nOpen the lesson for the full explanation. Connect to the internet for a full AI answer, or ask me to explain another cached topic.`
          : `## Offline mode\nI couldn't match that to your cached lessons, and the full AI needs a connection. Meanwhile you can:\n- browse a subject from Home and read lessons offline,\n- review your AI notes and past test results,\n- come back online and I'll answer in full.`;
        chats.add({ role: "assistant", content: reply, createdAt: Date.now(), offline: true });
      }, 400);
      return;
    }

    // ── online: hybrid AI tutor — on-device (Gemini Nano) first, cloud fallback ──
    setThinking(true);
    setEngineNote(null);
    try {
      const history = messages
        .filter((m) => !m.offline)
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));
      const system = buildTutorSystemPrompt(prefs, lesson ? { title: lesson.title, content: lesson.content } : null);

      const rc = aiMode === "local"
        ? useAgniStore.getState().remoteConfig
        : await getRemoteConfig();
      const appCheckToken = aiMode === "local" ? undefined : await getAppCheckToken();
      const result = await hybridGenerate({
        messages: [
          { role: "system", content: system },
          ...history,
          { role: "user", content: text },
        ],
        feature: "chat",
        cloudEndpoint: "/api/ai/tutor",
        remoteConfig: { onDeviceEnabled: rc.onDeviceEnabled, charBudget: rc.onDeviceCharBudget },
        temperature: 0.5,
        deviceId: syncEngine.deviceId,
        appCheckToken,
        onSource: (s, reason) =>
          setEngineNote(s === "on-device" ? "Answering on-device…" : reason ?? null),
      });

      chats.add({
        role: "assistant",
        content: result.text,
        createdAt: Date.now(),
        modelSource: result.source,
        modelName: result.modelName,
        latencyMs: result.latencyMs,
      });
      void logUsage({
        source: result.source,
        modelName: result.modelName,
        feature: "chat",
        inputChars: result.inputChars,
        outputChars: result.outputChars,
        latencyMs: result.latencyMs,
        success: true,
        deviceId: syncEngine.deviceId,
      });
    } catch {
      chats.add({
        role: "assistant",
        content:
          "⚠ I couldn't reach the AI service just now. Check your connection and try again — everything else in AGNI keeps working offline.",
        createdAt: Date.now(),
        offline: true,
      });
    } finally {
      setThinking(false);
      setEngineNote(null);
    }
  };

  const clearChat = () => {
    messages.forEach((m) => chats.remove(m.id));
  };

  const PrefsPanel = (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Reading level</Label>
        <Select value={prefs.readingLevel} onValueChange={(v) => setPrefs({ readingLevel: v as TutorPrefs["readingLevel"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(READING_LEVELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                <span className="font-semibold">{v.label}</span>
                <span className="text-muted-foreground"> — {v.wpm}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground leading-snug">
          {READING_LEVELS[prefs.readingLevel]?.guidance}
        </p>
      </div>
      <div className="space-y-2">
        <Label>Grade band</Label>
        <Select value={prefs.grade} onValueChange={(v) => setPrefs({ grade: v as TutorPrefs["grade"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(GRADE_BANDS).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                <span className="font-semibold">{v.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground leading-snug">{GRADE_BANDS[prefs.grade]?.guidance}</p>
      </div>
      <div className="space-y-2">
        <Label>Teaching style</Label>
        <Select value={prefs.teachingStyle} onValueChange={(v) => setPrefs({ teachingStyle: v as TutorPrefs["teachingStyle"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(TEACHING_STYLES).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                <span className="font-semibold">{v.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground leading-snug">{TEACHING_STYLES[prefs.teachingStyle]?.guidance}</p>
      </div>
      <div className="space-y-2">
        <Label>Tone</Label>
        <Select value={prefs.tone} onValueChange={(v) => setPrefs({ tone: v as TutorPrefs["tone"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(TONES).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                <span className="font-semibold">{v.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground leading-snug">{TONES[prefs.tone]?.guidance}</p>
      </div>
      <p className="text-[11px] text-muted-foreground leading-snug border-t pt-3">
        Your personalisation matrix — prefs sync to the cloud with your profile.
      </p>
    </div>
  );

  return (
    <div className="h-[calc(100dvh-12.5rem)] lg:h-[calc(100dvh-9rem)] flex flex-col max-w-3xl mx-auto">
      {/* ── header ── */}
      <div className="flex items-center gap-3 pb-3">
        <div className="relative size-11 rounded-2xl overflow-hidden agni-fire-ring shrink-0">
          <Image src="/assets/agni-logo.png" alt="AGNI tutor" fill className="object-cover" sizes="44px" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold leading-tight">
            AGNI <span className="agni-gradient-text">Tutor</span>
          </h1>
          <div className="text-[11px] text-muted-foreground truncate">
            {lesson ? (
              <span className="inline-flex items-center gap-1 text-primary font-semibold">
                <BookOpen className="size-3" /> grounded in “{lesson.title}”
                <button className="underline underline-offset-2 ml-1" onClick={() => navigate({ t: "tutor" })}>
                  clear
                </button>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                {READING_LEVELS[prefs.readingLevel]?.label} · {GRADE_BANDS[prefs.grade]?.label} ·{" "}
                {TEACHING_STYLES[prefs.teachingStyle]?.label} · {TONES[prefs.tone]?.label}
              </span>
            )}
          </div>
        </div>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2 shrink-0">
              <Settings2 className="size-4" /> <span className="hidden sm:inline">Tune tutor</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[340px] sm:max-w-sm overflow-y-auto">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" /> Tutor personalisation
              </SheetTitle>
            </SheetHeader>
            <div className="px-4 pb-8">{PrefsPanel}</div>
          </SheetContent>
        </Sheet>

        {messages.length > 0 && (
          <Button variant="ghost" size="icon" aria-label="Clear chat" onClick={clearChat}>
            <X className="size-4" />
          </Button>
        )}
      </div>

      <div className="pb-2 flex flex-wrap items-center gap-2">
        <OnDeviceStatusPill availability={onDeviceAvail} className="text-[10px]" />
        {onDeviceAvail === "downloadable" && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[10px]"
            disabled={modelProgress !== null}
            onClick={() => {
              setModelProgress(0);
              setEngineNote("Preparing local Gemma…");
              void prepareLocalGemmaModel((progress, message) => {
                setModelProgress(Math.round(progress * 100));
                setEngineNote(message || `Downloading local model · ${Math.round(progress * 100)}%`);
              }).then(async () => {
                setOnDeviceAvail("available");
                setModelProgress(null);
                setEngineNote(null);
              }).catch((error: unknown) => {
                setModelProgress(null);
                setEngineNote(null);
                setOnDeviceAvail("downloadable");
                setModelSetupError(error instanceof Error ? error.message : "Local model setup failed.");
              });
            }}
          >
            {modelProgress === null ? "Prepare local Gemma" : `Preparing ${modelProgress}%`}
          </Button>
        )}
      </div>
      {onDeviceAvail === "downloadable" && (
        <p className="-mt-1 mb-2 text-[10px] text-muted-foreground">{LOCAL_MODEL_DOWNLOAD_NOTE}</p>
      )}
      {modelSetupError && <p role="alert" className="mb-2 text-xs text-destructive">{modelSetupError}</p>}

      {!sync.online && (
        <div className="mb-2 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-2">
          <WifiOff className="size-4 shrink-0" />
          Offline mode — I answer from your cached lessons. Full AI returns with a connection.
        </div>
      )}

      {/* ── messages ── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 pr-1 -mr-1">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-6 py-10">
            <motion.div
              animate={{ scale: [1, 1.06, 1] }}
              transition={{ repeat: Infinity, duration: 2.4 }}
              className="relative size-24 rounded-3xl overflow-hidden agni-fire-ring"
            >
              <Image src="/assets/agni-logo.png" alt="" fill className="object-cover" sizes="96px" />
            </motion.div>
            <div>
              <h2 className="text-xl font-extrabold">Ask me anything</h2>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                I adapt to your reading level, grade band, teaching style and tone. Ask a
                question, or open any lesson and tap “Ask AGNI”.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {["Explain photosynthesis simply", "Why is √2 irrational?", "Quiz me on fractions", "Help me plan exam revision"].map(
                (s) => (
                  <button
                    key={s}
                    onClick={() => setInput(s)}
                    className="rounded-full border bg-secondary/50 px-3.5 py-1.5 text-xs font-semibold hover:border-primary/40 hover:bg-secondary transition-colors"
                  >
                    {s}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn("flex gap-2.5", m.role === "user" ? "justify-end" : "justify-start")}
          >
            {m.role === "assistant" && (
              <div className="relative size-8 rounded-xl overflow-hidden shrink-0 mt-1 border">
                <Image src="/assets/agni-logo.png" alt="" fill className="object-cover" sizes="32px" />
              </div>
            )}
            <div
              className={cn(
                "max-w-[82%] rounded-2xl px-4 py-3",
                m.role === "user"
                  ? "bg-primary text-primary-foreground rounded-br-md"
                  : "bg-card border rounded-bl-md",
              )}
            >
              {m.role === "user" ? (
                <p className="text-sm leading-relaxed">{m.content}</p>
              ) : (
                <>
                  {m.offline && (
                    <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      <WifiOff className="size-2.5" /> offline answer
                    </span>
                  )}
                  {!m.offline && m.modelSource && (
                    <ModelBadge
                      source={m.modelSource}
                      modelName={m.modelName}
                      latencyMs={m.latencyMs}
                      className="mb-1.5"
                    />
                  )}
                  <Markdown content={m.content} className="text-sm" />
                </>
              )}
            </div>
          </motion.div>
        ))}

        {thinking && (
          <div className="flex gap-2.5">
            <div className="relative size-8 rounded-xl overflow-hidden shrink-0 mt-1 border">
              <Image src="/assets/agni-logo.png" alt="" fill className="object-cover" sizes="32px" />
            </div>
            <div className="bg-card border rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-2">
              <Flame className="size-4 text-primary animate-pulse" />
              <span className="text-sm text-muted-foreground">
                {engineNote ?? "AGNI is thinking…"}
              </span>
            </div>
          </div>
        )}
      </div>

        {/* ── input ── */}
      <div className="pt-3 pb-1">
        {/* numbered quick replies (numbered menus) */}
        <div className="flex gap-1.5 flex-wrap mb-2">
          {[
            { n: 1, label: "Explain simply", message: "Explain this to me simply, step by step" },
            { n: 2, label: "Quiz me", message: "Quiz me on this topic, one question at a time" },
            { n: 3, label: "Give an example", message: "Give me a worked example I can follow" },
            { n: 4, label: "Plan my revision", message: "Help me plan my revision for this topic" },
          ].map((q) => (
            <button
              key={q.n}
              onClick={() => void sendText(q.message)}
              disabled={thinking}
              className="inline-flex items-center gap-1.5 rounded-full border bg-secondary/50 px-3 py-1.5 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-secondary disabled:opacity-50"
            >
              <span className="grid size-4 place-items-center rounded-full bg-primary/15 text-primary text-[10px] font-extrabold tabular-nums">
                {q.n}
              </span>
              {q.label}
            </button>
          ))}
        </div>
        <Card className="py-0 border-primary/20 focus-within:border-primary/50 transition-colors">
          <CardContent className="p-2 flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={lesson ? `Ask about "${lesson.title}"…` : "Ask AGNI anything… (Shift+Enter for a new line)"}
              rows={1}
              className="flex-1 resize-none bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground max-h-32"
              aria-label="Message AGNI tutor"
            />
            <Button size="icon" className="rounded-xl shrink-0" onClick={() => void send()} disabled={!input.trim() || thinking} aria-label="Send">
              {thinking ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </Button>
          </CardContent>
        </Card>
        <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
          Chats stay on this device by default. Cloud AI is used only when you choose Hybrid, Cloud-first, or Cloud mode.
        </p>
      </div>
    </div>
  );
}
