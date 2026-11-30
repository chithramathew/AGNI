// AGNI — Community Studio: an offline-capable studio for drafting sensitive
// community plans. Private on-device first, grounded cloud research second —
// only when you ask. Every AI answer carries a route receipt proving which
// backend actually served it.

"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  Download,
  FileText,
  FolderKanban,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getOnDeviceCapabilities } from "@/lib/hybrid-ai";
import { modeLabel } from "@/lib/studio";
import { useAgniStore } from "@/lib/store";
import { useEffect } from "react";
import { ModeChip, ModeSwitchPanel } from "./studio/ModeSwitch";
import { PlansTab } from "./studio/PlansTab";
import { FilesTab } from "./studio/FilesTab";
import { ControlRoomTab } from "./studio/ControlRoomTab";
import { FundingTab } from "./studio/FundingTab";

type Tab = "plans" | "files" | "control" | "funding";

const TABS: { key: Tab; label: string; icon: typeof FolderKanban }[] = [
  { key: "plans", label: "Plans", icon: FolderKanban },
  { key: "files", label: "Files", icon: FileText },
  { key: "control", label: "Control room", icon: ShieldCheck },
  { key: "funding", label: "Funding research", icon: Search },
];

export function StudioView() {
  const [tab, setTab] = useState<Tab>("plans");
  // shared across tabs so Plans ↔ Files keep the same project selected
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const mode = useAgniStore((s) => s.aiMode);
  const [onDevice, setOnDevice] = useState<"checking" | "yes" | "no">("checking");

  useEffect(() => {
    let alive = true;
    void getOnDeviceCapabilities().then((caps) => {
      if (alive) setOnDevice(caps.available ? "yes" : "no");
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="max-w-5xl space-y-5">
      {/* ── honest landing copy ── */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-zinc-950 text-white"
      >
        <Image
          src="/assets/agni-flame-logo.png"
          alt=""
          fill
          className="object-cover object-right opacity-70"
          sizes="(max-width: 1024px) 100vw, 900px"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
        <div className="relative p-6 sm:p-8 max-w-2xl space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/75">
            community studio · offline-capable
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
            Private, on-device first.
            <br />
            Grounded cloud research second.
          </h1>
          <p className="text-sm text-white/85 leading-relaxed max-w-xl">
            Draft sensitive community plans on this device — projects, edits, previews and exports
            all work offline. Cloud AI only sees the redacted text you explicitly approve, and
            every answer carries a receipt proving which backend served it.
          </p>
          {/* honest on-device statement — no claim that it is always available */}
          <p className="text-[11px] text-white/70 leading-relaxed max-w-xl flex gap-2">
            <Smartphone className="size-3.5 shrink-0 mt-0.5" />
            {onDevice === "checking"
              ? "Checking this browser for a built-in AI model…"
              : onDevice === "yes"
                ? "A built-in on-device model was found in this browser — Local-only drafting is available here."
                : "This browser has no built-in AI model, so on-device drafting is not available here — Local-only mode will refuse cloud work rather than pretend. Hybrid, Cloud-first and Cloud modes send ordinary briefs to the cloud by design."}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Popover>
              <PopoverTrigger asChild>
                <div className="rounded-full">
                  <ModeChip />
                </div>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-muted-foreground">Switch AI mode</div>
                  <ModeSwitchPanel />
                </div>
              </PopoverContent>
            </Popover>
            <a
              href="/agni-fullstack.zip"
              download
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 backdrop-blur-sm px-3 py-1.5 text-xs font-bold text-white transition-colors"
              onClick={() => toast.success("Downloading the full AGNI stack (.zip)")}
            >
              <Download className="size-3.5" /> Download full stack (.zip)
            </a>
          </div>
        </div>
      </motion.section>

      {/* ── mode switch + tabs ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <button
              id="studio-mode-trigger"
              className="inline-flex items-center gap-2 rounded-xl border bg-card px-3.5 py-2 text-sm font-bold hover:bg-secondary/60 transition-colors"
            >
              <Lock className="size-4 text-primary" />
              AI mode: <span className="text-primary">{modeLabel(mode)}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80">
            <div className="space-y-2">
              <div className="text-xs font-bold text-muted-foreground">
                How should AGNI route your AI work?
              </div>
              <ModeSwitchPanel />
              <p className="text-[10px] text-muted-foreground leading-snug border-t pt-2">
                The mode is honoured everywhere: drafting, funding research and the tutor. Local
                only never silently falls back.
              </p>
            </div>
          </PopoverContent>
        </Popover>

        <div className="flex gap-1.5 rounded-xl bg-secondary p-1 sm:ml-auto" role="tablist" aria-label="Studio sections">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold transition-colors",
                tab === t.key
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <t.icon className="size-3.5 inline sm:hidden" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.label.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── tabs ── */}
      {tab === "plans" && (
        <PlansTab goTab={(t) => setTab(t)} activeId={activeProjectId} setActiveId={setActiveProjectId} />
      )}
      {tab === "files" && (
        <FilesTab goTab={(t) => setTab(t)} activeId={activeProjectId} setActiveId={setActiveProjectId} />
      )}
      {tab === "control" && <ControlRoomTab />}
      {tab === "funding" && (
        <FundingTab goTab={(t) => setTab(t)} activeProjectId={activeProjectId} setActiveProjectId={setActiveProjectId} />
      )}
    </div>
  );
}
