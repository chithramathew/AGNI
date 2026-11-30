"use client";

import * as React from "react";
import {
  Sparkles,
  Loader2,
  FileText,
  Upload,
  Cpu,
  Cloud,
  Copy,
  Check,
  Gauge,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "./Markdown";
import { ModelBadge } from "./ModelBadge";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import { hybridGenerate, logUsage, type ModelSource } from "@/lib/hybrid-ai";
import { toast } from "sonner";

export function SummarizerView() {
  const rc = useAgniStore((s) => s.remoteConfig);
  const recordRun = useAgniStore((s) => s.recordRun);

  const [text, setText] = React.useState("");
  const [mode, setMode] = React.useState<"brief" | "detailed">("brief");
  const [summary, setSummary] = React.useState("");
  const [meta, setMeta] = React.useState<{ source: ModelSource; latency: number; chars: number } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const charCount = text.length;
  const overBudget = charCount > rc.summarizeThreshold;
  const willRouteOnDevice = rc.onDeviceEnabled && !overBudget && charCount > 0;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      toast.error("File too large (max ~500KB). Paste a shorter excerpt instead.");
      return;
    }
    const txt = await file.text();
    setText(txt.slice(0, 20000));
    toast.success(`Loaded ${file.name} (${txt.length} chars)`);
  }

  async function summarize() {
    if (!text.trim()) {
      toast.error("Paste or upload some text first.");
      return;
    }
    setBusy(true);
    setSummary("");
    setMeta(null);
    let sourceChosen: ModelSource = "cloud" as ModelSource;
    try {
      const result = await hybridGenerate({
        messages: [
          {
            role: "system",
            content:
              mode === "brief"
                ? "Summarize the material into a tight brief: a 2-3 sentence overview + 4-6 bullet key points. Use markdown."
                : "Produce a detailed study summary: overview, key concepts (one-line each), important terms, and 3 likely exam questions. Use markdown.",
          },
          { role: "user", content: `Summarize the following material:\n\n${text}` },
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

      setSummary(result.text);
      setMeta({
        source: result.source,
        latency: result.latencyMs,
        chars: result.outputChars,
      });

      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "summarize",
          title: text.slice(0, 50),
          detail: `${charCount} chars via ${result.modelName}`,
          xpEarned: 12,
          modelSource: result.source,
        }),
      });

      toast.success(
        result.source === "on-device"
          ? "Summarized on-device"
          : "Summarized via cloud",
        { description: `${result.latencyMs}ms · ${result.outputChars} chars` }
      );
    } catch (err) {
      toast.error("Summarize failed", { description: (err as Error).message });
      logUsage({
        source: sourceChosen,
        modelName: sourceChosen === "on-device" ? "gemini-nano-4" : "gemini-cloud",
        feature: "summarize",
        inputChars: charCount,
        outputChars: 0,
        latencyMs: 0,
        success: false,
      });
    } finally {
      setBusy(false);
    }
  }

  async function copySummary() {
    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <AccountGate title="The Summarizer needs an account">
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* input */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4.5 w-4.5 text-primary" /> Document
              </CardTitle>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted/60">
                <Upload className="h-3.5 w-3.5" /> Upload .txt
                <input
                  type="file"
                  accept=".txt,.md,text/plain"
                  onChange={onFile}
                  className="hidden"
                />
              </label>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste an article, lecture transcript, chapter excerpt, or any study material…"
                className="min-h-[280px] flex-1 resize-none font-mono text-sm"
              />
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{charCount} chars</span>
                <div className="flex items-center gap-2">
                  {charCount > 0 && (
                    <Badge
                      variant="outline"
                      className={
                        willRouteOnDevice
                          ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                          : "border-amber-500/40 text-amber-600 dark:text-amber-400"
                      }
                    >
                      {willRouteOnDevice ? (
                        <>
                          <Cpu className="mr-1 h-3 w-3" /> Will run on-device
                        </>
                      ) : (
                        <>
                          <Cloud className="mr-1 h-3 w-3" /> Will use cloud
                        </>
                      )}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Summary mode</Label>
                <RadioGroup
                  value={mode}
                  onValueChange={(v) => setMode(v as "brief" | "detailed")}
                  className="flex gap-4"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="brief" id="brief" />
                    <Label htmlFor="brief" className="cursor-pointer text-sm">
                      Brief
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="detailed" id="detailed" />
                    <Label htmlFor="detailed" className="cursor-pointer text-sm">
                      Detailed
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <Button
                onClick={summarize}
                disabled={busy || !text.trim()}
                className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 text-white"
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                {busy ? "Summarizing…" : "Summarize with hybrid AI"}
              </Button>
              <p className="text-[11px] text-muted-foreground">
                Threshold: {rc.summarizeThreshold} chars. Short docs run on-device
                (private, free); long docs go to the cloud.
              </p>
            </CardContent>
          </Card>

          {/* output */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Summary</CardTitle>
              <div className="flex items-center gap-2">
                {meta && <ModelBadge source={meta.source} />}
                {summary && (
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={copySummary}>
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              {summary ? (
                <div className="space-y-3">
                  {meta && (
                    <div className="flex items-center gap-3 rounded-md bg-muted/40 p-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="h-3 w-3" /> {meta.latency}ms
                      </span>
                      <span>{meta.chars} chars out</span>
                    </div>
                  )}
                  <div className="max-h-[460px] overflow-y-auto agni-scroll rounded-md bg-card/40 p-3">
                    <Markdown content={summary} />
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-3 p-6 text-center">
                  <Sparkles className="h-10 w-10 text-primary/40" />
                  <p className="text-sm text-muted-foreground">
                    Your AI summary will appear here.
                  </p>
                  <p className="max-w-xs text-[11px] text-muted-foreground">
                    AGNI decides where to run: short documents summarize on-device with
                    Gemini Nano, long ones use the cloud model.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AccountGate>
  );
}
