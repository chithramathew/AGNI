import { NextResponse } from "next/server";
import { cloudSummarize } from "@/lib/cloud-ai";
import { firestore } from "@/lib/server/accounts";
import { uidFromCookies } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";

// server cloud fallback summarizer. PRIMARY path: Firebase AI Logic (client).
export async function POST(req: Request) {
  const userId = await uidFromCookies();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const rl = rateLimit(`summarize:${userId}`);
  if (!rl.ok) return NextResponse.json({ error: "rate limit", retryAfterMs: rl.retryAfterMs }, { status: 429 });

  const body = (await req.json()) as {
    messages?: Array<{ role: string; content: string }>;
    text?: string;
    mode?: "brief" | "detailed";
  };

  let text = body.text;
  let mode = body.mode;
  if (!text && body.messages?.length) {
    const sys = body.messages.find((m) => m.role === "system")?.content ?? "";
    mode = /detailed/i.test(sys) ? "detailed" : "brief";
    const user = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    text = user.replace(/^summarize[:\s]*\n*/i, "");
  }
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });

  const start = performance.now();
  try {
    const summary = await cloudSummarize(text, { mode });
    const latencyMs = Math.round(performance.now() - start);
    await firestore.usage.log({
      userId, source: "cloud", modelName: "gemini-cloud-fallback", feature: "summarize",
      inputChars: text.length, outputChars: summary.length, latencyMs, success: true,
    });
    return NextResponse.json({ content: summary, latencyMs, source: "cloud", demoFallback: true });
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    await firestore.usage.log({
      userId, source: "cloud", modelName: "gemini-cloud-fallback", feature: "summarize",
      inputChars: text.length, outputChars: 0, latencyMs, success: false,
    });
    return NextResponse.json({ error: (err as Error).message ?? "summarize failed" }, { status: 500 });
  }
}
