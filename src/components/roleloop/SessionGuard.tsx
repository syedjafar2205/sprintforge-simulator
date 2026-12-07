"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes strict inactivity logoff
export const SESSION_AUTH_EVENT = "roleloop:auth-changed";

const HEARTBEAT_INTERVAL_MS = 45 * 1000;
const LAST_ACTIVE_KEY = "roleloop_last_active";

function isPublicUnauthenticatedPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/reset-password" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/recruiter/")
  );
}

function hasStoredSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    localStorage.getItem("roleloop_user") ||
      localStorage.getItem("roleloop_institute")
  );
}

function readStoredActiveTs(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(LAST_ACTIVE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

async function performIdleLogout() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("roleloop_user");
  localStorage.removeItem("roleloop_institute");
  localStorage.removeItem(LAST_ACTIVE_KEY);
  try {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
  } catch {
    // Best-effort clear
  }
  window.location.href = "/?session=expired";
}

/**
 * Enforces strict 5-minute inactivity auto-logoff across all tabs & authenticated views,
 * while extending active sessions cleanly whenever the user interacts, scrolls, types,
 * or navigates.
 */
export function SessionGuard() {
  const pathname = usePathname();
  const [authVersion, setAuthVersion] = useState(0);
  const lastActivityRef = useRef<number>(Date.now());
  const lastServerRefreshRef = useRef<number>(Date.now());
  const loggingOutRef = useRef(false);

  // Re-arm immediately when login/logout occurs on the same route (e.g. Lobby "/")
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onAuthChanged = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      lastServerRefreshRef.current = now;
      loggingOutRef.current = false;
      setAuthVersion((v) => v + 1);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "roleloop_user" || e.key === "roleloop_institute") {
        onAuthChanged();
      } else if (e.key === LAST_ACTIVE_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityRef.current) {
          lastActivityRef.current = ts;
        }
      }
    };
    window.addEventListener(SESSION_AUTH_EVENT, onAuthChanged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, onAuthChanged);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isProtected = !isPublicUnauthenticatedPath(pathname);
    const hasSession = hasStoredSessionHint();
    if (!isProtected && !hasSession) {
      return;
    }

    const getLatestSharedActivityTs = (): number => {
      return Math.max(lastActivityRef.current, readStoredActiveTs());
    };

    const storedTs = readStoredActiveTs();
    const now = Date.now();

    // Only log out if ALL tabs were genuinely idle for >= 5 minutes while signed in
    if (storedTs > 0 && now - storedTs >= IDLE_TIMEOUT_MS && hasSession) {
      loggingOutRef.current = true;
      void performIdleLogout();
      return;
    }

    lastActivityRef.current = now;
    lastServerRefreshRef.current = now;
    if (hasSession) {
      localStorage.setItem(LAST_ACTIVE_KEY, String(now));
    }

    let refreshInFlight = false;
    const triggerServerRefresh = (activityTs: number) => {
      if (loggingOutRef.current || refreshInFlight) return;
      refreshInFlight = true;
      lastServerRefreshRef.current = activityTs;
      void fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh_session" }),
      })
        .then((r) => {
          if (r.status === 401 && (isProtected || hasStoredSessionHint())) {
            loggingOutRef.current = true;
            void performIdleLogout();
          }
        })
        .catch(() => {})
        .finally(() => {
          refreshInFlight = false;
        });
    };

    let lastWriteTs = now;
    let lastMouseTs = 0;

    const handleUserActivity = (ev?: Event) => {
      if (loggingOutRef.current) return;
      const t = Date.now();
      if (ev?.type === "mousemove") {
        if (t - lastMouseTs < 2000) return;
        lastMouseTs = t;
      }

      const latestShared = getLatestSharedActivityTs();
      if (latestShared > 0 && t - latestShared >= IDLE_TIMEOUT_MS && hasStoredSessionHint()) {
        loggingOutRef.current = true;
        void performIdleLogout();
        return;
      }

      lastActivityRef.current = t;
      const isContinuous =
        ev?.type === "mousemove" || ev?.type === "scroll" || ev?.type === "wheel";
      if (hasStoredSessionHint() && (!isContinuous || t - lastWriteTs >= 2000)) {
        lastWriteTs = t;
        localStorage.setItem(LAST_ACTIVE_KEY, String(t));
      }

      // Immediately extend server cookie on active usage (throttled to every 45s)
      if (
        (isProtected || hasStoredSessionHint()) &&
        t - lastServerRefreshRef.current >= HEARTBEAT_INTERVAL_MS
      ) {
        triggerServerRefresh(t);
      }
    };

    const windowEvents: Array<keyof WindowEventMap> = [
      "pointerdown",
      "mousemove",
      "keydown",
      "input",
      "change",
      "wheel",
      "touchstart",
      "focus",
    ];
    for (const ev of windowEvents) {
      window.addEventListener(ev, handleUserActivity, { passive: true });
    }
    // Capture scroll inside nested scrollable areas (IDE, sidebar, visual canvas)
    window.addEventListener("scroll", handleUserActivity, {
      passive: true,
      capture: true,
    });

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        const t = Date.now();
        const elapsed = t - getLatestSharedActivityTs();
        if (elapsed >= IDLE_TIMEOUT_MS && (isProtected || hasStoredSessionHint())) {
          loggingOutRef.current = true;
          void performIdleLogout();
          return;
        }
        // Returning before 5 min counts as active; refresh cookie if > 45s old
        if (
          (isProtected || hasStoredSessionHint()) &&
          t - lastServerRefreshRef.current >= HEARTBEAT_INTERVAL_MS
        ) {
          lastActivityRef.current = t;
          localStorage.setItem(LAST_ACTIVE_KEY, String(t));
          triggerServerRefresh(t);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Strictly enforce 5-minute INACTIVITY logoff every 10s
    const idleCheckTimer = setInterval(() => {
      if (loggingOutRef.current) return;
      const elapsed = Date.now() - getLatestSharedActivityTs();
      if (elapsed >= IDLE_TIMEOUT_MS && (isProtected || hasStoredSessionHint())) {
        loggingOutRef.current = true;
        void performIdleLogout();
      }
    }, 10_000);

    // Sliding cookie renewal ONLY when real user activity occurred since last server refresh
    const refreshTimer = setInterval(() => {
      if (loggingOutRef.current) return;
      const t = Date.now();
      const latestShared = getLatestSharedActivityTs();
      const elapsedIdle = t - latestShared;
      if (
        elapsedIdle < IDLE_TIMEOUT_MS &&
        latestShared > lastServerRefreshRef.current &&
        (isProtected || hasStoredSessionHint())
      ) {
        triggerServerRefresh(t);
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      for (const ev of windowEvents) {
        window.removeEventListener(ev, handleUserActivity);
      }
      window.removeEventListener("scroll", handleUserActivity, {
        capture: true,
      });
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(idleCheckTimer);
      clearInterval(refreshTimer);
    };
  }, [pathname, authVersion]);

  return null;
}
