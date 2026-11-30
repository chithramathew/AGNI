"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAgniStore } from "@/lib/store";
import { getOnDeviceCapabilities } from "@/lib/hybrid-ai";
import { firebaseConfigured, activateFirebaseRemoteConfig } from "@/lib/firebase-app";
import { syncEngine } from "@/lib/offline/sync";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [qc] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      })
  );

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      // Surface whether the real Firebase AI Logic SDK is configured.
      useAgniStore.getState().setFirebaseReady(firebaseConfigured);

      // Start the offline-first engine (IndexedDB hydration + outbox sync).
      syncEngine.start();

      // Remote Config: real Firebase SDK first (fetch+activate), then the
      // server mirror as fallback — offline-safe local defaults either way.
      let applied = false;
      try {
        const rc = await activateFirebaseRemoteConfig();
        if (rc && !cancelled) {
          useAgniStore.getState().setRemoteConfig(rc as never);
          applied = true;
        }
      } catch {
        /* fall through to server mirror */
      }
      if (!applied) {
        try {
          const r = await fetch("/api/remote-config");
          const d = (await r.json()) as Record<string, unknown>;
          if (!cancelled) useAgniStore.getState().setRemoteConfig(d as never);
        } catch {
          /* offline-safe defaults remain */
        }
      }

      // Probe on-device model availability (for the dashboard status pill).
      try {
        const caps = await getOnDeviceCapabilities();
        if (!cancelled)
          useAgniStore.getState().setOnDeviceCaps({
            available: caps.available,
            availability: caps.availability,
            probedAt: Date.now(),
          });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
