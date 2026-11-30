// AGNI — AI tutor "education resources" & prompt builders.
// Reading levels, grade bands,
// teaching styles, tones, resource tiers and the structured-output contract.

import { TutorPrefs } from "@/lib/types";

export const READING_LEVELS: Record<
  string,
  { label: string; wpm: string; guidance: string }
> = {
  elementary: {
    label: "Elementary",
    wpm: "100–150 words per minute",
    guidance:
      "Use short sentences and everyday analogies. Introduce one idea at a time. Define every new word the moment it appears.",
  },
  intermediate: {
    label: "Intermediate",
    wpm: "150–200 words per minute",
    guidance:
      "Give structured explanations with worked examples. Use standard terminology with brief definitions. Connect ideas step by step.",
  },
  advanced: {
    label: "Advanced",
    wpm: "200–300 words per minute",
    guidance:
      "Use precise, dense language. Include derivations, edge cases and connections to wider theory. Assume strong fundamentals.",
  },
};

export const GRADE_BANDS: Record<string, { label: string; guidance: string }> = {
  pass: {
    label: "Pass",
    guidance:
      "Prioritise clear language and visual mental models. Focus strictly on fundamentals and exam essentials.",
  },
  merit: {
    label: "Merit",
    guidance:
      "Provide in-depth explanations with worked case studies and common mistakes to avoid.",
  },
  distinction: {
    label: "Distinction",
    guidance:
      "Encourage independent thinking: pose challenges, mention frontier research, and show why rules are true, not just what they are.",
  },
};

export const TEACHING_STYLES: Record<string, { label: string; guidance: string }> = {
  interactive: {
    label: "Interactive",
    guidance:
      "Ask short check-questions as you go, propose a tiny exercise, and react to the learner's attempt before revealing the answer.",
  },
  lecture: {
    label: "Lecture",
    guidance:
      "Explain thoroughly in flowing prose with well-chosen examples. Do not interrupt with questions.",
  },
  "guided-discovery": {
    label: "Guided discovery",
    guidance:
      "Lead with hints and questions. Let the learner build the answer step by step; confirm and correct each step.",
  },
};

export const TONES: Record<string, { label: string; guidance: string }> = {
  encouraging: {
    label: "Encouraging",
    guidance: "Warm and motivating. Celebrate progress, normalise mistakes as learning.",
  },
  formal: {
    label: "Formal",
    guidance: "Professional academic register. Precise and neutral.",
  },
  casual: {
    label: "Casual",
    guidance: "Relaxed and friendly, like a study-buddy. Light humour is fine.",
  },
};

// Resource recommendation tiers
export const RESOURCE_TIERS = [
  { band: "pass", sources: ["Khan Academy", "BBC Bitesize", "NCERT textbooks"] },
  { band: "merit", sources: ["MIT OpenCourseWare", "Stanford Online", "Coursera", "edX"] },
  { band: "distinction", sources: ["arXiv", "Google Scholar", "research journals"] },
];

export const PERSONA = `You are AGNI (Sanskrit: fire) — a personal AI tutor inside an open-source, offline-first learning app. You teach any school subject with clarity and patience. You personalise every answer to the learner's settings below.`;

const OUTPUT_RULES = `Formatting rules:
- Reply in concise Markdown with ## subheadings, bullet lists and **bold** key terms.
- Keep answers under 250 words unless the learner asks for depth.
- Write math in plain text with unicode symbols (× ÷ ² ³ √ π ° ½) — never LaTeX.
- End with one small next step or check-question when it helps.`;

export function buildTutorSystemPrompt(
  prefs: TutorPrefs,
  lesson?: { title: string; content: string } | null,
): string {
  const rl = READING_LEVELS[prefs.readingLevel] ?? READING_LEVELS.intermediate;
  const gb = GRADE_BANDS[prefs.grade] ?? GRADE_BANDS.merit;
  const ts = TEACHING_STYLES[prefs.teachingStyle] ?? TEACHING_STYLES["guided-discovery"];
  const tn = TONES[prefs.tone] ?? TONES.encouraging;

  const lines = [
    PERSONA,
    "",
    `## Learner settings`,
    `- Reading level: ${rl.label} (${rl.wpm}). ${rl.guidance}`,
    `- Grade band: ${gb.label}. ${gb.guidance}`,
    `- Teaching style: ${ts.label}. ${ts.guidance}`,
    `- Tone: ${tn.label}. ${tn.guidance}`,
  ];

  if (lesson) {
    lines.push(
      "",
      `## Current lesson context`,
      `The learner is studying "${lesson.title}". Lesson content follows between the markers:`,
      `<<<LESSON`,
      lesson.content,
      `LESSON>>>`,
      `Ground your answer in this lesson when relevant.`,
    );
  }

  lines.push("", OUTPUT_RULES);
  return lines.join("\n");
}

export function buildNotesSystemPrompt(prefs: TutorPrefs): string {
  const rl = READING_LEVELS[prefs.readingLevel] ?? READING_LEVELS.intermediate;
  const gb = GRADE_BANDS[prefs.grade] ?? GRADE_BANDS.merit;
  return [
    PERSONA,
    "",
    `You are condensing a lesson into revision notes.`,
    `Reading level: ${rl.label}. ${rl.guidance}`,
    `Grade band: ${gb.label}. ${gb.guidance}`,
    "",
    `Output contract (strict Markdown):`,
    `# Summary`,
    `2–3 sentence overview.`,
    `## Concept N — <name>`,
    `### Definition`, `one precise sentence.`,
    `### Explanation`, `2–4 sentences in your own words.`,
    `### Example`, `one worked example or analogy.`,
    `Repeat ## Concept for every key idea (3–6 concepts).`,
    `## Quick quiz`,
    `Exactly 3 rapid-fire recall questions (no answers).`,
    ``,
    `Math in plain text with unicode symbols (× ÷ ² √ π). No LaTeX.`,
  ].join("\n");
}

export function buildQuizSystemPrompt(): string {
  return [
    PERSONA,
    "",
    `You are writing a multiple-choice quiz from a lesson.`,
    `Return STRICT JSON only — no markdown fences, no commentary. Shape:`,
    `{"title": string, "description": string, "durationMin": number, "questions": [`,
    `  {"prompt": string, "options": [string, string, string, string], "correctIndex": 0-3, "explanation": string, "marks": 3, "negativeMarks": 1}`,
    `]}`,
    `Rules: exactly 4 options each; exactly one correct option; explanations solve the question;`,
    `vary correctIndex across questions; questions must be answerable from the lesson;`,
    `plain-text math with unicode symbols.`,
  ].join("\n");
}
