"use client";

import * as React from "react";
import { Flame, Sparkles, Cpu, Cloud, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useAgniStore, type AgniUser } from "@/lib/store";
import { toast } from "sonner";
import { AgniLogo } from "./model-badge";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const user = useAgniStore((s) => s.user);
  const hydrated = useAgniStore((s) => s.hydrated);
  const [bootstrapped, setBootstrapped] = React.useState(false);

  // On first client mount, check the server cookie session.
  React.useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/auth");
        const d = (await r.json()) as { user: AgniUser | null };
        if (d.user) useAgniStore.getState().setUser(d.user);
      } catch {
        /* ignore */
      } finally {
        setBootstrapped(true);
      }
    })();
  }, []);

  if (!hydrated || !bootstrapped) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="relative grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white shadow-xl shadow-orange-500/30">
            <Flame className="h-6 w-6" />
          </div>
          <p className="text-sm text-muted-foreground">Igniting AGNI…</p>
        </div>
      </div>
    );
  }

  if (!user) return <SignIn />;
  return <>{children}</>;
}

function SignIn() {
  const [email, setEmail] = React.useState("learner@agni.app");
  const [name, setName] = React.useState("Agni Learner");
  const [loading, setLoading] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      const d = (await r.json()) as AgniUser & { error?: string };
      if (d.error) {
        toast.error(d.error);
        return;
      }
      useAgniStore.getState().setUser(d);
      toast.success(`Welcome, ${d.name}!`);
    } catch {
      toast.error("Could not sign in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-background">
      <div className="agni-glow absolute inset-0 -z-10" />
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center gap-10 px-6 py-12 lg:flex-row lg:gap-16">
        {/* Left — pitch */}
        <div className="flex-1 space-y-6">
          <AgniLogo className="text-2xl" />
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            Your free AI tutor that runs{" "}
            <span className="agni-flame-text">on-device first</span>.
          </h1>
          <p className="max-w-xl text-muted-foreground">
            AGNI is a hybrid learning companion built on{" "}
            <span className="font-medium text-foreground">Firebase AI Logic</span>.
            Short prompts run privately on-device with Gemini Nano; long documents and
            complex reasoning fall back to the cloud automatically. Private, fast, and
            always-on — even offline.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Feature icon={<Cpu className="h-4 w-4" />} label="On-device" />
            <Feature icon={<Cloud className="h-4 w-4" />} label="Cloud fallback" />
            <Feature icon={<ShieldCheck className="h-4 w-4" />} label="App Check" />
            <Feature icon={<Zap className="h-4 w-4" />} label="Free forever" />
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            #BuildHybridAI · Web (Chrome) + ready for Android & iOS
          </div>
        </div>

        {/* Right — auth */}
        <Card className="w-full max-w-sm border-border/60 bg-card/80 backdrop-blur">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold">Start learning free</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              No password. We create your account instantly.
            </p>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 text-white hover:opacity-90"
                disabled={loading}
              >
                {loading ? "Igniting…" : "Enter AGNI"}
              </Button>
            </form>
            <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
              By entering you agree to a free, open-source demo account. Data stays on
              this device&apos;s local database (Firestore-shaped).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Feature({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/60 px-3 py-2 text-sm">
      <span className="text-primary">{icon}</span>
      <span className="font-medium">{label}</span>
    </div>
  );
}
