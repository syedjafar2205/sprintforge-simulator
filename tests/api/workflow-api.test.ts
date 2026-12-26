import { describe, expect, it } from "vitest";
import { GET as getAdmin, POST as postAdmin } from "../../src/app/api/admin/route";
import { signSessionToken } from "../../src/domain/security";
import {
  addMentorFeedback,
  listUsers,
  addStandup,
  approveInstituteApplication,
  approveSubtaskPeerReview,
  closeActiveSprint,
  createGroup,
  findGroupByInviteCode,
  getGroupWorkspace,
  getInstituteDashboard,
  getPortfolioByUsername,
  getRecruiterShortlistByCode,
  getStudentDailyWorkspace,
  getSuperAdminOverview,
  grantProAccessByEmail,
  joinGroupWithRole,
  loginInstitute,
  loginOrRegisterUser,
  loginStudent,
  registerStudent,
  reportSubtaskBug,
  resetInstitutePasswordByAdmin,
  resetStoreForTests,
  resetStudentPasswordByInstitute,
  submitInstituteApplication,
  submitSprintDemo,
  submitStudentDailyTask,
  submitSubtaskArtifact,
  triggerSubtaskFallback,
} from "../../src/repositories/store";

describe("Store & end-to-end sprint workflow", () => {
  it("seeds Squad Alpha cleanly with Sprint 1 active and zero pre-seeded demo customers", () => {
    resetStoreForTests();
    const ws = getGroupWorkspace("group-alpha");
    expect(ws.group.currentPhase).toBe(1);
    expect(ws.group.currentSprint).toBe(1);
    expect(ws.group.minSeats).toBe(14);
    expect(ws.group.maxSeats).toBe(14);
    expect(ws.memberships).toHaveLength(0);
    expect(ws.stories.length).toBeGreaterThanOrEqual(2);
    expect(ws.subtasks.length).toBeGreaterThanOrEqual(14);
  });

  it("supports creating a group, joining with a role, and running a full story lifecycle", () => {
    resetStoreForTests();
    const { group } = createGroup({
      name: "Cohort 2026 Batch B",
      mentorId: "mentor-1",
      githubRepoUrl: "https://github.com/demo/cohort-b",
    });

    joinGroupWithRole(group.id, "u-new-1", "po");
    const ws = getGroupWorkspace(group.id);
    expect(ws.memberships.some((m) => m.userId === "u-new-1" && m.roleId === "po")).toBe(
      true
    );

    const feSubtask = ws.subtasks.find((s) => s.roleId === "frontend")!;

    // Weak submission fails hidden evaluation with errors & suggestions
    const failedEval = submitSubtaskArtifact(feSubtask.id, {
      submittedBy: "student-fe",
      artifactType: "github_pr",
      payload: { prUrl: "bad-url", notes: "done" },
      ciStatus: "pending",
    });
    expect(failedEval.evaluation.passed).toBe(false);
    expect(failedEval.evaluation.errors.length).toBeGreaterThan(0);
    expect(failedEval.evaluation.suggestions.length).toBeGreaterThan(0);
    expect(failedEval.subtask.status).toBe("in_progress");

    const afterPr = submitSubtaskArtifact(feSubtask.id, {
      submittedBy: "student-fe",
      artifactType: "github_pr",
      payload: {
        prUrl: "https://github.com/demo/cohort-b/pull/1",
        notes: "Built ProductGrid with loading skeleton, error state, and disabled stock button.",
      },
      ciStatus: "passed",
    });
    expect(afterPr.evaluation.passed).toBe(true);
    expect(afterPr.subtask.status).toBe("peer_review");

    const approved = approveSubtaskPeerReview(feSubtask.id, "student-be");
    expect(approved.status).toBe("done");

    const bugRes = reportSubtaskBug(feSubtask.storyId, "frontend", "student-qa", {
      title: "Button alignment off on 360px",
      steps: "Open mobile view",
      expected: "Aligned",
      actual: "Overlaps",
    });
    expect(bugRes.bugSubtask.status).toBe("bug_rework");

    const fallbackRes = triggerSubtaskFallback(bugRes.bugSubtask.id, "mentor-1", "mentor");
    expect(fallbackRes.subtask.isFallbackSimulated).toBe(true);
    expect(fallbackRes.subtask.status).toBe("done");

    const standup = addStandup({
      sprintId: ws.activeSprint.id,
      userId: "u-new-1",
      roleId: "po",
      yesterday: "Refined SHOP-101",
      today: "Reviewing Sprint 1 demo",
      blocker: "None",
    });
    expect(standup.id).toBeTruthy();

    const closed = closeActiveSprint(group.id);
    expect(closed.nextSprint.sprintNumber).toBe(2);

    const reg = registerStudent({
      name: "Portfolio Student",
      email: "portfolio.workflow@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "portfolio_workflow",
    });
    const portfolio = getPortfolioByUsername(reg.user.githubUsername);
    expect(portfolio).not.toBeNull();
    expect(portfolio?.verificationHash).toMatch(/^PROOF-/);
  });

  it("supports portable login, invite lookup, sprint demos, and mentor feedback", () => {
    resetStoreForTests();
    const user = loginOrRegisterUser({
      name: "Kiran Nair",
      email: "kiran@fresh.dev",
      githubUsername: "kiran_dev",
      userType: "student",
    });
    expect(user.id).toBeTruthy();

    const found = findGroupByInviteCode("VIT-SQ1");
    expect(found.id).toBe("group-alpha");

    const updatedSprint = submitSprintDemo("group-alpha", {
      demoUrl: "https://loom.com/share/demo-1",
      summary: "Shipped Catalog Grid & API",
      retroWentWell: "Fast PR reviews",
      retroImprove: "Earlier API contract handoff",
      submittedBy: "u-fe-1",
    });
    expect(updatedSprint.demo?.demoUrl).toBe("https://loom.com/share/demo-1");

    const ws = getGroupWorkspace("group-alpha");
    const feSub = ws.subtasks.find((s) => s.roleId === "frontend")!;
    const fb = addMentorFeedback({
      subtaskId: feSub.id,
      mentorId: "mentor-1",
      comment: "Clean error boundary implementation!",
    });
    expect(fb.mentorName).toBe("Prof. Karthik Nair");
  });

  it("enforces student registration with valid institution code and institute dashboard", () => {
    resetStoreForTests();

    // Unknown institution code must fail
    expect(() =>
      registerStudent({
        name: "Riya Sen",
        email: "riya@unknown.edu",
        institutionCode: "FAKE-999",
      })
    ).toThrow(/invalid institution code/i);

    // Valid company-provisioned code joins an open seat in the college squad
    const { user, institution, assignedGroup, assignedRole } = registerStudent({
      name: "Riya Sen",
      email: "riya@vit.ac.in",
      institutionCode: "VIT-2026",
    });
    expect(institution.id).toBe("inst-vit");
    expect(assignedGroup.institutionId).toBe("inst-vit");
    expect(assignedGroup.maxSeats).toBe(14);
    expect(assignedGroup.name).toContain("VIT Squad");
    expect(assignedRole).toBeTruthy();
    expect(loginStudent("riya@vit.ac.in").id).toBe(user.id);

    // Institute login & dashboard
    const inst = loginInstitute({
      code: "VIT-2026",
      adminEmail: "placement@vit.ac.in",
    });
    const dash = getInstituteDashboard(inst.id);
    expect(dash.projects.length).toBeGreaterThanOrEqual(1);
    expect(dash.students.some((s) => s.email === "riya@vit.ac.in")).toBe(true);
  });

  it("supports Campus Pilot application, Super-Admin approval, password-locked Institute login, and Recruiter Shortlist", () => {
    resetStoreForTests();

    const app = submitInstituteApplication({
      institutionName: "Anna University",
      adminEmail: "tpo@annauniv.ac.in",
      contactName: "Dr. Ramesh",
      contactPhone: "9876543210",
      city: "Chennai",
      requestedSeats: 14,
      password: "AnnaSecret99",
    });
    expect(app.status).toBe("pending");

    const approved = approveInstituteApplication({
      applicationId: app.id,
      code: "ANNA-2026",
      seatLimit: 14,
    });
    expect(approved.code).toBe("ANNA-2026");

    // Wrong password must fail
    expect(() =>
      loginInstitute({
        code: "ANNA-2026",
        adminEmail: "tpo@annauniv.ac.in",
        password: "WrongPassword1",
      })
    ).toThrow(/incorrect institute admin password/i);

    // Correct password succeeds
    const loggedIn = loginInstitute({
      code: "ANNA-2026",
      adminEmail: "tpo@annauniv.ac.in",
      password: "AnnaSecret99",
    });
    expect(loggedIn.id).toBe(approved.id);

    // Register a student under ANNA-2026 and verify Recruiter Shortlist Room
    registerStudent({
      name: "Meenakshi Sundaram",
      email: "meenakshi@annauniv.ac.in",
      institutionCode: "ANNA-2026",
      githubUsername: "meenakshi_dev",
      password: "StudentPass99",
    });

    const shortlist = getRecruiterShortlistByCode("ANNA-2026");
    expect(shortlist).not.toBeNull();
    expect(shortlist?.institutionName).toBe("Anna University");
    expect(
      shortlist?.candidates.some((c) => c.githubUsername === "meenakshi_dev")
    ).toBe(true);
  });

  it("supports Individual Self-Taught registration, daily portfolio deliverables, and admin password resets", () => {
    resetStoreForTests();

    const { user, institution } = registerStudent({
      name: "Kiran SelfTaught",
      email: "kiran@gmail.com",
      isIndividualLearner: true,
      department: "Self-Taught",
      graduationYear: 2026,
      githubUsername: "kiran_open",
      password: "OldPassword99",
    });
    expect(institution.code).toBe("OPEN-COHORT");
    expect(user.department).toBe("Self-Taught");

    // Complete subItem 1 on today's task and verify it surfaces on Recruiter Portfolio
    const ws = getStudentDailyWorkspace(user.id);
    const todayTask = ws.dailyState.todayTask!;
    submitStudentDailyTask(
      user.id,
      todayTask.id,
      {
        notes: todayTask.subItems[0].exampleFormat,
        prUrl: "https://github.com/roleloop/shopfast/pull/1",
      },
      "passed",
      todayTask.subItems[0].id
    );

    const portfolio = getPortfolioByUsername("kiran_open");
    expect(portfolio).not.toBeNull();
    expect(portfolio?.dailyDeliverables.length).toBeGreaterThanOrEqual(1);

    // Reset student password via Institute admin helper
    resetStudentPasswordByInstitute(institution.id, user.id, "NewStrong99");
    expect(() => loginStudent("kiran@gmail.com", "OldPassword99")).toThrow();
    expect(loginStudent("kiran@gmail.com", "NewStrong99").id).toBe(user.id);

    // Reset institute password via Super-Admin helper
    resetInstitutePasswordByAdmin("inst-vit", "VitAdminPass99");
    expect(() =>
      loginInstitute({
        code: "VIT-2026",
        adminEmail: "placement@vit.ac.in",
        password: "WrongPassword99",
      })
    ).toThrow();
    expect(
      loginInstitute({
        code: "VIT-2026",
        adminEmail: "placement@vit.ac.in",
        password: "VitAdminPass99",
      }).id
    ).toBe("inst-vit");
  });

  it("enforces superadmin auth on /api/admin reset_all_customers_day1 and wipes registered accounts cleanly to Day 1", async () => {
    resetStoreForTests();
    const { user: tempStudent } = registerStudent({
      name: "Temp Pitch Student",
      email: "temp.pitch@test.in",
      isIndividualLearner: true,
    });
    expect(listUsers().some((u) => u.id === tempStudent.id)).toBe(true);

    const unauthRes = await postAdmin(
      new Request("http://localhost/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "reset_all_customers_day1" }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin", type: "superadmin" })}`;
    const resetRes = await postAdmin(
      new Request("http://localhost/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: adminCookie },
        body: JSON.stringify({ action: "reset_all_customers_day1" }),
      })
    );
    expect(resetRes.status).toBe(200);
    const json = (await resetRes.json()) as {
      ok?: boolean;
      wipedCustomersCount?: number;
      demoDay?: number;
    };
    expect(json.ok).toBe(true);
    expect(json.demoDay).toBe(1);
    expect(json.wipedCustomersCount).toBeGreaterThanOrEqual(1);
    expect(listUsers().some((u) => u.id === tempStudent.id)).toBe(false);
    expect(listUsers().filter((u) => u.userType === "student")).toHaveLength(0);
  });

  it("exposes sanitized customer plans list (proActive, freeTrial, registeredPending) in /api/admin overview without secrets", async () => {
    resetStoreForTests();
    const { user: freeUser } = registerStudent({
      name: "Free Trial Learner",
      email: "free.learner@test.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const { user: proTarget } = registerStudent({
      name: "Pro Upgraded Learner",
      email: "pro.learner@test.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    await grantProAccessByEmail({ email: proTarget.email, durationDays: 365 });

    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin", type: "superadmin" })}`;
    const res = await getAdmin(
      new Request("http://localhost/api/admin", {
        method: "GET",
        headers: { cookie: adminCookie },
      })
    );
    expect(res.status).toBe(200);
    const overview = (await res.json()) as ReturnType<typeof getSuperAdminOverview>;
    expect(overview.customerCounts.total).toBeGreaterThanOrEqual(2);
    expect(overview.customerCounts.proActive).toBeGreaterThanOrEqual(1);
    const proRow = overview.customers.find((c) => c.id === proTarget.id);
    const freeRow = overview.customers.find((c) => c.id === freeUser.id);
    expect(proRow?.planCategory).toBe("pro_active");
    expect(proRow?.hasProAccess).toBe(true);
    expect(freeRow?.hasProAccess).toBe(false);
    expect(JSON.stringify(overview.customers)).not.toContain("passwordHash");
  });
});
