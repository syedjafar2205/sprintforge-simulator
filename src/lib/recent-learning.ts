"use client";

export type RecentLearningKind =
  | "visual_track"
  | "ai_academy"
  | "workspace_project"
  | "bug_drill"
  | "coding_arena"
  | "qualifier"
  | "interviews";

export interface RecentLearningItem {
  /** Stable dedup key, e.g. "track:sql", "project:1", "bug:bug-coupon-zero" */
  id: string;
  kind: RecentLearningKind;
  title: string;
  subtitle: string;
  href: string;
  /** Strictly real integer 0..100 computed from actual completed/total work */
  percent: number;
  /** Human-readable proof line, e.g. "12/57 lessons" or "Quiz tried · 1/3" */
  progressLabel: string;
  /** True when recorded from an actual submitted quiz attempt (even before passing) */
  quizAttempted?: boolean;
  updatedAt: number;
}

export const MAX_RECENT_LEARNING = 5;
export const RECENT_LEARNING_UPDATED_EVENT = "roleloop:recent-learning-updated";

function resolveStorageKey(scope?: string): string {
  const safeScope = (scope || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (safeScope) {
    return `roleloop_recent_learning_${safeScope}`;
  }
  if (typeof window !== "undefined") {
    try {
      const rawUser = window.localStorage.getItem("roleloop_user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as { id?: string; email?: string };
        const userKey = (parsed.id || parsed.email || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "");
        if (userKey) return `roleloop_recent_learning_${userKey}`;
      }
    } catch {
      // fall through to default key
    }
  }
  return "roleloop_recent_learning_default";
}

export function clampRealPercent(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((Math.max(0, completed) / total) * 100)));
}

function isSafeInternalHref(href: string): boolean {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
}

/**
 * Strict quiz/progress gate: merely opening, browsing, or switching courses
 * must NOT appear under Recent Learning on Home. A course is recorded only when
 * the student completes a lesson/quiz OR actively submits (tries) a quiz.
 */
export function hasRealLearningProgress(
  item: Pick<RecentLearningItem, "percent" | "progressLabel" | "quizAttempted">
): boolean {
  if (item.quizAttempted === true) {
    return true;
  }
  const label = (item.progressLabel || "").trim();
  if (/^quiz\s+tried/i.test(label)) {
    return true;
  }
  const fractionMatch = /^(\d+)\s*\/\s*(\d+)/.exec(label);
  if (fractionMatch) {
    return Number(fractionMatch[1]) >= 1;
  }
  return Number.isFinite(item.percent) && item.percent >= 1;
}

function sanitizeItem(raw: unknown): RecentLearningItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== "string" ||
    typeof r.kind !== "string" ||
    typeof r.title !== "string" ||
    typeof r.subtitle !== "string" ||
    typeof r.href !== "string" ||
    !isSafeInternalHref(r.href)
  ) {
    return null;
  }
  const pct =
    typeof r.percent === "number" && Number.isFinite(r.percent)
      ? Math.max(0, Math.min(100, Math.round(r.percent)))
      : 0;
  const updatedAt =
    typeof r.updatedAt === "number" && Number.isFinite(r.updatedAt)
      ? r.updatedAt
      : Date.now();
  return {
    id: r.id.slice(0, 80),
    kind: r.kind as RecentLearningKind,
    title: r.title.trim().slice(0, 90),
    subtitle: r.subtitle.trim().slice(0, 100),
    href: r.href.slice(0, 180),
    percent: pct,
    progressLabel:
      typeof r.progressLabel === "string" ? r.progressLabel.slice(0, 48) : `${pct}%`,
    ...(r.quizAttempted === true ? { quizAttempted: true } : {}),
    updatedAt,
  };
}

export function readRecentLearning(scope?: string): RecentLearningItem[] {
  if (typeof window === "undefined") return [];
  try {
    const key = resolveStorageKey(scope);
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeItem)
      .filter((x): x is RecentLearningItem => x !== null && hasRealLearningProgress(x))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_RECENT_LEARNING);
  } catch {
    return [];
  }
}

export function upsertRecentLearning(
  current: RecentLearningItem[],
  incoming: Omit<RecentLearningItem, "updatedAt"> & { updatedAt?: number }
): RecentLearningItem[] {
  const cleanedCurrent = current.filter((item) => hasRealLearningProgress(item));
  const safe = sanitizeItem({
    ...incoming,
    updatedAt: incoming.updatedAt ?? Date.now(),
  });
  if (!safe || !hasRealLearningProgress(safe)) {
    return cleanedCurrent.slice(0, MAX_RECENT_LEARNING);
  }
  const filtered = cleanedCurrent.filter((item) => item.id !== safe.id);
  return [safe, ...filtered]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENT_LEARNING);
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let lastSyncedSignature = "";

function scheduleRecentLearningServerSync(items: RecentLearningItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (!window.localStorage.getItem("roleloop_user")) return;
  } catch {
    return;
  }
  const sig = items.map((i) => `${i.id}:${i.percent}:${i.title}:${Math.floor(i.updatedAt / 1000)}`).join("|");
  if (sig === lastSyncedSignature) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    lastSyncedSignature = sig;
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { recentLearning: items },
      }),
    }).catch(() => {});
  }, 1500);
}

export function mergeAndStoreServerRecentLearning(
  serverItems: unknown,
  scope?: string
): RecentLearningItem[] {
  if (typeof window === "undefined" || !Array.isArray(serverItems)) {
    return readRecentLearning(scope);
  }
  const local = readRecentLearning(scope);
  const byId = new Map<string, RecentLearningItem>();
  for (const item of [...serverItems.map(sanitizeItem), ...local]) {
    if (!item || !hasRealLearningProgress(item)) continue;
    const prev = byId.get(item.id);
    if (!prev || item.updatedAt > prev.updatedAt) {
      byId.set(item.id, item);
    }
  }
  const merged = Array.from(byId.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENT_LEARNING);
  try {
    window.localStorage.setItem(resolveStorageKey(scope), JSON.stringify(merged));
    window.dispatchEvent(new Event(RECENT_LEARNING_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
  return merged;
}

export function recordRecentLearning(
  item: Omit<RecentLearningItem, "updatedAt"> & { updatedAt?: number },
  scope?: string
): RecentLearningItem[] {
  if (typeof window === "undefined") return [];
  const key = resolveStorageKey(scope);
  const existing = readRecentLearning(scope);
  const next = upsertRecentLearning(existing, item);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_LEARNING_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
  scheduleRecentLearningServerSync(next);
  return next;
}

export function removeRecentLearningItem(
  id: string,
  scope?: string
): RecentLearningItem[] {
  if (typeof window === "undefined") return [];
  const key = resolveStorageKey(scope);
  const next = readRecentLearning(scope).filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_LEARNING_UPDATED_EVENT));
  } catch {
    // ignore storage errors
  }
  scheduleRecentLearningServerSync(next);
  return next;
}

export function formatRelativeResumeTime(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return "Earlier";
}
