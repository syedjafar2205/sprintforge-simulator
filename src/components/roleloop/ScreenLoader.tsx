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

const MIN_LOADER_DURATION_MS = 50;
const OVERLAY_DEBOUNCE_MS = 220;
const SAFETY_TIMEOUT_MS = 2000;
const GATE_SAFETY_TIMEOUT_MS = 12000;
const EXIT_TRANSITION_MS = 100;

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
  const [cycleId, setCycleId] = useState(0);
  const [minHoldActive, setMinHoldActive] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [mountedOverlay, setMountedOverlay] = useState(false);
  const [overrideLabel, setOverrideLabel] = useState<string | undefined>(undefined);
  const [pendingGates, setPendingGates] = useState<Record<string, PendingGate>>({});

  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gateSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCycleStartRef = useRef<number>(Date.now());

  const clearTimers = useCallback(() => {
    if (minTimerRef.current) {
      clearTimeout(minTimerRef.current);
      minTimerRef.current = null;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (gateSafetyTimerRef.current) {
      clearTimeout(gateSafetyTimerRef.current);
      gateSafetyTimerRef.current = null;
    }
  }, []);

  const startLoadCycle = useCallback(
    (label?: string) => {
      clearTimers();
      lastCycleStartRef.current = Date.now();
      setMinHoldActive(true);
      setExiting(false);
      if (label) {
        setOverrideLabel(label);
        setMountedOverlay(true);
      }
      setCycleId((c) => c + 1);

      minTimerRef.current = setTimeout(() => {
        setMinHoldActive(false);
      }, MIN_LOADER_DURATION_MS);

      safetyTimerRef.current = setTimeout(() => {
        setMinHoldActive(false);
      }, SAFETY_TIMEOUT_MS);

      gateSafetyTimerRef.current = setTimeout(() => {
        setPendingGates({});
      }, GATE_SAFETY_TIMEOUT_MS);
    },
    [clearTimers]
  );

  // Initial mount safety cleanup without blocking render with a flash
  useEffect(() => {
    safetyTimerRef.current = setTimeout(() => {
      setMinHoldActive(false);
    }, SAFETY_TIMEOUT_MS);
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
        setMinHoldActive(false);
        setPendingGates({});
      }
    }
  }, [routeKey, trackedRouteKey, pathname, trackedPath]);

  // Trigger whenever the route pathname changes
  useEffect(() => {
    if (pathname === trackedPath) return;
    setTrackedPath(pathname);
    // Avoid double-restarting the 2.2s timer if triggerScreenLoad already started it within 500ms
    const msSinceLast = Date.now() - lastCycleStartRef.current;
    if (msSinceLast > 500) {
      startLoadCycle();
    }
  }, [pathname, trackedPath, startLoadCycle]);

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
  const shouldHoldOpen = pathChangedThisRender || minHoldActive || hasPendingGates;

  useEffect(() => {
    if (shouldHoldOpen) {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      setExiting(false);
      if (!mountedOverlay && !debounceTimerRef.current) {
        debounceTimerRef.current = setTimeout(() => {
          debounceTimerRef.current = null;
          setMountedOverlay(true);
        }, OVERLAY_DEBOUNCE_MS);
      }
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (mountedOverlay) {
      setExiting(true);
      exitTimerRef.current = setTimeout(() => {
        setMountedOverlay(false);
        setExiting(false);
        setOverrideLabel(undefined);
      }, EXIT_TRANSITION_MS);
    } else {
      setExiting(false);
      setOverrideLabel(undefined);
    }
  }, [shouldHoldOpen, mountedOverlay]);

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

  const showOverlay = mountedOverlay;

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
          className={`fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop pointer-events-none ${
            exiting && !shouldHoldOpen
              ? "opacity-0 scale-[0.985]"
              : "opacity-100 scale-100"
          }`}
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
