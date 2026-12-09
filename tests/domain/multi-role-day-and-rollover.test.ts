import { describe, expect, it } from "vitest";
import { ROLE_CATALOG } from "../../src/domain/roles";
import type { RoleId } from "../../src/domain/types";
import {
  chooseRoleWithHybridAccess,
  createInitialStudentProgress,
  getCurrentCalendarDay,
  getNextUnlockDisplayLabel,
  getRoleloopCalendarDateIso,
  submitStudentDailyWork,
} from "../../src/domain/progression";
import {
  getStudentDailyWorkspace,
  registerStudent,
  resetStoreForTests,
  setPgWriteRecorderForTests,
  submitStudentDailyTask,
  switchSandboxRole,
} from "../../src/repositories/store";

describe("04:00 AM IST daily unlock & multi-role same-day task completion", () => {
  it("rolls over calendar date strictly at 04:00 AM IST (22:30 UTC previous day)", () => {
    const beforeUnlock = new Date("2026-12-07T22:29:59Z"); // Dec 8 03:59:59 AM IST
    const atUnlock = new Date("2026-12-07T22:30:00Z"); // Dec 8 04:00:00 AM IST

    expect(getNextUnlockDisplayLabel()).toBe("04:00 AM IST");
    expect(getRoleloopCalendarDateIso(beforeUnlock)).toBe("2026-12-07");
    expect(getRoleloopCalendarDateIso(atUnlock)).toBe("2026-12-08");

    const progress = createInitialStudentProgress("u-1", 0, "2026-12-07", "fullstack_backend");
    expect(getCurrentCalendarDay(progress, getRoleloopCalendarDateIso(beforeUnlock))).toBe(1);
    expect(getCurrentCalendarDay(progress, getRoleloopCalendarDateIso(atUnlock))).toBe(2);
  });

  it("lets a Pro/hybrid student complete Day 1 across multiple roles (even all 14) while locking Day 2 until 04:00 AM IST", () => {
    const day1Date = "2026-12-08";
    const proUser = {
      id: "u-pro-multi",
      userType: "student" as const,
      planTier: "pro" as const,
      planSelectionPending: false,
      graduationYear: 2027,
    };

    let progress = createInitialStudentProgress(proUser.id, 0, day1Date, "fullstack_backend");
    const allRoles = Object.keys(ROLE_CATALOG) as RoleId[];

    const passingNote =
      "Implement complete validation, guard empty/0/negative inputs cleanly with HTTP 400, verify happy path 200 OK, check edge cases and tests.";

    for (const rId of allRoles) {
      progress = chooseRoleWithHybridAccess(progress, proUser, rId);
      const day1Task = progress.tasks.find((t) => t.calendarDay === 1);
      expect(day1Task).toBeDefined();
      expect(day1Task?.roleId).toBe(rId);
      expect(day1Task?.status).toBe("pending");

      const submission = day1Task?.expectedResultExample || passingNote;
      const res = submitStudentDailyWork(
        progress,
        day1Task!.id,
        { notes: submission },
        "passed",
        day1Date
      );
      expect(res.evaluation.passed).toBe(true);
      progress = res.progress;

      // Day 2 remains locked even after completing Day 1 in this role
      const day2Task = progress.tasks.find((t) => t.calendarDay === 2);
      expect(day2Task).toBeDefined();
      expect(() =>
        submitStudentDailyWork(
          progress,
          day2Task!.id,
          { notes: submission },
          "passed",
          day1Date
        )
      ).toThrow(/04:00 AM IST/);
    }

    expect(progress.rolesExperienced?.length).toBe(14);

    // Switching back to the very first role still preserves Day 1 as completed!
    const backToFirst = chooseRoleWithHybridAccess(progress, proUser, allRoles[0]);
    const retainedDay1 = backToFirst.tasks.find((t) => t.calendarDay === 1);
    expect(retainedDay1?.status).toBe("completed");
  });

  it("handles 3,000 registered students with sub-second scoped workspace lookups and single-row PG writes", () => {
    resetStoreForTests();
    const writes: Array<{ table: string; id: string }> = [];
    setPgWriteRecorderForTests((table, id) => {
      writes.push({ table, id });
    });

    try {
      const startReg = performance.now();
      let lastStudentId = "";
      for (let i = 0; i < 3000; i++) {
        const res = registerStudent({
          name: `Scale Student ${i}`,
          email: `scale_${i}@testmail.in`,
          isIndividualLearner: true,
          graduationYear: 2026,
          githubUsername: `scale_u_${i}`,
          emailVerified: true,
          requireOnboarding: true,
        });
        lastStudentId = res.user.id;
      }
      const regMs = performance.now() - startReg;
      expect(regMs).toBeLessThan(30_000);

      const campusTarget = registerStudent({
        name: "Campus Target Student",
        email: "campus_target_3000@vit.ac.in",
        institutionCode: "VIT-2026",
        graduationYear: 2026,
        githubUsername: "campus_target_3000",
        emailVerified: true,
      });

      writes.length = 0;
      const startAction = performance.now();
      const targetId = campusTarget.user.id;
      const ws1 = getStudentDailyWorkspace(targetId);
      const todayTask = ws1.dailyState.todayTask!;
      submitStudentDailyTask(
        targetId,
        todayTask.id,
        { notes: todayTask.expectedResultExample || "Valid complete implementation" },
        "passed"
      );
      const switched = switchSandboxRole(targetId, "backend");
      const actionMs = performance.now() - startAction;

      expect(actionMs).toBeLessThan(1000);
      expect(switched.rolesCompletedToday).toContain(ws1.progress.roleId);
      expect(switched.progress.tasks.find((t) => t.calendarDay === ws1.dailyState.currentCalendarDay)?.status).toBe("pending");
      expect(writes.every((w) => w.id === targetId)).toBe(true);
      expect(getStudentDailyWorkspace(lastStudentId).progress.projectNumber).toBe(1);
    } finally {
      setPgWriteRecorderForTests(null);
    }
  }, 45_000);
});
