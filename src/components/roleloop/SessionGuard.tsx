"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  IDLE_HEARTBEAT_INTERVAL_MS,
  IDLE_TIMEOUT_MS,
  isPublicUnauthenticatedPath,
  shouldTriggerIdleLogout,
} from "../../domain/session-idle";
import { clearAllClientSessionData } from "@/lib/client-logout-cleanup";

export { IDLE_TIMEOUT_MS, shouldTriggerIdleLogout };
export const SESSION_AUTH_EVENT = "roleloop:auth-changed";
export const SESSION_INVALIDATED_EVENT = "roleloop:session-invalidated";
export const SESSION_ACTIVITY_EVENT = "roleloop:session-activity";

/**
 * Signals active hands-free session engagement (e.g., speaking/listening with Loop Guru
 * or a live AI interview) so the 5-minute idle timer and server cookie stay alive.
 */
export function notifyVoiceSessionActivity(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_ACTIVITY_EVENT));
}

const HEARTBEAT_INTERVAL_MS = IDLE_HEARTBEAT_INTERVAL_MS;
const LAST_ACTIVE_KEY = "roleloop_last_active";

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
  clearAllClientSessionData();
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
 * Enforces strict 5-minute inactivity auto-logoff ONLY for confirmed logged-in users.
 * Active scrolling, mouse movement, typing, or navigation on the Launch Page or inside
 * any workspace immediately resets the 5-minute timer and extends the session cookie.
 */
export function SessionGuard() {
  const pathname = usePathname();
  const [authVersion, setAuthVersion] = useState(0);
  const lastActivityRef = useRef<number>(Date.now());
  const lastServerRefreshRef = useRef<number>(Date.now());
  const serverAuthenticatedRef = useRef<boolean>(false);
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
    let cancelled = false;
    const hasLocalSessionHint = Boolean(
      localStorage.getItem("roleloop_user") || localStorage.getItem("roleloop_institute")
    );
    // Preserve responsiveness during fast client-side route transitions while /api/auth confirms in background
    serverAuthenticatedRef.current =
      hasLocalSessionHint && !isPublicUnauthenticatedPath(pathname);

    const getLatestSharedActivityTs = (): number => {
      return Math.max(lastActivityRef.current, readStoredActiveTs());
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

    let refreshInFlight = false;
    const triggerServerRefresh = (activityTs: number) => {
      if (loggingOutRef.current || refreshInFlight || !serverAuthenticatedRef.current) return;
      refreshInFlight = true;
      lastServerRefreshRef.current = activityTs;
      void fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh_session" }),
      })
        .then((r) => {
          if (r.status === 401 && serverAuthenticatedRef.current) {
            loggingOutRef.current = true;
            void performIdleLogout();
          }
        })
        .catch(() => {})
        .finally(() => {
          refreshInFlight = false;
        });
    };

    let lastWriteTs = Date.now();
    let lastMouseTs = 0;

    // Any real user activity ALWAYS extends active session instead of expiring mid-action!
    const handleUserActivity = (ev?: Event) => {
      const win = window as Window & { __roleloopIdleDialogOpen?: boolean };
      if (win.__roleloopIdleDialogOpen) return;
      if (loggingOutRef.current || !serverAuthenticatedRef.current) return;
      const t = Date.now();
      if (ev?.type === "mousemove") {
        if (t - lastMouseTs < 1500) return;
        lastMouseTs = t;
      }

      lastActivityRef.current = t;
      const isContinuous =
        ev?.type === "mousemove" || ev?.type === "scroll" || ev?.type === "wheel";
      if (!isContinuous || t - lastWriteTs >= 1500) {
        lastWriteTs = t;
        localStorage.setItem(LAST_ACTIVE_KEY, String(t));
      }

      if (t - lastServerRefreshRef.current >= HEARTBEAT_INTERVAL_MS) {
        triggerServerRefresh(t);
      }
    };

    let lastFocusVerifyTs = 0;
    const onVisibility = () => {
      const win = window as Window & {
        __roleloopIdlePopupManaged?: boolean;
        __roleloopIdleDialogOpen?: boolean;
      };
      if (win.__roleloopIdleDialogOpen) return;
      if (document.visibilityState === "visible" && serverAuthenticatedRef.current) {
        const t = Date.now();
        if (
          !win.__roleloopIdlePopupManaged &&
          shouldTriggerIdleLogout({
            serverAuthenticated: true,
            nowMs: t,
            lastActivityMs: getLatestSharedActivityTs(),
          })
        ) {
          loggingOutRef.current = true;
          void performIdleLogout();
          return;
        }
        lastActivityRef.current = t;
        localStorage.setItem(LAST_ACTIVE_KEY, String(t));
        if (t - lastFocusVerifyTs >= 15_000) {
          lastFocusVerifyTs = t;
          void fetch("/api/auth", { cache: "no-store" })
            .then(async (r) => {
              if (!r.ok) return null;
              return (await r.json()) as { authenticated?: boolean };
            })
            .then((d) => {
              if (!d || cancelled || !serverAuthenticatedRef.current) return;
              if (d.authenticated === false) {
                serverAuthenticatedRef.current = false;
                clearAllClientSessionData();
                window.dispatchEvent(new Event(SESSION_INVALIDATED_EVENT));
              }
            })
            .catch(() => {});
        }
        if (t - lastServerRefreshRef.current >= HEARTBEAT_INTERVAL_MS) {
          triggerServerRefresh(t);
        }
      }
    };
    const onWindowFocus = () => {
      onVisibility();
    };

    for (const ev of windowEvents) {
      window.addEventListener(ev, handleUserActivity, { passive: true });
    }
    window.addEventListener("scroll", handleUserActivity, {
      passive: true,
      capture: true,
    });
    window.addEventListener("focus", onWindowFocus);
    window.addEventListener(SESSION_ACTIVITY_EVENT, handleUserActivity);
    document.addEventListener("visibilitychange", onVisibility);

    // Confirm real server auth first so signed-out visitors on "/" never hit stale localStorage logouts
    void fetch("/api/auth", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { authenticated?: boolean };
      })
      .then((authData) => {
        if (!authData || cancelled) return;
        const authed = Boolean(authData.authenticated);
        serverAuthenticatedRef.current = authed;
        if (!authed) {
          localStorage.removeItem(LAST_ACTIVE_KEY);
          if (isPublicUnauthenticatedPath(window.location.pathname)) {
            localStorage.removeItem("roleloop_user");
            localStorage.removeItem("roleloop_institute");
          }
          return;
        }
        const now = Date.now();
        lastActivityRef.current = now;
        lastServerRefreshRef.current = now;
        localStorage.setItem(LAST_ACTIVE_KEY, String(now));
      })
      .catch(() => {
        // Ignore transient offline probe
      });

    // Enforce 5-minute INACTIVITY logoff ONLY while logged in with 0 activity
    const idleCheckTimer = setInterval(() => {
      const win = window as Window & { __roleloopIdlePopupManaged?: boolean };
      if (win.__roleloopIdlePopupManaged) return;
      if (loggingOutRef.current || !serverAuthenticatedRef.current) return;
      if (
        shouldTriggerIdleLogout({
          serverAuthenticated: true,
          nowMs: Date.now(),
          lastActivityMs: getLatestSharedActivityTs(),
        })
      ) {
        loggingOutRef.current = true;
        void performIdleLogout();
      }
    }, 10_000);

    // Sliding cookie renewal ONLY when real user activity occurred since last server refresh
    const refreshTimer = setInterval(() => {
      if (loggingOutRef.current || !serverAuthenticatedRef.current) return;
      const t = Date.now();
      const latestShared = getLatestSharedActivityTs();
      if (
        t - latestShared < IDLE_TIMEOUT_MS &&
        latestShared > lastServerRefreshRef.current
      ) {
        triggerServerRefresh(t);
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      cancelled = true;
      for (const ev of windowEvents) {
        window.removeEventListener(ev, handleUserActivity);
      }
      window.removeEventListener("scroll", handleUserActivity, {
        capture: true,
      });
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener(SESSION_ACTIVITY_EVENT, handleUserActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(idleCheckTimer);
      clearInterval(refreshTimer);
    };
  }, [authVersion]);

  return null;
}
