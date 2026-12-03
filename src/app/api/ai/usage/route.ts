// AGNI — hybrid AI usage telemetry (Firebase AI Logic analytics).
// POST logs one hybrid call (which engine served it, latency, chars).
// GET returns the on-device vs. cloud summary — scoped to the signed-in user
// when a session cookie is present, aggregate otherwise.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { uidFromCookies } from "@/lib/session";
import { UsageSummary } from "@/lib/types";
import { rateLimit } from "@/lib/rate-limit";
import { readJsonLimited } from "@/lib/server/request-guards";
import { z } from "zod";

export const dynamic = "force-dynamic";

const UsagePayload = z.object({
  deviceId: z.string().max(128).optional(),
  source: z.enum(["on-device", "cloud"]),
  modelName: z.string().max(120).default("unknown"),
  feature: z.enum(["chat", "summarize", "quiz", "flashcards", "notes", "studio-draft", "studio-funding"]),
  inputChars: z.number().int().min(0).max(100_000),
  outputChars: z.number().int().min(0).max(100_000),
  latencyMs: z.number().int().min(0).max(600_000),
  success: z.boolean().default(true),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const userId = await uidFromCookies();
    if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    const rl = await rateLimit(`usage:${userId}`, { max: 60 });
    if (!rl.ok) return NextResponse.json({ error: "rate limit" }, { status: 429 });
    const requestBody = await readJsonLimited<unknown>(request, 4_000);
    if ("response" in requestBody) return requestBody.response;
    const parsed = UsagePayload.safeParse(requestBody.data);
    if (!parsed.success) return NextResponse.json({ error: "invalid payload" }, { status: 400 });
    const body = parsed.data;
    await db.modelUsageLog.create({
      data: {
        deviceId: body.deviceId?.slice(0, 128) ?? null,
        userId,
        source: body.source,
        modelName: body.modelName ?? "unknown",
        feature: body.feature,
        inputChars: Math.max(0, Math.round(body.inputChars ?? 0)),
        outputChars: Math.max(0, Math.round(body.outputChars ?? 0)),
        latencyMs: Math.max(0, Math.round(body.latencyMs ?? 0)),
        success: body.success ?? true,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("usage log failed", e);
    return NextResponse.json({ ok: false }, { status: 200 }); // never block the learner
  }
}

export async function GET() {
  try {
    const userId = await uidFromCookies();
    if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    const rows = await db.modelUsageLog.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 2000,
    });
    const onDevice = rows.filter((r) => r.source === "on-device");
    const cloud = rows.filter((r) => r.source === "cloud");
    const sumLat = (arr: typeof rows) => arr.reduce((s, r) => s + r.latencyMs, 0);

    const features = ["chat", "summarize", "quiz", "flashcards", "notes"];
    const byFeature: UsageSummary["byFeature"] = {};
    for (const f of features) {
      byFeature[f] = {
        onDevice: rows.filter((r) => r.feature === f && r.source === "on-device").length,
        cloud: rows.filter((r) => r.feature === f && r.source === "cloud").length,
      };
    }

    const summary: UsageSummary = {
      total: rows.length,
      onDevice: onDevice.length,
      cloud: cloud.length,
      onDeviceAvgLatency: onDevice.length ? Math.round(sumLat(onDevice) / onDevice.length) : 0,
      cloudAvgLatency: cloud.length ? Math.round(sumLat(cloud) / cloud.length) : 0,
      onDeviceChars: onDevice.reduce((s, r) => s + r.outputChars, 0),
      cloudChars: cloud.reduce((s, r) => s + r.outputChars, 0),
      byFeature,
    };
    return NextResponse.json(summary);
  } catch (e) {
    console.error("usage summary failed", e);
    return NextResponse.json({ error: "could not load usage" }, { status: 500 });
  }
}
