// AGNI — Classrooms: open teaching rooms with 6-char join codes, module
// chips, member roster with raised hands, and JSON export.

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpenCheck,
  Copy,
  Download,
  GraduationCap,
  Hand,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Users,
  Video,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";
import { useAgniStore } from "@/lib/store";
import { ClassroomDTO, ClassroomModule } from "@/lib/types";
import { SectionTitle, timeAgo } from "./shared";

const MODULE_KINDS: { kind: ClassroomModule["kind"]; label: string; icon: typeof Users }[] = [
  { kind: "chat", label: "Chat", icon: Users },
  { kind: "assignment", label: "Assignment", icon: BookOpenCheck },
  { kind: "video", label: "Video", icon: Video },
  { kind: "station", label: "Station", icon: Layers },
];

export function ClassesView() {
  const { name } = useAgniStore();
  const [rooms, setRooms] = useState<ClassroomDTO[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [activeRoom, setActiveRoom] = useState<ClassroomDTO | null>(null);
  const [form, setForm] = useState({ name: "", description: "", teacherName: "", modules: ["chat", "assignment"] as string[] });

  const cache = useMemo(() => collection<{ id: string; rooms: ClassroomDTO[] }>("_content"), []);
  const myName = name || "Guest";

  const load = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setRooms(cache.getDoc("rooms")?.rooms ?? []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/classes");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRooms(data.classrooms);
      cache.set("rooms", { rooms: data.classrooms }, { sync: false });
    } catch {
      setRooms(cache.getDoc("rooms")?.rooms ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const pending = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(pending);
  }, [load]);

  // light polling while a room is open & online
  useEffect(() => {
    if (!activeRoom || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/classes");
        if (!res.ok) return;
        const data = await res.json();
        setRooms(data.classrooms);
        cache.set("rooms", { rooms: data.classrooms }, { sync: false });
        setActiveRoom((cur) => (cur ? data.classrooms.find((r: ClassroomDTO) => r.id === cur.id) ?? cur : cur));
      } catch {
        /* offline tick */
      }
    }, 12000);
    return () => clearInterval(id);
  }, [activeRoom?.id]);

  const createRoom = async () => {
    if (!form.name.trim() || !form.teacherName.trim()) {
      toast.error("Room name and teacher name are required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: form.name,
          description: form.description,
          teacherName: form.teacherName,
          modules: MODULE_KINDS.filter((m) => form.modules.includes(m.kind)).map((m) => ({ title: m.label, kind: m.kind })),
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      toast.success(`Classroom "${data.classroom.name}" created`, { description: `Share the join code ${data.classroom.code}` });
      setCreateOpen(false);
      setForm({ name: "", description: "", teacherName: "", modules: ["chat", "assignment"] });
      await load();
      setActiveRoom(data.classroom);
    } catch {
      toast.error("Could not create the classroom — check your connection.");
    } finally {
      setCreating(false);
    }
  };

  const joinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      toast.error("Enter the 6-character join code");
      return;
    }
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", code, name: myName }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Join failed");
      }
      const data = await res.json();
      setJoinCode("");
      toast.success(`Joined ${data.classroom.name}`);
      await load();
      setActiveRoom(data.classroom);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not join");
    }
  };

  const leaveRoom = async () => {
    if (!activeRoom) return;
    try {
      await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", code: activeRoom.code, name: myName }),
      });
    } catch {
      /* best-effort */
    }
    setActiveRoom(null);
    await load();
  };

  const toggleHand = async () => {
    if (!activeRoom) return;
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle-hand", code: activeRoom.code, name: myName }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setActiveRoom(data.classroom);
    } catch {
      toast.error("Could not toggle your hand — connection needed.");
    }
  };

  const exportRoom = () => {
    if (!activeRoom) return;
    const blob = new Blob([JSON.stringify(activeRoom, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agni-classroom-${activeRoom.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Classroom exported as JSON", { description: "Portable class config — share or archive it." });
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Join code copied");
    } catch {
      toast.error("Copy failed — select it manually");
    }
  };

  // ── active room detail ──
  if (activeRoom) {
    const me = activeRoom.members.find((m) => m.name === myName);
    const isTeacher = me?.role === "teacher";
    const raised = activeRoom.members.filter((m) => m.handRaised);
    return (
      <div className="max-w-3xl space-y-4">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => setActiveRoom(null)}>
          ← All classrooms
        </Button>

        <Card className="py-0 overflow-hidden">
          <div className="bg-gradient-to-br from-primary to-rose-600 p-5 text-white">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/80 flex items-center gap-1.5">
                  <GraduationCap className="size-3.5" /> {isTeacher ? "You teach" : "You attend"} · created {timeAgo(activeRoom.createdAt)}
                </div>
                <h1 className="text-2xl font-extrabold mt-0.5">{activeRoom.name}</h1>
                {activeRoom.description && <p className="text-sm text-white/85 mt-1">{activeRoom.description}</p>}
              </div>
              <button
                onClick={() => copyCode(activeRoom.code)}
                className="rounded-xl bg-white/20 backdrop-blur-sm px-4 py-2.5 font-mono text-2xl font-bold tracking-[0.3em] hover:bg-white/30 transition-colors"
                title="Copy join code"
              >
                {activeRoom.code}
              </button>
            </div>
          </div>
          <CardContent className="p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {activeRoom.modules.map((m) => (
                <Badge key={m.kind} variant="secondary" className="gap-1.5 py-1">
                  <Layers className="size-3 text-primary" /> {m.title}
                </Badge>
              ))}
            </div>

            <div>
              <div className="text-sm font-bold mb-2 flex items-center gap-2">
                <Users className="size-4 text-primary" /> Members ({activeRoom.members.length})
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {activeRoom.members.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2 border",
                      m.handRaised ? "border-amber-500/40 bg-amber-500/10" : "border-border",
                    )}
                  >
                    <div
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold",
                        m.role === "teacher" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                      )}
                    >
                      {m.name.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="font-semibold text-sm truncate">{m.name}</span>
                    {m.role === "teacher" && (
                      <Badge className="text-[10px] px-1.5 py-0" variant="outline">TEACHER</Badge>
                    )}
                    <div className="flex-1" />
                    {m.handRaised && <Hand className="size-4 text-amber-500" />}
                    <span className="text-[11px] text-muted-foreground">{timeAgo(m.joinedAt)}</span>
                  </div>
                ))}
              </div>
            </div>

            {raised.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                ✋ {raised.length} hand{raised.length > 1 ? "s" : ""} raised: {raised.map((r) => r.name).join(", ")}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              {me && (
                <Button
                  variant={me.handRaised ? "default" : "outline"}
                  className="gap-2"
                  onClick={toggleHand}
                >
                  <Hand className="size-4" /> {me.handRaised ? "Lower hand" : "Raise hand"}
                </Button>
              )}
              <Button variant="outline" className="gap-2" onClick={exportRoom}>
                <Download className="size-4" /> Export JSON
              </Button>
              {!isTeacher && (
                <Button variant="ghost" className="gap-2 text-red-500 hover:text-red-600" onClick={leaveRoom}>
                  <LogOut className="size-4" /> Leave class
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── room list ──
  return (
    <div className="space-y-5 max-w-3xl">
      <SectionTitle
        action={
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => void load()} aria-label="Refresh classrooms">
              <RefreshCw className={cn("size-4", loading && "animate-spin")} />
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen((v) => !v)}>
              <Plus className="size-4" /> Teach a class
            </Button>
          </div>
        }
      >
        Live classrooms
      </SectionTitle>

      <p className="text-sm text-muted-foreground -mt-2">
        Open teaching rooms — share a join code, gather learners, run modules,
        export the room as portable JSON.
      </p>

      {/* create form */}
      {createOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
          <Card className="py-0 border-primary/25">
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="text-sm font-bold flex items-center gap-2 text-primary">
                <GraduationCap className="size-4" /> Create a classroom
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cr-name">Classroom name</Label>
                  <Input id="cr-name" placeholder="e.g. Grade 9 Physics — Light" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cr-teacher">Your name (teacher)</Label>
                  <Input id="cr-teacher" placeholder="e.g. Meera" value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} maxLength={40} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cr-desc">Description (optional)</Label>
                <Textarea id="cr-desc" placeholder="What will this class cover?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} maxLength={200} />
              </div>
              <div className="space-y-2">
                <Label>Modules</Label>
                <div className="flex flex-wrap gap-2">
                  {MODULE_KINDS.map((m) => {
                    const on = form.modules.includes(m.kind);
                    return (
                      <button
                        key={m.kind}
                        onClick={() =>
                          setForm({
                            ...form,
                            modules: on ? form.modules.filter((k) => k !== m.kind) : [...form.modules, m.kind],
                          })
                        }
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                          on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40",
                        )}
                      >
                        <m.icon className="size-3.5" /> {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Button className="w-full sm:w-auto" disabled={creating} onClick={createRoom}>
                {creating ? "Creating…" : "Create classroom"}
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* join */}
      <Card className="py-0">
        <CardContent className="p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="join-code">Join with a code</Label>
            <Input
              id="join-code"
              placeholder="ABC123"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              className="font-mono tracking-[0.25em] uppercase"
              maxLength={6}
            />
          </div>
          <Button className="gap-2" onClick={joinRoom}>
            <Users className="size-4" /> Join as {myName}
          </Button>
        </CardContent>
      </Card>

      {/* list */}
      {rooms === null || loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-secondary animate-pulse" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <Card className="py-0 border-dashed">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No classrooms yet. Be the first — tap <strong>Teach a class</strong> and share the code.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {rooms.map((room, i) => (
            <motion.button
              key={room.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => setActiveRoom(room)}
              className="w-full text-left"
            >
              <Card className="py-0 hover:border-primary/40 transition-colors">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 font-mono text-sm font-bold text-primary">
                    {room.code.slice(0, 3)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold truncate">{room.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {room.teacherName} · {room.members.length} member{room.members.length === 1 ? "" : "s"}
                      {room.modules.length > 0 && ` · ${room.modules.map((m) => m.title).join(" / ")}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold tracking-widest text-primary">{room.code}</div>
                    <div className="text-[11px] text-muted-foreground">{timeAgo(room.createdAt)}</div>
                  </div>
                </CardContent>
              </Card>
            </motion.button>
          ))}
        </div>
      )}

      <div className="rounded-xl bg-secondary/60 px-4 py-3 text-xs text-muted-foreground flex items-start gap-2">
        <WifiOff className="size-4 shrink-0 mt-0.5 text-primary" />
        Classrooms are live cloud rooms (they need a connection). Your lessons, notes, tests and
        chats remain fully offline-first.
      </div>
    </div>
  );
}
