// AGNI — persisted learner profile & app state (zustand + localStorage).
// Merged edition: offline-first profile (agni:profile) + online-first account
// state (user, remote config mirror, on-device caps, Firebase readiness).

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setActiveAccountScope } from "@/lib/offline/localdb";
import { TutorPrefs } from "@/lib/types";

/** The four Studio AI modes — mirrored from lib/hybrid-ai.ts. */
export type AIMode = "local" | "hybrid" | "cloud-first" | "cloud";

/** Signed-in account (Firebase Auth mirror — see /api/auth). */
export interface AgniUser {
  id: string;
  firebaseUid?: string | null;
  email: string;
  name: string;
  streak: number;
  xp: number;
  role: string;
}

/** Remote Config mirror (client copy of the server values). */
export interface RemoteConfigState {
  onDeviceEnabled: boolean;
  onDeviceCharBudget: number;
  cloudModel: string;
  quizQuestionsPerQuiz: number;
  summarizeThreshold: number;
  streakBoostXp: number;
  dailyGoalSessions: number;
}

export interface OnDeviceCaps {
  available: boolean;
  availability: string;
  probedAt: number | null;
}

interface AgniState {
  // ── offline-first profile (persisted) ──
  onboarded: boolean;
  name: string;
  gradeLabel: string; // e.g. "Class 8"
  track: string; // preferred track
  prefs: TutorPrefs;
  streakDates: string[];
  lastLessonId: string | null;
  /** Studio AI routing mode (Local only / Hybrid / Cloud first / Cloud). */
  aiMode: AIMode;
  /** Explicit user opt-in before tutor chat history can sync to cloud storage. */
  cloudChatSync: boolean;
  /** Explicit user opt-in for grounded cloud funding research. */
  fundingOptIn: boolean;
  /** Guest mode: use AGNI with the offline-first device identity only. */
  guestMode: boolean;

  // ── online-first account state (session-scoped, not persisted) ──
  user: AgniUser | null;
  hydrated: boolean;
  /** True when the real Firebase AI Logic SDK is configured (NEXT_PUBLIC_FIREBASE_*). */
  firebaseReady: boolean;
  remoteConfig: RemoteConfigState;
  onDeviceCaps: OnDeviceCaps;
  lastSource: "on-device" | "cloud" | null;
  lastLatency: number | null;
  lastFallbackReason: string | null;

  // ── actions ──
  setOnboarded: (v: boolean) => void;
  setProfile: (p: { name?: string; gradeLabel?: string; track?: string }) => void;
  setPrefs: (p: Partial<TutorPrefs>) => void;
  markActivity: () => void;
  setLastLesson: (id: string | null) => void;
  setAiMode: (m: AIMode) => void;
  setCloudChatSync: (v: boolean) => void;
  setFundingOptIn: (v: boolean) => void;
  setGuestMode: (v: boolean) => void;
  setUser: (u: AgniUser | null) => Promise<void>;
  setHydrated: (v: boolean) => void;
  setFirebaseReady: (v: boolean) => void;
  setRemoteConfig: (rc: Partial<RemoteConfigState>) => void;
  setOnDeviceCaps: (c: OnDeviceCaps) => void;
  recordRun: (r: { source: "on-device" | "cloud"; latencyMs: number; fallbackReason?: string }) => void;
}

export const DEFAULT_PREFS: TutorPrefs = {
  readingLevel: "intermediate",
  grade: "merit",
  teachingStyle: "guided-discovery",
  tone: "encouraging",
};

const DEFAULT_REMOTE_CONFIG: RemoteConfigState = {
  onDeviceEnabled: true,
  onDeviceCharBudget: 4000,
  cloudModel: "gemini-cloud",
  quizQuestionsPerQuiz: 5,
  summarizeThreshold: 3000,
  streakBoostXp: 15,
  dailyGoalSessions: 3,
};

export const useAgniStore = create<AgniState>()(
  persist(
    (set) => ({
      onboarded: false,
      name: "",
      gradeLabel: "",
      track: "",
      prefs: DEFAULT_PREFS,
      streakDates: [],
      lastLessonId: null,
      aiMode: "hybrid",
      cloudChatSync: false,
      fundingOptIn: false,
      guestMode: false,

      user: null,
      hydrated: false,
      firebaseReady: false,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      onDeviceCaps: { available: false, availability: "unavailable", probedAt: null },
      lastSource: null,
      lastLatency: null,
      lastFallbackReason: null,

      setOnboarded: (v) => set({ onboarded: v }),
      setProfile: (p) => set(p),
      setPrefs: (p) => set((s) => ({ prefs: { ...s.prefs, ...p } })),
      markActivity: () =>
        set((s) => {
          const today = new Date().toISOString().slice(0, 10);
          return s.streakDates.includes(today)
            ? s
            : { streakDates: [...s.streakDates, today].slice(-400) };
        }),
      setLastLesson: (id) => set({ lastLessonId: id }),
      setAiMode: (m) => set({ aiMode: m }),
      setCloudChatSync: (v) => set({ cloudChatSync: v }),
      setFundingOptIn: (v) => set({ fundingOptIn: v }),
      setGuestMode: (v) => set({ guestMode: v }),
      setUser: async (u) => {
        const ready = setActiveAccountScope(u?.id);
        set({ user: u, ...(u ? { guestMode: false } : {}) });
        await ready;
      },
      setHydrated: (v) => set({ hydrated: v }),
      setFirebaseReady: (v) => set({ firebaseReady: v }),
      setRemoteConfig: (rc) => set((s) => ({ remoteConfig: { ...s.remoteConfig, ...rc } })),
      setOnDeviceCaps: (c) => set({ onDeviceCaps: c }),
      recordRun: (r) =>
        set({
          lastSource: r.source,
          lastLatency: r.latencyMs,
          lastFallbackReason: r.fallbackReason ?? null,
        }),
    }),
    {
      name: "agni:profile",
      // Persist the offline-first profile only; account state is bootstrapped
      // from GET /api/auth + remote-config each session.
      partialize: (s) => ({
        onboarded: s.onboarded,
        name: s.name,
        gradeLabel: s.gradeLabel,
        track: s.track,
        prefs: s.prefs,
        streakDates: s.streakDates,
        lastLessonId: s.lastLessonId,
        aiMode: s.aiMode,
        cloudChatSync: s.cloudChatSync,
        fundingOptIn: s.fundingOptIn,
        guestMode: s.guestMode,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
