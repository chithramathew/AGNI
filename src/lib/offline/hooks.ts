// AGNI — React bindings for the offline-first layer.
// Uses useSyncExternalStore over the local engine's version counters, so
// subscription snapshots are referentially stable and hydration-safe.

"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { collection, colVersion } from "./localdb";
import { syncEngine } from "./sync";
import { SyncStatus } from "@/lib/types";

const noopSubscribe = () => () => {};

/** True only on the client, after hydration (SSR-safe mounted gate). */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Live sync status (online, pending outbox, last sync/pull). */
export function useSyncStatus(): SyncStatus & { flushNow: () => void; pullNow: () => void } {
  const subscribe = useCallback(
    (cb: () => void) => syncEngine.subscribe(cb),
    [],
  );
  // server snapshot: online, idle (components using this render client-only)
  const version = useSyncExternalStore(
    subscribe,
    () => syncEngine.version,
    () => 0,
  );
  const status = useMemo(() => syncEngine.status(), [version]);

  const flushNow = useCallback(() => {
    void syncEngine.flush();
  }, []);
  const pullNow = useCallback(() => {
    void syncEngine.pull();
  }, []);

  return { ...status, flushNow, pullNow };
}

/** onSnapshot-style live query over a local collection. */
export function useCollection<T extends { id: string }>(col: string): T[] {
  const subscribe = useCallback((cb: () => void) => collection<T>(col).subscribe(cb), [col]);
  const version = useSyncExternalStore(
    subscribe,
    () => colVersion(col),
    () => 0,
  );
  return useMemo(() => collection<T>(col).get(), [col, version]);
}

/** Live single-document subscription. */
export function useDoc<T extends { id: string }>(col: string, id: string | null): T | null {
  const subscribe = useCallback((cb: () => void) => collection<T>(col).subscribe(cb), [col]);
  const version = useSyncExternalStore(
    subscribe,
    () => colVersion(col),
    () => 0,
  );
  return useMemo(
    () => (id ? collection<T>(col).getDoc(id) : null),
    [col, id, version],
  );
}

/** Streak of consecutive active days (local-first, offline-safe). */
export function computeStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const day = 86400000;
  const set = new Set(dates);
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - day).toISOString().slice(0, 10);
  if (!set.has(today) && !set.has(yesterday)) return 0;
  let cursor = set.has(today) ? today : yesterday;
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = new Date(new Date(cursor).getTime() - day).toISOString().slice(0, 10);
  }
  return streak;
}

// re-export for convenience
export { useState };
