// AGNI — shared UI helpers: dynamic course icons, gradient cards, stats.

"use client";

import { ComponentType } from "react";
import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  Code2,
  FlaskConical,
  Rocket,
  Shapes,
  LucideProps,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, ComponentType<LucideProps>> = {
  Calculator,
  FlaskConical,
  Code2,
  Brain,
  BookOpen,
  Rocket,
  Atom,
  Shapes,
};

export function IconFor({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? BookOpen;
  return <Icon className={className} />;
}

/** Subject card with a gradient background. */
export function GradientCard({
  gradient,
  icon,
  children,
  className,
  onClick,
}: {
  gradient: string;
  icon: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const Interactive = onClick ? "button" : "div";
  return (
    <Interactive
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-2xl bg-gradient-to-br text-white p-5 text-left w-full",
        gradient,
        "shadow-lg shadow-orange-900/10 transition-all duration-300",
        onClick && "hover:-translate-y-1 hover:shadow-xl hover:shadow-orange-900/20 active:translate-y-0",
        className,
      )}
    >
      <div
        aria-hidden
        className="absolute -right-6 -top-6 size-28 rounded-full bg-white/15 blur-md transition-transform duration-500 group-hover:scale-125"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">{children}</div>
        <div className="shrink-0 grid size-12 place-items-center rounded-xl bg-white/20 backdrop-blur-sm">
          <IconFor name={icon} className="size-6" />
        </div>
      </div>
    </Interactive>
  );
}

export function StatChip({
  label,
  value,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  icon: ComponentType<LucideProps>;
  tone?: "default" | "fire" | "success" | "warn";
}) {
  const tones = {
    default: "bg-secondary text-secondary-foreground",
    fire: "bg-primary/10 text-primary",
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    warn: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  };
  return (
    <div className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2", tones[tone])}>
      <Icon className="size-4 shrink-0" />
      <div className="leading-tight">
        <div className="text-lg font-bold tabular-nums">{value}</div>
        <div className="text-[11px] font-medium opacity-70">{label}</div>
      </div>
    </div>
  );
}

export function ScoreBadge({ score, total }: { score: number; total: number }) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const tone =
    pct >= 60
      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
      : pct >= 35
        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
        : "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums", tone)}>
      {score}/{total} · {pct}%
    </span>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 className="text-lg font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function timeAgo(ts: number | string): string {
  const t = typeof ts === "number" ? ts : new Date(ts).getTime();
  const diff = Date.now() - t;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(t).toLocaleDateString();
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
