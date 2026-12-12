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

const GATE_SAFETY_TIMEOUT_MS = 8000;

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
      className="card p-5 w-56 flex flex-col items-center gap-3.5"
      style={{ boxShadow: "var(--sh)" }}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
        <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
      </span>
      <div className="h-2.5 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
        <div className="screen-loader-progress" />
      </div>
      <span className="sr-only">{label}</span>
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

  const gateSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (navSafetyTimerRef.current) {
      clearTimeout(navSafetyTimerRef.current);
      navSafetyTimerRef.current = null;
    }
    if (gateSafetyTimerRef.current) {
      clearTimeout(gateSafetyTimerRef.current);
      gateSafetyTimerRef.current = null;
    }
  }, []);

  const startLoadCycle = useCallback(
    (label?: string) => {
      clearTimers();
      setNavigatingHold(true);
      if (label) {
        setOverrideLabel(label);
      }
      // Failsafe only if a clicked route does not transition or register gates
      navSafetyTimerRef.current = setTimeout(() => {
        setNavigatingHold(false);
        setOverrideLabel(undefined);
      }, 2500);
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

  // Route arrival clears navigation hold immediately; loader stays visible strictly while page gates load
  useEffect(() => {
    if (pathname === trackedPath) return;
    setTrackedPath(pathname);
    setNavigatingHold(false);
    setOverrideLabel(undefined);
    if (navSafetyTimerRef.current) {
      clearTimeout(navSafetyTimerRef.current);
      navSafetyTimerRef.current = null;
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

  const showOverlay = shouldHoldOpen;

  return (
    <ScreenLoaderContext.Provider value={ctxValue}>
      <Suspense fallback={null}>
        <RouteHistoryTracker />
      </Suspense>
      <SessionGuard />
      <div aria-busy={shouldHoldOpen}>{children}</div>
      {shouldHoldOpen && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 z-[120] h-[3px] pointer-events-none overflow-hidden bg-transparent"
        >
          <div className="screen-loader-progress" />
        </div>
      )}
      {showOverlay && (
        <div
          role="status"
          aria-live="polite"
          aria-label={activeLabel}
          className="fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop pointer-events-none opacity-100 scale-100"
        >
          <ScreenLoaderCard label={activeLabel} />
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
