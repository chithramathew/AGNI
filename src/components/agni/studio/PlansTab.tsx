// AGNI — Studio Plans tab: local-first community-plan projects, mode-aware
// AI drafting with route receipts, and offline Markdown export.

"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FileDown,
  FilePlus2,
  Loader2,
  PenLine,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCollection, useSyncStatus } from "@/lib/offline/hooks";
import { collection, uuid } from "@/lib/offline/localdb";
import { syncEngine } from "@/lib/offline/sync";
import { getRemoteConfig } from "@/lib/remote-config";
import { generateWithMode } from "@/lib/hybrid-ai";
import {
  buildSubmission,
  downloadFile,
  emptyProject,
  exportMarkdown,
  modeLabel,
  RouteReceipt,
  slugify,
  StudioDraft,
  StudioProject,
} from "@/lib/studio";
import { useAgniStore } from "@/lib/store";
import { Markdown } from "../Markdown";
import { BusyLine, ReceiptCard, RefusalBanner } from "./ModeSwitch";

const FIELDS: { key: "needs" | "activities" | "budget" | "timeline"; label: string; placeholder: string; rows: number }[] = [
  { key: "needs", label: "Community needs", placeholder: "What problem does your community face? Who is affected?", rows: 4 },
  { key: "activities", label: "Planned activities", placeholder: "What will you actually do? Workshops, kits, training…", rows: 4 },
  { key: "budget", label: "Budget notes", placeholder: "Rough costs, quotes, what funding would cover…", rows: 3 },
  { key: "timeline", label: "Timeline", placeholder: "When does each phase happen?", rows: 3 },
];

export function PlansTab({
  goTab,
  activeId,
  setActiveId,
}: {
  goTab: (t: "files" | "funding") => void;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
}) {
  const projects = useCollection<StudioProject>("studioProjects");
  const sync = useSyncStatus();
  const mode = useAgniStore((s) => s.aiMode);
  const [drafting, setDrafting] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  const active = useMemo(
    () => projects.find((p) => p.id === activeId) ?? null,
    [projects, activeId],
  );

  const createProject = () => {
    const doc = collection<StudioProject>("studioProjects").add(emptyProject());
    setActiveId(doc.id);
  };

  const patch = (id: string, patchObj: Partial<StudioProject>) => {
    collection<StudioProject>("studioProjects").set(id, {
      ...patchObj,
      updatedAt: Date.now(),
    } as Partial<StudioProject>);
  };

  const remove = (id: string) => {
    collection<StudioProject>("studioProjects").remove(id);
    if (activeId === id) setActiveId(null);
  };

  // ── mode-aware draft (receipts prove which backend answered) ──
  const draft = async () => {
    if (!active) return;
    setRefusal(null);
    setDrafting(true);
    try {
      const { text, redactions } = buildSubmission(active);
      const config = await getRemoteConfig();
      const outcome = await generateWithMode({
        mode,
        messages: [
          {
            role: "system",
            content:
              "You are AGNI's community-plan drafting assistant. Turn the submitted (already redacted) brief into a fundable community project plan in Markdown with sections: Summary, Community needs, Objectives, Activities, Budget outline, Timeline, Risks & mitigations. Ground everything in the brief; under 600 words.",
          },
          { role: "user", content: text },
        ],
        cloudEndpoint: "/api/studio/draft",
        cloudBody: { mode, redactions },
        remoteConfig: {
          onDeviceEnabled: config.onDeviceEnabled,
          charBudget: config.onDeviceCharBudget,
        },
        deviceId: syncEngine.deviceId,
      });

      if (!outcome.ok) {
        setRefusal(outcome.refused);
        return;
      }

      const r = outcome.result;
      // The server receipt is authoritative when the cloud served the request
      // (it carries the true request id, model id and server-measured latency).
      const serverReceipt = r.data?.receipt as RouteReceipt | undefined;
      const receipt: RouteReceipt =
        serverReceipt && serverReceipt.source === r.source
          ? serverReceipt
          : {
              requestId: `local-${uuid()}`,
              mode,
              source: r.source,
              modelId: r.modelName,
              latencyMs: r.latencyMs,
              redactions,
              chars: r.inputChars,
              createdAt: Date.now(),
              fallbackReason: r.fallbackReason,
            };

      const newDraft: StudioDraft = {
        id: `draft-${uuid()}`,
        kind: "plan",
        markdown: r.text,
        receipt,
      };
      collection<StudioProject>("studioProjects").set(active.id, {
        drafts: [newDraft, ...active.drafts].slice(0, 12),
        updatedAt: Date.now(),
      });
    } finally {
      setDrafting(false);
    }
  };

  // ── editor ──
  if (active) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setActiveId(null)}>
            ← All plans
          </Button>
          <div className="ml-auto flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                downloadFile(
                  `${slugify(active.title || "community-plan")}.md`,
                  exportMarkdown(active),
                )
              }
            >
              <FileDown className="size-3.5" /> Export
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => void draft()} disabled={drafting}>
              {drafting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              Draft with AI ({modeLabel(mode)})
            </Button>
          </div>
        </div>

        {refusal && <RefusalBanner message={refusal} />}
        {drafting && <BusyLine label={`Drafting with ${modeLabel(mode)}…`} />}

        <Card className="py-0">
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="st-title">Plan title</Label>
                <Input
                  id="st-title"
                  value={active.title}
                  onChange={(e) => patch(active.id, { title: e.target.value })}
                  placeholder="e.g. Riverside after-school science club"
                  maxLength={120}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-org">Organisation</Label>
                <Input
                  id="st-org"
                  value={active.org}
                  onChange={(e) => patch(active.id, { org: e.target.value })}
                  placeholder="e.g. Jan Shikshan Kendra"
                  maxLength={120}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="st-community">Community</Label>
                <Input
                  id="st-community"
                  value={active.community}
                  onChange={(e) => patch(active.id, { community: e.target.value })}
                  placeholder="Who and where — e.g. 400 households along the canal belt"
                  maxLength={200}
                />
              </div>
            </div>

            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label htmlFor={`st-${f.key}`}>{f.label}</Label>
                <Textarea
                  id={`st-${f.key}`}
                  value={active[f.key]}
                  onChange={(e) => patch(active.id, { [f.key]: e.target.value } as Partial<StudioProject>)}
                  placeholder={f.placeholder}
                  rows={f.rows}
                />
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground border-t pt-3">
              <Badge variant="outline" className="gap-1 font-bold">
                <span className={cn("size-1.5 rounded-full", sync.online ? "bg-emerald-500" : "bg-red-500")} />
                {sync.online ? "saved locally + queued to sync" : "saved locally — offline"}
              </Badge>
              <button className="underline underline-offset-2 hover:text-foreground" onClick={() => goTab("files")}>
                Manage redacted attachments ({active.files.length})
              </button>
              ·
              <button className="underline underline-offset-2 hover:text-foreground" onClick={() => goTab("funding")}>
                Funding research (opt-in)
              </button>
            </div>
          </CardContent>
        </Card>

        {active.drafts.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <PenLine className="size-4 text-primary" /> AI drafts ({active.drafts.length})
            </h3>
            {active.drafts.map((d) => (
              <Card key={d.id} className="py-0">
                <CardContent className="p-4 space-y-3">
                  <ReceiptCard receipt={d.receipt} />
                  <div className="agni-prose max-w-none">
                    <Markdown content={d.markdown} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </motion.div>
    );
  }

  // ── project list ──
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {projects.length === 0
            ? "No plans yet — everything is stored on this device and works offline."
            : `${projects.length} plan${projects.length === 1 ? "" : "s"} on this device${sync.online ? " — syncing to your cloud" : " — offline, will sync later"}.`}
        </p>
        <Button size="sm" className="gap-1.5 shrink-0" onClick={createProject}>
          <FilePlus2 className="size-4" /> New plan
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card className="py-0 border-dashed">
          <CardContent className="p-10 text-center space-y-2">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10">
              <PenLine className="size-6 text-primary" />
            </div>
            <p className="font-bold">Draft sensitive community plans, privately</p>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Projects, edits, previews and exports live on this device and work offline. Cloud AI
              only ever sees the redacted text you approve — and every draft comes with a receipt
              proving which backend answered.
            </p>
            <Button size="sm" className="gap-1.5 mt-2" onClick={createProject}>
              <FilePlus2 className="size-4" /> Create your first plan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {projects.map((p) => (
            <Card key={p.id} className="py-0 hover:border-primary/35 transition-colors">
              <CardContent className="p-4 flex items-center gap-3.5">
                <button className="flex-1 min-w-0 text-left" onClick={() => setActiveId(p.id)}>
                  <div className="font-bold text-sm truncate">{p.title || "Untitled plan"}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {[p.org, p.community].filter(Boolean).join(" · ") || "no organisation set"}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                    <span>edited {new Date(p.updatedAt).toLocaleDateString()}</span>
                    {p.drafts.length > 0 && <span>· {p.drafts.length} draft{p.drafts.length === 1 ? "" : "s"}</span>}
                    {p.files.length > 0 && <span>· {p.files.length} file{p.files.length === 1 ? "" : "s"}</span>}
                    {p.syncedAt && <span>· synced</span>}
                  </div>
                </button>
                <Button variant="ghost" size="icon" aria-label="Delete plan" onClick={() => remove(p.id)}>
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}
