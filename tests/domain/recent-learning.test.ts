import { describe, expect, it } from "vitest";
import {
  clampRealPercent,
  formatRelativeResumeTime,
  MAX_RECENT_LEARNING,
  upsertRecentLearning,
  type RecentLearningItem,
} from "../../src/lib/recent-learning";

describe("Recent 5 Continue Learning (Netflix/Udemy shelf)", () => {
  it("computes strictly real integer percentages clamped to 0..100", () => {
    expect(clampRealPercent(0, 57)).toBe(0);
    expect(clampRealPercent(12, 57)).toBe(21);
    expect(clampRealPercent(57, 57)).toBe(100);
    expect(clampRealPercent(90, 57)).toBe(100);
    expect(clampRealPercent(5, 0)).toBe(0);
    expect(clampRealPercent(-4, 10)).toBe(0);
  });

  it("deduplicates by id, sorts newest first, enforces max 5 items, and rejects unsafe hrefs", () => {
    let list: RecentLearningItem[] = [];
    for (let i = 1; i <= 7; i += 1) {
      list = upsertRecentLearning(list, {
        id: `track:t${i}`,
        kind: "visual_track",
        title: `Track ${i}`,
        subtitle: `Lesson ${i}`,
        href: `/learn?track=t${i}`,
        percent: i * 10,
        progressLabel: `${i}/10 lessons`,
        updatedAt: 1000 + i * 100,
      });
    }
    expect(list).toHaveLength(MAX_RECENT_LEARNING);
    expect(list[0].id).toBe("track:t7");
    expect(list[4].id).toBe("track:t3");

    // Re-opening track:t4 promotes it to index 0 without duplicating
    list = upsertRecentLearning(list, {
      id: "track:t4",
      kind: "visual_track",
      title: "Track 4 Updated",
      subtitle: "Lesson 5",
      href: "/learn?track=t4",
      percent: 50,
      progressLabel: "5/10 lessons",
      updatedAt: 5000,
    });
    expect(list).toHaveLength(MAX_RECENT_LEARNING);
    expect(list[0].id).toBe("track:t4");
    expect(list[0].title).toBe("Track 4 Updated");

    // Rejects javascript: or protocol-relative external hrefs
    const afterEvil = upsertRecentLearning(list, {
      id: "evil:xss",
      kind: "visual_track",
      title: "Evil",
      subtitle: "Bad",
      href: "javascript:alert(1)",
      percent: 99,
      progressLabel: "99/100",
      updatedAt: 9999,
    });
    expect(afterEvil).toHaveLength(MAX_RECENT_LEARNING);
    expect(afterEvil[0].id).toBe("track:t4");

    const afterProtocolRel = upsertRecentLearning(list, {
      id: "evil:rel",
      kind: "visual_track",
      title: "Evil Rel",
      subtitle: "Bad",
      href: "//evil.example/phish",
      percent: 99,
      progressLabel: "99/100",
      updatedAt: 9999,
    });
    expect(afterProtocolRel[0].id).toBe("track:t4");
  });

  it("rejects 0% / 0-completed entries so just opening a course never appears as Recent Learning", () => {
    const existing: RecentLearningItem[] = [
      {
        id: "track:sql",
        kind: "visual_track",
        title: "SQL · Basics",
        subtitle: "Module 1",
        href: "/learn?track=sql",
        percent: 0,
        progressLabel: "0/57 lessons",
        updatedAt: 1000,
      },
      {
        id: "track:java",
        kind: "visual_track",
        title: "Java · Arrays",
        subtitle: "Module 1",
        href: "/learn?track=java",
        percent: 12,
        progressLabel: "5/40 lessons",
        updatedAt: 2000,
      },
    ];
    const next = upsertRecentLearning(existing, {
      id: "academy:ai",
      kind: "ai_academy",
      title: "AI & Agentic AI Academy",
      subtitle: "176 lessons",
      href: "/ai-academy",
      percent: 0,
      progressLabel: "0/176 lessons",
      updatedAt: 9999,
    });
    expect(next).toHaveLength(1);
    expect(next[0].id).toBe("track:java");

    // 1/250 rounds to 0% visually, yet represents 1 real completed topic+quiz — keep it!
    const withOneOfMany = upsertRecentLearning(next, {
      id: "track:big",
      kind: "visual_track",
      title: "Big Track",
      subtitle: "Module 1",
      href: "/learn?track=core_cs",
      percent: 0,
      progressLabel: "1/250 lessons",
      updatedAt: 10_000,
    });
    expect(withOneOfMany).toHaveLength(2);
    expect(withOneOfMany[0].id).toBe("track:big");

    // Actively trying (submitting) a quiz counts even before passing (0% / 1/3 score)!
    const withQuizAttempt = upsertRecentLearning(withOneOfMany, {
      id: "track:sql",
      kind: "visual_track",
      title: "SQL · Basics",
      subtitle: "Module 1",
      href: "/learn?track=sql",
      percent: 0,
      progressLabel: "Quiz tried · 1/3",
      quizAttempted: true,
      updatedAt: 11_000,
    });
    expect(withQuizAttempt).toHaveLength(3);
    expect(withQuizAttempt[0].id).toBe("track:sql");
    expect(withQuizAttempt[0].quizAttempted).toBe(true);
    expect(withQuizAttempt[0].progressLabel).toBe("Quiz tried · 1/3");
  });

  it("formats relative resume timestamps cleanly", () => {
    const now = 10_000_000;
    expect(formatRelativeResumeTime(now - 20_000, now)).toBe("Just now");
    expect(formatRelativeResumeTime(now - 10 * 60_000, now)).toBe("10m ago");
    expect(formatRelativeResumeTime(now - 3 * 3600_000, now)).toBe("3h ago");
    expect(formatRelativeResumeTime(now - 25 * 3600_000, now)).toBe("Yesterday");
  });
});
