import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAST_SPRINTS_ARCHIVE } from "../../src/components/tools/JiraTool";
import { SAVED_SCREEN_VERSIONS } from "../../src/components/tools/FigmaTool";
import { INITIAL_API_HISTORY } from "../../src/components/tools/PostmanTool";
import {
  INITIAL_SQL_EXEC_HISTORY,
  SAVED_SQL_QUERY_TABS,
} from "../../src/components/tools/DbStudioTool";
import { MERGED_PR_HISTORY } from "../../src/components/tools/GithubPrTool";
import { PUBLISHED_COPY_REVISIONS } from "../../src/components/tools/ContentfulTool";
import { RESOLVED_INCIDENT_POSTMORTEMS } from "../../src/components/tools/SentryTool";

const ROOT = process.cwd();

function readToolSrc(fileName: string): string {
  return fs.readFileSync(path.join(ROOT, "src/components/tools", fileName), "utf8");
}

const TOOL_FILES = [
  "JiraTool.tsx",
  "FigmaTool.tsx",
  "PostmanTool.tsx",
  "DbStudioTool.tsx",
  "GithubPrTool.tsx",
  "ContentfulTool.tsx",
  "SentryTool.tsx",
] as const;

describe("Work Tools Pre-Saved Historical Company Data & Zero Third-Party Brand Names", () => {
  it("keeps zero third-party brand names in all exported historical datasets and visible UI strings", () => {
    const serializedData = JSON.stringify({
      PAST_SPRINTS_ARCHIVE,
      SAVED_SCREEN_VERSIONS,
      INITIAL_API_HISTORY,
      INITIAL_SQL_EXEC_HISTORY,
      SAVED_SQL_QUERY_TABS,
      MERGED_PR_HISTORY,
      PUBLISHED_COPY_REVISIONS,
      RESOLVED_INCIDENT_POSTMORTEMS,
    });

    const forbiddenBrands =
      /\b(jira|figma|postman|github|contentful|sentry|pgadmin|gitlab|linear|notion|slack|vercel|stripe|razorpay|databricks|snowflake)\b/i;

    expect(serializedData).not.toMatch(forbiddenBrands);

    for (const fileName of TOOL_FILES) {
      const src = readToolSrc(fileName);
      // Disallow secondary/third-party tool names anywhere in comments or UI
      expect(src).not.toMatch(
        /\b(pgAdmin|pm\.test|GitLab|Linear|Notion|Slack|Vercel|Stripe|Razorpay|Databricks|Snowflake)\b/i
      );

      // Extract JSX visible text between > and < (excluding TypeScript prop identifiers)
      const jsxTextChunks = Array.from(src.matchAll(/>([^<>{}]+)</g)).map((m) => m[1].trim());
      const visibleText = jsxTextChunks.filter(Boolean).join(" ");
      expect(visibleText).not.toMatch(forbiddenBrands);
    }
  });

  it("1. JiraTool (Sprint Board) preloads 12 completed sprints (Sprint 1..12) with 3-5 tickets each", () => {
    expect(PAST_SPRINTS_ARCHIVE).toHaveLength(12);
    expect(PAST_SPRINTS_ARCHIVE.map((s) => s.sprintNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);

    for (const sprint of PAST_SPRINTS_ARCHIVE) {
      expect(sprint.tickets.length).toBeGreaterThanOrEqual(3);
      expect(sprint.tickets.length).toBeLessThanOrEqual(5);
      for (const tk of sprint.tickets) {
        expect(tk.key).toMatch(/^RL-\d+/);
        expect(["Done", "Verified"]).toContain(tk.status);
        expect(tk.points).toBeGreaterThan(0);
        expect(tk.roleOwner.length).toBeGreaterThan(1);
        expect(tk.qaNotes.length).toBeGreaterThan(5);
      }
    }

    const src = readToolSrc("JiraTool.tsx");
    expect(src).toContain("Sprint Board");
    expect(src).toContain("Active Sprint");
    expect(src).toContain("Past Sprints");
  });

  it("2. FigmaTool (UI Spec Canvas) preloads 6+ saved screens with reviewer pins and design tokens", () => {
    expect(SAVED_SCREEN_VERSIONS.length).toBeGreaterThanOrEqual(6);
    for (const screen of SAVED_SCREEN_VERSIONS) {
      expect(screen.title).toMatch(/^v1\.\d+\s·/);
      expect(screen.pins.length).toBeGreaterThanOrEqual(2);
      expect(screen.tokens.paddingPx).toBeGreaterThan(0);
      expect(screen.tokens.contrast).toContain("AAA");
    }

    const src = readToolSrc("FigmaTool.tsx");
    expect(src).toContain("UI Spec Canvas");
    expect(src).toContain("Saved Screens");
  });

  it("3. PostmanTool (API Sandbox) preloads 6-8 realistic request runs with status codes, latencies, and JSON bodies", () => {
    expect(INITIAL_API_HISTORY.length).toBeGreaterThanOrEqual(6);
    expect(INITIAL_API_HISTORY.length).toBeLessThanOrEqual(10);

    const statuses = INITIAL_API_HISTORY.map((h) => h.status);
    expect(statuses).toContain(201);
    expect(statuses).toContain(400);
    expect(statuses).toContain(200);
    expect(statuses).toContain(401);
    expect(statuses).toContain(429);

    for (const entry of INITIAL_API_HISTORY) {
      expect(entry.timestamp.length).toBeGreaterThan(3);
      expect(entry.time).toMatch(/ms$/);
      expect(() => JSON.parse(entry.responseBody)).not.toThrow();
    }

    const src = readToolSrc("PostmanTool.tsx");
    expect(src).toContain("API Sandbox");
  });

  it("4. DbStudioTool (SQL Lab) preloads 6+ SQL execution logs & migrations plus saved query tabs", () => {
    expect(INITIAL_SQL_EXEC_HISTORY.length).toBeGreaterThanOrEqual(6);
    expect(SAVED_SQL_QUERY_TABS.length).toBeGreaterThanOrEqual(3);

    const combinedSql = INITIAL_SQL_EXEC_HISTORY.map((e) => e.sql).join("\n");
    expect(combinedSql).toContain("CREATE TABLE");
    expect(combinedSql).toContain("CREATE INDEX CONCURRENTLY");
    expect(combinedSql).toContain("EXPLAIN ANALYZE");
    expect(combinedSql).toContain("GROUP BY");

    const src = readToolSrc("DbStudioTool.tsx");
    expect(src).toContain("SQL Lab");
  });

  it("5. GithubPrTool (PR Gate & Git Lab) preloads merged PR history #101..#108 while preserving E2E diff & Git Lab labels", () => {
    expect(MERGED_PR_HISTORY).toHaveLength(8);
    expect(MERGED_PR_HISTORY.map((p) => p.prNumber)).toEqual([
      101, 102, 103, 104, 105, 106, 107, 108,
    ]);

    for (const pr of MERGED_PR_HISTORY) {
      expect(pr.filesChanged).toBeGreaterThan(0);
      expect(pr.ciBadge).toMatch(/Passed/);
      expect(pr.reviewComments.length).toBeGreaterThan(0);
    }

    const src = readToolSrc("GithubPrTool.tsx");
    expect(src).toContain("Files changed");
    expect(src).toContain("Before (Base Branch)");
    expect(src).toContain("Git & Merge Lab");
    const gitLabSrc = readToolSrc("GitMergeLab.tsx");
    expect(gitLabSrc).toContain("Live Branch &amp; Commit Graph");
  });

  it("6. ContentfulTool (Copy Studio) preloads 6+ historical published copy versions across locales & features", () => {
    expect(PUBLISHED_COPY_REVISIONS.length).toBeGreaterThanOrEqual(6);
    const locales = new Set(PUBLISHED_COPY_REVISIONS.map((r) => r.locale));
    expect(locales).toEqual(new Set(["en-IN", "hi-IN", "ta-IN", "te-IN"]));

    const keys = PUBLISHED_COPY_REVISIONS.map((r) => r.entryKey);
    expect(keys).toContain("Checkout Error Copy");
    expect(keys).toContain("OTP Email Subject");
    expect(keys).toContain("Empty Cart Banner");
    expect(keys).toContain("Refund Policy Note");

    const src = readToolSrc("ContentfulTool.tsx");
    expect(src).toContain("Copy Studio");
  });

  it("7. SentryTool (Bug Monitor) preloads resolved production postmortems INC-091..INC-098", () => {
    expect(RESOLVED_INCIDENT_POSTMORTEMS).toHaveLength(8);
    const ids = RESOLVED_INCIDENT_POSTMORTEMS.map((i) => i.id).sort();
    expect(ids).toEqual([
      "INC-091",
      "INC-092",
      "INC-093",
      "INC-094",
      "INC-095",
      "INC-096",
      "INC-097",
      "INC-098",
    ]);

    for (const inc of RESOLVED_INCIDENT_POSTMORTEMS) {
      expect(inc.rootCause.length).toBeGreaterThan(10);
      expect(inc.endpoint).toMatch(/\/api\//);
      expect(inc.fixPrTag).toMatch(/PR #\d+/);
      expect(inc.resolutionNotes.length).toBeGreaterThan(10);
    }

    const src = readToolSrc("SentryTool.tsx");
    expect(src).toContain("Bug Monitor");
  });
});
