export const WORKSPACE_POLL_INTERVAL_MS = 30_000;

export interface VisibilityTarget {
  visibilityState?: string;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

/**
 * Runs a periodic callback only while the tab is visible and triggers an
 * immediate catch-up sync when returning to the tab.
 */
export function startVisibilityAwarePoll(
  onTick: () => void | Promise<void>,
  intervalMs = WORKSPACE_POLL_INTERVAL_MS,
  doc: VisibilityTarget | undefined = typeof document !== "undefined"
    ? document
    : undefined
): () => void {
  let stopped = false;

  const invokeIfVisible = () => {
    if (stopped) return;
    if (doc && doc.visibilityState === "hidden") return;
    void onTick();
  };

  const timer = setInterval(invokeIfVisible, intervalMs);

  const handleVisibilityChange = () => {
    if (!stopped && doc?.visibilityState === "visible") {
      void onTick();
    }
  };

  doc?.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    stopped = true;
    clearInterval(timer);
    doc?.removeEventListener("visibilitychange", handleVisibilityChange);
  };
}
