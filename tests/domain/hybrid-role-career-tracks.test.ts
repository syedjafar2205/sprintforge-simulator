import { beforeEach, describe, expect, it } from "vitest";
import {
  CAREER_TRACKS,
  canSwitchRoleInWorkspace,
  chooseRoleWithHybridAccess,
  createInitialStudentProgress,
  getCrossFunctionalStatus,
  getStartingRoleForTrack,
} from "../../src/domain/progression";
import type { User } from "../../src/domain/types";
import {
  registerStudent,
  completeStudentOnboarding,
  grantProAccessByEmail,
  resetStoreForTests,
  selectStudentProject,
  switchSandboxRole,
} from "../../src/repositories/store";

function makeStudent(overrides: Partial<User> = {}): User {
  return {
    id: "u-hybrid-1",
    name: "Test Student",
    email: "hybrid@student.edu",
    userType: "student",
    githubUsername: "hybrid_dev",
    college: "VIT",
    graduationYear: 2028,
    planTier: "free_trial",
    trialStartedAt: new Date().toISOString(),
    trialEndsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    ...overrides,
  };
}

describe("Best Hybrid Career Track & Role Switching Model", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("defines 5 target career tracks and maps starting roles cleanly", () => {
    expect(Object.keys(CAREER_TRACKS)).toEqual([
      "fullstack_backend",
      "frontend_ui",
      "data_ai",
      "qa_devops_sec",
      "full_14_rotation",
    ]);
    expect(getStartingRoleForTrack("fullstack_backend", 0)).toBe("backend");
    expect(getStartingRoleForTrack("frontend_ui", 0)).toBe("frontend");
    expect(getStartingRoleForTrack("data_ai", 0)).toBe("data_eng");
    expect(getStartingRoleForTrack("qa_devops_sec", 0)).toBe("auto_qa");
    expect(getStartingRoleForTrack("full_14_rotation", 1)).toBe("po");
  });

  it("unlocks immediate 14-role switching for Pro or placement campus students OR after Sprint 1 (never forcing 14 projects), while gating Free Trial", () => {
    const p1 = createInitialStudentProgress("u-1", 0, "2026-12-01");
    const freeFoundation = makeStudent({ academicStage: "foundation", planTier: "free_trial" });
    expect(canSwitchRoleInWorkspace(p1, freeFoundation)).toBe(false);
    expect(() => chooseRoleWithHybridAccess(p1, freeFoundation, "security")).toThrow(
      /RoleLoop Pro/i
    );

    // Foundation Campus student (college license) unlocks switching after Sprint 1 without waiting 14 projects
    const campusFoundation = makeStudent({
      academicStage: "foundation",
      graduationYear: 2028,
      institutionId: "inst-vit",
      planTier: "free_trial",
    });
    expect(canSwitchRoleInWorkspace(p1, campusFoundation)).toBe(false);
    const afterSprint1 = { ...p1, sprintNumber: 2, completedSprintsCount: 1 };
    expect(canSwitchRoleInWorkspace(afterSprint1, campusFoundation)).toBe(true);
    const switchedSprint2 = chooseRoleWithHybridAccess(afterSprint1, campusFoundation, "security");
    expect(switchedSprint2.roleId).toBe("security");

    // Pro student switches any of the 14 roles immediately in Project 1 Sprint 1
    const proStudent = makeStudent({ planTier: "pro" });
    expect(canSwitchRoleInWorkspace(p1, proStudent)).toBe(true);
    expect(chooseRoleWithHybridAccess(p1, proStudent, "backend").roleId).toBe("backend");

    // Placement-year Campus student (e.g. Class of 2026) unlocks immediate switching cleanly in Sprint 1
    const placementCampus = makeStudent({
      academicStage: "placement",
      graduationYear: 2026,
      institutionId: "inst-vit",
    });
    expect(canSwitchRoleInWorkspace(p1, placementCampus)).toBe(true);
  });

  it("tracks Cross-Functional Engineering Badge across QA & PO experience", () => {
    const p1 = createInitialStudentProgress("u-cf", 0, "2026-12-01");
    const initialCf = getCrossFunctionalStatus(p1);
    expect(initialCf.badgeEarned).toBe(false);
    expect(initialCf.nudgeMessage).toContain("Finish 1 sprint in QA & 1 in PO");

    const withQa = {
      ...p1,
      roleId: "backend" as const,
      rolesExperienced: ["backend" as const, "auto_qa" as const],
    };
    expect(getCrossFunctionalStatus(withQa).badgeEarned).toBe(false);

    const withQaAndPo = {
      ...p1,
      roleId: "po" as const,
      rolesExperienced: ["backend" as const, "auto_qa" as const, "po" as const],
    };
    const earned = getCrossFunctionalStatus(withQaAndPo);
    expect(earned.badgeEarned).toBe(true);
    expect(earned.badgeLabel).toContain("Cross-Functional Engineering Badge");
  });

  it("persists chosen careerTrack in onboarding and allows Pro users to switch projects 1..100 & roles seamlessly", async () => {
    const { upsertOAuthStudent } = await import("../../src/repositories/store");
    const regUser = upsertOAuthStudent({
      provider: "google",
      oauthId: `g-track-${Date.now()}`,
      email: `kiran_track_${Date.now()}@testmail.in`,
      name: "Kiran Rao",
      emailVerified: true,
    });
    const onb = completeStudentOnboarding(regUser.id, {
      name: "Kiran Rao",
      joiningMode: "solo",
      college: "BMSCE",
      department: "CSE",
      graduationYear: 2026,
      careerTrack: "data_ai",
    });
    expect(onb.user.careerTrack).toBe("data_ai");

    // Pro student switching role & jumping directly to Project 12 from 100-Project Roadmap
    await grantProAccessByEmail({ email: regUser.email!, durationDays: 30 });
    const wsRole = switchSandboxRole(regUser.id, "backend");
    expect(wsRole.progress.roleId).toBe("backend");

    const wsProj = selectStudentProject(regUser.id, 12);
    expect(wsProj.progress.projectNumber).toBe(12);
    expect(wsProj.progress.sprintNumber).toBe(1);
    expect(wsProj.projectTrack.name.length).toBeGreaterThan(3);
  });
});
