"use client";

import * as React from "react";
import {
  Trash2,
  Save,
  Download,
  Eraser,
  PencilLine,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { collection } from "@/lib/offline/localdb";

const COLORS = ["#f97316", "#fbbf24", "#ef4444", "#22c55e", "#3b82f6", "#a855f7", "#ffffff"];

interface Board {
  id: string;
  name: string;
  dataUrl: string;
  savedAt: number;
}

export function WhiteboardView() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const last = React.useRef<{ x: number; y: number } | null>(null);

  const [color, setColor] = React.useState("#f97316");
  const [size, setSize] = React.useState(3);
  const [eraser, setEraser] = React.useState(false);
  const [boards, setBoards] = React.useState<Board[]>([]);
  const [name, setName] = React.useState("");

  const loadBoards = React.useCallback(() => {
    try {
      const raw = localStorage.getItem("agni-boards");
      if (raw) setBoards(JSON.parse(raw) as Board[]);
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    loadBoards();
    // init canvas dark bg
    const c = canvasRef.current;
    if (c) {
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0a0704";
        ctx.fillRect(0, 0, c.width, c.height);
      }
    }
  }, [loadBoards]);

  function persist(list: Board[]) {
    localStorage.setItem("agni-boards", JSON.stringify(list));
    setBoards(list);
  }

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    drawing.current = true;
    last.current = pos(e);
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const p = pos(e);
    ctx.strokeStyle = eraser ? "#0a0704" : color;
    ctx.lineWidth = eraser ? size * 4 : size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current!.x, last.current!.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  }

  function end() {
    drawing.current = false;
    last.current = null;
  }

  function clearCanvas() {
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#0a0704";
    ctx.fillRect(0, 0, c.width, c.height);
  }

  function saveBoard() {
    const c = canvasRef.current!;
    const dataUrl = c.toDataURL("image/png");
    const board: Board = {
      id: crypto.randomUUID(),
      name: name.trim() || `Board ${boards.length + 1}`,
      dataUrl,
      savedAt: Date.now(),
    };
    persist([board, ...boards]);
    setName("");
    // Offline-first: enqueue board METADATA to the outbox (content stays local —
    // same privacy model as AGNI's chat). SyncEngine flushes it to /api/sync.
    void collection("whiteboards").set<{ id: string; name: string; savedAt: number }>(
      board.id,
      { name: board.name, savedAt: board.savedAt }
    );
    // +XP via progress log (Whiteboard Wiz badge trigger)
    fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "lesson",
        title: `Saved whiteboard: ${board.name}`,
        detail: "canvas",
        modelSource: "cloud",
      }),
    }).catch(() => {});
    toast.success("Board saved!", { description: "+XP · Whiteboard Wiz badge" });
  }

  function loadBoard(b: Board) {
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#0a0704";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
    };
    img.src = b.dataUrl;
    toast.success(`Loaded: ${b.name}`);
  }

  function deleteBoard(id: string) {
    persist(boards.filter((b) => b.id !== id));
  }

  function downloadPng() {
    const c = canvasRef.current!;
    const a = document.createElement("a");
    a.download = `${name || "agni-board"}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">Whiteboard</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setColor(c);
                    setEraser(false);
                  }}
                  className={cn(
                    "h-6 w-6 rounded-full border-2",
                    color === c && !eraser ? "border-white" : "border-transparent"
                  )}
                  style={{ background: c }}
                  title={c}
                />
              ))}
            </div>
            <Button
              variant={eraser ? "default" : "outline"}
              size="sm"
              className="h-8"
              onClick={() => setEraser((e) => !e)}
            >
              <Eraser className="mr-1 h-3.5 w-3.5" /> Eraser
            </Button>
            <div className="flex items-center gap-1.5">
              <Label className="text-xs">Size</Label>
              <input
                type="range"
                min={1}
                max={20}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="w-20 accent-primary"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <canvas
            ref={canvasRef}
            width={800}
            height={480}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            className="w-full touch-none rounded-lg border border-border/60"
            style={{ background: "#0a0704", cursor: "crosshair" }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Board name…"
              className="max-w-[200px]"
            />
            <Button onClick={saveBoard} size="sm" className="bg-gradient-to-r from-amber-500 to-orange-600 text-white">
              <Save className="mr-1 h-3.5 w-3.5" /> Save
            </Button>
            <Button onClick={downloadPng} size="sm" variant="outline">
              <Download className="mr-1 h-3.5 w-3.5" /> PNG
            </Button>
            <Button onClick={clearCanvas} size="sm" variant="ghost">
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Saved boards</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {boards.length === 0 && (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No saved boards yet. Draw and hit Save.
            </p>
          )}
          <div className="max-h-[460px] space-y-2 overflow-y-auto agni-scroll">
            {boards.map((b) => (
              <div key={b.id} className="rounded-lg border border-border/60 bg-card/40 p-2">
                <img src={b.dataUrl} alt={b.name} className="mb-1.5 w-full rounded" />
                <div className="flex items-center justify-between">
                  <span className="truncate text-xs font-medium">{b.name}</span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="h-6 px-1.5 text-xs" onClick={() => loadBoard(b)}>
                      Load
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 px-1.5 text-xs text-destructive" onClick={() => deleteBoard(b.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
