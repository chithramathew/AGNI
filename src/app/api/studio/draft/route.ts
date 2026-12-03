// AGNI — Studio draft endpoint (cloud leg of the four-mode router).
//
// Receives an ALREADY-REDACTED brief, drafts a community plan with the cloud
// model, and returns a route receipt proving: requested mode, the source that
// actually served (this route always reports "cloud"), model id, latency,
// redaction count and a request id. Usage is journaled in ModelUsageLog.

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { llmChat } from "@/lib/ai/llm";
import { db } from "@/lib/db";
import { getRemoteConfig } from "@/lib/server/firebase";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface DraftPayload {
  mode?: string;
  deviceId?: string;
  redactions?: number;
  submission?: string;
  /** Standard hybrid-core shape: the last user message is the submission. */
  messages?: { role: string; content: string }[];
}

const SYSTEM = `You are AGNI's community-plan drafting assistant. You turn a submitted community brief (already redacted by the sender) into a clear, fundable community project plan.

Write in Markdown with exactly these sections:
# <Plan title>
## Summary (3-4 sentences)
## Community needs
## Objectives (3-5 bullet points, measurable)
## Activities (a short numbered plan)
## Budget outline (table with 4-6 line items, realistic amounts, plus a total)
## Timeline (phased, realistic for a small community organisation)
## Risks & mitigations (3 bullets)

Ground every statement in the submitted brief only — never invent facts about the community. Keep the whole draft under 700 words. Do not add greetings or meta commentary.`;

export async function POST(request: NextRequest) {
  const started = Date.now();
  const requestId = randomUUID();
  try {
    const guard = await guardCloudAi(request, "studio-draft");
    if (guard.response) return guard.response;
    const requestBody = await readJsonLimited<DraftPayload>(request, 32_000);
    if ("response" in requestBody) return requestBody.response;
    const body = requestBody.data;
    const submission =
      body.submission ??
      [...(body.messages ?? [])].reverse().find((m) => m.role === "user")?.content ??
      "";
    if (submission.trim().length < 20) {
      return NextResponse.json(
        { error: "A redacted submission of at least 20 characters is required." },
        { status: 400 },
      );
    }

    const config = await getRemoteConfig();
    const markdown = await llmChat(
      [
        { role: "assistant", content: SYSTEM },
        {
          role: "user",
          content: `Draft the community plan from this redacted submission:\n\n${submission.slice(0, 12000)}`,
        },
      ],
      { temperature: 0.5 },
    );

    const latencyMs = Date.now() - started;

    // journal usage (the analytics product row in the control room)
    try {
      await db.modelUsageLog.create({
        data: {
          deviceId: body.deviceId ?? null,
          source: "cloud",
          modelName: config.cloudModel,
          feature: "studio-draft",
          inputChars: submission.length,
          outputChars: markdown.length,
          latencyMs,
          success: true,
        },
      });
    } catch {
      /* analytics must never block the draft */
    }

    return NextResponse.json({
      markdown,
      receipt: {
        requestId,
        mode: body.mode ?? "hybrid",
        source: "cloud" as const,
        modelId: config.cloudModel,
        latencyMs,
        redactions: Math.max(0, Math.round(body.redactions ?? 0)),
        chars: submission.length,
        createdAt: Date.now(),
      },
    });
  } catch (e) {
    console.error("studio draft failed", e);
    return NextResponse.json(
      { error: "The cloud model could not draft this plan.", requestId },
      { status: 502 },
    );
  }
}
