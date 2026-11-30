// AGNI — Studio shared UI: the four-mode switch and the route receipt card.

"use client";

import { motion } from "framer-motion";
import {
  Cloud,
  CloudCog,
  Loader2,
  MonitorSmartphone,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AI_MODES, modeLabel, RouteReceipt } from "@/lib/studio";
import { AIMode, useAgniStore } from "@/lib/store";

const MODE_ICONS: Record<AIMode, typeof Smartphone> = {
  local: Smartphone,
  hybrid: MonitorSmartphone,
  "cloud-first": CloudCog,
  cloud: Cloud,
};

/** Compact chip — wrap in a Popover trigger to open the mode switcher. */
export function ModeChip() {
  const mode = useAgniStore((s) => s.aiMode);
  const Icon = MODE_ICONS[mode];
  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-full border bg-secondary/60 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-secondary"
      aria-label={`AI mode: ${modeLabel(mode)} — change`}
      title={`AI mode: ${modeLabel(mode)}`}
    >
      <Icon className="size-3.5 text-primary" />
      <span className="hidden sm:inline">{modeLabel(mode)}</span>
    </button>
  );
}

/** The full four-mode switcher (popover content / studio panel). */
export function ModeSwitchPanel() {
  const mode = useAgniStore((s) => s.aiMode);
  const setMode = useAgniStore((s) => s.setAiMode);

  return (
    <div className="space-y-1.5" role="radiogroup" aria-label="AI mode">
      {AI_MODES.map((m) => {
        const Icon = MODE_ICONS[m.key];
        const active = mode === m.key;
        return (
          <button
            key={m.key}
            role="radio"
            aria-checked={active}
            onClick={() => setMode(m.key)}
            className={cn(
              "w-full text-left rounded-xl border px-3 py-2.5 transition-colors",
              active
                ? "border-primary bg-primary/10"
                : "border-transparent hover:bg-secondary/70",
            )}
          >
            <div className="flex items-center gap-2">
              <Icon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("text-sm font-bold", active && "text-primary")}>
                {m.label}
              </span>
              {m.cloudByDesign && (
                <span className="ml-auto text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wide">
                  cloud by design
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground pl-6">{m.blurb}</p>
          </button>
        );
      })}
    </div>
  );
}

/** The route receipt — proof of which backend actually answered. */
export function ReceiptCard({
  receipt,
  compact = false,
}: {
  receipt: RouteReceipt;
  compact?: boolean;
}) {
  const tone =
    receipt.source === "on-device"
      ? "bg-emerald-500/10 border-emerald-500/30"
      : "bg-sky-500/10 border-sky-500/30";
  const Icon = receipt.source === "on-device" ? Smartphone : Cloud;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("rounded-xl border px-3.5 py-3 space-y-2", tone)}
      aria-label="Route receipt"
    >
      <div className="flex items-center gap-2 text-xs font-bold">
        <Icon className="size-4" />
        <span>
          Route receipt — {modeLabel(receipt.mode)} → answered by {receipt.source}
        </span>
        <span className="ml-auto font-mono text-[10px] text-muted-foreground truncate max-w-[9rem]" title={receipt.requestId}>
          {receipt.requestId.slice(0, 8)}…
        </span>
      </div>
      {!compact && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-[11px]">
          <div>
            <dt className="text-muted-foreground">Model</dt>
            <dd className="font-semibold truncate" title={receipt.modelId}>{receipt.modelId}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Latency</dt>
            <dd className="font-semibold tabular-nums">{receipt.latencyMs.toLocaleString()} ms</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Redactions</dt>
            <dd className="font-semibold tabular-nums">{receipt.redactions}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Submitted</dt>
            <dd className="font-semibold tabular-nums">{receipt.chars.toLocaleString()} chars</dd>
          </div>
        </dl>
      )}
      {receipt.fallbackReason && (
        <p className="text-[11px] text-muted-foreground leading-snug">
          Fallback: {receipt.fallbackReason}
        </p>
      )}
    </motion.div>
  );
}

/** Honest refusal banner — what Local-only returns instead of a silent fallback. */
export function RefusalBanner({ message }: { message: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 flex gap-2.5"
      role="alert"
    >
      <ShieldOff className="size-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
      <div className="text-xs leading-relaxed">
        <span className="font-bold text-red-600 dark:text-red-400">Not sent — </span>
        <span className="text-foreground/90">{message}</span>
      </div>
    </motion.div>
  );
}

export function BusyLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
      <Loader2 className="size-3.5 animate-spin" /> {label}
    </div>
  );
}
