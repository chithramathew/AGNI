import { NextResponse } from "next/server";
import { uidFromCookies } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { verifyAppCheckToken } from "@/lib/server/firebase";

export async function guardCloudAi(request: Request, route: string) {
  const userId = await uidFromCookies();
  if (!userId) return { userId: null, response: NextResponse.json({ error: "unauthenticated" }, { status: 401 }) };
  const appCheck = request.headers.get("x-app-check");
  if (!(await verifyAppCheckToken(appCheck))) {
    return { userId: null, response: NextResponse.json({ error: "App Check verification failed" }, { status: 401 }) };
  }
  const limit = await rateLimit(`${route}:${userId}`, { windowMs: 60_000, max: 8 });
  if (!limit.ok) {
    return { userId: null, response: NextResponse.json({ error: "rate limit", retryAfterMs: limit.retryAfterMs }, { status: 429 }) };
  }
  return { userId, response: null };
}

export async function readJsonLimited<T>(request: Request, maxBytes = 32_000): Promise<{ data: T } | { response: NextResponse }> {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) return { response: NextResponse.json({ error: "request too large" }, { status: 413 }) };
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      return { response: NextResponse.json({ error: "request too large" }, { status: 413 }) };
    }
    return { data: JSON.parse(text) as T };
  } catch {
    return { response: NextResponse.json({ error: "invalid JSON" }, { status: 400 }) };
  }
}

export function adminOnlyResponse(): NextResponse {
  return NextResponse.json({ error: "admin only" }, { status: 403 });
}
