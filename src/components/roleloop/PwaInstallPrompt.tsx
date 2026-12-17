"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const PWA_INSTALL_TRIGGER_EVENT = "roleloop:trigger-pwa-install";

const DISMISS_STORAGE_KEY = "roleloop_pwa_prompt_dismissed_at";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [platformMode, setPlatformMode] = useState<"android" | "ios" | null>(null);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const ua = window.navigator.userAgent || "";
    const isIos =
      /iPhone|iPad|iPod/i.test(ua) ||
      (/Macintosh/i.test(ua) && (window.navigator.maxTouchPoints ?? 0) > 1);
    const isAndroid = /Android/i.test(ua);
    const isDesktopOs = /Windows NT|Win32|Win64|WOW64|X11|Linux x86_64|CrOS/i.test(ua);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      deferredPromptRef.current = promptEv;
      setDeferredPrompt(promptEv);
      if (isAndroid) {
        setPlatformMode("android");
        setVisible(true);
      }
    };

    const onInstalled = () => {
      setVisible(false);
      deferredPromptRef.current = null;
      setDeferredPrompt(null);
    };

    const onManualTrigger = () => {
      if (deferredPromptRef.current) {
        void deferredPromptRef.current.prompt().catch(() => {
          setPlatformMode(isIos ? "ios" : "android");
          setVisible(true);
        });
        return;
      }
      setPlatformMode(isIos ? "ios" : "android");
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener(PWA_INSTALL_TRIGGER_EVENT, onManualTrigger);

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    let dismissedRecently = false;
    try {
      const dismissedRaw = localStorage.getItem(DISMISS_STORAGE_KEY);
      const dismissedAt = dismissedRaw ? Number(dismissedRaw) : 0;
      if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        dismissedRecently = true;
      }
    } catch {
      // ignore storage errors
    }

    let fallbackTimer: number | null = null;
    if (!standalone && !dismissedRecently && (isAndroid || isIos) && !(isDesktopOs && !isAndroid && !isIos)) {
      if (isIos) {
        fallbackTimer = window.setTimeout(() => {
          setPlatformMode("ios");
          setVisible(true);
        }, 1500);
      } else if (isAndroid) {
        fallbackTimer = window.setTimeout(() => {
          setPlatformMode((prev) => prev ?? "android");
          setVisible(true);
        }, 2200);
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(PWA_INSTALL_TRIGGER_EVENT, onManualTrigger);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, []);

  function dismissPrompt() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setVisible(false);
        setDeferredPrompt(null);
      }
    } finally {
      setInstalling(false);
    }
  }

  if (!visible || !platformMode) return null;

  return (
    <aside
      role="region"
      aria-label="Install RoleLoop Mobile App"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:w-[360px] z-[85] print:hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-lg)]"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
            <Smartphone className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-black text-[var(--ink)] leading-tight">
              Get the RoleLoop Mobile App
            </p>
            {platformMode === "ios" ? (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                Tap <Share className="inline h-3 w-3 mx-0.5 text-[var(--accent)]" />{" "}
                <strong>Share</strong> in Safari, then choose{" "}
                <strong>Add to Home Screen</strong> to use RoleLoop as an app.
              </p>
            ) : deferredPrompt ? (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                Install RoleLoop directly onto your Android home screen for full-screen mobile use.
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                Open Chrome menu (⋮) and tap <strong>Install app</strong> /{" "}
                <strong>Add to Home screen</strong> for instant app mode.
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={dismissPrompt}
          aria-label="Dismiss install app banner"
          className="shrink-0 rounded-[var(--r-sm)] p-1 text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {platformMode === "android" && deferredPrompt && (
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissPrompt}
            className="rounded-[var(--r-sm)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--ink-3)] hover:text-[var(--ink)]"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            disabled={installing}
            className="press inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] px-3 py-1.5 text-[11px] font-black text-[#111] shadow-[2px_2px_0_var(--ink)]"
          >
            <Download className="h-3.5 w-3.5" />
            {installing ? "Installing..." : "Install App"}
          </button>
        </div>
      )}
    </aside>
  );
}
