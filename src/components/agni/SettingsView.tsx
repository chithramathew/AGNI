"use client";

import * as React from "react";
import {
  Cpu,
  ShieldCheck,
  RefreshCw,
  Save,
  Flame,
  CheckCircle2,
  Download,
  Github,
  Settings as SettingsIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAgniStore } from "@/lib/store";
import { getOnDeviceCapabilities } from "@/lib/hybrid-ai";
import { toast } from "sonner";
import { getAppCheckToken } from "@/lib/remote-config";

export function SettingsView() {
  const user = useAgniStore((s) => s.user);
  const rc = useAgniStore((s) => s.remoteConfig);
  const setRemoteConfig = useAgniStore((s) => s.setRemoteConfig);
  const caps = useAgniStore((s) => s.onDeviceCaps);
  const setOnDeviceCaps = useAgniStore((s) => s.setOnDeviceCaps);
  const firebaseReady = useAgniStore((s) => s.firebaseReady);
  const cloudChatSync = useAgniStore((s) => s.cloudChatSync);
  const setCloudChatSync = useAgniStore((s) => s.setCloudChatSync);

  const [draft, setDraft] = React.useState(rc);
  const [saving, setSaving] = React.useState(false);
  const [probing, setProbing] = React.useState(false);

  const [previousConfig, setPreviousConfig] = React.useState(rc);
  if (rc !== previousConfig) {
    setPreviousConfig(rc);
    setDraft(rc);
  }

  async function save() {
    setSaving(true);
    try {
      const appCheckToken = await getAppCheckToken();
      const r = await fetch("/api/remote-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(appCheckToken ? { "x-app-check": appCheckToken } : {}) },
        body: JSON.stringify({
          onDeviceEnabled: String(draft.onDeviceEnabled),
          onDeviceCharBudget: String(draft.onDeviceCharBudget),
          summarizeThreshold: String(draft.summarizeThreshold),
          quizQuestionsPerQuiz: String(draft.quizQuestionsPerQuiz),
          dailyGoalSessions: String(draft.dailyGoalSessions),
        }),
      });
      if (!r.ok) throw new Error("Remote Config updates require an administrator account.");
      const d = (await r.json()) as typeof rc;
      setRemoteConfig(d);
      toast.success("Remote Config updated.");
    } catch {
      toast.error("Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function reprobe() {
    setProbing(true);
    try {
      const c = await getOnDeviceCapabilities();
      setOnDeviceCaps({
        available: c.available,
        availability: c.availability,
        probedAt: Date.now(),
      });
      toast.success(
        c.available ? "Local Gemma model is ready." : c.availability === "downloadable" ? "WebGPU is available; prepare Gemma from the AI Tutor." : "WebGPU is unavailable in this browser.",
        { description: `Availability: ${c.availability}` }
      );
    } catch {
      toast.error("Probe failed.");
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* On-device model status */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Cpu className="h-4.5 w-4.5 text-primary" /> On-device model
          </CardTitle>
          <Button variant="outline" size="sm" onClick={reprobe} disabled={probing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${probing ? "animate-spin" : ""}`} />
            Re-probe
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoRow
              label="Status"
              value={
                caps.available ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Available
                  </span>
                ) : caps.availability === "firebase-unconfigured" ? (
                  <span className="text-muted-foreground">Firebase not configured</span>
                ) : caps.availability === "downloadable" ? (
                  <span className="text-amber-600 dark:text-amber-400">Downloadable</span>
                ) : caps.availability === "downloading" ? (
                  <span className="text-amber-600 dark:text-amber-400">Downloading…</span>
                ) : (
                  <span className="text-muted-foreground">Not installed</span>
                )
              }
            />
            <InfoRow
              label="Model"
              value={caps.available ? "Gemma 2 2B (WebLLM)" : "Not prepared"}
            />
            <InfoRow
              label="Runtime"
              value="WebLLM + WebGPU (local browser runtime)"
            />
            <InfoRow
              label="Probed at"
              value={
                caps.probedAt
                  ? new Date(caps.probedAt).toLocaleTimeString()
                  : "—"
              }
            />
          </div>
          <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Prepare the local model:</p>
            <p>Open AI Tutor and select “Prepare local Gemma.” The first download is large and requires WebGPU-capable hardware. Once cached, local-only answers do not send prompts to Firebase or AGNI cloud APIs.</p>
            <p className="mt-2 rounded bg-background/60 p-2 text-[11px]">
              <strong className="text-foreground">Model naming:</strong> WebLLM runs Google's open Gemma model locally. Gemini is a separate Google cloud model accessed through Firebase AI Logic.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4.5 w-4.5 text-primary" /> Privacy and sync consent
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-3">
            <div>
              <Label htmlFor="cloud-chat-sync">Sync chat history to my account</Label>
              <p className="mt-1 max-w-xl text-xs text-muted-foreground">
                Off by default. When enabled, AGNI uploads queued chat messages to your signed-in account for multi-device sync. This is separate from sending a prompt to cloud AI. Turning it off stops future chat uploads; it does not remove messages already synced.
              </p>
            </div>
            <Switch id="cloud-chat-sync" checked={cloudChatSync} onCheckedChange={setCloudChatSync} />
          </div>
        </CardContent>
      </Card>

      {/* Remote Config */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <SettingsIcon className="h-4.5 w-4.5 text-primary" /> Remote Config
          </CardTitle>
          <Button size="sm" onClick={save} disabled={saving} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Saving…" : "Save"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
            <div>
              <Label className="cursor-pointer">On-device inference enabled</Label>
              <p className="text-xs text-muted-foreground">
                Allows local Gemma inference. Local-only mode never falls back to cloud.
              </p>
            </div>
            <Switch
              checked={draft.onDeviceEnabled}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, onDeviceEnabled: v }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="budget">On-device char budget</Label>
              <Input
                id="budget"
                type="number"
                value={draft.onDeviceCharBudget}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, onDeviceCharBudget: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Hybrid mode may send over-budget prompts to cloud; Local-only refuses them instead.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="threshold">Summarize threshold</Label>
              <Input
                id="threshold"
                type="number"
                value={draft.summarizeThreshold}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, summarizeThreshold: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Applies only in a cloud-enabled AI mode; Local-only does not upload document text.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="count">Quiz questions per quiz</Label>
              <Input
                id="count"
                type="number"
                value={draft.quizQuestionsPerQuiz}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, quizQuestionsPerQuiz: Number(e.target.value) }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal">Daily goal (sessions)</Label>
              <Input
                id="goal"
                type="number"
                value={draft.dailyGoalSessions}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, dailyGoalSessions: Number(e.target.value) }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* App Check */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4.5 w-4.5 text-primary" /> App Check &amp; Firebase
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Firebase AI Logic requires App Check on every AI request. AGNI initialises App
            Check client-side via the Firebase SDK ({`<code>initializeAppCheck</code>`}) with a
            debug token (env-configured) — accepted by the Official Rules. In production,
            swap the CustomProvider for ReCaptchaEnterpriseProvider.
          </p>
          <div className="space-y-2">
            <InfoRow
              label="Firebase AI Logic"
              value={
                <Badge variant={firebaseReady ? "default" : "secondary"}>
                  {firebaseReady ? "configured" : "not configured"}
                </Badge>
              }
            />
            <InfoRow
              label="App Check"
              value={<Badge variant="secondary">debug provider (SDK)</Badge>}
            />
            <InfoRow
              label="Hybrid mode"
              value={<Badge variant="secondary">PREFER_ON_DEVICE</Badge>}
            />
          </div>
          {!firebaseReady && (
            <p className="rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
              No <code>NEXT_PUBLIC_FIREBASE_*</code> env set — AI calls use the cloud-fallback demo
              fallback (clearly labelled in the UI). Set the env in <code>.env</code> to run
              the real Firebase AI Logic path.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Flame className="h-4.5 w-4.5 text-primary" /> Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoRow label="Name" value={user?.name ?? "—"} />
            <InfoRow label="Email" value={user?.email ?? "—"} />
            <InfoRow label="Role" value={<Badge variant="secondary">{user?.role}</Badge>} />
            <InfoRow label="XP" value={`${user?.xp ?? 0}`} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Data is stored locally in a Firestore-shaped SQLite database for this demo.
            Swap <code className="rounded bg-muted px-1">src/lib/firebase.ts</code> for the
            real Firebase SDK to go fully cloud-backed.
          </p>
        </CardContent>
      </Card>

      {/* open-source download */}
      <Card className="py-0 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Github className="size-4" /> Open Source Learning Intelligence
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            AGNI is Apache-2.0 open source — the full unified project (Next.js 16 + React 19,
            real IndexedDB offline engine, outbox sync, Firebase AI Logic hybrid routing,
            FSRS-6 flashcards, classroom, doubts board, leaderboard and the verified
            ecosystem registry) in one self-contained zip. Core learning works with no
            cloud dependency.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button asChild size="sm" className="gap-2 font-bold">
              <a href="/agni-master.zip" download>
                <Download className="size-4" /> Download the master zip
              </a>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-2">
              <a href="/agni-edu.html" download>
                <Flame className="size-4" /> Standalone AGNI EDU build
              </a>
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Setup: <code className="rounded bg-muted px-1">bun install · cp .env.example .env · bun run db:push · bun run dev</code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
