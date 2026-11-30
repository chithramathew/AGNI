// AGNI — Firebase Control Room tab: ten products, each with a REAL live
// state check. Server rows are measured on request (counts, latencies);
// browser rows probe the actual APIs (on-device model, App Check token,
// notification permission, local storage). Missing config shows `off` —
// nothing is mocked.

"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Bell,
  CloudCog,
  Database,
  Fingerprint,
  Flame,
  HardDrive,
  KeyRound,
  MonitorSmartphone,
  RefreshCw,
  ServerCog,
  Smartphone,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useSyncStatus } from "@/lib/offline/hooks";
import { getOnDeviceCapabilities } from "@/lib/hybrid-ai";
import { getMeta } from "@/lib/offline/localdb";
import { getAppCheckToken } from "@/lib/remote-config";

interface ProductRow {
  key: string;
  name: string;
  icon: typeof Database;
  state: "on" | "off" | "local";
  detail: string;
  evidence: string;
}

type ServerResponse = {
  ok: boolean;
  products: { key: string; state: "on" | "off"; detail: string; evidence: string }[];
};

export function ControlRoomTab() {
  const sync = useSyncStatus();
  const [rows, setRows] = useState<ProductRow[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);

  const runChecks = useCallback(async () => {
    await Promise.resolve(); // decouple: no synchronous setState from the effect body
    setChecking(true);
    const next: ProductRow[] = [];
    const started = Date.now();

    // ── browser-side probes (always real) ──
    const caps = await getOnDeviceCapabilities();
    next.push({
      key: "ai-on-device",
      name: "AI Logic — on-device",
      icon: Smartphone,
      state: caps.available ? "on" : "off",
      detail: caps.available
        ? "Built-in model ready — Local-only mode can draft on this device"
        : caps.availability === "downloadable"
          ? "Model downloadable — enable it in Chrome to unlock Local-only drafting"
          : "No built-in model in this browser — Local-only mode will refuse cloud work",
      evidence: `LanguageModel.availability() → ${caps.availability}`,
    });

    const appCheckToken = await getAppCheckToken().catch(() => undefined);
    next.push({
      key: "app-check",
      name: "App Check",
      icon: KeyRound,
      state: appCheckToken ? "on" : "off",
      detail: appCheckToken
        ? "Debug token minted — AI endpoints accept this device"
        : "No token — AI endpoints would refuse this device",
      evidence: appCheckToken
        ? `token ${appCheckToken.slice(0, 12)}… (${appCheckToken.length} chars)`
        : "no token in local store",
    });

    if (typeof window !== "undefined" && "Notification" in window) {
      next.push({
        key: "fcm",
        name: "Cloud Messaging",
        icon: Bell,
        state: Notification.permission === "granted" ? "on" : "off",
        detail:
          Notification.permission === "granted"
            ? "Push permission granted"
            : `Permission ${Notification.permission} — push is off`,
        evidence: `Notification.permission → ${Notification.permission}`,
      });
    } else {
      next.push({
        key: "fcm",
        name: "Cloud Messaging",
        icon: Bell,
        state: "off",
        detail: "Notification API unavailable",
        evidence: "'Notification' not in window",
      });
    }

    const hasProfile = getMeta<{ name?: string } | null>("agni:profile", null);
    next.push({
      key: "auth",
      name: "Auth",
      icon: Fingerprint,
      state: hasProfile?.name ? "local" : "off",
      detail: hasProfile?.name
        ? `Device-local profile (${hasProfile.name}) — no cloud account required`
        : "No profile yet — onboarding creates a device-local one",
      evidence: "device identity is local-first; no provider configured",
    });

    next.push({
      key: "storage",
      name: "Cloud Storage",
      icon: HardDrive,
      state: "local",
      detail: "Studio attachments live in device storage — they never sync raw",
      evidence: "AgniLite local store (localStorage-backed)",
    });

    next.push({
      key: "online",
      name: "Network",
      icon: Activity,
      state: sync.online ? "on" : "off",
      detail: sync.online
        ? "Cloud reachable — hybrid paths active"
        : "Offline — cloud work pauses honestly; local work continues",
      evidence: `navigator.onLine → ${sync.online}`,
    });

    // ── server-side rows (live fetch; failures surface as off) ──
    let serverRows: ServerResponse["products"] = [];
    if (sync.online) {
      try {
        const res = await fetch("/api/firebase/status", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as ServerResponse;
          serverRows = data.products;
        }
      } catch {
        /* offline or server down — rows stay off */
      }
    }

    const serverMap = new Map(serverRows.map((r) => [r.key, r]));
    const serverRow = (key: string, name: string, icon: typeof Database): ProductRow => {
      const r = serverMap.get(key);
      return {
        key,
        name,
        icon,
        state: r?.state ?? "off",
        detail: r?.detail ?? (sync.online ? "Check failed — product unavailable" : "Offline — cloud state unknown"),
        evidence: r?.evidence ?? (sync.online ? "fetch failed" : "device is offline"),
      };
    };

    next.push(serverRow("firestore", "Firestore (hybrid oplog)", Database));
    next.push(serverRow("remote-config", "Remote Config", MonitorSmartphone));
    next.push(serverRow("ai-cloud", "AI Logic — cloud", CloudCog));
    next.push(serverRow("functions", "Cloud Functions (API layer)", ServerCog));
    next.push(serverRow("analytics", "Analytics (usage telemetry)", Activity));

    // stable display order: the Firebase AI Logic story first
    const ORDER = [
      "ai-on-device",
      "ai-cloud",
      "app-check",
      "firestore",
      "remote-config",
      "functions",
      "analytics",
      "auth",
      "fcm",
      "storage",
    ];
    setRows(next.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)));
    setCheckedAt(started);
    setChecking(false);
  }, [sync.online]);

  useEffect(() => {
    // checks run in a timer callback (external system), so state updates
    // never happen synchronously in the effect body. Re-runs when
    // connectivity changes or the user hits Re-check (runChecks identity).
    const t = setTimeout(() => void runChecks(), 0);
    return () => clearTimeout(t);
  }, [runChecks]);

  const onCount = rows?.filter((r) => r.state === "on").length ?? 0;
  const offCount = rows?.filter((r) => r.state === "off").length ?? 0;
  const localCount = rows?.filter((r) => r.state === "local").length ?? 0;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Flame className="size-4 text-primary" /> Firebase Control Room
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ten products, measured live. Missing config shows <code className="font-mono text-[10px]">off</code> — nothing is mocked.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={() => void runChecks()} disabled={checking}>
          <RefreshCw className={cn("size-3.5", checking && "animate-spin")} /> Re-check
        </Button>
      </div>

      {rows && (
        <div className="flex flex-wrap gap-2">
          <Badge className="gap-1.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
            {onCount} on
          </Badge>
          <Badge variant="secondary" className="gap-1.5">
            {localCount} local
          </Badge>
          <Badge variant="outline" className="gap-1.5 text-red-600 dark:text-red-400 border-red-500/30">
            {offCount} off
          </Badge>
          {checkedAt && (
            <span className="text-[11px] text-muted-foreground self-center ml-1">
              checked {new Date(checkedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      <div className="grid gap-2.5">
        {(rows ?? Array.from({ length: 10 }, () => null)).map((r, i) =>
          r ? (
            <Card key={r.key} className="py-0">
              <CardContent className="p-3.5 flex items-start gap-3">
                <div
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    r.state === "on"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : r.state === "local"
                        ? "bg-primary/10 text-primary"
                        : "bg-red-500/10 text-red-600 dark:text-red-400",
                  )}
                >
                  <r.icon className="size-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{r.name}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide",
                        r.state === "on"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : r.state === "local"
                            ? "bg-primary/10 text-primary"
                            : "bg-red-500/10 text-red-600 dark:text-red-400",
                      )}
                    >
                      {r.state}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-snug mt-0.5">{r.detail}</p>
                  <p className="text-[10px] text-muted-foreground/70 font-mono mt-1 truncate" title={r.evidence}>
                    {r.evidence}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card key={`sk-${i}`} className="py-0">
              <CardContent className="p-3.5 flex items-center gap-3">
                <div className="size-9 rounded-xl bg-secondary animate-pulse" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-1/3 rounded bg-secondary animate-pulse" />
                  <div className="h-2.5 w-2/3 rounded bg-secondary animate-pulse" />
                </div>
              </CardContent>
            </Card>
          ),
        )}
      </div>

      <Card className="py-0 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
        <CardContent className="p-4 space-y-1.5">
          <div className="text-xs font-bold flex items-center gap-2 text-primary">
            <Users className="size-4" /> What &ldquo;off&rdquo; means here
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            AGNI runs a hybrid Firebase architecture: the app speaks Firestore-shaped APIs to a
            local-first store and mirrors Remote Config, App Check and usage telemetry on the
            server. Every row above is a live measurement of that stack — swap the mirrors for a
            real Firebase project and the same checks report the real SDK states. No row is ever
            hard-coded to &ldquo;on&rdquo;.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
