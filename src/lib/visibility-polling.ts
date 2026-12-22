export const WORKSPACE_POLL_INTERVAL_MS = 30_000;
const MAX_BACKOFF_MULTIPLIER = 4;

export interface VisibilityTarget {
  visibilityState?: string;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

/**
 * Runs a periodic callback only while the tab is visible with ±20% jitter,
 * in-flight overlap protection, and exponential backoff on failures.
 */
export function startVisibilityAwarePoll(
  onTick: () => void | Promise<void>,
  intervalMs = WORKSPACE_POLL_INTERVAL_MS,
  doc: VisibilityTarget | undefined = typeof document !== "undefined"
    ? document
    : undefined
): () => void {
  let stopped = false;
  let inFlight = false;
  let errorStreak = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const scheduleNext = () => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    const backoff = Math.min(MAX_BACKOFF_MULTIPLIER, Math.pow(2, errorStreak));
    // Jitter in [0.85, 1.0] spreads 3,000+ clients across a window while still firing within 1 nominal interval
    const jitterFactor = 0.85 + Math.random() * 0.15;
    const delay = Math.max(1_000, Math.round(intervalMs * backoff * jitterFactor));
    timer = setTimeout(invokeIfVisible, delay);
  };

  const runTick = () => {
    if (stopped || inFlight) return;
    try {
      const result = onTick();
      if (result && typeof (result as Promise<void>).then === "function") {
        inFlight = true;
        return (result as Promise<void>)
          .then(() => {
            errorStreak = 0;
          })
          .catch(() => {
            errorStreak = Math.min(3, errorStreak + 1);
          })
          .finally(() => {
            inFlight = false;
          });
      }
      errorStreak = 0;
    } catch {
      errorStreak = Math.min(3, errorStreak + 1);
    }
  };

  const invokeIfVisible = () => {
    if (stopped) return;
    if (!doc || doc.visibilityState !== "hidden") {
      const p = runTick();
      if (p) {
        void p.finally(scheduleNext);
        return;
      }
    }
    scheduleNext();
  };

  scheduleNext();

  const handleVisibilityChange = () => {
    if (!stopped && doc?.visibilityState === "visible") {
      scheduleNext();
      void runTick();
    }
  };

  doc?.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    doc?.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}
