// AGNI — The Verified Ecosystem Registry.
//
// 20 open-source teaching & learning projects, each cloned at depth 1 and
// read before it earned a page. Statuses, licenses and descriptions come from
// the repositories themselves — never from a pasted list. Ported from the
// AGNI EDU build so the unified app keeps the same source of truth.
//
// License ground rules: AGNI is Apache-2.0. MIT / Apache-2.0 sources may be
// adapted with attribution. GPL-3.0, CC BY-NC 4.0, custom-license and
// unlicensed repos are linked and referenced only — their code is never
// incorporated into AGNI.

export type RegistryStatus = "verified" | "corrected" | "replaced" | "low-confidence";

export interface RegistryEntry {
  id: string;
  /** Short project name (before the em-dash). */
  name: string;
  /** Full lesson title. */
  title: string;
  /** GitHub owner/repo. */
  repo: string;
  link: string;
  /** Verification bucket (drives the card pill + stats). */
  status: RegistryStatus;
  /** Original verification note, shown verbatim. */
  statusNote: string;
  license: string;
  /** True when the license permits adaptation with attribution. */
  licenseOk: boolean;
  kind: string;
  category: string;
  durationMin: number;
  what: string;
}

export const REGISTRY_STATUS_META: Record<
  RegistryStatus,
  { label: string; pill: string; dot: string }
> = {
  verified: {
    label: "Verified",
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-500",
  },
  corrected: {
    label: "Corrected",
    pill: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
    dot: "bg-amber-500",
  },
  replaced: {
    label: "Replaced / Shelved",
    pill: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30",
    dot: "bg-red-500",
  },
  "low-confidence": {
    label: "Low-confidence",
    pill: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-400 border-zinc-500/30",
    dot: "bg-zinc-400",
  },
};

export const EDU_REGISTRY: RegistryEntry[] = [
  // ── Document AI ─────────────────────────────────────────────────────────
  {
    id: "reg-opentutor",
    name: "OpenTutor",
    title: "OpenTutor — Block-Based Adaptive Workspace",
    repo: "zijinz456/OpenTutor",
    link: "https://github.com/zijinz456/OpenTutor",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Web Full-stack",
    category: "Document AI",
    durationMin: 12,
    what: "The first block-based adaptive learning workspace that runs locally. Drop in a PDF and get an AI tutor that adapts to how you learn — the closest existing implementation of the core AGNI loop.",
  },
  {
    id: "reg-open-notebook",
    name: "Open Notebook",
    title: "Open Notebook — NotebookLM Alternative",
    repo: "lfnovo/open-notebook",
    link: "https://github.com/lfnovo/open-notebook",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Docker",
    category: "Document AI",
    durationMin: 14,
    what: "A privacy-focused, open-source NotebookLM alternative. Bring your own sources, chat with citations, and run transformations that turn what you read into study artefacts — self-hosted via Docker Compose.",
  },
  {
    id: "reg-nano-notebooklm",
    name: "nano-NotebookLM",
    title: "nano-NotebookLM — Self-Hosted Study Assistant",
    repo: "arthuryangx/nano-notebooklm",
    link: "https://github.com/arthuryangx/nano-notebooklm",
    status: "verified",
    statusNote: "VERIFIED (casing fix)",
    license: "Apache-2.0",
    licenseOk: true,
    kind: "Web Python",
    category: "Document AI",
    durationMin: 13,
    what: "A single-server study assistant: upload a course, chat with page-level citations, build structured LaTeX notes, drill a self-evolving question bank, and edit a knowledge graph of what you learned.",
  },
  {
    id: "reg-papersense",
    name: "PaperSense",
    title: "PaperSense — Local RAG for Science",
    repo: "Aravind-Sathesh/PaperSense",
    link: "https://github.com/Aravind-Sathesh/PaperSense",
    status: "corrected",
    statusNote:
      "CORRECTED — the pasted repo ryanccj/paper-sense did not exist; this is the verified one",
    license: "MIT",
    licenseOk: true,
    kind: "Web Python",
    category: "Document AI",
    durationMin: 11,
    what: "A local-first retrieval-augmented chat over scientific papers. Requires Docker and Ollama installed and running; everything stays on your machine.",
  },
  {
    id: "reg-quizzer-ai",
    name: "Quizzer AI",
    title: "Quizzer AI — Gamified Coding Quizzes",
    repo: "qtremors/quizzer-ai",
    link: "https://github.com/qtremors/quizzer-ai",
    status: "verified",
    statusNote: "VERIFIED, DESCRIPTION CORRECTED",
    license: "TREMORS Source License",
    licenseOk: false,
    kind: "Web Python",
    category: "Document AI",
    durationMin: 12,
    what: "Master coding interactively: Django-served coding quizzes generated and graded by Google Gemini, with XP, streaks and explanations. Not the PyPI package of the same name — reference only under its custom license.",
  },
  // ── On-Device & Hybrid AI ───────────────────────────────────────────────
  {
    id: "reg-web-llm",
    name: "WebLLM",
    title: "WebLLM — In-Browser Inference Engine",
    repo: "mlc-ai/web-llm",
    link: "https://github.com/mlc-ai/web-llm",
    status: "verified",
    statusNote: "VERIFIED",
    license: "Apache-2.0",
    licenseOk: true,
    kind: "Library",
    category: "On-Device & Hybrid AI",
    durationMin: 13,
    what: "High-performance LLM inference directly in the browser, hardware-accelerated with WebGPU. Everything runs client-side with no server support, and the API is fully OpenAI-compatible.",
  },
  {
    id: "reg-gemini-nano",
    name: "Gemini Nano in Chrome",
    title: "Gemini Nano in Chrome — Prompt API",
    repo: "Ar9av/gemini-nano-chrome",
    link: "https://github.com/Ar9av/gemini-nano-chrome",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Tool / Web",
    category: "On-Device & Hybrid AI",
    durationMin: 12,
    what: "Chrome ships a small local language model — Gemini Nano — exposed through the Prompt API. No API key, no server, no external network calls once the model is downloaded. This repo automates enabling it end to end.",
  },
  {
    id: "reg-nano-prompt-ui",
    name: "Nano Prompt UI",
    title: "Nano Prompt UI — Side-Panel Chat",
    repo: "theodedra/nano-prompt-ui",
    link: "https://github.com/theodedra/nano-prompt-ui",
    status: "replaced",
    statusNote:
      "REPLACED — replaced the unfindable herryupmay/Dobby; no license file, reference only",
    license: "No license file",
    licenseOk: false,
    kind: "Chrome Extension",
    category: "On-Device & Hybrid AI",
    durationMin: 10,
    what: "A privacy-first Chrome side-panel chat running entirely on-device: read an article on the left while the AI works on the right, with persistent sessions.",
  },
  {
    id: "reg-browser-llm",
    name: "Browser LLM",
    title: "Browser LLM — WebGPU Chat Demo",
    repo: "andreinwald/browser-llm",
    link: "https://github.com/andreinwald/browser-llm",
    status: "corrected",
    statusNote:
      "CORRECTED — replaced the unfindable jefreesujit/browser-llm; hosted on GitHub Pages so you can inspect exactly what runs",
    license: "No license file",
    licenseOk: false,
    kind: "Web Demo",
    category: "On-Device & Hybrid AI",
    durationMin: 11,
    what: "A working ChatGPT-style demo that runs a local model entirely in the browser via WebGPU. No API key, no network requests, model cached in CacheStorage.",
  },
  // ── Spaced Repetition Science ───────────────────────────────────────────
  {
    id: "reg-ts-fsrs",
    name: "ts-fsrs",
    title: "ts-fsrs — The Reference Scheduler",
    repo: "open-spaced-repetition/ts-fsrs",
    link: "https://github.com/open-spaced-repetition/ts-fsrs",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Library",
    category: "Spaced Repetition Science",
    durationMin: 14,
    what: "The reference scheduler for the FSRS algorithm family in TypeScript. v6 supports FSRS-6 and FSRS-7 — this is the engine AGNI itself uses behind every flashcard.",
  },
  {
    id: "reg-recall",
    name: "Recall",
    title: "Recall — Spaced Repetition Calendar",
    repo: "garuda8887/recall",
    link: "https://github.com/garuda8887/recall",
    status: "low-confidence",
    statusNote:
      "LOW-CONFIDENCE — PWA installability verified; the original extension claim could NOT be verified",
    license: "MIT",
    licenseOk: true,
    kind: "Web",
    category: "Spaced Repetition Science",
    durationMin: 12,
    what: "Self-hosted spaced repetition in a month-view calendar: SM-2 scheduling at intervals of +1, +3, +7, +14, +30 days with ease-factor adaptation.",
  },
  {
    id: "reg-nibomo",
    name: "Nibomo",
    title: "Nibomo — Flashcards Everywhere",
    repo: "kirill-markin/flashcards-open-source-app",
    link: "https://github.com/kirill-markin/flashcards-open-source-app",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Web + Mobile",
    category: "Spaced Repetition Science",
    durationMin: 13,
    what: "AI-powered, open-source flashcards for iPhone, iPad, Mac, Apple Watch, Android and the web — one monorepo, FSRS-6 scheduling, sync across everything, and an MCP server besides.",
  },
  {
    id: "reg-armin",
    name: "Armin",
    title: "Armin — Prerequisite Graphs",
    repo: "andy-spike/armin",
    link: "https://github.com/andy-spike/armin",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "Web",
    category: "Spaced Repetition Science",
    durationMin: 12,
    what: "A spaced-repetition app where cards form a prerequisite graph: a card stays locked until everything it depends on is learned — and FSRS keeps scheduling each prerequisite for practice.",
  },
  {
    id: "reg-polymath",
    name: "Polymath",
    title: "Polymath — A Shelved Idea (Caution Case)",
    repo: "aoneahsan/Polymath",
    link: "https://github.com/aoneahsan/Polymath",
    status: "replaced",
    statusNote:
      "SHELVED / UNVERIFIED — no public repository, clone attempt failed; kept strictly as a caution record",
    license: "—",
    licenseOk: false,
    kind: "Idea (not built)",
    category: "Spaced Repetition Science",
    durationMin: 8,
    what: "Concept: gamified, no-backend, private learning loop. No public repository — the author site marks it shelved. Kept in the registry strictly as a caution record: ideas without builds must never be demoed as apps.",
  },
  {
    id: "reg-engram",
    name: "Engram",
    title: "Engram — Learning System for the Human",
    repo: "nagisanzenin/engram",
    link: "https://github.com/nagisanzenin/engram",
    status: "corrected",
    statusNote: "CORRECTED",
    license: "MIT",
    licenseOk: true,
    kind: "Plugin",
    category: "Spaced Repetition Science",
    durationMin: 15,
    what: "Born as a Claude Code plugin; the same engine now runs on nine agentic platforms. Engram is a learning system for the human: your agent becomes a tutor, a blind examiner, and a scheduler that brings each idea back right before your brain drops it.",
  },
  // ── Voice Tutors & Speaking Practice ────────────────────────────────────
  {
    id: "reg-thirtytutors",
    name: "ThirtyTutors",
    title: "ThirtyTutors — Voice Tutor With a Face",
    repo: "wiss84/langulearn",
    link: "https://github.com/wiss84/langulearn",
    status: "corrected",
    statusNote: "CORRECTED (renamed — formerly LanguLearn)",
    license: "Custom notice",
    licenseOk: false,
    kind: "Desktop / Local Web",
    category: "Voice Tutors & Speaking",
    durationMin: 14,
    what: "A real-time voice conversation partner: hold a key, speak, and a 3D avatar answers out loud — in your target language, correcting mistakes and reacting with facial expressions. Self-hosted with your own Gemini key.",
  },
  {
    id: "reg-speakloop",
    name: "SpeakLoop",
    title: "SpeakLoop — Offline Interview Coach",
    repo: "ehsankolivand/speakloop",
    link: "https://github.com/ehsankolivand/speakloop",
    status: "verified",
    statusNote: "VERIFIED",
    license: "MIT",
    licenseOk: true,
    kind: "CLI",
    category: "Voice Tutors & Speaking",
    durationMin: 12,
    what: "A command-line speaking-practice tool for non-native-English engineers preparing for senior interviews — the 4/3/2 method under time pressure, with a Markdown fluency report after each session.",
  },
  {
    id: "reg-enjoy",
    name: "Enjoy",
    title: "Enjoy — Everyone Can Use English",
    repo: "ZuodaoTech/everyone-can-use-english",
    link: "https://github.com/ZuodaoTech/everyone-can-use-english",
    status: "replaced",
    statusNote:
      "REPLACED — replaced the unfindable chippeddog/english.now; GPL-3.0, derivatives must stay GPL",
    license: "GPL-3.0",
    licenseOk: false,
    kind: "Web + Desktop",
    category: "Voice Tutors & Speaking",
    durationMin: 12,
    what: "The Enjoy app from the Everyone Can Use English project: an AI-powered English-learning assistant across web and desktop, built around the 1000-hour method. Linked only — GPL code is never incorporated.",
  },
  // ── Research Notebooks ──────────────────────────────────────────────────
  {
    id: "reg-decipherit",
    name: "DecipherIt",
    title: "DecipherIt — AI Research Notebooks",
    repo: "mtwn105/decipher-research-agent",
    link: "https://github.com/mtwn105/decipher-research-agent",
    status: "verified",
    statusNote: "VERIFIED, RECATEGORIZED — this is research notebooks, not the voice-plus-flashcards pairing originally claimed",
    license: "MIT",
    licenseOk: true,
    kind: "Web Full-stack",
    category: "Research Notebooks",
    durationMin: 13,
    what: "Feed it topics, links or files and get structured research notebooks, with CrewAI agents doing the digging, audio overviews and mindmaps on top.",
  },
  // ── Brain & Benchmarks (the correction case) ────────────────────────────
  {
    id: "reg-cortexlab",
    name: "CortexLab",
    title: "CortexLab — The Correction Case",
    repo: "siddhant-rajhans/cortexlab",
    link: "https://github.com/siddhant-rajhans/cortexlab",
    status: "corrected",
    statusNote:
      "CORRECTED / DOES NOT FIT — the claimed SKD151105/CortexLab PDF tutor does not exist; the real repo is a brain-alignment benchmark",
    license: "CC BY-NC 4.0",
    licenseOk: false,
    kind: "Benchmark",
    category: "Brain & Benchmarks",
    durationMin: 10,
    what: "A neuroscience benchmarking toolkit: enhanced multimodal fMRI brain encoding built on Meta's TRIBE v2. The pasted registry claimed it was a PDF-to-flashcards tutor — do not use it as one.",
  },
];

export const REGISTRY_CATEGORIES = Array.from(new Set(EDU_REGISTRY.map((e) => e.category)));

export function registryStats() {
  const by = (s: RegistryStatus) => EDU_REGISTRY.filter((e) => e.status === s).length;
  return {
    total: EDU_REGISTRY.length,
    verified: by("verified"),
    corrected: by("corrected"),
    replaced: by("replaced"),
    lowConfidence: by("low-confidence"),
  };
}
