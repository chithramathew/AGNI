// AGNI — Studio Files tab: device-local attachments with deterministic
// redaction and an exact preview of what would be submitted to the cloud.
// The same input always produces the same output — no randomness anywhere.

"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Eye,
  FileText,
  Lock,
  Paperclip,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCollection } from "@/lib/offline/hooks";
import { collection, uuid } from "@/lib/offline/localdb";
import { buildSubmission, redact, StudioProject } from "@/lib/studio";
import { useAgniStore } from "@/lib/store";

export function FilesTab({
  goTab,
  activeId,
  setActiveId,
}: {
  goTab: (t: "plans") => void;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
}) {
  const projects = useCollection<StudioProject>("studioProjects");
  const [pasted, setPasted] = useState("");
  const [pastedName, setPastedName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const mode = useAgniStore((s) => s.aiMode);

  const active = useMemo(
    () => projects.find((p) => p.id === activeId) ?? null,
    [projects, activeId],
  );

  const addFile = (name: string, content: string) => {
    if (!active) return;
    collection<StudioProject>("studioProjects").set(active.id, {
      files: [...active.files, { id: uuid(), name, content, include: true }],
      updatedAt: Date.now(),
    });
  };

  const toggleInclude = (fileId: string, include: boolean) => {
    if (!active) return;
    collection<StudioProject>("studioProjects").set(active.id, {
      files: active.files.map((f) => (f.id === fileId ? { ...f, include } : f)),
      updatedAt: Date.now(),
    });
  };

  const removeFile = (fileId: string) => {
    if (!active) return;
    collection<StudioProject>("studioProjects").set(active.id, {
      files: active.files.filter((f) => f.id !== fileId),
      updatedAt: Date.now(),
    });
  };

  const onUpload = async (files: FileList | null) => {
    if (!files || !active) return;
    for (const f of Array.from(files).slice(0, 5)) {
      if (f.size > 512_000) continue; // 512 KB safety cap
      const content = await f.text();
      addFile(f.name, content);
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  // ── project picker ──
  if (!active) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 max-w-3xl">
        <Card className="py-0 border-primary/25 bg-gradient-to-br from-primary/5 to-transparent">
          <CardContent className="p-4 sm:p-5 space-y-2">
            <div className="text-sm font-bold flex items-center gap-2 text-primary">
              <Lock className="size-4" /> Redaction is deterministic — and it happens here, on your device
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Attach text files to a plan, review exactly what the cloud would receive, and approve
              each attachment individually. Raw file contents never leave this device — only the
              redacted preview below is ever submitted, and only for attachments you include.
            </p>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">
          {projects.length === 0
            ? "You need a plan first — create one in the Plans tab."
            : "Choose the plan whose attachments you want to manage:"}
        </p>

        {projects.length === 0 ? (
          <Button size="sm" onClick={() => goTab("plans")}>Go to Plans → create one</Button>
        ) : (
          <div className="grid gap-2">
            {projects.map((p) => (
              <Card key={p.id} className="py-0 hover:border-primary/35 transition-colors">
                <CardContent className="p-3.5 flex items-center gap-3">
                  <FileText className="size-4 text-primary shrink-0" />
                  <button className="flex-1 min-w-0 text-left" onClick={() => setActiveId(p.id)}>
                    <div className="text-sm font-bold truncate">{p.title || "Untitled plan"}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {p.files.length} attachment{p.files.length === 1 ? "" : "s"}
                    </div>
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </motion.div>
    );
  }

  // ── redaction preview for the current project ──
  const submission = buildSubmission(active);
  const briefOnly = redact(
    [
      active.title && `Project title: ${active.title}`,
      active.community && `Community: ${active.community}`,
      active.needs && `Needs:\n${active.needs}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  );

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setActiveId(null)}>
          ← All plans
        </Button>
        <div className="ml-auto text-xs text-muted-foreground truncate">
          {active.title || "Untitled plan"}
        </div>
      </div>

      {/* add attachments */}
      <Card className="py-0">
        <CardContent className="p-4 space-y-3">
          <div className="text-sm font-bold flex items-center gap-2">
            <Paperclip className="size-4 text-primary" /> Add an attachment
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="fl-name">Name</Label>
              <Textarea
                id="fl-name"
                rows={1}
                value={pastedName}
                onChange={(e) => setPastedName(e.target.value)}
                placeholder="e.g. survey-notes.txt"
                className="resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Upload a text file (.txt / .md, ≤ 512 KB)</Label>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.markdown,.csv,.json,text/plain"
                multiple
                onChange={(e) => void onUpload(e.target.files)}
                className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-xs file:font-bold file:text-foreground hover:file:bg-secondary/70"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fl-paste">…or paste text</Label>
            <Textarea
              id="fl-paste"
              rows={3}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="Paste notes, survey excerpts, meeting minutes…"
            />
          </div>
          <Button
            size="sm"
            disabled={pasted.trim().length < 3}
            onClick={() => {
              addFile(pastedName.trim() || `pasted-${new Date().toISOString().slice(0, 10)}.txt`, pasted);
              setPasted("");
              setPastedName("");
            }}
          >
            <Upload className="size-3.5" /> Attach to this device
          </Button>
          <p className="text-[11px] text-muted-foreground">
            Attachments are stored on this device only. They are never synced and never uploaded
            raw — see the exact redacted preview below.
          </p>
        </CardContent>
      </Card>

      {/* attachment list */}
      {active.files.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold">Attachments ({active.files.length})</h3>
          {active.files.map((f) => {
            const r = redact(f.content);
            return (
              <Card key={f.id} className="py-0">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <FileText className="size-4 text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold truncate">{f.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {f.content.length.toLocaleString()} chars · {r.count} redaction{r.count === 1 ? "" : "s"}
                        {r.count > 0 && ` (${r.byRule.map((b) => `${b.count} ${b.rule}`).join(", ")})`}
                      </div>
                    </div>
                    <Switch
                      checked={f.include}
                      onCheckedChange={(v) => toggleInclude(f.id, v)}
                      aria-label={`Include ${f.name} in cloud submissions`}
                    />
                    <Button variant="ghost" size="icon" aria-label="Remove attachment" onClick={() => removeFile(f.id)}>
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <details className="group">
                    <summary className="text-[11px] font-bold text-muted-foreground cursor-pointer select-none flex items-center gap-1.5">
                      <Eye className="size-3" /> Preview redacted output (exactly what the cloud would receive)
                    </summary>
                    <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-secondary/60 p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words">
                      {r.text || "(empty)"}
                    </pre>
                  </details>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* exact submission preview */}
      <Card className="py-0 border-primary/25">
        <CardContent className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-bold flex items-center gap-2 text-primary">
              <ShieldCheck className="size-4" /> Exact submission preview
            </div>
            <Badge variant="outline" className="font-bold tabular-nums">
              {submission.redactions} redactions
            </Badge>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            This is the byte-for-byte text that leaves this device when you draft with{" "}
            <strong className="text-foreground">
              {mode === "local" ? "any cloud-capable mode (Local only sends nothing)" : "cloud AI"}
            </strong>
            . Deterministic rules: emails, phone numbers, long identifiers, IBAN/SWIFT and IP
            addresses are replaced with numbered placeholders — the same input always produces
            this exact output.
          </p>
          <pre className="max-h-72 overflow-auto rounded-lg bg-zinc-950 text-zinc-100 p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap break-words">
            {submission.text || "(nothing to submit yet — fill the plan and attach files)"}
          </pre>
          <div className="text-[10px] text-muted-foreground">
            Brief redactions: {briefOnly.count}
            {briefOnly.byRule.length > 0 && ` (${briefOnly.byRule.map((b) => `${b.rule}: ${b.count}`).join(", ")})`}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
