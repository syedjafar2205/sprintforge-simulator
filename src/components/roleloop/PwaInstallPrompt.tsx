"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Download, Monitor, Share, Smartphone, X } from "lucide-react";
import {
  checkPwaInstalledAsync,
  isPwaInstalledSync,
  markPwaInstalled,
} from "../../lib/pwa-install-state";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const PWA_INSTALL_TRIGGER_EVENT = "roleloop:trigger-pwa-install";

const DISMISS_STORAGE_KEY = "roleloop_pwa_prompt_dismissed_permanent";

function detectClientPlatform() {
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && (window.navigator.maxTouchPoints ?? 0) > 1);
  const isAndroid = /Android/i.test(ua);
  const isDesktopOs = /Windows NT|Win32|Win64|WOW64|X11|Linux x86_64|CrOS/i.test(ua);
  return { isIos, isAndroid, isDesktopOs };
}

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [platformMode, setPlatformMode] = useState<"android" | "ios" | "desktop" | "installed" | null>(null);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Register Service Worker & install listeners strictly once on mount (never re-run on route switches)
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const { isIos, isAndroid } = detectClientPlatform();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      deferredPromptRef.current = promptEv;
      setDeferredPrompt(promptEv);
      let alreadyDismissed = false;
      try {
        alreadyDismissed =
          localStorage.getItem(DISMISS_STORAGE_KEY) === "1" ||
          Boolean(localStorage.getItem("roleloop_pwa_prompt_dismissed_at"));
      } catch {
        // ignore storage errors
      }
      if (isAndroid && window.location.pathname === "/" && !alreadyDismissed) {
        setPlatformMode("android");
        setVisible(true);
      }
    };

    const onInstalled = () => {
      setVisible(false);
      deferredPromptRef.current = null;
      setDeferredPrompt(null);
      markPwaInstalled();
    };

    const onManualTrigger = () => {
      if (isPwaInstalledSync()) {
        setPlatformMode("installed");
        setVisible(true);
        return;
      }
      if (deferredPromptRef.current) {
        void deferredPromptRef.current.prompt().catch(() => {
          setPlatformMode(isIos ? "ios" : isAndroid ? "android" : "desktop");
          setVisible(true);
        });
        return;
      }
      setPlatformMode(isIos ? "ios" : isAndroid ? "android" : "desktop");
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener(PWA_INSTALL_TRIGGER_EVENT, onManualTrigger);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(PWA_INSTALL_TRIGGER_EVENT, onManualTrigger);
    };
  }, []);

  // Auto-show install card strictly on the Launch page (/) for non-installed mobile visitors who haven't dismissed it
  useEffect(() => {
    if (typeof window === "undefined" || pathname !== "/") return;

    const { isIos, isAndroid, isDesktopOs } = detectClientPlatform();
    const standalone = isPwaInstalledSync();

    let dismissedPermanently = false;
    try {
      dismissedPermanently =
        localStorage.getItem(DISMISS_STORAGE_KEY) === "1" ||
        Boolean(localStorage.getItem("roleloop_pwa_prompt_dismissed_at"));
    } catch {
      // ignore storage errors
    }

    if (
      standalone ||
      dismissedPermanently ||
      (!isAndroid && !isIos) ||
      (isDesktopOs && !isAndroid && !isIos)
    ) {
      return;
    }

    let cancelled = false;
    let fallbackTimer: number | null = null;
    void checkPwaInstalledAsync().then((alreadyInstalled) => {
      if (cancelled || alreadyInstalled) return;
      fallbackTimer = window.setTimeout(
        () => {
          if (isIos) {
            setPlatformMode("ios");
          } else {
            setPlatformMode((prev) => prev ?? "android");
          }
          setVisible(true);
        },
        isIos ? 1500 : 2200
      );
    });

    return () => {
      cancelled = true;
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [pathname]);

  function dismissPrompt() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, "1");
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
        markPwaInstalled();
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
            {platformMode === "installed" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : platformMode === "desktop" ? (
              <Monitor className="h-4 w-4" />
            ) : (
              <Smartphone className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-black text-[var(--ink)] leading-tight">
              {platformMode === "installed"
                ? "App Already Installed ✓"
                : platformMode === "desktop"
                  ? "Install RoleLoop Desktop App"
                  : "Get the RoleLoop Mobile App"}
            </p>
            {platformMode === "installed" ? (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                RoleLoop is already installed on your device. Launch it anytime from your Home Screen.
              </p>
            ) : platformMode === "ios" ? (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                Tap <Share className="inline h-3 w-3 mx-0.5 text-[var(--accent)]" />{" "}
                <strong>Share</strong> in Safari, then choose{" "}
                <strong>Add to Home Screen</strong> to use RoleLoop as an app.
              </p>
            ) : platformMode === "desktop" ? (
              <p className="text-[11px] font-semibold text-[var(--ink-2)] leading-snug">
                Click the <strong>Install</strong> icon in your Chrome/Edge address bar (or Safari{" "}
                <strong>File → Add to Dock</strong>) to launch RoleLoop as a desktop app.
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
          className="shrink-0 inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-[var(--r-sm)] text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {deferredPrompt && (
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissPrompt}
            className="min-h-[36px] rounded-[var(--r-sm)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            disabled={installing}
            className="press min-h-[36px] inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--acid)] px-3.5 py-1.5 text-[11px] font-black text-[#111] shadow-[2px_2px_0_var(--ink)] cursor-pointer disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {installing ? "Installing..." : "Install App"}
          </button>
        </div>
      )}
    </aside>
  );
}
