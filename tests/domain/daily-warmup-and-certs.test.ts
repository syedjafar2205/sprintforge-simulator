import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DailyWarmupModal } from "../../src/components/learn/DailyWarmupModal";
import {
  TrackCertificateModal,
  buildTrackCertificateSvg,
  buildTrackVerificationId,
} from "../../src/components/learn/TrackCertificateModal";
import {
  ALL_WARMUP_QUESTIONS,
  WARMUP_STREAK_STORAGE_KEY,
  computeNextWarmupStreak,
  getDailyWarmupPack,
  getYesterdayIso,
} from "../../src/domain/daily-warmup";

const COMPETITOR_OR_EXTERNAL_BRAND_REGEX =
  /\b(google|meta|facebook|amazon|apple|netflix|microsoft|uber|airbnb|flipkart|swiggy|zomato|leetcode|hackerrank|codechef|coursera|udemy|openai|anthropic|claude|chatgpt)\b/i;

describe("Daily 5-Minute Warmup Domain Engine", () => {
  it("returns 3 deterministic questions per date rotated cleanly across all 3 categories", () => {
    const day1A = getDailyWarmupPack("2026-04-10");
    const day1B = getDailyWarmupPack("2026-04-10");
    const day2 = getDailyWarmupPack("2026-04-11");
    const day3 = getDailyWarmupPack("2026-04-12");

    expect(day1A).toEqual(day1B);
    expect(day1A.dateIso).toBe("2026-04-10");
    expect(day1A.estimatedMinutes).toBe(5);
    expect(day1A.questions).toHaveLength(3);

    expect(day1A.questions.map((q) => q.category)).toEqual([
      "SQL Querying",
      "Code Debug Spot",
      "System Design / AI Agents",
    ]);

    const idsDay1 = day1A.questions.map((q) => q.id);
    const idsDay2 = day2.questions.map((q) => q.id);
    const idsDay3 = day3.questions.map((q) => q.id);
    expect(idsDay1).not.toEqual(idsDay2);
    expect(idsDay2).not.toEqual(idsDay3);
    expect(idsDay1).not.toEqual(idsDay3);

    const todayDefault = getDailyWarmupPack();
    expect(todayDefault.questions).toHaveLength(3);
    expect(todayDefault.dateIso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("validates every warmup question has valid correctIndex, options, explanation, and zero external brand names", () => {
    expect(ALL_WARMUP_QUESTIONS.length).toBeGreaterThanOrEqual(30);
    const seenIds = new Set<string>();

    for (const q of ALL_WARMUP_QUESTIONS) {
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);
      expect(q.title.trim().length).toBeGreaterThan(4);
      expect(q.prompt.trim().length).toBeGreaterThan(15);
      expect(q.options.length).toBeGreaterThanOrEqual(4);
      expect(Number.isInteger(q.correctIndex)).toBe(true);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
      expect(q.explanation.trim().length).toBeGreaterThan(20);

      const combined = [
        q.title,
        q.prompt,
        q.codeSnippet ?? "",
        ...q.options,
        q.explanation,
      ].join(" ");
      expect(combined).not.toMatch(COMPETITOR_OR_EXTERNAL_BRAND_REGEX);
    }
  });

  it("updates local warmup practice streak accurately across consecutive and skipped days", () => {
    expect(WARMUP_STREAK_STORAGE_KEY).toBe("roleloop_warmup_streak_v1");
    expect(getYesterdayIso("2026-05-01")).toBe("2026-04-30");

    const day1 = computeNextWarmupStreak(null, "2026-05-01", 2);
    expect(day1).toEqual({
      streak: 1,
      lastCompletedDate: "2026-05-01",
      totalCompletedDays: 1,
      lastScore: 2,
    });

    const sameDay = computeNextWarmupStreak(day1, "2026-05-01", 3);
    expect(sameDay).toEqual({
      streak: 1,
      lastCompletedDate: "2026-05-01",
      totalCompletedDays: 1,
      lastScore: 3,
    });

    const day2 = computeNextWarmupStreak(sameDay, "2026-05-02", 3);
    expect(day2).toEqual({
      streak: 2,
      lastCompletedDate: "2026-05-02",
      totalCompletedDays: 2,
      lastScore: 3,
    });

    const skipped = computeNextWarmupStreak(day2, "2026-05-05", 2);
    expect(skipped).toEqual({
      streak: 1,
      lastCompletedDate: "2026-05-05",
      totalCompletedDays: 3,
      lastScore: 2,
    });
  });
});

describe("Track Micro-Certificate SVG & Modal Rendering", () => {
  it("generates valid, XML-escaped RoleLoop SVG certificates for progress and completion states", () => {
    const vId = buildTrackVerificationId("Python Zero-to-Hero", "Riya & Arjun", 98, 98);
    expect(vId).toMatch(/^RL-PYTH-98OF98-[0-9A-F]{6}$/);

    const completedSvg = buildTrackCertificateSvg({
      studentName: "Riya & Arjun <Dev>",
      trackName: "Python Zero-to-Hero",
      trackSubtitle: "Algorithms, OOP & Live Python",
      completedLessons: 98,
      totalLessons: 98,
      issuedDate: "December 16, 2026",
      verificationId: vId,
    });

    expect(completedSvg.startsWith("<svg ")).toBe(true);
    expect(completedSvg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(completedSvg).toContain("VERIFIED TRACK COMPLETION");
    expect(completedSvg).toContain("Riya &amp; Arjun &lt;Dev&gt;");
    expect(completedSvg).toContain("Python Zero-to-Hero");
    expect(completedSvg).toContain("98 / 98 Lessons Mastered (100%)");
    expect(completedSvg).toContain("December 16, 2026");
    expect(completedSvg).toContain(vId);
    expect(completedSvg).not.toMatch(COMPETITOR_OR_EXTERNAL_BRAND_REGEX);

    const progressSvg = buildTrackCertificateSvg({
      studentName: "Aarav Patel",
      trackName: "AI & Agentic AI Systems",
      completedLessons: 14,
      totalLessons: 176,
      issuedDate: "December 16, 2026",
      verificationId: "RL-AIAI-14OF176-ABC123",
    });

    expect(progressSvg).toContain("PROGRESS CREDENTIAL");
    expect(progressSvg).toContain("14 / 176 Lessons Mastered (8%)");
    expect(progressSvg).toContain("AI &amp; Agentic AI Systems");
  });

  it("renders DailyWarmupModal and TrackCertificateModal cleanly with accessible dialog attributes", () => {
    expect(
      renderToStaticMarkup(
        React.createElement(DailyWarmupModal, {
          open: false,
          onClose: () => {},
        })
      )
    ).toBe("");

    const pack = getDailyWarmupPack("2026-06-15");
    const warmupHtml = renderToStaticMarkup(
      React.createElement(DailyWarmupModal, {
        open: true,
        onClose: () => {},
        dateIso: "2026-06-15",
        contextLabel: "Visual Learning Hub",
      })
    );

    expect(warmupHtml).toContain('role="dialog"');
    expect(warmupHtml).toContain('aria-modal="true"');
    expect(warmupHtml).toContain("backdrop-blur-md");
    expect(warmupHtml).toContain("max-h-[90dvh]");
    expect(warmupHtml).toContain("2026-06-15");
    expect(warmupHtml).toContain(pack.questions[0]!.title);
    expect(warmupHtml).toContain(pack.questions[1]!.title);
    expect(warmupHtml).toContain(pack.questions[2]!.title);

    const certHtml = renderToStaticMarkup(
      React.createElement(TrackCertificateModal, {
        open: true,
        onClose: () => {},
        studentName: "Aarav Verma",
        trackName: "SQL & PostgreSQL Mastery",
        completedLessons: 25,
        totalLessons: 57,
        issuedDate: "December 16, 2026",
      })
    );

    expect(certHtml).toContain('role="dialog"');
    expect(certHtml).toContain('aria-modal="true"');
    expect(certHtml).toContain("backdrop-blur-md");
    expect(certHtml).toContain("max-h-[90dvh]");
    expect(certHtml).toContain("Print / Save PDF");
    expect(certHtml).toContain("Download SVG");
    expect(certHtml).toContain("Aarav Verma");
    expect(certHtml).toContain("SQL &amp; PostgreSQL Mastery");
    expect(certHtml).toContain("25 / 57");
    expect(certHtml).toContain("<svg ");
  });
});
