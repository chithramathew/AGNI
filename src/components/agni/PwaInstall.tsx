// AGNI — PWA install prompt + service worker registration.
// Ported from the Firebase AI Logic build; registers /sw.js (app-shell cache,
// never /api/*) and surfaces Chrome's install prompt as a dismissible card.

"use client";

import { useEffect, useState } from "react";
import { X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Register the service worker (best-effort; errors are swallowed).
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => void 0);
    }
    const mq = window.matchMedia("(display-mode: standalone)");
    const applyMode = () =>
      setInstalled(mq.matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    // defer the initial read to a media-query callback (subscribing, not
    // calling setState synchronously inside the effect body)
    applyMode();
    mq.addEventListener("change", applyMode);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      mq.removeEventListener("change", applyMode);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || dismissed || !deferred) return null;

  return (
    <div className="fixed bottom-20 right-4 z-50 lg:bottom-6">
      <div className="flex items-center gap-3 rounded-xl border bg-card p-3 pr-2 shadow-lg agni-fire-ring">
        <div className="text-xs">
          <p className="font-bold">Install AGNI</p>
          <p className="text-muted-foreground">as a desktop app — works offline</p>
        </div>
        <Button
          size="sm"
          className="font-bold"
          onClick={async () => {
            await deferred.prompt();
            const choice = await deferred.userChoice;
            if (choice.outcome === "accepted") setInstalled(true);
            setDeferred(null);
          }}
        >
          <Download className="size-3.5" /> Install
        </Button>
        <button
          className="text-muted-foreground hover:text-foreground"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install prompt"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
