import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { PROJECT_TRACKS } from "../../src/domain/blueprints";
import { buildSprintDeliveryFlow, SPRINT_FLOW_STAGES } from "../../src/domain/sprint-flow";
import {
  advanceSubtask,
  approvePeerReview,
  closeSprintWithCarryover,
  computeStoryStatus,
  reportBugOnStory,
  triggerFallbackUnblock,
} from "../../src/domain/workflow";
import type { Sprint, Story, Subtask } from "../../src/domain/types";

function makeSubtask(overrides: Partial<Subtask> = {}): Subtask {
  return {
    id: "st-1",
    storyId: "story-1",
    roleId: "frontend",
    title: "Build checkout coupon UI",
    assigneeId: "u-fe",
    status: "in_progress",
    isFallbackSimulated: false,
    reworkCount: 0,
    ciStatus: "pending",
    ...overrides,
  };
}

describe("Workflow state machine & deterministic fallback engine", () => {
  it("enforces peer review gate for Dev PRs before moving to done", () => {
    const fe = makeSubtask({ roleId: "frontend", assigneeId: "u-fe" });
    const { subtask: inReview, artifact } = advanceSubtask(fe, {
      subtaskId: fe.id,
      submittedBy: "u-fe",
      artifactType: "github_pr",
      payload: { prUrl: "https://github.com/org/repo/pull/12", summary: "Fix coupon" },
      ciStatus: "passed",
    });

    expect(inReview.status).toBe("peer_review");
    expect(artifact.artifactType).toBe("github_pr");

    // Self-review must be rejected
    expect(() => approvePeerReview(inReview, "u-fe")).toThrow(/self-review/i);

    // Peer review from another teammate completes the subtask
    const approved = approvePeerReview(inReview, "u-be");
    expect(approved.status).toBe("done");
    expect(approved.peerReviewedBy).toBe("u-be");
  });

  it("supports concurrent FE/BE work and bug rework loops from Manual QA", () => {
    const story: Story = {
      id: "story-1",
      sprintId: "sp-1",
      storyKey: "SHOP-101",
      title: "Coupon Code Validation",
      description: "Validate expired and duplicate coupons",
      acceptanceCriteria: ["Reject expired coupon", "Show error toast"],
      status: "in_sprint",
      priority: "P0",
    };

    const subtasks: Subtask[] = [
      makeSubtask({ id: "st-des", roleId: "designer", status: "done", ciStatus: "not_required" }),
      makeSubtask({ id: "st-fe", roleId: "frontend", status: "done", ciStatus: "passed" }),
      makeSubtask({ id: "st-be", roleId: "backend", status: "done", ciStatus: "passed" }),
      makeSubtask({ id: "st-qa", roleId: "manual_qa", status: "in_progress", ciStatus: "not_required" }),
    ];

    const { subtasks: updated, bugSubtask } = reportBugOnStory(
      story,
      subtasks,
      "frontend",
      {
        title: "Expired coupon still applies on double click",
        steps: "1. Enter EXP50 2. Double-click Apply",
        expected: "Error message shown",
        actual: "Discount applied once",
      },
      "u-qa"
    );

    const feAfter = updated.find((s) => s.id === "st-fe");
    expect(feAfter?.status).toBe("in_progress");
    expect(feAfter?.reworkCount).toBe(1);
    expect(bugSubtask.status).toBe("bug_rework");
    expect(computeStoryStatus(updated)).toBe("in_sprint");
  });

  it("unblocks stalled subtasks with deterministic template fallback", () => {
    const be = makeSubtask({ id: "st-be", roleId: "backend", status: "todo", assigneeId: null });
    const { subtask, artifact } = triggerFallbackUnblock(be, "u-sm", "scrum_master");

    expect(subtask.isFallbackSimulated).toBe(true);
    expect(subtask.status).toBe("done");
    expect(subtask.ciStatus).toBe("passed");
    expect(artifact.artifactType).toBe("fallback_template");
    expect(artifact.payload.actorRole).toBe("scrum_master");
  });

  it("closes sprint and carries over unfinished stories to next sprint", () => {
    const sprint: Sprint = {
      id: "sp-1",
      groupId: "g1",
      phaseNumber: 1,
      sprintNumber: 1,
      status: "active",
      startDate: "2026-12-01",
      endDate: "2026-12-15",
      goal: "Launch core storefront",
    };

    const stories: Story[] = [
      {
        id: "s1",
        sprintId: "sp-1",
        storyKey: "SHOP-101",
        title: "Product catalog",
        description: "List products",
        acceptanceCriteria: ["Renders grid"],
        status: "deployed",
        priority: "P0",
      },
      {
        id: "s2",
        sprintId: "sp-1",
        storyKey: "SHOP-102",
        title: "Cart drawer",
        description: "Add/remove items",
        acceptanceCriteria: ["Updates total"],
        status: "in_sprint",
        priority: "P1",
      },
    ];

    const result = closeSprintWithCarryover(sprint, stories, "sp-2");
    expect(result.closedSprint.status).toBe("closed");
    expect(result.completedCount).toBe(1);
    expect(result.carriedOverStories).toHaveLength(1);
    expect(result.carriedOverStories[0].sprintId).toBe("sp-2");
    expect(result.carriedOverStories[0].id).toBe("s2");
  });

  it("builds end-to-end 14-role Sprint Delivery Flow across 5 stages with middleware protection", () => {
    expect(SPRINT_FLOW_STAGES).toHaveLength(5);
    const flow = buildSprintDeliveryFlow({
      projectTrack: PROJECT_TRACKS[0],
      sprintNumber: 2,
      activeRoleId: "backend",
    });

    expect(flow).toHaveLength(14);
    expect(flow[0].roleId).toBe("ba");
    expect(flow[1].roleId).toBe("po");
    expect(flow[flow.length - 1].roleId).toBe("prod_ops");

    const currentSteps = flow.filter((s) => s.relationToStudent === "current");
    expect(currentSteps).toHaveLength(1);
    expect(currentSteps[0].roleId).toBe("backend");
    expect(flow[0].relationToStudent).toBe("upstream");
    expect(flow[flow.length - 1].relationToStudent).toBe("downstream");

    for (const step of flow) {
      expect(step.receivesFrom.length).toBeGreaterThan(10);
      expect(step.producesArtifact).toContain(PROJECT_TRACKS[0].name);
      expect(step.handsOffTo.length).toBeGreaterThan(10);
      expect(step.riskIfSkipped.length).toBeGreaterThan(10);
      expect(step.learnHref.startsWith("/learn?track=")).toBe(true);
    }

    const mwRaw = fs.readFileSync(path.resolve(process.cwd(), "src/middleware.ts"), "utf8");
    expect(mwRaw).toContain('pathname.startsWith("/flow")');
  });
});
