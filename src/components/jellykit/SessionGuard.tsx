"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const HEARTBEAT_INTERVAL_MS = 60 * 1000;
const LAST_ACTIVE_KEY = "roleloop_last_active";

function isPublicUnauthenticatedPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/recruiter/")
  );
}

function hasStoredSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    localStorage.getItem("sprintforge_user") ||
      localStorage.getItem("sprintforge_institute")
  );
}

async function performIdleLogout() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("sprintforge_user");
  localStorage.removeItem("sprintforge_institute");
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
 * Enforces strict 5-minute inactivity auto-logoff across all authenticated
 * views while keeping active sessions alive via a sliding refresh heartbeat.
 */
export function SessionGuard() {
  const pathname = usePathname();
  const lastActivityRef = useRef<number>(Date.now());
  const loggingOutRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isProtected = !isPublicUnauthenticatedPath(pathname);
    const hasSession = hasStoredSessionHint();
    if (!isProtected && !hasSession) {
      return;
    }

    const storedTsRaw = localStorage.getItem(LAST_ACTIVE_KEY);
    const storedTs = storedTsRaw ? Number(storedTsRaw) : 0;
    const now = Date.now();

    // If user returns after >= 5 minutes away while previously logged in, log out cleanly
    if (storedTs > 0 && now - storedTs >= IDLE_TIMEOUT_MS && hasSession) {
      loggingOutRef.current = true;
      void performIdleLogout();
      return;
    }

    lastActivityRef.current = now;
    if (hasSession) {
      localStorage.setItem(LAST_ACTIVE_KEY, String(now));
    }

    let lastWriteTs = now;
    const recordActivity = () => {
      if (loggingOutRef.current) return;
      const t = Date.now();
      // If browser woke from sleep after >5 min idle, enforce logout instead of silently extending
      if (t - lastActivityRef.current >= IDLE_TIMEOUT_MS && hasStoredSessionHint()) {
        loggingOutRef.current = true;
        void performIdleLogout();
        return;
      }
      lastActivityRef.current = t;
      if (t - lastWriteTs > 5000 && hasStoredSessionHint()) {
        lastWriteTs = t;
        localStorage.setItem(LAST_ACTIVE_KEY, String(t));
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
      "focus",
    ];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        const elapsed = Date.now() - lastActivityRef.current;
        if (elapsed >= IDLE_TIMEOUT_MS && hasStoredSessionHint()) {
          loggingOutRef.current = true;
          void performIdleLogout();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const idleCheckTimer = setInterval(() => {
      if (loggingOutRef.current) return;
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= IDLE_TIMEOUT_MS && (isProtected || hasStoredSessionHint())) {
        loggingOutRef.current = true;
        void performIdleLogout();
      }
    }, 10_000);

    const refreshTimer = setInterval(() => {
      if (loggingOutRef.current) return;
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed < HEARTBEAT_INTERVAL_MS + 5000 && (isProtected || hasStoredSessionHint())) {
        void fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "refresh_session" }),
        })
          .then((r) => {
            if (r.status === 401 && isProtected) {
              loggingOutRef.current = true;
              void performIdleLogout();
            }
          })
          .catch(() => {});
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(idleCheckTimer);
      clearInterval(refreshTimer);
    };
  }, [pathname]);

  return null;
}
