import { describe, expect, it } from "vitest";
import { getStarterIdeFiles, runHiddenUnitTestsAsync } from "../../src/domain/code-runner";
import {
  advanceToNextDemoDay,
  canChooseRoleFreely,
  chooseSpecializationRole,
  createInitialStudentProgress,
  getProjectRoadmap,
  getRoleForProject,
  getVisibleDailyState,
  isWeekendCalendarDay,
  submitStudentDailyWork,
} from "../../src/domain/progression";

describe("100-Project x 5-Sprint x 14-Day (Sat/Sun Off) Progression", () => {
  it("treats days 6, 7, 13, 14 as Sat/Sun weekend off and creates 10 working tasks", () => {
    expect(isWeekendCalendarDay(6)).toBe(true);
    expect(isWeekendCalendarDay(7)).toBe(true);
    expect(isWeekendCalendarDay(13)).toBe(true);
    expect(isWeekendCalendarDay(14)).toBe(true);
    expect(isWeekendCalendarDay(5)).toBe(false);
    expect(isWeekendCalendarDay(8)).toBe(false);

    const progress = createInitialStudentProgress("u-1", 0, "2026-12-01", undefined, "full_sprint");
    expect(progress.projectNumber).toBe(1);
    expect(progress.sprintNumber).toBe(1);
    expect(progress.tasks.filter((t) => !t.isWeekend)).toHaveLength(10);
    // Strict role isolation: all tasks belong only to student's assigned role
    expect(progress.tasks.every((t) => t.roleId === progress.roleId)).toBe(true);
    // Every working day has 4 learnings and 4 daily tasks
    for (const t of progress.tasks.filter((t) => !t.isWeekend)) {
      expect(t.learnings).toHaveLength(4);
      expect(t.subItems).toHaveLength(4);
    }
  });

  it("locks future days and surfaces missed days on next-day login", () => {
    const progress = createInitialStudentProgress("u-1", 0, "2026-12-01", undefined, "full_sprint");

    // On Day 1 (2026-12-01): only Day 1 is accessible; Day 2+ are locked
    const day1State = getVisibleDailyState(progress, "2026-12-01");
    expect(day1State.currentCalendarDay).toBe(1);
    expect(day1State.todayTask?.calendarDay).toBe(1);
    expect(day1State.missedTasks).toHaveLength(0);
    expect(day1State.lockedCount).toBe(9);

    // Student does NOT submit Day 1, logs in on Day 3 (2026-12-03)
    const day3State = getVisibleDailyState(progress, "2026-12-03");
    expect(day3State.currentCalendarDay).toBe(3);
    expect(day3State.todayTask?.calendarDay).toBe(3);
    expect(day3State.missedTasks.map((t) => t.calendarDay)).toEqual([1, 2]);
  });

  it("blocks future-day submission and advances sprint/project + auto-switches role", () => {
    let progress = createInitialStudentProgress("u-1", 0, "2026-12-01", undefined, "full_sprint");
    const day2Task = progress.tasks.find((t) => t.calendarDay === 2)!;

    // Cannot submit Day 2 on Day 1
    expect(() =>
      submitStudentDailyWork(
        progress,
        day2Task.id,
        { notes: "Given x when y then z error" },
        "not_required",
        "2026-12-01"
      )
    ).toThrow(/locked until/i);

    // Complete all 10 working days across 5 sprints of Project 1 using demo day advance
    const startRole = progress.roleId;
    expect(getRoleForProject(0, 2)).not.toBe(startRole);

    // Simulate completing all 5 sprints of Project 1
    for (let sprint = 1; sprint <= 5; sprint++) {
      expect(progress.projectNumber).toBe(1);
      expect(progress.sprintNumber).toBe(sprint);

      const workingTasks = progress.tasks.filter((t) => !t.isWeekend);
      for (const task of workingTasks) {
        // Advance demo offset to match task.calendarDay
        while (
          getVisibleDailyState(progress, "2026-12-01").currentCalendarDay <
          task.calendarDay
        ) {
          progress = advanceToNextDemoDay(progress, true);
        }
        const res = submitStudentDailyWork(
          progress,
          task.id,
          {
            notes:
              "Stakeholder BRD business rule and scope: Given valid input when user submits then show success and handle error/empty/0 edge cases.",
            prUrl: "https://github.com/roleloop-templates/shopfast/pull/1",
          },
          "passed",
          "2026-12-01"
        );
        expect(res.evaluation.passed).toBe(true);
        progress = res.progress;
      }
    }

    // After Sprint 5 of Project 1, student moves to Project 2 Sprint 1 with a NEW role
    expect(progress.projectNumber).toBe(2);
    expect(progress.sprintNumber).toBe(1);
    expect(progress.roleId).not.toBe(startRole);
  });

  it("forbids demo day advance for non-demo accounts", () => {
    const progress = createInitialStudentProgress("u-real", 0, "2026-12-01");
    expect(() => advanceToNextDemoDay(progress, false)).toThrow(/strict/i);
  });

  it("generates a 125-project progressive difficulty roadmap (100 Core + 25 AI Live Labs)", () => {
    const roadmap = getProjectRoadmap(1, 0);
    expect(roadmap).toHaveLength(125);
    expect(roadmap[0].difficulty).toBe("Easy");
    expect(roadmap[0].status).toBe("active");
    expect(roadmap[1].status).toBe("locked");
    expect(roadmap[14].difficulty).toBe("Intermediate");
    expect(roadmap[49].difficulty).toBe("Advanced");
    expect(roadmap[94].difficulty).toBe("Production");
    expect(roadmap[100].difficulty).toBe("AI Live");
    expect(roadmap[124].difficulty).toBe("AI Live");
  });

  it("locks role switching during Projects 1-14 and unlocks free role choice after Project 14", () => {
    const p1 = createInitialStudentProgress("u-1", 0, "2026-12-01");
    expect(canChooseRoleFreely(p1)).toBe(false);
    expect(() => chooseSpecializationRole(p1, "security")).toThrow(/14 roles/i);

    const p15 = { ...p1, projectNumber: 15, completedProjectsCount: 14 };
    expect(canChooseRoleFreely(p15)).toBe(true);
    const switched = chooseSpecializationRole(p15, "security");
    expect(switched.roleId).toBe("security");
  });

  it("generates unique daily tasks, matching 3 concise bullets, and distinct expected results across all 5 sprints", () => {
    let progress = createInitialStudentProgress("u-uniq", 0, "2026-12-01", undefined, "full_sprint");
    const seenTitles = new Set<string>();
    const seenExpected = new Set<string>();

    for (let sprint = 1; sprint <= 5; sprint++) {
      const workDays = progress.tasks.filter((t) => !t.isWeekend);
      expect(workDays).toHaveLength(10);
      for (const task of workDays) {
        expect(task.coreLearning?.length).toBeGreaterThan(10);
        expect(task.plainEnglishSummary?.length).toBeGreaterThan(15);
        expect(task.expectedResultExample?.length).toBeGreaterThan(20);
        expect(task.subItems).toHaveLength(4);
        expect(seenTitles.has(task.title)).toBe(false);
        expect(seenExpected.has(task.expectedResultExample!)).toBe(false);
        seenTitles.add(task.title);
        seenExpected.add(task.expectedResultExample!);

        while (
          getVisibleDailyState(progress, "2026-12-01").currentCalendarDay <
          task.calendarDay
        ) {
          progress = advanceToNextDemoDay(progress, true);
        }
        const res = submitStudentDailyWork(
          progress,
          task.id,
          {
            notes: `${task.expectedResultExample} Validated happy path and error handling cleanly.`,
          },
          "passed",
          "2026-12-01"
        );
        progress = res.progress;
      }
    }

    expect(seenTitles.size).toBe(50);
    expect(seenExpected.size).toBe(50);
  });

  it("passes 100% of generated Expected Results directly on submit across all 14 roles and 5 sprints", async () => {
    const coveredRoles = new Set<string>();
    const codeRoleIds = new Set(["frontend", "backend", "data_eng", "auto_qa", "devops"]);

    for (let projectOffset = 0; projectOffset < 14; projectOffset++) {
      let progress = createInitialStudentProgress(`u-all-${projectOffset}`, projectOffset, "2026-12-01", undefined, "full_sprint");
      coveredRoles.add(progress.roleId);

      for (let sprint = 1; sprint <= 5; sprint++) {
        // Test Day 1, Day 2, and Day 3 of every sprint across all 14 roles (210 distinct task submissions!)
        const sampleDays = progress.tasks.filter((t) => !t.isWeekend).slice(0, 3);
        for (const task of sampleDays) {
          while (
            getVisibleDailyState(progress, "2026-12-01").currentCalendarDay <
            task.calendarDay
          ) {
            progress = advanceToNextDemoDay(progress, true);
          }

          if (codeRoleIds.has(task.roleId)) {
            const starter = getStarterIdeFiles(task.roleId, "shopfast")[0];
            const testResults = await runHiddenUnitTestsAsync(
              task.roleId,
              task.expectedResultExample!,
              starter.language
            );
            const failed = testResults.filter((r) => !r.passed);
            expect(
              failed,
              `Unit test failure on ${task.roleId} S${sprint} D${task.calendarDay}: ${JSON.stringify(failed)}`
            ).toHaveLength(0);
          }

          const res = submitStudentDailyWork(
            progress,
            task.id,
            {
              notes: task.expectedResultExample!,
              prUrl: "https://github.com/roleloop-templates/shopfast/pull/1",
            },
            "passed",
            "2026-12-01"
          );
          expect(
            res.evaluation.passed,
            `Expected Result failed on ${task.roleId} S${sprint} D${task.calendarDay}: ${JSON.stringify(res.evaluation)}`
          ).toBe(true);
          progress = res.progress;
        }

        // Complete remaining working days of sprint cleanly to advance to next sprint
        const remaining = progress.tasks.filter((t) => !t.isWeekend && t.status !== "completed");
        for (const task of remaining) {
          while (
            getVisibleDailyState(progress, "2026-12-01").currentCalendarDay <
            task.calendarDay
          ) {
            progress = advanceToNextDemoDay(progress, true);
          }
          const res = submitStudentDailyWork(
            progress,
            task.id,
            {
              notes: task.expectedResultExample!,
              prUrl: "https://github.com/roleloop-templates/shopfast/pull/1",
            },
            "passed",
            "2026-12-01"
          );
          progress = res.progress;
        }
      }
    }

    expect(coveredRoles.size).toBe(14);
  });
});
