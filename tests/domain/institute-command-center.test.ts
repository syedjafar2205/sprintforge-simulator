import { describe, expect, it } from "vitest";
import {
  buildAtRiskReminderCsv,
  buildAtRiskReminderText,
  buildCampusLeaderboard,
  buildDepartmentComparison,
  buildGraduationYearComparison,
  buildIntegritySummary,
  buildShortlistCsv,
  buildWeeklyTargetProgress,
  filterPlacementShortlist,
  type InstituteCohortRowInput,
} from "../../src/domain/institute-command-center";
import {
  getInstituteDashboard,
  nudgeAtRiskStudentsByInstitute,
  resetStoreForTests,
  setInstituteWeeklyTarget,
} from "../../src/repositories/store";

const SAMPLE_ROWS: InstituteCohortRowInput[] = [
  {
    user: {
      id: "u1",
      name: "Ananya Sharma",
      email: "ananya@vit.ac.in",
      userType: "student",
      githubUsername: "ananya_dev",
      college: "VIT Vellore",
      institutionId: "inst-vit",
      department: "CSE",
      graduationYear: 2026,
    },
    projectNumber: 3,
    sprintNumber: 2,
    roleId: "backend",
    roleName: "Backend Developer",
    rolesCovered: 8,
    completedTasksCount: 9,
    missedCount: 0,
    status: "specialized",
  },
  {
    user: {
      id: "u2",
      name: "Rohan Verma",
      email: "rohan@vit.ac.in",
      userType: "student",
      githubUsername: "rohan_qa",
      college: "VIT Vellore",
      institutionId: "inst-vit",
      department: "ECE",
      graduationYear: 2027,
    },
    projectNumber: 1,
    sprintNumber: 1,
    roleId: "auto_qa",
    roleName: "Automation Tester",
    rolesCovered: 1,
    completedTasksCount: 0,
    missedCount: 3,
    status: "at_risk",
  },
];

describe("Institute Placement Command Center (Zero-Cost 8-Feature Suite)", () => {
  it("filters placement drive shortlists accurately and exports clean CSV with portfolio links", () => {
    const shortlisted = filterPlacementShortlist(SAMPLE_ROWS, {
      minReadinessPct: 65,
      minCompletedTasks: 5,
      roleId: "backend",
      department: "CSE",
      graduationYear: "2026",
      status: "all",
    });
    expect(shortlisted).toHaveLength(1);
    expect(shortlisted[0]!.user.name).toBe("Ananya Sharma");
    expect(shortlisted[0]!.readinessPct).toBeGreaterThanOrEqual(75);

    const csv = buildShortlistCsv(shortlisted, "TCS Prime 2026");
    expect(csv).toContain("Drive Name,Student Name,Email,Department");
    expect(csv).toContain("TCS Prime 2026");
    expect(csv).toContain("https://www.roleloop.in/portfolio/ananya_dev");
  });

  it("computes department-wise comparison, graduation year breakdown, and top-20 leaderboard", () => {
    const depts = buildDepartmentComparison(SAMPLE_ROWS);
    expect(depts).toHaveLength(2);
    expect(depts[0]!.department).toBe("CSE");
    expect(depts[0]!.avgReadinessPct).toBeGreaterThan(depts[1]!.avgReadinessPct);

    const years = buildGraduationYearComparison(SAMPLE_ROWS);
    expect(years.map((y) => y.graduationYear)).toEqual([2026, 2027]);

    const board = buildCampusLeaderboard(SAMPLE_ROWS, 20);
    expect(board[0]!.rank).toBe(1);
    expect(board[0]!.name).toBe("Ananya Sharma");
    expect(board[0]!.badge).toBe("Placement Star");
  });

  it("generates at-risk WhatsApp reminder text, CSV, integrity score, and weekly target progress", () => {
    const reminderText = buildAtRiskReminderText(SAMPLE_ROWS, "VIT Vellore");
    expect(reminderText).toContain("Rohan Verma");
    expect(reminderText).not.toContain("Ananya Sharma");

    const reminderCsv = buildAtRiskReminderCsv(SAMPLE_ROWS);
    expect(reminderCsv).toContain("rohan@vit.ac.in");

    const integrity = buildIntegritySummary({
      duplicateAlerts: [{ studentAGithub: "a", studentBGithub: "b", similarityPct: 92 }],
      pasteRiskAlerts: [{ githubUsername: "b", pasteRatioPct: 88 }],
      totalStudents: 20,
    });
    expect(integrity.totalFlaggedStudents).toBe(2);
    expect(integrity.integrityScorePct).toBe(90);
    expect(integrity.band).toBe("excellent");

    const progress = buildWeeklyTargetProgress(SAMPLE_ROWS, {
      id: "wt-1",
      title: "Finish 3 tasks",
      description: "Weekly placement milestone",
      dueDate: "Friday 6 PM",
      minTasksGoal: 3,
      publishedAt: new Date().toISOString(),
    });
    expect(progress.completedCount).toBe(1);
    expect(progress.completionPct).toBe(50);
  });

  it("persists weekly campus targets and sends bulk at-risk in-app nudges in store", () => {
    resetStoreForTests();
    const updated = setInstituteWeeklyTarget("inst-vit", {
      title: "Complete Qualifier Mock #1 + 3 SQL Tasks",
      description: "Required before next week's shortlist.",
      dueDate: "Friday 6 PM",
      minTasksGoal: 3,
    });
    expect(updated.weeklyTarget?.title).toBe("Complete Qualifier Mock #1 + 3 SQL Tasks");

    const dash = getInstituteDashboard("inst-vit");
    expect(dash.institution.weeklyTarget?.minTasksGoal).toBe(3);

    const nudgeRes = nudgeAtRiskStudentsByInstitute(
      "inst-vit",
      "Please complete today's sprint task."
    );
    expect(typeof nudgeRes.nudgedCount).toBe("number");
    expect(nudgeRes.nudgedCount).toBeGreaterThanOrEqual(0);

    const cleared = setInstituteWeeklyTarget("inst-vit", null);
    expect(cleared.weeklyTarget).toBeNull();
  });

  it("neutralizes CSV formula injection payloads in shortlist and at-risk exports", () => {
    const formulaRow: InstituteCohortRowInput = {
      ...SAMPLE_ROWS[0]!,
      user: {
        ...SAMPLE_ROWS[0]!.user,
        name: "=CMD()",
        department: "+SUM(A1:A2)",
      },
      status: "at_risk",
    };

    const shortlistCsv = buildShortlistCsv(
      [{ ...formulaRow, readinessPct: 80, departmentLabel: "+SUM(A1:A2)" }],
      "@MALICIOUS_DRIVE"
    );
    expect(shortlistCsv).toContain("'=CMD()");
    expect(shortlistCsv).toContain("'+SUM(A1:A2)");
    expect(shortlistCsv).toContain("'@MALICIOUS_DRIVE");

    const reminderCsv = buildAtRiskReminderCsv([formulaRow]);
    expect(reminderCsv).toContain("'=CMD()");
    expect(reminderCsv).toContain("'+SUM(A1:A2)");
  });
});
