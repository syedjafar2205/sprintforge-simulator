import { PROJECT_TRACKS } from "./blueprints";
import { getDetailedProjectSpec } from "./projects-100";
import {
  evaluateDailyTaskItem,
  type EvaluationResult,
} from "./evaluator";
import {
  buildExpectedResultExample,
  buildPlainEnglishTaskGuide,
  getDomainEntity,
  getEntityFieldMeta,
  getLanguageStackLabel,
} from "./expected-vault";
import { getUserPlanStatus } from "./plans";
import { ROLE_CATALOG } from "./roles";
import type {
  CareerTrackId,
  CiStatus,
  DailySubItem,
  DailyTask,
  PaceMode,
  PreferredProjectLanguage,
  ProjectLanguageId,
  RoleId,
  RoleProjectStackOption,
  StudentProgress,
  User,
} from "./types";

export {
  buildExpectedResultExample,
  buildPlainEnglishTaskGuide,
  getLanguageStackLabel,
};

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

export const MAX_PROJECTS = 125;
export const FOUNDATION_EXPRESS_PROJECTS = 4;
export const EXPRESS_SPRINT_DAYS = 5;
export const SPRINTS_PER_PROJECT = 5;
export const SPRINT_CALENDAR_DAYS = 14;
export const DAILY_UNLOCK_HOUR_IST = 4;
export const DAILY_UNLOCK_MINUTE_IST = 0;

export function getEffectivePaceMode(
  projectNumber: number,
  explicitPaceMode?: PaceMode
): PaceMode {
  if (explicitPaceMode) return explicitPaceMode;
  return projectNumber <= FOUNDATION_EXPRESS_PROJECTS ? "express_5d" : "full_sprint";
}

export function isExpressProgress(
  progress: Pick<StudentProgress, "projectNumber" | "paceMode" | "tasks">
): boolean {
  if (progress.paceMode === "express_5d") return true;
  if (progress.paceMode === "full_sprint") return false;
  if (
    progress.tasks &&
    progress.tasks.length > 0 &&
    progress.tasks.length <= EXPRESS_SPRINT_DAYS
  ) {
    return true;
  }
  return progress.projectNumber <= FOUNDATION_EXPRESS_PROJECTS;
}

/**
 * Returns the logical RoleLoop calendar date (YYYY-MM-DD), rolling over
 * strictly at 04:00 AM IST (UTC+05:30 minus 04:00 = UTC+01:30 net boundary).
 */
export function getRoleloopCalendarDateIso(now: Date = new Date()): string {
  const istOffsetMins = 5 * 60 + 30;
  const unlockOffsetMins = DAILY_UNLOCK_HOUR_IST * 60 + DAILY_UNLOCK_MINUTE_IST;
  const netShiftMs = (istOffsetMins - unlockOffsetMins) * 60_000;
  return new Date(now.getTime() + netShiftMs).toISOString().slice(0, 10);
}

export function getNextUnlockDisplayLabel(): string {
  return "04:00 AM IST";
}

export function getTasksForRoleInActiveSprint(
  progress: StudentProgress,
  roleId: RoleId
): DailyTask[] {
  if (roleId === progress.roleId && progress.tasks.length > 0) {
    return progress.tasks;
  }
  const archived = progress.tasksByRole?.[roleId];
  if (
    archived &&
    archived.length > 0 &&
    archived[0]?.projectNumber === progress.projectNumber &&
    archived[0]?.sprintNumber === progress.sprintNumber
  ) {
    return archived;
  }
  const targetPace = isExpressProgress(progress) ? "express_5d" : "full_sprint";
  return buildSprintDailyTasks(
    progress.projectNumber,
    progress.sprintNumber,
    roleId,
    targetPace,
    progress.preferredLanguage
  );
}

export function getRolesCompletedForCalendarDay(
  progress: StudentProgress,
  calendarDay: number
): RoleId[] {
  const completed: RoleId[] = [];
  for (const rId of ROTATION_ROLES) {
    const roleTasks =
      rId === progress.roleId ? progress.tasks : progress.tasksByRole?.[rId];
    if (
      roleTasks &&
      roleTasks.some(
        (t) =>
          t.calendarDay === calendarDay &&
          !t.isWeekend &&
          t.status === "completed" &&
          t.projectNumber === progress.projectNumber &&
          t.sprintNumber === progress.sprintNumber
      )
    ) {
      completed.push(rId);
    }
  }
  return completed;
}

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

export const CAREER_TRACKS: Record<
  CareerTrackId,
  {
    id: CareerTrackId;
    label: string;
    shortLabel: string;
    summary: string;
    starterRoleId: RoleId;
    roleFocus: RoleId[];
  }
> = {
  fullstack_backend: {
    id: "fullstack_backend",
    label: "Fullstack / Backend Track",
    shortLabel: "Backend & APIs",
    summary: "Starts with Backend APIs & DB schema, then bridges Frontend & DevOps.",
    starterRoleId: "backend",
    roleFocus: ["backend", "frontend", "data_eng", "designer", "security", "devops"],
  },
  frontend_ui: {
    id: "frontend_ui",
    label: "Frontend / UI Track",
    shortLabel: "Frontend & UI/UX",
    summary: "Starts with React/UI components & UX states before API & QA verification.",
    starterRoleId: "frontend",
    roleFocus: ["frontend", "ui_ux", "designer", "manual_qa", "auto_qa"],
  },
  data_ai: {
    id: "data_ai",
    label: "Data / AI Engineering Track",
    shortLabel: "Data & AI",
    summary: "Starts with SQL queries, indexes & LLM data pipelines alongside QA checks.",
    starterRoleId: "data_eng",
    roleFocus: ["data_eng", "backend", "auto_qa", "security"],
  },
  qa_devops_sec: {
    id: "qa_devops_sec",
    label: "QA / DevOps / Security Track",
    shortLabel: "QA, DevOps & Sec",
    summary: "Starts with automated Playwright/regression tests, CI pipelines & AppSec.",
    starterRoleId: "auto_qa",
    roleFocus: ["auto_qa", "manual_qa", "devops", "security", "test_lead", "prod_ops"],
  },
  full_14_rotation: {
    id: "full_14_rotation",
    label: "Full 14-Role Rotation (Balanced)",
    shortLabel: "14-Role Rotation",
    summary: "Default IT squad rotation from Business Analysis & Product through Cloud Ops.",
    starterRoleId: "ba",
    roleFocus: ROTATION_ROLES,
  },
};

export function getStartingRoleForTrack(
  careerTrack?: CareerTrackId,
  baseRoleIndex = 0
): RoleId {
  if (careerTrack && careerTrack !== "full_14_rotation" && careerTrack in CAREER_TRACKS) {
    return CAREER_TRACKS[careerTrack].starterRoleId;
  }
  return getRoleForProject(baseRoleIndex, 1);
}

export function canChooseRoleFreely(progress: StudentProgress): boolean {
  return progress.completedProjectsCount >= 14 || progress.projectNumber > 14;
}

export function canSwitchRoleInWorkspace(
  progress: StudentProgress,
  user: Pick<
    User,
    | "userType"
    | "institutionId"
    | "isSandboxTester"
    | "academicStage"
    | "graduationYear"
    | "planTier"
    | "trialEndsAt"
    | "planSelectionPending"
    | "freeTrialUsed"
  >
): boolean {
  const plan = getUserPlanStatus(user);
  if (!plan.hasProAccess) return false;
  if (user.planTier === "pro") return true;
  if (user.academicStage === "placement") return true;
  if (Number.isFinite(user.graduationYear) && user.graduationYear <= 2027) return true;
  if (
    progress.completedProjectsCount >= 1 ||
    progress.completedSprintsCount >= 1 ||
    progress.projectNumber > 1 ||
    progress.sprintNumber > 1
  ) {
    return true;
  }
  return canChooseRoleFreely(progress);
}

export function chooseRoleWithHybridAccess(
  progress: StudentProgress,
  user: Pick<
    User,
    | "userType"
    | "institutionId"
    | "isSandboxTester"
    | "academicStage"
    | "graduationYear"
    | "planTier"
    | "trialEndsAt"
    | "planSelectionPending"
    | "freeTrialUsed"
  >,
  roleId: RoleId
): StudentProgress {
  if (!canSwitchRoleInWorkspace(progress, user)) {
    const plan = getUserPlanStatus(user);
    if (!plan.hasProAccess) {
      throw new Error(
        "RoleLoop Pro (₹199/mo) is required to unlock full 14-role switching."
      );
    }
    throw new Error(
      "Complete Sprint 1 or upgrade to RoleLoop Pro (₹199/mo) to switch freely across all 14 IT roles."
    );
  }
  const currentRoleTasks = progress.tasks;
  const nextTasksByRole: Partial<Record<RoleId, DailyTask[]>> = {
    ...(progress.tasksByRole ?? {}),
    [progress.roleId]: currentRoleTasks,
  };
  const targetTasks = getTasksForRoleInActiveSprint(
    { ...progress, tasksByRole: nextTasksByRole },
    roleId
  );
  nextTasksByRole[roleId] = targetTasks;
  const covered = Array.from(
    new Set<RoleId>([...(progress.rolesExperienced ?? [progress.roleId]), roleId])
  );

  // Sync unlocked working days across roles on the SAME project:
  // If the student progressed to Day N (e.g. Day 5) in another role on this project,
  // keep Days 1..N accessible in the newly selected role too; if only Day 1 was done, stay on Day 1.
  let maxCompletedWorkingDay = 1;
  for (const roleTaskList of Object.values(nextTasksByRole)) {
    if (!Array.isArray(roleTaskList)) continue;
    for (const t of roleTaskList) {
      if (t.status === "completed") {
        const dNum = t.workingDayNumber ?? t.calendarDay ?? 1;
        if (dNum > maxCompletedWorkingDay) {
          maxCompletedWorkingDay = dNum;
        }
      }
    }
  }
  const syncedDemoDayOffset = Math.max(
    progress.demoDayOffset ?? 0,
    Math.max(0, maxCompletedWorkingDay - 1)
  );

  return {
    ...progress,
    roleId,
    demoDayOffset: syncedDemoDayOffset,
    rolesExperienced: covered,
    tasks: targetTasks,
    tasksByRole: nextTasksByRole,
  };
}

export function getCrossFunctionalStatus(progress: StudentProgress): {
  badgeEarned: boolean;
  badgeLabel: string;
  coveredCount: number;
  hasQa: boolean;
  hasPoOrBa: boolean;
  recommendedNextRole: RoleId | null;
  nudgeMessage: string;
} {
  const covered = new Set<RoleId>([
    ...(progress.rolesExperienced ?? []),
    progress.roleId,
  ]);
  const hasQa =
    covered.has("manual_qa") ||
    covered.has("auto_qa") ||
    covered.has("test_lead");
  const hasPoOrBa = covered.has("po") || covered.has("ba");
  const badgeEarned = hasQa && hasPoOrBa;
  const recommendedNextRole: RoleId | null = !hasQa
    ? "auto_qa"
    : !hasPoOrBa
      ? "po"
      : null;
  return {
    badgeEarned,
    badgeLabel: badgeEarned
      ? "Cross-Functional Engineering Badge ✓"
      : "Cross-Functional Badge (QA + PO)",
    coveredCount: covered.size,
    hasQa,
    hasPoOrBa,
    recommendedNextRole,
    nudgeMessage: badgeEarned
      ? "Earned! You verified QA edge testing & Product Owner acceptance criteria alongside core delivery."
      : "Recommended Next Role: Finish 1 sprint in QA & 1 in PO to earn the Cross-Functional Engineering Badge.",
  };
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
  const paceMode = getEffectivePaceMode(progress.projectNumber, progress.paceMode);
  return {
    ...progress,
    roleId,
    paceMode,
    tasks: buildSprintDailyTasks(
      progress.projectNumber,
      progress.sprintNumber,
      roleId,
      paceMode,
      progress.preferredLanguage
    ),
  };
}

export type ProjectDifficulty = "Easy" | "Intermediate" | "Advanced" | "Production" | "AI Live";

export function getProjectDifficulty(projectNumber: number): {
  difficulty: ProjectDifficulty;
  tierLabel: string;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
} {
  if (projectNumber <= 10) {
    return {
      difficulty: "Easy",
      tierLabel: "Step 1: Basics (Projects 1–10)",
      color: "acid",
      featureScope: `Learn the core building blocks cleanly: simple screens, clean server checks, and safe saving for project ${projectNumber}.`,
    };
  }
  if (projectNumber <= 40) {
    return {
      difficulty: "Intermediate",
      tierLabel: "Step 2: Real Features (Projects 11–40)",
      color: "blue",
      featureScope: `Build real-world logins, payments, clear error handling, and full team testing for project ${projectNumber}.`,
    };
  }
  if (projectNumber <= 80) {
    return {
      difficulty: "Advanced",
      tierLabel: "Step 3: Scale & Security (Projects 41–80)",
      color: "orange",
      featureScope: `Protect against heavy traffic crashes, duplicate requests, and security attacks.`,
    };
  }
  if (projectNumber <= 100) {
    return {
      difficulty: "Production",
      tierLabel: "Step 4: Pro & Live Ops (Projects 81–100)",
      color: "coral",
      featureScope: `Run zero-downtime updates, fast rollbacks, and live production incident fixes.`,
    };
  }
  return {
    difficulty: "AI Live",
    tierLabel: "Step 5: Zero-Cost AI Live Labs (Projects 101–125)",
    color: "blue",
    featureScope: `Run real-time AI pipelines, security firewalls, semantic caches, and automated evals directly in your browser (Pro Only).`,
  };
}

export const PROJECT_LANGUAGE_META: Record<
  ProjectLanguageId,
  { id: ProjectLanguageId; label: string; shortLabel: string }
> = {
  all: { id: "all", label: "All Languages", shortLabel: "All" },
  python: { id: "python", label: "Python", shortLabel: "Python" },
  java: { id: "java", label: "Java", shortLabel: "Java" },
  javascript: {
    id: "javascript",
    label: "JavaScript / TypeScript",
    shortLabel: "JS / TS",
  },
  sql: { id: "sql", label: "SQL", shortLabel: "SQL" },
  cloud_devops: {
    id: "cloud_devops",
    label: "Cloud & DevOps",
    shortLabel: "Cloud & DevOps",
  },
};

export const PROJECT_LANGUAGE_OPTIONS: Array<{
  id: ProjectLanguageId;
  label: string;
  shortLabel: string;
}> = [
  PROJECT_LANGUAGE_META.all,
  PROJECT_LANGUAGE_META.python,
  PROJECT_LANGUAGE_META.java,
  PROJECT_LANGUAGE_META.javascript,
  PROJECT_LANGUAGE_META.sql,
  PROJECT_LANGUAGE_META.cloud_devops,
];

export const PREFERRED_LANGUAGE_OPTIONS: Array<{
  id: PreferredProjectLanguage;
  label: string;
  shortLabel: string;
}> = [
  { id: "python", label: "Python", shortLabel: "Python" },
  { id: "java", label: "Java", shortLabel: "Java" },
  { id: "javascript", label: "JavaScript / TypeScript", shortLabel: "JS / TS" },
  { id: "sql", label: "SQL", shortLabel: "SQL" },
  { id: "cloud_devops", label: "Cloud & DevOps", shortLabel: "Cloud & DevOps" },
];

export function deriveProjectLanguages(params: {
  projectNumber: number;
  name: string;
  domain: string;
  techStack: string[];
  coreLearning?: string;
}): {
  languages: PreferredProjectLanguage[];
  primaryLanguage: PreferredProjectLanguage;
} {
  const { projectNumber, name, domain, techStack, coreLearning = "" } = params;
  const stackLower = techStack.join(" ").toLowerCase();
  const hay = `${stackLower} ${domain} ${name} ${coreLearning}`.toLowerCase();

  // Foundation Project #1 (Free) & #2 & #4 support all 4 core app/data languages so Free & Foundation learners have clean choices
  if (projectNumber === 1 || projectNumber === 2 || projectNumber === 4) {
    const base: PreferredProjectLanguage[] = ["javascript", "python", "java", "sql"];
    return { languages: base, primaryLanguage: "javascript" };
  }

  const langs = new Set<PreferredProjectLanguage>();
  const isAiLive = projectNumber > 100;

  // Python detection
  if (isAiLive) {
    if (
      /\b(python|rag|embeddings|dpdp|caching|evals|hiring|multi-agent|chunking|sampling|memory|ocr)\b/i.test(
        stackLower
      ) ||
      (!stackLower.includes("typescript") &&
        !/\b(appsec|mcp security|ai gateway|streaming)\b/i.test(stackLower))
    ) {
      langs.add("python");
    }
  } else if (
    /\b(python|fastapi|ml|mlops|ai|rag|llm|embeddings|eval|evals|time-series|statistical|graph algorithms|voice ai)\b/i.test(
      hay
    ) &&
    !(/\b(typescript|react|next\.js|node\.js|playwright|indexeddb)\b/i.test(stackLower) &&
      !/\b(python|ml|rag|llm|embeddings|eval|voice)\b/i.test(stackLower))
  ) {
    langs.add("python");
  }

  // Java detection (enterprise backend, concurrency, saga, fintech ledger, RBAC, state machines, REST API)
  if (
    /\b(java|spring|jvm|concurrency|high concurrency|saga|outbox|order management|ledger|fintech|rbac|rest api|state machine|queueing|idempotency|acid|circuit breaker|rate limiting)\b/i.test(
      hay
    ) &&
    !/\b(dom audit|indexeddb|pwa|a11y|accessibility)\b/i.test(stackLower) &&
    !(isAiLive && !/\b(fintech ai|agent reliability)\b/i.test(stackLower))
  ) {
    langs.add("java");
  }

  // JavaScript / TypeScript detection
  if (
    /\b(typescript|javascript|react|next\.js|node\.js|pwa|indexeddb|playwright|dom|web workers|web crypto|a11y|accessibility|dashboard ui|ui|ux|rest api|streaming|frontend)\b/i.test(
      hay
    )
  ) {
    langs.add("javascript");
  }

  // SQL / Data detection
  if (
    /\b(sql|postgresql|postgres|spatial sql|data modeling|gin|rls|ddl|aggregation|reconciliation|audit trail|read replicas|finops|ledger|iot events|scheduling)\b/i.test(
      hay
    )
  ) {
    langs.add("sql");
  }

  // Cloud & DevOps detection
  if (
    /\b(sre|ci|ci\/cd|ci gate|observability|canary|load shedding|circuit breaker|multi-region|disaster recovery|incident|telemetry|zero downtime|zero-downtime|edge cache|edge security|supply chain|sbom|appsec|zero trust|rate limiting|ai gateway|(?<!web\s)(?<!service\s)workers|docker|devops|chaos|slo|mcp security|healthops|streaming)\b/i.test(
      hay
    )
  ) {
    langs.add("cloud_devops");
  }

  if (langs.size === 0) {
    langs.add(projectNumber % 2 === 0 ? "java" : "javascript");
  }

  let primaryLanguage: PreferredProjectLanguage;
  if (/\b(python|fastapi|mlops)\b/i.test(stackLower) && langs.has("python")) {
    primaryLanguage = "python";
  } else if (
    /\b(sql|postgresql|spatial sql|postgresql rls|zero-downtime ddl)\b/i.test(
      techStack[0]?.toLowerCase() ?? ""
    ) &&
    langs.has("sql")
  ) {
    primaryLanguage = "sql";
  } else if (
    /\b(sre|appsec|ci gate|observability|circuit breaker|canary|load shedding|multi-region|supply chain|mcp security)\b/i.test(
      stackLower
    ) &&
    langs.has("cloud_devops")
  ) {
    primaryLanguage = "cloud_devops";
  } else if (
    /\b(typescript|next\.js|react|node\.js|playwright|indexeddb)\b/i.test(stackLower) &&
    langs.has("javascript")
  ) {
    primaryLanguage = "javascript";
  } else if (langs.has("sql") && /\b(sql|finops|data modeling)\b/i.test(stackLower)) {
    primaryLanguage = "sql";
  } else if (langs.has("python")) {
    primaryLanguage = "python";
  } else if (langs.has("java")) {
    primaryLanguage = "java";
  } else {
    primaryLanguage = Array.from(langs)[0];
  }

  langs.add(primaryLanguage);
  return {
    languages: Array.from(langs),
    primaryLanguage,
  };
}

export function getProjectLanguages(projectNumber: number) {
  const spec = getDetailedProjectSpec(projectNumber);
  return deriveProjectLanguages({
    projectNumber,
    name: spec.name,
    domain: spec.domain,
    techStack: spec.techStack,
    coreLearning: spec.coreLearning,
  });
}

export function matchesProjectLanguage(
  languages: PreferredProjectLanguage[],
  filter: ProjectLanguageId
): boolean {
  if (filter === "all") return true;
  return languages.includes(filter);
}

const CODING_STACK_OPT: Record<
  "javascript" | "python" | "java" | "sql" | "cloud_devops",
  RoleProjectStackOption
> = {
  javascript: { id: "javascript", label: "JS / TypeScript", shortLabel: "JS / TS" },
  python: { id: "python", label: "Python", shortLabel: "Python" },
  java: { id: "java", label: "Java", shortLabel: "Java" },
  sql: { id: "sql", label: "SQL", shortLabel: "SQL" },
  cloud_devops: { id: "cloud_devops", label: "Cloud & DevOps", shortLabel: "Cloud & DevOps" },
};

const AUTO_QA_STACK_OPT: Record<"javascript" | "python" | "java", RoleProjectStackOption> = {
  javascript: { id: "javascript", label: "JS/TS + Playwright", shortLabel: "JS Playwright" },
  python: { id: "python", label: "Python + Playwright", shortLabel: "Python Playwright" },
  java: { id: "java", label: "Java + Selenium", shortLabel: "Java Selenium" },
};

/**
 * Returns ONLY the tech/automation stacks genuinely applicable to the given Role + Project.
 * Non-coding roles return [] so the UI hides irrelevant language switchers completely.
 */
export function getAvailableStacksForRoleAndProject(
  roleId: RoleId,
  projectNumber: number
): RoleProjectStackOption[] {
  const { languages: projLangs } = getProjectLanguages(projectNumber);
  const spec = getDetailedProjectSpec(projectNumber);

  switch (roleId) {
    case "backend": {
      const viableBackend = (["javascript", "python", "java"] as const).filter((lang) =>
        projLangs.includes(lang)
      );
      if (viableBackend.length > 0) {
        return viableBackend.map((lang) => CODING_STACK_OPT[lang]);
      }
      if (projLangs.includes("sql")) {
        return [CODING_STACK_OPT.javascript, CODING_STACK_OPT.sql];
      }
      return [CODING_STACK_OPT.javascript];
    }
    case "frontend":
      return [CODING_STACK_OPT.javascript];
    case "designer": {
      const contractLangs = (["javascript", "python", "java"] as const).filter((lang) =>
        projLangs.includes(lang)
      );
      return contractLangs.length >= 2
        ? contractLangs.map((lang) => CODING_STACK_OPT[lang])
        : [];
    }
    case "auto_qa": {
      const isPurePythonAiLab =
        projectNumber > 100 && projLangs.length === 1 && projLangs[0] === "python";
      if (isPurePythonAiLab) {
        return [AUTO_QA_STACK_OPT.python, AUTO_QA_STACK_OPT.javascript];
      }
      return [AUTO_QA_STACK_OPT.javascript, AUTO_QA_STACK_OPT.python, AUTO_QA_STACK_OPT.java];
    }
    case "data_eng": {
      const opts: RoleProjectStackOption[] = [CODING_STACK_OPT.sql];
      if (projLangs.includes("python")) {
        opts.push(CODING_STACK_OPT.python);
      }
      return opts;
    }
    case "devops": {
      const opts: RoleProjectStackOption[] = [CODING_STACK_OPT.cloud_devops];
      if (projLangs.includes("python") && projLangs.length > 1) {
        opts.push(CODING_STACK_OPT.python);
      }
      return opts;
    }
    case "security": {
      const isCyberCodeProject =
        /\b(appsec|cyber|devsecops|security|crypto|rls|ssrf|firewall|sbom|zero trust)\b/i.test(
          `${spec.domain} ${spec.name} ${spec.techStack.join(" ")}`
        );
      if (!isCyberCodeProject) return [];
      const viableSec = (["javascript", "python", "java"] as const).filter((lang) =>
        projLangs.includes(lang)
      );
      return viableSec.length >= 2 ? viableSec.map((lang) => CODING_STACK_OPT[lang]) : [];
    }
    case "ba":
    case "po":
    case "ui_ux":
    case "scrum_master":
    case "manual_qa":
    case "test_lead":
    case "prod_ops":
    default:
      return [];
  }
}

export function resolveEffectiveStackForRoleAndProject(
  roleId: RoleId,
  projectNumber: number,
  preferredLanguage?: PreferredProjectLanguage
): PreferredProjectLanguage | undefined {
  const stacks = getAvailableStacksForRoleAndProject(roleId, projectNumber);
  if (stacks.length === 0) return undefined;
  if (preferredLanguage && stacks.some((s) => s.id === preferredLanguage)) {
    return preferredLanguage;
  }
  if (stacks.some((s) => s.id === "javascript")) {
    return "javascript";
  }
  return stacks[0].id;
}

export function getRoleAwareStackLabel(
  roleId: RoleId,
  preferredLanguage?: PreferredProjectLanguage
): string {
  if (roleId === "auto_qa") {
    if (preferredLanguage === "python") return "Python + Playwright";
    if (preferredLanguage === "java") return "Java + Selenium";
    if (preferredLanguage === "sql") return "SQL Integrity Check";
    if (preferredLanguage === "cloud_devops") return "CI Smoke Playwright";
    return "JS/TS + Playwright";
  }
  return getLanguageStackLabel(preferredLanguage);
}

export function getProjectTrack(projectNumber: number) {
  const tier = getProjectDifficulty(projectNumber);
  const spec = getDetailedProjectSpec(projectNumber);
  const track =
    PROJECT_TRACKS.find((t) => t.id === spec.baseTrackId) ??
    PROJECT_TRACKS[(projectNumber - 1) % PROJECT_TRACKS.length];
  const langInfo = deriveProjectLanguages({
    projectNumber,
    name: spec.name,
    domain: spec.domain,
    techStack: spec.techStack,
    coreLearning: spec.coreLearning,
  });
  return {
    ...track,
    ...tier,
    name: spec.name,
    subtitle: spec.subtitle,
    domain: spec.domain,
    coreLearning: spec.coreLearning,
    techStack: spec.techStack,
    languages: langInfo.languages,
    primaryLanguage: langInfo.primaryLanguage,
    realWorldScenario: spec.realWorldScenario,
    keyDeliverable: spec.keyDeliverable,
    featureScope: spec.realWorldScenario,
    projectNumber,
    displayName:
      projectNumber > 100
        ? `AI Live #${projectNumber - 100} (${projectNumber}/125) · ${spec.name.replace(/^AI Live #\d+:\s*/i, "")}`
        : `Project ${projectNumber}/100 · ${spec.name}`,
  };
}

export interface RoadmapProjectItem {
  projectNumber: number;
  name: string;
  domain: string;
  difficulty: ProjectDifficulty;
  color: "acid" | "blue" | "orange" | "coral";
  featureScope: string;
  coreLearning: string;
  keyDeliverable: string;
  techStack: string[];
  languages: PreferredProjectLanguage[];
  primaryLanguage: PreferredProjectLanguage;
  assignedRoleName: string;
  status: "completed" | "active" | "locked";
}

export function getProjectRoadmap(
  currentProjectNumber: number,
  baseRoleIndex: number,
  languageFilter: ProjectLanguageId = "all"
): RoadmapProjectItem[] {
  const all = Array.from({ length: MAX_PROJECTS }, (_, idx) => {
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
      coreLearning: info.coreLearning,
      keyDeliverable: info.keyDeliverable,
      techStack: info.techStack,
      languages: info.languages,
      primaryLanguage: info.primaryLanguage,
      assignedRoleName: ROLE_CATALOG[roleId].name,
      status:
        num < currentProjectNumber
          ? ("completed" as const)
          : num === currentProjectNumber
            ? ("active" as const)
            : ("locked" as const),
    };
  });
  return languageFilter === "all"
    ? all
    : all.filter((item) => matchesProjectLanguage(item.languages, languageFilter));
}

const DAILY_FOCUS_TEMPLATES: Record<RoleId, string[]> = {
  ba: [
    "Understand what users & managers need",
    "Write a simple rule sheet for the feature",
    "Map normal steps and what happens on mistakes",
    "List exact yes/no rules and price calculations",
    "Write down what we are NOT building this week",
    "Double-check rules with Product & Design",
    "Compare screen designs against your rule sheet",
    "Handle mid-week rule changes cleanly",
    "Test the live preview against your rules",
    "Approve the finished feature rules",
  ],
  ui_ux: [
    "Find where users get confused on screen",
    "Draw a simple phone-size layout (360px wide)",
    "Design the laptop screen & button hierarchy",
    "Design loading spinners and empty screen states",
    "Design clear red error boxes & helpful text",
    "Make sure text contrast & keyboard highlight are easy to read",
    "Share final colors & spacing with Frontend Devs",
    "Check the coded web page against your design",
    "Fix spacing or text wrapping issues with QA",
    "Approve final screen look before release",
  ],
  data_eng: [
    "Plan clean database tables and links",
    "Write SQL script to create & update tables safely",
    "Add fast search indexes for filters and sorting",
    "Fix slow repeated database queries with Backend",
    "Add starter test rows so the team can test",
    "Check database speed with realistic test rows",
    "Build summary counts & activity report tables",
    "Make sure table updates do not crash live users",
    "Check staging database health and backups",
    "Sign off database tables for launch",
  ],
  security: [
    "Spot risky ways an attacker could break this page",
    "Check that logins and user permissions cannot be bypassed",
    "Block fake scripts, forged clicks, and bad SQL queries",
    "Hide private emails & passwords in server responses",
    "Block rapid spam logins & repeated bot requests",
    "Verify webhook secret signatures before trusting calls",
    "Scan project packages for known security holes",
    "Check team code changes for leaked secret keys",
    "Verify safe browser security headers on staging",
    "Approve security safety check before launch",
  ],
  devops: [
    "Check build script and team branch protection",
    "Set up staging environment keys safely",
    "Speed up app build cache for faster updates",
    "Make sure automated tests run before any code merges",
    "Add a /api/health page to confirm server & DB are alive",
    "Test automatic deployment to staging preview",
    "Test 1-click safe undo (rollback) in case of bugs",
    "Check app bundle size & remove unused bloat",
    "Promote verified staging build cleanly to live",
    "Confirm live deployment stays healthy & fast",
  ],
  po: [
    "Write a clear user goal and why it helps customers",
    "Write simple 'When user does X, Y happens' rules",
    "Add mistake rules (blank form, 0 items, offline)",
    "Order top-priority tickets for the team first",
    "Check screen mockups match user goals",
    "Decide safely on any mid-sprint change requests",
    "Answer tester questions on edge-case behavior",
    "Test staging preview against your checklist",
    "Prepare simple sprint demo notes for the team",
    "Accept finished work for launch",
  ],
  designer: [
    "Draw how Frontend, Backend & Database talk together",
    "List exact server API URLs (GET / POST / PUT)",
    "Define exact request and reply JSON fields",
    "List clean HTTP error numbers (400 / 404 / 409)",
    "Check database keys & fast lookup indexes",
    "Clarify edge-case API replies with Frontend & Backend",
    "Check team code matches your agreed API structure",
    "Add request limit & security rules to the design",
    "Update architecture map for team demo",
    "Sign off technical blueprint for release",
  ],
  scrum_master: [
    "Run sprint kickoff & check team workload",
    "Run daily standup & clear teammate blockers",
    "Check smooth handoffs from Design to Coding",
    "Fix mid-week team delays early",
    "Check sprint progress & help stuck teammates",
    "Prepare clean handoff from Coding to Testers",
    "Track Manual QA & automated test completion",
    "Prepare sprint demo & team improvement review",
    "Note what went well and what to improve next sprint",
    "Close 2-week sprint cleanly with 0 hidden work",
  ],
  frontend: [
    "Build the clean page layout and main buttons",
    "Show loading spinners and friendly empty states",
    "Connect form & page data to the Backend API",
    "Stop bad inputs & lock button during submit",
    "Show helpful retry buttons when server fails",
    "Fix mobile phone view (360px) with zero cutoffs",
    "Open Pull Request & confirm build checks pass",
    "Apply teammate feedback on your Pull Request",
    "Fix visual or interaction bugs found by Testers",
    "Verify clean UI on live staging preview",
  ],
  backend: [
    "Create clean database tables and setup script",
    "Build the main server API route",
    "Check for blank, zero & negative inputs safely",
    "Prevent duplicate orders when two clicks hit together",
    "Write automated unit & API checks",
    "Speed up slow database lookups with indexes",
    "Open a team Pull Request & run checks",
    "Reply cleanly to teammate code review comments",
    "Fix edge-case bugs reported by Testers",
    "Verify the server stays healthy on staging",
  ],
  manual_qa: [
    "Read acceptance rules & write a clear test list",
    "List normal tests AND mistake/bad-input tests",
    "Test edge values (blank box, 0, -1, huge text)",
    "Test slow 3G network & offline error recovery",
    "Try rapid double-clicking & simultaneous requests",
    "Check phones, tablets & different browsers cleanly",
    "Report clear bugs with exact Steps & Expected result",
    "Re-test fixed developer bugs to confirm they work",
    "Run full click-through check before launch",
    "Write final QA test pass/fail summary",
  ],
  auto_qa: [
    "Set up automated Playwright & API test file",
    "Automate main user flow from login to submit",
    "Add checks that bad inputs safely return errors",
    "Automate retry & edge-case button behavior",
    "Check API JSON keys automatically on every run",
    "Make selectors steady so tests never fail randomly",
    "Open Automation PR & verify checks pass in CI",
    "Improve test clarity after teammate review",
    "Run full automated suite against staging",
    "Publish green automated test report",
  ],
  test_lead: [
    "Plan 2-week testing schedule across team",
    "Assign manual & automated test areas clearly",
    "Check test lists for missing tricky scenarios",
    "Sort reported bugs by urgency so critical ones get fixed first",
    "Track Week 1 test pass progress cleanly",
    "Check automated CI test reliability & speed",
    "Confirm critical P0/P1 bugs are closed safely",
    "Review final staging test evidence",
    "Run pre-launch Go / No-Go quality check",
    "Give final QA green light for release",
  ],
  prod_ops: [
    "Verify staging server config & URLs",
    "Check CI/CD pipeline & build commands",
    "Check secret env keys and /api/health endpoint",
    "Prepare step-by-step launch & undo checklist",
    "Verify final staging build runs smoothly",
    "Run pre-launch speed & health test",
    "Complete live production release checklist",
    "Watch live error logs after launch for 500 spikes",
    "Trace and fix simulated live production alert",
    "Approve post-release live system health",
  ],
};

const ROLE_WORK_PLAYBOOK: Record<
  RoleId,
  {
    toolName: string;
    plainActionVerb: string;
    negativeExample: string;
    verifyExample: string;
    starExample: string;
    coreExampleFn: (focus: string, projectName: string) => string;
  }
> = {
  ba: {
    toolName: "Sprint Board & Copy Studio",
    plainActionVerb: "Write clear business rules & edge-case tables so developers never guess",
    negativeExample: "Rule: If cart quantity <= 0 or coupon expired, reject with clear message 'Coupon invalid' and never apply discount.",
    verifyExample: "Checked BRD in Sprint Board against finance tax table: Expected 18% GST rounded to nearest paise, invalid/0 input rejected -> Verified.",
    starExample: "Situation: Devs were unsure how discount rules applied on invalid or 0-value inputs. Action: Wrote a clear decision table with 3 edge cases in Sprint Board. Result: Zero rework bugs during QA.",
    coreExampleFn: (focus, proj) =>
      `Business Rule for ${proj} (${focus}): 1) Actor: Logged-in user. 2) Happy Path: Valid input saves record cleanly. 3) Edge Rule: Missing/0 input blocks save with clear user message.`,
  },
  po: {
    toolName: "Sprint Board",
    plainActionVerb: "Write testable 'Given / When / Then' acceptance rules covering both normal users and mistakes",
    negativeExample: "Given a user with empty cart, When clicking Checkout, Then block submit and show 'Add at least 1 item' with HTTP 400.",
    verifyExample: "Checked all 3 Sprint Board Acceptance Criteria boxes cleanly after testing staging happy + failure paths.",
    starExample: "Situation: Sprint story lacked failure rules. Action: Added explicit Given/When/Then criteria in Sprint Board for bad input & timeouts. Result: QA & Dev aligned with zero scope confusion.",
    coreExampleFn: (focus, proj) =>
      `User Story (${proj} · ${focus}): Given an active user, When they perform ${focus}, Then system succeeds cleanly. Edge rule: reject missing/0/invalid input with a clear error message.`,
  },
  ui_ux: {
    toolName: "UI Spec & Design Inspect",
    plainActionVerb: "Design Desktop & 360px Mobile layouts plus Loading, Empty, and Error screens",
    negativeExample: "On 360px phone width: keep button disabled ('Saving...') while API is loading so double-taps cannot double-charge.",
    verifyExample: "Tested UI Spec Mobile 360px + Error Toast state: text wraps cleanly, zero horizontal scroll, 4.5:1 contrast passed.",
    starExample: "Situation: Mobile users double-clicked submit and hit clipped error banners. Action: Designed a loading-lock button & clear Error/Empty states in UI Spec. Result: Zero mobile layout overlaps.",
    coreExampleFn: (focus, proj) =>
      `UI Spec (${proj} · ${focus}): Frame 1 = Mobile 360px + Desktop 1440px. States: Loading skeleton, Empty message CTA, and clear red Error toast.`,
  },
  designer: {
    toolName: "API Sandbox & SQL Lab",
    plainActionVerb: "Define exact API URLs, JSON shapes, HTTP status codes (200/400/404), and table keys",
    negativeExample: "Return HTTP 400 Bad Request { error: 'qty must be >= 1' } on bad input, HTTP 409 on conflict, never 500.",
    verifyExample: "Verified OpenAPI schema & tested valid (200) vs bad payload (400) in API Sandbox cleanly.",
    starExample: "Situation: Frontend & Backend disagreed on JSON field names. Action: Published clear OpenAPI contract + status codes before coding started. Result: Zero integration bugs on Day 3.",
    coreExampleFn: (focus, proj) =>
      `API Contract (${proj} · ${focus}): POST /api/v1/orders { itemId: string, qty: number } -> 201 { orderId, totalPaise } | 400 { error }`,
  },
  scrum_master: {
    toolName: "Sprint Board & Standups",
    plainActionVerb: "Spot stalled blockers early, keep sprint flow smooth, and unblock Dev <-> QA handoffs",
    negativeExample: "If Backend PR is delayed > 24h blocking QA, split API mock fixture cleanly so QA starts edge tests immediately.",
    verifyExample: "Reviewed Sprint Board columns & daily standups: 0 overdue blockers, all carried-over risks flagged cleanly.",
    starExample: "Situation: QA waited 2 days for Backend deployment. Action: Set up daily contract handoff check + mock test unblock in Sprint Board. Result: Finished 100% of sprint stories on time.",
    coreExampleFn: (focus, proj) =>
      `Scrum Health Plan (${proj} · ${focus}): Check WIP limits, verify upstream specs done before coding, log owners & target hours for any blocker.`,
  },
  frontend: {
    toolName: "PR Gate & UI Spec",
    plainActionVerb: "Build clean React/UI screens, handle Loading & Error banners safely, and prevent double-clicks",
    negativeExample: "Disable submit button (`disabled={busy}`) during fetch and display backend 400 error message clearly instead of silent failure.",
    verifyExample: "Tested happy submit (200 OK), invalid input error banner (400), and 360px mobile width with 0 console errors.",
    starExample: "Situation: Slow Wi-Fi caused users to click Pay twice. Action: Added pending lock state + accessible error alert in React. Result: Eliminated duplicate requests and broken mobile UI.",
    coreExampleFn: (focus, proj) =>
      `Frontend Component (${proj} · ${focus}): Track loading/error state; validate fields before submit; render accessible error banner on HTTP 400.`,
  },
  backend: {
    toolName: "API Sandbox & PR Gate",
    plainActionVerb: "Write safe server code that checks bad inputs (HTTP 400), protects money/stock, and saves cleanly",
    negativeExample: "Reject `qty <= 0` or missing fields immediately with HTTP 400; use atomic `WHERE stock >= qty` SQL so parallel clicks never oversell.",
    verifyExample: "Expected: 200 OK for valid payload, 400 for qty=0, 404 for unknown ID. Actual: Verified all 3 status codes in API Sandbox.",
    starExample: "Situation: API endpoint crashed 500 on empty input. Action: Added input validation returning clean HTTP 400 + tests. Result: Eliminated 500 crashes completely.",
    coreExampleFn: (focus, proj) =>
      `export async function handleRequest(input: { qty: number }) { if (!input || !Number.isInteger(input.qty) || input.qty <= 0) return { status: 400, error: "Quantity must be >= 1" }; return { status: 200, ok: true }; } // ${proj}: ${focus}`,
  },
  data_eng: {
    toolName: "SQL Lab (PostgreSQL Sandbox)",
    plainActionVerb: "Design clean tables, foreign keys, and fast database indexes so queries stay fast under load",
    negativeExample: "Add CHECK (price_paise >= 0) and NOT NULL rules + composite B-Tree index `(tenant_id, status)` to prevent slow full-table scans.",
    verifyExample: "Ran CREATE INDEX + EXPLAIN ANALYZE in SQL Lab: query switched from Seq Scan (184ms) -> Index Scan (1.6ms).",
    starExample: "Situation: Dashboard query scanned 2M rows slowly. Action: Built composite index `(tenant_id, status)` verified with EXPLAIN. Result: Latency dropped from 184ms to 1.6ms.",
    coreExampleFn: (focus, proj) =>
      `CREATE TABLE records (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, amount_paise INTEGER NOT NULL);\nCREATE INDEX idx_records_user ON records(user_id); -- ${proj}: ${focus}`,
  },
  security: {
    toolName: "PR Gate & API Sandbox",
    plainActionVerb: "Check for leaked secrets, URL tampering (IDOR), SQL injection, and broken login checks",
    negativeExample: "Block `?userId=other` on API routes by deriving owner strictly from signed session cookie (`session.id`), returning HTTP 403 on mismatch.",
    verifyExample: "Tested tampered ID in API Sandbox cleanly: rejected with HTTP 403 Forbidden and 0 leaked student fields.",
    starExample: "Situation: Route trusted userId from query URL. Action: Enforced server session ownership check + HTTP 403 guard. Result: Closed IDOR vulnerability before release.",
    coreExampleFn: (focus, proj) =>
      `Security Check (${proj} · ${focus}): 1) Derive user strictly from verified session. 2) Parameterize all SQL ($1). 3) Mask sensitive keys in responses/logs.`,
  },
  manual_qa: {
    toolName: "API Sandbox & Sprint Board",
    plainActionVerb: "Try breaking features like a real impatient user (slow 3G, 0/negative values, double-clicks, mobile)",
    negativeExample: "Slow 3G + double click test: clicked Submit twice rapidly -> verified only 1 record saved and second click was locked.",
    verifyExample: "Tested boundary matrix (empty, 0, -1, huge string, mobile 360px): Expected HTTP 400 + red alert -> Actual: Passed / Bug filed in Sprint Board.",
    starExample: "Situation: Negative input triggered a 500 crash in staging. Action: Executed 0/-1 boundary & slow-3G checks before launch. Result: Caught P1 crash early before real users hit it.",
    coreExampleFn: (focus, proj) =>
      `Manual QA Charter (${proj} · ${focus}): 1) Happy path -> 200 OK. 2) Empty/0/-1 boundary -> clear error, no crash. 3) Mobile 360px & double-tap check.`,
  },
  auto_qa: {
    toolName: "PR Gate & CI Suite",
    plainActionVerb: "Write automated tests that click screens / call APIs on every code push so old features never break",
    negativeExample: "Assert BOTH valid 200 response AND that negative/empty payload cleanly returns HTTP 400 and visible user error alert.",
    verifyExample: "Ran automated test assertion: 4/4 visible role checks + negative HTTP 400 assertions green in CI log.",
    starExample: "Situation: Regressions slipped when Devs edited checkout. Action: Added Playwright/API tests using stable role selectors + negative assertions. Result: CI catches bugs in seconds.",
    coreExampleFn: (focus, proj) =>
      `Auto Test Spec (${proj} · ${focus}): Assert accessible button/output text (` + "`getByRole`" + `) and verify invalid input returns 400 error safely.`,
  },
  test_lead: {
    toolName: "Sprint Board & Bug Monitor",
    plainActionVerb: "Check Manual QA proof, Automated CI green status, and open bugs before approving release",
    negativeExample: "Hold release (NO-GO) if any P0/P1 bug_rework ticket remains open or CI fails; document exact blocker owner cleanly.",
    verifyExample: "Audited sprint quality gate: Manual matrix passed, Auto CI green, 0 open P0/P1 bugs -> Approved Sign-Off.",
    starExample: "Situation: Release requested while 1 payment bug was open. Action: Held Go/No-Go sign-off until regression & CI verified fix. Result: Clean 0-P0 production rollout.",
    coreExampleFn: (focus, proj) =>
      `QA Sign-Off Check (${proj} · ${focus}): 1) Acceptance criteria verified. 2) Negative/mobile tests passed. 3) 0 open P0/P1 bugs + green CI.`,
  },
  devops: {
    toolName: "CI Gate & Bug Monitor",
    plainActionVerb: "Check build pipelines, secret env vars, health checks, and safe 1-click rollback plans",
    negativeExample: "Verify `/api/health` returns 200 only when app/DB is ready and confirm previous build rollback works in < 60s if 5xx rises.",
    verifyExample: "Verified CI typecheck + unit tests + Next production build green cleanly; staging `/api/health` returned HTTP 200.",
    starExample: "Situation: Missing env key caused crash after deploy. Action: Added boot check + staging CI health gate & rollback script. Result: 100% smooth zero-downtime releases.",
    coreExampleFn: (focus, proj) =>
      `CI/Deploy Checklist (${proj} · ${focus}): 1) Run tsc/test/build gates. 2) Verify secrets in deployment env. 3) Confirm /api/health 200 & rollback tag.`,
  },
  prod_ops: {
    toolName: "Bug Monitor",
    plainActionVerb: "Watch live health metrics & stack traces after launch, fix crashes calmly, and prevent repeats",
    negativeExample: "When HTTP 5xx error spike > 1%, inspect Bug Monitor breadcrumbs/recent deploy first -> rollback or hotfix -> add alert rule.",
    verifyExample: "Inspected Bug Monitor trace (`checkout.ts:28` null crash), verified /api/health & hotfix stopped 5xx errors, rollback plan ready, incident Resolved.",
    starExample: "Situation: Production 500 error spiked on empty coupon post-deploy. Action: Traced line in Bug Monitor, restored stability, added empty guard. Result: Latency stabilized and 0 repeat crashes.",
    coreExampleFn: (focus, proj) =>
      `SRE Runbook (${proj} · ${focus}): 1) Check /api/health & 5xx logs. 2) Read top Bug Monitor stack trace frame. 3) Mitigate/rollback first, then fix root cause.`,
  },
};

const ROLE_LEARNING_LADDER: Record<RoleId, { basic: string; advanced: string }> = {
  ba: { basic: "Write clear rules & yes/no user scenarios so nothing is ambiguous.", advanced: "Handle tax rounding, multi-step refunds, and complex edge policies across systems." },
  po: { basic: "Turn user needs into clear checklists with normal + failure cases.", advanced: "Prioritize across conflicting business goals using real user conversion metrics." },
  ui_ux: { basic: "Design clean phone & laptop layouts with loading and empty states.", advanced: "Build accessible multi-screen systems that block accidental double clicks cleanly." },
  designer: { basic: "Plan clear API request/response formats and error numbers (200 vs 400).", advanced: "Architect scalable caches, queues, and safe retries across services." },
  scrum_master: { basic: "Keep daily updates short and spot blockers before teammates get stuck.", advanced: "Balance team workload, protect release deadlines, and run calm retrospectives." },
  frontend: { basic: "Show data cleanly on screen, validate inputs, and lock double-clicks.", advanced: "Eliminate page jumps, handle expired logins, and keep slow 3G fast." },
  backend: { basic: "Save clean records, reject bad numbers (400), and avoid crashes.", advanced: "Prevent race conditions under heavy load using safe database locks & idempotency." },
  data_eng: { basic: "Store facts in separate clean columns with primary & foreign keys.", advanced: "Cut slow multi-second queries to 2ms with composite B-Tree indexes & zero-downtime updates." },
  security: { basic: "Ensure users must log in and cannot peek at another student's data.", advanced: "Stop SQL injection, CSRF, secret leaks, and rapid brute-force attacks." },
  manual_qa: { basic: "Test normal usage plus blank, zero, negative, and phone-width screens.", advanced: "Expose subtle timing, slow-network, and double-tap race bugs before launch." },
  auto_qa: { basic: "Write repeatable checks for happy paths and error banners.", advanced: "Run full zero-flake browser & API safety suites automatically on every code push." },
  test_lead: { basic: "Check that every task passes its acceptance checklist before shipping.", advanced: "Run strict Go/No-Go release gates balancing launch speed with zero critical bugs." },
  devops: { basic: "Verify automated builds, tests, and environment keys pass cleanly.", advanced: "Ship zero-downtime updates with automated healthchecks & 1-minute safe rollbacks." },
  prod_ops: { basic: "Check `/api/health` and logs so live crashes never sit unnoticed.", advanced: "Triage sudden traffic spikes or 500 alerts calmly and prevent repeat incidents." },
};

function getLanguageAdaptedRoleContext(
  roleId: RoleId,
  focus: string,
  trackName: string,
  preferredLanguage?: PreferredProjectLanguage,
  projectNumber = 1
): {
  toolLabel: string;
  actionVerb: string;
  coreExample: string;
  negativeExample: string;
  verifyExample: string;
} {
  const meta = ROLE_WORK_PLAYBOOK[roleId];
  const e = getDomainEntity(projectNumber, trackName);
  const fm = getEntityFieldMeta(e);
  const colName = e.field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
  if (!preferredLanguage) {
    if (roleId === "auto_qa") {
      return {
        toolLabel: "PR Gate & JS/TS Playwright Suite",
        actionVerb: `write JS/TS Playwright automated checks for ${e.uiItem} and ${e.endpoint}`,
        coreExample: `test("${e.shortName}: ${focus}", async ({ page }) => { await page.goto("http://localhost:3000"); await page.getByLabel("${e.field}").fill(${JSON.stringify(String(JSON.parse(fm.invalidJson)))}); await page.getByRole("button", { name: /${e.uiItem}/i }).click(); await expect(page.getByRole("alert")).toBeVisible(); });`,
        negativeExample: `Assert ${e.badValue} triggers HTTP 400 and visible [role="alert"] error on ${e.shortName}.`,
        verifyExample: `Ran JS/TS Playwright suite against ${e.endpoint}: happy + negative assertions green.`,
      };
    }
    return {
      toolLabel: meta.toolName,
      actionVerb: meta.plainActionVerb,
      coreExample: meta.coreExampleFn(focus, trackName),
      negativeExample: meta.negativeExample,
      verifyExample: meta.verifyExample,
    };
  }
  const langLabel = getRoleAwareStackLabel(roleId, preferredLanguage);

  if (roleId === "backend") {
    if (preferredLanguage === "python") {
      const needsMath = fm.fieldType === "float" || fm.fieldType === "temp_celsius";
      return {
        toolLabel: "API Sandbox (Python FastAPI + pytest)",
        actionVerb: `build Python FastAPI ${e.endpoint} handlers that validate ${e.field} (HTTP 400) and persist to ${e.table}`,
        coreExample: `${needsMath ? "import math\n" : ""}from pydantic import BaseModel\n\nclass RecordPayload(BaseModel):\n    ${e.field}: ${fm.pyType}\n\n@router.post("${e.endpoint}", status_code=201)\ndef create_record(payload: RecordPayload):\n    if ${fm.pyGuard(`payload.${e.field}`)}:\n        raise HTTPException(status_code=400, detail="Invalid ${e.field}: blocked ${e.badValue} (${fm.badLabel})")\n    return {"ok": True, "table": "${e.table}"}  # ${e.shortName}: ${focus}`,
        negativeExample: `Reject ${e.badValue} via Pydantic / HTTPException(status_code=400) before touching ${e.table}.`,
        verifyExample: `Ran pytest -q and tested ${e.endpoint} 201 + ${e.shortBad} (400) + unknown ID (404).`,
      };
    }
    if (preferredLanguage === "java") {
      const javaInvalidGuard =
        fm.fieldType === "string"
          ? `req.${e.field}() == null || req.${e.field}().isBlank()`
          : fm.fieldType === "temp_celsius"
            ? `!Double.isFinite(req.${e.field}()) || req.${e.field}() < -50 || req.${e.field}() > 100`
            : fm.fieldType === "float"
              ? `!Double.isFinite(req.${e.field}()) || req.${e.field}() < 0 || req.${e.field}() > 1`
              : `req.${e.field}() <= 0`;
      return {
        toolLabel: "API Sandbox (Java Spring Boot + JUnit 5)",
        actionVerb: `build Java Spring Boot @RestController for ${e.endpoint} with ResponseEntity 400 guards`,
        coreExample: `@PostMapping("${e.endpoint}")\npublic ResponseEntity<?> create(@RequestBody FeatureReq req) {\n  if (${javaInvalidGuard}) return ResponseEntity.status(400).body(Map.of("error", "Invalid ${e.field}: ${e.badValue} (${fm.badLabel})"));\n  return ResponseEntity.status(201).body(Map.of("ok", true, "table", "${e.table}")); // ${e.shortName}: ${focus}\n}`,
        negativeExample: `Return ResponseEntity.status(400) for ${e.badValue}; use parameterized JDBC/JPA on ${e.table}.`,
        verifyExample: `Ran mvn test (JUnit 5) and verified ${e.endpoint} 201 Created, 400 Bad Request, and 404.`,
      };
    }
  }

  if (roleId === "auto_qa") {
    if (preferredLanguage === "python") {
      return {
        toolLabel: "PR Gate & Python Playwright + pytest Suite",
        actionVerb: `write automated Python + Playwright QA assertions for ${e.endpoint} and ${e.uiItem} (zero app implementation)`,
        coreExample: `import pytest\nfrom playwright.sync_api import sync_playwright, expect\n\n@pytest.mark.e2e\ndef test_${e.table}_invalid_shows_alert():\n    with sync_playwright() as p:\n        browser = p.chromium.launch()\n        try:\n            page = browser.new_page()\n            page.goto("http://localhost:3000")\n            res = page.request.post("http://localhost:3000${e.endpoint}", data={"${e.field}": ${fm.invalidJson}})\n            assert res.status == 400\n            page.get_by_role("button", name="${e.uiItem}").click()\n            expect(page.get_by_role("alert")).to_be_visible()  # ${e.shortName}: ${focus}\n        finally:\n            browser.close()`,
        negativeExample: `In Python Playwright + pytest: assert BOTH happy-path 200/201 AND that ${e.badValue} triggers HTTP 400 + visible [role='alert'].`,
        verifyExample: `Ran pytest -v (Python Playwright) in CI: ${e.uiItem} & ${e.endpoint} expected 200 + negative 400 assertions green.`,
      };
    }
    if (preferredLanguage === "java") {
      const invalidLit = JSON.stringify(String(JSON.parse(fm.invalidJson)));
      return {
        toolLabel: "PR Gate & Java Selenium + TestNG Suite",
        actionVerb: `write automated Java + Selenium WebDriver QA assertions for ${e.uiItem} and ${e.endpoint} (zero app implementation)`,
        coreExample: `@Test\npublic void verifyErrorOnInvalidInput() {\n  WebDriver driver = new ChromeDriver();\n  try {\n    driver.get("http://localhost:3000");\n    driver.findElement(By.cssSelector("input")).sendKeys(${invalidLit});\n    driver.findElement(By.cssSelector("button")).click();\n    String alertText = new WebDriverWait(driver, Duration.ofSeconds(5)).until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector("[role='alert']"))).getText();\n    Assert.assertEquals(alertText.isEmpty(), false); // ${e.shortName}: ${focus}\n  } finally {\n    driver.quit();\n  }\n}`,
        negativeExample: `In Java Selenium + TestNG: assert happy path AND assert visible error alert via WebDriverWait for ${e.badValue}.`,
        verifyExample: `Ran mvn test (Java Selenium + TestNG): ${e.uiItem} positive & negative QA checks green.`,
      };
    }
    return {
      toolLabel: "PR Gate & JS/TS Playwright Suite",
      actionVerb: `write automated JS/TS Playwright QA assertions for ${e.uiItem} and ${e.endpoint}`,
      coreExample: `test("${e.shortName}: ${focus}", async ({ page }) => {\n  await page.goto("http://localhost:3000");\n  await page.getByLabel("${e.field}").fill(${JSON.stringify(String(JSON.parse(fm.invalidJson)))});\n  await page.getByRole("button", { name: /${e.uiItem}/i }).click();\n  await expect(page.getByRole("alert")).toBeVisible();\n});`,
      negativeExample: `In JS/TS Playwright: assert BOTH valid ${e.endpoint} flow AND visible [role="alert"] on ${e.badValue}.`,
      verifyExample: `Ran npx playwright test: ${e.uiItem} happy & negative assertions green.`,
    };
  }

  if (roleId === "data_eng") {
    if (preferredLanguage === "python") {
      return {
        toolLabel: "SQL Lab & Python Data Pipeline",
        actionVerb: `write Python data validation pipelines + PostgreSQL DDL/indexes for ${e.table}`,
        coreExample: `CREATE TABLE IF NOT EXISTS ${e.table} (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, ${colName} ${fm.sqlType} NOT NULL ${fm.sqlCheck(colName)}); -- Python psycopg: ${e.shortName} (${focus})`,
        negativeExample: `Quarantine null or ${e.shortBad} rows in Python before parameterized %s PostgreSQL insert into ${e.table}.`,
        verifyExample: `Verified Python pipeline + SELECT/CREATE INDEX + SQL EXPLAIN ANALYZE Index Scan on ${e.table} (1.5ms).`,
      };
    }
    if (preferredLanguage === "java") {
      return {
        toolLabel: "SQL Lab & Java JDBC Pipeline",
        actionVerb: `write Java JDBC PreparedStatement pipelines + PostgreSQL constraints on ${e.table}`,
        coreExample: `CREATE TABLE IF NOT EXISTS ${e.table} (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, ${colName} ${fm.sqlType} NOT NULL ${fm.sqlCheck(colName)}); -- Java JDBC: ${e.shortName} (${focus})`,
        negativeExample: `Use JDBC PreparedStatement (?) + SQL CHECK constraints on ${e.table} to block ${e.badValue}.`,
        verifyExample: `Executed DDL + Java JDBC batch check + EXPLAIN ANALYZE on ${e.table}.`,
      };
    }
  }

  if (roleId === "devops") {
    if (preferredLanguage === "python") {
      return {
        toolLabel: "CI Gate (Python ruff + pytest + Docker)",
        actionVerb: `configure Python CI checks (ruff, pytest), ${e.endpoint} health probes, and safe rollbacks`,
        coreExample: `jobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - run: ruff check . && pytest -q\n      - run: curl -f http://localhost:3000/api/health # ${e.shortName}: ${focus}`,
        negativeExample: `Block merge if pytest or ruff fails; auto-rollback if /api/health or ${e.endpoint} returns non-200.`,
        verifyExample: `Verified GitHub Actions ruff + pytest + /api/health 200 OK green for ${e.shortName}.`,
      };
    }
    if (preferredLanguage === "java") {
      return {
        toolLabel: "CI Gate (Java Maven + JUnit + Docker)",
        actionVerb: `configure Java Maven CI gates (mvn test/package), /api/health probes, and safe rollbacks`,
        coreExample: `jobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - run: mvn test && mvn package -DskipTests\n      - run: curl -f http://localhost:3000/api/health # ${e.shortName}: ${focus}`,
        negativeExample: `Block release if mvn test fails; rollback JVM artifact tag in <60s if /api/health degrades.`,
        verifyExample: `Verified Maven test/package pipeline + /api/health 200 OK green for ${e.shortName}.`,
      };
    }
  }

  return {
    toolLabel: `${meta.toolName} (${langLabel})`,
    actionVerb: `${meta.plainActionVerb} (${langLabel} stack)`,
    coreExample: meta.coreExampleFn(focus, `${trackName} · ${langLabel}`),
    negativeExample: meta.negativeExample,
    verifyExample: meta.verifyExample,
  };
}

function buildDailyLearnings(
  roleId: RoleId,
  focus: string,
  difficulty: ProjectDifficulty,
  workingDay: number,
  trackName = "This Product",
  preferredLanguage?: PreferredProjectLanguage,
  projectNumber = 1
): string[] {
  const roleName = ROLE_CATALOG[roleId].name;
  const ladder = ROLE_LEARNING_LADDER[roleId];
  const adapted = getLanguageAdaptedRoleContext(
    roleId,
    focus,
    trackName,
    preferredLanguage,
    projectNumber
  );
  return [
    `In Simple Words (Day ${workingDay}): "${focus}" simply means ${adapted.actionVerb}.`,
    `Basic -> Advanced Progression (${difficulty} Level): Start by mastering the basics (${ladder.basic}) and grow toward senior work (${ladder.advanced}).`,
    `Why Your Team Needs This: Teammates building ${trackName} count on you as ${roleName} to finish "${focus}" safely before they can build their step.`,
    `How to Explain It in an Interview: State the real Problem -> the Exact Step you took in ${adapted.toolLabel} -> how it helped users.`,
  ];
}

export function buildDailySubItems(
  taskIdPrefix: string,
  roleId: RoleId,
  focus: string,
  trackName = "this project",
  scenario = "Deliver reliable, bug-free features users can trust.",
  preferredLanguage?: PreferredProjectLanguage,
  projectNumber = 1
): DailySubItem[] {
  const roleName = ROLE_CATALOG[roleId].name;
  const meta = ROLE_WORK_PLAYBOOK[roleId];
  const e = getDomainEntity(projectNumber, trackName);
  const adapted = getLanguageAdaptedRoleContext(
    roleId,
    focus,
    trackName,
    preferredLanguage,
    projectNumber
  );
  const langTag = preferredLanguage ? ` (${getRoleAwareStackLabel(roleId, preferredLanguage)})` : "";
  return [
    {
      id: `${taskIdPrefix}-t1`,
      label: `1. Core Work (Simple Steps) — ${focus}${langTag}`,
      promptHint: `${adapted.actionVerb} for "${e.shortName}".`,
      steps: [
        `Step 1 (Open Sprint Tool · ${e.shortName}): Open Sprint Tool (${adapted.toolLabel}) and spot the target (${e.endpoint} / ${e.uiItem}) in ${scenario}.`,
        `Step 2 (Build Safe Core): Write your ${roleName}${langTag} solution handling valid input into ${e.table}.`,
        `Step 3 (Block Mistakes): Guard against ${e.badValue} cleanly so the app never crashes.`,
        `Step 4 (Verify): Run checks in ${adapted.toolLabel} and confirm both valid and error outputs match.`,
      ],
      exampleFormat: adapted.coreExample,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t2`,
      label: `2. What If Something Goes Wrong? (Edge Check)`,
      promptHint: `Protect against real mistakes: empty form, qty 0, negative number, slow 3G internet, or double-clicks.`,
      steps: [
        `Ask yourself: "What breaks if a student sends blank input, 0, clicks twice fast, or loses internet?"`,
        `Write the exact safe rule or guard (like returning HTTP 400 or showing a helpful error message cleanly).`,
      ],
      exampleFormat: adapted.negativeExample,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t3`,
      label: `3. Test in ${adapted.toolLabel} & Save Proof`,
      promptHint: `Run both a normal test AND a failure test in ${adapted.toolLabel}, then record Expected vs Actual.`,
      steps: [
        `Open ${adapted.toolLabel} (from "Open Sprint Tool") and run your change against real sample data.`,
        `Note down: 1) What you expected to happen, and 2) What actually happened (status code, latency, or UI look).`,
      ],
      exampleFormat: adapted.verifyExample,
      status: "pending",
    },
    {
      id: `${taskIdPrefix}-t4`,
      label: `4. Explain Your Work (3-Sentence Interview Story)`,
      promptHint: `Turn today's work into simple human words you can say proudly to any interviewer (Problem -> Action -> Result).`,
      steps: [
        `Sentence 1 (Situation): What problem or task were you given today in ${trackName}?`,
        `Sentence 2 (Action): What exact step did you build, test, or fix?`,
        `Sentence 3 (Result): How did it make the product safer, faster, or cleaner for users?`,
      ],
      exampleFormat: meta.starExample,
      status: "pending",
    },
  ];
}

const SPRINT_FOCUS_STAGE_ANGLES: Record<
  number,
  { badge: string; angles: string[] }
> = {
  1: {
    badge: "Sprint 1 Basics",
    angles: [
      "Core Happy Flow",
      "First Working Form / Table",
      "Simple Field Rules",
      "Clear Success Message",
      "Basic Starter Check",
      "Clean Screen Layout",
      "Safe Data Saving",
      "Reviewer Check",
      "Small Bug Fix",
      "Week 1 Demo Ready",
    ],
  },
  2: {
    badge: "Sprint 2 Error Guards",
    angles: [
      "Empty Input Check",
      "Zero & Negative Blocking",
      "Double-Click Lock",
      "Friendly Red Error Text",
      "Mobile 360px Fit",
      "Session Expiry Guard",
      "Network Retry Flow",
      "Edge Test List",
      "Fix Validation Bugs",
      "Error Handling Sign-Off",
    ],
  },
  3: {
    badge: "Sprint 3 Live Sync",
    angles: [
      "UI to API Hookup",
      "API to Database Write",
      "Filtering & Pagination",
      "Foreign Key Integrity",
      "Clean HTTP 200 vs 400",
      "Loading & Empty States",
      "API Contract Match",
      "Cross-Role Integration",
      "End-to-End Flow Test",
      "Live Sync Milestone",
    ],
  },
  4: {
    badge: "Sprint 4 Speed & Safety",
    angles: [
      "Fast Database Index",
      "Stop Duplicate Requests",
      "Session & Auth Boundary",
      "Block SQL/XSS Risk",
      "Rate Limit Protection",
      "Automated Test Coverage",
      "Slow 3G Speed Check",
      "Security Checklist Audit",
      "Fix CI Test Flakes",
      "Security & Speed Gate",
    ],
  },
  5: {
    badge: "Sprint 5 Scale & Launch",
    angles: [
      "High Traffic Ready",
      "Cache & Latency Tuning",
      "Live Health Probe",
      "5xx Alert & Logs Check",
      "Safe Rollback Drill",
      "Full Regression Matrix",
      "Release Readiness Review",
      "Final Bug Triage",
      "Stakeholder Demo Notes",
      "Production Launch Sign-Off",
    ],
  },
};

export function getUniqueDailyFocus(
  roleId: RoleId,
  projectNumber: number,
  sprintNumber: number,
  workingDay: number
): string {
  const templates = DAILY_FOCUS_TEMPLATES[roleId];
  const shift = ((sprintNumber - 1) * 3 + (projectNumber - 1)) % templates.length;
  const baseTopic = templates[(workingDay - 1 + shift) % templates.length];
  const sprintMeta = SPRINT_FOCUS_STAGE_ANGLES[sprintNumber] ?? SPRINT_FOCUS_STAGE_ANGLES[1];
  const angle = sprintMeta.angles[(workingDay - 1) % sprintMeta.angles.length];
  const spec = getDetailedProjectSpec(projectNumber);
  const shortProj = spec.name.split(":")[0].trim();
  return `${shortProj}: ${baseTopic} · ${angle}`;
}

export function resolveRichTaskDetails(params: {
  task: DailyTask;
  trackName: string;
  scenario: string;
  coreLearning?: string;
  friendlyToolLabel: string;
  preferredLanguage?: PreferredProjectLanguage;
}): {
  title: string;
  plainEnglishSummary: string;
  coreLearning: string;
  bulletPoints: string[];
  expectedResultExample: string;
} {
  const {
    task,
    trackName,
    scenario,
    coreLearning,
    friendlyToolLabel,
    preferredLanguage,
  } = params;
  const wd = task.workingDayNumber ?? Math.min(10, task.calendarDay);
  const focus = getUniqueDailyFocus(task.roleId, task.projectNumber, task.sprintNumber, wd);
  const title = task.isWeekend ? task.title : `Day ${wd}: ${focus}`;

  const guide = buildPlainEnglishTaskGuide({
    projectNumber: task.projectNumber,
    sprintNumber: task.sprintNumber,
    workingDay: wd,
    roleId: task.roleId,
    focus,
    trackName,
    scenario,
    coreLearning,
    friendlyToolLabel,
    preferredLanguage,
  });

  const expectedResultExample = buildExpectedResultExample(
    task.projectNumber,
    task.roleId,
    focus,
    trackName,
    task.sprintNumber,
    wd,
    preferredLanguage
  );

  return {
    title,
    plainEnglishSummary: guide.plainEnglishSummary,
    coreLearning: coreLearning ?? `Master "${focus}" cleanly in ${trackName}.`,
    bulletPoints: guide.bulletPoints,
    expectedResultExample,
  };
}

/**
 * Builds either a 5-day continuous Express project schedule (D1..D5, Projects 1-4 & Fast Pro tracks)
 * or a 14-calendar-day schedule (10 working days, Sat/Sun off) for deep multi-sprint projects.
 */
export function buildSprintDailyTasks(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId,
  paceMode?: PaceMode,
  preferredLanguage?: PreferredProjectLanguage
): DailyTask[] {
  const track = getProjectTrack(projectNumber);
  const roleDef = ROLE_CATALOG[roleId];
  const tasks: DailyTask[] = [];
  const meta = ROLE_WORK_PLAYBOOK[roleId];
  const resolvedPace = getEffectivePaceMode(projectNumber, paceMode);

  if (resolvedPace === "express_5d") {
    for (let day = 1; day <= EXPRESS_SPRINT_DAYS; day++) {
      const focus = getUniqueDailyFocus(roleId, projectNumber, sprintNumber, day);
      const taskId = `dt-p${projectNumber}-s${sprintNumber}-d${day}-${roleId}`;
      const guide = buildPlainEnglishTaskGuide({
        projectNumber,
        sprintNumber,
        workingDay: day,
        roleId,
        focus,
        trackName: track.name,
        scenario: track.realWorldScenario,
        coreLearning: track.coreLearning,
        friendlyToolLabel: meta.toolName,
        preferredLanguage,
      });

      tasks.push({
        id: taskId,
        projectNumber,
        sprintNumber,
        calendarDay: day,
        workingDayNumber: day,
        isWeekend: false,
        roleId,
        title: `Day ${day}: ${focus}`,
        description: `${track.name} · 5-Day Express (Project ${projectNumber}/${projectNumber <= FOUNDATION_EXPRESS_PROJECTS ? FOUNDATION_EXPRESS_PROJECTS : MAX_PROJECTS}) · Role: ${roleDef.name}${preferredLanguage ? ` · ${getRoleAwareStackLabel(roleId, preferredLanguage)}` : ""}.`,
        coreLearning: track.coreLearning,
        plainEnglishSummary: guide.plainEnglishSummary,
        learnings: buildDailyLearnings(
          roleId,
          focus,
          track.difficulty,
          day,
          track.name,
          preferredLanguage,
          projectNumber
        ),
        bulletPoints: guide.bulletPoints,
        expectedResultExample: buildExpectedResultExample(
          projectNumber,
          roleId,
          focus,
          track.name,
          sprintNumber,
          day,
          preferredLanguage
        ),
        subItems: buildDailySubItems(
          taskId,
          roleId,
          focus,
          track.name,
          track.realWorldScenario,
          preferredLanguage,
          projectNumber
        ),
        status: "pending",
      });
    }
    return tasks;
  }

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
      const focus = getUniqueDailyFocus(roleId, projectNumber, sprintNumber, workingDay);
      const taskId = `dt-p${projectNumber}-s${sprintNumber}-d${calDay}-${roleId}`;
      const guide = buildPlainEnglishTaskGuide({
        projectNumber,
        sprintNumber,
        workingDay,
        roleId,
        focus,
        trackName: track.name,
        scenario: track.realWorldScenario,
        coreLearning: track.coreLearning,
        friendlyToolLabel: meta.toolName,
        preferredLanguage,
      });

      tasks.push({
        id: taskId,
        projectNumber,
        sprintNumber,
        calendarDay: calDay,
        workingDayNumber: workingDay,
        isWeekend: false,
        roleId,
        title: `Day ${workingDay}: ${focus}`,
        description: `${track.name} · Sprint ${sprintNumber}/5 (${track.difficulty}) · Role: ${roleDef.name}${preferredLanguage ? ` · ${getRoleAwareStackLabel(roleId, preferredLanguage)}` : ""}.`,
        coreLearning: track.coreLearning,
        plainEnglishSummary: guide.plainEnglishSummary,
        learnings: buildDailyLearnings(
          roleId,
          focus,
          track.difficulty,
          workingDay,
          track.name,
          preferredLanguage,
          projectNumber
        ),
        bulletPoints: guide.bulletPoints,
        expectedResultExample: buildExpectedResultExample(
          projectNumber,
          roleId,
          focus,
          track.name,
          sprintNumber,
          workingDay,
          preferredLanguage
        ),
        subItems: buildDailySubItems(
          taskId,
          roleId,
          focus,
          track.name,
          track.realWorldScenario,
          preferredLanguage,
          projectNumber
        ),
        status: "pending",
      });
    }
  }

  return tasks;
}

export function createInitialStudentProgress(
  userId: string,
  baseRoleIndex = 0,
  todayIsoDate = getRoleloopCalendarDateIso(),
  careerTrack?: CareerTrackId,
  paceMode?: PaceMode,
  preferredLanguage?: PreferredProjectLanguage
): StudentProgress {
  const roleId = getStartingRoleForTrack(careerTrack, baseRoleIndex);
  const resolvedPace = getEffectivePaceMode(1, paceMode);
  const initialTasks = buildSprintDailyTasks(
    1,
    1,
    roleId,
    resolvedPace,
    preferredLanguage
  );
  return {
    userId,
    baseRoleIndex,
    projectNumber: 1,
    sprintNumber: 1,
    roleId,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: initialTasks,
    tasksByRole: { [roleId]: initialTasks },
    completedProjectsCount: 0,
    completedSprintsCount: 0,
    careerTrack,
    rolesExperienced: [roleId],
    preferredLanguage,
    paceMode: resolvedPace,
    roomPaceBadge: "cohort_5d",
    bonusUnlocksUsedToday: 0,
  };
}

function diffDays(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00Z`).getTime();
  const end = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((end - start) / 86400000));
}

export function getCurrentCalendarDay(
  progress: StudentProgress,
  todayIsoDate = getRoleloopCalendarDateIso()
): number {
  const elapsed = diffDays(progress.sprintStartDate, todayIsoDate);
  const maxCalDays = isExpressProgress(progress)
    ? EXPRESS_SPRINT_DAYS
    : SPRINT_CALENDAR_DAYS;
  return Math.min(maxCalDays, 1 + elapsed + (progress.demoDayOffset ?? 0));
}

export function hydrateDailyTaskForDisplay(
  t: DailyTask,
  preferredLanguage?: PreferredProjectLanguage,
  isExpress?: boolean
): DailyTask {
  if (t.isWeekend) return t;
  const track = getProjectTrack(t.projectNumber);
  const roleDef = ROLE_CATALOG[t.roleId];
  const wd = t.workingDayNumber ?? Math.min(10, t.calendarDay);
  const focus = getUniqueDailyFocus(t.roleId, t.projectNumber, t.sprintNumber, wd);
  const rich = resolveRichTaskDetails({
    task: t,
    trackName: track.name,
    scenario: track.realWorldScenario,
    coreLearning: track.coreLearning,
    friendlyToolLabel: ROLE_WORK_PLAYBOOK[t.roleId].toolName,
    preferredLanguage,
  });
  const refreshedSubs = preferredLanguage
    ? buildDailySubItems(
        t.id,
        t.roleId,
        focus,
        track.name,
        track.realWorldScenario,
        preferredLanguage,
        t.projectNumber
      ).map((freshSub, idx) => ({
        ...freshSub,
        status: t.subItems[idx]?.status ?? freshSub.status,
        submittedPayload: t.subItems[idx]?.submittedPayload,
      }))
    : t.subItems;
  const refreshedLearnings = preferredLanguage
    ? buildDailyLearnings(
        t.roleId,
        focus,
        track.difficulty,
        wd,
        track.name,
        preferredLanguage,
        t.projectNumber
      )
    : t.learnings;
  return {
    ...t,
    title: rich.title,
    description:
      (isExpress ?? t.projectNumber <= FOUNDATION_EXPRESS_PROJECTS)
        ? `${track.name} · 5-Day Express (Project ${t.projectNumber}/${t.projectNumber <= FOUNDATION_EXPRESS_PROJECTS ? FOUNDATION_EXPRESS_PROJECTS : MAX_PROJECTS}) · Role: ${roleDef.name}${preferredLanguage ? ` · ${getRoleAwareStackLabel(t.roleId, preferredLanguage)}` : ""}.`
        : `${track.name} · Sprint ${t.sprintNumber}/5 (${track.difficulty}) · Role: ${roleDef.name}${preferredLanguage ? ` · ${getRoleAwareStackLabel(t.roleId, preferredLanguage)}` : ""}.`,
    coreLearning: rich.coreLearning,
    plainEnglishSummary: rich.plainEnglishSummary,
    learnings: refreshedLearnings,
    bulletPoints: rich.bulletPoints,
    expectedResultExample: rich.expectedResultExample,
    subItems: refreshedSubs,
  };
}

/**
 * Computes what the student sees on today's login:
 * - Today's task (or Weekend Off in full_sprint mode)
 * - Missed/incomplete tasks from previous days (so they can catch up)
 * - Future days remain locked (count only, never accessible early unless Option A +1 unlock is used)
 */
export function getVisibleDailyState(
  progress: StudentProgress,
  todayIsoDate = getRoleloopCalendarDateIso(),
  examPaused = false
) {
  const expressMode = isExpressProgress(progress);
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const hydratedTasks = progress.tasks.map((t) =>
    hydrateDailyTaskForDisplay(t, progress.preferredLanguage, expressMode)
  );
  const workingTasks = hydratedTasks.filter((t) => !t.isWeekend);

  const missedTasks = examPaused
    ? []
    : workingTasks
        .filter((t) => t.calendarDay < currentCalendarDay && t.status !== "completed")
        .map((t) => ({ ...t, status: "missed" as const }));

  const todayEntry = hydratedTasks.find(
    (t) => t.calendarDay === currentCalendarDay
  );
  const isTodayWeekend = expressMode ? false : isWeekendCalendarDay(currentCalendarDay);
  const todayTask = !isTodayWeekend && todayEntry ? todayEntry : null;

  const completedTasks = workingTasks.filter((t) => t.status === "completed");
  const lockedCount = workingTasks.filter(
    (t) => t.calendarDay > currentCalendarDay
  ).length;

  const bonusUsedToday =
    progress.bonusUnlockDate === todayIsoDate
      ? (progress.bonusUnlocksUsedToday ?? 0)
      : 0;
  const maxCalDays = expressMode ? EXPRESS_SPRINT_DAYS : SPRINT_CALENDAR_DAYS;
  const canUnlockBonusDayToday =
    !examPaused &&
    Boolean(todayTask && todayTask.status === "completed") &&
    currentCalendarDay < maxCalDays &&
    bonusUsedToday < 1;

  return {
    currentCalendarDay,
    isTodayWeekend,
    examPaused,
    todayTask,
    missedTasks,
    completedTasks,
    lockedCount,
    totalWorkingDays: workingTasks.length,
    paceMode: expressMode ? ("express_5d" as const) : ("full_sprint" as const),
    canUnlockBonusDayToday,
    bonusUnlocksRemainingToday: Math.max(0, 1 - bonusUsedToday),
    roomPaceBadge: progress.roomPaceBadge ?? "cohort_5d",
  };
}

/**
 * Option A Smart Fast-Track: Lets eager students unlock at most +1 bonus day per
 * RoleLoop calendar day (04:00 AM IST boundary) ONLY after today's task passes.
 */
export function unlockBonusDayForStudent(
  progress: StudentProgress,
  todayIsoDate = getRoleloopCalendarDateIso()
): StudentProgress {
  const expressMode = isExpressProgress(progress);
  const currentCalendarDay = getCurrentCalendarDay(progress, todayIsoDate);
  const maxCalDays = expressMode ? EXPRESS_SPRINT_DAYS : SPRINT_CALENDAR_DAYS;
  const currentTask = progress.tasks.find(
    (t) => t.calendarDay === currentCalendarDay
  );

  if (!currentTask || (!currentTask.isWeekend && currentTask.status !== "completed")) {
    throw new Error(
      "Complete today's active task before unlocking your next day."
    );
  }
  if (currentCalendarDay >= maxCalDays) {
    throw new Error("All days in this project sprint are already unlocked.");
  }

  const usedToday =
    progress.bonusUnlockDate === todayIsoDate
      ? (progress.bonusUnlocksUsedToday ?? 0)
      : 0;
  if (usedToday >= 1) {
    throw new Error(
      "Daily Fast-Track limit reached (+1 bonus day per calendar day). Next day opens at 04:00 AM IST."
    );
  }

  let stepOffset = 1;
  if (!expressMode) {
    while (
      currentCalendarDay + stepOffset < maxCalDays &&
      isWeekendCalendarDay(currentCalendarDay + stepOffset)
    ) {
      stepOffset += 1;
    }
  }

  return {
    ...progress,
    demoDayOffset: (progress.demoDayOffset ?? 0) + stepOffset,
    bonusUnlockDate: todayIsoDate,
    bonusUnlocksUsedToday: usedToday + 1,
    roomPaceBadge: "express_self_paced",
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
 * criteria, and advances Sprint (1..5) -> Project (1..125) with auto role switch!
 */
export function submitStudentDailyWork(
  progress: StudentProgress,
  taskId: string,
  payload: Record<string, unknown>,
  _ciStatus: CiStatus = "not_required",
  todayIsoDate = getRoleloopCalendarDateIso(),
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
      `Day ${task.calendarDay} is locked until 04:00 AM IST on your next day (currently Day ${currentCalendarDay}).`
    );
  }

  const notesText = typeof payload.notes === "string" ? payload.notes : "";
  const slotMatch = subItemId?.match(/-t([1-4])$/);
  const taskSlot: 1 | 2 | 3 | 4 = slotMatch ? (Number(slotMatch[1]) as 1 | 2 | 3 | 4) : 1;

  const evaluation = evaluateDailyTaskItem({
    projectNumber: progress.projectNumber,
    sprintNumber: progress.sprintNumber,
    roleId: progress.roleId,
    workingDay: task.workingDayNumber ?? 1,
    taskSlot,
    submissionText: notesText,
  });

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
      progress: {
        ...progress,
        tasks: updatedTasks,
        tasksByRole: {
          ...(progress.tasksByRole ?? {}),
          [progress.roleId]: updatedTasks,
        },
      },
      evaluation,
    };
  }

  // Sprint/Project completed! In Express 5-day mode, 5 working days complete the entire project cleanly!
  const wasExpress = isExpressProgress(progress);
  let nextProject = progress.projectNumber;
  let nextSprint = progress.sprintNumber + 1;
  let completedProjectsCount = progress.completedProjectsCount;

  if (wasExpress || nextSprint > SPRINTS_PER_PROJECT) {
    completedProjectsCount = Math.min(MAX_PROJECTS, completedProjectsCount + 1);
    nextProject = Math.min(MAX_PROJECTS, progress.projectNumber + 1);
    nextSprint = progress.projectNumber >= MAX_PROJECTS ? SPRINTS_PER_PROJECT : 1;
  }

  const nextPaceMode: PaceMode =
    nextProject === progress.projectNumber
      ? getEffectivePaceMode(nextProject, progress.paceMode)
      : nextProject <= FOUNDATION_EXPRESS_PROJECTS
        ? progress.paceMode === "full_sprint"
          ? "full_sprint"
          : "express_5d"
        : progress.projectNumber >= FOUNDATION_EXPRESS_PROJECTS + 1
          ? getEffectivePaceMode(nextProject, progress.paceMode)
          : "full_sprint";

  const nextRoleId = getRoleForProject(progress.baseRoleIndex, nextProject);
  const coveredRoles = Array.from(
    new Set<RoleId>([
      ...(progress.rolesExperienced ?? [progress.roleId]),
      progress.roleId,
      nextRoleId,
    ])
  );
  const nextSprintTasks = buildSprintDailyTasks(
    nextProject,
    nextSprint,
    nextRoleId,
    nextPaceMode,
    progress.preferredLanguage
  );
  const nextProgress: StudentProgress = {
    ...progress,
    projectNumber: nextProject,
    sprintNumber: nextSprint,
    roleId: nextRoleId,
    rolesExperienced: coveredRoles,
    sprintStartDate: todayIsoDate,
    demoDayOffset: 0,
    tasks: nextSprintTasks,
    tasksByRole: { [nextRoleId]: nextSprintTasks },
    completedProjectsCount,
    completedSprintsCount: progress.completedSprintsCount + 1,
    preferredLanguage: progress.preferredLanguage,
    paceMode: nextPaceMode,
    bonusUnlockDate: undefined,
    bonusUnlocksUsedToday: 0,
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
  const nextPaceMode = getEffectivePaceMode(effectiveProject, progress.paceMode);
  const nextSprintTasks = buildSprintDailyTasks(
    effectiveProject,
    effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
    roleId,
    nextPaceMode,
    progress.preferredLanguage
  );
  return {
    ...progress,
    projectNumber: effectiveProject,
    sprintNumber: effectiveProject > progress.projectNumber ? 1 : progress.sprintNumber,
    roleId,
    demoDayOffset: 0,
    tasks: nextSprintTasks,
    tasksByRole: { [roleId]: nextSprintTasks },
    fastTrackedFromProject: progress.fastTrackedFromProject ?? progress.projectNumber,
    placementDiagnosticScore: diagnosticScore,
    preferredTechStack: preferredTechStack ?? progress.preferredTechStack,
    preferredLanguage: progress.preferredLanguage,
    paceMode: nextPaceMode,
  };
}
