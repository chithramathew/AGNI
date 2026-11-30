// AGNI — first-run onboarding: profile → personalization → ignite.

"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, ArrowRight, ArrowLeft, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAgniStore } from "@/lib/store";
import { GRADE_BANDS, READING_LEVELS, TEACHING_STYLES, TONES } from "@/lib/ai/education";

const GRADES = ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "College"];
const TRACKS = ["School", "JEE Foundation", "Coding", "All of it"];

export function Onboarding() {
  const { setOnboarded, setProfile, setPrefs, prefs } = useAgniStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [gradeLabel, setGradeLabel] = useState("Class 8");
  const [track, setTrack] = useState("School");

  const steps = ["You", "Your tutor", "Ignite"];
  const canNext = step === 0 ? name.trim().length >= 2 : true;

  const finish = () => {
    setProfile({ name: name.trim(), gradeLabel, track });
    setOnboarded(true);
    // request persistent storage up front so the offline lesson cache
    // survives browser disk-pressure cleanup.
    try {
      void navigator.storage?.persist?.();
    } catch {
      /* unsupported — ignore */
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="flex items-center gap-3 px-6 pt-8 pb-4 max-w-lg mx-auto w-full">
        <div className="relative size-11 rounded-xl overflow-hidden agni-fire-ring">
          <Image src="/assets/agni-logo.png" alt="AGNI logo" fill className="object-cover" sizes="44px" />
        </div>
        <div>
          <div className="text-xl font-extrabold agni-gradient-text leading-none">AGNI</div>
          <div className="text-xs text-muted-foreground">offline-first learning</div>
        </div>
      </header>

      <div className="w-full max-w-lg mx-auto px-6 flex-1 flex flex-col">
        <div className="flex items-center gap-2 mb-2">
          {steps.map((s, i) => (
            <div key={s} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-secondary"}`}
              />
              <div className={`mt-1.5 text-[11px] font-medium ${i === step ? "text-primary" : "text-muted-foreground"}`}>
                {s}
              </div>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25 }}
            className="flex-1 py-6"
          >
            {step === 0 && (
              <div className="space-y-5">
                <div className="relative h-40 rounded-2xl overflow-hidden bg-secondary">
                  <Image
                    src="/assets/ill-hightech.png"
                    alt="Students learning with technology"
                    fill
                    className="object-cover object-top"
                    sizes="(max-width: 512px) 100vw, 512px"
                    priority
                  />
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight">
                    Light your <span className="agni-gradient-text">fire for learning</span>
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    AGNI works fully offline, syncs when you&apos;re back online, and tutors you with AI.
                  </p>
                </div>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">What should we call you?</Label>
                    <Input
                      id="name"
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={30}
                      autoFocus
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Class</Label>
                      <Select value={gradeLabel} onValueChange={setGradeLabel}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {GRADES.map((g) => (
                            <SelectItem key={g} value={g}>{g}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Focus</Label>
                      <Select value={track} onValueChange={setTrack}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {TRACKS.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
                    <Sparkles className="size-6 text-primary" /> Tune your AI tutor
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Your AGNI tutor adapts how it teaches — tuned to how you learn best.
                    You can change this anytime.
                  </p>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Reading level</Label>
                    <Select value={prefs.readingLevel} onValueChange={(v) => setPrefs({ readingLevel: v as typeof prefs.readingLevel })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(READING_LEVELS).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label} — {v.wpm}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Target grade band</Label>
                    <Select value={prefs.grade} onValueChange={(v) => setPrefs({ grade: v as typeof prefs.grade })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(GRADE_BANDS).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Teaching style</Label>
                    <Select value={prefs.teachingStyle} onValueChange={(v) => setPrefs({ teachingStyle: v as typeof prefs.teachingStyle })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(TEACHING_STYLES).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Tone</Label>
                    <Select value={prefs.tone} onValueChange={(v) => setPrefs({ tone: v as typeof prefs.tone })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(TONES).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="h-full flex flex-col items-center justify-center text-center gap-5 py-8">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15 }}
                  className="relative size-36 rounded-3xl overflow-hidden agni-fire-ring"
                >
                  <Image src="/assets/agni-logo.png" alt="AGNI flame" fill className="object-cover" sizes="144px" />
                </motion.div>
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">
                    Welcome, <span className="agni-gradient-text">{name.trim() || "learner"}</span>
                  </h1>
                  <p className="text-sm text-muted-foreground mt-2 max-w-xs mx-auto">
                    Lessons, quizzes and your AI tutor are cached on this device.
                    Learn on a mountain, a train, anywhere — AGNI keeps the fire lit offline.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 text-xs">
                  {["Works offline", "Hybrid-Firebase sync", "+3/−1 test marking", "Open source"].map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 font-medium">
                      <Check className="size-3 text-primary" /> {t}
                    </span>
                  ))}
                </div>
                <Progress value={100} className="w-40 h-1" />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center gap-3 pb-10 pt-2">
          {step > 0 && (
            <Button variant="outline" size="lg" onClick={() => setStep(step - 1)}>
              <ArrowLeft className="size-4" /> Back
            </Button>
          )}
          {step < 2 ? (
            <Button size="lg" className="flex-1" disabled={!canNext} onClick={() => setStep(step + 1)}>
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button size="lg" className="flex-1 text-base" onClick={finish}>
              <Flame className="size-5" /> Ignite learning
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
