export const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes strict inactivity logoff AFTER login

export function isPublicUnauthenticatedPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/about" ||
    pathname === "/security" ||
    pathname === "/help" ||
    pathname === "/press" ||
    pathname === "/contact" ||
    pathname === "/pricing" ||
    pathname === "/reset-password" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/recruiter/")
  );
}

/**
 * Pure idle-timeout rule: ONLY triggers when the user has a confirmed active login
 * AND has performed zero interaction for >= 5 minutes. Public browsing while signed out
 * NEVER triggers session expiry.
 */
export function shouldTriggerIdleLogout(params: {
  serverAuthenticated: boolean;
  nowMs: number;
  lastActivityMs: number;
  idleTimeoutMs?: number;
}): boolean {
  if (!params.serverAuthenticated) return false;
  if (!Number.isFinite(params.lastActivityMs) || params.lastActivityMs <= 0) {
    return false;
  }
  const limit = params.idleTimeoutMs ?? IDLE_TIMEOUT_MS;
  return params.nowMs - params.lastActivityMs >= limit;
}
