// AGNI — Educational sources: a fully offline directory of every open
// educational project and research topic from the reference catalog —
// learning platforms, AI study tools, teacher tools, spaced-repetition
// research and more. Static data, zero network required.

"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  BookOpen,
  Flame,
  Github,
  Globe,
  GraduationCap,
  LayoutTemplate,
  Lightbulb,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  EDU_CATALOG,
  EDU_CATEGORIES,
  EDU_EXTERNAL,
  EDU_GROUPS,
  EDU_TOPICS,
  EduSource,
} from "@/lib/edu-sources";
import {
  EDU_REGISTRY,
  REGISTRY_CATEGORIES,
  REGISTRY_STATUS_META,
  registryStats,
  type RegistryStatus,
} from "@/lib/edu-registry";
import { SectionTitle } from "./shared";

type Tab = "registry" | "projects" | "picks" | "topics";

const CATEGORY_ICONS: Record<string, typeof BookOpen> = {
  "Learning platforms": BookOpen,
  "Communication & messaging": MessageCircle,
  "AI study & teaching tools": Sparkles,
  "Teacher & tutor tools": GraduationCap,
  "Site templates & clones": LayoutTemplate,
  "Classroom collaboration": Users,
  "Student projects & demos": Lightbulb,
};

/** 1–5 flame relevance meter */
function FitFlames({ fit }: { fit: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`relevance ${fit} of 5`}
      title={`Relevance ${fit}/5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Flame
          key={i}
          className={cn("size-3", i <= fit ? "text-primary" : "text-muted-foreground/20")}
          fill={i <= fit ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function SourceLink({ href, label, icon: Icon }: { href: string; label: string; icon: typeof Github }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-[11px] font-bold text-foreground transition-colors hover:bg-secondary"
    >
      <Icon className="size-3.5" />
      {label}
    </a>
  );
}

function linkIcon(url: string) {
  return /github\.com/i.test(url) ? Github : Globe;
}

/** Registry card: one verified (or corrected) ecosystem source. */
function RegistryCard({ entry }: { entry: (typeof EDU_REGISTRY)[number] }) {
  const meta = REGISTRY_STATUS_META[entry.status];
  return (
    <Card className="py-0 h-full flex flex-col hover:border-primary/35 transition-colors">
      <CardContent className="p-4 flex flex-col flex-1 gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-zinc-950 text-white">
              <Flame className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight truncate" title={entry.name}>
                {entry.name}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {entry.repo}
              </div>
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
              meta.pill,
            )}
          >
            <span className={cn("size-1.5 rounded-full", meta.dot)} />
            {meta.label}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-foreground/90 line-clamp-3" title={entry.what}>
          {entry.what}
        </p>

        <div className="mt-auto space-y-2.5 pt-1">
          <p className="text-[11px] leading-snug text-muted-foreground" title={entry.statusNote}>
            <ShieldCheck className="size-3 inline mr-1 align-[-2px] text-primary" />
            {entry.statusNote}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-bold",
                !entry.licenseOk && "border-red-500/30 text-red-600 dark:text-red-400",
              )}
            >
              {entry.license}
            </Badge>
            <span className="text-[10px] text-muted-foreground">{entry.kind}</span>
            <span className="flex-1" />
            <span className="text-[10px] text-muted-foreground tabular-nums">
              {entry.durationMin} min
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <SourceLink href={entry.link} label="Repository" icon={Github} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SourceCard({ src }: { src: EduSource }) {
  const CatIcon = CATEGORY_ICONS[src.category] ?? BookOpen;
  return (
    <Card className="py-0 h-full flex flex-col hover:border-primary/35 transition-colors">
      <CardContent className="p-4 flex flex-col flex-1 gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10">
              <CatIcon className="size-4.5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight truncate" title={src.name}>
                {src.name}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">{src.category}</div>
            </div>
          </div>
          <FitFlames fit={src.fit} />
        </div>

        <p className="text-xs leading-relaxed text-foreground/90">{src.what}</p>

        {src.features && (
          <p className="text-[11px] leading-relaxed text-muted-foreground line-clamp-4" title={src.features}>
            {src.features}
          </p>
        )}

        <div className="mt-auto space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {src.license && (
              <Badge variant="outline" className="text-[10px] font-bold">
                {src.license}
              </Badge>
            )}
            {src.stack && (
              <span className="text-[10px] text-muted-foreground truncate" title={src.stack}>
                {src.stack}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <SourceLink href={src.link} label="Repository" icon={linkIcon(src.link)} />
            {src.demo && <SourceLink href={src.demo} label="Website" icon={Globe} />}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function SourcesView() {
  const [tab, setTab] = useState<Tab>("registry");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [regStatus, setRegStatus] = useState<RegistryStatus | null>(null);

  const q = query.trim().toLowerCase();

  const registry = useMemo(() => {
    return EDU_REGISTRY.filter((e) => {
      if (regStatus && e.status !== regStatus) return false;
      if (!q) return true;
      return [e.name, e.repo, e.what, e.statusNote, e.category, e.license, e.kind]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [q, regStatus]);

  const rStats = registryStats();

  const projects = useMemo(() => {
    return EDU_CATALOG.filter((s) => {
      if (category && s.category !== category) return false;
      if (!q) return true;
      return [s.name, s.what, s.features, s.stack, s.category, s.license]
        .join(" ")
        .toLowerCase()
        .includes(q);
    }).sort((a, b) => b.fit - a.fit || a.name.localeCompare(b.name));
  }, [q, category]);

  const picks = useMemo(() => {
    return EDU_EXTERNAL.filter((s) => {
      if (group && s.group !== group) return false;
      if (!q) return true;
      return [s.name, s.what, s.why, s.stack, s.group, s.license]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [q, group]);

  const topics = useMemo(() => {
    if (!q) return EDU_TOPICS;
    return EDU_TOPICS.filter((s) =>
      [s.topic, s.why, s.research, s.feature, s.hybrid].join(" ").toLowerCase().includes(q),
    );
  }, [q]);

  const TABS: { key: Tab; label: string; count: number }[] = [
    { key: "registry", label: "Registry", count: EDU_REGISTRY.length },
    { key: "projects", label: "Projects", count: EDU_CATALOG.length },
    { key: "picks", label: "Top picks", count: EDU_EXTERNAL.length },
    { key: "topics", label: "Research topics", count: EDU_TOPICS.length },
  ];

  return (
    <div className="max-w-5xl space-y-5">
      {/* ── hero ── */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-zinc-950 text-white"
      >
        <Image
          src="/assets/agni-flame-logo.png"
          alt=""
          fill
          className="object-cover object-right opacity-80"
          sizes="(max-width: 1024px) 100vw, 900px"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent" />
        <div className="relative p-6 sm:p-8 max-w-xl">
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/75">
            offline directory · {EDU_REGISTRY.length} verified + {EDU_CATALOG.length + EDU_EXTERNAL.length} sources
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Ecosystem sources</h1>
          <p className="text-sm text-white/85 mt-2 leading-relaxed">
            The AGNI ecosystem — 20 open-source projects cloned and verified one by one — plus
            every open educational project and research topic from the reference catalog.
            Catalogued on your device. Browse anywhere, even in flight mode.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold">
            {[
              `${EDU_REGISTRY.length} verified`,
              `${rStats.verified} clean / ${rStats.corrected} corrected`,
              `${EDU_CATALOG.length} projects`,
              `${EDU_TOPICS.length} research topics`,
              "works offline",
            ].map((t) => (
              <span key={t} className="rounded-full bg-white/15 backdrop-blur-sm px-3 py-1">
                {t}
              </span>
            ))}
          </div>
        </div>
      </motion.section>

      {/* ── search ── */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sources — try “offline”, “flashcards”, “Kolibri”…"
          className="pl-9 pr-4 rounded-xl"
          aria-label="Search educational sources"
        />
      </div>

      {/* ── tabs ── */}
      <div className="flex gap-1.5 rounded-xl bg-secondary p-1" role="tablist" aria-label="Source categories">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex-1 rounded-lg px-2 sm:px-3 py-2 text-xs font-bold transition-colors",
              tab === t.key
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            <span className="ml-1.5 tabular-nums opacity-60">{t.count}</span>
          </button>
        ))}
      </div>

      {/* ── registry tab (the verified AGNI ecosystem) ── */}
      {tab === "registry" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          {/* verification stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { l: "Verified", v: rStats.verified, cls: "text-emerald-600 dark:text-emerald-400" },
              { l: "Corrected", v: rStats.corrected, cls: "text-amber-600 dark:text-amber-400" },
              { l: "Replaced / Shelved", v: rStats.replaced, cls: "text-red-600 dark:text-red-400" },
              { l: "Low-confidence", v: rStats.lowConfidence, cls: "text-zinc-500 dark:text-zinc-400" },
            ].map((s) => (
              <Card key={s.l} className="py-0">
                <CardContent className="p-4 text-center">
                  <div className={cn("text-2xl font-extrabold tabular-nums", s.cls)}>{s.v}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground mt-0.5">
                    {s.l}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* status filter chips */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by verification status">
            <button
              onClick={() => setRegStatus(null)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                !regStatus
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              All · {EDU_REGISTRY.length}
            </button>
            {(Object.keys(REGISTRY_STATUS_META) as RegistryStatus[]).map((s) => {
              const n = EDU_REGISTRY.filter((e) => e.status === s).length;
              return (
                <button
                  key={s}
                  onClick={() => setRegStatus(regStatus === s ? null : s)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                    regStatus === s
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {REGISTRY_STATUS_META[s].label} · {n}
                </button>
              );
            })}
          </div>

          {/* grouped by category */}
          {registry.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            REGISTRY_CATEGORIES.map((cat) => {
              const entries = registry.filter((e) => e.category === cat);
              if (entries.length === 0) return null;
              return (
                <div key={cat} className="space-y-2.5">
                  <div className="flex items-center gap-2 pt-1">
                    <h3 className="text-sm font-extrabold">{cat}</h3>
                    <span className="text-[11px] text-muted-foreground">
                      {entries.length} source{entries.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {entries.map((e) => (
                      <RegistryCard key={e.id} entry={e} />
                    ))}
                  </div>
                </div>
              );
            })
          )}

          {/* license ground rules */}
          <Card className="py-0 bg-secondary/40">
            <CardContent className="p-4">
              <div className="text-xs font-bold flex items-center gap-1.5 mb-1.5">
                <ShieldCheck className="size-3.5 text-primary" /> License ground rules
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                AGNI is Apache-2.0. MIT and Apache-2.0 sources may be adapted with attribution.
                GPL-3.0 (Enjoy), CC BY-NC 4.0 (CortexLab), the TREMORS Source License (Quizzer AI)
                and the two unlicensed repos (Nano Prompt UI, Browser LLM) are linked and
                referenced only — their code is never incorporated. Polymath has no public
                repository at all: it stays a caution record, never a demo.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* ── projects tab ── */}
      {tab === "projects" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            <button
              onClick={() => setCategory(null)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                !category
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              All · {EDU_CATALOG.length}
            </button>
            {EDU_CATEGORIES.map((c) => (
              <button
                key={c.label}
                onClick={() => setCategory(category === c.label ? null : c.label)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                  category === c.label
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {c.label} · {c.count}
              </button>
            ))}
          </div>

          {projects.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {projects.map((s) => (
                <SourceCard key={`${s.name}-${s.link}`} src={s} />
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* ── top picks tab ── */}
      {tab === "picks" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by group">
            <button
              onClick={() => setGroup(null)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                !group
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              All · {EDU_EXTERNAL.length}
            </button>
            {EDU_GROUPS.map((g) => (
              <button
                key={g.label}
                onClick={() => setGroup(group === g.label ? null : g.label)}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                  group === g.label
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {g.label} · {g.count}
              </button>
            ))}
          </div>

          {picks.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            <div className="grid gap-3">
              {picks.map((s) => {
                const Icon = linkIcon(s.link);
                return (
                  <Card key={`${s.rank}-${s.name}`} className="py-0 hover:border-primary/35 transition-colors">
                    <CardContent className="p-4 flex gap-3.5">
                      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-white font-extrabold text-sm tabular-nums shadow-md shadow-orange-900/20">
                        {s.rank}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">{s.name}</span>
                          <Badge variant="secondary" className="text-[10px] font-bold">
                            {s.group}
                          </Badge>
                          {s.license && (
                            <Badge variant="outline" className="text-[10px] font-bold">
                              {s.license}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-foreground/90">{s.what}</p>
                        {s.why && (
                          <p className="text-[11px] leading-relaxed text-muted-foreground">{s.why}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
                          {s.stack && (
                            <span className="text-[10px] text-muted-foreground">{s.stack}</span>
                          )}
                          <SourceLink href={s.link} label="Open project" icon={Icon} />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* ── research topics tab ── */}
      {tab === "topics" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <SectionTitle
            action={
              <span className="text-xs text-muted-foreground">why these features matter</span>
            }
          >
            Research-backed learning topics
          </SectionTitle>
          {topics.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            <div className="grid gap-3">
              {topics.map((t) => (
                <Card key={t.rank} className="py-0 hover:border-primary/35 transition-colors">
                  <CardContent className="p-4 sm:p-5 flex gap-3.5">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary font-extrabold text-sm tabular-nums">
                      {t.rank}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="font-bold text-sm leading-snug">{t.topic}</div>
                      {t.why && (
                        <p className="text-xs leading-relaxed text-foreground/90">{t.why}</p>
                      )}
                      {t.research && (
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          <span className="font-bold text-foreground/70">Evidence: </span>
                          {t.research}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {t.feature && (
                          <Badge className="text-[10px] font-bold gap-1">
                            <Sparkles className="size-3" /> {t.feature}
                          </Badge>
                        )}
                        {t.hybrid && (
                          <Badge variant="secondary" className="text-[10px] font-bold gap-1">
                            <Flame className="size-3" /> {t.hybrid}
                          </Badge>
                        )}
                      </div>
                      {t.links && (
                        <div>
                          <SourceLink href={t.links} label="Key link" icon={linkIcon(t.links)} />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

function EmptyState({ query }: { query: string }) {
  return (
    <Card className="py-0 border-dashed">
      <CardContent className="p-10 flex flex-col items-center gap-2 text-center">
        <div className="grid size-12 place-items-center rounded-2xl bg-secondary">
          <Search className="size-6 text-muted-foreground" />
        </div>
        <p className="text-sm font-bold">No sources match{query ? ` “${query}”` : ""}</p>
        <p className="text-xs text-muted-foreground">
          Try a different word, or clear the filters — the fire keeps all {EDU_CATALOG.length + EDU_EXTERNAL.length}{" "}
          sources warm offline.
        </p>
      </CardContent>
    </Card>
  );
}
