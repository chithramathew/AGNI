// AGNI — Doubts Board: community Q&A migrated from the AGNI EDU build.
// Ask anything about your courses; teachers and classmates answer, the best
// explanation gets accepted. Course filter chips, sort (new/top/unanswered),
// upvotes, accepts and XP — all wired to the real API.

"use client";

import * as React from "react";
import {
  ArrowBigUp,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAgniStore } from "@/lib/store";
import { AccountGate } from "./AuthGate";
import { timeAgo } from "./shared";

interface DoubtAuthor {
  id: string;
  name: string;
  role: string;
}
interface DoubtAnswerDTO {
  id: string;
  body: string;
  accepted: boolean;
  upvotes: number;
  upvotedByMe?: boolean;
  createdAt: string;
  author: DoubtAuthor;
}
interface DoubtDTO {
  id: string;
  title: string;
  body: string;
  status: string;
  views: number;
  upvotes: number;
  upvotedByMe?: boolean;
  createdAt: string;
  author: DoubtAuthor;
  course: { id: string; title: string; subject: string } | null;
  answers: DoubtAnswerDTO[];
}
interface CourseOption {
  id: string;
  title: string;
  subject: string;
}

type SortMode = "new" | "top" | "unanswered";

export function DoubtsView() {
  return (
    <AccountGate title="The Doubts Board needs an account">
      <DoubtsInner />
    </AccountGate>
  );
}

function DoubtsInner() {
  const user = useAgniStore((s) => s.user);
  const [doubts, setDoubts] = React.useState<DoubtDTO[] | null>(null);
  const [courses, setCourses] = React.useState<CourseOption[]>([]);
  const [courseFilter, setCourseFilter] = React.useState("");
  const [sort, setSort] = React.useState<SortMode>("new");
  const [askOpen, setAskOpen] = React.useState(false);
  const [active, setActive] = React.useState<DoubtDTO | null>(null);

  const load = React.useCallback(async () => {
    try {
      const [d, c] = await Promise.all([
        fetch("/api/doubts").then((r) => r.json()),
        fetch("/api/classroom").then((r) => r.json()),
      ]);
      setDoubts((d.doubts ?? []) as DoubtDTO[]);
      setCourses((c.courses ?? []).map((x: { id: string; title: string; subject: string }) => x));
    } catch {
      setDoubts([]);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const refreshOne = async (id: string) => {
    try {
      const r = await fetch(`/api/doubts/${id}`);
      const d = await r.json();
      if (d.doubt) {
        setActive(d.doubt as DoubtDTO);
        // keep the list in sync
        setDoubts((prev) =>
          prev ? prev.map((x) => (x.id === id ? (d.doubt as DoubtDTO) : x)) : prev,
        );
      }
    } catch {
      /* keep showing the cached copy */
    }
  };

  if (active) {
    return (
      <DoubtDetail
        doubt={active}
        meId={user?.id ?? ""}
        meTeacher={user?.role === "educator" || user?.role === "teacher"}
        onBack={() => {
          setActive(null);
          void load();
        }}
        onChanged={() => void refreshOne(active.id)}
      />
    );
  }

  let list = (doubts ?? []).filter((d) => !courseFilter || d.course?.id === courseFilter);
  if (sort === "top") list = [...list].sort((a, b) => b.upvotes - a.upvotes || +new Date(b.createdAt) - +new Date(a.createdAt));
  if (sort === "new") list = [...list].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  if (sort === "unanswered") list = list.filter((d) => d.answers.length === 0);

  const open = list.filter((d) => !d.answers.some((a) => a.accepted)).length;

  return (
    <div className="max-w-3xl space-y-4">
      {/* hero */}
      <Card className="py-0 bg-gradient-to-br from-primary/5 via-transparent to-emerald-500/5 border-primary/20">
        <CardContent className="p-5 flex flex-wrap items-center gap-4">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary shrink-0">
            <MessageCircle className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold">Doubts Board</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Ask anything about your courses. Teachers and classmates answer — the best
              explanation gets accepted. Asking earns +5 XP, answering +10.
            </p>
          </div>
          <Button size="sm" className="gap-2 shrink-0" onClick={() => setAskOpen(true)}>
            <Plus className="size-4" /> Ask a doubt
          </Button>
        </CardContent>
      </Card>

      {/* filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterChip active={!courseFilter} onClick={() => setCourseFilter("")}>
          All courses
        </FilterChip>
        {courses.slice(0, 6).map((c) => (
          <FilterChip key={c.id} active={courseFilter === c.id} onClick={() => setCourseFilter(c.id)}>
            {c.subject}
          </FilterChip>
        ))}
        <span className="flex-1" />
        <span className="text-[11px] text-muted-foreground hidden sm:inline">sort:</span>
        {(["new", "top", "unanswered"] as SortMode[]).map((m) => (
          <FilterChip key={m} active={sort === m} onClick={() => setSort(m)} subtle>
            {m === "new" ? "newest" : m === "top" ? "top" : "unanswered"}
          </FilterChip>
        ))}
      </div>

      {/* list */}
      {doubts === null ? (
        <div className="py-16 grid place-items-center text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : list.length === 0 ? (
        <Card className="py-0">
          <CardContent className="p-12 text-center">
            <div className="text-4xl mb-3">🙋</div>
            <p className="text-sm font-semibold">No doubts yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              {sort === "unanswered" ? "Everything has been answered — nice!" : "Be the first to ask!"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-muted-foreground">
            {list.length} doubt{list.length === 1 ? "" : "s"} · {open} open
          </p>
          {list.map((d) => {
            const accepted = d.answers.some((a) => a.accepted);
            return (
              <button
                key={d.id}
                onClick={() => setActive(d)}
                className="w-full text-left rounded-2xl border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring"
              >
                <div className="flex items-start gap-3">
                  <Avatar className="size-8 border">
                    <AvatarFallback className="bg-gradient-to-br from-amber-500/30 to-red-600/30 text-[11px] font-bold">
                      {d.author.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">{d.title}</span>
                      {accepted ? (
                        <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                          ✓ answered
                        </Badge>
                      ) : d.answers.length > 0 ? (
                        <Badge className="bg-primary/10 text-primary border-primary/30 text-[10px]">
                          {d.answers.length} answer{d.answers.length === 1 ? "" : "s"}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">open</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{d.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="size-3" /> {d.upvotes}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="size-3" /> {d.answers.length}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" /> {d.views}
                      </span>
                      <span className="flex-1" />
                      {d.course && <span className="truncate max-w-40">{d.course.subject}</span>}
                      <span>
                        {d.author.name} · {timeAgo(d.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <AskDoubtDialog
        open={askOpen}
        onOpenChange={setAskOpen}
        courses={courses}
        defaultCourseId={courseFilter}
        onPosted={load}
      />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
  subtle,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  subtle?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
        active
          ? subtle
            ? "border-primary/40 bg-primary/10 text-primary"
            : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          : "border-border/60 bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function AskDoubtDialog({
  open,
  onOpenChange,
  courses,
  defaultCourseId,
  onPosted,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  courses: CourseOption[];
  defaultCourseId: string;
  onPosted: () => void;
}) {
  const [courseId, setCourseId] = React.useState(defaultCourseId || "none");
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setCourseId(defaultCourseId || "none");
      setTitle("");
      setBody("");
    }
  }, [open, defaultCourseId]);

  async function post() {
    if (title.trim().length < 3) {
      toast.error("Give your doubt a longer title");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/doubts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          courseId: courseId === "none" ? null : courseId,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Doubt posted! +5 XP", { description: "Synced to the community board." });
      onOpenChange(false);
      onPosted();
    } catch {
      toast.error("Could not post the doubt");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ask a doubt</DialogTitle>
          <DialogDescription>
            Describe what confuses you — the more specific, the better the answers.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="doubt-course">Course (optional)</Label>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger id="doubt-course">
                <SelectValue placeholder="Pick a course" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">General — no specific course</SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.subject} — {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doubt-title">Question title</Label>
            <Input
              id="doubt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Why do we flip the second fraction when dividing?"
              maxLength={200}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doubt-body">Details</Label>
            <Textarea
              id="doubt-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What did you try? Where did you get stuck?"
              rows={4}
              maxLength={4000}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => void post()} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Post doubt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DoubtDetail({
  doubt,
  meId,
  meTeacher,
  onBack,
  onChanged,
}: {
  doubt: DoubtDTO;
  meId: string;
  meTeacher: boolean;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [answer, setAnswer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const answers = [...doubt.answers].sort(
    (a, b) =>
      (b.accepted ? 1 : 0) - (a.accepted ? 1 : 0) || b.upvotes - a.upvotes,
  );

  async function toggleUpvote(answerId?: string) {
    const res = await fetch(`/api/doubts/${doubt.id}/upvote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answerId ? { answerId } : {}),
    });
    if (res.ok) onChanged();
  }

  async function accept(aId: string) {
    const res = await fetch(`/api/doubts/${doubt.id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId: aId }),
    });
    if (res.ok) {
      toast.success("Answer accepted", { description: "+15 XP awarded to the answerer." });
      onChanged();
    } else {
      toast.error("Only the author or a teacher can accept");
    }
  }

  async function postAnswer() {
    if (answer.trim().length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/doubts/${doubt.id}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: answer.trim() }),
      });
      if (!res.ok) throw new Error();
      setAnswer("");
      toast.success("Answer posted! +10 XP");
      onChanged();
    } catch {
      toast.error("Could not post the answer");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="size-4" /> All doubts
      </button>

      {/* the doubt */}
      <Card className="py-0">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start gap-3">
            <Avatar className="size-10 border">
              <AvatarFallback className="bg-gradient-to-br from-amber-500/30 to-red-600/30 text-xs font-bold">
                {doubt.author.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold leading-tight">{doubt.title}</h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {doubt.author.name} · {doubt.course ? `${doubt.course.subject} · ` : ""}
                {timeAgo(doubt.createdAt)} · {doubt.views} views
              </p>
            </div>
            <Button
              size="sm"
              variant={doubt.upvotedByMe ? "default" : "outline"}
              className="gap-1.5 shrink-0"
              onClick={() => void toggleUpvote()}
              aria-label="Upvote this doubt"
            >
              <ArrowBigUp className="size-4" /> {doubt.upvotes}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
            {doubt.body}
          </p>
        </CardContent>
      </Card>

      {/* answers */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">
          {answers.length} answer{answers.length === 1 ? "" : "s"}
        </h3>
      </div>
      {answers.length === 0 && (
        <Card className="py-0">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No answers yet — share what you know and earn +10 XP.
          </CardContent>
        </Card>
      )}
      <div className="space-y-3">
        {answers.map((a) => (
          <Card
            key={a.id}
            className={cn("py-0", a.accepted && "border-emerald-500/40 bg-emerald-500/5")}
          >
            <CardContent className="p-4 flex items-start gap-3">
              <Avatar className="size-8 border shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-emerald-500/30 to-sky-500/30 text-[11px] font-bold">
                  {a.author.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="font-bold text-foreground text-xs">{a.author.name}</span>
                  {a.author.role !== "learner" && (
                    <Badge variant="secondary" className="text-[9px] capitalize">{a.author.role}</Badge>
                  )}
                  <span>{timeAgo(a.createdAt)}</span>
                  {a.accepted && (
                    <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px] gap-1">
                      <CheckCircle2 className="size-3" /> accepted
                    </Badge>
                  )}
                </div>
                <p className="mt-1.5 text-sm whitespace-pre-wrap leading-relaxed">{a.body}</p>
              </div>
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  variant={a.upvotedByMe ? "default" : "outline"}
                  className="gap-1 px-2.5"
                  onClick={() => void toggleUpvote(a.id)}
                  aria-label="Upvote this answer"
                >
                  <ArrowBigUp className="size-3.5" /> {a.upvotes}
                </Button>
                {!a.accepted && (doubt.author.id === meId || meTeacher) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1 px-2.5 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                    onClick={() => void accept(a.id)}
                  >
                    <CheckCircle2 className="size-3.5" /> Accept
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* answer box */}
      <Card className="py-0">
        <CardContent className="p-4 space-y-3">
          <Label htmlFor="answer-body">Your explanation</Label>
          <Textarea
            id="answer-body"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Explain it the way you wish someone had explained it to you…"
            rows={3}
            maxLength={4000}
          />
          <div className="flex justify-end">
            <Button size="sm" className="gap-2" disabled={busy || answer.trim().length === 0} onClick={() => void postAnswer()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Post answer
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
