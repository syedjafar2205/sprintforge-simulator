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

  it("formats relative resume timestamps cleanly", () => {
    const now = 10_000_000;
    expect(formatRelativeResumeTime(now - 20_000, now)).toBe("Just now");
    expect(formatRelativeResumeTime(now - 10 * 60_000, now)).toBe("10m ago");
    expect(formatRelativeResumeTime(now - 3 * 3600_000, now)).toBe("3h ago");
    expect(formatRelativeResumeTime(now - 25 * 3600_000, now)).toBe("Yesterday");
  });
});
