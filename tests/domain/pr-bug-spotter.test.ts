import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SeniorPrBugSpotter } from "../../src/components/workspace/SeniorPrBugSpotter";
import { getPrBugSpotterChallenge } from "../../src/domain/pr-bug-spotter";
import type { PreferredProjectLanguage, RoleId } from "../../src/domain/types";

const ROOT = process.cwd();

const ALL_14_ROLES: RoleId[] = [
  "ba",
  "po",
  "ui_ux",
  "designer",
  "scrum_master",
  "frontend",
  "backend",
  "data_eng",
  "security",
  "manual_qa",
  "auto_qa",
  "test_lead",
  "devops",
  "prod_ops",
];

const FORBIDDEN_THIRD_PARTY_BRANDS =
  /\b(jira|figma|postman|github|contentful|sentry|pgadmin|gitlab|linear|notion|slack|vercel|stripe|razorpay|databricks|snowflake)\b/i;

describe("60-Second Senior PR Bug-Spotter", () => {
  it("generates valid 4-6 line challenges with bounded bugLineNumber across all 14 roles", () => {
    for (const roleId of ALL_14_ROLES) {
      for (const challengeOffset of [0, 1, 2]) {
        const challenge = getPrBugSpotterChallenge({
          projectNumber: 1,
          roleId,
          workingDay: 1,
          challengeOffset,
        });

        expect(challenge.roleId).toBe(roleId);
        expect(challenge.roleLabel).toBeTruthy();
        expect(challenge.stackLabel).toBeTruthy();
        expect(challenge.prTitle).toBeTruthy();
        expect(challenge.filePath).toBeTruthy();
        expect(challenge.lines.length).toBeGreaterThanOrEqual(4);
        expect(challenge.lines.length).toBeLessThanOrEqual(6);
        expect(challenge.bugLineNumber).toBeGreaterThanOrEqual(1);
        expect(challenge.bugLineNumber).toBeLessThanOrEqual(challenge.lines.length);
        expect(challenge.options).toHaveLength(3);
        expect([0, 1, 2]).toContain(challenge.correctOptionIndex);
        expect(challenge.seniorExplanation.trim().length).toBeGreaterThan(20);

        const joined = [
          challenge.prTitle,
          challenge.filePath,
          challenge.stackLabel,
          ...challenge.lines,
          ...challenge.options,
          challenge.seniorExplanation,
        ].join("\n");
        expect(joined).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
      }
    }
  });

  it("adapts backend, auto_qa, and data_eng challenges cleanly across python, java, javascript, and sql", () => {
    const languages: PreferredProjectLanguage[] = [
      "python",
      "java",
      "javascript",
      "sql",
    ];

    for (const lang of languages) {
      const be = getPrBugSpotterChallenge({
        projectNumber: 2,
        roleId: "backend",
        preferredLanguage: lang,
        workingDay: 1,
      });
      expect(be.lines.length).toBeGreaterThanOrEqual(4);
      expect(be.lines.length).toBeLessThanOrEqual(6);
      expect(be.bugLineNumber).toBeGreaterThanOrEqual(1);
      expect(be.bugLineNumber).toBeLessThanOrEqual(be.lines.length);

      const de = getPrBugSpotterChallenge({
        projectNumber: 3,
        roleId: "data_eng",
        preferredLanguage: lang,
        workingDay: 2,
      });
      expect(de.lines.length).toBeGreaterThanOrEqual(4);
      expect(de.lines.length).toBeLessThanOrEqual(6);
      expect(de.bugLineNumber).toBeGreaterThanOrEqual(1);
      expect(de.bugLineNumber).toBeLessThanOrEqual(de.lines.length);
    }

    const qaPy = getPrBugSpotterChallenge({
      projectNumber: 1,
      roleId: "auto_qa",
      preferredLanguage: "python",
      workingDay: 1,
    });
    expect(qaPy.stackLabel).toContain("Python");
    expect(qaPy.stackLabel).toContain("Playwright");

    const qaJava = getPrBugSpotterChallenge({
      projectNumber: 1,
      roleId: "auto_qa",
      preferredLanguage: "java",
      workingDay: 1,
    });
    expect(qaJava.stackLabel).toContain("Java");
    expect(qaJava.stackLabel).toContain("Selenium");

    const qaJs = getPrBugSpotterChallenge({
      projectNumber: 1,
      roleId: "auto_qa",
      preferredLanguage: "javascript",
      workingDay: 1,
    });
    expect(qaJs.stackLabel).toContain("JS");
    expect(qaJs.stackLabel).toContain("Playwright");
  });

  it("is deterministic for identical inputs and rotates on challengeOffset", () => {
    const a = getPrBugSpotterChallenge({
      projectNumber: 4,
      roleId: "frontend",
      preferredLanguage: "javascript",
      workingDay: 2,
    });
    const b = getPrBugSpotterChallenge({
      projectNumber: 4,
      roleId: "frontend",
      preferredLanguage: "javascript",
      workingDay: 2,
    });
    const next = getPrBugSpotterChallenge({
      projectNumber: 4,
      roleId: "frontend",
      preferredLanguage: "javascript",
      workingDay: 2,
      challengeOffset: 1,
    });

    expect(a).toEqual(b);
    expect(next.id).not.toBe(a.id);
  });

  it("contains zero third-party brand names in owned domain and component source files", () => {
    const ownedFiles = [
      "src/domain/pr-bug-spotter.ts",
      "src/components/workspace/SeniorPrBugSpotter.tsx",
    ];
    for (const relPath of ownedFiles) {
      const content = fs.readFileSync(path.join(ROOT, relPath), "utf8");
      expect(content).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
    }
  });

  it("renders SeniorPrBugSpotter collapsed by default in SSR with Start 60s Review toggle", () => {
    const html = renderToStaticMarkup(
      React.createElement(SeniorPrBugSpotter, {
        projectNumber: 1,
        roleId: "backend",
        preferredLanguage: "python",
        workingDay: 1,
      })
    );

    expect(html).toContain("60-Second Senior PR Bug-Spotter (Optional Bonus)");
    expect(html).toContain("Start 60s Review");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Step 1: Tap the buggy line");
    expect(html).not.toMatch(FORBIDDEN_THIRD_PARTY_BRANDS);
  });
});
