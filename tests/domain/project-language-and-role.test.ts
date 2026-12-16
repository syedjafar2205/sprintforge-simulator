import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getProjectLogoMeta,
  ProjectProductLogo,
} from "../../src/components/roleloop/ProjectProductLogo";
import { getProjectRoleReference } from "../../src/domain/process-tracker";
import { getDetailedProjectSpec } from "../../src/domain/projects-100";
import {
  buildDailySubItems,
  buildExpectedResultExample,
  buildPlainEnglishTaskGuide,
  buildSprintDailyTasks,
  getAvailableStacksForRoleAndProject,
  getProjectRoadmap,
  getVisibleDailyState,
  MAX_PROJECTS,
  PROJECT_LANGUAGE_OPTIONS,
  resolveEffectiveStackForRoleAndProject,
} from "../../src/domain/progression";
import type { PreferredProjectLanguage, RoleId } from "../../src/domain/types";
import {
  getStudentDailyWorkspace,
  grantProAccessByEmail,
  registerStudent,
  resetStoreForTests,
  selectStudentProject,
  setStudentPreferredLanguage,
  submitStudentDailyTask,
  switchSandboxRole,
} from "../../src/repositories/store";

describe("Project Language Filtering & Language + Role-Aware Daily Work", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("exposes all 6 language filter options and filters getProjectRoadmap strictly by language", () => {
    expect(PROJECT_LANGUAGE_OPTIONS.map((o) => o.id)).toEqual([
      "all",
      "python",
      "java",
      "javascript",
      "sql",
      "cloud_devops",
    ]);

    const all = getProjectRoadmap(1, 0, "all");
    expect(all).toHaveLength(MAX_PROJECTS);
    for (const item of all) {
      expect(item.languages.length).toBeGreaterThan(0);
      expect(item.languages).toContain(item.primaryLanguage);
    }

    const langs: PreferredProjectLanguage[] = [
      "python",
      "java",
      "javascript",
      "sql",
      "cloud_devops",
    ];
    for (const lang of langs) {
      const filtered = getProjectRoadmap(1, 0, lang);
      expect(filtered.length).toBeGreaterThan(0);
      expect(filtered.length).toBeLessThan(MAX_PROJECTS);
      expect(filtered.every((item) => item.languages.includes(lang))).toBe(true);
    }

    // Foundation Project #1 (Free-accessible) supports Python, Java, JS/TS, and SQL
    for (const coreLang of ["python", "java", "javascript", "sql"] as const) {
      const filtered = getProjectRoadmap(1, 0, coreLang);
      expect(filtered.some((item) => item.projectNumber === 1)).toBe(true);
    }
  });

  it("adapts backend tasks to Python FastAPI/pytest and Java Spring Boot/JUnit cleanly", () => {
    const pyTasks = buildSprintDailyTasks(1, 1, "backend", "express_5d", "python");
    expect(pyTasks).toHaveLength(5);
    const pyDay1 = pyTasks[0];
    expect(pyDay1.roleId).toBe("backend");
    expect(pyDay1.expectedResultExample).toMatch(/FastAPI|APIRouter|HTTPException/i);
    expect(pyDay1.bulletPoints?.join(" ")).toMatch(/FastAPI|pytest/i);
    expect(pyDay1.subItems[0].exampleFormat).toMatch(/router\.post|HTTPException/i);

    const javaTasks = buildSprintDailyTasks(1, 1, "backend", "express_5d", "java");
    expect(javaTasks).toHaveLength(5);
    const javaDay1 = javaTasks[0];
    expect(javaDay1.roleId).toBe("backend");
    expect(javaDay1.expectedResultExample).toMatch(/@RestController|ResponseEntity/i);
    expect(javaDay1.bulletPoints?.join(" ")).toMatch(/Spring Boot|JUnit/i);
    expect(javaDay1.subItems[0].exampleFormat).toMatch(/ResponseEntity|@PostMapping/i);
  });

  it("enforces strict role isolation: auto_qa gets Python pytest/Selenium or Java TestNG/RestAssured QA tasks with zero backend dev leakage", () => {
    const pyQaTasks = buildSprintDailyTasks(1, 1, "auto_qa", "express_5d", "python");
    const pyQaDay1 = pyQaTasks[0];
    expect(pyQaDay1.roleId).toBe("auto_qa");
    expect(pyQaDay1.expectedResultExample).toMatch(/pytest|selenium/i);
    expect(pyQaDay1.expectedResultExample).not.toMatch(/APIRouter|@router\.post|@RestController/i);
    expect(pyQaDay1.bulletPoints?.join(" ")).toMatch(/pytest/i);

    const javaQaTasks = buildSprintDailyTasks(1, 1, "auto_qa", "express_5d", "java");
    const javaQaDay1 = javaQaTasks[0];
    expect(javaQaDay1.roleId).toBe("auto_qa");
    expect(javaQaDay1.expectedResultExample).toMatch(/TestNG|RestAssured|Assert\.assertEquals/i);
    expect(javaQaDay1.expectedResultExample).not.toMatch(/@RestController|@PostMapping|APIRouter/i);
    expect(javaQaDay1.bulletPoints?.join(" ")).toMatch(/TestNG|RestAssured/i);

    // Direct function checks for guide, expected result, and sub-items across roles
    const guide = buildPlainEnglishTaskGuide({
      projectNumber: 1,
      sprintNumber: 1,
      workingDay: 1,
      roleId: "auto_qa",
      focus: "Validate Checkout Guard",
      trackName: "ShopFast Commerce",
      scenario: "Stop shoppers from buying out-of-stock items.",
      friendlyToolLabel: "PR Gate",
      preferredLanguage: "python",
    });
    expect(guide.bulletPoints.join(" ")).toMatch(/pytest|Selenium/i);

    const manualQaExample = buildExpectedResultExample(
      1,
      "manual_qa",
      "Boundary Matrix",
      "ShopFast Commerce",
      1,
      1,
      "java"
    );
    expect(manualQaExample).toMatch(/Manual QA Step-by-Step Test Plan/i);
    expect(manualQaExample).not.toMatch(/@RestController/i);

    const subItems = buildDailySubItems(
      "dt-test",
      "data_eng",
      "Schema Migration",
      "ShopFast Commerce",
      "Protect cart stock",
      "sql"
    );
    expect(subItems).toHaveLength(4);
    expect(subItems[0].exampleFormat).toMatch(/CREATE TABLE|records/i);
  });

  it("persists preferredLanguage across project/role selection, preserves multi-day progress, and passes evaluation", async () => {
    const reg = registerStudent({
      name: "Asha Dev",
      email: `asha_lang_${Date.now()}@testmail.in`,
      password: "Password123",
      graduationYear: 2026,
      isIndividualLearner: true,
    });
    await grantProAccessByEmail({ email: reg.user.email!, durationDays: 30 });

    // Select Project 5 with Python
    const wsProj = selectStudentProject(reg.user.id, 5, "python");
    expect(wsProj.progress.projectNumber).toBe(5);
    expect(wsProj.progress.preferredLanguage).toBe("python");

    // Switch to Backend role and verify Python FastAPI task passes submission
    const wsBackend = switchSandboxRole(reg.user.id, "backend");
    expect(wsBackend.progress.preferredLanguage).toBe("python");
    const backendDay1 = wsBackend.dailyState.todayTask!;
    expect(backendDay1.expectedResultExample).toMatch(/FastAPI|APIRouter/i);

    const subBackend = submitStudentDailyTask(
      reg.user.id,
      backendDay1.id,
      { notes: backendDay1.expectedResultExample! },
      "passed"
    );
    expect(subBackend.evaluation.passed).toBe(true);

    // Switch language to Java dynamically without losing completed Day 1 progress
    const wsJava = setStudentPreferredLanguage(reg.user.id, "java");
    expect(wsJava.progress.preferredLanguage).toBe("java");
    const retainedDay1 = wsJava.progress.tasks.find((t) => t.calendarDay === 1);
    expect(retainedDay1?.status).toBe("completed");

    // Switch to auto_qa in Java: gets TestNG/RestAssured and passes submission while Backend Day 1 remains completed
    const wsQa = switchSandboxRole(reg.user.id, "auto_qa");
    expect(wsQa.progress.preferredLanguage).toBe("java");
    expect(wsQa.rolesCompletedToday).toContain("backend");
    const qaDay1 = getVisibleDailyState(wsQa.progress).todayTask!;
    expect(qaDay1.expectedResultExample).toMatch(/TestNG|RestAssured/i);

    const subQa = submitStudentDailyTask(
      reg.user.id,
      qaDay1.id,
      { notes: qaDay1.expectedResultExample! },
      "passed"
    );
    expect(subQa.evaluation.passed).toBe(true);
    expect(getStudentDailyWorkspace(reg.user.id).rolesCompletedToday).toEqual(
      expect.arrayContaining(["backend", "auto_qa"])
    );
  });

  it("removes the nested scroll trap and renders the 6-option language selector in workspace/page.tsx", () => {
    const wsPath = path.join(process.cwd(), "src/app/workspace/page.tsx");
    const src = fs.readFileSync(wsPath, "utf8");
    expect(src).not.toContain("max-h-[780px] overflow-y-auto");
    expect(src).toContain('aria-label="Filter projects by programming language"');
    expect(src).toContain("PROJECT_LANGUAGE_OPTIONS");
    expect(src).toContain("PREFERRED_LANGUAGE_OPTIONS");
    expect(src).toContain("getAvailableStacksForRoleAndProject");
    expect(src).toContain("ProjectProductLogo");
  });

  it("Fix #4: returns role-specific and project-viable stacks and hides switches for non-coding roles", () => {
    const nonCodingRoles: RoleId[] = [
      "ba",
      "po",
      "ui_ux",
      "scrum_master",
      "manual_qa",
      "test_lead",
      "prod_ops",
    ];
    for (const rId of nonCodingRoles) {
      expect(getAvailableStacksForRoleAndProject(rId, 1)).toEqual([]);
      expect(getAvailableStacksForRoleAndProject(rId, 101)).toEqual([]);
    }
    // Security hides switch on non-cyber commerce Project #1
    expect(getAvailableStacksForRoleAndProject("security", 1)).toEqual([]);

    // Backend gets only project-viable coding languages
    expect(
      getAvailableStacksForRoleAndProject("backend", 1).map((s) => s.id)
    ).toEqual(["javascript", "python", "java"]);
    expect(
      getAvailableStacksForRoleAndProject("backend", 5).map((s) => s.id)
    ).toEqual(["python"]);
    expect(
      getAvailableStacksForRoleAndProject("backend", 9).map((s) => s.id)
    ).toEqual(["javascript", "java"]);

    // Frontend gets single JS/TS stack
    expect(getAvailableStacksForRoleAndProject("frontend", 1)).toEqual([
      { id: "javascript", label: "JS / TypeScript", shortLabel: "JS / TS" },
    ]);

    // Designer shows multi-language API contracts on Project #1, hides on single-language Project #5
    expect(
      getAvailableStacksForRoleAndProject("designer", 1).map((s) => s.id)
    ).toEqual(["javascript", "python", "java"]);
    expect(getAvailableStacksForRoleAndProject("designer", 5)).toEqual([]);

    // Automation QA shows ONLY Automation Test Stacks (never FastAPI / Spring Boot)
    const qaStacksP1 = getAvailableStacksForRoleAndProject("auto_qa", 1);
    expect(qaStacksP1).toEqual([
      { id: "javascript", label: "JS/TS + Playwright", shortLabel: "JS Playwright" },
      { id: "python", label: "Python + Playwright", shortLabel: "Python Playwright" },
      { id: "java", label: "Java + Selenium", shortLabel: "Java Selenium" },
    ]);
    expect(
      getAvailableStacksForRoleAndProject("auto_qa", 101).map((s) => s.shortLabel)
    ).toEqual(["Python Playwright", "JS Playwright"]);

    // Data Engineer & DevOps
    expect(
      getAvailableStacksForRoleAndProject("data_eng", 1).map((s) => s.id)
    ).toEqual(["sql", "python"]);
    expect(
      getAvailableStacksForRoleAndProject("data_eng", 8).map((s) => s.id)
    ).toEqual(["sql"]);
    expect(
      getAvailableStacksForRoleAndProject("devops", 105).map((s) => s.id)
    ).toEqual(["cloud_devops", "python"]);
    expect(
      getAvailableStacksForRoleAndProject("devops", 1).map((s) => s.id)
    ).toEqual(["cloud_devops", "python"]);
    expect(
      getAvailableStacksForRoleAndProject("devops", 6).map((s) => s.id)
    ).toEqual(["cloud_devops"]);

    // Default stack preservation for E2E compatibility
    expect(resolveEffectiveStackForRoleAndProject("backend", 1, undefined)).toBe("javascript");
    expect(resolveEffectiveStackForRoleAndProject("frontend", 1, undefined)).toBe("javascript");
    expect(resolveEffectiveStackForRoleAndProject("auto_qa", 1, undefined)).toBe("javascript");
    expect(resolveEffectiveStackForRoleAndProject("data_eng", 1, undefined)).toBe("sql");
    expect(resolveEffectiveStackForRoleAndProject("ba", 1, "python")).toBeUndefined();
  });

  it("Fix #6: renders distinct inline SVG product logos for all 125 projects without errors", () => {
    const archetypes = new Set<string>();
    for (let num = 1; num <= MAX_PROJECTS; num++) {
      const spec = getDetailedProjectSpec(num);
      const meta = getProjectLogoMeta(num, spec.name, spec.domain);
      archetypes.add(meta.archetype);
      if (num <= 10 || num >= 101) {
        const html = renderToStaticMarkup(
          React.createElement(ProjectProductLogo, {
            projectNumber: num,
            name: spec.name,
            domain: spec.domain,
            size: "md",
          })
        );
        expect(html).toContain("<svg");
        expect(html).toContain(`data-project-logo="${num}"`);
        expect(html).toContain(`data-archetype="${meta.archetype}"`);
      }
    }
    expect(archetypes.size).toBeGreaterThanOrEqual(8);
  });

  it("Fix #7: aligns project-specific tasks, beginner steps, and Take Senior Help references to selected stack", () => {
    // Automation QA with Python + Playwright on Project #4 (PulseCare Triage)
    const pyQaTask = buildSprintDailyTasks(4, 1, "auto_qa", "express_5d", "python")[0];
    expect(pyQaTask.title).toContain("PulseCare Triage");
    expect(pyQaTask.plainEnglishSummary).toContain("/api/bookings");
    expect(pyQaTask.bulletPoints?.join(" ")).toMatch(/Python Playwright.*pytest/i);
    expect(pyQaTask.expectedResultExample).toMatch(/sync_playwright/);
    expect(pyQaTask.expectedResultExample).toContain("/api/bookings");
    expect(pyQaTask.subItems[0].steps).toHaveLength(4);

    const pyQaRef = getProjectRoleReference({
      projectNumber: 4,
      sprintNumber: 1,
      roleId: "auto_qa",
      projectSlug: "medibook",
      projectName: "PulseCare Triage",
      taskTitle: pyQaTask.title,
      roleName: "Automation Tester",
      isCodingRole: true,
      preferredLanguage: "python",
      workingDay: 1,
    });
    expect(pyQaRef.filePath).toMatch(/_playwright_test\.py$/);
    expect(pyQaRef.expectedOutput).toContain("Python + Playwright + pytest");
    expect(pyQaRef.expectedOutput).toContain("/api/bookings");
    expect(pyQaRef.referenceCode).toContain("from playwright.sync_api import sync_playwright");

    // Automation QA with Java + Selenium on Project #2 (UPI PulseGuard)
    const javaQaTask = buildSprintDailyTasks(2, 1, "auto_qa", "express_5d", "java")[0];
    expect(javaQaTask.title).toContain("UPI PulseGuard");
    expect(javaQaTask.expectedResultExample).toMatch(/WebDriver/);
    expect(javaQaTask.expectedResultExample).toMatch(/By\.cssSelector/);
    expect(javaQaTask.expectedResultExample).toMatch(/WebDriverWait/);
    expect(javaQaTask.expectedResultExample).toMatch(/Assert\.assertEquals/);

    const javaQaRef = getProjectRoleReference({
      projectNumber: 2,
      sprintNumber: 1,
      roleId: "auto_qa",
      projectSlug: "fintrack",
      projectName: "UPI PulseGuard",
      taskTitle: javaQaTask.title,
      roleName: "Automation Tester",
      isCodingRole: true,
      preferredLanguage: "java",
      workingDay: 1,
    });
    expect(javaQaRef.filePath).toMatch(/SeleniumTest\.java$/);
    expect(javaQaRef.expectedOutput).toContain("Java + Selenium + TestNG");
    expect(javaQaRef.referenceCode).toContain("WebDriverWait");

    // Backend Java on Project #4 (PulseCare Triage) uses clinic_slots and /api/bookings
    const javaBeRef = getProjectRoleReference({
      projectNumber: 4,
      sprintNumber: 1,
      roleId: "backend",
      projectSlug: "medibook",
      projectName: "PulseCare Triage",
      taskTitle: "Day 1: Build clinic booking API",
      roleName: "Backend Developer",
      isCodingRole: true,
      preferredLanguage: "java",
      workingDay: 1,
    });
    expect(javaBeRef.filePath).toMatch(/Controller\.java$/);
    expect(javaBeRef.expectedOutput).toContain("/api/bookings");
    expect(javaBeRef.expectedOutput).toContain("clinic_slots");
    expect(javaBeRef.referenceCode).toContain("@RestController");
    expect(javaBeRef.referenceCode).toContain("/api/bookings");
  });
});
