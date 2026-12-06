import { PROJECT_TRACKS } from "./blueprints";
import { getDetailedProjectSpec } from "./projects-100";
import {
  evaluateDailyTaskItem,
  evaluateSubmission,
  type EvaluationResult,
} from "./evaluator";
import { ROLE_CATALOG } from "./roles";
import type { CiStatus, DailySubItem, DailyTask, RoleId, StudentProgress } from "./types";

const ROTATION_ROLES: RoleId[] = [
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

export const MAX_PROJECTS = 100;
export const SPRINTS_PER_PROJECT = 5;
export const SPRINT_CALENDAR_DAYS = 14;

/**
 * Days 6, 7 (Sat/Sun Week 1) and 13, 14 (Sat/Sun Week 2) are weekend off.
 */
export function isWeekendCalendarDay(calendarDay: number): boolean {
  return (
    calendarDay === 6 ||
    calendarDay === 7 ||
    calendarDay === 13 ||
    calendarDay === 14
  );
}

export function getRoleForProject(
  baseRoleIndex: number,
  projectNumber: number
): RoleId {
  const idx = (baseRoleIndex + (projectNumber - 1)) % ROTATION_ROLES.length;
  return ROTATION_ROLES[idx];
}

export function canChooseRoleFreely(progress: StudentProgress): boolean {
  return progress.completedProjectsCount >= 14 || progress.projectNumber > 14;
}

export function chooseSpecializationRole(
  progress: StudentProgress,
  roleId: RoleId
): StudentProgress {
  if (!canChooseRoleFreely(progress)) {
    throw new Error(
      `Role choice is locked until you complete all 14 roles (Projects 1–14). Currently on Project ${progress.projectNumber}/14.`
    );
  }
  return {
    ...progress,
    roleId,
    tasks: buildSprintDailyTasks(
      progress.projectNumber,
      progress.sprintNumber,
      roleId
    ),
  };
}

export type ProjectDifficulty = "Easy" | "Intermediate" | "Advanced" | "Production";

export function getProjectDifficulty(projectNumber: number): {
  difficulty: ProjectDifficulty;
  tierLabel: string;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
} {
  if (projectNumber <= 10) {
    return {
      difficulty: "Easy",
      tierLabel: "Foundation (Projects 1–10)",
      color: "acid",
      featureScope: `Core UI, basic REST APIs, and foundational ${projectNumber}-feature workflows.`,
    };
  }
  if (projectNumber <= 40) {
    return {
      difficulty: "Intermediate",
      tierLabel: "Growth (Projects 11–40)",
      color: "blue",
      featureScope: `Auth/OTP, payments, edge-case QA, and multi-step ${projectNumber}-module integration.`,
    };
  }
  if (projectNumber <= 80) {
    return {
      difficulty: "Advanced",
      tierLabel: "Scale (Projects 41–80)",
      color: "orange",
      featureScope: `Caching, async queues, OWASP security hardening, and high-load resilience.`,
    };
  }
  return {
    difficulty: "Production",
    tierLabel: "Production Architect (Projects 81–100)",
    color: "coral",
    featureScope: `Zero-downtime migrations, canary rollbacks, and live incident drills.`,
  };
}

export function getProjectTrack(projectNumber: number) {
  const track = PROJECT_TRACKS[(projectNumber - 1) % PROJECT_TRACKS.length];
  const tier = getProjectDifficulty(projectNumber);
  const spec = getDetailedProjectSpec(projectNumber);
  return {
    ...track,
    ...tier,
    name: spec.name,
    subtitle: spec.subtitle,
    techStack: spec.techStack,
    realWorldScenario: spec.realWorldScenario,
    keyDeliverable: spec.keyDeliverable,
    featureScope: spec.realWorldScenario,
    projectNumber,
    displayName: `Project ${projectNumber}/100 · ${spec.name}`,
  };
}

export interface RoadmapProjectItem {
  projectNumber: number;
  name: string;
  domain: string;
  difficulty: ProjectDifficulty;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
  keyDeliverable: string;
  techStack: string[];
  assignedRoleName: string;
  status: "completed" | "active" | "locked";
}

export function getProjectRoadmap(
  currentProjectNumber: number,
  baseRoleIndex: number
): RoadmapProjectItem[] {
  return Array.from({ length: MAX_PROJECTS }, (_, idx) => {
    const num = idx + 1;
    const info = getProjectTrack(num);
    const roleId = getRoleForProject(baseRoleIndex, num);
    return {
      projectNumber: num,
      name: info.name,
      domain: info.domain,
      difficulty: info.difficulty,
      color: info.color,
      featureScope: info.realWorldScenario,
      keyDeliverable: info.keyDeliverable,
      techStack: info.techStack,
      assignedRoleName: ROLE_CATALOG[roleId].name,
      status:
        num < currentProjectNumber
          ? "completed"
          : num === currentProjectNumber
            ? "active"
            : "locked",
    };
  });
}

const DAILY_FOCUS_TEMPLATES: Record<RoleId, string[]> = {
  ba: [
    "Gather stakeholder problem statement",
    "Draft Business Requirement Doc (BRD)",
    "Map end-to-end user & exception flows",
    "Define business rules & edge-case calculations",
    "Document out-of-scope boundaries",
    "Clarify requirements with PO & Design",
    "Review UI/UX wireframes against BRD",
    "Validate mid-sprint requirement changes",
    "Verify staging demo meets business goal",
    "Sign off BRD business acceptance",
  ],
  ui_ux: [
    "Audit user journey & pain points",
    "Sketch low-fidelity mobile wireframes (360px)",
    "Design desktop layout & component hierarchy",
    "Define loading skeleton & empty states",
    "Design error states & validation copy",
    "Verify WCAG color contrast & focus states",
    "Hand off specs & tokens to Frontend",
    "Review Frontend PR UI fidelity",
    "Log visual polish fixes with QA",
    "Approve final UI/UX release quality",
  ],
  data_eng: [
    "Model core entities & relationships",
    "Write forward/backward SQL migration",
    "Design indexes for filter & sort queries",
    "Audit N+1 query risks with Backend",
    "Implement seed & test data fixtures",
    "Verify query latency under load",
    "Add audit-trail & analytics views",
    "Review zero-downtime migration safety",
    "Verify staging DB health & backups",
    "Sign off data layer readiness",
  ],
  security: [
    "Threat-model sprint stories (STRIDE)",
    "Audit auth, session & RBAC boundaries",
    "Verify XSS, CSRF & SQLi sanitization",
    "Check PII masking in API responses/logs",
    "Validate rate limiting & brute-force locks",
    "Verify webhook HMAC signature checks",
    "Run dependency vulnerability audit",
    "Review Dev PRs for hardcoded secrets",
    "Verify CSP & security headers on staging",
    "Issue AppSec release clearance",
  ],
  devops: [
    "Verify CI/CD workflow & branch rules",
    "Configure staging environment variables",
    "Optimize Docker/Next.js build caching",
    "Verify automated test gate in GitHub Actions",
    "Configure healthcheck & readiness probes",
    "Test staging deployment pipeline",
    "Verify zero-downtime rollback script",
    "Audit build artifacts & bundle sizes",
    "Execute staging-to-prod promotion",
    "Confirm release pipeline stability",
  ],
  po: [
    "Draft user story & business value",
    "Define positive acceptance criteria",
    "Add negative & edge-case criteria",
    "Prioritize backlog & dependencies",
    "Review design spec alignment",
    "Validate mid-sprint scope changes",
    "Triage QA edge-case questions",
    "Review staging build against AC",
    "Prepare Sprint Demo acceptance notes",
    "Sign off sprint stories for release",
  ],
  designer: [
    "Map system flow & entity diagram",
    "Publish REST API endpoint contract",
    "Define request/response JSON schemas",
    "Document HTTP error codes (400/404/409)",
    "Review DB indexing & constraints",
    "Clarify edge-case API behavior for Dev",
    "Verify API contract adherence in PRs",
    "Review security & rate-limit specs",
    "Update architecture docs for Sprint Demo",
    "Approve technical design sign-off",
  ],
  scrum_master: [
    "Run Sprint Kickoff & capacity check",
    "Facilitate Day 2 standup & blockers",
    "Audit cross-role handoffs (Design->Dev)",
    "Resolve mid-week dependency blockers",
    "Track Week 1 burndown & velocity",
    "Coordinate Week 2 QA handoff readiness",
    "Check automation & manual QA progress",
    "Prepare Sprint Demo & Retro agenda",
    "Facilitate Sprint Retrospective notes",
    "Verify carryover & close 2-week sprint",
  ],
  frontend: [
    "Scaffold UI layout & component shell",
    "Implement loading skeleton & empty state",
    "Connect API integration & form state",
    "Add client validation & disabled states",
    "Handle API error fallback & retries",
    "Polish mobile responsiveness (360px)",
    "Open Frontend PR & verify CI build",
    "Address peer code review feedback",
    "Fix QA-reported UI bugs",
    "Verify final UI on staging build",
  ],
  backend: [
    "Define DB schema & migration",
    "Implement core API route handler",
    "Add boundary input validation (400)",
    "Implement idempotency & race-condition lock",
    "Write unit & API integration tests",
    "Optimize indexed DB queries",
    "Open Backend PR & verify CI tests",
    "Address peer code review feedback",
    "Fix QA-reported API edge-case bugs",
    "Verify API healthcheck on staging",
  ],
  manual_qa: [
    "Review PO acceptance criteria & test plan",
    "Write positive & negative test matrix",
    "Test boundary values (0, empty, max)",
    "Test slow 3G & offline error recovery",
    "Test rapid double-click / concurrency",
    "Execute cross-browser & mobile checks",
    "Log reproducible bugs with steps/actual",
    "Re-test Dev bug fixes (rework verify)",
    "Run full exploratory regression pass",
    "Submit final Manual QA test report",
  ],
  auto_qa: [
    "Set up Playwright/API test spec file",
    "Automate primary happy-path E2E flow",
    "Add negative & 404/400 assertions",
    "Automate edge-case & retry scenario",
    "Add API contract response assertions",
    "Stabilize selectors & remove flakiness",
    "Open Automation PR & run CI suite",
    "Address peer review on test assertions",
    "Run full regression suite on staging",
    "Publish green CI automation report",
  ],
  test_lead: [
    "Draft 2-week Sprint Test Strategy",
    "Assign manual & automation coverage",
    "Review test matrix for edge-case gaps",
    "Monitor defect inflow & bug triage",
    "Track Week 1 QA readiness metrics",
    "Audit automation CI pass rate",
    "Verify P0/P1 bug rework closure",
    "Review staging regression evidence",
    "Conduct pre-release Go/No-Go review",
    "Issue formal QA Release Sign-Off",
  ],
  prod_ops: [
    "Verify staging environment config",
    "Check CI/CD pipeline & build scripts",
    "Audit env secrets & healthcheck routes",
    "Prepare release & rollback checklist",
    "Verify staging build artifact",
    "Run pre-deploy smoke & latency check",
    "Execute production release checklist",
    "Monitor post-prod logs for 5xx spikes",
    "Resolve simulated post-prod incident",
    "Publish post-release stability sign-off",
  ],
};

function buildDailyLearnings(
  roleId: RoleId,
  focus: string,
  difficulty: ProjectDifficulty,
  workingDay: number
): string[] {
  const roleName = ROLE_CATALOG[roleId].name;
  return [
    `Core Engineering (${difficulty}): Why "${focus}" matters in real ${roleName} production systems.`,
    `Failure & Edge-Case Thinking: How null/empty inputs, timeouts, and race conditions break ${focus}.`,
    `AI / ML & LLM Connection: How modern teams apply LLMs, embeddings, or anomaly detection to automate ${focus}.`,
    `Interview Readiness (Zero-Degree Proof): How to explain "${focus}" in 60 seconds with metrics (STAR format).`,
  ];
}

function buildDailySubItems(
  taskIdPrefix: string,
  roleId: RoleId,
  focus: string
): DailySubItem[] {
  const roleName = ROLE_CATALOG[roleId].name;
  return [
    {
      id: `${taskIdPrefix}-t1`,
      label: `1. Core Deliverable — ${focus}`,
      promptHint: `Build or write the primary ${roleName} deliverable for "${focus}".`,
      steps: [
        `Read the Live Real-Time Scenario card above carefully.`,
        `Open the aligned Company Tool (Jira / Figma / DB / Postman / Sentry) if needed to inspect specs.`,
        `Write your concrete ${roleName} output (code, SQL, test steps, or spec) below—avoid vague 1-line answers.`,
      ],
      exampleFormat:
        roleId === "backend"
          ? "export async function GET(req: Request) { if (!id) return Response.json({ error: 'Invalid' }, { status: 400 }); return Response.json({ ok: true }, { status: 200 }); }"
          : roleId === "data_eng"
            ? "CREATE TABLE orders (id UUID PRIMARY KEY, user_id UUID NOT NULL); CREATE INDEX idx_orders_user ON orders(user_id);"
            : `Rule / Spec: Given valid input, when ${focus}, then return expected output and handle 400/error states.`,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t2`,
      label: `2. Edge-Case & Failure Handling`,
      promptHint: `Handle or test at least 1 negative/failure case (null, 0, timeout, 400/404).`,
      steps: [
        `Identify what happens if input is empty, 0, negative, or the network times out.`,
        `Write how your solution rejects or recovers from that failure safely.`,
      ],
      exampleFormat:
        "If input is null or stock === 0, return 400 Bad Request / disable button and show a clear error toast without crashing.",
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t3`,
      label: `3. Verification & Evidence`,
      promptHint: `Record Expected vs Actual result, HTTP status codes (200/400), or test assertions.`,
      steps: [
        `Test your work in the aligned tool (Postman / DB Studio / Figma / Sentry).`,
        `Write down the exact Expected result vs Actual observed output.`,
      ],
      exampleFormat:
        "Expected: 200 OK for valid payload and 400 on missing field. Actual: Verified both 200 and 400 responses in Postman.",
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t4`,
      label: `4. Interview Summary (STAR Note)`,
      promptHint: `Write a clear 2–3 sentence STAR summary you can say in an interview.`,
      steps: [
        `State the Situation/problem you faced today.`,
        `State the Action you took and the measurable Result/impact.`,
      ],
      exampleFormat:
        "Situation: Checkout failed with 500 on empty coupon. Action: Added boundary validation returning 400. Result: Eliminated 500 crashes and passed regression tests.",
      status: "pending",
    },
  ];
}

/**
 * Builds the 14-calendar-day schedule (10 working days, Sat/Sun off)
 * strictly for the student's assigned role, with 4 learnings & 4 tasks per working day.
 */
export function buildSprintDailyTasks(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId
): DailyTask[] {
  const track = getProjectTrack(projectNumber);
  const roleDef = ROLE_CATALOG[roleId];
  const templates = DAILY_FOCUS_TEMPLATES[roleId];
  const tasks: DailyTask[] = [];

  let workingDay = 0;
  for (let calDay = 1; calDay <= SPRINT_CALENDAR_DAYS; calDay++) {
    const weekend = isWeekendCalendarDay(calDay);
    if (weekend) {
      tasks.push({
        id: `dt-p${projectNumber}-s${sprintNumber}-d${calDay}-${roleId}`,
        projectNumber,
        sprintNumber,
        calendarDay: calDay,
        workingDayNumber: null,
        isWeekend: true,
        roleId,
        title: calDay === 6 || calDay === 13 ? "Saturday Off" : "Sunday Off",
        description: "Weekend rest day — no tasks scheduled.",
        learnings: [],
        subItems: [],
        status: "completed",
      });
    } else {
      workingDay += 1;
      const focus = templates[(workingDay - 1) % templates.length];
      const taskId = `dt-p${projectNumber}-s${sprintNumber}-d${calDay}-${roleId}`;
      tasks.push({
        id: taskId,
        projectNumber,
        sprintNumber,
        calendarDay: calDay,
        workingDayNumber: workingDay,
        isWeekend: false,
        roleId,
        title: `Day ${workingDay}: ${focus}`,
        description: `${track.name} · Sprint ${sprintNumber}/5 · ${roleDef.name} deliverable (${roleDef.deliverableType}).`,
        learnings: buildDailyLearnings(roleId, focus, track.difficulty, workingDay),
        subItems: buildDailySubItems(taskId, roleId, focus),
        status: "pending",
      });
    }
  }

  return tasks;
}

export function createInitialStudentProgress(
  userId: string,
  baseRoleIndex = 0,
  todayIsoDate = new Date().toISOString().slice(0, 10)
): StudentProgress {
  const roleId = getRoleForProject(baseRoleIndex, 1);
  return {
    userId,
    baseRoleIndex,
    projectNumber: 1,
    sprintNumber: 1,
    roleId,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(1, 1, roleId),
    completedProjectsCount: 0,
    completedSprintsCount: 0,
  };
}

function diffDays(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((end - start) / 86400000));
}

export function getCurrentCalendarDay(
  progress: StudentProgress,
  todayIsoDate = new Date().toISOString().slice(0, 10)
): number {
  const elapsed = diffDays(progress.sprintStartDate, todayIsoDate);
  return Math.min(SPRINT_CALENDAR_DAYS, 1 + elapsed + progress.demoDayOffset);
}

/**
 * Computes what the student sees on today's login:
 * - Today's task (or Weekend Off)
 * - Missed/incomplete tasks from previous days (so they can catch up)
 * - Future days remain locked (count only, never accessible early)
 */
export function getVisibleDailyState(
  progress: StudentProgress,
  todayIsoDate = new Date().toISOString().slice(0, 10),
  examPaused = false
) {
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const workingTasks = progress.tasks.filter((t) => !t.isWeekend);

  const missedTasks = examPaused
    ? []
    : workingTasks
        .filter((t) => t.calendarDay < currentCalendarDay && t.status !== "completed")
        .map((t) => ({ ...t, status: "missed" as const }));

  const todayEntry = progress.tasks.find(
    (t) => t.calendarDay === currentCalendarDay
  );
  const isTodayWeekend = isWeekendCalendarDay(currentCalendarDay);
  const todayTask = !isTodayWeekend && todayEntry ? todayEntry : null;

  const completedTasks = workingTasks.filter((t) => t.status === "completed");
  const lockedCount = workingTasks.filter(
    (t) => t.calendarDay > currentCalendarDay
  ).length;

  return {
    currentCalendarDay,
    isTodayWeekend,
    examPaused,
    todayTask,
    missedTasks,
    completedTasks,
    lockedCount,
    totalWorkingDays: workingTasks.length,
  };
}

/**
 * Demo-only day advance. Strictly forbidden for normal student accounts.
 */
export function advanceToNextDemoDay(
  progress: StudentProgress,
  isDemoAdvanceEnabled: boolean
): StudentProgress {
  if (!isDemoAdvanceEnabled) {
    throw new Error(
      "Strict calendar mode: only the designated demo account can advance days manually."
    );
  }
  return {
    ...progress,
    demoDayOffset: progress.demoDayOffset + 1,
  };
}

/**
 * Submits work for today or a missed previous day, evaluates against hidden expected
 * criteria, and advances Sprint (1..5) -> Project (1..100) with auto role switch!
 */
export function submitStudentDailyWork(
  progress: StudentProgress,
  taskId: string,
  payload: Record<string, unknown>,
  ciStatus: CiStatus = "not_required",
  todayIsoDate = new Date().toISOString().slice(0, 10),
  subItemId?: string
): {
  progress: StudentProgress;
  evaluation: EvaluationResult;
  advancedTo?: { projectNumber: number; sprintNumber: number; roleId: RoleId };
} {
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const task = progress.tasks.find((t) => t.id === taskId);
  if (!task) throw new Error(`Daily task ${taskId} not found`);

  if (task.calendarDay > currentCalendarDay) {
    throw new Error(
      `Day ${task.calendarDay} is locked until your next day login (currently Day ${currentCalendarDay}).`
    );
  }

  const track = getProjectTrack(progress.projectNumber);
  const notesText = typeof payload.notes === "string" ? payload.notes : "";
  const slotMatch = subItemId?.match(/-t([1-4])$/);
  const taskSlot = slotMatch ? (Number(slotMatch[1]) as 1 | 2 | 3 | 4) : null;

  const evaluation = taskSlot
    ? evaluateDailyTaskItem({
        projectNumber: progress.projectNumber,
        sprintNumber: progress.sprintNumber,
        roleId: progress.roleId,
        workingDay: task.workingDayNumber ?? 1,
        taskSlot,
        submissionText: notesText,
      })
    : evaluateSubmission(
        {
          id: task.id,
          storyId: `p${progress.projectNumber}-s${progress.sprintNumber}`,
          roleId: progress.roleId,
          title: task.title,
          assigneeId: progress.userId,
          status: "in_progress",
          isFallbackSimulated: false,
          reworkCount: 0,
          ciStatus,
        },
        {
          id: `p${progress.projectNumber}-s${progress.sprintNumber}`,
          sprintId: `sp-${progress.sprintNumber}`,
          storyKey: `P${progress.projectNumber}-S${progress.sprintNumber}`,
          title: task.title,
          description: task.description,
          acceptanceCriteria: [task.description],
          status: "in_sprint",
          priority: "P0",
        },
        track.id,
        progress.sprintNumber,
        payload,
        ciStatus
      );

  if (!evaluation.passed) {
    return { progress, evaluation };
  }

  const updatedTasks = progress.tasks.map((t) => {
    if (t.id !== taskId) return t;
    if (subItemId && t.subItems.length > 0) {
      const nextSubItems = t.subItems.map((si) =>
        si.id === subItemId
          ? { ...si, status: "completed" as const, submittedPayload: payload }
          : si
      );
      const allSubsDone = nextSubItems.every((si) => si.status === "completed");
      return {
        ...t,
        subItems: nextSubItems,
        status: allSubsDone ? ("completed" as const) : t.status,
        submittedPayload: payload,
      };
    }
    return {
      ...t,
      subItems: t.subItems.map((si) => ({ ...si, status: "completed" as const })),
      status: "completed" as const,
      submittedPayload: payload,
    };
  });

  const allWorkingDone = updatedTasks
    .filter((t) => !t.isWeekend)
    .every((t) => t.status === "completed");

  if (!allWorkingDone) {
    return {
      progress: { ...progress, tasks: updatedTasks },
      evaluation,
    };
  }

  // Sprint completed! Advance to next Sprint (1..5) or next Project (1..100) + auto role switch
  let nextProject = progress.projectNumber;
  let nextSprint = progress.sprintNumber + 1;
  let completedProjectsCount = progress.completedProjectsCount;

  if (nextSprint > SPRINTS_PER_PROJECT) {
    completedProjectsCount += 1;
    nextProject = Math.min(MAX_PROJECTS, progress.projectNumber + 1);
    nextSprint = 1;
  }

  const nextRoleId = getRoleForProject(progress.baseRoleIndex, nextProject);
  const nextProgress: StudentProgress = {
    ...progress,
    projectNumber: nextProject,
    sprintNumber: nextSprint,
    roleId: nextRoleId,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(nextProject, nextSprint, nextRoleId),
    completedProjectsCount,
    completedSprintsCount: progress.completedSprintsCount + 1,
  };

  return {
    progress: nextProgress,
    evaluation,
    advancedTo: {
      projectNumber: nextProject,
      sprintNumber: nextSprint,
      roleId: nextRoleId,
    },
  };
}

/**
 * Lets 3rd/4th-year or fast-track students skip repetitive Easy basics
 * once they pass the 5-question Diagnostic Check, jumping forward cleanly
 * to Project 11 (Intermediate) or Project 41 (Advanced) without ever downgrading.
 */
export function applyPlacementFastTrack(
  progress: StudentProgress,
  targetProjectNumber: 11 | 41,
  diagnosticScore: number,
  preferredTechStack?: string
): StudentProgress {
  const effectiveProject = Math.max(progress.projectNumber, targetProjectNumber);
  const roleId = getRoleForProject(progress.baseRoleIndex, effectiveProject);
  return {
    ...progress,
    projectNumber: effectiveProject,
    sprintNumber: effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
    roleId,
    demoDayOffset: 0,
    tasks: buildSprintDailyTasks(
      effectiveProject,
      effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
      roleId
    ),
    fastTrackedFromProject: progress.fastTrackedFromProject ?? progress.projectNumber,
    placementDiagnosticScore: diagnosticScore,
    preferredTechStack: preferredTechStack ?? progress.preferredTechStack,
  };
}
