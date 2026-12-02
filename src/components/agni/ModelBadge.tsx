// AGNI — hybrid model attribution badge (ported from agni-ai-tutor).
// Shows the learner which engine served an AI answer: on-device (Gemini Nano,
// private, offline-capable), cloud, or the clearly-labelled server cloud fallback
// (not Firebase AI Logic) — full transparency, no silent degradation.

"use client";

import { Cpu, Cloud, Flame, type LucideProps } from "lucide-react";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";
import type { ModelSource, RouteReceipt } from "@/lib/hybrid-ai";
import { useAgniStore } from "@/lib/store";

export function ModelBadge({
  source,
  modelName,
  latencyMs,
  demoFallback,
  receipt,
  className,
}: {
  source?: ModelSource;
  modelName?: string;
  latencyMs?: number;
  demoFallback?: boolean;
  receipt?: RouteReceipt;
  className?: string;
}) {
  if (!source) return null;
  const onDevice = source === "on-device";
  // Honest telemetry: when the serving path cannot be proven (Firebase AI
  // Logic SDK limitation), mark the attribution as an estimate.
  const estimated = onDevice && receipt?.verified === false;
  const Icon: ComponentType<LucideProps> = onDevice ? Cpu : Cloud;
  const tone = onDevice
    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
    : demoFallback
      ? "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border-zinc-500/30"
      : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide",
        tone,
        className,
      )}
      title={
        onDevice
          ? estimated
            ? `Estimated on-device serving (${modelName ?? "Gemma (WebLLM)"}) — the SDK does not expose a per-response serving-path indicator, so this attribution is an estimate, not a verified route receipt.`
            : `Answered on-device by ${modelName ?? "Gemma (WebLLM)"} — private, no network needed`
          : demoFallback
            ? `Answered by the server cloud fallback (${modelName ?? "cloud-fallback"}) — NOT Firebase AI Logic. Configure NEXT_PUBLIC_FIREBASE_* env to use the real path.`
            : `Answered by the cloud model (${modelName ?? "gemini-cloud"})`
      }
    >
      <Icon className="size-3" />
      {onDevice ? (estimated ? "ON-DEVICE·EST" : "ON-DEVICE") : demoFallback ? "DEMO FALLBACK" : "CLOUD"}
      {typeof latencyMs === "number" && latencyMs > 0 && (
        <span className="opacity-60 tabular-nums">{(latencyMs / 1000).toFixed(1)}s</span>
      )}
    </span>
  );
}

/** Inline availability pill for the on-device engine (settings/dashboard). */
export function OnDeviceStatusPill({
  availability,
  className,
}: {
  availability: "available" | "downloadable" | "downloading" | "unavailable" | "checking";
  className?: string;
}) {
  const map = {
    available: { label: "On-device AI ready", tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
    downloadable: { label: "On-device AI downloadable", tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30" },
    downloading: { label: "Downloading model…", tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30" },
    unavailable: { label: "Cloud-only (no on-device model)", tone: "bg-secondary text-muted-foreground border-border" },
    checking: { label: "Probing on-device AI…", tone: "bg-secondary text-muted-foreground border-border" },
  } as const;
  const s = map[availability];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold", s.tone, className)}>
      <Cpu className="size-3.5" />
      {s.label}
    </span>
  );
}

/** Top-bar live status pill: Firebase AI Logic + on-device availability. */
export function ModelStatusPill({ className }: { className?: string }) {
  const caps = useAgniStore((s) => s.onDeviceCaps);
  const rc = useAgniStore((s) => s.remoteConfig);
  const firebaseReady = useAgniStore((s) => s.firebaseReady);

  if (!firebaseReady) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-zinc-500/30 bg-zinc-500/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300",
          className,
        )}
        title="Firebase AI Logic is not configured (no NEXT_PUBLIC_FIREBASE_* env). AI calls use the server cloud fallback — clearly labelled everywhere."
      >
        <Cloud className="size-3.5" />
        Demo fallback
      </span>
    );
  }

  const label = rc.onDeviceEnabled
    ? caps.available
      ? "Nano ready"
      : caps.availability === "downloadable"
        ? "Nano downloadable"
        : caps.availability === "downloading"
          ? "Nano downloading"
          : "Cloud only"
    : "On-device off";

  const live = caps.available && rc.onDeviceEnabled;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        live
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
        className,
      )}
      title={`Firebase AI Logic configured · PREFER_ON_DEVICE · on-device model: ${caps.availability}`}
    >
      <span className={cn("size-2 rounded-full", live ? "bg-emerald-500 agni-pulse" : "bg-amber-500")} />
      {label}
    </span>
  );
}

/** The AGNI flame wordmark (gradient tile + text). */
export function AgniLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-amber-500 via-orange-600 to-red-600 shadow-sm">
        <Flame className="size-4.5 text-white" />
      </span>
      <span className="agni-flame-text text-lg font-black tracking-tight">AGNI</span>
    </span>
  );
}
