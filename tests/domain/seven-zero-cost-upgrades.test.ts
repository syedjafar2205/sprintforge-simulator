import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computeEvidenceSkillMatrix } from "../../src/domain/skill-matrix";
import { computeWeeklyRoleMilestones } from "../../src/domain/weekly-milestones";

describe("Weekly Role Milestones", () => {
  it("never inflates counts for a new student and guards negative/NaN values", () => {
    const res = computeWeeklyRoleMilestones({
      masteredLessonsCount: -3,
      bugDrillsSolvedCount: Number.NaN,
      completedSprintDaysCount: 0,
      codingOrQuizCount: 0,
    });
    expect(res.completedCount).toBe(0);
    expect(res.totalCount).toBe(4);
    expect(res.completionPct).toBe(0);
    expect(res.items.every((i) => !i.done)).toBe(true);
  });

  it("marks milestones done strictly from real completed counts", () => {
    const res = computeWeeklyRoleMilestones({
      masteredLessonsCount: 5,
      bugDrillsSolvedCount: 2,
      completedSprintDaysCount: 1,
      codingOrQuizCount: 0,
    });
    expect(res.completedCount).toBe(3);
    expect(res.completionPct).toBe(75);
    expect(res.items.find((i) => i.id === "lessons")?.done).toBe(true);
    expect(res.items.find((i) => i.id === "bug_drill")?.done).toBe(true);
    expect(res.items.find((i) => i.id === "sprint_day")?.done).toBe(true);
    expect(res.items.find((i) => i.id === "assessment")?.done).toBe(false);
  });
});

describe("Skill Matrix Bug Drill integration", () => {
  it("verifies Production Debugging once 3+ real Bug Drills are solved", () => {
    const res = computeEvidenceSkillMatrix({
      masteredTopicIds: [],
      oaPassedCount: 0,
      independentSolves: 0,
      dailyDeliverablesCount: 0,
      completedSubtasksCount: 0,
      bugDrillsSolvedCount: 3,
      rolesCoveredCount: 0,
      qualifierQualifiedCount: 0,
      interviewAverageScore: 0,
      publishedWorkflowsCount: 0,
      hasQualityGatePass: false,
    });
    const dbg = res.skills.find((s) => s.id === "production-debugging");
    expect(dbg?.level).toBe("verified");
    expect(dbg?.evidenceSummary).toContain("3 bug drill(s) fixed");
  });
});

describe("Service Worker static caching & PWA manifest security contract", () => {
  it("caches immutable /_next/static/ assets and /offline.html while strictly bypassing /api/ and /_next/data/", () => {
    const swPath = path.resolve(__dirname, "../../public/sw.js");
    const swSource = fs.readFileSync(swPath, "utf8");
    expect(swSource).toContain('url.pathname.startsWith("/api/")');
    expect(swSource).toContain('url.pathname.startsWith("/_next/data/")');
    expect(swSource).toContain('url.pathname.startsWith("/_next/static/")');
    expect(swSource).toContain('OFFLINE_URL = "/offline.html"');
    expect(swSource).toContain("caches.match(OFFLINE_URL)");
    expect(swSource).toContain("MAX_STATIC_CACHE_ENTRIES");
    expect(swSource).toContain('res.type === "basic"');
    expect(swSource).toContain("caches.delete(k)");
  });

  it("declares valid iOS/Android PWA manifest with separate any and maskable icons and zero external URLs", () => {
    const manifestPath = path.resolve(__dirname, "../../public/manifest.webmanifest");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      display: string;
      start_url: string;
      scope: string;
      icons: Array<{ src: string; purpose?: string }>;
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url.startsWith("/")).toBe(true);
    expect(manifest.scope).toBe("/");
    expect(manifest.icons.every((i) => i.src.startsWith("/"))).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === "any")).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === "any maskable")).toBe(false);
    expect(fs.existsSync(path.resolve(__dirname, "../../public/offline.html"))).toBe(true);
  });
});
