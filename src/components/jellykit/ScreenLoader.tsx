"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";

const MIN_LOADER_DURATION_MS = 2200;
const SAFETY_TIMEOUT_MS = 10000;
const EXIT_TRANSITION_MS = 220;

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
  label = "Preparing your RoleLoop screen...",
  sublabel = "Syncing encrypted session & role permissions",
}: {
  label?: string;
  sublabel?: string;
}) {
  return (
    <div
      className="card p-6 sm:p-7 max-w-sm w-full space-y-4"
      style={{ boxShadow: "var(--sh-lg)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="mark text-xs font-black px-2 py-0.5">ROLELOOP</span>
          <span className="label text-[10px]">100 PROJECTS</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)] px-2 py-0.5 text-[10px] font-black text-[#111]">
          <ShieldCheck className="h-3 w-3" />
          AES-256
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111]">
          <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold tracking-tight text-[var(--ink)]">
            {label}
          </p>
          <p className="text-[11px] font-semibold text-[var(--ink-2)] mt-0.5">
            {sublabel}
          </p>
        </div>
      </div>

      <div className="h-2.5 w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] overflow-hidden">
        <div className="screen-loader-progress" />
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
  const [trackedPath, setTrackedPath] = useState(pathname);
  const [cycleId, setCycleId] = useState(0);
  const [minHoldActive, setMinHoldActive] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [mountedOverlay, setMountedOverlay] = useState(true);
  const [overrideLabel, setOverrideLabel] = useState<string | undefined>(undefined);
  const [pendingGates, setPendingGates] = useState<Record<string, PendingGate>>({});

  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCycleStartRef = useRef<number>(Date.now());

  const clearTimers = useCallback(() => {
    if (minTimerRef.current) {
      clearTimeout(minTimerRef.current);
      minTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const startLoadCycle = useCallback(
    (label?: string) => {
      clearTimers();
      lastCycleStartRef.current = Date.now();
      setMinHoldActive(true);
      setExiting(false);
      setMountedOverlay(true);
      if (label) setOverrideLabel(label);
      setCycleId((c) => c + 1);

      minTimerRef.current = setTimeout(() => {
        setMinHoldActive(false);
      }, MIN_LOADER_DURATION_MS);

      safetyTimerRef.current = setTimeout(() => {
        setMinHoldActive(false);
        setPendingGates({});
      }, SAFETY_TIMEOUT_MS);
    },
    [clearTimers]
  );

  // Initial mount load cycle
  useEffect(() => {
    minTimerRef.current = setTimeout(() => {
      setMinHoldActive(false);
    }, MIN_LOADER_DURATION_MS);

    safetyTimerRef.current = setTimeout(() => {
      setMinHoldActive(false);
      setPendingGates({});
    }, SAFETY_TIMEOUT_MS);

    return () => clearTimers();
  }, [clearTimers]);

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
      setMountedOverlay(true);
      setExiting(false);
      return;
    }

    setExiting(true);
    exitTimerRef.current = setTimeout(() => {
      setMountedOverlay(false);
      setExiting(false);
      setOverrideLabel(undefined);
    }, EXIT_TRANSITION_MS);
  }, [shouldHoldOpen]);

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

  const showOverlay = shouldHoldOpen || mountedOverlay;

  return (
    <ScreenLoaderContext.Provider value={ctxValue}>
      <div aria-busy={shouldHoldOpen}>{children}</div>
      {showOverlay && (
        <div
          key={cycleId}
          role="status"
          aria-live="polite"
          className={`fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop ${
            exiting && !shouldHoldOpen
              ? "opacity-0 scale-[0.985] pointer-events-none"
              : "opacity-100 scale-100 pointer-events-auto"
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
  };
}
