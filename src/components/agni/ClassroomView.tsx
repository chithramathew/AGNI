"use client";

import * as React from "react";
import {
  Plus,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  Circle,
  ChevronRight,
  ChevronLeft,
  Trash2,
  PencilLine,
  Trophy,
  FileText,
  ListChecks,
  Send,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "./Markdown";
import { AccountGate } from "./AuthGate";
import { useAgniStore } from "@/lib/store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Lesson {
  id: string;
  title: string;
  body: string;
  order: number;
}
interface Assignment {
  id: string;
  title: string;
  prompt: string;
  points: number;
}
interface Course {
  id: string;
  title: string;
  subject: string;
  description: string;
  seeded: boolean;
  lessons: Lesson[];
  assignments: Assignment[];
  _count?: { lessons: number; assignments: number };
}
interface CourseDetail extends Course {
  completedLessonIds: string;
  finishedAt: string | null;
}

const SUBJECTS = ["General", "Math", "Science", "Language", "History", "Code", "Art"];

export function ClassroomView() {
  return (
    <AccountGate title="Classroom needs an account">
      <ClassroomInner />
    </AccountGate>
  );
}

function ClassroomInner() {
  const user = useAgniStore((s) => s.user);
  const [view, setView] = React.useState<"list" | "player" | "studio">("list");
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [active, setActive] = React.useState<CourseDetail | null>(null);
  const [editingCourseId, setEditingCourseId] = React.useState<string | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  const loadCourses = React.useCallback(async () => {
    try {
      const r = await fetch("/api/classroom");
      const d = (await r.json()) as { courses: Course[] };
      setCourses(d.courses);
    } finally {
      setLoaded(true);
    }
  }, []);

  React.useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  async function openCourse(id: string) {
    const r = await fetch(`/api/classroom/${id}`);
    const d = (await r.json()) as { course: Course; completedLessonIds: string; finishedAt: string | null };
    setActive({ ...d.course, completedLessonIds: d.completedLessonIds, finishedAt: d.finishedAt });
    setView("player");
  }

  if (view === "player" && active) {
    return (
      <CoursePlayer
        course={active}
        userId={user?.id ?? ""}
        onBack={() => {
          setView("list");
          setActive(null);
          loadCourses();
        }}
        onProgress={async (lessonId) => {
          // re-fetch after completing
          const r = await fetch(`/api/classroom/${active.id}`);
          const d = (await r.json()) as { course: Course; completedLessonIds: string; finishedAt: string | null };
          setActive({ ...d.course, completedLessonIds: d.completedLessonIds, finishedAt: d.finishedAt });
        }}
      />
    );
  }

  if (view === "studio") {
    return (
      <CourseStudio
        courseId={editingCourseId}
        onBack={() => {
          setView("list");
          setEditingCourseId(null);
          loadCourses();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">My Courses</h2>
          <p className="text-sm text-muted-foreground">
            3 inbuilt courses + any you create. XP is shared across AGNI.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCourseId(null);
            setView("studio");
          }}
          className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Create course
        </Button>
      </div>

      {!loaded && <p className="text-sm text-muted-foreground">Loading…</p>}
      {loaded && courses.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <GraduationCap className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No courses yet.</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => (
          <Card
            key={c.id}
            className="group cursor-pointer transition-all hover:border-primary/40 hover:shadow-md"
          >
            <CardContent
              className="p-5"
              onClick={() => openCourse(c.id)}
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-600/20 text-primary">
                  <BookOpen className="h-5 w-5" />
                </span>
                {c.seeded && <Badge variant="secondary" className="text-[10px]">Inbuilt</Badge>}
              </div>
              <h3 className="font-semibold leading-tight">{c.title}</h3>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.description}</p>
              <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="h-3 w-3" />
                  {c._count?.lessons ?? c.lessons?.length ?? 0} lessons
                </span>
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3 w-3" />
                  {c._count?.assignments ?? c.assignments?.length ?? 0} assignments
                </span>
              </div>
            </CardContent>
            {!c.seeded && (
              <div className="border-t border-border/40 px-3 py-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-full text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingCourseId(c.id);
                    setView("studio");
                  }}
                >
                  <PencilLine className="mr-1 h-3 w-3" /> Edit
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function CoursePlayer({
  course,
  onBack,
  onProgress,
}: {
  course: CourseDetail;
  userId: string;
  onBack: () => void;
  onProgress: (lessonId: string) => void;
}) {
  const completed = course.completedLessonIds
    ? course.completedLessonIds.split(",").filter(Boolean)
    : [];
  const [idx, setIdx] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const lessons = course.lessons;
  const current = lessons[idx];
  const allDone = lessons.length > 0 && completed.length >= lessons.length;
  const certEligible = allDone; // simplified: all lessons complete

  async function markComplete() {
    if (!current) return;
    setSubmitting(true);
    try {
      const r = await fetch(`/api/classroom/${course.id}/lessons/${current.id}`, {
        method: "POST",
      });
      const d = (await r.json()) as { alreadyDone?: boolean; finished?: boolean; totalLessons?: number };
      await onProgress(current.id);
      if (d.finished) {
        toast.success("Course finished!", { description: "+50 XP · certificate unlocked" });
      } else if (!d.alreadyDone) {
        toast.success("Lesson complete", { description: "+15 XP" });
      }
    } catch {
      toast.error("Could not mark complete.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitAssignment(a: Assignment, body: string) {
    const r = await fetch(`/api/classroom/${course.id}/assignments/${a.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (r.ok) {
      toast.success("Submitted!", { description: `+25 XP · ${a.title}` });
    } else {
      toast.error("Submission failed.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight">{course.title}</h2>
            {course.seeded && <Badge variant="secondary">Inbuilt</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{course.description}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onBack}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Back to courses
        </Button>
      </div>

      {/* progress bar */}
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-orange-600 transition-all"
            style={{ width: `${lessons.length ? (completed.length / lessons.length) * 100 : 0}%` }}
          />
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          {completed.length}/{lessons.length} lessons
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
        {/* lesson content */}
        <Card>
          <CardContent className="p-5">
            {current ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    Lesson {idx + 1}: {current.title}
                  </h3>
                  {completed.includes(current.id) && (
                    <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Done
                    </Badge>
                  )}
                </div>
                <Markdown content={current.body} className="min-h-[200px]" />
                <div className="mt-5 flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={idx === 0}
                    onClick={() => setIdx((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" /> Prev
                  </Button>
                  <Button
                    onClick={markComplete}
                    disabled={submitting || completed.includes(current.id)}
                    className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
                  >
                    <CheckCircle2 className="mr-1 h-4 w-4" />
                    {completed.includes(current.id) ? "Completed" : "Mark Complete +15 XP"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={idx >= lessons.length - 1}
                    onClick={() => setIdx((i) => Math.min(lessons.length - 1, i + 1))}
                  >
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No lessons yet.
              </p>
            )}
          </CardContent>
        </Card>

        {/* sidebar: lessons + assignments + cert */}
        <div className="space-y-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Lessons</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 p-3 pt-0">
              {lessons.map((l, i) => (
                <button
                  key={l.id}
                  onClick={() => setIdx(i)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md p-2 text-left text-sm transition-colors",
                    i === idx ? "bg-primary/10 text-primary" : "hover:bg-muted/60"
                  )}
                >
                  {completed.includes(l.id) ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{l.title}</span>
                </button>
              ))}
            </CardContent>
          </Card>

          {course.assignments.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Assignments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-3 pt-0">
                {course.assignments.map((a) => (
                  <AssignmentItem key={a.id} assignment={a} onSubmit={submitAssignment} />
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-4">
              <div className="mb-2 flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold">Certificate</span>
              </div>
              {certEligible ? (
                <>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Eligible — you completed all lessons.
                  </p>
                  <Button size="sm" variant="outline" className="mt-2 w-full">
                    <Trophy className="mr-1 h-3 w-3" /> View certificate
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Complete all {lessons.length} lessons to unlock your certificate.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function AssignmentItem({
  assignment,
  onSubmit,
}: {
  assignment: Assignment;
  onSubmit: (a: Assignment, body: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [body, setBody] = React.useState("");
  return (
    <div className="rounded-md border border-border/60 bg-card/40 p-2.5">
      <button onClick={() => setOpen((o) => !o)} className="block w-full text-left">
        <div className="text-sm font-medium">{assignment.title}</div>
        <div className="text-[11px] text-muted-foreground">{assignment.points} pts</div>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-muted-foreground">{assignment.prompt}</p>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Your answer…"
            className="min-h-[80px] resize-none text-sm"
          />
          <Button
            size="sm"
            className="w-full bg-gradient-to-r from-amber-500 to-orange-600 text-white"
            disabled={!body.trim()}
            onClick={() => {
              onSubmit(assignment, body);
              setBody("");
              setOpen(false);
            }}
          >
            <Send className="mr-1 h-3 w-3" /> Submit +25 XP
          </Button>
        </div>
      )}
    </div>
  );
}

function CourseStudio({ courseId, onBack }: { courseId: string | null; onBack: () => void }) {
  const [title, setTitle] = React.useState("");
  const [subject, setSubject] = React.useState("General");
  const [description, setDescription] = React.useState("");
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [lessonBody, setLessonBody] = React.useState("");
  const [aTitle, setATitle] = React.useState("");
  const [aPrompt, setAPrompt] = React.useState("");
  const [course, setCourse] = React.useState<CourseDetail | null>(null);
  const [creating, setCreating] = React.useState(false);

  React.useEffect(() => {
    if (courseId) loadCourse(courseId);
  }, [courseId]);

  async function loadCourse(id: string) {
    const r = await fetch(`/api/classroom/${id}`);
    const d = (await r.json()) as { course: Course; completedLessonIds: string; finishedAt: string | null };
    const c = d.course;
    setCourse({ ...c, completedLessonIds: d.completedLessonIds, finishedAt: d.finishedAt });
    setTitle(c.title);
    setSubject(c.subject);
    setDescription(c.description);
  }

  async function createCourse() {
    if (!title.trim()) {
      toast.error("Enter a title.");
      return;
    }
    setCreating(true);
    try {
      const r = await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, subject, description }),
      });
      const d = (await r.json()) as { course: Course };
      toast.success("Course created!");
      await loadCourse(d.course.id);
    } catch {
      toast.error("Could not create course.");
    } finally {
      setCreating(false);
    }
  }

  async function addLesson() {
    if (!course || !lessonTitle.trim()) return;
    const r = await fetch(`/api/classroom/${course.id}/lessons`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: lessonTitle, body: lessonBody }),
    });
    if (r.ok) {
      setLessonTitle("");
      setLessonBody("");
      await loadCourse(course.id);
      toast.success("Lesson added.");
    }
  }

  async function addAssignment() {
    if (!course || !aTitle.trim()) return;
    const r = await fetch(`/api/classroom/${course.id}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: aTitle, prompt: aPrompt, points: 100 }),
    });
    if (r.ok) {
      setATitle("");
      setAPrompt("");
      await loadCourse(course.id);
      toast.success("Assignment added.");
    }
  }

  async function deleteCourse() {
    if (!course) return;
    await fetch(`/api/classroom/${course.id}`, { method: "DELETE" });
    toast.success("Course deleted.");
    onBack();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">
          {courseId ? "Edit Course" : "Course Studio"}
        </h2>
        <Button variant="outline" size="sm" onClick={onBack}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Back
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Course details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Intro to Algebra" />
          </div>
          <div className="space-y-1.5">
            <Label>Subject</Label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What will learners get from this course?" className="min-h-[60px] resize-none text-sm" />
          </div>
          {!course && (
            <Button onClick={createCourse} disabled={creating} className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
              <Plus className="mr-1.5 h-4 w-4" /> Create course
            </Button>
          )}
          {course && (
            <div className="flex gap-2">
              <Button onClick={createCourse} variant="outline" size="sm">Save details</Button>
              <Button onClick={deleteCourse} variant="ghost" size="sm" className="text-destructive">
                <Trash2 className="mr-1 h-3 w-3" /> Delete course
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {course && (
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add lesson</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Lesson title</Label>
                <Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Body (markdown)</Label>
                <Textarea value={lessonBody} onChange={(e) => setLessonBody(e.target.value)} placeholder="# Heading&#10;Lesson content in markdown…" className="min-h-[140px] resize-none font-mono text-sm" />
              </div>
              <Button onClick={addLesson} size="sm" className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                <Plus className="mr-1 h-3 w-3" /> Add lesson
              </Button>
              <div className="mt-2 space-y-1">
                {course.lessons.map((l, i) => (
                  <div key={l.id} className="rounded-md border border-border/60 bg-card/40 p-2 text-xs">
                    <span className="font-medium">{i + 1}. {l.title}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Assignment title</Label>
                <Input value={aTitle} onChange={(e) => setATitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Prompt</Label>
                <Textarea value={aPrompt} onChange={(e) => setAPrompt(e.target.value)} placeholder="What should the learner submit?" className="min-h-[80px] resize-none text-sm" />
              </div>
              <Button onClick={addAssignment} size="sm" className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                <Plus className="mr-1 h-3 w-3" /> Add assignment
              </Button>
              <div className="mt-2 space-y-1">
                {course.assignments.map((a) => (
                  <div key={a.id} className="rounded-md border border-border/60 bg-card/40 p-2 text-xs">
                    <span className="font-medium">{a.title}</span>
                    <span className="ml-2 text-muted-foreground">{a.points} pts</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
