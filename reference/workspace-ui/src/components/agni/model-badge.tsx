"use client";

import * as React from "react";
import { Cpu, Cloud, Zap, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAgniStore } from "@/lib/store";
import type { ModelSource } from "@/lib/hybrid-ai";

export function ModelBadge({
  source,
  className,
  showLabel = true,
  demoFallback,
}: {
  source: ModelSource;
  className?: string;
  showLabel?: boolean;
  demoFallback?: boolean;
}) {
  const onDevice =
    source === "on-device" ? (
      <>
        <Cpu className="h-3.5 w-3.5" />
        {showLabel && <span>On-device</span>}
      </>
    ) : demoFallback ? (
      <>
        <Cloud className="h-3.5 w-3.5" />
        {showLabel && <span>Demo fallback</span>}
      </>
    ) : (
      <>
        <Cloud className="h-3.5 w-3.5" />
        {showLabel && <span>Cloud</span>}
      </>
    );
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        source === "on-device"
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : demoFallback
          ? "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400"
          : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
        className
      )}
    >
      {onDevice}
    </span>
  );
}

/** Live pill in the top bar showing whether the on-device model is ready. */
export function ModelStatusPill() {
  const caps = useAgniStore((s) => s.onDeviceCaps);
  const rc = useAgniStore((s) => s.remoteConfig);
  const firebaseReady = useAgniStore((s) => s.firebaseReady);

  if (!firebaseReady) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-500/40 bg-zinc-500/10 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-400"
        title="Firebase AI Logic is not configured (no NEXT_PUBLIC_FIREBASE_* env). AI calls use the z-ai demo fallback."
      >
        <Cloud className="h-3.5 w-3.5" />
        <span>Demo fallback</span>
      </span>
    );
  }

  const ready = caps.available && rc.onDeviceEnabled;
  const label = !rc.onDeviceEnabled
    ? "On-device off"
    : caps.available
    ? "Nano ready"
    : caps.availability === "downloadable"
    ? "Nano downloadable"
    : caps.availability === "downloading"
    ? "Nano downloading"
    : "Cloud only";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        ready
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
      )}
      title={
        ready
          ? "Firebase AI Logic + on-device Gemini Nano available — short prompts run locally."
          : "No on-device model on this device. Firebase AI Logic falls back to the cloud Gemini model."
      }
    >
      {ready ? (
        <span className="relative flex h-2 w-2">
          <span className="agni-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
      ) : (
        <Cloud className="h-3.5 w-3.5" />
      )}
      <span>{label}</span>
    </span>
  );
}

export function AgniLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white shadow-lg shadow-orange-500/20">
        <Flame className="h-4.5 w-4.5" strokeWidth={2.5} />
      </span>
      <span className="agni-flame-text text-lg font-extrabold tracking-tight">AGNI</span>
    </span>
  );
}

export function HybridIcon({ className }: { className?: string }) {
  return <Zap className={cn("h-4 w-4", className)} />;
}
