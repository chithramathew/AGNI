import { NextResponse } from "next/server";
import { cloudChat, type ChatMsg } from "@/lib/cloud-ai";
import { firestore, touchUser } from "@/lib/server/accounts";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

// server cloud fallback for the hybrid chat. The PRIMARY path is Firebase AI
// Logic (client-side, PREFER_ON_DEVICE). This route only runs when Firebase
// isn't configured. It is session-gated + rate-limited.
export async function POST(req: Request) {
  const guard = await guardCloudAi(req, "ai-chat");
  if (guard.response) return guard.response;
  const parsed = await readJsonLimited<{ messages?: ChatMsg[]; temperature?: number; topic?: string }>(req, 48_000);
  if ("response" in parsed) return parsed.response;
  const body = parsed.data;
  if (!Array.isArray(body.messages) || body.messages.length > 22 || body.messages.some((m) => typeof m.content !== "string" || m.content.length > 12_000)) {
    return NextResponse.json({ error: "invalid messages" }, { status: 400 });
  }
  const userId = guard.userId;
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!body.messages?.length) {
    return NextResponse.json({ error: "messages required" }, { status: 400 });
  }

  const start = performance.now();
  try {
    const { text: content, model } = await cloudChat(body.messages, { temperature: body.temperature });
    const latencyMs = Math.round(performance.now() - start);

    await firestore.usage.log({
      userId,
      source: "cloud",
      modelName: model,
      feature: "chat",
      inputChars: body.messages.reduce((s, m) => s + m.content.length, 0),
      outputChars: content.length,
      latencyMs,
      success: true,
    });

    // streak/XP maintenance (XP computed server-side)
    const user = await touchUser(userId, 5);
    if (user) {
      return NextResponse.json({ content, latencyMs, source: "cloud", demoFallback: true, streak: user.streak, xp: user.xp });
    }
    return NextResponse.json({ content, latencyMs, source: "cloud", demoFallback: true });
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    await firestore.usage.log({
      userId,
      source: "cloud",
      modelName: "gemini-cloud-fallback",
      feature: "chat",
      inputChars: body.messages.reduce((s, m) => s + m.content.length, 0),
      outputChars: 0,
      latencyMs,
      success: false,
    });
    return NextResponse.json(
      { error: (err as Error).message ?? "cloud chat failed" },
      { status: 500 }
    );
  }
}
