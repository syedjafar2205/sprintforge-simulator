import { describe, expect, it } from "vitest";
import {
  formatIdleCountdown,
  getIdleWarningRemainingMs,
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_GRACE_MS,
  shouldAutoLogoutFromIdleWarning,
  shouldTriggerIdleLogout,
} from "../../src/domain/session-idle";

describe("session-idle 5-min warning + 2-min auto-logout", () => {
  const t0 = 1_700_000_000_000;

  it("does not open warning at 4:59 and opens at exactly 5:00", () => {
    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: true,
        lastActivityMs: t0,
        nowMs: t0 + IDLE_TIMEOUT_MS - 1_000,
      })
    ).toBe(false);

    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: true,
        lastActivityMs: t0,
        nowMs: t0 + IDLE_TIMEOUT_MS,
      })
    ).toBe(true);
  });

  it("never triggers when unauthenticated", () => {
    expect(
      shouldTriggerIdleLogout({
        serverAuthenticated: false,
        lastActivityMs: t0,
        nowMs: t0 + IDLE_TIMEOUT_MS + 60_000,
      })
    ).toBe(false);
  });

  it("keeps popup open at 6:59 and auto-logouts at 7:00", () => {
    const openedAt = t0 + IDLE_TIMEOUT_MS;

    expect(
      shouldAutoLogoutFromIdleWarning({
        warningOpenedAtMs: openedAt,
        nowMs: openedAt + IDLE_WARNING_GRACE_MS - 1_000,
      })
    ).toBe(false);
    expect(
      formatIdleCountdown(
        getIdleWarningRemainingMs({
          warningOpenedAtMs: openedAt,
          nowMs: openedAt + IDLE_WARNING_GRACE_MS - 1_000,
        })
      )
    ).toBe("00:01");

    expect(
      shouldAutoLogoutFromIdleWarning({
        warningOpenedAtMs: openedAt,
        nowMs: openedAt + IDLE_WARNING_GRACE_MS,
      })
    ).toBe(true);
    expect(
      formatIdleCountdown(
        getIdleWarningRemainingMs({
          warningOpenedAtMs: openedAt,
          nowMs: openedAt + IDLE_WARNING_GRACE_MS,
        })
      )
    ).toBe("00:00");
  });

  it("catches up immediately after a sleeping tab or locked phone", () => {
    const openedAt = t0 + IDLE_TIMEOUT_MS;
    const wokeUp = openedAt + IDLE_WARNING_GRACE_MS + 45 * 60 * 1000;

    expect(
      getIdleWarningRemainingMs({
        warningOpenedAtMs: openedAt,
        nowMs: wokeUp,
      })
    ).toBe(0);
    expect(
      shouldAutoLogoutFromIdleWarning({
        warningOpenedAtMs: openedAt,
        nowMs: wokeUp,
      })
    ).toBe(true);
    expect(formatIdleCountdown(0)).toBe("00:00");
  });

  it("formats 2-minute countdown cleanly as mm:ss", () => {
    expect(formatIdleCountdown(IDLE_WARNING_GRACE_MS)).toBe("02:00");
    expect(formatIdleCountdown(95_200)).toBe("01:36");
  });
});
