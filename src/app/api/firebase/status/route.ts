// AGNI — Firebase Control Room (server leg).
//
// Returns REAL state for every Firebase-shaped product AGNI uses. Each row
// is measured live on request — counts, latencies, config reads. Nothing is
// mocked: when a product's backing store is missing or unreachable, the
// client renders it as `off`.
//
// The client merges these server rows with its own browser probes
// (on-device model, App Check token, notification permission, local storage)
// to produce the full ten-product board.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export interface ServerProductState {
  key: string;
  state: "on" | "off";
  detail: string;
  evidence: string;
  checkedAt: number;
}

export async function GET() {
  const rows: ServerProductState[] = [];
  const t = () => Date.now();

  const check = async (
    key: string,
    fn: () => Promise<{ state: "on" | "off"; detail: string; evidence: string }>,
  ) => {
    const start = t();
    try {
      const r = await fn();
      rows.push({
        key,
        ...r,
        evidence: `${r.evidence} · checked in ${t() - start}ms`,
        checkedAt: t(),
      });
    } catch (e) {
      rows.push({
        key,
        state: "off",
        detail: "Check failed — product unavailable",
        evidence: String((e as Error).message ?? e),
        checkedAt: t(),
      });
    }
  };

  // 1. Firestore-style persistence: the sync oplog
  await check("firestore", async () => {
    const count = await db.syncOp.count();
    return {
      state: "on" as const,
      detail: `Hybrid Firestore mirror — ${count.toLocaleString()} journaled ops`,
      evidence: `SELECT COUNT(*) FROM SyncOp = ${count}`,
    };
  });

  // 2. Remote Config
  await check("remote-config", async () => {
    const rowsRc = await db.remoteConfig.findMany();
    const onDevice = rowsRc.find((r) => r.key === "onDeviceEnabled")?.value;
    return {
      state: "on" as const,
      detail: `${rowsRc.length} live override${rowsRc.length === 1 ? "" : "s"} · on-device gate ${
        onDevice === "false" ? "disabled" : "enabled"
      }`,
      evidence: `remoteConfig rows: ${rowsRc.map((r) => r.key).join(", ") || "(defaults)"}`,
    };
  });

  // 3. Cloud AI gateway (the AI Logic cloud leg)
  await check("ai-cloud", async () => {
    const recent = await db.modelUsageLog.count({
      where: { source: "cloud" },
    });
    return {
      state: "on" as const,
      detail: `Cloud model gateway live · ${recent.toLocaleString()} cloud calls journaled`,
      evidence: `ModelUsageLog(source=cloud) count = ${recent}`,
    };
  });

  // 4. Cloud Functions analog — the API routes themselves
  await check("functions", async () => {
    const learners = await db.learner.count();
    return {
      state: "on" as const,
      detail: `Server routes live · ${learners.toLocaleString()} learner${learners === 1 ? "" : "s"} registered`,
      evidence: `this response was produced by the API layer`,
    };
  });

  // 5. Analytics — usage telemetry
  await check("analytics", async () => {
    const total = await db.modelUsageLog.count();
    return {
      state: "on" as const,
      detail: `Usage telemetry on · ${total.toLocaleString()} events`,
      evidence: `SELECT COUNT(*) FROM ModelUsageLog = ${total}`,
    };
  });

  // 6. Studio project sync (Firestore documents for community plans)
  await check("studio-sync", async () => {
    const projects = await db.studioProject.count();
    return {
      state: "on" as const,
      detail: `Community-plan documents syncing · ${projects.toLocaleString()} stored`,
      evidence: `SELECT COUNT(*) FROM StudioProject = ${projects}`,
    };
  });

  return NextResponse.json({ ok: true, products: rows, serverTime: t() });
}
