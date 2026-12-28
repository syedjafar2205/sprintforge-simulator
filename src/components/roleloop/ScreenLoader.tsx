"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { RouteHistoryTracker } from "./BackButton";
import { SessionGuard } from "./SessionGuard";

const GATE_SAFETY_TIMEOUT_MS = 1500;
const PROGRESS_BAR_DELAY_MS = 180;

export function shouldResetPendingGatesOnRouteChange(args: {
  nextPathname: string;
  prevTrackedPath: string;
  nextRouteKey: string;
  prevTrackedRouteKey: string;
}): boolean {
  return (
    args.nextRouteKey !== args.prevTrackedRouteKey &&
    args.nextPathname === "/" &&
    args.prevTrackedPath === "/"
  );
}

export function shouldDisplayLoaderOverlay(args: {
  pathChangedThisRender: boolean;
  hasPendingGates: boolean;
  navigatingHold: boolean;
}): boolean {
  return args.pathChangedThisRender || args.hasPendingGates || args.navigatingHold;
}

interface PendingGate {
  label?: string;
}

interface ScreenLoaderContextValue {
  triggerScreenLoad: (label?: string) => void;
  setGateState: (id: string, ready: boolean, label?: string) => void;
  removeGate: (id: string) => void;
}

const ScreenLoaderContext = createContext<ScreenLoaderContextValue | null>(null);

export function ScreenLoaderCard({
  label = "Loading screen...",
}: {
  label?: string;
}) {
  return (
    <div
      className="rounded-2xl border border-[#4F46E5]/20 bg-[var(--surface)]/95 backdrop-blur-md p-6 w-64 flex flex-col items-center gap-4 shadow-[0_20px_50px_rgba(27,27,75,0.18)]"
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#4F46E5]/20"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#4F46E5] border-r-[#6366F1] animate-spin motion-reduce:animate-none"
        />
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#1B1B4B] to-[#4F46E5] text-white shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        </span>
      </div>
      <div className="w-full space-y-2 text-center">
        <p className="text-xs font-bold tracking-tight text-[var(--ink)] truncate">
          {label}
        </p>
        <div className="h-1.5 w-full rounded-full bg-[#4F46E5]/15 overflow-hidden">
          <div className="screen-loader-progress rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ScreenLoaderProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const [trackedPath, setTrackedPath] = useState(pathname);
  const [trackedRouteKey, setTrackedRouteKey] = useState(routeKey);
  const [navigatingHold, setNavigatingHold] = useState(false);
  const [overrideLabel, setOverrideLabel] = useState<string | undefined>(undefined);
  const [pendingGates, setPendingGates] = useState<Record<string, PendingGate>>({});

  const [showProgressBar, setShowProgressBar] = useState(false);

  const gateSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delayBarTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (navSafetyTimerRef.current) {
      clearTimeout(navSafetyTimerRef.current);
      navSafetyTimerRef.current = null;
    }
    if (gateSafetyTimerRef.current) {
      clearTimeout(gateSafetyTimerRef.current);
      gateSafetyTimerRef.current = null;
    }
    if (delayBarTimerRef.current) {
      clearTimeout(delayBarTimerRef.current);
      delayBarTimerRef.current = null;
    }
  }, []);

  const startLoadCycle = useCallback(
    (label?: string) => {
      clearTimers();
      setNavigatingHold(true);
      if (label) {
        setOverrideLabel(label);
      }
      // Subtle top bar only appears if navigation takes longer than 180ms (zero flash on fast taps)
      delayBarTimerRef.current = setTimeout(() => {
        setShowProgressBar(true);
      }, PROGRESS_BAR_DELAY_MS);
      navSafetyTimerRef.current = setTimeout(() => {
        setNavigatingHold(false);
        setShowProgressBar(false);
        setOverrideLabel(undefined);
      }, 900);
      gateSafetyTimerRef.current = setTimeout(() => {
        setPendingGates({});
      }, GATE_SAFETY_TIMEOUT_MS);
    },
    [clearTimers]
  );

  useEffect(() => {
    gateSafetyTimerRef.current = setTimeout(() => {
      setPendingGates({});
    }, GATE_SAFETY_TIMEOUT_MS);

    return () => clearTimers();
  }, [clearTimers]);

  // Clear stale blockers only on same-page (/) query param transitions, never on route navigation into Lobby
  useEffect(() => {
    if (routeKey !== trackedRouteKey) {
      const shouldReset = shouldResetPendingGatesOnRouteChange({
        nextPathname: pathname,
        prevTrackedPath: trackedPath,
        nextRouteKey: routeKey,
        prevTrackedRouteKey: trackedRouteKey,
      });
      setTrackedRouteKey(routeKey);
      if (shouldReset) {
        setNavigatingHold(false);
        setPendingGates({});
      }
    }
  }, [routeKey, trackedRouteKey, pathname, trackedPath]);

  // Route arrival clears navigation hold & progress bar immediately — zero full-screen curtain
  useEffect(() => {
    if (pathname === trackedPath) return;
    setTrackedPath(pathname);
    setNavigatingHold(false);
    setShowProgressBar(false);
    setOverrideLabel(undefined);
    if (navSafetyTimerRef.current) {
      clearTimeout(navSafetyTimerRef.current);
      navSafetyTimerRef.current = null;
    }
    if (delayBarTimerRef.current) {
      clearTimeout(delayBarTimerRef.current);
      delayBarTimerRef.current = null;
    }
  }, [pathname, trackedPath]);

  const setGateState = useCallback(
    (id: string, ready: boolean, label?: string) => {
      setPendingGates((prev) => {
        if (ready) {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        }
        const existing = prev[id];
        if (existing && existing.label === label) return prev;
        return { ...prev, [id]: { label } };
      });
      if (!ready && gateSafetyTimerRef.current === null) {
        gateSafetyTimerRef.current = setTimeout(() => {
          setPendingGates({});
          gateSafetyTimerRef.current = null;
        }, GATE_SAFETY_TIMEOUT_MS);
      }
    },
    []
  );

  const removeGate = useCallback((id: string) => {
    setPendingGates((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const pathChangedThisRender = trackedPath !== pathname;
  const gateEntries = Object.values(pendingGates);
  const hasPendingGates = gateEntries.length > 0;
  const shouldHoldOpen = shouldDisplayLoaderOverlay({
    pathChangedThisRender,
    hasPendingGates,
    navigatingHold,
  });

  const activeLabel =
    gateEntries.find((g) => Boolean(g.label))?.label ??
    overrideLabel ??
    "Loading your RoleLoop screen...";

  const ctxValue = useMemo<ScreenLoaderContextValue>(
    () => ({
      triggerScreenLoad: startLoadCycle,
      setGateState,
      removeGate,
    }),
    [startLoadCycle, setGateState, removeGate]
  );

  // Instant, flicker-free navigation: NEVER block the screen with a full-page blur overlay.
  // Only show a subtle 2px top progress bar if a transition genuinely takes >180ms.
  const showTopBar = showProgressBar && shouldHoldOpen;
  void activeLabel;

  return (
    <ScreenLoaderContext.Provider value={ctxValue}>
      <Suspense fallback={null}>
        <RouteHistoryTracker />
      </Suspense>
      <SessionGuard />
      <div>{children}</div>
      {showTopBar && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-[120] h-[2px] pointer-events-none overflow-hidden bg-transparent"
        >
          <div className="screen-loader-progress" />
        </div>
      )}
    </ScreenLoaderContext.Provider>
  );
}

export function useScreenReady(isReady: boolean, label?: string) {
  const ctx = useContext(ScreenLoaderContext);
  const id = useId();
  const setGateState = ctx?.setGateState;
  const removeGate = ctx?.removeGate;

  useEffect(() => {
    if (!setGateState) return;
    setGateState(id, isReady, label);
  }, [setGateState, id, isReady, label]);

  useEffect(() => {
    return () => {
      removeGate?.(id);
    };
  }, [removeGate, id]);
}

export function useScreenTransition() {
  const ctx = useContext(ScreenLoaderContext);
  return {
    triggerScreenLoad: ctx?.triggerScreenLoad ?? (() => {}),
    setGateState: ctx?.setGateState ?? (() => {}),
    removeGate: ctx?.removeGate ?? (() => {}),
  };
}
