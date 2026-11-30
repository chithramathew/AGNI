// AGNI — Global search: one box across the Library catalog (offline bundle),
// the verified Ecosystem Registry, your Notes, the Classroom courses and the
// Doubts Board. Library + registry search runs locally (offline-first); the
// community collections refresh from the API when online.

"use client";

import * as React from "react";
import {
  BookOpen,
  FileText,
  FlaskConical,
  HelpCircle,
  Library,
  SearchIcon,
  GraduationCap,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { getCachedBundle, localdbReady } from "@/lib/offline/localdb";
import type { ContentBundle } from "@/lib/types";
import { EDU_REGISTRY } from "@/lib/edu-registry";
import { go } from "@/lib/nav";

interface SearchHit {
  id: string;
  group: "Lessons" | "Courses" | "Registry" | "Notes" | "Classroom" | "Doubts";
  title: string;
  snippet: string;
  icon: React.ElementType;
  action: () => void;
}

export function SearchView() {
  const [q, setQ] = React.useState("");
  const [bundle, setBundle] = React.useState<ContentBundle | null>(null);
  const [notes, setNotes] = React.useState<
    Array<{ id: string; title: string; content: string; subject: string }>
  >([]);
  const [courses, setCourses] = React.useState<
    Array<{ id: string; title: string; subject: string; description: string }>
  >([]);
  const [doubts, setDoubts] = React.useState<
    Array<{ id: string; title: string; body: string }>
  >([]);

  // offline-first sources hydrate instantly from the IndexedDB cache
  React.useEffect(() => {
    void localdbReady.then(() => setBundle(getCachedBundle<ContentBundle>()));
    // online sources refresh best-effort (they simply stay empty offline)
    fetch("/api/notes")
      .then((r) => r.json())
      .then((d) => setNotes(d.notes ?? []))
      .catch(() => void 0);
    fetch("/api/classroom")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses ?? []))
      .catch(() => void 0);
    fetch("/api/doubts")
      .then((r) => r.json())
      .then((d) => setDoubts(d.doubts ?? []))
      .catch(() => void 0);
  }, []);

  const hits = React.useMemo<SearchHit[]>(() => {
    const query = q.trim().toLowerCase();
    if (query.length < 2) return [];
    const out: SearchHit[] = [];

    // 1. Library catalog (courses + lessons — offline from IndexedDB)
    if (bundle) {
      for (const course of bundle.courses) {
        if (
          course.title.toLowerCase().includes(query) ||
          course.subject.toLowerCase().includes(query)
        ) {
          out.push({
            id: `c-${course.id}`,
            group: "Courses",
            title: course.title,
            snippet: `${course.subject} · ${course.chapters.length} chapters`,
            icon: BookOpen,
            action: () => go({ t: "course", courseId: course.id }),
          });
        }
        for (const chapter of course.chapters) {
          for (const lesson of chapter.lessons) {
            if (
              lesson.title.toLowerCase().includes(query) ||
              lesson.summary.toLowerCase().includes(query)
            ) {
              out.push({
                id: `l-${lesson.id}`,
                group: "Lessons",
                title: lesson.title,
                snippet: lesson.summary,
                icon: FileText,
                action: () => go({ t: "lesson", lessonId: lesson.id }),
              });
            }
          }
        }
      }
    }

    // 2. Verified ecosystem registry (offline data)
    for (const e of EDU_REGISTRY) {
      if (
        e.name.toLowerCase().includes(query) ||
        e.repo.toLowerCase().includes(query) ||
        e.what.toLowerCase().includes(query) ||
        e.category.toLowerCase().includes(query)
      ) {
        out.push({
          id: `r-${e.id}`,
          group: "Registry",
          title: e.name,
          snippet: `${e.statusNote} · ${e.license} · ${e.category}`,
          icon: Library,
          action: () => go({ t: "sources" }),
        });
      }
    }

    // 3. Notes (account data)
    for (const n of notes) {
      if (
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query) ||
        n.subject.toLowerCase().includes(query)
      ) {
        out.push({
          id: `n-${n.id}`,
          group: "Notes",
          title: n.title,
          snippet: n.content.slice(0, 120),
          icon: FlaskConical,
          action: () => go({ t: "notes" }),
        });
      }
    }

    // 4. Classroom courses
    for (const c of courses) {
      if (
        c.title.toLowerCase().includes(query) ||
        c.subject.toLowerCase().includes(query) ||
        c.description.toLowerCase().includes(query)
      ) {
        out.push({
          id: `cc-${c.id}`,
          group: "Classroom",
          title: c.title,
          snippet: `${c.subject} — ${c.description.slice(0, 90)}`,
          icon: GraduationCap,
          action: () => go({ t: "classroom" }),
        });
      }
    }

    // 5. Doubts board
    for (const d of doubts) {
      if (d.title.toLowerCase().includes(query) || d.body.toLowerCase().includes(query)) {
        out.push({
          id: `d-${d.id}`,
          group: "Doubts",
          title: d.title,
          snippet: d.body.slice(0, 120),
          icon: HelpCircle,
          action: () => go({ t: "doubts" }),
        });
      }
    }

    return out.slice(0, 40);
  }, [q, bundle, notes, courses, doubts]);

  const grouped = React.useMemo(() => {
    const g = new Map<string, SearchHit[]>();
    for (const h of hits) {
      if (!g.has(h.group)) g.set(h.group, []);
      g.get(h.group)!.push(h);
    }
    return Array.from(g.entries());
  }, [hits]);

  return (
    <div className="max-w-3xl space-y-4">
      <Card className="py-0">
        <CardContent className="p-5 space-y-3">
          <div className="relative">
            <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search lessons, courses, registry sources, notes, doubts…"
              className="pl-10 h-11 text-base"
              aria-label="Search AGNI"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            The Library and the verified Registry search fully offline — straight from your
            IndexedDB cache. Notes, Classroom and Doubts also appear when signed in.
          </p>
        </CardContent>
      </Card>

      {q.trim().length < 2 ? (
        <Card className="py-0">
          <CardContent className="p-12 text-center">
            <SearchIcon className="size-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-semibold">Search all of AGNI</p>
            <p className="text-xs text-muted-foreground mt-1">
              Type at least 2 characters — results group by collection.
            </p>
          </CardContent>
        </Card>
      ) : hits.length === 0 ? (
        <Card className="py-0">
          <CardContent className="p-12 text-center">
            <div className="text-3xl mb-2">🔍</div>
            <p className="text-sm font-semibold">No matches for “{q}”</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try a course subject, a lesson name, a repo from the registry, or a note.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {grouped.map(([group, items]) => (
            <div key={group}>
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  {group}
                </h3>
                <Badge variant="secondary" className="text-[10px]">{items.length}</Badge>
              </div>
              <div className="space-y-2">
                {items.map((h) => (
                  <button
                    key={h.id}
                    onClick={h.action}
                    className="w-full text-left rounded-xl border bg-card p-3.5 flex items-start gap-3 transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <h.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold truncate">{h.title}</span>
                      <span className="block text-xs text-muted-foreground line-clamp-2 mt-0.5">
                        {h.snippet}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
