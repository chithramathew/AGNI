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
import { uidFromCookies } from "@/lib/session";
import { z } from "zod";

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
    const body = (await request.json()) as { key?: string; value?: string };
    if (!body.key || !(body.key in REMOTE_CONFIG_DEFAULTS)) {
      return NextResponse.json({ error: "unknown config key" }, { status: 400 });
    }
    await setRemoteConfigKey(body.key as keyof typeof REMOTE_CONFIG_DEFAULTS, String(body.value));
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

/** Bulk update — admin-only when AGNI_ADMINS is configured (open in dev). */
export async function PATCH(request: NextRequest) {
  try {
    // Admin gate: when AGNI_ADMINS is set, require a signed-in admin.
    const adminsConfigured = (process.env.AGNI_ADMINS ?? "").trim().length > 0;
    if (adminsConfigured) {
      const uid = await uidFromCookies();
      if (!uid) return NextResponse.json({ error: "admin only" }, { status: 403 });
      const user = await getUser(uid);
      if (!user || !isAdmin(user.email)) {
        return NextResponse.json({ error: "admin only" }, { status: 403 });
      }
    }

    const parsed = PatchBody.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });

    const unknown = Object.keys(parsed.data).filter((k) => !(k in REMOTE_CONFIG_DEFAULTS));
    if (unknown.length > 0) {
      return NextResponse.json({ error: `unknown config keys: ${unknown.join(", ")}` }, { status: 400 });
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
