import type { SpacedRepetitionItem } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface WrongQueueSeedEntry {
  id: string;
  source: "qualifier" | "arena";
  title: string;
  topic: string;
  lang?: "python" | "java" | "sql" | "mcq";
}

export function enqueueWrongAnswers(
  currentQueue: SpacedRepetitionItem[],
  entries: WrongQueueSeedEntry[],
  nowMs = Date.now()
): SpacedRepetitionItem[] {
  if (entries.length === 0) return currentQueue;
  const map = new Map<string, SpacedRepetitionItem>();
  for (const item of currentQueue) {
    map.set(item.id, item);
  }
  const nowIso = new Date(nowMs).toISOString();
  const day3Iso = new Date(nowMs + 3 * DAY_MS).toISOString();

  for (const entry of entries) {
    const existing = map.get(entry.id);
    if (existing) {
      map.delete(entry.id);
      map.set(entry.id, {
        ...existing,
        title: entry.title,
        topic: entry.topic,
        intervalDays: 3,
        nextReviewAt: day3Iso,
        attemptsCount: existing.attemptsCount + 1,
        resolved: false,
      });
    } else {
      map.set(entry.id, {
        id: entry.id,
        source: entry.source,
        title: entry.title.slice(0, 140),
        topic: entry.topic.slice(0, 80),
        lang: entry.lang,
        intervalDays: 3,
        addedAt: nowIso,
        nextReviewAt: day3Iso,
        attemptsCount: 1,
        resolved: false,
      });
    }
  }

  const all = Array.from(map.values());
  const resolved = all.filter((item) => item.resolved);
  const unresolved = all.filter((item) => !item.resolved);
  return [...resolved, ...unresolved].slice(-120);
}

export function markReviewItemResult(
  currentQueue: SpacedRepetitionItem[],
  itemId: string,
  passed: boolean,
  nowMs = Date.now()
): SpacedRepetitionItem[] {
  return currentQueue.map((item) => {
    if (item.id !== itemId) return item;
    if (!passed) {
      return {
        ...item,
        intervalDays: 3,
        nextReviewAt: new Date(nowMs + 3 * DAY_MS).toISOString(),
        attemptsCount: item.attemptsCount + 1,
        resolved: false,
      };
    }
    if (item.intervalDays === 3) {
      return {
        ...item,
        intervalDays: 7,
        nextReviewAt: new Date(nowMs + 7 * DAY_MS).toISOString(),
        attemptsCount: item.attemptsCount + 1,
        resolved: false,
      };
    }
    return {
      ...item,
      intervalDays: 7,
      attemptsCount: item.attemptsCount + 1,
      resolved: true,
    };
  });
}

export function splitReviewQueue(
  queue: SpacedRepetitionItem[],
  nowMs = Date.now()
): {
  active: SpacedRepetitionItem[];
  dueNow: SpacedRepetitionItem[];
  day3Count: number;
  day7Count: number;
  mastered: SpacedRepetitionItem[];
} {
  const active = queue.filter((item) => !item.resolved);
  const dueNow = active.filter((item) => {
    const dueMs = Date.parse(item.nextReviewAt);
    return Number.isFinite(dueMs) && dueMs <= nowMs;
  });
  const day3Count = active.filter((item) => item.intervalDays === 3).length;
  const day7Count = active.filter((item) => item.intervalDays === 7).length;
  const mastered = queue.filter((item) => Boolean(item.resolved));
  return { active, dueNow, day3Count, day7Count, mastered };
}
