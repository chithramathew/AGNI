// AGNI — Funding research tab: the ONE task a small on-device model cannot
// do — a grounded cloud search. Explicit opt-in consent, a plain-language
// policy, an operator kill switch (Remote Config), cloud-only routing with
// an honest refusal in Local-only mode, and cited source links.

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ExternalLink,
  Loader2,
  Power,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCollection, useSyncStatus } from "@/lib/offline/hooks";
import { collection, uuid } from "@/lib/offline/localdb";
import { syncEngine } from "@/lib/offline/sync";
import { getAppCheckToken, getRemoteConfig, setRemoteConfigKey } from "@/lib/remote-config";
import { buildSubmission, modeLabel, RouteReceipt, StudioDraft, StudioProject } from "@/lib/studio";
import { useAgniStore } from "@/lib/store";
import { Markdown } from "../Markdown";
import { BusyLine, ReceiptCard, RefusalBanner } from "./ModeSwitch";

interface FundingResult {
  markdown: string;
  sources: string[];
  receipt: RouteReceipt;
}

export function FundingTab({
  goTab,
  activeProjectId,
  setActiveProjectId,
}: {
  goTab: (t: "plans") => void;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
}) {
  const optIn = useAgniStore((s) => s.fundingOptIn);
  const setOptIn = useAgniStore((s) => s.setFundingOptIn);
  const mode = useAgniStore((s) => s.aiMode);
  const sync = useSyncStatus();
  const projects = useCollection<StudioProject>("studioProjects");

  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [result, setResult] = useState<FundingResult | null>(null);
  const [killSwitch, setKillSwitch] = useState<boolean | null>(null);
  const [switching, setSwitching] = useState(false);

  // operator kill switch state comes from Remote Config (live, server-backed)
  const loadKillSwitch = useCallback(async () => {
    try {
      const config = await getRemoteConfig();
      setKillSwitch(config.fundingResearchEnabled);
    } catch {
      setKillSwitch(false);
    }
  }, []);

  useEffect(() => {
    const pending = requestAnimationFrame(() => void loadKillSwitch());
    return () => cancelAnimationFrame(pending);
  }, [loadKillSwitch, sync.online]);

  const selected = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const cloudByDesign = mode !== "local";
  const allowed = optIn && killSwitch === true && cloudByDesign && sync.online;

  const toggleKillSwitch = async () => {
    if (killSwitch === null) return;
    setSwitching(true);
    try {
      const ok = await setRemoteConfigKey("fundingResearchEnabled", String(!killSwitch));
      if (!ok) throw new Error("remote config unreachable");
      const config = await getRemoteConfig();
      setKillSwitch(config.fundingResearchEnabled);
      toast.success(
        !killSwitch ? "Kill switch off — research re-enabled" : "Kill switch ON — research disabled for all devices",
      );
    } catch {
      toast.error("Could not reach Remote Config");
    } finally {
      setSwitching(false);
    }
  };

  const run = async () => {
    setRefusal(null);
    setResult(null);

    // ── client-side guards, each with an honest explanation ──
    if (killSwitch === false) {
      setRefusal("Funding research is switched off by the operator (Remote Config kill switch). Nothing was sent.");
      return;
    }
    if (!optIn) {
      setRefusal("Funding research needs your explicit opt-in above. Nothing was sent.");
      return;
    }
    if (!cloudByDesign) {
      setRefusal(
        `Funding research is a cloud-only task — a small on-device model cannot do grounded web-scale research. Local-only mode refuses cloud work by design; switch to Hybrid, Cloud first or Cloud to run it.`,
      );
      return;
    }
    if (!sync.online) {
      setRefusal("You are offline. Cloud research pauses honestly — your plans and drafts still work locally.");
      return;
    }
    if (query.trim().length < 3) {
      setRefusal("Type what you want researched first.");
      return;
    }

    setBusy(true);
    try {
      const context = selected ? buildSubmission(selected).text : "";
      const redactions = selected ? buildSubmission(selected).redactions : 0;
      const appCheckToken = await getAppCheckToken();

      const res = await fetch("/api/studio/funding", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(appCheckToken ? { "x-app-check": appCheckToken } : {}) },
        body: JSON.stringify({
          consent: true,
          deviceId: syncEngine.deviceId,
          query: query.trim(),
          context,
          redactions,
          mode,
        }),
      });

      const data = (await res.json()) as FundingResult & { error?: string };
      if (!res.ok) {
        setRefusal(data.error ?? `Research refused (HTTP ${res.status}).`);
        return;
      }
      setResult(data);

      // save the research into the selected project (local-first)
      if (selected) {
        const draft: StudioDraft = {
          id: `fund-${uuid()}`,
          kind: "funding",
          markdown: data.markdown,
          receipt: data.receipt,
        };
        collection<StudioProject>("studioProjects").set(selected.id, {
          drafts: [draft, ...selected.drafts].slice(0, 12),
          updatedAt: Date.now(),
        });
      }
    } catch (e) {
      setRefusal(`Cloud research could not run: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-4">
      {/* policy */}
      <Card className="py-0 border-primary/25 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-bold flex items-center gap-2 text-primary">
                <Search className="size-4" /> Grounded cloud funding research
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                The one task a small on-device model cannot do. Cloud-only, grounded, cited.
              </p>
            </div>
            <Badge variant={allowed ? "default" : "outline"} className="shrink-0 font-bold">
              {allowed ? "ready" : killSwitch === false ? "killed" : !optIn ? "opt-in required" : !cloudByDesign ? "cloud-only" : !sync.online ? "offline" : "ready"}
            </Badge>
          </div>

          <div className="rounded-xl bg-background/70 border px-3.5 py-3 text-[11px] leading-relaxed text-muted-foreground space-y-1.5">
            <div className="font-bold text-foreground flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" /> What happens if you opt in
            </div>
            <p>
              <strong className="text-foreground">What is sent:</strong> your research query plus — only if you
              attach a plan — its redacted text (the exact preview from the Files tab; raw
              attachments never leave this device).
            </p>
            <p>
              <strong className="text-foreground">Where it goes:</strong> the cloud model via the funding
              endpoint, once, on your click. Results cite real source links from the bundled
              corpus and are saved locally to the plan.
            </p>
            <p>
              <strong className="text-foreground">What is stored:</strong> a usage log row (mode, latency,
              counts — no raw text) and the draft on this device. You can opt out at any time and
              the operator kill switch disables research for everyone instantly.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 cursor-pointer" htmlFor="fund-optin">
              <Switch id="fund-optin" checked={optIn} onCheckedChange={setOptIn} />
              <span className="text-xs font-semibold">
                I opt in to grounded cloud funding research
              </span>
            </label>

            {/* operator kill switch (Remote Config backed) */}
            <div className="flex items-center gap-2.5 rounded-xl border px-3 py-1.5">
              <Power
                className={cn(
                  "size-3.5",
                  killSwitch === false ? "text-red-500" : "text-emerald-500",
                )}
              />
              <span className="text-[11px] font-bold text-muted-foreground">
                Operator kill switch
              </span>
              <Switch
                checked={killSwitch === true}
                disabled={killSwitch === null || switching}
                onCheckedChange={() => void toggleKillSwitch()}
                aria-label="Operator kill switch for funding research"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* research form */}
      <Card className="py-0">
        <CardContent className="p-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="fund-query">Research question</Label>
            <Textarea
              id="fund-query"
              rows={2}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Which open-education funders would back a rural after-school science club, and what do they require?"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fund-project">Attach a redacted plan (optional)</Label>
            <select
              id="fund-project"
              value={activeProjectId ?? "none"}
              onChange={(e) => setActiveProjectId(e.target.value === "none" ? null : e.target.value)}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            >
              <option value="none">No plan — research the question alone</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || "Untitled plan"} (redacted context)
                </option>
              ))}
            </select>
            {projects.length === 0 && (
              <p className="text-[11px] text-muted-foreground">
                No plans yet —{" "}
                <button className="underline underline-offset-2" onClick={() => goTab("plans")}>
                  create one
                </button>{" "}
                to ground the research in your own context.
              </p>
            )}
          </div>
          <Button className="gap-1.5" onClick={() => void run()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            Run grounded research
            <span className="opacity-70 text-[11px] font-semibold">· {modeLabel(mode)}</span>
          </Button>
        </CardContent>
      </Card>

      {refusal && <RefusalBanner message={refusal} />}
      {busy && <BusyLine label="Researching with the cloud model — grounded, cited…" />}

      {result && (
        <Card className="py-0">
          <CardContent className="p-4 space-y-3">
            <ReceiptCard receipt={result.receipt} />
            {result.sources.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {result.sources.map((s) => (
                  <a
                    key={s}
                    href={s}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-[10px] font-bold hover:bg-secondary"
                  >
                    <ExternalLink className="size-3" />
                    {hostnameOf(s)}
                  </a>
                ))}
              </div>
            )}
            <div className="agni-prose max-w-none">
              <Markdown content={result.markdown} />
            </div>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
