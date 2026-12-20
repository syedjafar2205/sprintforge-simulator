import type {
  RoleId,
  Sprint,
  Story,
  StoryStatus,
  Subtask,
  SubtaskArtifact,
} from "./types";

const DEV_PR_ROLES = new Set<RoleId>(["frontend", "backend", "auto_qa"]);

const FALLBACK_TEMPLATES: Record<RoleId, Record<string, unknown>> = {
  ba: { summary: "Fallback BRD & business rules generated from blueprint." },
  po: { summary: "Fallback PO acceptance criteria verified from blueprint." },
  ui_ux: { wireframe: "Fallback mobile/desktop wireframe & error states attached." },
  designer: {
    apiContract: "POST /api/v1/resource -> 200 OK { id, status }",
    schema: "Normalized PostgreSQL table with foreign keys",
  },
  scrum_master: { summary: "Sprint cadence & blocker log auto-synced." },
  frontend: {
    prUrl: "template://fallback/frontend-patch",
    note: "Applied starter UI patch so QA & next sprint remain unblocked.",
  },
  backend: {
    prUrl: "template://fallback/backend-mock-api",
    note: "Applied deterministic API mock contract so Frontend & QA remain unblocked.",
  },
  data_eng: { migration: "Fallback SQL migration & index verified." },
  security: { audit: "Fallback OWASP & auth check passed." },
  test_lead: { signoff: "Fallback QA sign-off granted for baseline checks." },
  manual_qa: {
    testRun: "Baseline happy-path and boundary checks executed via template.",
  },
  auto_qa: {
    prUrl: "template://fallback/playwright-smoke",
    passedTests: 5,
  },
  devops: { pipeline: "Fallback CI/CD staging build & rollback verified." },
  prod_ops: {
    checklist: ["Build verified", "Healthcheck 200 OK", "Post-prod logs clean"],
  },
};

/**
 * Advances a subtask when a user submits an artifact.
 * Dev/Auto-QA PR submissions enter peer_review; other roles complete directly.
 */
export function advanceSubtask(
  subtask: Subtask,
  artifactInput: Omit<SubtaskArtifact, "id" | "createdAt">
): { subtask: Subtask; artifact: SubtaskArtifact } {
  const artifact: SubtaskArtifact = {
    ...artifactInput,
    id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  const needsPeerReview =
    DEV_PR_ROLES.has(subtask.roleId) &&
    (artifact.artifactType === "github_pr" ||
      artifact.artifactType === "auto_test_pr");

  const nextStatus = needsPeerReview ? "peer_review" : "done";
  const prUrl =
    typeof artifact.payload.prUrl === "string"
      ? artifact.payload.prUrl
      : subtask.prUrl;

  return {
    subtask: {
      ...subtask,
      status: nextStatus,
      ciStatus: artifact.ciStatus,
      prUrl,
    },
    artifact,
  };
}

/**
 * Peer code review gate: prevents self-review and requires CI passed or not_required.
 */
export function approvePeerReview(
  subtask: Subtask,
  reviewerUserId: string
): Subtask {
  if (subtask.status !== "peer_review") {
    throw new Error(`Subtask ${subtask.id} is not awaiting peer review`);
  }
  if (subtask.assigneeId && subtask.assigneeId === reviewerUserId) {
    throw new Error("Self-review is not allowed; another teammate must approve");
  }
  if (subtask.ciStatus !== "passed" && subtask.ciStatus !== "not_required") {
    throw new Error(
      subtask.ciStatus === "failed"
        ? "Cannot approve peer review while CI checks are failing"
        : "Cannot approve peer review while CI checks are still pending"
    );
  }
  return {
    ...subtask,
    status: "done",
    peerReviewedBy: reviewerUserId,
  };
}

/**
 * Manual QA / Prod Ops bug rework loop: reopens the target Dev subtask,
 * increments reworkCount, and creates a bug_rework subtask for tracking.
 */
export function reportBugOnStory(
  story: Story,
  subtasks: Subtask[],
  targetRole: "frontend" | "backend",
  bugReport: {
    title: string;
    steps: string;
    expected: string;
    actual: string;
  },
  reporterId: string
): { subtasks: Subtask[]; bugSubtask: Subtask } {
  const isPrimaryRoleSubtask = (st: Subtask) =>
    st.storyId === story.id &&
    st.roleId === targetRole &&
    st.status !== "bug_rework" &&
    !st.id.startsWith("bug-");

  const updatedSubtasks = subtasks.map((st) => {
    if (isPrimaryRoleSubtask(st)) {
      return {
        ...st,
        status: "in_progress" as const,
        reworkCount: st.reworkCount + 1,
      };
    }
    return st;
  });

  const bugDetails = [
    bugReport.steps ? `Steps: ${bugReport.steps}` : "",
    bugReport.expected ? `Expected: ${bugReport.expected}` : "",
    bugReport.actual ? `Actual: ${bugReport.actual}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const bugSubtask: Subtask = {
    id: `bug-${story.id}-${uniqueSuffix}`,
    storyId: story.id,
    roleId: targetRole,
    title: `[BUG] ${bugReport.title}${bugDetails ? ` — ${bugDetails}` : ""} (reported by ${reporterId})`,
    assigneeId: updatedSubtasks.find(isPrimaryRoleSubtask)?.assigneeId ?? null,
    status: "bug_rework",
    isFallbackSimulated: false,
    reworkCount: 1,
    ciStatus: "pending",
  };

  return {
    subtasks: [...updatedSubtasks, bugSubtask],
    bugSubtask,
  };
}

/**
 * Deterministic fallback unblock when a teammate is absent or stalled.
 */
export function triggerFallbackUnblock(
  subtask: Subtask,
  triggeredByUserId: string,
  actorRole: "scrum_master" | "mentor" | "quorum"
): { subtask: Subtask; artifact: SubtaskArtifact } {
  const template = FALLBACK_TEMPLATES[subtask.roleId];
  const artifact: SubtaskArtifact = {
    id: `fallback-${subtask.id}-${Date.now()}`,
    subtaskId: subtask.id,
    submittedBy: triggeredByUserId,
    artifactType: "fallback_template",
    payload: {
      actorRole,
      roleId: subtask.roleId,
      template,
    },
    ciStatus: "passed",
    createdAt: new Date().toISOString(),
  };

  return {
    subtask: {
      ...subtask,
      status: "done",
      isFallbackSimulated: true,
      ciStatus: "passed",
    },
    artifact,
  };
}

/**
 * Derives a parent story's status from its role subtasks.
 */
export function computeStoryStatus(subtasks: Subtask[]): StoryStatus {
  if (subtasks.length === 0) return "backlog";

  const hasOpenBug = subtasks.some((s) => s.status === "bug_rework");
  if (hasOpenBug) return "in_sprint";

  const requiredSubtasks = subtasks.filter((s) => !s.id.startsWith("bug-"));

  const preDevRoles = new Set<RoleId>(["ba", "po", "ui_ux", "designer"]);
  if (requiredSubtasks.some((s) => preDevRoles.has(s.roleId) && s.status !== "done")) {
    return "ready_for_design";
  }

  const buildAndVerifyRoles = new Set<RoleId>([
    "scrum_master",
    "data_eng",
    "frontend",
    "backend",
    "security",
    "manual_qa",
    "auto_qa",
    "test_lead",
  ]);
  if (
    requiredSubtasks.some(
      (s) => buildAndVerifyRoles.has(s.roleId) && s.status !== "done"
    ) ||
    subtasks.some((s) => s.id.startsWith("bug-") && s.status !== "done")
  ) {
    return "in_sprint";
  }

  const releaseRoles = new Set<RoleId>(["devops", "prod_ops"]);
  if (requiredSubtasks.some((s) => releaseRoles.has(s.roleId) && s.status !== "done")) {
    return "ready_for_release";
  }

  return requiredSubtasks.every((s) => s.status === "done") &&
    subtasks.every((s) => s.status === "done")
    ? "deployed"
    : "in_sprint";
}

/**
 * Closes a sprint, marking deployed stories as sprint_done and carrying
 * unfinished stories forward to nextSprintId.
 */
export function closeSprintWithCarryover(
  sprint: Sprint,
  stories: Story[],
  nextSprintId: string
): {
  closedSprint: Sprint;
  completedCount: number;
  completedStories: Story[];
  carriedOverStories: Story[];
} {
  const completedStories: Story[] = [];
  const carriedOverStories: Story[] = [];

  for (const story of stories) {
    if (story.status === "deployed" || story.status === "sprint_done") {
      completedStories.push({ ...story, status: "sprint_done" });
    } else {
      carriedOverStories.push({ ...story, sprintId: nextSprintId });
    }
  }

  return {
    closedSprint: { ...sprint, status: "closed" },
    completedCount: completedStories.length,
    completedStories,
    carriedOverStories,
  };
}
