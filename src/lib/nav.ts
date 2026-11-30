// AGNI — navigation bridge. The app's view router lives in AgniApp (local
// state + history stack); ported account-lineage views navigate by section
// name. This module connects the two without prop-drilling.

"use client";

import type { View } from "@/components/agni/AgniApp";

let navigator: ((v: View) => void) | null = null;

export function registerNavigator(fn: ((v: View) => void) | null) {
  navigator = fn;
}

/** Navigate to a View directly. */
export function go(v: View) {
  navigator?.(v);
}

/** Section names used by the ported account-lineage views. */
export type Section =
  | "dashboard"
  | "tutor"
  | "notes"
  | "flashcards"
  | "quiz"
  | "documents"
  | "resources"
  | "classroom"
  | "whiteboard"
  | "progress"
  | "profile"
  | "settings"
  | "library"
  | "classes"
  | "studio"
  | "sources"
  | "sync"
  | "cards";

const SECTION_TO_VIEW: Record<Section, View> = {
  dashboard: { t: "dashboard" },
  tutor: { t: "tutor" },
  notes: { t: "notes" },
  flashcards: { t: "cards" },
  quiz: { t: "quizarena" },
  documents: { t: "summarizer" },
  resources: { t: "sources" },
  classroom: { t: "classroom" },
  whiteboard: { t: "whiteboard" },
  progress: { t: "progress" },
  profile: { t: "profile" },
  settings: { t: "settings" },
  library: { t: "library" },
  classes: { t: "classes" },
  studio: { t: "studio" },
  sources: { t: "sources" },
  sync: { t: "sync" },
  cards: { t: "cards" },
};

/** Navigate to a named section (ported views' setSection replacement). */
export function goSection(s: Section) {
  go(SECTION_TO_VIEW[s]);
}
