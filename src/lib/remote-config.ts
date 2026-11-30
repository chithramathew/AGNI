// AGNI — Remote Config adapter. Uses the real Firebase Remote Config SDK when
// Firebase is configured, then falls back to the local/server config mirror.

"use client";

import { useEffect, useState } from "react";
import { getMeta, setMeta } from "@/lib/offline/localdb";
import { activateFirebaseRemoteConfig, firebaseConfigured } from "@/lib/firebase-app";

export interface RemoteConfigValues {
  onDeviceEnabled: boolean;
  onDeviceCharBudget: number;
  cloudModel: string;
  quizQuestionsPerQuiz: number;
  summarizeThreshold: number;
  streakBoostXp: number;
  dailyGoalSessions: number;
  /** Operator kill switch for opt-in cloud funding research. */
  fundingResearchEnabled: boolean;
}

export const REMOTE_CONFIG_FALLBACK: RemoteConfigValues = {
  onDeviceEnabled: true,
  onDeviceCharBudget: 4000,
  cloudModel: "gemini-cloud",
  quizQuestionsPerQuiz: 5,
  summarizeThreshold: 3000,
  streakBoostXp: 15,
  dailyGoalSessions: 3,
  fundingResearchEnabled: true,
};

let cached: RemoteConfigValues | null = null;
let inflight: Promise<RemoteConfigValues> | null = null;

/** Get the effective Remote Config (cached → server → fallback). */
export async function getRemoteConfig(): Promise<RemoteConfigValues> {
  if (cached) return cached;
  const local = getMeta<RemoteConfigValues | null>("remoteConfig", null);
  if (local) {
    cached = local;
    // refresh in the background
    void refreshRemoteConfig();
    return local;
  }
  if (!inflight) {
    inflight = refreshRemoteConfig().finally(() => (inflight = null));
  }
  return inflight;
}

async function refreshRemoteConfig(): Promise<RemoteConfigValues> {
  try {
    if (firebaseConfigured) {
      const firebaseValues = await activateFirebaseRemoteConfig();
      if (firebaseValues) {
        const data = { ...REMOTE_CONFIG_FALLBACK, ...firebaseValues } as RemoteConfigValues;
        cached = data;
        setMeta("remoteConfig", data);
        setMeta("remoteConfigFetchedAt", Date.now());
        return data;
      }
    }
    const res = await fetch("/api/remote-config", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as RemoteConfigValues;
      cached = data;
      setMeta("remoteConfig", data);
      setMeta("remoteConfigFetchedAt", Date.now());
      return data;
    }
  } catch {
    /* offline — keep cache/fallback */
  }
  const fallback = cached ?? REMOTE_CONFIG_FALLBACK;
  return fallback;
}

/** Push a config override to the server (Settings panel). */
export async function setRemoteConfigKey(
  key: keyof RemoteConfigValues,
  value: string,
): Promise<boolean> {
  try {
    const res = await fetch("/api/remote-config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) {
      await refreshRemoteConfig();
      return true;
    }
  } catch {
    /* offline */
  }
  return false;
}

/** React hook: remote config + live refresh. */
export function useRemoteConfig(): {
  config: RemoteConfigValues;
  ready: boolean;
  refresh: () => void;
} {
  const [config, setConfig] = useState<RemoteConfigValues>(REMOTE_CONFIG_FALLBACK);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    getRemoteConfig().then((c) => {
      if (alive) {
        setConfig(c);
        setReady(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const refresh = () => {
    void refreshRemoteConfig().then((c) => setConfig({ ...c }));
  };

  return { config, ready, refresh };
}

/* ----------------------------------------------------------------------------
 * App Check (required by Firebase AI Logic) — debug-token flow.
 * ------------------------------------------------------------------------- */

/**
 * Legacy application-API demo guard token. This is NOT a Firebase App Check
 * token and must never be used to authenticate requests to Firebase products.
 * Firebase AI Logic obtains its genuine App Check token from firebase/app-check.
 */
export async function getAppCheckToken(): Promise<string | undefined> {
  try {
    const cached = getMeta<{ token: string; expiresAt: number } | null>("appCheckToken", null);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
    const res = await fetch("/api/app-check", { method: "POST" });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { token: string; expiresAt: number };
    setMeta("appCheckToken", data);
    return data.token;
  } catch {
    return undefined;
  }
}
