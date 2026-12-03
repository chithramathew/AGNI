// AGNI — Funding research endpoint: the ONE task a small on-device model
// cannot do — a grounded cloud search over a curated source corpus.
//
// Guards (all must pass, in order):
//   1. Operator kill switch — Remote Config `fundingResearchEnabled`.
//      When off, EVERY device is refused with an explanation.
//   2. Explicit user consent — the payload must carry consent: true.
//   3. Cloud-only — this endpoint is cloud by design.
//
// Grounding: the model answers strictly over the bundled educational-sources
// corpus (real projects with real links from the reference catalog) and must
// cite the links it used, which are returned as a sources array.

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { llmChat } from "@/lib/ai/llm";
import { db } from "@/lib/db";
import { getRemoteConfig } from "@/lib/server/firebase";
import { guardCloudAi, readJsonLimited } from "@/lib/server/request-guards";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

interface FundingPayload {
  consent?: boolean;
  deviceId?: string;
  query?: string;
  context?: string; // redacted project context
  redactions?: number;
  mode?: string;
}

const SYSTEM = `You are AGNI's funding research assistant for community education projects. You have one job: recommend realistic funding routes, partnerships and next steps for the submitted community plan.

HARD RULES:
- Ground every recommendation in the SOURCE CORPUS provided in the user message. Each corpus entry has a real name and a real link.
- Cite at least 4 corpus sources inline as markdown links. Never invent links.
- If the corpus does not cover something, say so plainly instead of guessing.
- Output STRICT Markdown:

## Funding strategy (3-5 sentences)
## Recommended sources
For each: **[source name](link)** — why it fits, what to prepare, realistic ask.
## Partnerships & in-kind routes
## Next steps (numbered, concrete)
## Honesty note
One short paragraph on what this research cannot guarantee.`;

export async function POST(request: NextRequest) {
  const started = Date.now();
  const requestId = randomUUID();
  try {
    const guard = await guardCloudAi(request, "studio-funding");
    if (guard.response) return guard.response;
    const requestBody = await readJsonLimited<FundingPayload>(request, 16_000);
    if ("response" in requestBody) return requestBody.response;
    const body = requestBody.data;

    // ── Guard 1: operator kill switch (Remote Config) ──
    const config = await getRemoteConfig();
    if (!config.fundingResearchEnabled) {
      return NextResponse.json(
        {
          error:
            "Funding research is switched off by the operator (Remote Config kill switch). No request was sent to the model.",
          requestId,
        },
        { status: 423 },
      );
    }

    // ── Guard 2: explicit consent ──
    if (body.consent !== true) {
      return NextResponse.json(
        {
          error:
            "Funding research requires your explicit opt-in. Nothing was sent to the cloud.",
          requestId,
        },
        { status: 403 },
      );
    }

    if (!body.query || body.query.trim().length < 3) {
      return NextResponse.json(
        { error: "A research query is required.", requestId },
        { status: 400 },
      );
    }

    // ── Build the grounded corpus from the bundled sources catalog ──
    const { EDU_CATALOG, EDU_EXTERNAL } = await import("@/lib/edu-sources");
    const corpus = [
      ...EDU_CATALOG.slice(0, 18).map(
        (s) => `- ${s.name} — ${s.what} (${s.license || "see repo"}): ${s.link}`,
      ),
      ...EDU_EXTERNAL.slice(0, 12).map(
        (s) => `- ${s.name} — ${s.what}: ${s.link}`,
      ),
    ].join("\n");

    const context = (body.context ?? "").slice(0, 6000);

    const markdown = await llmChat(
      [
        { role: "assistant", content: SYSTEM },
        {
          role: "user",
          content: `Research query: ${body.query.slice(0, 500)}

Redacted community-plan context:
${context || "(none provided)"}

SOURCE CORPUS (the only links you may cite):
${corpus}`,
        },
      ],
      { temperature: 0.4 },
    );

    // Extract the cited links back out of the markdown for the sources list.
    const links = [...markdown.matchAll(/\((https?:\/\/[^)\s]+)\)/g)].map(
      (m) => m[1],
    );
    const corpusLinks = new Set(
      [...EDU_CATALOG, ...EDU_EXTERNAL].map((s) => s.link),
    );
    const sources = [
      ...new Set(links.filter((l) => corpusLinks.has(l))),
    ].slice(0, 10);

    const latencyMs = Date.now() - started;

    try {
      await db.modelUsageLog.create({
        data: {
          deviceId: body.deviceId ?? null,
          source: "cloud",
          modelName: config.cloudModel,
          feature: "studio-funding",
          inputChars: (body.query.length + context.length),
          outputChars: markdown.length,
          latencyMs,
          success: true,
        },
      });
    } catch {
      /* best-effort analytics */
    }

    return NextResponse.json({
      markdown,
      sources,
      receipt: {
        requestId,
        mode: body.mode ?? "cloud",
        source: "cloud" as const,
        modelId: config.cloudModel,
        latencyMs,
        redactions: Math.max(0, Math.round(body.redactions ?? 0)),
        chars: body.query.length + context.length,
        createdAt: Date.now(),
      },
    });
  } catch (e) {
    console.error("funding research failed", e);
    return NextResponse.json(
      { error: "Grounded funding research could not run.", requestId },
      { status: 502 },
    );
  }
}
