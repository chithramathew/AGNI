// AGNI — sign-in / guest gate (REAL Firebase Authentication + mirror fallback).
// When Firebase is configured (.env NEXT_PUBLIC_FIREBASE_*): email + password
// accounts, Google sign-in, and session lifecycle run on the genuine Firebase
// Auth SDK; the verified ID token is bound to the AGNI session cookie by
// /api/auth/firebase. Without Firebase config, the same UI transparently uses
// the AGNI mirror session (/api/auth). Guests keep the full offline-first
// experience; account features ask to sign in via <AccountGate>.

"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Cpu, Cloud, ShieldCheck, Flame, WifiOff, Loader2, KeyRound } from "lucide-react";
import { useAgniStore } from "@/lib/store";
import {
  agniSignIn,
  agniSendPhoneCode,
  EmailVerificationRequired,
  agniSignInWithGoogle,
  agniSignUp,
  authMode,
  type AuthMode,
} from "@/lib/firebase-auth";

function ModeBadge() {
  // NEXT_PUBLIC_* env values are statically inlined, so authMode() is
  // identical during SSR and hydration — safe as a lazy initial state.
  const [mode] = useState<AuthMode>(authMode);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        mode === "firebase"
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "border-zinc-500/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-300"
      }`}
      title={
        mode === "firebase"
          ? "Real Firebase Authentication — passwords, Google sign-in and verified ID tokens."
          : "AGNI mirror session (no Firebase config in this environment). Fill NEXT_PUBLIC_FIREBASE_* in .env for real Firebase Auth."
      }
    >
      <ShieldCheck className="size-3" />
      {mode === "firebase" ? "Firebase Auth" : "Mirror session"}
    </span>
  );
}

/** Shared sign-in fields + handlers for both the full-screen gate and inline gates. */
function useAuthFlow() {
  const setUser = useAgniStore((s) => s.setUser);
  const [mode] = useState<AuthMode>(authMode);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit(e: React.FormEvent, opts: { email: string; name: string; intent: "signin" | "signup" }) {
    e.preventDefault();
    setLoading(true);
    try {
      const useFirebase = mode === "firebase";
      const firebasePassword = useFirebase ? password : undefined;
      if (firebasePassword !== undefined && firebasePassword.length < 6) {
        toast.error("Password too short — use at least 6 characters.");
        return;
      }
      const d =
        opts.intent === "signup"
          ? await agniSignUp({ name: opts.name, email: opts.email, password: firebasePassword })
          : await agniSignIn({ name: opts.name, email: opts.email, password: firebasePassword });
      await setUser(d);
      toast.success(`Welcome, ${d.name}!`);
    } catch (err) {
      if (err instanceof EmailVerificationRequired) toast.info(err.message);
      else toast.error(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setLoading(false);
    }
  }

  async function google() {
    setGoogleLoading(true);
    try {
      const d = await agniSignInWithGoogle();
      await setUser(d);
      toast.success(`Welcome, ${d.name}!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
    } finally {
      setGoogleLoading(false);
    }
  }

  return { setUser, mode, password, setPassword, loading, googleLoading, submit, google };
}

function PhoneSignIn() {
  const id = useId();
  const challenge = useRef<HTMLDivElement>(null);
  const setUser = useAgniStore((state) => state.setUser);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState<Awaited<ReturnType<typeof agniSendPhoneCode>> | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !challenge.current) return;
    setBusy(true);
    try {
      if (confirmCode) {
        await setUser(await confirmCode(code.trim()));
      } else {
        const confirm = await agniSendPhoneCode(phone.trim(), challenge.current);
        setConfirmCode(() => confirm);
      }
    } catch (error) {
      const authError = (error as { code?: string }).code;
      const message = authError === "auth/invalid-verification-code"
        ? "The code is incorrect. Check the SMS and try again."
        : authError === "auth/code-expired"
          ? "The code expired. Request a new code."
          : authError
            ? "Phone sign-in could not complete. Try again later."
            : error instanceof Error ? error.message : "Phone sign-in failed.";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer text-sm font-semibold">Continue with phone</summary>
      <form onSubmit={submit} className="mt-3 space-y-2">
        <Label htmlFor={id}> {confirmCode ? "SMS verification code" : "Phone number with country code"}</Label>
        {confirmCode ? (
          <Input key="code" id={id} value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required />
        ) : (
          <Input key="phone" id={id} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="+91…" required />
        )}
        <div ref={challenge} />
        <Button type="submit" variant="outline" disabled={busy} className="w-full">
          {confirmCode ? "Verify code" : "Send SMS code"}
        </Button>
        {confirmCode && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => { setConfirmCode(null); setCode(""); }}>
            Request a new code
          </Button>
        )}
      </form>
    </details>
  );
}

/** The full-screen sign-in / guest choice (pre-onboarding gate). */
export function SignIn() {
  const setGuestMode = useAgniStore((s) => s.setGuestMode);
  const [name, setName] = useState("Agni Learner");
  const [email, setEmail] = useState("learner@agni.app");
  const { mode, password, setPassword, loading, googleLoading, submit, google } = useAuthFlow();

  return (
    <div className="min-h-dvh bg-background relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[60vh] agni-glow" />
      <div className="relative mx-auto flex min-h-dvh max-w-6xl flex-col items-center justify-center gap-10 px-6 py-12 lg:flex-row lg:gap-20">
        {/* Pitch column */}
        <div className="max-w-xl space-y-6 text-center lg:text-left">
          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <span className="relative size-12 rounded-2xl overflow-hidden agni-fire-ring">
              <Image src="/assets/agni-logo.png" alt="AGNI" fill className="object-cover" sizes="48px" priority />
            </span>
            <span className="text-3xl font-black agni-gradient-text">AGNI</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            The free AI learning platform that runs{" "}
            <span className="agni-flame-text">on-device first</span>.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Powered by <strong>Firebase AI Logic</strong> hybrid inference — short prompts run
            on-device with Gemini Nano, longer ones go to the cloud Gemini model. Every answer
            is labelled with the engine that served it. No silent degradation, ever.
          </p>
          <div className="grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
            {[
              { icon: Cpu, label: "On-device Gemini Nano" },
              { icon: Cloud, label: "Cloud Gemini fallback" },
              { icon: ShieldCheck, label: "App Check protected" },
              { icon: Flame, label: "Free & open source" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="rounded-xl border bg-card p-3">
                <Icon className="mb-2 size-4 text-primary" />
                <p className="text-xs font-semibold leading-snug">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Sign-in card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-sm"
        >
          <Card className="agni-fire-ring border-border/70 bg-card/90 backdrop-blur">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold">Start learning free</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {mode === "firebase"
                      ? "Secured by Firebase Authentication — your email + password, verified ID tokens and Google sign-in."
                      : "Instant mirror account — XP, streaks, notes and classrooms sync to your signed-in devices."}
                  </p>
                </div>
                <ModeBadge />
              </div>
              <form
                onSubmit={(e) => submit(e, { email, name, intent: "signin" })}
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="agni-name" className="text-xs font-semibold">Name</Label>
                  <Input id="agni-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Your name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="agni-email" className="text-xs font-semibold">Email</Label>
                  <Input id="agni-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} placeholder="you@example.com" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="agni-password" className="text-xs font-semibold">
                    Password {mode === "mirror" && <span className="font-normal text-muted-foreground">(optional in mirror mode)</span>}
                  </Label>
                  <Input
                    id="agni-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required={mode === "firebase"}
                    minLength={mode === "firebase" ? 6 : undefined}
                    maxLength={128}
                    placeholder={mode === "firebase" ? "At least 6 characters" : "Not needed — optional"}
                    autoComplete="current-password"
                  />
                </div>
                <Button type="submit" className="w-full font-bold" disabled={loading}>
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <Flame className="size-4" />}
                  {loading ? "Igniting…" : "Enter AGNI"}
                </Button>
                {mode === "firebase" && (
                  <Button type="button" variant="ghost" disabled={loading} className="w-full" onClick={(event) => {
                    if (event.currentTarget.form?.reportValidity()) void submit(event, { email, name, intent: "signup" });
                  }}>
                    Create email account
                  </Button>
                )}
              </form>
              {mode === "firebase" && (
                <>
                  <div className="relative py-1 text-center">
                    <span className="relative z-10 bg-card px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      or
                    </span>
                    <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full font-semibold"
                    onClick={google}
                    disabled={googleLoading}
                  >
                    {googleLoading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                    Continue with Google
                  </Button>
                  <PhoneSignIn />
                </>
              )}
              <div className="relative py-1 text-center">
                <span className="relative z-10 bg-card px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  or
                </span>
                <span className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden />
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full font-semibold"
                onClick={() => {
                  setGuestMode(true);
                  toast.info("Guest mode — offline-first. Sign in any time to unlock cloud features.");
                }}
              >
                <WifiOff className="size-4" />
                Continue as guest (offline-first)
              </Button>
              <p className="text-[10px] leading-snug text-muted-foreground">
                Guests keep the full offline library, tutor, flashcards and studio. Notes,
                Classroom, Quiz Arena, Progress and Profile need a free account.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

/** Inline gate for account-only views when browsing as a guest. */
export function AccountGate({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const user = useAgniStore((s) => s.user);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const { mode, password, setPassword, loading, googleLoading, submit, google } = useAuthFlow();

  if (user) return <>{children}</>;

  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="border-border/70">
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-red-600">
            <Flame className="size-6 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {description ??
                "This feature saves your work to your free AGNI account so it follows you across devices."}
            </p>
          </div>
          <form
            className="space-y-3 text-left"
            onSubmit={(e) =>
              submit(e, {
                email: email.trim() || "learner@agni.app",
                name: name.trim() || "Agni Learner",
                intent: "signup",
              })
            }
          >
            <div className="space-y-1.5">
              <Label htmlFor="gate-name" className="text-xs font-semibold">Name</Label>
              <Input id="gate-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gate-email" className="text-xs font-semibold">Email</Label>
              <Input id="gate-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" maxLength={200} required={mode === "firebase"} />
            </div>
            {mode === "firebase" && (
              <div className="space-y-1.5">
                <Label htmlFor="gate-password" className="text-xs font-semibold">Password</Label>
                <Input
                  id="gate-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  maxLength={128}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                />
              </div>
            )}
            <Button type="submit" className="w-full font-bold" disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Flame className="size-4" />}
              {loading ? "Igniting…" : "Create free account"}
            </Button>
            {mode === "firebase" && (
              <Button type="button" variant="ghost" disabled={loading} className="w-full" onClick={(event) => {
                if (event.currentTarget.form?.reportValidity()) void submit(event, { email, name, intent: "signin" });
              }}>
                Sign in with email
              </Button>
            )}
            <p className="text-center text-[10px] text-muted-foreground">
              {mode === "firebase"
                ? "Secured by Firebase Authentication — passwords and Google sign-in."
                : "Instant mirror account. Add NEXT_PUBLIC_FIREBASE_* to .env for real Firebase Auth + Google sign-in."}
            </p>
            {mode === "firebase" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full font-semibold"
                onClick={google}
                disabled={googleLoading}
              >
                {googleLoading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                Continue with Google
              </Button>
            )}
          </form>
          {mode === "firebase" && <PhoneSignIn />}
        </CardContent>
      </Card>
    </div>
  );
}
