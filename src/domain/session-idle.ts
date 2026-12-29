export const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes strict inactivity check AFTER login
export const IDLE_WARNING_GRACE_MS = 2 * 60 * 1000; // 2 minutes visible countdown before automatic logout
export const IDLE_HEARTBEAT_INTERVAL_MS = 4 * 60 * 1000; // 4-minute active heartbeat refresh (safely inside 15m cookie TTL)
export const SESSION_COOKIE_TTL_MS = 15 * 60 * 1000; // 15-minute server cookie grace so 5m popup can refresh cleanly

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
    pathname === "/privacy-policy" ||
    pathname === "/refund" ||
    pathname === "/refund-policy" ||
    pathname === "/cookies" ||
    pathname === "/cookie-policy" ||
    pathname === "/terms" ||
    pathname === "/terms-of-service" ||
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

/**
 * Computes remaining milliseconds in the 2-minute warning grace window
 * from the real timestamp when the warning dialog opened (immune to tab throttling).
 */
export function getIdleWarningRemainingMs(params: {
  warningOpenedAtMs: number;
  nowMs: number;
  graceMs?: number;
}): number {
  if (!Number.isFinite(params.warningOpenedAtMs) || params.warningOpenedAtMs <= 0) {
    return params.graceMs ?? IDLE_WARNING_GRACE_MS;
  }
  const grace = params.graceMs ?? IDLE_WARNING_GRACE_MS;
  return Math.max(0, grace - Math.max(0, params.nowMs - params.warningOpenedAtMs));
}

/**
 * Pure auto-logout rule once the 5-minute idle popup is visible:
 * returns true if the user took no action for >= 2 minutes (or phone/laptop slept past it).
 */
export function shouldAutoLogoutFromIdleWarning(params: {
  warningOpenedAtMs: number;
  nowMs: number;
  graceMs?: number;
}): boolean {
  if (!Number.isFinite(params.warningOpenedAtMs) || params.warningOpenedAtMs <= 0) {
    return false;
  }
  return getIdleWarningRemainingMs(params) === 0;
}

/**
 * Formats remaining warning duration as zero-padded `mm:ss`.
 */
export function formatIdleCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
