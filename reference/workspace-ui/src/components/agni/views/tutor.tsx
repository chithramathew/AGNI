"use client";

import * as React from "react";
import {
  Send,
  Plus,
  Trash2,
  Sparkles,
  Cpu,
  Cloud,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Markdown } from "../markdown";
import { ModelBadge } from "../model-badge";
import { useAgniStore } from "@/lib/store";
import { hybridGenerate, logUsage, type HybridChatMessage, type ModelSource } from "@/lib/hybrid-ai";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  modelSource: ModelSource;
  modelName: string;
  latencyMs: number;
  createdAt: string;
}

interface ChatSession {
  id: string;
  title: string;
  topic: string;
  messages: ChatMsg[];
}

// On-device exchanges stay in the browser only (privacy). Keyed by sessionId.
const LS_KEY = "agni-chat-local";
function loadLocalMessages(sessionId: string): ChatMsg[] {
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") as Record<string, ChatMsg[]>;
    return all[sessionId] ?? [];
  } catch {
    return [];
  }
}
function saveLocalMessages(sessionId: string, msgs: ChatMsg[]) {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") as Record<string, ChatMsg[]>;
    all[sessionId] = [...(all[sessionId] ?? []), ...msgs];
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}
function clearLocalMessages(sessionId: string) {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") as Record<string, ChatMsg[]>;
    delete all[sessionId];
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

const SUGGESTIONS = [
  "Explain photosynthesis like I'm 10",
  "What's the difference between RAM and ROM?",
  "Summarize the water cycle in 3 steps",
  "Give me 5 Spanish greetings with meanings",
];

const TUTOR_SYSTEM =
  "You are AGNI, a free hybrid AI tutor. Be warm, clear, and concise. " +
  "Use simple language, one short example, and markdown when helpful. " +
  "If the learner seems stuck, ask a gentle clarifying question.";

// Learning modes — pedagogy presets inspired by education-agent-skills.
// Each swaps the system prompt; short prompts still run on-device.
type Mode = "default" | "socratic" | "feynman" | "exam" | "recap";
const MODES: Array<{ id: Mode; label: string; emoji: string; system: string }> = [
  { id: "default", label: "Tutor", emoji: "✦", system: TUTOR_SYSTEM },
  {
    id: "socratic",
    label: "Socratic",
    emoji: "¿",
    system:
      "You are AGNI in SOCRATIC mode. Lead the learner with guided questions instead of giving answers directly. " +
      "After each turn, ask one question that surfaces the next step. Reveal answers only after the learner reasons through them. Keep it kind.",
  },
  {
    id: "feynman",
    label: "Feynman",
    emoji: "ƒ",
    system:
      "You are AGNI in FEYNMAN mode. Explain as if to a curious 12-year-old: simple words, vivid analogies, no jargon. " +
      "After explaining, ask the learner to teach it back to you in their own words so you can spot gaps.",
  },
  {
    id: "exam",
    label: "Exam prep",
    emoji: "✎",
    system:
      "You are AGNI in EXAM-PREP mode. Drill the learner with short, targeted questions one at a time. " +
      "After they answer, give crisp feedback: correct/incorrect, the key point, and the next question. Mimic a timed exam tone.",
  },
  {
    id: "recap",
    label: "Quick recap",
    emoji: "⚡",
    system:
      "You are AGNI in QUICK-RECAP mode. Answer in under 60 words. Give the essence and one example only. " +
      "Prefer bullets. Skip preamble. Ideal for on-device single-turn replies.",
  },
];

export function TutorView() {
  const user = useAgniStore((s) => s.user);
  const rc = useAgniStore((s) => s.remoteConfig);
  const recordRun = useAgniStore((s) => s.recordRun);

  const [mode, setMode] = React.useState<Mode>("default");
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [loadingSessions, setLoadingSessions] = React.useState(true);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const loadSessions = React.useCallback(async () => {
    try {
      const r = await fetch("/api/chats");
      const d = (await r.json()) as { chats: ChatSession[] };
      // Merge server (cloud) messages with localStorage (on-device) messages.
      const merged = d.chats.map((c) => {
        const local = loadLocalMessages(c.id);
        const all = [...(c.messages ?? []), ...local].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        return { ...c, messages: all };
      });
      setSessions(merged);
      if (merged.length && !activeId) setActiveId(merged[0].id);
    } catch {
      /* ignore */
    } finally {
      setLoadingSessions(false);
    }
  }, [activeId]);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [sessions, activeId]);

  async function newChat() {
    try {
      const r = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New chat", topic: "General" }),
      });
      const d = (await r.json()) as { chat: ChatSession };
      setSessions((s) => [{ ...d.chat, messages: [] }, ...s]);
      setActiveId(d.chat.id);
    } catch {
      toast.error("Could not create chat.");
    }
  }

  async function deleteChat(id: string) {
    try {
      await fetch(`/api/chats/${id}`, { method: "DELETE" });
      clearLocalMessages(id);
      setSessions((s) => s.filter((c) => c.id !== id));
      if (activeId === id) setActiveId(null);
      toast.success("Chat deleted.");
    } catch {
      toast.error("Could not delete chat.");
    }
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;

    let sessionId = activeId;
    if (!sessionId) {
      // create a chat lazily
      try {
        const r = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: content.slice(0, 40), topic: "General" }),
        });
        const d = (await r.json()) as { chat: ChatSession };
        sessionId = d.chat.id;
        setSessions((s) => [{ ...d.chat, messages: [] }, ...s]);
        setActiveId(d.chat.id);
      } catch {
        toast.error("Could not start chat.");
        return;
      }
    }

    const userMsg: ChatMsg = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      modelSource: "cloud",
      modelName: "",
      latencyMs: 0,
      createdAt: new Date().toISOString(),
    };
    setSessions((s) =>
      s.map((c) =>
        c.id === sessionId ? { ...c, messages: [...c.messages, userMsg] } : c
      )
    );
    setInput("");
    setBusy(true);

    // Build conversation history for the model — system prompt reflects the active learning mode
    const active = sessions.find((c) => c.id === sessionId);
    const modePrompt = MODES.find((m) => m.id === mode)?.system ?? TUTOR_SYSTEM;
    const history: HybridChatMessage[] = [
      { role: "system", content: modePrompt },
      ...(active?.messages ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: "user", content },
    ];

    let sourceChosen: ModelSource = "cloud";
    let fallbackReason: string | undefined;
    try {
      const result = await hybridGenerate({
        messages: history,
        feature: "chat",
        cloudEndpoint: "/api/ai/chat",
        remoteConfig: {
          onDeviceEnabled: rc.onDeviceEnabled,
          charBudget: rc.onDeviceCharBudget,
        },
        temperature: 0.7,
        topic: active?.topic,
        onSource: (src, reason) => {
          sourceChosen = src;
          fallbackReason = reason;
        },
      });

      recordRun({ source: result.source, latencyMs: result.latencyMs, fallbackReason });
      // On-device runs log usage client-side (counts only). Cloud/demo-fallback
      // runs are logged server-side by /api/ai/chat.
      if (result.source === "on-device") {
        logUsage({
          source: result.source,
          modelName: result.modelName,
          feature: "chat",
          inputChars: result.inputChars,
          outputChars: result.outputChars,
          latencyMs: result.latencyMs,
          success: true,
        });
      }

      const assistantMsg: ChatMsg = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.text,
        modelSource: result.source,
        modelName: result.modelName,
        latencyMs: result.latencyMs,
        createdAt: new Date().toISOString(),
      };

      // PRIVACY: on-device exchanges stay in the browser (localStorage) only —
      // never sent to the server. Cloud/demo-fallback messages persist to the
      // server (the content already traversed the network).
      if (result.source === "cloud") {
        await Promise.all([
          fetch(`/api/chats/${sessionId}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              role: "user",
              content,
              modelSource: "cloud",
              modelName: "user",
              tokens: content.length,
              latencyMs: 0,
            }),
          }),
          fetch(`/api/chats/${sessionId}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              role: "assistant",
              content: result.text,
              modelSource: "cloud",
              modelName: result.modelName,
              tokens: result.outputChars,
              latencyMs: result.latencyMs,
            }),
          }),
        ]);
      } else {
        // on-device: store both messages locally only
        saveLocalMessages(sessionId, [userMsg, assistantMsg]);
      }

      // log a learning session (title only — no message content) for progress + streak
      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "chat",
          title: content.slice(0, 60),
          detail: `via ${result.modelName}`,
          modelSource: result.source,
        }),
      });

      setSessions((s) =>
        s.map((c) =>
          c.id === sessionId ? { ...c, messages: [...c.messages, assistantMsg] } : c
        )
      );

      if (result.demoFallback) {
        toast.message("Demo fallback", {
          description: "Firebase AI Logic not configured — using the z-ai cloud fallback.",
        });
      } else if (result.fallbackReason) {
        toast.message("Cloud fallback", { description: result.fallbackReason });
      } else if (result.source === "on-device") {
        toast.success("Ran on-device", {
          description: `${result.latencyMs}ms · stays on this device`,
        });
      }
    } catch (err) {
      toast.error("Generation failed", { description: (err as Error).message });
      logUsage({
        source: sourceChosen,
        modelName: sourceChosen === "on-device" ? "gemini-nano-4" : "z-ai-demo-fallback",
        feature: "chat",
        inputChars: content.length,
        outputChars: 0,
        latencyMs: 0,
        success: false,
      });
    } finally {
      setBusy(false);
    }
  }

  const active = sessions.find((c) => c.id === activeId);

  return (
    <div className="grid h-[calc(100vh-12rem)] grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
      {/* sessions list */}
      <Card className="hidden flex-col overflow-hidden lg:flex">
        <div className="border-b border-border/60 p-3">
          <Button onClick={newChat} size="sm" className="w-full">
            <Plus className="mr-1.5 h-4 w-4" /> New chat
          </Button>
        </div>
        <ScrollArea className="flex-1 agni-scroll">
          <div className="space-y-1 p-2">
            {loadingSessions && (
              <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
            )}
            {!loadingSessions && sessions.length === 0 && (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No chats yet. Start one!
              </div>
            )}
            {sessions.map((c) => (
              <div
                key={c.id}
                className={cn(
                  "group flex items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors",
                  activeId === c.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <button
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  onClick={() => setActiveId(c.id)}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{c.title}</span>
                </button>
                <button
                  className="opacity-0 transition-opacity group-hover:opacity-100"
                  onClick={() => deleteChat(c.id)}
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </Card>

      {/* chat window */}
      <Card className="flex flex-col overflow-hidden">
        {/* messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto agni-scroll p-4">
          {!active || active.messages.length === 0 ? (
            <EmptyState onPick={send} />
          ) : (
            <div className="space-y-4">
              {active.messages.map((m) => (
                <MessageBubble key={m.id} msg={m} userName={user?.name ?? "You"} />
              ))}
              {busy && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AGNI is thinking…
                </div>
              )}
            </div>
          )}
        </div>

        {/* input */}
        <div className="border-t border-border/60 p-3">
          {/* learning mode selector */}
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[11px] text-muted-foreground">Mode:</span>
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                disabled={busy}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  mode === m.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/60 text-muted-foreground hover:bg-muted/60"
                )}
                title={`${m.label} mode`}
              >
                <span className="text-primary">{m.emoji}</span>
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask AGNI anything — short questions may run on-device"
              disabled={busy}
              className="flex-1"
            />
            <Button
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
              className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-primary" /> Press Enter to send · Shift+Enter for newline
            </span>
            <span>
              On-device budget: {rc.onDeviceCharBudget} chars ·{" "}
              {rc.onDeviceEnabled ? "enabled" : "disabled"}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

function MessageBubble({ msg, userName }: { msg: ChatMsg; userName: string }) {
  const isUser = msg.role === "user";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold",
          isUser
            ? "bg-muted text-foreground"
            : "bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white"
        )}
      >
        {isUser ? userName.slice(0, 1).toUpperCase() : "A"}
      </div>
      <div className={cn("min-w-0 max-w-[80%]", isUser && "items-end")}>
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-medium">{isUser ? userName : "AGNI"}</span>
          {!isUser && msg.modelName && (
            <ModelBadge
              source={msg.modelSource}
              demoFallback={msg.modelName.includes("demo") || msg.modelName.includes("z-ai")}
            />
          )}
          {!isUser && msg.latencyMs > 0 && (
            <span className="text-[10px] text-muted-foreground">{msg.latencyMs}ms</span>
          )}
          {!isUser && msg.modelSource === "on-device" && (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">stays on device</span>
          )}
        </div>
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5",
            isUser
              ? "bg-primary/10 text-foreground"
              : "bg-card border border-border/60"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
          ) : (
            <Markdown content={msg.content} />
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-6 text-center">
      <div className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white shadow-xl shadow-orange-500/30">
        <Sparkles className="h-8 w-8" />
      </div>
      <div>
        <h3 className="text-lg font-semibold">Ask AGNI anything</h3>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Short questions can run fully on-device with Gemini Nano — private, instant,
          and free. Longer or complex prompts fall back to the cloud automatically.
        </p>
      </div>
      <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="group rounded-lg border border-border/60 bg-card/40 p-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span className="line-clamp-1">{s}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-emerald-500" /> On-device
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Cloud className="h-3.5 w-3.5 text-amber-500" /> Cloud fallback
        </span>
      </div>
    </div>
  );
}
