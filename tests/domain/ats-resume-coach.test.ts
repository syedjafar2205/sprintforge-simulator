import { describe, expect, it } from "vitest";
import { auditResumeBullets, buildDefaultAtsResumeData } from "../../src/domain/ats-resume";

function makeBaseData() {
  const data = buildDefaultAtsResumeData({
    username: "asharao",
    studentName: "Asha Rao",
    resumeBullets: [],
  });
  data.enabledSections = {
    ...data.enabledSections,
    experience: true,
    projects: true,
  };
  data.experiences = [];
  data.projects = [];
  return data;
}

describe("auditResumeBullets (XYZ Resume Bullet Coach)", () => {
  it("passes clean strong XYZ bullets with zero issues", () => {
    const data = makeBaseData();
    data.experiences = [
      {
        id: "exp-1",
        title: "Backend Intern",
        subtitleOrStack: "Spring Boot, PostgreSQL",
        dateOrMeta: "2026",
        bullets: [
          "**Engineered** Redis caching for search APIs, reducing p95 latency by 42% across 12,000 daily requests.",
          "Automated 38 Playwright E2E regression tests in CI/CD, cutting release bugs by 60%.",
        ],
      },
    ];

    const res = auditResumeBullets(data);
    expect(res.totalBullets).toBe(2);
    expect(res.strongCount).toBe(2);
    expect(res.weakPhraseHits).toBe(0);
    expect(res.missingMetricsCount).toBe(0);
    expect(res.longBulletsCount).toBe(0);
    expect(res.issues).toEqual([]);
  });

  it("flags weak passive openers and orders them before missing_metric and length issues", () => {
    const data = makeBaseData();
    data.experiences = [
      {
        id: "exp-1",
        title: "SDE Intern",
        subtitleOrStack: "React, Node.js",
        dateOrMeta: "2026",
        bullets: [
          "Built fast APIs",
          "Developed a clean admin dashboard for students to track daily progress.",
          "Worked on login API and reduced response time by 30%.",
          "Participated in sprint demos and improved UI speed by 20%.",
          "I built a webhook queue processing 500 requests per day.",
        ],
      },
    ];

    const res = auditResumeBullets(data);
    expect(res.weakPhraseHits).toBe(3);
    expect(res.missingMetricsCount).toBe(2);
    expect(res.strongCount).toBe(0);
    expect(res.issues.slice(0, 3).every((i) => i.kind === "weak_phrase")).toBe(true);
    expect(res.issues[3]?.kind).toBe("missing_metric");
    expect(res.issues[4]?.kind).toBe("missing_metric");
    expect(res.issues[5]?.kind).toBe("length");
  });

  it("flags bullets longer than 32 words and excludes disabled sections", () => {
    const data = makeBaseData();
    data.enabledSections.experience = false;
    data.experiences = [
      {
        id: "exp-disabled",
        title: "Hidden Experience",
        subtitleOrStack: "Java",
        dateOrMeta: "2025",
        bullets: ["Worked on legacy code"],
      },
    ];
    data.projects = [
      {
        id: "proj-1",
        title: "RoleLoop Portal",
        subtitleOrStack: "Next.js, PostgreSQL",
        dateOrMeta: "2026",
        bullets: [
          "Engineered an end-to-end distributed job queue service using TypeScript, Redis, PostgreSQL, Docker, and GitHub Actions that reliably processed user analytics events, retry policies, dead-letter alerts, scheduled cleanups, and real-time webhook deliveries across multiple regions, reducing errors by 45%.",
        ],
      },
    ];

    const res = auditResumeBullets(data);
    expect(res.totalBullets).toBe(1);
    expect(res.weakPhraseHits).toBe(0);
    expect(res.longBulletsCount).toBe(1);
    expect(res.issues).toHaveLength(1);
    expect(res.issues[0]?.kind).toBe("length");
    expect(res.issues[0]?.section).toBe("projects");
    expect(res.issues[0]?.itemTitle).toBe("RoleLoop Portal");
  });
});
