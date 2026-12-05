import { describe, expect, it } from "vitest";
import {
  addStandup,
  approveSubtaskPeerReview,
  closeActiveSprint,
  createGroup,
  getGroupWorkspace,
  getPortfolioByUsername,
  joinGroupWithRole,
  reportSubtaskBug,
  resetStoreForTests,
  submitSubtaskArtifact,
  triggerSubtaskFallback,
} from "../../src/repositories/store";

describe("Store & end-to-end sprint workflow", () => {
  it("seeds a 12-student demo group with Sprint 1 active", () => {
    resetStoreForTests();
    const ws = getGroupWorkspace("group-alpha");
    expect(ws.group.currentPhase).toBe(1);
    expect(ws.group.currentSprint).toBe(1);
    expect(ws.memberships.length).toBeGreaterThanOrEqual(10);
    expect(ws.stories.length).toBeGreaterThanOrEqual(2);
    expect(ws.subtasks.length).toBeGreaterThanOrEqual(9);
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
    const afterPr = submitSubtaskArtifact(feSubtask.id, {
      submittedBy: "student-fe",
      artifactType: "github_pr",
      payload: { prUrl: "https://github.com/demo/cohort-b/pull/1" },
      ciStatus: "passed",
    });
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

    const portfolio = getPortfolioByUsername("aarav_fe");
    expect(portfolio).not.toBeNull();
    expect(portfolio?.verificationHash).toMatch(/^PROOF-/);
  });
});
