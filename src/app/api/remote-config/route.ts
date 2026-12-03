// AGNI — Remote Config endpoint (Firebase Remote Config mirror).
// GET returns the effective config; POST updates a single key;
// PATCH performs bulk admin-gated updates (ported from the accounts build —
// writes require an admin session when AGNI_ADMINS is configured).

import { NextRequest, NextResponse } from "next/server";
import {
  getRemoteConfig,
  setRemoteConfigKey,
  REMOTE_CONFIG_DEFAULTS,
} from "@/lib/server/firebase";
import { getUser, isAdmin } from "@/lib/server/accounts";
import { z } from "zod";
import { adminOnlyResponse, readJsonLimited } from "@/lib/server/request-guards";
import { uidFromCookies } from "@/lib/session";
import { verifyAppCheckToken } from "@/lib/server/firebase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const config = await getRemoteConfig();
    return NextResponse.json(config);
  } catch (e) {
    console.error("remote-config read failed", e);
    return NextResponse.json(REMOTE_CONFIG_DEFAULTS);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdmin(request))) return adminOnlyResponse();
    const parsed = await readJsonLimited<{ key?: string; value?: unknown }>(request, 2_000);
    if ("response" in parsed) return parsed.response;
    const { key, value } = parsed.data;
    if (!key || !(key in REMOTE_CONFIG_DEFAULTS) || !validConfigValue(key as keyof typeof REMOTE_CONFIG_DEFAULTS, value)) {
      return NextResponse.json({ error: "invalid config key or value" }, { status: 400 });
    }
    await setRemoteConfigKey(key as keyof typeof REMOTE_CONFIG_DEFAULTS, String(value));
    const config = await getRemoteConfig();
    return NextResponse.json(config);
  } catch (e) {
    console.error("remote-config write failed", e);
    return NextResponse.json({ error: "could not update config" }, { status: 500 });
  }
}

const PatchBody = z.record(z.string(), z.string()).refine(
  (rec) => Object.keys(rec).length >= 1 && Object.keys(rec).length <= 10,
  "1-10 keys required"
);

/** Bulk update is always admin-only; missing allowlists fail closed. */
export async function PATCH(request: NextRequest) {
  try {
    if (!(await requireAdmin(request))) return adminOnlyResponse();

    const requestBody = await readJsonLimited<Record<string, unknown>>(request, 8_000);
    if ("response" in requestBody) return requestBody.response;
    const parsed = PatchBody.safeParse(Object.fromEntries(Object.entries(requestBody.data).map(([k, v]) => [k, String(v)])));
    if (!parsed.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });

    const unknown = Object.keys(parsed.data).filter((k) => !(k in REMOTE_CONFIG_DEFAULTS));
    if (unknown.length > 0) {
      return NextResponse.json({ error: `unknown config keys: ${unknown.join(", ")}` }, { status: 400 });
    }
    if (Object.entries(parsed.data).some(([key, value]) => !validConfigValue(key as keyof typeof REMOTE_CONFIG_DEFAULTS, value))) {
      return NextResponse.json({ error: "invalid config value" }, { status: 400 });
    }

    for (const [key, value] of Object.entries(parsed.data)) {
      await setRemoteConfigKey(key as keyof typeof REMOTE_CONFIG_DEFAULTS, value);
    }
    const config = await getRemoteConfig();
    return NextResponse.json(config);
  } catch (e) {
    console.error("remote-config patch failed", e);
    return NextResponse.json({ error: "could not update config" }, { status: 500 });
  }
}

async function requireAdmin(request: NextRequest): Promise<boolean> {
  const uid = await uidFromCookies();
  if (!uid) return false;
  if (!(await verifyAppCheckToken(request.headers.get("x-app-check")))) return false;
  const user = await getUser(uid);
  return Boolean(user && isAdmin(user.email));
}

function validConfigValue(key: keyof typeof REMOTE_CONFIG_DEFAULTS, value: unknown): boolean {
  const parsed = typeof value === "string" ? value : String(value);
  if (typeof REMOTE_CONFIG_DEFAULTS[key] === "boolean") return parsed === "true" || parsed === "false";
  if (typeof REMOTE_CONFIG_DEFAULTS[key] === "number") {
    const number = Number(parsed);
    if (!Number.isFinite(number)) return false;
    const limits: Partial<Record<keyof typeof REMOTE_CONFIG_DEFAULTS, [number, number]>> = {
      onDeviceCharBudget: [256, 20_000], quizQuestionsPerQuiz: [3, 10],
      summarizeThreshold: [256, 20_000], streakBoostXp: [0, 500], dailyGoalSessions: [1, 20],
    };
    const [min, max] = limits[key] ?? [0, 1_000_000];
    return Number.isInteger(number) && number >= min && number <= max;
  }
  return parsed.length > 0 && parsed.length <= 80 && /^[a-zA-Z0-9._-]+$/.test(parsed);
}
