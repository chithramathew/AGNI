// AGNI — Sync dashboard: the offline-first control room. Outbox inspection,
// manual flush/pull, storage stats, full data export and local wipe.

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Cloud,
  CloudOff,
  Database,
  Download,
  Eraser,
  FlaskConical,
  GitMerge,
  HardDrive,
  Loader2,
  Pin,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unplug,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  collection,
  dbBackend,
  getOutbox,
  outboxStats,
  resetFailedOps,
  storageEstimate,
  storageStats,
  wipeLocal,
} from "@/lib/offline/localdb";
import { syncEngine } from "@/lib/offline/sync";
import { useSyncStatus } from "@/lib/offline/hooks";
import { AIQuizDoc, AttemptDoc, CardDoc, ChatDoc, DeckDoc, NoteDoc, ProgressDoc } from "@/lib/types";
import { useRemoteConfig, setRemoteConfigKey } from "@/lib/remote-config";
import { getOnDeviceCapabilities, type OnDeviceAvailability } from "@/lib/hybrid-ai";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { OnDeviceStatusPill } from "./ModelBadge";
import { SectionTitle, StatChip, timeAgo } from "./shared";

export function SyncView() {
  const sync = useSyncStatus();
  const stats = useMemo(() => storageStats(), [sync.pending, sync.lastSyncAt]);
  const [persisted, setPersisted] = useState<null | boolean>(null);
  const [quota, setQuota] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null);
  const [simOffline, setSimOffline] = useState(false);
  const rc = useRemoteConfig();
  const [onDeviceAvail, setOnDeviceAvail] = useState<OnDeviceAvailability | "checking">("checking");
  const [rcBusy, setRcBusy] = useState(false);

  // probe the on-device engine for the hybrid panel
  useEffect(() => {
    let alive = true;
    void getOnDeviceCapabilities().then((caps) => {
      if (alive) setOnDeviceAvail(caps.availability);
    });
    return () => {
      alive = false;
    };
  }, []);

  // ask the browser to make the offline
  // cache persistent so disk-pressure cleanup can't evict the lesson library.
  useEffect(() => {
    let alive = true;
    if (navigator.storage?.persisted) {
      navigator.storage
        .persisted()
        .then((v) => alive && setPersisted(v))
        .catch(() => {});
    }
    void storageEstimate().then((q) => {
      if (alive && q) setQuota(q);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggleSimulator = (v: boolean) => {
    syncEngine.setSimulatedOffline(v);
    setSimOffline(v);
    toast[v ? "info" : "success"](
      v ? "Network simulator ON — cloud unreachable" : "Network restored — outbox will flush",
      {
        description: v
          ? "AGNI now behaves exactly as if the connection dropped: writes queue in the outbox."
          : "Replaying the outbox to the cloud with Firestore-style idempotent writes.",
      },
    );
  };

  const requestPersist = async () => {
    try {
      if (navigator.storage?.persist) {
        const granted = await navigator.storage.persist();
        setPersisted(granted);
        toast[granted ? "success" : "info"](
          granted ? "Storage is now persistent" : "Browser kept auto-cleanup",
          {
            description: granted
              ? "Your offline lesson library is protected from disk-pressure eviction."
              : "AGNI will keep asking gracefully — data stays safe either way.",
          },
        );
      }
    } catch {
      /* unsupported — ignore */
    }
  };

  const outbox = getOutbox();
  const obStats = outboxStats();
  const counts = {
    progress: collection<ProgressDoc>("progress").get().length,
    attempts: collection<AttemptDoc>("attempts").get().length,
    chats: collection<ChatDoc>("chats").get().length,
    notes: collection<NoteDoc>("notes").get().length,
    aiQuizzes: collection<AIQuizDoc>("ai-quizzes").get().length,
    decks: collection<DeckDoc>("decks").get().length,
    cards: collection<CardDoc>("cards").get().length,
  };

  const exportAll = () => {
    const dump = {
      exportedAt: new Date().toISOString(),
      app: "AGNI",
      progress: collection<ProgressDoc>("progress").get(),
      attempts: collection<AttemptDoc>("attempts").get(),
      chats: collection<ChatDoc>("chats").get(),
      notes: collection<NoteDoc>("notes").get(),
      aiQuizzes: collection<AIQuizDoc>("ai-quizzes").get(),
      decks: collection<DeckDoc>("decks").get(),
      cards: collection<CardDoc>("cards").get(),
      outbox,
    };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agni-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Your data was exported", { description: "Everything AGNI stores on this device." });
  };

  return (
    <div className="max-w-3xl space-y-5">
      <SectionTitle>Offline-first sync</SectionTitle>

      {/* status hero */}
      <Card
        className={cn(
          "py-0 overflow-hidden",
          sync.online ? "border-emerald-500/30" : "border-red-500/30",
        )}
      >
        <CardContent className="p-5 flex items-center gap-4 flex-wrap">
          <div
            className={cn(
              "grid size-14 place-items-center rounded-2xl",
              sync.online ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400",
            )}
          >
            {sync.online ? <Cloud className="size-7" /> : <WifiOff className="size-7" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold text-lg leading-tight">
              {sync.online ? "Cloud reachable" : "You are offline"}
            </div>
            <div className="text-xs text-muted-foreground">
              {sync.online
                ? "Hybrid-Firebase endpoint is connected — writes flush automatically every 20s."
                : "Keep learning — every write is stored locally and replayed when you reconnect."}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="gap-2"
              disabled={!sync.online || sync.syncing || sync.pending === 0}
              onClick={sync.flushNow}
            >
              {sync.syncing ? <Loader2 className="size-4 animate-spin" /> : <ArrowDownUp className="size-4" />}
              Sync now
            </Button>
            <Button size="sm" variant="outline" className="gap-2" disabled={!sync.online} onClick={sync.pullNow}>
              <RefreshCw className="size-4" /> Pull catalog
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* network simulator */}
      <Card className={cn("py-0", simOffline && "border-amber-500/40")}>
        <CardContent className="p-5 flex items-center gap-4 flex-wrap">
          <div
            className={cn(
              "grid size-12 place-items-center rounded-2xl shrink-0",
              simOffline
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "bg-secondary text-muted-foreground",
            )}
          >
            <Unplug className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold flex items-center gap-2">
              Network simulator
              <span
                className={cn(
                  "rounded-full border px-1.5 py-0 text-[10px] font-bold",
                  dbBackend() === "indexeddb"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
                )}
              >
                {dbBackend() === "indexeddb" ? "IndexedDB" : "memory fallback"}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Flip the real offline-first experience without devtools: writes queue in the
              persistent IndexedDB outbox, then replay the moment you reconnect.
            </div>
          </div>
          <Switch checked={simOffline} onCheckedChange={toggleSimulator} aria-label="Simulate offline network" />
        </CardContent>
      </Card>

      {/* stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatChip label="pending writes" value={sync.pending} icon={CloudOff} tone={sync.pending > 0 ? "warn" : "success"} />
        <StatChip label="tombstones" value={sync.tombstones} icon={Eraser} tone={sync.tombstones > 0 ? "warn" : "success"} />
        <StatChip label="failed ops" value={sync.failed} icon={ShieldAlert} tone={sync.failed > 0 ? "warn" : "success"} />
        <StatChip label="conflicts (LWW)" value={sync.conflicts} icon={GitMerge} tone={sync.conflicts > 0 ? "warn" : "success"} />
        <StatChip label="last sync" value={sync.lastSyncAt ? timeAgo(sync.lastSyncAt) : "never"} icon={ArrowDownUp} />
        <StatChip label="catalog v" value={sync.contentVersion ?? "—"} icon={Database} />
        <StatChip label="local storage" value={`${stats.kb} KB`} icon={HardDrive} />
      </div>

      {/* ── Hybrid AI engine + Remote Config (Firebase AI Logic control room) ── */}
      <Card className="py-0">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold flex items-center gap-2">
              <FlaskConical className="size-4 text-primary" /> Hybrid AI engine
            </div>
            <OnDeviceStatusPill availability={onDeviceAvail} />
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Short prompts run on-device (Chrome built-in Gemini Nano) — private, instant, free,
            offline-capable. Long or complex prompts go to the cloud. These Remote Config flags
            drive the decision, exactly like Firebase Remote Config in production.
          </p>
          <div className="flex items-center justify-between gap-3 rounded-xl border bg-secondary/40 px-4 py-3">
            <div>
              <div className="text-sm font-semibold">On-device inference</div>
              <div className="text-[11px] text-muted-foreground">Run short prompts on-device when available</div>
            </div>
            <Switch
              checked={rc.config.onDeviceEnabled}
              disabled={rcBusy || !sync.online}
              onCheckedChange={async (v) => {
                setRcBusy(true);
                const ok = await setRemoteConfigKey("onDeviceEnabled", String(v));
                setRcBusy(false);
                if (ok) {
                  rc.refresh();
                  toast.success(v ? "On-device AI enabled" : "On-device AI disabled", {
                    description: v ? "Short prompts will try Gemini Nano first." : "All prompts go to the cloud.",
                  });
                } else {
                  toast.error("Could not update Remote Config");
                }
              }}
              aria-label="Toggle on-device inference"
            />
          </div>
          <div className="rounded-xl border bg-secondary/40 px-4 py-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">On-device char budget</div>
                <div className="text-[11px] text-muted-foreground">Prompts longer than this always go to the cloud</div>
              </div>
              <span className="font-bold tabular-nums text-primary">{rc.config.onDeviceCharBudget}</span>
            </div>
            <Slider
              min={500}
              max={12000}
              step={500}
              value={[rc.config.onDeviceCharBudget]}
              disabled={rcBusy || !sync.online}
              onValueCommit={async ([v]) => {
                setRcBusy(true);
                const ok = await setRemoteConfigKey("onDeviceCharBudget", String(v));
                setRcBusy(false);
                if (ok) rc.refresh();
              }}
              aria-label="On-device character budget"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-lg bg-secondary/60 px-3 py-2">
              <div className="font-bold">{rc.config.cloudModel}</div>
              <div className="text-muted-foreground">cloud model (Remote Config)</div>
            </div>
            <div className="rounded-lg bg-secondary/60 px-3 py-2">
              <div className="font-bold tabular-nums">{rc.config.quizQuestionsPerQuiz}</div>
              <div className="text-muted-foreground">questions per AI quiz</div>
            </div>
            <div className="rounded-lg bg-secondary/60 px-3 py-2">
              <div className="font-bold tabular-nums">{rc.config.summarizeThreshold}</div>
              <div className="text-muted-foreground">summarize → cloud threshold</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* outbox */}
      <Card className="py-0">
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="text-sm font-bold flex items-center gap-2">
              <CloudOff className="size-4 text-primary" /> Write outbox
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold tabular-nums">{outbox.length}</span>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {obStats.pendingDeletes} delete · {obStats.tombstones} tombstones
              </span>
            </div>
            <div className="flex items-center gap-2">
              {sync.failed > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() => {
                    const n = resetFailedOps();
                    toast.success(`${n} failed op${n === 1 ? "" : "s"} re-queued`, {
                      description: "Backoff cleared — the next flush retries them.",
                    });
                    void sync.flushNow();
                  }}
                >
                  <RotateCcw className="size-3" /> Retry failed ({sync.failed})
                </Button>
              )}
              {outbox.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  next auto-flush within 20s {sync.online ? "" : "(waiting for connection)"}
                </span>
              )}
            </div>
          </div>
          {outbox.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3 text-center">
              All caught up — every write has been acknowledged by the cloud. ✅
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {outbox.slice(0, 30).map((op) => (
                <div key={op.id} className="flex items-center gap-3 rounded-lg bg-secondary/60 px-3 py-2 text-xs">
                  <span className="font-mono font-bold text-primary min-w-14">{op.col}</span>
                  <span className="font-mono text-muted-foreground truncate flex-1">{op.docId.slice(0, 18)}</span>
                  {op.op === "delete" && (
                    <span className="rounded-full bg-red-500/15 text-red-600 dark:text-red-400 px-1.5 py-0.5 font-bold shrink-0">DEL</span>
                  )}
                  <span className="text-muted-foreground shrink-0">{timeAgo(op.queuedAt)}</span>
                  {op.failed ? (
                    <span className="rounded-full bg-red-500/15 text-red-600 dark:text-red-400 px-1.5 py-0.5 font-bold shrink-0">dead-letter</span>
                  ) : op.tries > 0 ? (
                    <span className="rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 font-bold shrink-0">
                      retry ×{op.tries}
                    </span>
                  ) : null}
                </div>
              ))}
              {outbox.length > 30 && (
                <p className="text-[11px] text-muted-foreground text-center">+ {outbox.length - 30} more…</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* sync backend */}
      <Card className="py-0">
        <CardContent className="p-5 space-y-3">
          <div className="text-sm font-bold flex items-center gap-2">
            <Database className="size-4 text-primary" /> Cloud sync backend
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "agni-api", label: "AGNI API", desc: "Prisma/SQLite mirror — default, zero-config" },
                { id: "firestore", label: "Firestore", desc: "Real Firebase cloud sync — needs .env config + sign-in" },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  const ok = syncEngine.setBackend(b.id);
                  toast[ok ? "success" : "error"](
                    ok ? `Backend switched to ${b.label}` : "Firestore unavailable — configure NEXT_PUBLIC_FIREBASE_* in .env first",
                  );
                }}
                className={cn(
                  "rounded-xl border p-3 text-left transition-colors",
                  sync.backend === b.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40",
                )}
              >
                <div className="text-xs font-bold">{b.label}</div>
                <div className="text-[10px] text-muted-foreground leading-snug mt-0.5">{b.desc}</div>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">
            Both backends speak the same outbox protocol: idempotent set-with-merge writes,
            delete tombstones and last-write-wins conflict resolution. Active: <strong>{sync.backend}</strong>.
          </p>
        </CardContent>
      </Card>

      {/* storage persistence */}
      <Card className="py-0">
        <CardContent className="p-5 flex items-center gap-4 flex-wrap">
          <div
            className={cn(
              "grid size-12 place-items-center rounded-2xl shrink-0",
              persisted
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            )}
          >
            {persisted ? <ShieldCheck className="size-6" /> : <Pin className="size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">
              {persisted === null
                ? "Storage persistence"
                : persisted
                  ? "Offline cache is persistent"
                  : "Make the offline cache persistent"}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {persisted
                ? "The browser will not evict AGNI's cached lessons, quizzes and progress under disk pressure."
                : "Request navigator.storage.persist() so the offline library survives disk cleanup."}
            </div>
          </div>
          {persisted !== null && !persisted && (
            <Button size="sm" variant="outline" className="gap-2 shrink-0" onClick={() => void requestPersist()}>
              <Pin className="size-4" /> Persist storage
            </Button>
          )}
        </CardContent>
      </Card>

      {/* local data */}
      <Card className="py-0">
        <CardContent className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold flex items-center gap-2">
              <Database className="size-4 text-primary" /> On this device
            </div>
            <span className="text-[11px] text-muted-foreground">
              {stats.docs} docs · {stats.kb} KB · backend: {dbBackend()}
              {quota ? ` · ${(quota.usage / 1048576).toFixed(1)} MB of ${(quota.quota / 1048576).toFixed(0)} MB origin quota` : ""}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            {[
              { label: "lesson progress", value: counts.progress },
              { label: "test attempts", value: counts.attempts },
              { label: "chat messages", value: counts.chats },
              { label: "AI notes", value: counts.notes },
              { label: "AI quizzes", value: counts.aiQuizzes },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-secondary py-2.5">
                <div className="text-lg font-extrabold tabular-nums">{s.value}</div>
                <div className="text-[10px] font-medium text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button variant="outline" size="sm" className="gap-2" onClick={exportAll}>
              <Download className="size-4" /> Export my data (JSON)
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-red-600 hover:text-red-700 border-red-500/30 hover:bg-red-500/10">
                  <Trash2 className="size-4" /> Wipe local data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Erase all local AGNI data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This clears the offline cache, your local progress, chats and the outbox on this
                    device. Already-synced data stays in the cloud. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep my data</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-red-600 hover:bg-red-700"
                    onClick={() => {
                      wipeLocal();
                      toast.success("Local data wiped — reloading…");
                      setTimeout(() => window.location.reload(), 800);
                    }}
                  >
                    Wipe everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* architecture story */}
      <Card className="py-0 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
        <CardContent className="p-5 space-y-3">
          <div className="text-sm font-bold flex items-center gap-2 text-primary">
            <FlaskConical className="size-4" /> How AGNI&apos;s offline-first hybrid sync works
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 text-sm text-muted-foreground marker:font-bold marker:text-primary">
            <li>
              <strong className="text-foreground">Local-first writes.</strong> Progress, attempts
              and chats are written to an on-device IndexedDB document store with a
              Firestore-like API — the UI never waits for the network.
            </li>
            <li>
              <strong className="text-foreground">Outbox pattern.</strong> Every write is also
              queued as an idempotent op (client-generated ids → safe retries, at-least-once
              delivery).
            </li>
            <li>
              <strong className="text-foreground">Hybrid cloud.</strong> When online, ops flush to
              the AGNI server which upserts them and journals everything in a Firestore-style
              oplog. The same client API could point at real Firebase.
            </li>
            <li>
              <strong className="text-foreground">Versioned catalog.</strong> Courses, lessons and
              quizzes are pulled with ETag-style version checks and cached — tests are graded
              on-device, so exams work in flight mode.
            </li>
            <li>
              <strong className="text-foreground">Offline AI fallback.</strong> Without a
              connection the tutor answers from cached lessons via keyword retrieval — the fire
              stays lit.
            </li>
          </ol>
          <p className="text-[11px] text-muted-foreground pt-1 border-t">
            Everything on this page runs locally first — the cloud is an accelerator, never a
            dependency.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
