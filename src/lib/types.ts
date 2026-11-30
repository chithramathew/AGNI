// AGNI — shared domain types (client + server)

// ─── Content catalog (server → client bundle, cached offline) ──────────────

export interface QuestionDTO {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  marks: number; // +3 correct
  negativeMarks: number; // −1 wrong
}

export interface QuizDTO {
  id: string;
  title: string;
  description: string;
  durationMin: number;
  questions: QuestionDTO[];
}

export interface LessonDTO {
  id: string;
  chapterId: string;
  title: string;
  summary: string;
  content: string; // markdown (reading transcript — always available offline)
  order: number;
  /** Optional interactive state-graph lesson. */
  exploration?: ExplorationDoc | null;
}

export interface ChapterDTO {
  id: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  lessons: LessonDTO[];
  quiz: QuizDTO;
}

export interface CourseDTO {
  id: string;
  title: string;
  subject: string;
  gradeRange: string;
  track: string;
  description: string;
  icon: string;
  gradient: string;
  chapters: ChapterDTO[];
}

export interface ContentBundle {
  version: number;
  courses: CourseDTO[];
}

// ─── Offline-first documents (Firestore-like local docs) ───────────────────

export interface ProgressDoc {
  id: string; // = lessonId (one doc per lesson)
  lessonId: string;
  completed: boolean;
  progressPct: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface AttemptAnswer {
  questionId: string;
  selected: number | null;
  correct: boolean;
}

export interface AttemptDoc {
  id: string;
  quizId: string;
  title: string;
  score: number;
  totalMarks: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  answers: AttemptAnswer[];
  passed: boolean;
  createdAt: number;
  syncedAt?: number;
}

export interface ChatDoc {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  syncedAt?: number;
  offline?: boolean; // produced by the offline fallback tutor
  /** Hybrid AI attribution (Firebase AI Logic): which engine produced this. */
  modelSource?: "on-device" | "cloud";
  modelName?: string;
  latencyMs?: number;
}

export interface NoteDoc {
  id: string; // = lessonId
  lessonId: string;
  lessonTitle: string;
  content: string; // markdown (AI digest)
  createdAt: number;
}

export interface AIQuizDoc {
  id: string;
  lessonId: string;
  lessonTitle: string;
  title: string;
  description: string;
  durationMin: number;
  questions: QuestionDTO[];
  createdAt: number;
}

// ─── Classrooms (live teaching rooms) ─────────────────────────────────────

export interface ClassroomModule {
  title: string;
  kind: string; // chat | assignment | video | station | resource
}

export interface ClassroomMemberDTO {
  id: string;
  name: string;
  role: "teacher" | "student";
  handRaised: boolean;
  joinedAt: string;
}

export interface ClassroomDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  teacherName: string;
  modules: ClassroomModule[];
  members: ClassroomMemberDTO[];
  createdAt: string;
}

// ─── AI tutor personalization ──────────────────────────────────────────────

export type ReadingLevel = "elementary" | "intermediate" | "advanced";
export type GradeBand = "pass" | "merit" | "distinction";
export type TeachingStyle = "interactive" | "lecture" | "guided-discovery";
export type Tone = "encouraging" | "formal" | "casual";

export interface TutorPrefs {
  readingLevel: ReadingLevel;
  grade: GradeBand;
  teachingStyle: TeachingStyle;
  tone: Tone;
}

// ─── Exploration engine (state-graph interactive lessons) ──────────────────
// A lesson "exploration" is a directed state graph: cards (states) linked by
// answer rules, with feedback, hints, a solution and checkpoints — the model
// used by the exploration player's answer-classification controller.

export type InteractionId =
  | "Continue"
  | "MultipleChoiceInput"
  | "TextInput"
  | "NumericInput"
  | "FractionInput";

/** One rule inside an answer group (OR-ed with its siblings). */
export interface RuleSpec {
  ruleType: string; // Equals | Contains | IsAtLeast | IsEquivalentTo | ...
  input: unknown; // typed input, interpreted per interaction id
}

/** Where an answer leads + the feedback shown (an Outcome). */
export interface ExplorationOutcome {
  dest: string; // state name, or "END"
  feedback: string; // markdown response bubble
  correct: boolean; // labelled_as_correct
}

export interface AnswerGroup {
  rules: RuleSpec[];
  outcome: ExplorationOutcome;
  /** Tagged skill misconception — shown as a targeted nudge. */
  misconception?: string;
}

export interface Hint {
  content: string;
}

export interface Solution {
  answer: string; // human-readable correct answer
  explanation: string;
}

export interface Interaction {
  id: InteractionId;
  /** MultipleChoiceInput customization arg: choice labels (answers are indices). */
  choices?: string[];
  /** Placeholder for free-text inputs. */
  placeholder?: string;
  answerGroups: AnswerGroup[];
  defaultOutcome: ExplorationOutcome;
  hints: Hint[];
  solution?: Solution;
}

/** One card in the lesson graph (a State). */
export interface StateNode {
  name: string;
  content: string; // markdown
  interaction: Interaction;
  isCheckpoint?: boolean;
}

export interface ExplorationDoc {
  version: number;
  initState: string;
  states: Record<string, StateNode>;
}

/** Saved play session (an exploration checkpoint). */
export interface ExplorationPlayDoc {
  id: string; // = lessonId
  lessonId: string;
  stateName: string;
  answers: {
    state: string;
    answer: string;
    feedback: string;
    correct: boolean;
    misconception?: string;
  }[];
  /** HelpIndex port: progressive hint reveal + solution unlock. */
  nextHint: number;
  solutionShown: boolean;
  checkpointsTotal: number;
  checkpointsDone: number;
  finished: boolean;
  updatedAt: number;
}

// ─── AI lesson plans (teacher artifacts) ────────────────────────────────────

export interface LessonPlanDoc {
  id: string; // = chapterId
  chapterId: string;
  chapterTitle: string;
  courseTitle: string;
  content: string; // markdown plan
  createdAt: number;
}

// ─── Spaced-repetition flashcards (FSRS-6, ported from agni-ai-tutor) ────
// Scheduling runs fully client-side via ts-fsrs (sources/cloned/ts-fsrs) so
// reviews work offline; decks/cards sync through the same outbox engine.

export interface CardDoc {
  id: string;
  deckId: string;
  front: string;
  back: string;
  // FSRS-6 scheduling fields
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: number; // 0=new 1=learning 2=review 3=relearning
  scheduledDays: number;
  dueAt: number; // epoch ms
  lastReview: number | null; // epoch ms
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface DeckDoc {
  id: string;
  title: string;
  subject: string;
  source: "manual" | "ai" | "lesson"; // lesson = generated from a course lesson
  sourceRef?: string; // lessonId or topic string
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

// ─── Hybrid AI usage analytics (Firebase AI Logic telemetry) ─────────────

export type HybridFeature = "chat" | "summarize" | "quiz" | "flashcards" | "notes";

export interface UsageSummary {
  total: number;
  onDevice: number;
  cloud: number;
  onDeviceAvgLatency: number;
  cloudAvgLatency: number;
  onDeviceChars: number;
  cloudChars: number;
  byFeature: Record<string, { onDevice: number; cloud: number }>;
}

// ─── Sync protocol ────────────────────────────────────────────────────────

export interface OutboxOp {
  id: string;
  col: "progress" | "attempts" | "chats" | "learner" | "explorations" | "lesson-plans" | (string & {});
  docId: string;
  op: "set" | "delete";
  payload: unknown;
  queuedAt: number;
  tries: number;
  /** Next attempt time (exponential backoff after failures). */
  nextAttemptAt?: number;
  /** Dead-letter: exceeded MAX_OUTBOX_TRIES, waits for a manual retry. */
  failed?: boolean;
  /** Identifies the queued write when a newer edit replaces it during a flush. */
  revision?: string;
  /** Client-side updatedAt carried with the op — used for LWW conflict resolution. */
  updatedAt?: number;
}

export interface SyncResponse {
  ok: boolean;
  applied: number;
  serverTime: number;
  learnerId?: string;
  /** Ops deterministically ignored by last-write-wins (server had newer data). */
  conflicts?: number;
}

export interface SyncStatus {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSyncAt: number | null;
  lastPullAt: number | null;
  contentVersion: number | null;
  /** Sync backend currently in use: "agni-api" (Prisma mirror) or "firestore". */
  backend: "agni-api" | "firestore";
  /** Dead-lettered ops awaiting manual retry. */
  failed: number;
  /** Deletion tombstones pending cloud propagation. */
  tombstones: number;
  /** Conflicts resolved by last-write-wins during the last flush. */
  conflicts: number;
}
