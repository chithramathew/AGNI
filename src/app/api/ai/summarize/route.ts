import { NextResponse } from "next/server";
import { cloudSummarize } from "@/lib/cloud-ai";
import { firestore } from "@/lib/server/accounts";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

// server cloud fallback summarizer. PRIMARY path: Firebase AI Logic (client).
export async function POST(req: Request) {
  const guard = await guardCloudAi(req, "ai-summarize");
  if (guard.response) return guard.response;
  const parsed = await readJsonLimited<{
    messages?: Array<{ role: string; content: string }>;
    text?: string;
    mode?: "brief" | "detailed";
  }>(req, 48_000);
  if ("response" in parsed) return parsed.response;
  const body = parsed.data;
  const userId = guard.userId;
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let text = body.text;
  let mode = body.mode;
  if (!text && body.messages?.length) {
    const sys = body.messages.find((m) => m.role === "system")?.content ?? "";
    mode = /detailed/i.test(sys) ? "detailed" : "brief";
    const user = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    text = user.replace(/^summarize[:\s]*\n*/i, "");
  }
  if (!text || text.length > 40_000) return NextResponse.json({ error: "text required or too large" }, { status: 400 });

  const start = performance.now();
  try {
    const { summary, model } = await cloudSummarize(text, { mode });
    const latencyMs = Math.round(performance.now() - start);
    await firestore.usage.log({
      userId, source: "cloud", modelName: model, feature: "summarize",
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
