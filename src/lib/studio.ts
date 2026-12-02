// AGNI — Community Studio core: types, the four AI modes, and the
// deterministic redaction engine.
//
// The Studio drafts sensitive community plans. Privacy posture:
//   - Projects, edits, previews and exports are fully local (AgniLite store).
//   - Raw file attachments NEVER leave the device.
//   - Only explicitly-redacted text is submitted to cloud AI, and every
//     submission returns a route receipt proving which backend answered.

"use client";

import type { AIMode } from "@/lib/store";

// ─── Projects ──────────────────────────────────────────────────────────────

export interface StudioFile {
  id: string;
  name: string;
  /** Raw attachment text — stays on-device, never synced, never uploaded raw. */
  content: string;
  /** Include this file (redacted) in cloud submissions. */
  include: boolean;
}

export interface RouteReceipt {
  requestId: string;
  /** The mode the user had selected when the request was made. */
  mode: AIMode;
  /** Which backend ACTUALLY answered — reported by the serving layer. */
  source: "on-device" | "cloud";
  modelId: string;
  latencyMs: number;
  /** Number of deterministic redactions applied before submission. */
  redactions: number;
  chars: number;
  createdAt: number;
  /** Why a fallback happened (hybrid/cloud-first), if any. */
  fallbackReason?: string;
}

export interface StudioDraft {
  id: string;
  kind: "plan" | "funding";
  markdown: string;
  receipt: RouteReceipt;
}

export interface StudioProject {
  id: string;
  title: string;
  org: string;
  community: string;
  needs: string;
  activities: string;
  budget: string;
  timeline: string;
  files: StudioFile[];
  drafts: StudioDraft[];
  createdAt: number;
  updatedAt: number;
  syncedAt?: number | null;
}

export function emptyProject(): Omit<StudioProject, "id"> {
  const now = Date.now();
  return {
    title: "",
    org: "",
    community: "",
    needs: "",
    activities: "",
    budget: "",
    timeline: "",
    files: [],
    drafts: [],
    createdAt: now,
    updatedAt: now,
  };
}

// ─── The four AI modes ─────────────────────────────────────────────────────

export const AI_MODES: {
  key: AIMode;
  label: string;
  blurb: string;
  cloudByDesign: boolean;
}[] = [
  {
    key: "local",
    label: "Local only",
    blurb: "On-device model only. Cloud work is refused with an explanation — there is never a silent fallback.",
    cloudByDesign: false,
  },
  {
    key: "hybrid",
    label: "Hybrid",
    blurb: "Gemma runs on-device first. If unavailable, the opted-in request may go to Firebase AI Logic or the AGNI cloud service.",
    cloudByDesign: true,
  },
  {
    key: "cloud-first",
    label: "Cloud first",
    blurb: "Briefs are sent to the cloud by design; the on-device model is only a fallback if the cloud is unreachable.",
    cloudByDesign: true,
  },
  {
    key: "cloud",
    label: "Cloud",
    blurb: "Cloud model only — the strongest drafts, no on-device inference at all. Cloud is required by design.",
    cloudByDesign: true,
  },
];

export function modeLabel(mode: AIMode): string {
  return AI_MODES.find((m) => m.key === mode)?.label ?? mode;
}

// ─── Deterministic redaction ───────────────────────────────────────────────
//
// Fixed rules, fixed order, numbered placeholders in order of appearance.
// The same input ALWAYS produces the same output — what you preview in the
// Files tab is byte-for-byte what would be submitted to the cloud.

export interface RedactionRuleStat {
  rule: string;
  label: string;
  count: number;
}

export interface RedactionResult {
  text: string;
  count: number;
  byRule: RedactionRuleStat[];
}

interface Rule {
  name: string;
  label: string;
  pattern: RegExp;
  placeholder: string;
}

/**
 * Order matters: emails first (they may contain digit runs), then phones,
 * then long identifiers, IBANs and IP addresses.
 */
const RULES: Rule[] = [
  {
    name: "email",
    label: "Email addresses",
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    placeholder: "EMAIL",
  },
  {
    name: "phone",
    label: "Phone numbers",
    pattern: /(?:\+?\d[\d\s().-]{7,}\d)/g,
    placeholder: "PHONE",
  },
  {
    name: "id",
    label: "Long identifiers (Aadhaar / card / account numbers)",
    pattern: /\b\d[\d\s-]{10,17}\d\b/g,
    placeholder: "ID",
  },
  {
    name: "iban",
    label: "IBAN / SWIFT codes",
    pattern: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g,
    placeholder: "IBAN",
  },
  {
    name: "ip",
    label: "IP addresses",
    pattern: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    placeholder: "IP",
  },
];

/** Deterministic redaction — identical input, identical output, always. */
export function redact(text: string): RedactionResult {
  let out = text;
  const byRule: RedactionRuleStat[] = [];
  let total = 0;

  for (const rule of RULES) {
    let n = 0;
    out = out.replace(rule.pattern, () => {
      n += 1;
      return `[${rule.placeholder}-${n}]`;
    });
    if (n > 0) byRule.push({ rule: rule.name, label: rule.label, count: n });
    total += n;
  }

  return { text: out, count: total, byRule };
}

/** Build the exact submission payload text for a project (brief + files). */
export function buildSubmission(p: StudioProject): {
  text: string;
  redactions: number;
} {
  const brief = [
    `Project title: ${p.title || "(untitled)"}`,
    p.org && `Organisation: ${p.org}`,
    p.community && `Community: ${p.community}`,
    p.needs && `Needs:\n${p.needs}`,
    p.activities && `Planned activities:\n${p.activities}`,
    p.budget && `Budget notes:\n${p.budget}`,
    p.timeline && `Timeline:\n${p.timeline}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const included = p.files.filter((f) => f.include && f.content.trim());
  const attachments = included
    .map((f) => `--- Attachment: ${f.name} (redacted) ---\n${redact(f.content).text}`)
    .join("\n\n");

  const redactedBrief = redact(brief);
  const text = attachments
    ? `${redactedBrief.text}\n\n${attachments}`
    : redactedBrief.text;

  const fileRedactions = included.reduce((s, f) => s + redact(f.content).count, 0);
  return { text, redactions: redactedBrief.count + fileRedactions };
}

// ─── Export (offline) ──────────────────────────────────────────────────────

/** Markdown export of a project — works fully offline. */
export function exportMarkdown(p: StudioProject): string {
  const lines = [
    `# ${p.title || "Untitled community plan"}`,
    "",
    p.org && `- **Organisation:** ${p.org}`,
    p.community && `- **Community:** ${p.community}`,
    `- **Created:** ${new Date(p.createdAt).toLocaleDateString()}`,
    `- **Last edited:** ${new Date(p.updatedAt).toLocaleString()}`,
    "",
  ].filter(Boolean);

  const section = (h: string, v: string) =>
    v.trim() ? `\n## ${h}\n\n${v.trim()}\n` : "";

  lines.push(
    section("Needs", p.needs),
    section("Planned activities", p.activities),
    section("Budget", p.budget),
    section("Timeline", p.timeline),
  );

  if (p.drafts.length) {
    lines.push(`\n## AI drafts (${p.drafts.length})\n`);
    for (const d of p.drafts) {
      lines.push(
        `### ${d.kind === "funding" ? "Funding research" : "Plan draft"} — ${new Date(
          d.receipt.createdAt,
        ).toLocaleString()}`,
        "",
        `- Route receipt: mode **${modeLabel(d.receipt.mode)}** → answered by **${d.receipt.source}** (${d.receipt.modelId}, ${d.receipt.latencyMs}ms, ${d.receipt.redactions} redactions, request \`${d.receipt.requestId}\`)`,
        "",
        d.markdown,
        "",
      );
    }
  }

  if (p.files.length) {
    lines.push(`\n## Attachments (device-local)\n`);
    for (const f of p.files) {
      lines.push(`- ${f.name} — ${f.content.length.toLocaleString()} chars ${f.include ? "(included, redacted, in cloud submissions)" : "(excluded from cloud)"}`);
    }
  }

  return lines.join("\n");
}

/** Trigger a file download in the browser (no network needed). */
export function downloadFile(name: string, content: string, mime = "text/markdown") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "community-plan"
  );
}
