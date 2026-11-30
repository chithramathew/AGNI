"use client";

import * as React from "react";
import {
  Plus,
  Pin,
  PinOff,
  Trash2,
  Sparkles,
  Save,
  Loader2,
  NotebookPen,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Markdown } from "./Markdown";
import { ModelBadge } from "./ModelBadge";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import { hybridGenerate, logUsage, type ModelSource } from "@/lib/hybrid-ai";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Note {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  subject: string;
  pinned: boolean;
  charCount: number;
  updatedAt: string;
}

const SUBJECTS = ["General", "Science", "Math", "History", "Language", "Code", "Art"];

export function NotesView() {
  const rc = useAgniStore((s) => s.remoteConfig);
  const recordRun = useAgniStore((s) => s.recordRun);

  const [notes, setNotes] = React.useState<Note[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Partial<Note>>({});
  const [saving, setSaving] = React.useState(false);
  const [summarizing, setSummarizing] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const r = await fetch("/api/notes");
      const d = (await r.json()) as { notes: Note[] };
      setNotes(d.notes);
      if (d.notes.length && !activeId) {
        setActiveId(d.notes[0].id);
        setDraft(d.notes[0]);
      }
    } finally {
      setLoaded(true);
    }
  }, [activeId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const active = notes.find((n) => n.id === activeId);

  function selectNote(n: Note) {
    setActiveId(n.id);
    setDraft(n);
  }

  async function createNote() {
    try {
      const r = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled note", subject: "General", content: "" }),
      });
      const d = (await r.json()) as { note: Note };
      setNotes((s) => [d.note, ...s]);
      selectNote(d.note);
      toast.success("Note created.");
    } catch {
      toast.error("Could not create note.");
    }
  }

  async function saveNote() {
    if (!active) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/notes/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          subject: draft.subject,
          content: draft.content,
        }),
      });
      const d = (await r.json()) as { note: Note };
      setNotes((s) => s.map((n) => (n.id === d.note.id ? d.note : n)));
      toast.success("Saved.");
    } catch {
      toast.error("Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin() {
    if (!active) return;
    const next = !active.pinned;
    await fetch(`/api/notes/${active.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: next }),
    });
    setNotes((s) => s.map((n) => (n.id === active.id ? { ...n, pinned: next } : n)));
    setDraft((d) => ({ ...d, pinned: next }));
  }

  async function deleteNote() {
    if (!active) return;
    await fetch(`/api/notes/${active.id}`, { method: "DELETE" });
    setNotes((s) => s.filter((n) => n.id !== active.id));
    setActiveId(null);
    setDraft({});
    toast.success("Note deleted.");
  }

  async function summarize() {
    if (!active || !draft.content?.trim()) {
      toast.error("Add some content first.");
      return;
    }
    setSummarizing(true);
    const text = draft.content;
    let sourceChosen: ModelSource = "cloud" as ModelSource;
    try {
      // Route via hybrid: short notes on-device, long ones to cloud.
      const result = await hybridGenerate({
        messages: [
          {
            role: "system",
            content:
              "Summarize the study note as a tight brief: 2-3 sentence overview + 4-6 bullet key points. Use markdown.",
          },
          { role: "user", content: `Summarize:\n\n${text}` },
        ],
        feature: "summarize",
        cloudEndpoint: "/api/ai/summarize",
        remoteConfig: {
          onDeviceEnabled: rc.onDeviceEnabled,
          charBudget: rc.summarizeThreshold,
        },
        temperature: 0.4,
        onSource: (src) => {
          sourceChosen = src;
        },
      });

      recordRun({ source: result.source, latencyMs: result.latencyMs });
      if (result.source === "on-device") {
        logUsage({
          source: result.source,
          modelName: result.modelName,
          feature: "summarize",
          inputChars: result.inputChars,
          outputChars: result.outputChars,
          latencyMs: result.latencyMs,
          success: true,
        });
      }

      const r = await fetch(`/api/notes/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary: result.text }),
      });
      const d = (await r.json()) as { note: Note };
      setNotes((s) => s.map((n) => (n.id === d.note.id ? d.note : n)));
      setDraft((d2) => ({ ...d2, summary: result.text }));

      // learning session + xp
      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "summarize",
          title: active.title,
          detail: `${text.length} chars via ${result.modelName}`,
          xpEarned: 8,
          modelSource: result.source,
        }),
      });

      toast.success(
        result.source === "on-device" ? "Summarized on-device" : "Summarized via cloud",
        { description: `${result.latencyMs}ms · ${result.outputChars} chars` }
      );
    } catch (err) {
      toast.error("Summarize failed", { description: (err as Error).message });
      logUsage({
        source: sourceChosen,
        modelName: sourceChosen === "on-device" ? "gemini-nano-4" : "gemini-cloud",
        feature: "summarize",
        inputChars: text.length,
        outputChars: 0,
        latencyMs: 0,
        success: false,
      });
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <AccountGate title="Study Notes need an account">
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* notes list */}
        <Card className="flex max-h-[calc(100vh-12rem)] flex-col overflow-hidden">
          <div className="border-b border-border/60 p-3">
            <Button onClick={createNote} size="sm" className="w-full">
              <Plus className="mr-1.5 h-4 w-4" /> New note
            </Button>
          </div>
          <ScrollArea className="flex-1 agni-scroll">
            <div className="space-y-1 p-2">
              {!loaded && (
                <div className="p-4 text-center text-xs text-muted-foreground">Loading…</div>
              )}
              {loaded && notes.length === 0 && (
                <div className="p-6 text-center">
                  <NotebookPen className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground">No notes yet.</p>
                </div>
              )}
              {notes.map((n) => (
                <button
                  key={n.id}
                  onClick={() => selectNote(n)}
                  className={cn(
                    "block w-full rounded-md border border-transparent p-2.5 text-left transition-colors",
                    activeId === n.id
                      ? "border-primary/30 bg-primary/10"
                      : "hover:bg-muted/60"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {n.pinned && <Pin className="h-3 w-3 text-primary" />}
                    <span className="truncate text-sm font-medium">{n.title}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                      {n.subject}
                    </Badge>
                    <span>{n.charCount} chars</span>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </Card>

        {/* editor */}
        <Card className="flex flex-col overflow-hidden">
          {!active ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                Select a note or create a new one to start writing.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-border/60 p-3">
                <Input
                  value={draft.title ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  className="min-w-[180px] flex-1 border-0 bg-transparent px-1 text-base font-semibold focus-visible:ring-0"
                  placeholder="Note title"
                />
                <select
                  value={draft.subject ?? "General"}
                  onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <Button variant="ghost" size="icon" onClick={togglePin} title="Pin">
                  {active.pinned ? (
                    <PinOff className="h-4 w-4 text-primary" />
                  ) : (
                    <Pin className="h-4 w-4" />
                  )}
                </Button>
                <Button variant="ghost" size="icon" onClick={deleteNote} title="Delete">
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>

              <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-2">
                {/* editor */}
                <div className="flex flex-col border-b border-border/60 md:border-b-0 md:border-r">
                  <div className="flex items-center justify-between border-b border-border/40 px-3 py-1.5 text-[11px] text-muted-foreground">
                    <span>Markdown editor</span>
                    <span>{draft.content?.length ?? 0} chars</span>
                  </div>
                  <Textarea
                    value={draft.content ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                    placeholder="Write your note in markdown…&#10;&#10;# Heading&#10;- bullet point&#10;**bold** text"
                    className="min-h-[300px] flex-1 resize-none rounded-none border-0 bg-transparent font-mono text-sm focus-visible:ring-0 md:min-h-0"
                  />
                  <div className="flex items-center justify-between gap-2 border-t border-border/40 p-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={summarize}
                      disabled={summarizing || !draft.content?.trim()}
                    >
                      {summarizing ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="mr-1.5 h-4 w-4 text-primary" />
                      )}
                      Summarize
                    </Button>
                    <Button
                      size="sm"
                      onClick={saveNote}
                      disabled={saving}
                      className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                    >
                      {saving ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-1.5 h-4 w-4" />
                      )}
                      Save
                    </Button>
                  </div>
                </div>

                {/* preview / summary */}
                <div className="flex flex-col overflow-hidden">
                  {draft.summary ? (
                    <>
                      <div className="flex items-center justify-between border-b border-border/40 px-3 py-1.5">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          AI Summary
                        </span>
                        <ModelBadge source="on-device" />
                      </div>
                      <div className="flex-1 overflow-y-auto agni-scroll p-3">
                        <Markdown content={draft.summary} />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                      <Sparkles className="h-8 w-8 text-primary/40" />
                      <p className="text-sm text-muted-foreground">
                        Hit <strong>Summarize</strong> to generate an AI brief.
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Runs on-device if your note is short, cloud if it&apos;s long.
                      </p>
                    </div>
                  )}
                  <div className="border-t border-border/40 p-3">
                    <Label className="mb-1 block text-[11px] text-muted-foreground">
                      Live preview
                    </Label>
                    <div className="max-h-40 overflow-y-auto agni-scroll rounded-md bg-muted/30 p-2">
                      <Markdown
                        content={draft.content || "*Nothing to preview yet.*"}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
    </AccountGate>
  );
}
