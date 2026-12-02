import type { View } from "@/components/agni/AgniApp";

const sectionViews: Record<string, View> = {
  dashboard: { t: "dashboard" },
  library: { t: "library" },
  tutor: { t: "tutor" },
  notes: { t: "notes" },
  flashcards: { t: "cards" },
  cards: { t: "cards" },
  summarizer: { t: "summarizer" },
  documents: { t: "summarizer" },
  classroom: { t: "classroom" },
  classes: { t: "classes" },
  studio: { t: "studio" },
  whiteboard: { t: "whiteboard" },
  sources: { t: "sources" },
  resources: { t: "sources" },
  doubts: { t: "doubts" },
  leaderboard: { t: "leaderboard" },
  search: { t: "search" },
  progress: { t: "progress" },
  profile: { t: "profile" },
  sync: { t: "sync" },
  settings: { t: "settings" },
  "quiz-arena": { t: "quizarena" },
};

export function viewFromPath(pathname: string): View | null {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { t: "dashboard" };

  const [section, id] = parts;
  if (section === "course" && id && parts.length === 2) return { t: "course", courseId: id };
  if (section === "lesson" && id && parts.length === 2) return { t: "lesson", lessonId: id };
  if (section === "exploration" && id && parts.length === 2) return { t: "exploration", lessonId: id };
  if (section === "quiz" && id && parts.length === 2) return { t: "quiz", quizId: id };
  if (section === "tutor" && parts.length === 2 && id) return { t: "tutor", lessonId: id };
  if (parts.length !== 1) return null;

  return sectionViews[section] ?? null;
}

export function pathForView(view: View): string {
  switch (view.t) {
    case "dashboard": return "/";
    case "course": return `/course/${encodeURIComponent(view.courseId)}`;
    case "lesson": return `/lesson/${encodeURIComponent(view.lessonId)}`;
    case "exploration": return `/exploration/${encodeURIComponent(view.lessonId)}`;
    case "quiz": return `/quiz/${encodeURIComponent(view.quizId)}`;
    case "quizarena": return "/quiz-arena";
    case "tutor": return view.lessonId ? `/tutor/${encodeURIComponent(view.lessonId)}` : "/tutor";
    case "library": return "/library";
    case "cards": return "/flashcards";
    case "summarizer": return "/summarizer";
    case "classroom": return "/classroom";
    case "classes": return "/classes";
    case "studio": return "/studio";
    case "whiteboard": return "/whiteboard";
    case "sources": return "/sources";
    case "doubts": return "/doubts";
    case "leaderboard": return "/leaderboard";
    case "search": return "/search";
    case "notes": return "/notes";
    case "progress": return "/progress";
    case "profile": return "/profile";
    case "sync": return "/sync";
    case "settings": return "/settings";
  }
}
