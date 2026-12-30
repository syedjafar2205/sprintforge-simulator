import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  DB_EPOCH_VERSION,
  countStudentsByInstitutionFromPostgres,
  deleteInstitutionFromPostgres,
  deleteNormalizedMembership,
  flushPgWrites,
  hasAnySeededPostgresState,
  hasPgPoolAvailable,
  loadScopedGroupBundleFromPostgres,
  loadScopedGroupMessagesFromPostgres,
  loadScopedGroupsSummaryFromPostgres,
  loadScopedInstitutionFromPostgres,
  loadScopedInstitutionOnlyFromPostgres,
  loadScopedInstitutionsListFromPostgres,
  loadScopedInstituteApplicationsFromPostgres,
  loadScopedInterviewRequestsFromPostgres,
  loadScopedNotificationsFromPostgres,
  loadScopedPortfolioByUsernameFromPostgres,
  loadScopedStandupsFromPostgres,
  loadScopedStudentFromPostgres,
  loadScopedSubtaskContextFromPostgres,
  loadScopedUserAndToolWorkspaceFromPostgres,
  loadScopedUserByEmailFromPostgres,
  loadScopedUserByGithubFromPostgres,
  loadScopedUserByIdFromPostgres,
  loadStateFromPostgresResult,
  loadTrialClaimedIpsFromPostgres,
  saveStateToPostgres,
  saveStudentProgressRow,
  truncateAllTablesForFreshReset,
  upsertInstituteApplicationsToPostgres,
  upsertNormalizedArtifact,
  upsertNormalizedGroup,
  upsertNormalizedInstitution,
  upsertNormalizedInterviewRequest,
  upsertNormalizedInterviewScore,
  upsertNormalizedMembership,
  upsertNormalizedNotification,
  upsertNormalizedNotificationsBatch,
  upsertNormalizedSprint,
  upsertNormalizedSquadMessage,
  upsertNormalizedStandup,
  upsertNormalizedStory,
  upsertNormalizedSubtask,
  upsertNormalizedToolWorkspace,
  upsertNormalizedUser,
  upsertTrialClaimedIpsToPostgres,
  type ScopedGroupBundle,
} from "./pg-adapter";
import {
  computeVerifiedAtsScore,
} from "../domain/portfolio-export";
import { computeStudentStreakAndXp } from "../domain/gamification";
import {
  clearFailedLogins,
  decryptAtRest,
  encryptAtRest,
  hashClientIp,
  hashPassword,
  isAccountLocked,
  isSafeHttpsUrl,
  isStrongPassword,
  isValidEmailAddress,
  PASSWORD_POLICY_ERROR,
  recordFailedLogin,
  sanitizeText,
  verifyPassword,
} from "../domain/security";
import type { SquadFlowArtifactItem } from "../domain/sprint-flow";
import {
  getSprintBlueprint,
  instantiateSprintStories,
  PROJECT_TRACKS,
} from "../domain/blueprints";
import {
  assignRoleForPhase,
  getAvailableRolesForMember,
  ROLE_CATALOG,
} from "../domain/roles";
import { evaluateSubmission, type EvaluationResult } from "../domain/evaluator";
import { getDailyCompanyEvent } from "../domain/incidents";
import {
  detectBatchDuplicateSubmissions,
  detectSoloPasteRisk,
  type DuplicateSubmissionAlert,
  type PasteRiskAlert,
  type PasteTelemetrySample,
  type SubmissionSample,
} from "../domain/plagiarism";
import {
  CAREER_TRACKS,
  EXPRESS_SPRINT_DAYS,
  FOUNDATION_EXPRESS_PROJECTS,
  MAX_PROJECTS,
  advanceToNextDemoDay,
  applyPlacementFastTrack,
  buildSprintDailyTasks,
  canSwitchRoleInWorkspace,
  chooseRoleWithHybridAccess,
  getTasksForRoleInActiveSprint,
  createInitialStudentProgress,
  getCrossFunctionalStatus,
  getEffectivePaceMode,
  getNextUnlockDisplayLabel,
  getProjectRoadmap,
  getProjectTrack,
  getRoleloopCalendarDateIso,
  getRolesCompletedForCalendarDay,
  getStartingRoleForTrack,
  getVisibleDailyState,
  hydrateDailyTaskForDisplay,
  submitStudentDailyWork,
  unlockBonusDayForStudent,
} from "../domain/progression";
import { INTERVIEW_BANK_60, getInterviewBankStats } from "../domain/interview-bank-60";
import { inferAcademicStage } from "../domain/placement-diagnostic";
import {
  FREE_STARTER_TRIAL_DAYS,
  MAX_FREE_TRIAL_DAYS_PROJECT1,
  PRICING_PLANS,
  PRO_MONTHLY_DURATION_DAYS,
  getUserPlanStatus,
} from "../domain/plans";
import type {
  AppNotification,
  CareerTrackId,
  CiStatus,
  Group,
  GroupMembership,
  InstituteApplication,
  Institution,
  InterviewRequest,
  InterviewScoreRecord,
  MentorFeedback,
  PaceMode,
  PreferredProjectLanguage,
  ProcessAuditEntry,
  ProcessStageState,
  ProjectRepoFile,
  ProjectRepoSnapshot,
  QualityGateReport,
  RoleId,
  Sprint,
  SprintDemo,
  SquadMessage,
  Standup,
  Story,
  StudentProgress,
  StudentToolWorkspace,
  Subtask,
  SubtaskArtifact,
  User,
  UserType,
} from "../domain/types";
import {
  advanceSubtask,
  approvePeerReview,
  closeSprintWithCarryover,
  computeStoryStatus,
  reportBugOnStory,
  triggerFallbackUnblock,
} from "../domain/workflow";

let entityIdCounter = 0;

function makeUniqueEntityId(prefix: string): string {
  entityIdCounter += 1;
  return `${prefix}-${Date.now()}-${entityIdCounter.toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
}

interface StoreState {
  dbEpoch?: string;
  trialClaimedIps?: string[];
  institutions: Institution[];
  users: User[];
  groups: Group[];
  memberships: GroupMembership[];
  sprints: Sprint[];
  stories: Story[];
  subtasks: Subtask[];
  artifacts: SubtaskArtifact[];
  standups: Standup[];
  feedbacks: MentorFeedback[];
  studentProgress: Record<string, StudentProgress>;
  notifications: AppNotification[];
  instituteApplications?: InstituteApplication[];
  squadMessages?: SquadMessage[];
  toolWorkspaces?: Record<string, StudentToolWorkspace>;
  interviewScores?: InterviewScoreRecord[];
  interviewRequests?: InterviewRequest[];
  processedPaymentIds?: string[];
}

const LEGACY_DUMMY_SEED_IDS = new Set([
  "u-real-demo",
  "u-fe-1",
  "u-ba",
  "u-po",
  "u-ux",
  "u-des",
  "u-sm",
  "u-be-1",
  "u-data",
  "u-sec",
  "u-tl",
  "u-mqa-1",
  "u-aqa",
  "u-devops",
  "u-ops",
]);

function pruneLegacySeedUsers(state: StoreState): StoreState {
  state.users = (state.users ?? []).filter((u) => !LEGACY_DUMMY_SEED_IDS.has(u.id));
  state.memberships = (state.memberships ?? []).filter(
    (m) => !LEGACY_DUMMY_SEED_IDS.has(m.userId)
  );
  state.standups = (state.standups ?? []).filter(
    (st) => !LEGACY_DUMMY_SEED_IDS.has(st.userId)
  );
  if (state.studentProgress && "u-real-demo" in state.studentProgress) {
    delete state.studentProgress["u-real-demo"];
  }
  return state;
}

function createSeedState(): StoreState {
  const institutions: Institution[] = [
    {
      id: "inst-vit",
      name: "VIT Vellore",
      code: "VIT-2026",
      adminEmail: "placement@vit.ac.in",
      city: "Vellore",
    },
    {
      id: "inst-srm",
      name: "SRM Institute",
      code: "SRM-2026",
      adminEmail: "dean@srm.edu.in",
      city: "Chennai",
    },
  ];
  const users: User[] = [
    {
      id: "mentor-1",
      name: "Prof. Karthik Nair",
      email: "karthik.mentor@college.edu",
      userType: "mentor",
      githubUsername: "karthik_mentor",
      college: "SRM Institute",
      graduationYear: 2026,
    },
  ];

  const group: Group = {
    id: "group-alpha",
    name: "VIT Squad #1 · ShopFast Commerce",
    inviteCode: "VIT-SQ1",
    institutionId: "inst-vit",
    mentorId: "mentor-1",
    githubRepoUrl: "https://github.com/roleloop-templates/shopfast-vit-1",
    isOpenTeam: false,
    currentPhase: 1,
    currentSprint: 1,
    minSeats: 14,
    maxSeats: 14,
  };

  const openGroup: Group = {
    id: "group-open-1",
    name: "SRM Squad #1 · FinTrack UPI Wallet",
    inviteCode: "SRM-SQ1",
    institutionId: "inst-srm",
    mentorId: "mentor-1",
    githubRepoUrl: "https://github.com/roleloop-templates/fintrack-srm-1",
    isOpenTeam: true,
    currentPhase: 1,
    currentSprint: 1,
    minSeats: 14,
    maxSeats: 14,
  };

  const rolePairs: Array<[string, RoleId]> = [];

  let memberships: GroupMembership[] = [];
  for (const [userId, roleId] of rolePairs) {
    memberships = [
      ...memberships,
      assignRoleForPhase(memberships, group.id, userId, roleId, 1, group.maxSeats),
    ];
  }

  const bp = getSprintBlueprint(1);
  const sprint1: Sprint = {
    id: "sp-group-alpha-1",
    groupId: group.id,
    phaseNumber: 1,
    sprintNumber: 1,
    status: "active",
    startDate: "2026-12-01",
    endDate: "2026-12-15",
    goal: bp.goal,
    retroNotes: [],
  };

  const { stories, subtasks } = instantiateSprintStories(sprint1.id, bp);
  // Pre-assign subtasks to matching role members in Phase 1, and seed an active PR ready for peer review
  const assignedSubtasks = subtasks.map((st) => {
    const owner = memberships.find((m) => m.roleId === st.roleId);
    const isSeedPeerReview =
      st.storyId === stories[0]?.id &&
      (st.roleId === "backend" || st.roleId === "frontend");
    if (isSeedPeerReview) {
      return {
        ...st,
        assigneeId: owner?.userId ?? null,
        status: "peer_review" as const,
        ciStatus: "passed" as const,
        prUrl:
          st.roleId === "backend"
            ? "https://github.com/roleloop-templates/shopfast/pull/14"
            : "https://github.com/roleloop-templates/shopfast/pull/15",
      };
    }
    return { ...st, assigneeId: owner?.userId ?? null };
  });

  const standups: Standup[] = [];

  const bp2 = getSprintBlueprint(1);
  const sprintOpen1: Sprint = {
    id: "sp-group-open-1-1",
    groupId: openGroup.id,
    phaseNumber: 1,
    sprintNumber: 1,
    status: "active",
    startDate: "2026-12-03",
    endDate: "2026-12-17",
    goal: bp2.goal,
    retroNotes: [],
  };
  const openInstantiated = instantiateSprintStories(sprintOpen1.id, bp2);

  const feedbacks: MentorFeedback[] = [
    {
      id: "fb-1",
      subtaskId: assignedSubtasks.find((s) => s.roleId === "frontend")?.id ?? "sub-1",
      mentorId: "mentor-1",
      mentorName: "Prof. Karthik Nair",
      comment:
        "Great attention to slow-3G skeleton states—keep your PR description concise with before/after screenshots.",
      createdAt: "2026-12-04T10:30:00Z",
    },
  ];

  return {
    dbEpoch: DB_EPOCH_VERSION,
    trialClaimedIps: [],
    institutions,
    users,
    groups: [group, openGroup],
    memberships,
    sprints: [sprint1, sprintOpen1],
    stories: [...stories, ...openInstantiated.stories],
    subtasks: [...assignedSubtasks, ...openInstantiated.subtasks],
    artifacts: [],
    standups,
    feedbacks,
    studentProgress: {},
    notifications: [],
    instituteApplications: [],
    squadMessages: [],
    toolWorkspaces: {},
    interviewScores: [],
    interviewRequests: [],
  };
}

const globalForStore = globalThis as unknown as {
  __sprintSimStore?: StoreState;
  __roleloopPgHydrationPromise?: Promise<void>;
  __roleloopPgHydrated?: boolean;
  __roleloopPendingWrites?: Set<Promise<void>>;
  __roleloopPgWriteRecorderForTests?: ((table: string, id: string) => void) | null;
  __roleloopIntegrityCache?: Map<
    string,
    {
      duplicateAlerts: DuplicateSubmissionAlert[];
      pasteRiskAlerts: PasteRiskAlert[];
      cachedAt: number;
    }
  >;
  __roleloopIntegrityScanCounts?: Map<string, number>;
};
const INTEGRITY_CACHE_TTL_MS = 5 * 60 * 1000;

export function getIntegrityScanRunCountForTests(institutionId: string): number {
  return globalForStore.__roleloopIntegrityScanCounts?.get(institutionId) ?? 0;
}

export function invalidateInstitutionIntegrityCache(institutionId?: string): void {
  if (!globalForStore.__roleloopIntegrityCache) return;
  if (institutionId) {
    globalForStore.__roleloopIntegrityCache.delete(institutionId);
  } else {
    globalForStore.__roleloopIntegrityCache.clear();
  }
}
const DB_FILE =
  process.env.ROLELOOP_DB_FILE?.trim() ||
  path.join(process.cwd(), ".data", "roleloop-db.json");
const IS_TEST = Boolean(process.env.VITEST);

export function shouldWriteLocalDbFile(databaseUrl = process.env.DATABASE_URL): boolean {
  return !Boolean(databaseUrl && databaseUrl.trim());
}

export function setPgWriteRecorderForTests(
  recorder: ((table: string, id: string) => void) | null
): void {
  globalForStore.__roleloopPgWriteRecorderForTests = recorder;
}

function recordScopedPgWrite(table: string, id: string): void {
  globalForStore.__roleloopPgWriteRecorderForTests?.(table, id);
}

function persistSingleInstitution(inst: Institution): void {
  recordScopedPgWrite("sf_institutions", inst.id);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedInstitution(inst));
  }
}

function persistSingleUser(user: User): void {
  recordScopedPgWrite("sf_users", user.id);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
}

function persistSingleNotification(notif: AppNotification): void {
  recordScopedPgWrite("sf_notifications", notif.id);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedNotification(notif));
  }
}

function trackPgWrite(p: Promise<void>): void {
  if (!globalForStore.__roleloopPendingWrites) {
    globalForStore.__roleloopPendingWrites = new Set();
  }
  const set = globalForStore.__roleloopPendingWrites;
  const wrapped = p.catch(() => undefined).finally(() => {
    set.delete(wrapped);
  });
  set.add(wrapped);
}

export async function flushPendingPgWrites(): Promise<void> {
  const pending = Array.from(globalForStore.__roleloopPendingWrites ?? []);
  if (pending.length > 0) {
    await Promise.all(pending);
  }
  await flushPgWrites();
}

function persistState(state: StoreState): void {
  if (IS_TEST) return;
  if (process.env.DATABASE_URL && globalForStore.__roleloopPgHydrated) {
    trackPgWrite(saveStateToPostgres(state));
  }
  if (!shouldWriteLocalDbFile(process.env.DATABASE_URL)) {
    return;
  }
  try {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    const encrypted = encryptAtRest(state);
    fs.writeFileSync(tmpFile, JSON.stringify(encrypted, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Non-fatal in read-only environments
  }
}

/**
 * Local-only fallback write helper for routes/mutations that already issue
 * targeted row-level PostgreSQL upserts so 3,000+ users never wait on full-store diffs.
 */
function persistStateIfLocal(state: StoreState): void {
  if (IS_TEST || !shouldWriteLocalDbFile(process.env.DATABASE_URL)) return;
  persistState(state);
}

export async function hydrateStoreFromPostgres(): Promise<void> {
  if (IS_TEST || globalForStore.__roleloopPgHydrated || !process.env.DATABASE_URL) return;
  if (globalForStore.__roleloopPgHydrationPromise) {
    await globalForStore.__roleloopPgHydrationPromise;
    return;
  }
  const job = (async () => {
    const res = await loadStateFromPostgresResult();
    if (res.status === "ok") {
      if (res.state.dbEpoch !== DB_EPOCH_VERSION) {
        const fresh = createSeedState();
        globalForStore.__sprintSimStore = fresh;
        await saveStateToPostgres(fresh);
      } else {
        globalForStore.__sprintSimStore = pruneLegacySeedUsers(res.state);
      }
      invalidateInstitutionIntegrityCache();
      globalForStore.__roleloopPgHydrated = true;
    } else if (res.status === "empty") {
      const seed = getState();
      await saveStateToPostgres(seed);
      globalForStore.__roleloopPgHydrated = true;
    }
    // Note: if res.status === "error", leave pgHydrated=false so we NEVER overwrite Postgres with seed on transient failures
  })().finally(() => {
    globalForStore.__roleloopPgHydrationPromise = undefined;
  });
  globalForStore.__roleloopPgHydrationPromise = job;
  await job;
}

/**
 * Cold-boot friendly scoped hydration for single-student routes (/api/tools/state, /api/tools/sql, etc.).
 * Reads only the signed-in student's rows by primary key instead of scanning thousands of accounts.
 */
function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return existing;
  const map = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

function mergeScopedGroupBundleIntoState(state: StoreState, bundle: ScopedGroupBundle): void {
  state.groups = mergeById(state.groups, [bundle.group]);
  state.users = mergeById(state.users, bundle.users);
  state.memberships = mergeById(state.memberships, bundle.memberships);
  state.sprints = mergeById(state.sprints, bundle.sprints);
  state.stories = mergeById(state.stories, bundle.stories);
  state.subtasks = mergeById(state.subtasks, bundle.subtasks);
  state.artifacts = mergeById(state.artifacts, bundle.artifacts);
  state.standups = mergeById(state.standups, bundle.standups);
}

export async function hydrateUserAndToolWorkspaceFromPostgres(
  userId: string
): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const loaded = await loadScopedUserAndToolWorkspaceFromPostgres(userId);
  if (!loaded) return false;
  const state = getState();
  state.users = mergeById(state.users, [loaded.user]);
  if (loaded.toolWorkspace) {
    if (!state.toolWorkspaces) state.toolWorkspaces = {};
    state.toolWorkspaces[userId] = loaded.toolWorkspace;
  }
  return true;
}

export async function hydrateStudentWorkspaceFromPostgres(
  userId: string,
  options?: { throwOnDbError?: boolean }
): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const snapshot = await loadScopedStudentFromPostgres(userId, options);
  if (!snapshot) return false;

  const state = getState();
  state.users = mergeById(state.users, [snapshot.user]);
  if (snapshot.progress) state.studentProgress[userId] = snapshot.progress;
  if (snapshot.toolWorkspace) {
    if (!state.toolWorkspaces) state.toolWorkspaces = {};
    state.toolWorkspaces[userId] = snapshot.toolWorkspace;
  }
  if (snapshot.interviewScores.length > 0) {
    state.interviewScores = mergeById(state.interviewScores ?? [], snapshot.interviewScores);
  }
  if (snapshot.notifications.length > 0) {
    state.notifications = mergeById(state.notifications ?? [], snapshot.notifications);
  }
  if (snapshot.group) state.groups = mergeById(state.groups, [snapshot.group]);
  state.memberships = mergeById(state.memberships, snapshot.memberships);
  state.sprints = mergeById(state.sprints, snapshot.sprints);
  state.stories = mergeById(state.stories, snapshot.stories);
  state.subtasks = mergeById(state.subtasks, snapshot.subtasks);
  state.standups = mergeById(state.standups, snapshot.standups);
  return true;
}

export async function hydrateUserByIdFromPostgres(
  userId: string,
  options?: { throwOnDbError?: boolean }
): Promise<User | null> {
  if (IS_TEST || !hasPgPoolAvailable()) return null;
  const user = await loadScopedUserByIdFromPostgres(userId, options);
  if (!user) return null;
  const state = getState();
  state.users = mergeById(state.users, [user]);
  return user;
}

export async function hydrateUserByGithubFromPostgres(
  githubUsername: string
): Promise<User | null> {
  if (IS_TEST || !process.env.DATABASE_URL) return null;
  const clean = githubUsername.trim().replace(/^@/, "");
  if (!clean) return null;
  const user = await loadScopedUserByGithubFromPostgres(clean);
  if (!user) return null;
  const state = getState();
  state.users = mergeById(state.users, [user]);
  return user;
}

export async function hydrateInterviewRequestsForInstitutionFromPostgres(
  institutionIdOrCode: string
): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const inst = await hydrateInstitutionOnlyFromPostgres(institutionIdOrCode);
  if (!inst) return false;
  const rows = await loadScopedInterviewRequestsFromPostgres(inst.code);
  if (!rows) return false;
  const state = getState();
  const upperCode = inst.code.toUpperCase();
  const others = (state.interviewRequests ?? []).filter(
    (r) => r.institutionCode.toUpperCase() !== upperCode
  );
  state.interviewRequests = [...rows, ...others];
  return true;
}

export async function hydrateInstitutionOnlyFromPostgres(
  institutionIdOrCode: string,
  options?: { throwOnDbError?: boolean }
): Promise<Institution | null> {
  if (IS_TEST || !process.env.DATABASE_URL) return null;
  const inst = await loadScopedInstitutionOnlyFromPostgres(institutionIdOrCode, options);
  if (!inst) return null;
  const state = getState();
  state.institutions = mergeById(state.institutions, [inst]);
  return inst;
}

export async function hydrateInstitutionsListFromPostgres(): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const list = await loadScopedInstitutionsListFromPostgres();
  if (!list) return false;
  const state = getState();
  state.institutions = mergeById(state.institutions, list);
  return true;
}

export async function hydrateInstituteApplicationsFromPostgres(): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const list = await loadScopedInstituteApplicationsFromPostgres();
  if (!list) return false;
  const state = getState();
  state.instituteApplications = list as unknown as InstituteApplication[];
  return true;
}

export async function hydrateNotificationsFromPostgres(userId: string): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const notifs = await loadScopedNotificationsFromPostgres(userId);
  if (!notifs) return false;
  const state = getState();
  const others = (state.notifications ?? []).filter((n) => n.userId !== userId);
  state.notifications = [...notifs, ...others];
  return true;
}

export async function hydrateGroupBundleFromPostgres(groupId: string): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const bundle = await loadScopedGroupBundleFromPostgres(groupId);
  if (!bundle) return false;
  mergeScopedGroupBundleIntoState(getState(), bundle);
  return true;
}

export async function hydrateGroupsSummaryFromPostgres(): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const summary = await loadScopedGroupsSummaryFromPostgres();
  if (!summary || summary.groups.length === 0) return false;
  const state = getState();
  state.groups = mergeById(state.groups, summary.groups);
  state.institutions = mergeById(state.institutions, summary.institutions);
  return true;
}

export async function hydrateSubtaskContextFromPostgres(target: {
  subtaskId?: string;
  storyId?: string;
}): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const bundle = await loadScopedSubtaskContextFromPostgres(target);
  if (!bundle) return false;
  mergeScopedGroupBundleIntoState(getState(), bundle);
  return true;
}

export async function hydrateScopedStandupsFromPostgres(sprintId: string): Promise<void> {
  if (IS_TEST || !process.env.DATABASE_URL) return;
  const rows = await loadScopedStandupsFromPostgres(sprintId);
  if (rows.length === 0) return;
  const state = getState();
  const seen = new Set(rows.map((r) => r.id));
  state.standups = [...rows, ...state.standups.filter((s) => !seen.has(s.id))];
}

export async function hydrateScopedMessagesFromPostgres(channelKey: string): Promise<void> {
  if (IS_TEST || !process.env.DATABASE_URL) return;
  const rows = await loadScopedGroupMessagesFromPostgres(channelKey);
  if (rows.length === 0) return;
  const state = getState();
  const seen = new Set(rows.map((r) => r.id));
  state.squadMessages = [...(state.squadMessages ?? []).filter((m) => !seen.has(m.id)), ...rows];
}

/**
 * Indexed O(1) email lookup for auth checks when full store isn't hydrated yet.
 */
export async function hydrateUserByEmailFromPostgres(email: string): Promise<User | null> {
  if (IS_TEST || !process.env.DATABASE_URL) return null;
  const user = await loadScopedUserByEmailFromPostgres(email);
  if (!user) return null;
  const state = getState();
  state.users = mergeById(state.users, [user]);
  return user;
}

/**
 * O(1) cold-start preparation for student registration & OTP validation:
 * checks only the institutions table, target email index, target GitHub handle index,
 * and a fast SQL COUNT(*) for campus seats — never scanning thousands of users.
 */
export async function prepareRegistrationContextFromPostgres(input: {
  email: string;
  githubUsername?: string;
  institutionCode?: string;
  isIndividualLearner?: boolean;
}): Promise<{ usedSeats?: number } | null> {
  if (IS_TEST || !process.env.DATABASE_URL) return null;
  await ensurePostgresSeededOnce();
  const state = getState();
  const [institutions, emailUser, ghUser] = await Promise.all([
    loadScopedInstitutionsListFromPostgres(),
    loadScopedUserByEmailFromPostgres(input.email),
    input.githubUsername?.trim()
      ? loadScopedUserByGithubFromPostgres(input.githubUsername.trim().replace(/^@/, ""))
      : Promise.resolve(null),
  ]);
  if (institutions && institutions.length > 0) {
    state.institutions = mergeById(state.institutions, institutions);
  }
  const incomingUsers = [emailUser, ghUser].filter((u): u is User => Boolean(u));
  if (incomingUsers.length > 0) {
    state.users = mergeById(state.users, incomingUsers);
  }

  let targetInst: Institution | undefined;
  if (
    input.isIndividualLearner ||
    input.institutionCode?.trim().toUpperCase() === "OPEN-COHORT"
  ) {
    targetInst = ensureOpenCohortInstitution(state);
  } else if (input.institutionCode?.trim()) {
    const rawCode = input.institutionCode.trim().toUpperCase();
    targetInst = state.institutions.find((i) => i.code.toUpperCase() === rawCode);
  }
  if (!targetInst) return {};
  const cnt = await countStudentsByInstitutionFromPostgres(
    targetInst.id,
    targetInst.name
  );
  return typeof cnt === "number" ? { usedSeats: cnt } : {};
}

/**
 * Indexed channel_key load for squad chat messages without loading all cohorts.
 */
export async function hydrateSquadChannelFromPostgres(channelKey: string): Promise<void> {
  if (IS_TEST || !process.env.DATABASE_URL) return;
  const rows = await loadScopedGroupMessagesFromPostgres(channelKey);
  if (rows.length === 0) return;
  const state = getState();
  const existing = state.squadMessages ?? [];
  const otherChannels = existing.filter((m) => m.channelKey !== channelKey);
  state.squadMessages = [...otherChannels, ...rows];
}

export async function ensurePostgresSeededOnce(): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL || globalForStore.__roleloopPgHydrated) return false;
  const seeded = await hasAnySeededPostgresState();
  if (seeded) return false;
  await hydrateStoreFromPostgres();
  return Boolean(globalForStore.__roleloopPgHydrated);
}

export async function hydratePortfolioByUsernameFromPostgres(
  githubUsername: string,
  options?: { throwOnDbError?: boolean }
): Promise<boolean> {
  if (IS_TEST || !hasPgPoolAvailable()) return false;
  const snap = await loadScopedPortfolioByUsernameFromPostgres(githubUsername, options);
  if (!snap) {
    return await ensurePostgresSeededOnce();
  }
  const state = getState();
  state.users = mergeById(state.users, [snap.user]);
  if (snap.progress) state.studentProgress[snap.user.id] = snap.progress;
  if (snap.toolWorkspace) {
    if (!state.toolWorkspaces) state.toolWorkspaces = {};
    state.toolWorkspaces[snap.user.id] = snap.toolWorkspace;
  }
  if (snap.interviewScores.length > 0) {
    state.interviewScores = mergeById(state.interviewScores ?? [], snap.interviewScores);
  }
  state.memberships = mergeById(state.memberships, snap.memberships);
  state.groups = mergeById(state.groups, snap.groups);
  state.subtasks = mergeById(state.subtasks, snap.subtasks);
  state.artifacts = mergeById(state.artifacts, snap.artifacts);
  if (snap.feedbacks.length > 0) {
    state.feedbacks = mergeById(state.feedbacks, snap.feedbacks);
  }
  return true;
}

/**
 * Institution-scoped Postgres refresh for large multi-college deployments (5,000+ students).
 */
export async function hydrateInstitutionFromPostgres(
  institutionIdOrCode: string
): Promise<boolean> {
  if (IS_TEST || !process.env.DATABASE_URL) return false;
  const snap = await loadScopedInstitutionFromPostgres(institutionIdOrCode);
  if (!snap) {
    return await ensurePostgresSeededOnce();
  }
  const state = getState();

  state.institutions = mergeById(state.institutions, [snap.institution]);
  state.users = mergeById(state.users, snap.users);
  state.groups = mergeById(state.groups, snap.groups);
  state.memberships = mergeById(state.memberships, snap.memberships);
  state.sprints = mergeById(state.sprints, snap.sprints);
  state.stories = mergeById(state.stories, snap.stories);
  state.subtasks = mergeById(state.subtasks, snap.subtasks);

  for (const [uid, prog] of Object.entries(snap.studentProgress)) {
    state.studentProgress[uid] = prog;
  }

  if (Object.keys(snap.toolWorkspaces).length > 0) {
    if (!state.toolWorkspaces) state.toolWorkspaces = {};
    for (const [uid, ws] of Object.entries(snap.toolWorkspaces)) {
      state.toolWorkspaces[uid] = ws;
    }
  }

  if (snap.notifications.length > 0) {
    state.notifications = mergeById(state.notifications ?? [], snap.notifications);
  }

  if (snap.interviewRequests.length > 0) {
    state.interviewRequests = mergeById(
      state.interviewRequests ?? [],
      snap.interviewRequests
    );
  }

  invalidateInstitutionIntegrityCache(snap.institution.id);
  return true;
}

function getState(): StoreState {
  if (!globalForStore.__sprintSimStore) {
    if (!IS_TEST && fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, "utf8");
        const decoded = decryptAtRest<StoreState>(JSON.parse(raw));
        if (decoded.dbEpoch !== DB_EPOCH_VERSION) {
          const fresh = createSeedState();
          globalForStore.__sprintSimStore = fresh;
          persistState(fresh);
        } else {
          globalForStore.__sprintSimStore = pruneLegacySeedUsers(decoded);
        }
      } catch {
        globalForStore.__sprintSimStore = createSeedState();
      }
    } else {
      globalForStore.__sprintSimStore = createSeedState();
    }
  }
  return globalForStore.__sprintSimStore;
}

export async function resetAllCustomersToFreshDay1(): Promise<{
  wipedCustomersCount: number;
  demoDay: number;
}> {
  const prevState = getState();
  const wipedCustomersCount = prevState.users.filter(
    (u) => u.userType === "student"
  ).length;

  const fresh = createSeedState();
  globalForStore.__sprintSimStore = fresh;
  invalidateInstitutionIntegrityCache();
  const openInst = ensureOpenCohortInstitution(fresh);
  ensureRollingPublicRooms(fresh, openInst.id, 1);

  if (process.env.DATABASE_URL && !IS_TEST) {
    await truncateAllTablesForFreshReset();
    globalForStore.__roleloopPgHydrated = true;
    await saveStateToPostgres(fresh);
  }
  persistState(fresh);

  return {
    wipedCustomersCount,
    demoDay: 1,
  };
}

/**
 * Non-destructive Day-1 reset: preserves all student accounts, emails,
 * passwords, OAuth links, institutions, and billing plans while resetting
 * every target user's sprint progress back to Project 1 · Day 1 so they
 * re-select their live project, room, and role from scratch.
 */
export async function resetUsersProgressToDay1(targetEmail?: string): Promise<{
  resetUsersCount: number;
  demoDay: number;
  scope: "all" | "single";
  email?: string;
}> {
  const cleanEmail = targetEmail?.trim().toLowerCase();
  if (cleanEmail) {
    if (!isValidEmailAddress(cleanEmail)) {
      throw new Error("Please enter a valid student email address.");
    }
    if (process.env.DATABASE_URL && !IS_TEST) {
      await hydrateUserByEmailFromPostgres(cleanEmail);
    }
  }

  const state = getState();
  const targets = cleanEmail
    ? state.users.filter(
        (u) => u.userType === "student" && u.email.trim().toLowerCase() === cleanEmail
      )
    : state.users.filter((u) => u.userType === "student");

  if (cleanEmail && targets.length === 0) {
    throw new Error(`No registered student account found for ${cleanEmail}.`);
  }

  const targetIds = new Set(targets.map((u) => u.id));
  const removedMems = state.memberships.filter((m) => targetIds.has(m.userId));
  state.memberships = state.memberships.filter((m) => !targetIds.has(m.userId));
  if (process.env.DATABASE_URL && !IS_TEST && removedMems.length > 0) {
    for (const m of removedMems) {
      trackPgWrite(deleteNormalizedMembership(m.id));
    }
  }

  if (state.interviewScores) {
    state.interviewScores = state.interviewScores.filter(
      (rec) => !targetIds.has(rec.userId)
    );
  }

  for (const user of targets) {
    const prevProg = state.studentProgress[user.id];
    user.projectSelected = false;
    user.roleSelected = false;
    user.lobbyTourDone = false;
    user.wsTourDone = false;
    if (user.profileCompleted === undefined) {
      user.profileCompleted = true;
    }

    const freshProg = createInitialStudentProgress(
      user.id,
      prevProg?.baseRoleIndex ?? 0,
      undefined,
      user.careerTrack ?? prevProg?.careerTrack,
      "express_5d"
    );
    state.studentProgress[user.id] = freshProg;

    if (!state.toolWorkspaces) state.toolWorkspaces = {};
    const clearedWs: StudentToolWorkspace = {
      userId: user.id,
      updatedAt: new Date().toISOString(),
    };
    state.toolWorkspaces[user.id] = clearedWs;
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedToolWorkspace(clearedWs));
    }

    persistSingleUser(user);
    persistSingleStudentProgress(user.id);
    pushNotification(
      user.id,
      "Account Progress Reset to Day 1",
      "Your RoleLoop account, login & plan remain intact. Select your live project and role in My Role Workspace to start Day 1."
    );
  }

  invalidateInstitutionIntegrityCache();
  persistState(state);

  return {
    resetUsersCount: targets.length,
    demoDay: 1,
    scope: cleanEmail ? "single" : "all",
    ...(cleanEmail ? { email: cleanEmail } : {}),
  };
}

export function resetStoreForTests(): void {
  globalForStore.__sprintSimStore = createSeedState();
  globalForStore.__roleloopIntegrityCache?.clear();
  globalForStore.__roleloopIntegrityScanCounts?.clear();
  globalLeaderboardCache.__roleloopSharedLeaderboardIdx = undefined;
}

export function pushNotification(
  userId: string,
  title: string,
  message: string
): AppNotification {
  const state = getState();
  const notif: AppNotification = {
    id: makeUniqueEntityId("notif"),
    userId,
    title,
    message,
    read: false,
    createdAt: new Date().toISOString(),
  };
  const otherNotifs = (state.notifications ?? []).filter((n) => n.userId !== userId);
  const userNotifs = [
    notif,
    ...(state.notifications ?? []).filter((n) => n.userId === userId),
  ].slice(0, 20);
  state.notifications = [...userNotifs, ...otherNotifs].slice(0, 5000);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedNotification(notif));
  }
  persistStateIfLocal(state);
  return notif;
}

export function listNotifications(userId: string): AppNotification[] {
  return (getState().notifications ?? []).filter((n) => n.userId === userId);
}

export function markNotificationsRead(userId: string): AppNotification[] {
  const state = getState();
  const updatedForUser: AppNotification[] = [];
  state.notifications = (state.notifications ?? []).map((n) => {
    if (n.userId === userId && !n.read) {
      const next = { ...n, read: true };
      updatedForUser.push(next);
      return next;
    }
    return n;
  });
  if (process.env.DATABASE_URL && !IS_TEST && updatedForUser.length > 0) {
    trackPgWrite(upsertNormalizedNotificationsBatch(updatedForUser));
  }
  persistStateIfLocal(state);
  return listNotifications(userId);
}

export function listGroups(): Group[] {
  return getState().groups;
}

export function listUsers(): User[] {
  return getState().users;
}

export function getOrCreateStudentProgress(userId: string): StudentProgress {
  const state = getState();
  if (!state.studentProgress[userId]) {
    const user = state.users.find((u) => u.id === userId);
    const studentIndex = state.users
      .filter((u) => u.userType === "student")
      .findIndex((u) => u.id === userId);
    const baseRoleIndex = studentIndex >= 0 ? studentIndex % 14 : 0;
    state.studentProgress[userId] = createInitialStudentProgress(
      userId,
      baseRoleIndex,
      undefined,
      user?.careerTrack
    );
  } else {
    const cur = state.studentProgress[userId];
    if (
      cur.projectNumber <= FOUNDATION_EXPRESS_PROJECTS &&
      !cur.paceMode &&
      cur.completedSprintsCount === 0 &&
      cur.tasks.length > EXPRESS_SPRINT_DAYS &&
      !cur.tasks.some((t) => !t.isWeekend && t.status === "completed")
    ) {
      const upgraded = buildSprintDailyTasks(
        cur.projectNumber,
        cur.sprintNumber,
        cur.roleId,
        "express_5d"
      );
      state.studentProgress[userId] = {
        ...cur,
        paceMode: "express_5d",
        tasks: upgraded,
        tasksByRole: { ...(cur.tasksByRole ?? {}), [cur.roleId]: upgraded },
      };
    }
  }
  return state.studentProgress[userId];
}

function buildSquadFlowArtifacts(
  state: StoreState,
  user: User,
  progress: StudentProgress
): {
  groupName: string | null;
  artifactsByRole: Partial<Record<RoleId, SquadFlowArtifactItem>>;
} {
  const userMembership = state.memberships.find((m) => m.userId === user.id);
  const group = userMembership
    ? state.groups.find((g) => g.id === userMembership.groupId)
    : state.groups.find(
        (g) => g.institutionId && user.institutionId && g.institutionId === user.institutionId
      );

  const artifactsByRole: Partial<Record<RoleId, SquadFlowArtifactItem>> = {};

  const ownCompleted = [...progress.tasks]
    .reverse()
    .find(
      (t) =>
        !t.isWeekend &&
        !/^(saturday|sunday)\s+off$/i.test(t.title) &&
        (t.status === "completed" ||
          t.subItems.some((si) => si.status === "completed" && si.submittedPayload))
    );
  if (ownCompleted) {
    const subWithPayload = [...ownCompleted.subItems]
      .reverse()
      .find((si) => si.submittedPayload);
    const notes =
      typeof subWithPayload?.submittedPayload?.notes === "string"
        ? subWithPayload.submittedPayload.notes
        : typeof ownCompleted.submittedPayload?.notes === "string"
          ? ownCompleted.submittedPayload.notes
          : ownCompleted.title;
    const rawPrUrl =
      typeof subWithPayload?.submittedPayload?.prUrl === "string"
        ? subWithPayload.submittedPayload.prUrl
        : undefined;
    artifactsByRole[progress.roleId] = {
      teammateName: `${user.name} (You)`,
      githubUsername: user.githubUsername,
      status: "submitted",
      summary: notes.slice(0, 180),
      prUrl: rawPrUrl && isSafeHttpsUrl(rawPrUrl) ? rawPrUrl : undefined,
    };
  }

  if (!group) {
    return { groupName: null, artifactsByRole };
  }

  const groupMembers = state.memberships.filter(
    (m) => m.groupId === group.id && m.phaseNumber === group.currentPhase
  );
  const activeSprint = state.sprints.find(
    (s) => s.groupId === group.id && s.status === "active"
  );

  for (const mem of groupMembers) {
    if (artifactsByRole[mem.roleId]) continue;
    const memberUser = state.users.find((u) => u.id === mem.userId);
    if (!memberUser) continue;
    if (
      group.institutionId &&
      !group.isOpenTeam &&
      memberUser.institutionId &&
      memberUser.institutionId !== group.institutionId
    ) {
      continue;
    }

    const memberProg = state.studentProgress[memberUser.id];
    const memberDoneTask = memberProg
      ? [...memberProg.tasks]
          .reverse()
          .find(
            (t) =>
              t.roleId === mem.roleId &&
              !t.isWeekend &&
              !/^(saturday|sunday)\s+off$/i.test(t.title) &&
              (t.status === "completed" ||
                t.subItems.some((si) => si.status === "completed"))
          )
      : undefined;

    if (memberDoneTask) {
      const subPayload = [...memberDoneTask.subItems]
        .reverse()
        .find((si) => si.submittedPayload)?.submittedPayload;
      const summaryText =
        typeof subPayload?.notes === "string" && subPayload.notes.trim()
          ? subPayload.notes.trim()
          : memberDoneTask.title;
      const rawPr = typeof subPayload?.prUrl === "string" ? subPayload.prUrl : undefined;
      artifactsByRole[mem.roleId] = {
        teammateName: memberUser.name,
        githubUsername: memberUser.githubUsername,
        status: "submitted",
        summary: summaryText.slice(0, 180),
        prUrl: rawPr && isSafeHttpsUrl(rawPr) ? rawPr : undefined,
      };
      continue;
    }

    const memberSubtask = state.subtasks.find(
      (st) => st.assigneeId === memberUser.id && st.roleId === mem.roleId && st.status === "done"
    );
    if (memberSubtask) {
      artifactsByRole[mem.roleId] = {
        teammateName: memberUser.name,
        githubUsername: memberUser.githubUsername,
        status: "submitted",
        summary: memberSubtask.title,
        prUrl:
          memberSubtask.prUrl && isSafeHttpsUrl(memberSubtask.prUrl)
            ? memberSubtask.prUrl
            : undefined,
      };
      continue;
    }

    const latestStandup = activeSprint
      ? [...state.standups]
          .reverse()
          .find(
            (st) =>
              st.sprintId === activeSprint.id &&
              st.userId === memberUser.id &&
              st.roleId === mem.roleId
          )
      : undefined;
    if (latestStandup) {
      artifactsByRole[mem.roleId] = {
        teammateName: memberUser.name,
        githubUsername: memberUser.githubUsername,
        status: "standup",
        summary: `Standup Today: ${latestStandup.today}${latestStandup.blocker && latestStandup.blocker !== "None" ? ` (Blocker: ${latestStandup.blocker})` : ""}`.slice(0, 180),
      };
    }
  }

  return { groupName: group.name, artifactsByRole };
}

function stripUserSecrets(u: User): User {
  const safe = { ...u };
  delete safe.passwordHash;
  return safe;
}

function stripInstitutionSecrets(inst: Institution): Institution {
  const safe = { ...inst };
  delete safe.adminPasswordHash;
  return safe;
}

export function getStudentDailyWorkspace(userId: string) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);

  const progress = getOrCreateStudentProgress(userId);
  const institution = state.institutions.find(
    (i) => i.id === user.institutionId || i.name === user.college
  );
  const examPaused = Boolean(institution?.examHoliday?.paused);
  const projectTrack = getProjectTrack(progress.projectNumber);
  const roleDef = ROLE_CATALOG[progress.roleId];
  const dailyState = getVisibleDailyState(progress, undefined, examPaused);
  const roadmap = getProjectRoadmap(progress.projectNumber, progress.baseRoleIndex);
  const activeWorkingDay =
    dailyState.todayTask?.workingDayNumber ??
    dailyState.missedTasks[0]?.workingDayNumber ??
    1;
  const liveEvent = getDailyCompanyEvent(
    progress.projectNumber,
    progress.sprintNumber,
    progress.roleId,
    activeWorkingDay
  );

  const squadFlowArtifacts = buildSquadFlowArtifacts(state, user, progress);
  const activeGroupId = getPrimaryGroupIdForStudent(userId);
  const activeGroupObj = state.groups.find((g) => g.id === activeGroupId);
  const toolWorkspace = state.toolWorkspaces?.[userId];
  const rollingRoomSummary = getActiveRollingRoomSummaryForStudent(userId);

  return {
    user: stripUserSecrets(user),
    planStatus: getUserPlanStatus(user),
    progress: {
      ...progress,
      tasks: progress.tasks.map((t) =>
        hydrateDailyTaskForDisplay(t, progress.preferredLanguage)
      ),
    },
    projectTrack,
    roleDef,
    dailyState,
    examHoliday: institution?.examHoliday ?? null,
    institutionWeeklyTarget: institution?.weeklyTarget ?? null,
    institutionName: institution?.name ?? null,
    roadmap,
    liveEvent,
    squadFlowArtifacts,
    activeGroupId,
    activeGroupName: squadFlowArtifacts.groupName ?? activeGroupObj?.name ?? "Open Cohort",
    rollingRoomSummary,
    canChooseRole: canSwitchRoleInWorkspace(progress, user),
    crossFunctionalStatus: getCrossFunctionalStatus(progress),
    careerTrack: user.careerTrack ?? progress.careerTrack ?? "full_14_rotation",
    rolesCoveredCount: getCrossFunctionalStatus(progress).coveredCount,
    rolesCompletedToday: getRolesCompletedForCalendarDay(
      progress,
      dailyState.currentCalendarDay
    ),
    nextUnlockLabel: getNextUnlockDisplayLabel(),
    savedProjectRepo:
      toolWorkspace?.projectRepos?.[String(progress.projectNumber)] ?? null,
    latestQualityReport: toolWorkspace?.latestQualityReport ?? null,
  };
}

export function submitStudentDailyTask(
  userId: string,
  taskId: string,
  payload: Record<string, unknown>,
  ciStatus: CiStatus = "not_required",
  subItemId?: string
) {
  const state = getState();
  const studentUser = state.users.find((u) => u.id === userId);
  if (studentUser) {
    const plan = getUserPlanStatus(studentUser);
    if (plan.planSelectionPending) {
      throw new Error(
        "Please select your 1-time 5-day Free Starter or upgrade to RoleLoop Pro at /pricing first."
      );
    }
    if (plan.proExpired) {
      throw new Error(
        "Your monthly RoleLoop Pro pass has ended. Renew RoleLoop Pro (₹199/mo) at /pricing to restore access."
      );
    }
    if (plan.trialExpired) {
      throw new Error(
        "Your 5-day Free Starter trial has ended. Upgrade to RoleLoop Pro (₹199/mo) at /pricing to unlock all 125 projects, 582 Visual Lessons, 360 Coding Arena Qs & 40 Exams."
      );
    }
  }
  const progress = getOrCreateStudentProgress(userId);
  if (studentUser && !getUserPlanStatus(studentUser).hasProAccess) {
    const targetTask = progress.tasks.find((t) => t.id === taskId);
    if (
      targetTask &&
      (targetTask.projectNumber > 1 ||
        targetTask.sprintNumber > 1 ||
        (targetTask.workingDayNumber ?? 0) > MAX_FREE_TRIAL_DAYS_PROJECT1 ||
        targetTask.calendarDay > MAX_FREE_TRIAL_DAYS_PROJECT1)
    ) {
      throw new Error(
        "Your 5-Day Free Starter covers the first 5 days of Project 1. Upgrade to RoleLoop Pro (₹199/mo) to unlock Day 6–14 and all 125 projects."
      );
    }
  }
  const completedProject1TasksSnapshot = progress.tasks.map((t) =>
    t.id === taskId ? { ...t, status: "completed" as const, submittedPayload: payload } : t
  );
  const result = submitStudentDailyWork(
    progress,
    taskId,
    payload,
    ciStatus,
    undefined,
    subItemId
  );
  if (result.advancedTo && result.advancedTo.projectNumber > 1 && studentUser) {
    const currentPlan = getUserPlanStatus(studentUser);
    if (!currentPlan.hasProAccess) {
      result.progress = {
        ...progress,
        projectNumber: 1,
        sprintNumber: 1,
        tasks: completedProject1TasksSnapshot,
        tasksByRole: {
          ...(progress.tasksByRole ?? {}),
          [progress.roleId]: completedProject1TasksSnapshot,
        },
        completedProjectsCount: Math.max(1, progress.completedProjectsCount + 1),
        completedSprintsCount: progress.completedSprintsCount + 1,
      };
      pushNotification(
        userId,
        "Project 1 Complete — Upgrade for Projects 2–100",
        "You shipped Project #1! Upgrade to RoleLoop Pro (₹199/mo) to unlock Projects 2–100 & all 14 roles."
      );
    }
  }
  state.studentProgress[userId] = result.progress;
  persistSingleStudentProgress(userId);
  // Touch lastActiveAt on public rolling room membership so active learners are never ghost-reclaimed
  const rollingMem = state.memberships.find((m) => {
    if (m.userId !== userId) return false;
    const g = state.groups.find((grp) => grp.id === m.groupId);
    return Boolean(g?.isRollingPublicRoom);
  });
  if (rollingMem) {
    rollingMem.lastActiveAt = new Date().toISOString();
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedMembership(rollingMem));
    }
  }
  const instId =
    studentUser?.institutionId ??
    state.institutions.find((i) => i.name === studentUser?.college)?.id;
  invalidateInstitutionIntegrityCache(instId);
  if (result.advancedTo) {
    pushNotification(
      userId,
      `Advanced to Project ${result.advancedTo.projectNumber} · Sprint ${result.advancedTo.sprintNumber}`,
      `Your active role is now ${ROLE_CATALOG[result.advancedTo.roleId].name}.`
    );
  }
  persistStateIfLocal(state);
  return {
    ...result,
    workspace: getStudentDailyWorkspace(userId),
  };
}

export function unlockBonusDayInStore(userId: string) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const progress = getOrCreateStudentProgress(userId);
  const next = unlockBonusDayForStudent(progress);
  state.studentProgress[userId] = next;
  persistSingleStudentProgress(userId);
  const rollingMem = state.memberships.find((m) => {
    if (m.userId !== userId) return false;
    const g = state.groups.find((grp) => grp.id === m.groupId);
    return Boolean(g?.isRollingPublicRoom);
  });
  if (rollingMem) {
    rollingMem.lastActiveAt = new Date().toISOString();
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedMembership(rollingMem));
    }
  }
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function setStudentPaceModeInStore(userId: string, paceMode: PaceMode) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const progress = getOrCreateStudentProgress(userId);
  const plan = getUserPlanStatus(user);
  if (progress.projectNumber > FOUNDATION_EXPRESS_PROJECTS && !plan.hasProAccess) {
    throw new Error("RoleLoop Pro (₹199/mo) is required to switch sprint depth on Projects 5–100.");
  }
  const resolvedPace =
    progress.projectNumber <= FOUNDATION_EXPRESS_PROJECTS ? "express_5d" : paceMode;
  const anyDone = progress.tasks.some((t) => !t.isWeekend && t.status === "completed");
  const nextTasks = anyDone
    ? progress.tasks
    : buildSprintDailyTasks(
        progress.projectNumber,
        progress.sprintNumber,
        progress.roleId,
        resolvedPace,
        progress.preferredLanguage
      );
  state.studentProgress[userId] = {
    ...progress,
    paceMode: resolvedPace,
    tasks: nextTasks,
    tasksByRole: {
      ...(progress.tasksByRole ?? {}),
      [progress.roleId]: nextTasks,
    },
  };
  persistSingleStudentProgress(userId);
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function advanceStudentDemoDay(userId: string) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const progress = getOrCreateStudentProgress(userId);
  const next = advanceToNextDemoDay(
    progress,
    Boolean(user.isDemoAdvanceEnabled)
  );
  state.studentProgress[userId] = next;
  persistSingleStudentProgress(userId);
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function setStudentPreferredLanguage(
  userId: string,
  preferredLanguage: PreferredProjectLanguage
) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const progress = getOrCreateStudentProgress(userId);

  const hydratedCurrentTasks = progress.tasks.map((t) =>
    hydrateDailyTaskForDisplay(t, preferredLanguage)
  );
  const nextTasksByRole: Partial<Record<RoleId, typeof progress.tasks>> = {};
  for (const [rKey, rTasks] of Object.entries(progress.tasksByRole ?? {})) {
    if (Array.isArray(rTasks)) {
      nextTasksByRole[rKey as RoleId] = rTasks.map((t) =>
        hydrateDailyTaskForDisplay(t, preferredLanguage)
      );
    }
  }
  nextTasksByRole[progress.roleId] = hydratedCurrentTasks;

  state.studentProgress[userId] = {
    ...progress,
    preferredLanguage,
    tasks: hydratedCurrentTasks,
    tasksByRole: nextTasksByRole,
  };
  user.preferredLanguage = preferredLanguage;

  persistSingleUser(user);
  persistSingleStudentProgress(userId);
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function switchSandboxRole(
  userId: string,
  roleId: RoleId,
  preferredLanguage?: PreferredProjectLanguage
) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const progress = getOrCreateStudentProgress(userId);
  const effectiveLang = preferredLanguage ?? progress.preferredLanguage;
  const progressWithLang: StudentProgress = effectiveLang
    ? { ...progress, preferredLanguage: effectiveLang }
    : progress;

  // Unrestricted 14-role switching: preserve role progress & sync unlocked days on the same project
  const currentRoleTasks = progressWithLang.tasks;
  const nextTasksByRole: Partial<Record<RoleId, typeof progress.tasks>> = {
    ...(progressWithLang.tasksByRole ?? {}),
    [progressWithLang.roleId]: currentRoleTasks,
  };
  const targetTasks = getTasksForRoleInActiveSprint(
    { ...progressWithLang, tasksByRole: nextTasksByRole },
    roleId
  );
  nextTasksByRole[roleId] = targetTasks;
  const covered = Array.from(
    new Set<RoleId>([...(progressWithLang.rolesExperienced ?? [progressWithLang.roleId]), roleId])
  );

  let maxCompletedWorkingDay = 1;
  for (const roleTaskList of Object.values(nextTasksByRole)) {
    if (!Array.isArray(roleTaskList)) continue;
    for (const t of roleTaskList) {
      if (t.status === "completed") {
        const dNum = t.workingDayNumber ?? t.calendarDay ?? 1;
        if (dNum > maxCompletedWorkingDay) maxCompletedWorkingDay = dNum;
      }
    }
  }
  const syncedDemoDayOffset = Math.max(
    progressWithLang.demoDayOffset ?? 0,
    Math.max(0, maxCompletedWorkingDay - 1)
  );

  state.studentProgress[userId] = {
    ...progressWithLang,
    roleId,
    demoDayOffset: syncedDemoDayOffset,
    rolesExperienced: covered,
    tasks: targetTasks,
    tasksByRole: nextTasksByRole,
  };
  user.projectSelected = true;
  user.roleSelected = true;
  if (effectiveLang) {
    user.preferredLanguage = effectiveLang;
  }

  persistSingleUser(user);
  persistSingleStudentProgress(userId);
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function selectStudentProject(
  userId: string,
  projectNumber: number,
  preferredLanguage?: PreferredProjectLanguage
) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  const safeProject = Math.max(1, Math.min(MAX_PROJECTS, Math.floor(Number(projectNumber) || 1)));
  if (safeProject > 1 && !getUserPlanStatus(user).canAccessAllProjects) {
    throw new Error(
      "RoleLoop Pro (₹199/mo) is required to open Projects 2–100 and AI Live Labs (101–125) from the roadmap."
    );
  }
  const progress = getOrCreateStudentProgress(userId);
  const effectiveLang = preferredLanguage ?? progress.preferredLanguage;
  const covered = Array.from(
    new Set<RoleId>([...(progress.rolesExperienced ?? []), progress.roleId])
  );
  const nextProjTasks = buildSprintDailyTasks(
    safeProject,
    1,
    progress.roleId,
    safeProject <= FOUNDATION_EXPRESS_PROJECTS ? "express_5d" : progress.paceMode,
    effectiveLang
  );
  state.studentProgress[userId] = {
    ...progress,
    projectNumber: safeProject,
    sprintNumber: 1,
    sprintStartDate: getRoleloopCalendarDateIso(),
    demoDayOffset: 0,
    preferredLanguage: effectiveLang,
    paceMode:
      safeProject <= FOUNDATION_EXPRESS_PROJECTS ? "express_5d" : progress.paceMode,
    rolesExperienced: covered,
    tasks: nextProjTasks,
    tasksByRole: { [progress.roleId]: nextProjTasks },
  };
  user.projectSelected = true;
  if (effectiveLang) {
    user.preferredLanguage = effectiveLang;
  }
  persistSingleUser(user);
  persistSingleStudentProgress(userId);
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function dismissStudentTour(
  userId: string,
  tour: "lobby" | "workspace"
) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.userType === "student");
  if (!user) throw new Error(`User ${userId} not found`);
  if (tour === "lobby") {
    user.lobbyTourDone = true;
  } else {
    user.wsTourDone = true;
  }
  persistSingleUser(user);
  persistStateIfLocal(state);
  const safe = { ...user };
  delete safe.passwordHash;
  return safe;
}

export function fastTrackStudentPlacement(
  userId: string,
  targetProjectNumber: 11 | 41,
  diagnosticScore: number,
  preferredTechStack?: string
) {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error(`User ${userId} not found`);
  if (!getUserPlanStatus(user).hasProAccess) {
    throw new Error("RoleLoop Pro (₹199/mo) is required to fast-track to Projects 11 or 41.");
  }
  const progress = getOrCreateStudentProgress(userId);
  const next = applyPlacementFastTrack(
    progress,
    targetProjectNumber,
    diagnosticScore,
    preferredTechStack
  );
  user.academicStage = "placement";
  if (preferredTechStack) {
    user.preferredTechStack = preferredTechStack;
  }
  state.studentProgress[userId] = next;
  persistSingleStudentProgress(userId);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
  persistStateIfLocal(state);
  return getStudentDailyWorkspace(userId);
}

export function listInstitutions(): Institution[] {
  return getState().institutions;
}

export function isRegisteredEmail(email: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  return getState().users.some(
    (u) => u.email.trim().toLowerCase() === cleanEmail
  );
}

export function ensureOpenCohortInstitution(
  state: StoreState = getState()
): Institution {
  let openInst = state.institutions.find((i) => i.code === "OPEN-COHORT");
  if (!openInst) {
    openInst = {
      id: "inst-open-cohort",
      name: "Independent / Open Cohort",
      code: "OPEN-COHORT",
      adminEmail: "cohort@roleloop.local",
      city: "Global",
      seatLimit: 100_000,
      planName: "Individual Learner Cohort",
    };
    state.institutions.push(openInst);
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedInstitution(openInst));
    }
  }
  return openInst;
}

function sanitizeGithubHandle(raw: string | undefined, fallback: string): string {
  const cleaned = sanitizeText((raw ?? "").trim().replace(/^@/, ""), 40).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  return (
    cleaned ||
    sanitizeText(fallback, 40).replace(/[^a-zA-Z0-9_-]/g, "_") ||
    "student"
  );
}

function resolveUniqueGithubUsername(
  users: User[],
  preferred: string | undefined,
  fallback: string,
  excludeUserId?: string
): string {
  const base = sanitizeGithubHandle(preferred, fallback).slice(0, 34);
  const baseLower = base.toLowerCase();
  let collision = false;
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (u.id !== excludeUserId && u.githubUsername.toLowerCase() === baseLower) {
      collision = true;
      break;
    }
  }
  if (!collision) return base;

  const taken = new Set(
    users
      .filter((u) => u.id !== excludeUserId)
      .map((u) => u.githubUsername.toLowerCase())
  );
  let suffix = 2;
  while (taken.has(`${baseLower}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

function assignStudentToInstitutionGroup(
  state: StoreState,
  user: User,
  institution: Institution
): { assignedGroup: Group; assignedRole: RoleId } {
  // Auto-Squad Partitioning (14 members max per squad, unique project per team)
  const instGroups = state.groups.filter(
    (g) => g.institutionId === institution.id
  );
  let targetGroup = instGroups.find((g) => {
    const seatsTaken = state.memberships.filter(
      (m) => m.groupId === g.id && m.phaseNumber === g.currentPhase
    ).length;
    return seatsTaken < g.maxSeats;
  });

  if (!targetGroup) {
    const squadIndex = state.groups.length;
    const track = PROJECT_TRACKS[squadIndex % PROJECT_TRACKS.length];
    const instSquadNumber = instGroups.length + 1;
    const prefix = institution.code.split("-")[0];
    const created = createGroup({
      name: `${prefix} Squad #${instSquadNumber} · ${track.name}`,
      mentorId: "mentor-1",
      institutionId: institution.id,
      githubRepoUrl: `https://github.com/roleloop-templates/${track.repoSlug}-${prefix.toLowerCase()}-${instSquadNumber}`,
      isOpenTeam: false,
    });
    targetGroup = created.group;
  }

  const groupMemberships = state.memberships.filter(
    (m) => m.groupId === targetGroup!.id
  );
  const availableRole = getAvailableRolesForMember(
    groupMemberships,
    user.id,
    targetGroup.currentPhase,
    targetGroup.maxSeats
  ).find((r) => r.available);

  const assignedRole = availableRole?.roleId ?? "frontend";
  joinGroupWithRole(targetGroup.id, user.id, assignedRole);
  pushNotification(
    user.id,
    `Assigned to ${targetGroup.name}`,
    `Your Phase 1 role is ${ROLE_CATALOG[assignedRole].name}.`
  );
  return { assignedGroup: targetGroup, assignedRole };
}

export function validateStudentRegistrationEligibility(input: {
  email: string;
  institutionCode?: string;
  isIndividualLearner?: boolean;
  precomputedUsedSeats?: number;
}): { institution: Institution } {
  const state = getState();
  const cleanEmail = input.email.trim().toLowerCase();
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (isReservedDemoEmail(cleanEmail)) {
    throw new Error("This email is reserved.");
  }

  let institution: Institution | undefined;
  if (
    input.isIndividualLearner ||
    input.institutionCode?.trim().toUpperCase() === "OPEN-COHORT"
  ) {
    institution = ensureOpenCohortInstitution(state);
  } else {
    const rawCode = input.institutionCode?.trim() ?? "";
    institution = state.institutions.find(
      (inst) => inst.code.toUpperCase() === rawCode.toUpperCase()
    );
    if (!institution) {
      throw new Error(
        `Invalid institution code "${rawCode}". Ask your college for your code, or switch to Individual / Self-Taught Learner.`
      );
    }
  }

  const maxSeats = institution.seatLimit ?? 500;
  const usedSeats =
    typeof input.precomputedUsedSeats === "number"
      ? input.precomputedUsedSeats
      : state.users.filter(
          (u) =>
            u.userType === "student" &&
            (u.institutionId === institution!.id || u.college === institution!.name)
        ).length;
  if (usedSeats >= maxSeats) {
    throw new Error(
      `Seat limit (${maxSeats}) reached for ${institution.name}. Ask your placement cell to upgrade seats.`
    );
  }

  const existing = state.users.find(
    (u) => u.email.toLowerCase() === cleanEmail
  );
  if (existing) {
    throw new Error("An account with this email already exists. Please sign in.");
  }

  return { institution };
}

export interface RegisterStudentInput {
  name?: string;
  email: string;
  institutionCode?: string;
  isIndividualLearner?: boolean;
  department?: string;
  graduationYear?: number;
  githubUsername?: string;
  password?: string;
  emailVerified?: boolean;
  requirePlanSelection?: boolean;
  requireOnboarding?: boolean;
  skipAutoAssignRole?: boolean;
  precomputedUsedSeats?: number;
  careerTrack?: CareerTrackId;
  skillLevel?: "zero" | "basics";
}

export function registerStudent(
  input: RegisterStudentInput & { requireOnboarding?: false | undefined }
): {
  user: User;
  institution: Institution;
  assignedGroup: Group;
  assignedRole: RoleId;
};
export function registerStudent(input: RegisterStudentInput): {
  user: User;
  institution: Institution;
  assignedGroup: Group | null;
  assignedRole: RoleId | null;
};
export function registerStudent(input: RegisterStudentInput): {
  user: User;
  institution: Institution;
  assignedGroup: Group | null;
  assignedRole: RoleId | null;
} {
  const state = getState();
  const { institution } = validateStudentRegistrationEligibility({
    email: input.email,
    institutionCode: input.institutionCode,
    isIndividualLearner: input.isIndividualLearner,
    precomputedUsedSeats: input.precomputedUsedSeats,
  });

  const cleanEmail = input.email.trim().toLowerCase();
  const emailLocal = cleanEmail.split("@")[0] || "student";
  const providedName = sanitizeText(input.name ?? "", 80);
  if (!providedName && !input.requireOnboarding) {
    throw new Error("Student name is required.");
  }
  const cleanName = providedName || sanitizeText(emailLocal, 80) || "Student";

  const cleanGh = resolveUniqueGithubUsername(
    state.users,
    input.githubUsername,
    emailLocal
  );

  const nowIso = new Date().toISOString();
  const isFreeTrialSignup = Boolean(
    input.isIndividualLearner ||
      institution.code === "OPEN-COHORT" ||
      institution.id === "inst-open-cohort"
  );
  const needsSelection = Boolean(isFreeTrialSignup && input.requirePlanSelection);
  const trialEndsIso =
    isFreeTrialSignup && !needsSelection
      ? new Date(Date.now() + FREE_STARTER_TRIAL_DAYS * 86_400_000).toISOString()
      : undefined;
  const user: User = {
    id: makeUniqueEntityId("u"),
    name: cleanName,
    email: cleanEmail,
    userType: "student",
    githubUsername: cleanGh,
    college: institution.name,
    institutionId: institution.id,
    department: sanitizeText(input.department?.trim() || "CSE", 40) || "CSE",
    graduationYear: Number(input.graduationYear) || 2027,
    academicStage: inferAcademicStage(Number(input.graduationYear) || 2027),
    careerTrack: input.careerTrack,
    skillLevel: input.skillLevel,
    passwordHash: input.password ? hashPassword(input.password) : undefined,
    emailVerified: Boolean(input.emailVerified),
    emailVerifiedAt: input.emailVerified ? nowIso : undefined,
    profileCompleted: !input.requireOnboarding,
    projectSelected: !input.requireOnboarding && !input.skipAutoAssignRole,
    roleSelected: !input.requireOnboarding && !input.skipAutoAssignRole,
    planTier: isFreeTrialSignup ? "free_trial" : "pro",
    planSelectionPending: needsSelection,
    freeTrialUsed: isFreeTrialSignup ? !needsSelection : false,
    trialStartedAt: isFreeTrialSignup && !needsSelection ? nowIso : undefined,
    trialEndsAt: trialEndsIso,
  };
  state.users.push(user);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }

  if (input.requireOnboarding || input.skipAutoAssignRole) {
    getOrCreateStudentProgress(user.id);
    persistSingleStudentProgress(user.id);
    persistStateIfLocal(state);
    return {
      user,
      institution,
      assignedGroup: null,
      assignedRole: null,
    };
  }

  const { assignedGroup, assignedRole } = assignStudentToInstitutionGroup(
    state,
    user,
    institution
  );
  persistStateIfLocal(state);

  return {
    user,
    institution,
    assignedGroup,
    assignedRole,
  };
}

export function loginStudent(email: string, password?: string): User {
  if (typeof email !== "string" || !email.trim()) {
    throw new Error("Both email and password are required.");
  }
  const cleanEmail = email.trim().toLowerCase();
  if (isAccountLocked(cleanEmail)) {
    throw new Error("Account temporarily locked due to 5 failed login attempts. Try again in 5 minutes.");
  }
  const state = getState();
  const user = state.users.find(
    (u) =>
      u.email.trim().toLowerCase() === cleanEmail &&
      u.userType === "student"
  );
  if (!user) {
    recordFailedLogin(cleanEmail);
    throw new Error("Invalid email or password.");
  }
  if (!IS_TEST && user.institutionId === "inst-open-cohort" && user.emailVerified === false) {
    recordFailedLogin(cleanEmail);
    throw new Error("Invalid email or password.");
  }
  const hasValidHash =
    typeof user.passwordHash === "string" &&
    /^[0-9a-f]{32}:[0-9a-f]{64}$/i.test(user.passwordHash);
  if (hasValidHash && user.passwordHash) {
    if (
      typeof password !== "string" ||
      password.length === 0 ||
      !verifyPassword(password, user.passwordHash)
    ) {
      recordFailedLogin(cleanEmail);
      throw new Error("Invalid email or password.");
    }
  } else if (password !== undefined || !IS_TEST) {
    recordFailedLogin(cleanEmail);
    throw new Error("Invalid email or password.");
  }
  clearFailedLogins(cleanEmail);
  return user;
}

export function loginInstitute(input: {
  code: string;
  adminEmail: string;
  password?: string;
}): Institution {
  if (
    typeof input.code !== "string" ||
    !input.code.trim() ||
    typeof input.adminEmail !== "string" ||
    !input.adminEmail.trim()
  ) {
    throw new Error("Institution code and admin email are required.");
  }
  const lockKey = `inst:${input.adminEmail.trim().toLowerCase()}`;
  if (isAccountLocked(lockKey)) {
    throw new Error(
      "Institute login temporarily locked after 5 failed attempts. Try again in 5 minutes."
    );
  }
  const state = getState();
  const inst = state.institutions.find(
    (i) =>
      i.code.toUpperCase() === input.code.trim().toUpperCase() &&
      i.adminEmail.trim().toLowerCase() === input.adminEmail.trim().toLowerCase()
  );
  if (!inst) {
    recordFailedLogin(lockKey);
    throw new Error("Invalid institution credentials.");
  }
  const hasValidInstHash =
    typeof inst.adminPasswordHash === "string" &&
    /^[0-9a-f]{32}:[0-9a-f]{64}$/i.test(inst.adminPasswordHash);
  if (hasValidInstHash && inst.adminPasswordHash) {
    if (
      typeof input.password !== "string" ||
      input.password.length === 0 ||
      !verifyPassword(input.password, inst.adminPasswordHash)
    ) {
      recordFailedLogin(lockKey);
      throw new Error("Invalid institution credentials.");
    }
  } else if (input.password !== undefined || !IS_TEST) {
    recordFailedLogin(lockKey);
    throw new Error("Invalid institution credentials.");
  }
  clearFailedLogins(lockKey);
  return inst;
}

export interface InstituteStudentRow {
  user: User;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  roleName: string;
  rolesCovered: number;
  completedTasksCount: number;
  missedCount: number;
  status: "active" | "at_risk" | "specialized";
  mentorNote?: string;
}

export function toggleInstituteExamHoliday(
  institutionId: string,
  paused: boolean,
  reason = "University Semester Exams"
): Institution {
  const state = getState();
  const institution = state.institutions.find(
    (i) => i.id === institutionId || i.code === institutionId
  );
  if (!institution) throw new Error(`Institution ${institutionId} not found`);

  institution.examHoliday = {
    paused,
    reason: reason.trim() || "University Semester Exams",
    pausedAt: paused ? new Date().toISOString() : undefined,
  };
  persistSingleInstitution(institution);
  persistState(state);
  return institution;
}

export function setInstituteWeeklyTarget(
  institutionId: string,
  target: {
    title: string;
    description: string;
    dueDate: string;
    minTasksGoal: number;
  } | null
): Institution {
  const state = getState();
  const institution = state.institutions.find(
    (i) => i.id === institutionId || i.code === institutionId
  );
  if (!institution) throw new Error(`Institution ${institutionId} not found`);

  if (!target) {
    institution.weeklyTarget = null;
  } else {
    const cleanTitle = target.title.trim();
    if (!cleanTitle) throw new Error("Weekly target title is required");
    institution.weeklyTarget = {
      id: `wt-${Date.now()}`,
      title: cleanTitle,
      description: target.description.trim(),
      dueDate: target.dueDate.trim() || "This Friday, 6:00 PM",
      minTasksGoal: Math.max(1, Math.min(30, Number(target.minTasksGoal) || 3)),
      publishedAt: new Date().toISOString(),
    };
  }
  persistSingleInstitution(institution);
  persistState(state);
  return institution;
}

export function nudgeAtRiskStudentsByInstitute(
  institutionId: string,
  message: string,
  targetStudentIds?: string[]
): { nudgedCount: number } {
  const state = getState();
  const inst = state.institutions.find(
    (i) => i.id === institutionId || i.code === institutionId
  );
  if (!inst) throw new Error(`Institution ${institutionId} not found`);

  const cleanMsg = message.trim();
  if (!cleanMsg) throw new Error("Reminder message cannot be empty");

  const dashboard = getInstituteDashboard(inst.id, {
    statusFilter: "at_risk",
    page: 1,
    limit: 500,
  });
  const idFilter =
    Array.isArray(targetStudentIds) && targetStudentIds.length > 0
      ? new Set(targetStudentIds)
      : null;

  const recipients = dashboard.studentRows
    .map((r) => r.user)
    .filter((u) => !idFilter || idFilter.has(u.id))
    .slice(0, 500);

  const nowIso = new Date().toISOString();
  const baseTs = Date.now();
  for (let i = 0; i < recipients.length; i += 1) {
    const student = recipients[i]!;
    const notif: AppNotification = {
      id: `notif-nudge-${baseTs}-${i}`,
      userId: student.id,
      title: `${inst.name} · Placement Cell Reminder`,
      message: cleanMsg,
      read: false,
      createdAt: nowIso,
    };
    state.notifications.unshift(notif);
    persistSingleNotification(notif);
  }
  if (state.notifications.length > 5000) {
    state.notifications.length = 5000;
  }
  persistState(state);
  return { nudgedCount: recipients.length };
}

export function getInstituteDashboard(
  institutionId: string,
  options?: {
    search?: string;
    roleFilter?: string;
    statusFilter?: "all" | "active" | "at_risk" | "specialized";
    page?: number;
    limit?: number;
  }
) {
  const state = getState();
  const institution = state.institutions.find((i) => i.id === institutionId);
  if (!institution) throw new Error(`Institution ${institutionId} not found`);

  const groups = state.groups.filter((g) => g.institutionId === institutionId);
  const projects = groups.map((group) => {
    const activeSprint = state.sprints.find(
      (s) => s.groupId === group.id && s.status === "active"
    );
    const stories = activeSprint
      ? state.stories.filter((st) => st.sprintId === activeSprint.id)
      : [];
    const storyIds = new Set(stories.map((s) => s.id));
    const subtasks = state.subtasks.filter((sb) => storyIds.has(sb.storyId));
    const doneSubtasks = subtasks.filter((sb) => sb.status === "done").length;
    const memberCount = new Set(
      state.memberships
        .filter((m) => m.groupId === group.id && m.phaseNumber === group.currentPhase)
        .map((m) => m.userId)
    ).size;

    return {
      group,
      activeSprint,
      totalStories: stories.length,
      totalSubtasks: subtasks.length,
      doneSubtasks,
      memberCount,
    };
  });

  const allStudents = state.users.filter(
    (u) => u.userType === "student" && u.institutionId === institutionId
  );

  const examPaused = Boolean(institution.examHoliday?.paused);
  if (!globalForStore.__roleloopIntegrityCache) {
    globalForStore.__roleloopIntegrityCache = new Map();
  }
  const cachedIntegrity = globalForStore.__roleloopIntegrityCache.get(institutionId);
  const hasFreshIntegrityCache = Boolean(
    cachedIntegrity &&
      Date.now() - cachedIntegrity.cachedAt < INTEGRITY_CACHE_TTL_MS
  );
  const duplicateSamples: SubmissionSample[] = [];
  const pasteSamples: PasteTelemetrySample[] = [];

  const latestFacultyNoteByUser = new Map<string, string>();
  for (const n of state.notifications) {
    if (!latestFacultyNoteByUser.has(n.userId) && n.title.startsWith("Faculty Feedback")) {
      latestFacultyNoteByUser.set(n.userId, n.message);
    }
  }

  const enrichedStudents: InstituteStudentRow[] = allStudents.map((u) => {
    const prog = state.studentProgress[u.id];
    if (prog && !hasFreshIntegrityCache) {
      for (const task of prog.tasks) {
        const notes =
          typeof task.submittedPayload?.notes === "string"
            ? task.submittedPayload.notes
            : "";
        if (task.status === "completed" && notes.trim().length >= 50) {
          duplicateSamples.push({
            userId: u.id,
            studentName: u.name,
            githubUsername: u.githubUsername,
            taskTitle: task.title,
            notes,
          });
          const tel = task.submittedPayload?.telemetry as
            | { pastedChars?: number; typedChars?: number; runCount?: number }
            | undefined;
          if (tel && typeof tel === "object") {
            pasteSamples.push({
              userId: u.id,
              studentName: u.name,
              githubUsername: u.githubUsername,
              taskTitle: task.title,
              pastedChars: Number(tel.pastedChars ?? 0),
              typedChars: Number(tel.typedChars ?? 0),
              runCount: Number(tel.runCount ?? 0),
              totalChars: notes.trim().length,
            });
          }
        }
      }
    }
    const projectNumber = prog?.projectNumber ?? 1;
    const sprintNumber = prog?.sprintNumber ?? 1;
    const roleId = prog?.roleId ?? "frontend";
    const rolesCovered = Math.min(14, Math.max(1, projectNumber));
    const completedTasksCount = prog
      ? prog.tasks.filter(
          (t) => !t.isWeekend && !/^(saturday|sunday)\s+off$/i.test(t.title) && t.status === "completed"
        ).length
      : 0;
    const missedCount = prog
      ? getVisibleDailyState(prog, undefined, examPaused).missedTasks.length
      : 0;
    const status: InstituteStudentRow["status"] =
      projectNumber > 14 ? "specialized" : missedCount >= 2 ? "at_risk" : "active";
    return {
      user: stripUserSecrets(u),
      projectNumber,
      sprintNumber,
      roleId,
      roleName: ROLE_CATALOG[roleId].name,
      rolesCovered,
      completedTasksCount,
      missedCount,
      status,
      mentorNote: latestFacultyNoteByUser.get(u.id),
    };
  });

  const totalStudents = enrichedStudents.length;
  const activeCount = enrichedStudents.filter((s) => s.status === "active").length;
  const atRiskCount = enrichedStudents.filter((s) => s.status === "at_risk").length;
  const interviewReadyCount = enrichedStudents.filter(
    (s) => s.status === "specialized" || s.completedTasksCount >= 1
  ).length;
  const avgRolesCovered =
    totalStudents === 0
      ? 0
      : Number(
          (
            enrichedStudents.reduce((acc, s) => acc + s.rolesCovered, 0) /
            totalStudents
          ).toFixed(1)
        );

  const search = options?.search?.trim().toLowerCase() ?? "";
  const roleFilter = options?.roleFilter ?? "all";
  const statusFilter = options?.statusFilter ?? "all";

  const filtered = enrichedStudents.filter((row) => {
    if (search) {
      const hay = `${row.user.name} ${row.user.email} ${row.user.githubUsername} ${row.roleName}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (roleFilter !== "all" && row.roleId !== roleFilter) return false;
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    return true;
  });

  const limit = Math.max(1, Math.min(200, options?.limit ?? 100));
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const page = Math.max(1, Math.min(totalPages, options?.page ?? 1));
  const start = (page - 1) * limit;
  const pagedRows = filtered.slice(start, start + limit);

  let duplicateAlerts: DuplicateSubmissionAlert[];
  let pasteRiskAlerts: PasteRiskAlert[];
  if (hasFreshIntegrityCache && cachedIntegrity) {
    duplicateAlerts = cachedIntegrity.duplicateAlerts;
    pasteRiskAlerts = cachedIntegrity.pasteRiskAlerts;
  } else {
    duplicateAlerts = detectBatchDuplicateSubmissions(duplicateSamples);
    pasteRiskAlerts = detectSoloPasteRisk(pasteSamples);
    if (globalForStore.__roleloopIntegrityCache.size >= 200) {
      const oldestKey = globalForStore.__roleloopIntegrityCache.keys().next().value;
      if (oldestKey !== undefined) globalForStore.__roleloopIntegrityCache.delete(oldestKey);
    }
    globalForStore.__roleloopIntegrityCache.set(institutionId, {
      duplicateAlerts,
      pasteRiskAlerts,
      cachedAt: Date.now(),
    });
    if (!globalForStore.__roleloopIntegrityScanCounts) {
      globalForStore.__roleloopIntegrityScanCounts = new Map();
    }
    globalForStore.__roleloopIntegrityScanCounts.set(
      institutionId,
      (globalForStore.__roleloopIntegrityScanCounts.get(institutionId) ?? 0) + 1
    );
  }

  return {
    institution: stripInstitutionSecrets(institution),
    projects,
    students: pagedRows.map((r) => stripUserSecrets(r.user)),
    studentRows: pagedRows,
    duplicateAlerts,
    pasteRiskAlerts,
    filteredCount: filtered.length,
    pagination: {
      page,
      limit,
      totalPages,
      totalFiltered: filtered.length,
    },
    analytics: {
      totalStudents,
      activeCount,
      atRiskCount,
      interviewReadyCount,
      avgRolesCovered,
    },
  };
}

export function bulkRegisterStudentsFromCsv(
  institutionId: string,
  csvText: string
): {
  createdCount: number;
  zeroOtpVerifiedCount: number;
  skippedCount: number;
  errors: string[];
  totalSquads: number;
} {
  const state = getState();
  const institution = state.institutions.find((i) => i.id === institutionId);
  if (!institution) throw new Error(`Institution ${institutionId} not found`);

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 1000);

  let createdCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];
  const seenEmailsInBatch = new Set<string>();

  let has4ColDeptFormat = false;
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(",").map((p) => p.trim());
    if (parts.length < 2) {
      errors.push(`Line ${i + 1}: expected "name, email" (department & graduationYear optional)`);
      continue;
    }
    const rawName = parts[0] ?? "";
    const rawEmail = parts[1] ?? "";
    const name = sanitizeText(rawName.replace(/^[=+\-@]+/, ""), 80);
    const email = sanitizeText(rawEmail, 254).toLowerCase();
    if (
      i === 0 &&
      name.toLowerCase() === "name" &&
      email.toLowerCase() === "email"
    ) {
      if ((parts[2] ?? "").toLowerCase().includes("dept") || (parts[2] ?? "").toLowerCase().includes("course") || (parts[2] ?? "").toLowerCase().includes("branch")) {
        has4ColDeptFormat = true;
      }
      continue;
    }
    if (!isValidEmailAddress(email)) {
      errors.push(`Line ${i + 1}: invalid email "${email}"`);
      continue;
    }
    if (seenEmailsInBatch.has(email)) {
      skippedCount += 1;
      continue;
    }
    seenEmailsInBatch.add(email);
    const githubUsername = has4ColDeptFormat ? undefined : parts[2];
    const department = has4ColDeptFormat ? parts[2] : parts[3];
    const gradYear = has4ColDeptFormat ? parts[3] : parts[4];
    const defaultDept =
      institution.offeredCourses?.[0] ||
      (institution.programType === "degree" ? "BCA" : "CSE");
    try {
      registerStudent({
        name,
        email,
        institutionCode: institution.code,
        githubUsername,
        department: department || defaultDept,
        graduationYear: gradYear ? Number(gradYear) : 2027,
        emailVerified: true,
      });
      createdCount += 1;
    } catch {
      skippedCount += 1;
    }
  }

  invalidateInstitutionIntegrityCache(institutionId);
  const totalSquads = state.groups.filter(
    (g) => g.institutionId === institutionId
  ).length;
  return {
    createdCount,
    zeroOtpVerifiedCount: createdCount,
    skippedCount,
    errors,
    totalSquads,
  };
}

export function addInstituteMentorNote(
  institutionId: string,
  studentId: string,
  note: string
): void {
  const state = getState();
  const student = state.users.find(
    (u) => u.id === studentId && u.institutionId === institutionId
  );
  if (!student) {
    throw new Error("Student not found in this institution");
  }
  const cleanNote = note.trim();
  if (!cleanNote) throw new Error("Feedback note cannot be empty");

  const notif: AppNotification = {
    id: `notif-fac-${Date.now()}`,
    userId: student.id,
    title: "Faculty Feedback / Placement Note",
    message: cleanNote,
    read: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(notif);
  persistSingleNotification(notif);
  persistState(state);
}

export function loginOrRegisterUser(input: {
  name: string;
  email: string;
  githubUsername: string;
  userType: UserType;
  college?: string;
}): User {
  const state = getState();
  const existing = state.users.find(
    (u) => u.email.toLowerCase() === input.email.toLowerCase()
  );
  if (existing) return existing;

  const user: User = {
    id: makeUniqueEntityId("u"),
    name: input.name,
    email: input.email,
    userType: input.userType,
    githubUsername: input.githubUsername,
    college: input.college ?? "Independent",
    graduationYear: 2027,
  };
  state.users.push(user);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
  return user;
}

export function getGroupWorkspace(groupId: string) {
  const state = getState();
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Group ${groupId} not found`);

  const memberships = state.memberships.filter((m) => m.groupId === groupId);
  const sprints = state.sprints.filter((s) => s.groupId === groupId);
  const activeSprint =
    sprints.find((s) => s.status === "active") ?? sprints[sprints.length - 1];
  const stories = state.stories.filter((st) => st.sprintId === activeSprint.id);
  const storyIds = new Set(stories.map((s) => s.id));
  const subtasks = state.subtasks.filter((sb) => storyIds.has(sb.storyId));
  const subtaskIds = new Set(subtasks.map((s) => s.id));
  const artifacts = state.artifacts.filter((a) => subtaskIds.has(a.subtaskId));
  const standups = state.standups.filter((st) => st.sprintId === activeSprint.id);
  const feedbacks = state.feedbacks.filter((f) => subtaskIds.has(f.subtaskId));

  return {
    group,
    users: state.users,
    memberships,
    sprints,
    activeSprint,
    stories,
    subtasks,
    artifacts,
    standups,
    feedbacks,
  };
}

export const ROLLING_ROOM_OVERFLOW_THRESHOLD = 10;
export const GHOST_RECLAIM_HOURS = 36;
export const LOW_POPULATION_MERGE_THRESHOLD = 7;

export const TRACK_ROLE_PRIORITY: Record<CareerTrackId, RoleId[]> = {
  fullstack_backend: [
    "backend", "frontend", "data_eng", "designer", "security", "devops",
    "auto_qa", "manual_qa", "ba", "po", "ui_ux", "scrum_master", "test_lead", "prod_ops",
  ],
  frontend_ui: [
    "frontend", "ui_ux", "designer", "manual_qa", "auto_qa", "backend",
    "po", "ba", "data_eng", "scrum_master", "test_lead", "security", "devops", "prod_ops",
  ],
  data_ai: [
    "data_eng", "backend", "security", "auto_qa", "designer", "frontend",
    "devops", "manual_qa", "ba", "po", "ui_ux", "scrum_master", "test_lead", "prod_ops",
  ],
  qa_devops_sec: [
    "auto_qa", "manual_qa", "devops", "security", "test_lead", "prod_ops",
    "backend", "frontend", "data_eng", "designer", "scrum_master", "ba", "po", "ui_ux",
  ],
  full_14_rotation: [
    "ba", "po", "ui_ux", "designer", "scrum_master", "frontend", "backend",
    "data_eng", "security", "manual_qa", "auto_qa", "test_lead", "devops", "prod_ops",
  ],
};

export interface RoomRosterSlot {
  roleId: RoleId;
  roleName: string;
  shortLabel: string;
  userId?: string;
  teammateName: string;
  githubUsername?: string;
  isBot: boolean;
  status: "ready" | "active" | "shipped";
  completedDays: number;
  totalDays: number;
  lastActiveAt?: string;
}

export interface RollingRoomSummary {
  group: Group;
  roomNumber: number;
  humanSeats: number;
  aiSeats: number;
  maxSeats: number;
  isFull: boolean;
  cheersCount: number;
  rosterSlots: RoomRosterSlot[];
  lowPopulationCanMerge: boolean;
}

export function buildRoomRosterSlots(groupId: string): RoomRosterSlot[] {
  const state = getState();
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return [];
  const roomMembers = state.memberships.filter(
    (m) => m.groupId === groupId && m.phaseNumber === group.currentPhase
  );
  const roles = Object.values(ROLE_CATALOG);
  return roles.map((roleDef) => {
    const member = roomMembers.find((m) => m.roleId === roleDef.id);
    if (!member) {
      return {
        roleId: roleDef.id,
        roleName: roleDef.name,
        shortLabel: roleDef.shortLabel,
        teammateName: `🤖 AI ${roleDef.shortLabel}`,
        isBot: true,
        status: "ready" as const,
        completedDays: 0,
        totalDays: EXPRESS_SPRINT_DAYS,
      };
    }
    const user = state.users.find((u) => u.id === member.userId);
    const prog = state.studentProgress[member.userId];
    const workTasks = (prog?.tasks ?? []).filter((t) => !t.isWeekend);
    const completedDays = workTasks.filter((t) => t.status === "completed").length;
    const totalDays = workTasks.length || EXPRESS_SPRINT_DAYS;
    const status =
      completedDays >= totalDays
        ? ("shipped" as const)
        : completedDays > 0
          ? ("active" as const)
          : ("ready" as const);
    return {
      roleId: roleDef.id,
      roleName: roleDef.name,
      shortLabel: roleDef.shortLabel,
      userId: member.userId,
      teammateName: user?.name ?? "Student",
      githubUsername: user?.githubUsername,
      isBot: false,
      status,
      completedDays,
      totalDays,
      lastActiveAt: member.lastActiveAt ?? member.joinedAt,
    };
  });
}

function summarizeRollingRoom(state: StoreState, group: Group): RollingRoomSummary {
  const humanSeats = state.memberships.filter(
    (m) => m.groupId === group.id && m.phaseNumber === group.currentPhase
  ).length;
  const maxSeats = group.maxSeats || 14;
  const aiSeats = Math.max(0, maxSeats - humanSeats);
  return {
    group,
    roomNumber: group.roomNumber ?? 1,
    humanSeats,
    aiSeats,
    maxSeats,
    isFull: humanSeats >= maxSeats,
    cheersCount: group.cheersCount ?? 0,
    rosterSlots: buildRoomRosterSlots(group.id),
    lowPopulationCanMerge: false,
  };
}

function ensureRollingPublicRooms(
  state: StoreState,
  institutionId: string,
  projectNumber = 1
): Group[] {
  const inst = state.institutions.find((i) => i.id === institutionId);
  const instCodePrefix = inst?.code && inst.code !== "OPEN-COHORT"
    ? `${inst.code.split("-")[0]} `
    : "";
  const scopedRolling = state.groups.filter(
    (g) => g.isRollingPublicRoom && g.institutionId === institutionId
  );
  const openRooms = scopedRolling.filter((g) => {
    const seats = state.memberships.filter(
      (m) => m.groupId === g.id && m.phaseNumber === g.currentPhase
    ).length;
    return seats < (g.maxSeats || 14);
  });

  const highestRoomNumber = scopedRolling.reduce(
    (max, g) => Math.max(max, g.roomNumber ?? 0),
    0
  );
  const allOpenAboveThreshold =
    openRooms.length > 0 &&
    openRooms.every((g) => {
      const seats = state.memberships.filter(
        (m) => m.groupId === g.id && m.phaseNumber === g.currentPhase
      ).length;
      return seats >= ROLLING_ROOM_OVERFLOW_THRESHOLD;
    });

  if (openRooms.length === 0 || allOpenAboveThreshold) {
    const nextNum = highestRoomNumber + 1;
    const track = getProjectTrack(projectNumber);
    const { group } = createGroup({
      name: `${instCodePrefix}Room #${nextNum} · ${track.name}`,
      mentorId: "mentor-1",
      institutionId,
      githubRepoUrl: `https://github.com/roleloop-templates/${track.repoSlug}-room-${nextNum}`,
      isOpenTeam: true,
      isRollingPublicRoom: true,
      roomNumber: nextNum,
      batchDateIso: getRoleloopCalendarDateIso(),
      projectNumber,
    });
    openRooms.push(group);
  }

  return openRooms;
}

export function reclaimInactiveRoomSeats(
  now: Date = new Date()
): { reclaimedCount: number; reclaimedUserIds: string[] } {
  const state = getState();
  const cutoffMs = now.getTime() - GHOST_RECLAIM_HOURS * 3_600_000;
  const rollingIds = new Set(
    state.groups.filter((g) => g.isRollingPublicRoom).map((g) => g.id)
  );
  const toRemoveIds = new Set<string>();
  const reclaimedUserIds: string[] = [];

  for (const m of state.memberships) {
    if (!rollingIds.has(m.groupId)) continue;
    const activeIso = m.lastActiveAt ?? m.joinedAt;
    const activeMs = Date.parse(activeIso);
    if (Number.isFinite(activeMs) && activeMs <= cutoffMs) {
      toRemoveIds.add(m.id);
      reclaimedUserIds.push(m.userId);
    }
  }

  if (toRemoveIds.size > 0) {
    state.memberships = state.memberships.filter((m) => !toRemoveIds.has(m.id));
    for (const removedId of toRemoveIds) {
      if (process.env.DATABASE_URL && !IS_TEST) {
        trackPgWrite(deleteNormalizedMembership(removedId));
      }
    }
    persistStateIfLocal(state);
  }

  return {
    reclaimedCount: toRemoveIds.size,
    reclaimedUserIds,
  };
}

export function getRollingRoomsDirectory(institutionId = "inst-open-cohort") {
  reclaimInactiveRoomSeats();
  const state = getState();
  const rollingRooms = state.groups.filter(
    (g) => g.isRollingPublicRoom && (!institutionId || g.institutionId === institutionId)
  );
  ensureRollingPublicRooms(state, institutionId);
  const refreshedRolling = state.groups.filter(
    (g) => g.isRollingPublicRoom && (!institutionId || g.institutionId === institutionId)
  );
  const summaries = refreshedRolling.map((g) => summarizeRollingRoom(state, g));
  const openRooms = summaries
    .filter((r) => !r.isFull)
    .sort((a, b) => b.humanSeats - a.humanSeats || a.roomNumber - b.roomNumber);
  const inMatchRooms = summaries.filter((r) => r.isFull);
  const activeHumansTotal = summaries.reduce((acc, r) => acc + r.humanSeats, 0);
  void rollingRooms;

  return {
    openRooms,
    inMatchCount: inMatchRooms.length,
    totalRoomsCount: summaries.length,
    activeHumansTotal,
    rooms: [...openRooms, ...inMatchRooms].slice(0, 12),
  };
}

export function getActiveRollingRoomSummaryForStudent(
  userId: string
): RollingRoomSummary | null {
  const state = getState();
  const membership = state.memberships.find((m) => {
    if (m.userId !== userId) return false;
    const grp = state.groups.find((g) => g.id === m.groupId);
    return Boolean(grp?.isRollingPublicRoom);
  });
  if (!membership) return null;
  const group = state.groups.find((g) => g.id === membership.groupId);
  if (!group) return null;

  const summary = summarizeRollingRoom(state, group);
  const otherFullerOpenRoomExists = state.groups.some((g) => {
    if (!g.isRollingPublicRoom || g.id === group.id || g.institutionId !== group.institutionId) {
      return false;
    }
    const seats = state.memberships.filter(
      (m) => m.groupId === g.id && m.phaseNumber === g.currentPhase
    ).length;
    return seats > summary.humanSeats && seats < (g.maxSeats || 14);
  });

  return {
    ...summary,
    lowPopulationCanMerge:
      summary.humanSeats < LOW_POPULATION_MERGE_THRESHOLD && otherFullerOpenRoomExists,
  };
}

export function quickMatchStudentToRollingRoom(
  userId: string,
  preferredTrack?: CareerTrackId,
  now: Date = new Date()
) {
  reclaimInactiveRoomSeats(now);
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.userType === "student");
  if (!user) throw new Error(`Student ${userId} not found`);

  const progress = getOrCreateStudentProgress(userId);
  const track: CareerTrackId =
    preferredTrack ?? user.careerTrack ?? progress.careerTrack ?? "fullstack_backend";
  const institutionId =
    user.institutionId ?? ensureOpenCohortInstitution(state).id;

  // Already seated in a rolling public room for this institution? Keep active seat & touch activity!
  const existingMem = state.memberships.find((m) => {
    if (m.userId !== userId) return false;
    const g = state.groups.find((grp) => grp.id === m.groupId);
    return Boolean(g?.isRollingPublicRoom && g.institutionId === institutionId);
  });
  if (existingMem) {
    existingMem.lastActiveAt = now.toISOString();
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedMembership(existingMem));
    }
    const group = state.groups.find((g) => g.id === existingMem.groupId)!;
    ensureRollingPublicRooms(state, institutionId, progress.projectNumber);
    return {
      group,
      membership: existingMem,
      assignedRole: existingMem.roleId,
      isNewJoin: false,
      room: summarizeRollingRoom(state, group),
    };
  }

  // Remove stale rolling memberships from a different institution if student switched campus/solo
  const prevRollingMems = state.memberships.filter((m) => {
    if (m.userId !== userId) return false;
    const g = state.groups.find((grp) => grp.id === m.groupId);
    return Boolean(g?.isRollingPublicRoom);
  });
  if (prevRollingMems.length > 0) {
    const removeIds = new Set(prevRollingMems.map((m) => m.id));
    state.memberships = state.memberships.filter((m) => !removeIds.has(m.id));
    for (const id of removeIds) {
      if (process.env.DATABASE_URL && !IS_TEST) {
        trackPgWrite(deleteNormalizedMembership(id));
      }
    }
  }

  const openRooms = ensureRollingPublicRooms(
    state,
    institutionId,
    progress.projectNumber
  ).sort((a, b) => {
    const sa = state.memberships.filter(
      (m) => m.groupId === a.id && m.phaseNumber === a.currentPhase
    ).length;
    const sb = state.memberships.filter(
      (m) => m.groupId === b.id && m.phaseNumber === b.currentPhase
    ).length;
    return sb - sa || (a.roomNumber ?? 0) - (b.roomNumber ?? 0);
  });

  const priorityList = TRACK_ROLE_PRIORITY[track] ?? TRACK_ROLE_PRIORITY.full_14_rotation;
  let chosenGroup: Group | null = null;
  let chosenRole: RoleId = priorityList[0];

  for (const candidate of openRooms) {
    const mems = state.memberships.filter(
      (m) => m.groupId === candidate.id && m.phaseNumber === candidate.currentPhase
    );
    const taken = new Set(mems.map((m) => m.roleId));
    const openPriorityRole = priorityList.find((r) => !taken.has(r));
    if (openPriorityRole && mems.length < (candidate.maxSeats || 14)) {
      chosenGroup = candidate;
      chosenRole = openPriorityRole;
      break;
    }
  }

  if (!chosenGroup) {
    const freshOpen = ensureRollingPublicRooms(state, institutionId, progress.projectNumber);
    chosenGroup = freshOpen[freshOpen.length - 1];
    chosenRole = priorityList[0];
  }

  const membership = joinGroupWithRole(chosenGroup.id, userId, chosenRole);
  membership.lastActiveAt = now.toISOString();
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedMembership(membership));
  }

  // Trigger overflow check so hitting 10/14 immediately spawns Room #(N+1)
  ensureRollingPublicRooms(state, institutionId, progress.projectNumber);

  // Sync starter role cleanly ONLY if the student has not completed any tasks yet
  const hasAnyDoneTask = progress.tasks.some((t) => !t.isWeekend && t.status === "completed");
  if (!hasAnyDoneTask && progress.completedSprintsCount === 0 && progress.completedProjectsCount === 0) {
    const resolvedPace = getEffectivePaceMode(progress.projectNumber, progress.paceMode);
    const syncedTasks = buildSprintDailyTasks(
      progress.projectNumber,
      progress.sprintNumber,
      chosenRole,
      resolvedPace
    );
    state.studentProgress[userId] = {
      ...progress,
      careerTrack: track,
      roleId: chosenRole,
      rolesExperienced: [chosenRole],
      tasks: syncedTasks,
      tasksByRole: { ...(progress.tasksByRole ?? {}), [chosenRole]: syncedTasks },
    };
    persistSingleStudentProgress(userId);
  }

  pushNotification(
    userId,
    `Joined ${chosenGroup.name}`,
    `Quick Matched into ${ROLE_CATALOG[chosenRole].name} seat (${chosenGroup.maxSeats}-slot Daily Room).`
  );
  user.projectSelected = true;
  user.roleSelected = true;
  persistSingleUser(user);
  persistStateIfLocal(state);

  return {
    group: chosenGroup,
    membership,
    assignedRole: chosenRole,
    isNewJoin: true,
    room: summarizeRollingRoom(state, chosenGroup),
  };
}

export function mergeStudentToActiveRoom(
  userId: string,
  now: Date = new Date()
): {
  merged: boolean;
  reason?: string;
  group: Group;
  room: RollingRoomSummary;
} {
  reclaimInactiveRoomSeats(now);
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.userType === "student");
  if (!user) throw new Error(`Student ${userId} not found`);

  const currentMem = state.memberships.find((m) => {
    if (m.userId !== userId) return false;
    const g = state.groups.find((grp) => grp.id === m.groupId);
    return Boolean(g?.isRollingPublicRoom);
  });
  if (!currentMem) {
    const matched = quickMatchStudentToRollingRoom(userId, user.careerTrack, now);
    return {
      merged: true,
      group: matched.group,
      room: matched.room,
    };
  }

  const currentGroup = state.groups.find((g) => g.id === currentMem.groupId)!;
  const currentSeats = state.memberships.filter(
    (m) => m.groupId === currentGroup.id && m.phaseNumber === currentGroup.currentPhase
  ).length;
  if (currentSeats >= LOW_POPULATION_MERGE_THRESHOLD) {
    return {
      merged: false,
      reason: "Your room already has 7+ active human teammates.",
      group: currentGroup,
      room: summarizeRollingRoom(state, currentGroup),
    };
  }

  const fullerTarget = state.groups
    .filter((g) => g.isRollingPublicRoom && g.id !== currentGroup.id && g.institutionId === currentGroup.institutionId)
    .map((g) => ({
      group: g,
      seats: state.memberships.filter(
        (m) => m.groupId === g.id && m.phaseNumber === g.currentPhase
      ).length,
    }))
    .filter((item) => item.seats > currentSeats && item.seats < (item.group.maxSeats || 14))
    .sort((a, b) => b.seats - a.seats)[0];

  if (!fullerTarget) {
    return {
      merged: false,
      reason: "No fuller open room is waiting right now — invite teammates or keep coding!",
      group: currentGroup,
      room: summarizeRollingRoom(state, currentGroup),
    };
  }

  state.memberships = state.memberships.filter((m) => m.id !== currentMem.id);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(deleteNormalizedMembership(currentMem.id));
  }

  const progress = getOrCreateStudentProgress(userId);
  const track = user.careerTrack ?? progress.careerTrack ?? "fullstack_backend";
  const priorityList = TRACK_ROLE_PRIORITY[track] ?? TRACK_ROLE_PRIORITY.full_14_rotation;
  const targetTaken = new Set(
    state.memberships
      .filter((m) => m.groupId === fullerTarget.group.id && m.phaseNumber === fullerTarget.group.currentPhase)
      .map((m) => m.roleId)
  );
  const bestRole = priorityList.find((r) => !targetTaken.has(r)) ?? "frontend";
  const joined = joinGroupWithRole(fullerTarget.group.id, userId, bestRole);
  joined.lastActiveAt = now.toISOString();
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedMembership(joined));
  }
  persistStateIfLocal(state);

  return {
    merged: true,
    group: fullerTarget.group,
    room: summarizeRollingRoom(state, fullerTarget.group),
  };
}

export function cheerRollingRoom(groupId: string, userId: string): Group {
  const state = getState();
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Room ${groupId} not found`);
  group.cheersCount = (group.cheersCount ?? 0) + 1;
  group.lastCheerAt = new Date().toISOString();
  const mem = state.memberships.find((m) => m.groupId === groupId && m.userId === userId);
  if (mem) {
    mem.lastActiveAt = group.lastCheerAt;
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedMembership(mem));
    }
  }
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedGroup(group));
  }
  persistStateIfLocal(state);
  return group;
}

export function createGroup(input: {
  name: string;
  mentorId: string;
  githubRepoUrl: string;
  institutionId?: string;
  isOpenTeam?: boolean;
  isRollingPublicRoom?: boolean;
  roomNumber?: number;
  batchDateIso?: string;
  projectNumber?: number;
}): { group: Group; activeSprint: Sprint } {
  const state = getState();
  const id = makeUniqueEntityId("group");
  const inviteCode = `SQD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  const squadIndex = state.groups.length;
  const track = PROJECT_TRACKS[squadIndex % PROJECT_TRACKS.length];

  const group: Group = {
    id,
    name: input.name || `Squad #${squadIndex + 1} · ${track.name}`,
    inviteCode,
    institutionId: input.institutionId ?? "inst-vit",
    mentorId: input.mentorId,
    githubRepoUrl:
      input.githubRepoUrl ||
      `https://github.com/roleloop-templates/${track.repoSlug}-${squadIndex + 1}`,
    isOpenTeam: input.isOpenTeam ?? false,
    currentPhase: 1,
    currentSprint: 1,
    minSeats: 14,
    maxSeats: 14,
    isRollingPublicRoom: input.isRollingPublicRoom,
    roomNumber: input.roomNumber,
    batchDateIso: input.batchDateIso,
    projectNumber: input.projectNumber,
    cheersCount: input.isRollingPublicRoom ? 0 : undefined,
  };

  const bp = getSprintBlueprint(1);
  const sprint: Sprint = {
    id: `sp-${id}-1`,
    groupId: id,
    phaseNumber: 1,
    sprintNumber: 1,
    status: "active",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    goal: bp.goal,
    retroNotes: [],
  };

  const { stories, subtasks } = instantiateSprintStories(sprint.id, bp);
  state.groups.push(group);
  state.sprints.push(sprint);
  state.stories.push(...stories);
  state.subtasks.push(...subtasks);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedGroup(group));
    trackPgWrite(upsertNormalizedSprint(sprint));
    for (const st of stories) trackPgWrite(upsertNormalizedStory(st));
    for (const sb of subtasks) trackPgWrite(upsertNormalizedSubtask(sb, sprint.id));
  }

  return { group, activeSprint: sprint };
}

export function selectStudentRoleAndJoinRoom(
  userId: string,
  roleId: RoleId,
  now: Date = new Date()
) {
  if (!(roleId in ROLE_CATALOG)) {
    throw new Error(`Invalid role "${roleId}"`);
  }
  reclaimInactiveRoomSeats(now);
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.userType === "student");
  if (!user) throw new Error(`Student ${userId} not found`);

  const progress = getOrCreateStudentProgress(userId);
  const institutionId =
    user.institutionId ?? ensureOpenCohortInstitution(state).id;

  const hasAnyDoneTask = progress.tasks.some(
    (t) => !t.isWeekend && t.status === "completed"
  );

  // If beginner hasn't completed tasks yet, release any unfilled rolling room seat before re-seating
  if (!hasAnyDoneTask && progress.completedSprintsCount === 0 && progress.completedProjectsCount === 0) {
    const oldRollingMems = state.memberships.filter((m) => {
      if (m.userId !== userId) return false;
      const g = state.groups.find((grp) => grp.id === m.groupId);
      return Boolean(g?.isRollingPublicRoom);
    });
    if (oldRollingMems.length > 0) {
      const removeIds = new Set(oldRollingMems.map((m) => m.id));
      state.memberships = state.memberships.filter((m) => !removeIds.has(m.id));
      for (const id of removeIds) {
        if (process.env.DATABASE_URL && !IS_TEST) {
          trackPgWrite(deleteNormalizedMembership(id));
        }
      }
    }
  }

  const openRooms = ensureRollingPublicRooms(
    state,
    institutionId,
    progress.projectNumber
  ).sort((a, b) => {
    const sa = state.memberships.filter(
      (m) => m.groupId === a.id && m.phaseNumber === a.currentPhase
    ).length;
    const sb = state.memberships.filter(
      (m) => m.groupId === b.id && m.phaseNumber === b.currentPhase
    ).length;
    return sb - sa || (a.roomNumber ?? 0) - (b.roomNumber ?? 0);
  });

  let chosenGroup: Group | null = null;
  for (const candidate of openRooms) {
    const mems = state.memberships.filter(
      (m) => m.groupId === candidate.id && m.phaseNumber === candidate.currentPhase
    );
    const taken = new Set(mems.map((m) => m.roleId));
    if (!taken.has(roleId) && mems.length < (candidate.maxSeats || 14)) {
      chosenGroup = candidate;
      break;
    }
  }

  if (!chosenGroup) {
    const nextRoomNum =
      Math.max(
        0,
        ...state.groups
          .filter((g) => g.institutionId === institutionId && g.isRollingPublicRoom)
          .map((g) => g.roomNumber ?? 1)
      ) + 1;
    const projTrack = getProjectTrack(progress.projectNumber);
    const { group } = createGroup({
      name: `Room #${nextRoomNum} · ${projTrack.name}`,
      mentorId: "mentor-1",
      institutionId,
      githubRepoUrl: `https://github.com/roleloop-templates/${projTrack.repoSlug}-room-${nextRoomNum}`,
      isOpenTeam: true,
      isRollingPublicRoom: true,
      roomNumber: nextRoomNum,
    });
    chosenGroup = group;
  }

  const membership = joinGroupWithRole(chosenGroup.id, userId, roleId);
  membership.lastActiveAt = now.toISOString();
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedMembership(membership));
  }

  ensureRollingPublicRooms(state, institutionId, progress.projectNumber);

  if (!hasAnyDoneTask && progress.completedSprintsCount === 0 && progress.completedProjectsCount === 0) {
    const resolvedPace = getEffectivePaceMode(progress.projectNumber, progress.paceMode);
    const syncedTasks = buildSprintDailyTasks(
      progress.projectNumber,
      progress.sprintNumber,
      roleId,
      resolvedPace,
      progress.preferredLanguage
    );
    state.studentProgress[userId] = {
      ...progress,
      roleId,
      rolesExperienced: [roleId],
      tasks: syncedTasks,
      tasksByRole: { ...(progress.tasksByRole ?? {}), [roleId]: syncedTasks },
    };
    persistSingleStudentProgress(userId);
  }

  user.projectSelected = true;
  user.roleSelected = true;
  persistSingleUser(user);
  pushNotification(
    userId,
    `Role Selected: ${ROLE_CATALOG[roleId].name}`,
    `You claimed the ${ROLE_CATALOG[roleId].name} seat inside ${chosenGroup.name}.`
  );
  persistStateIfLocal(state);

  return {
    group: chosenGroup,
    membership,
    assignedRole: roleId,
    room: summarizeRollingRoom(state, chosenGroup),
    workspace: getStudentDailyWorkspace(userId),
  };
}

export function joinGroupWithRole(
  groupId: string,
  userId: string,
  roleId: RoleId
): GroupMembership {
  const state = getState();
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Group ${groupId} not found`);

  const groupMemberships = state.memberships.filter((m) => m.groupId === groupId);
  const membership = assignRoleForPhase(
    groupMemberships,
    groupId,
    userId,
    roleId,
    group.currentPhase,
    group.maxSeats
  );
  state.memberships.push(membership);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedMembership(membership));
  }

  const memberUser = state.users.find((u) => u.id === userId && u.userType === "student");
  if (memberUser) {
    memberUser.roleSelected = true;
    persistSingleUser(memberUser);
    const prog = getOrCreateStudentProgress(userId);
    const hasDone = prog.tasks.some((t) => !t.isWeekend && t.status === "completed");
    if (!hasDone && prog.completedSprintsCount === 0 && prog.completedProjectsCount === 0 && prog.roleId !== roleId) {
      const resolvedPace = getEffectivePaceMode(prog.projectNumber, prog.paceMode);
      const syncedTasks = buildSprintDailyTasks(prog.projectNumber, prog.sprintNumber, roleId, resolvedPace);
      state.studentProgress[userId] = {
        ...prog,
        roleId,
        rolesExperienced: [roleId],
        tasks: syncedTasks,
        tasksByRole: { ...(prog.tasksByRole ?? {}), [roleId]: syncedTasks },
      };
      persistSingleStudentProgress(userId);
    }
  }

  // Assign unassigned subtasks in active sprint for this role
  const activeSprint = state.sprints.find(
    (s) => s.groupId === groupId && s.status === "active"
  );
  if (activeSprint) {
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedSprint(activeSprint));
    }
    const storyIds = new Set(
      state.stories.filter((st) => st.sprintId === activeSprint.id).map((s) => s.id)
    );
    state.subtasks = state.subtasks.map((sb) => {
      if (storyIds.has(sb.storyId) && sb.roleId === roleId && !sb.assigneeId) {
        const nextSub = { ...sb, assigneeId: userId };
        if (process.env.DATABASE_URL && !IS_TEST) {
          trackPgWrite(upsertNormalizedSubtask(nextSub, activeSprint.id));
        }
        return nextSub;
      }
      return sb;
    });
  }

  return membership;
}

function syncStoryStatus(storyId: string): void {
  const state = getState();
  const storySubtasks = state.subtasks.filter((s) => s.storyId === storyId);
  const nextStatus = computeStoryStatus(storySubtasks);
  let updatedStory: Story | undefined;
  state.stories = state.stories.map((st) => {
    if (st.id === storyId) {
      updatedStory = { ...st, status: nextStatus };
      return updatedStory;
    }
    return st;
  });
  if (updatedStory && process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedStory(updatedStory));
  }
}

export function submitSubtaskArtifact(
  subtaskId: string,
  artifactInput: Omit<SubtaskArtifact, "id" | "createdAt" | "subtaskId">
): {
  subtask: Subtask;
  artifact?: SubtaskArtifact;
  evaluation: EvaluationResult;
} {
  const state = getState();
  const existing = state.subtasks.find((s) => s.id === subtaskId);
  if (!existing) throw new Error(`Subtask ${subtaskId} not found`);

  const story = state.stories.find((st) => st.id === existing.storyId);
  const sprint = story
    ? state.sprints.find((sp) => sp.id === story.sprintId)
    : undefined;
  const group = sprint
    ? state.groups.find((g) => g.id === sprint.groupId)
    : undefined;

  const projectTrackId =
    PROJECT_TRACKS.find((t) => group?.name.includes(t.name))?.id ?? "shopfast";

  const evaluation = evaluateSubmission(
    existing,
    story ?? {
      id: existing.storyId,
      sprintId: "sp-1",
      storyKey: "TASK-1",
      title: existing.title,
      description: "",
      acceptanceCriteria: [],
      status: "in_sprint",
      priority: "P0",
    },
    projectTrackId,
    sprint?.sprintNumber ?? 1,
    artifactInput.payload,
    artifactInput.ciStatus
  );

  if (!evaluation.passed) {
    const keptInProgress: Subtask = { ...existing, status: "in_progress" };
    state.subtasks = state.subtasks.map((s) =>
      s.id === subtaskId ? keptInProgress : s
    );
    if (process.env.DATABASE_URL && !IS_TEST) {
      trackPgWrite(upsertNormalizedSubtask(keptInProgress, story?.sprintId ?? ""));
    }
    persistState(state);
    return { subtask: keptInProgress, evaluation };
  }

  const { subtask, artifact } = advanceSubtask(existing, {
    ...artifactInput,
    subtaskId,
  });

  state.subtasks = state.subtasks.map((s) => (s.id === subtaskId ? subtask : s));
  state.artifacts.push(artifact);
  syncStoryStatus(subtask.storyId);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedSubtask(subtask, story?.sprintId ?? ""));
    trackPgWrite(upsertNormalizedArtifact(artifact));
  }
  persistState(state);

  return { subtask, artifact, evaluation };
}

export function approveSubtaskPeerReview(
  subtaskId: string,
  reviewerUserId: string
): Subtask {
  const state = getState();
  const existing = state.subtasks.find((s) => s.id === subtaskId);
  if (!existing) throw new Error(`Subtask ${subtaskId} not found`);

  const updated = approvePeerReview(existing, reviewerUserId);
  const story = state.stories.find((st) => st.id === updated.storyId);
  state.subtasks = state.subtasks.map((s) => (s.id === subtaskId ? updated : s));
  syncStoryStatus(updated.storyId);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedSubtask(updated, story?.sprintId ?? ""));
  }
  persistState(state);
  return updated;
}

export function reportSubtaskBug(
  storyId: string,
  targetRole: "frontend" | "backend",
  reporterId: string,
  bugReport: { title: string; steps: string; expected: string; actual: string }
) {
  const state = getState();
  const story = state.stories.find((s) => s.id === storyId);
  if (!story) throw new Error(`Story ${storyId} not found`);

  const { subtasks, bugSubtask } = reportBugOnStory(
    story,
    state.subtasks,
    targetRole,
    bugReport,
    reporterId
  );
  state.subtasks = subtasks;
  syncStoryStatus(storyId);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedSubtask(bugSubtask, story.sprintId));
  }
  persistState(state);
  return { bugSubtask };
}

export function triggerSubtaskFallback(
  subtaskId: string,
  triggeredByUserId: string,
  actorRole: "scrum_master" | "mentor" | "quorum"
) {
  const state = getState();
  const existing = state.subtasks.find((s) => s.id === subtaskId);
  if (!existing) throw new Error(`Subtask ${subtaskId} not found`);

  const story = state.stories.find((st) => st.id === existing.storyId);
  const { subtask, artifact } = triggerFallbackUnblock(
    existing,
    triggeredByUserId,
    actorRole
  );
  state.subtasks = state.subtasks.map((s) => (s.id === subtaskId ? subtask : s));
  state.artifacts.push(artifact);
  syncStoryStatus(subtask.storyId);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedSubtask(subtask, story?.sprintId ?? ""));
    trackPgWrite(upsertNormalizedArtifact(artifact));
  }
  persistState(state);

  return { subtask, artifact };
}

export function updateSubtaskCiByPrUrl(
  prUrl: string,
  ciStatus: "passed" | "failed" | "pending"
): Subtask[] {
  const state = getState();
  const updated: Subtask[] = [];
  state.subtasks = state.subtasks.map((sb) => {
    if (sb.prUrl === prUrl) {
      const next = { ...sb, ciStatus };
      if (process.env.DATABASE_URL && !IS_TEST) {
        trackPgWrite(upsertNormalizedSubtask(next));
      }
      updated.push(next);
      return next;
    }
    return sb;
  });
  return updated;
}

export function addStandup(input: Omit<Standup, "id" | "createdAt">): Standup {
  const state = getState();
  const standup: Standup = {
    ...input,
    id: makeUniqueEntityId("std"),
    createdAt: new Date().toISOString(),
  };
  state.standups.push(standup);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedStandup(standup));
  }
  return standup;
}

export function findGroupByInviteCode(inviteCode: string): Group {
  const state = getState();
  const group = state.groups.find(
    (g) => g.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase()
  );
  if (!group) {
    throw new Error(`No squad found with invite code "${inviteCode}"`);
  }
  return group;
}

export function submitSprintDemo(
  groupId: string,
  demo: Omit<SprintDemo, "submittedAt">
): Sprint {
  const state = getState();
  const activeSprint = state.sprints.find(
    (s) => s.groupId === groupId && s.status === "active"
  );
  if (!activeSprint) throw new Error("No active sprint found");

  const updated: Sprint = {
    ...activeSprint,
    demo: {
      ...demo,
      submittedAt: new Date().toISOString(),
    },
  };
  state.sprints = state.sprints.map((s) => (s.id === updated.id ? updated : s));
  return updated;
}

export function addMentorFeedback(input: {
  subtaskId: string;
  mentorId: string;
  comment: string;
}): MentorFeedback {
  const state = getState();
  const mentor = state.users.find((u) => u.id === input.mentorId);
  const feedback: MentorFeedback = {
    id: makeUniqueEntityId("fb"),
    subtaskId: input.subtaskId,
    mentorId: input.mentorId,
    mentorName: mentor?.name ?? "Squad Mentor",
    comment: input.comment,
    createdAt: new Date().toISOString(),
  };
  state.feedbacks.push(feedback);
  return feedback;
}

export function closeActiveSprint(groupId: string) {
  const state = getState();
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Group ${groupId} not found`);

  const activeSprint = state.sprints.find(
    (s) => s.groupId === groupId && s.status === "active"
  );
  if (!activeSprint) throw new Error("No active sprint found");

  const nextSprintNumber = Math.min(100, activeSprint.sprintNumber + 1);
  const nextPhaseNumber = Math.ceil(nextSprintNumber / 10);
  const nextSprintId = `sp-${groupId}-${nextSprintNumber}`;

  const sprintStories = state.stories.filter((s) => s.sprintId === activeSprint.id);
  const { closedSprint, completedStories, carriedOverStories } =
    closeSprintWithCarryover(activeSprint, sprintStories, nextSprintId);

  const bp = getSprintBlueprint(nextSprintNumber);
  const nextSprint: Sprint = {
    id: nextSprintId,
    groupId,
    phaseNumber: nextPhaseNumber,
    sprintNumber: nextSprintNumber,
    status: "active",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    goal: bp.goal,
    retroNotes: [],
  };

  const { stories: newStories, subtasks: newSubtasks } = instantiateSprintStories(
    nextSprintId,
    bp
  );

  // Update state
  state.sprints = state.sprints
    .map((s) => (s.id === activeSprint.id ? closedSprint : s))
    .concat(nextSprint);

  const completedMap = new Map(completedStories.map((s) => [s.id, s]));
  const carriedMap = new Map(carriedOverStories.map((s) => [s.id, s]));
  state.stories = state.stories
    .map((s) => completedMap.get(s.id) ?? carriedMap.get(s.id) ?? s)
    .concat(newStories);
  state.subtasks.push(...newSubtasks);

  group.currentSprint = nextSprintNumber;
  group.currentPhase = nextPhaseNumber;

  return {
    closedSprint,
    nextSprint,
    completedCount: completedStories.length,
    carriedOverCount: carriedOverStories.length,
  };
}

function buildSamplePriyaStrictPortfolio(state: StoreState) {
  const sampleUser: User = {
    id: "sample-priya-strict",
    name: "Priya Sharma",
    email: "",
    userType: "student",
    githubUsername: "priya_strict",
    githubVerified: true,
    college: "VIT Vellore",
    institutionId: "inst-vit",
    department: "CSE",
    graduationYear: 2026,
    planTier: "pro",
    profileCompleted: true,
  };
  const primaryGroup = state.groups[0]
    ? [state.groups[0]]
    : [];
  const sampleSubtasks: Subtask[] = [
    {
      id: "sample-st-1",
      storyId: "sample-story-1",
      roleId: "backend",
      title: "Fix flash-sale reservation stock guard (HTTP 400/409)",
      assigneeId: "sample-priya-strict",
      status: "done",
      isFallbackSimulated: false,
      reworkCount: 0,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/41",
      ciStatus: "passed",
      peerReviewedBy: "mentor-1",
    },
    {
      id: "sample-st-2",
      storyId: "sample-story-1",
      roleId: "data_eng",
      title: "PostgreSQL SELECT FOR UPDATE & composite index tuning",
      assigneeId: "sample-priya-strict",
      status: "done",
      isFallbackSimulated: false,
      reworkCount: 0,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/42",
      ciStatus: "passed",
      peerReviewedBy: "mentor-1",
    },
    {
      id: "sample-st-3",
      storyId: "sample-story-1",
      roleId: "frontend",
      title: "Responsive 360px checkout error banner & double-submit lock",
      assigneeId: "sample-priya-strict",
      status: "done",
      isFallbackSimulated: false,
      reworkCount: 0,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/43",
      ciStatus: "passed",
      peerReviewedBy: "mentor-1",
    },
    {
      id: "sample-st-4",
      storyId: "sample-story-1",
      roleId: "security",
      title: "OWASP IDOR ownership guard across order & receipt endpoints",
      assigneeId: "sample-priya-strict",
      status: "done",
      isFallbackSimulated: false,
      reworkCount: 0,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/44",
      ciStatus: "passed",
      peerReviewedBy: "mentor-1",
    },
  ];
  const sampleDailyDeliverables = [
    {
      id: "sample-dd-1",
      title: "Enforce atomic reservation quantities (HTTP 400 on qty <= 0)",
      projectNumber: 1,
      sprintNumber: 1,
      calendarDay: 1,
      roleName: ROLE_CATALOG.backend.name,
      roleColor: ROLE_CATALOG.backend.color,
      status: "completed" as const,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/41",
      starSummary:
        "Eliminated flash-sale negative inventory race conditions by enforcing server-side qty bounds inside PostgreSQL transactions.",
    },
    {
      id: "sample-dd-2",
      title: "Add composite index idx_orders_user_status for P95 < 12ms",
      projectNumber: 1,
      sprintNumber: 1,
      calendarDay: 2,
      roleName: ROLE_CATALOG.data_eng.name,
      roleColor: ROLE_CATALOG.data_eng.color,
      status: "completed" as const,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/42",
      starSummary:
        "Reduced full-table order scan latency from 190ms to 8ms using a verified composite index.",
    },
    {
      id: "sample-dd-3",
      title: "Zero-overflow 360px mobile checkout error banner",
      projectNumber: 1,
      sprintNumber: 1,
      calendarDay: 3,
      roleName: ROLE_CATALOG.frontend.name,
      roleColor: ROLE_CATALOG.frontend.color,
      status: "completed" as const,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/43",
      starSummary:
        "Built accessible inline validation states and loading locks verified cleanly on 360px Android viewports.",
    },
    {
      id: "sample-dd-4",
      title: "Audit tenant isolation & prevent cross-student IDOR reads",
      projectNumber: 1,
      sprintNumber: 1,
      calendarDay: 4,
      roleName: ROLE_CATALOG.security.name,
      roleColor: ROLE_CATALOG.security.color,
      status: "completed" as const,
      prUrl: "https://github.com/roleloop-templates/shopfast-vit-1/pull/44",
      starSummary:
        "Added ownership verification tests closing IDOR leakage across sprint API endpoints.",
    },
  ];
  const sampleQualityReport: QualityGateReport = {
    status: "Passed",
    analyzedAt: "2026-12-07T09:00:00Z",
    linesOfCode: 418,
    securityGrade: "A",
    reliabilityGrade: "A",
    maintainabilityGrade: "A",
    securityIssues: 0,
    reliabilityBugs: 0,
    maintainabilitySmells: 0,
    severityCounts: {
      security: { h: 0, m: 0, l: 0 },
      reliability: { h: 0, m: 0, l: 0 },
      maintainability: { h: 0, m: 0, l: 0 },
    },
    securityHotspots: 0,
    acceptedIssues: 0,
    coveragePct: 94,
    linesToCover: 110,
    duplicationPct: 1.1,
    duplicationLines: 4,
    newIssuesCount: 0,
    fixedSinceLastRun: 4,
    issues: [],
    fileSummaries: [
      { path: "src/routes/checkout.ts", lines: 142, issues: 0, grade: "A" },
      { path: "migrations/012_atomic_reserve.sql", lines: 86, issues: 0, grade: "A" },
      { path: "src/components/CheckoutGuard.tsx", lines: 190, issues: 0, grade: "A" },
    ],
  };
  return {
    user: sampleUser,
    groups: primaryGroup,
    memberships: (["backend", "data_eng", "frontend", "security"] as RoleId[]).map((rId, idx) => ({
      id: `sample-mem-${idx + 1}`,
      groupId: primaryGroup[0]?.id ?? "group-alpha",
      userId: "sample-priya-strict",
      phaseNumber: 1,
      roleId: rId,
      joinedAt: "2026-12-01T09:00:00Z",
      roleName: ROLE_CATALOG[rId].name,
      roleColor: ROLE_CATALOG[rId].color,
    })),
    completedSubtasks: sampleSubtasks,
    dailyDeliverables: sampleDailyDeliverables,
    currentProjectNumber: 3,
    rolesCoveredCount: 4,
    artifacts: [],
    feedbacks: [
      {
        id: "sample-fb-1",
        subtaskId: "sample-st-1",
        mentorId: "mentor-1",
        mentorName: "Prof. Karthik Nair",
        comment:
          "Clean atomic row lock and clear edge-case validation tests — ready for production placement shortlist.",
        createdAt: "2026-12-07T10:30:00Z",
      },
    ],
    interviewScores: [
      {
        id: "sample-int-1",
        userId: "sample-priya-strict",
        projectNumber: 1,
        sprintNumber: 1,
        roleId: "backend",
        taskTitle: "Atomic Flash-Sale Reservation Lock (HTTP 400/409)",
        score: 94,
        feedback: ["Clear transaction isolation boundary", "Verified HTTP 400/409 edge responses"],
        createdAt: "2026-12-06T12:00:00Z",
      },
    ] satisfies InterviewScoreRecord[],
    interviewAverageScore: 94,
    oaPassedCount: 6,
    interviewBankStats: {
      independentSolves: 18,
      guidedPracticeSolves: 4,
      totalQuestions: INTERVIEW_BANK_60.length,
    },
    latestQualityReport: sampleQualityReport,
    masteredTopicIds: [
      "sql-01-select",
      "sql-04-indexes",
      "java-01-arrays",
      "sd-01-caching",
      "be-01-rest",
    ],
    bugFixSolvedIds: [],
    qualifierAttemptedCount: 2,
    qualifierQualifiedCount: 2,
    atsScore: computeVerifiedAtsScore({
      masteredTopicIds: [
        "sql-01-select",
        "sql-04-indexes",
        "java-01-arrays",
        "sd-01-caching",
        "be-01-rest",
      ],
      dailyDeliverablesCount: sampleDailyDeliverables.length,
      completedSubtasksCount: sampleSubtasks.length,
      rolesCoveredCount: 4,
      qualityPassed: true,
      oaPassedCount: 6,
      independentSolves: 18,
      interviewAverageScore: 94,
      qualifierAttemptedCount: 2,
      qualifierQualifiedCount: 2,
    }),
    reliabilityScore: 98,
    verificationHash: "PROOF-PRIYA98VIT",
  };
}

export function getPortfolioByUsername(githubUsername: string) {
  const state = getState();
  const needle = (githubUsername ?? "").trim().toLowerCase();
  const user = needle
    ? state.users.find((u) => (u.githubUsername ?? "").trim().toLowerCase() === needle)
    : undefined;
  if (!user) {
    if (needle === "priya_strict") {
      return buildSamplePriyaStrictPortfolio(state);
    }
    return null;
  }

  const memberships = state.memberships.filter((m) => m.userId === user.id);
  const userSubtasks = state.subtasks.filter((s) => s.assigneeId === user.id);
  const completedSubtasks = userSubtasks.filter((s) => s.status === "done");
  const fallbackCount = completedSubtasks.filter((s) => s.isFallbackSimulated).length;
  const realCount = completedSubtasks.length - fallbackCount;

  const userSubtaskIds = new Set(userSubtasks.map((s) => s.id));
  const feedbacks = state.feedbacks.filter((f) => userSubtaskIds.has(f.subtaskId));
  const groups = Array.from(
    new Set(memberships.map((m) => m.groupId))
  ).map((gId) => state.groups.find((g) => g.id === gId)).filter(Boolean) as Group[];

  const prog = state.studentProgress[user.id];
  const dailyDeliverables = (prog?.tasks ?? [])
    .filter(
      (t) =>
        !t.isWeekend &&
        !/^(saturday|sunday)\s+off$/i.test(t.title) &&
        (t.status === "completed" ||
          t.subItems.some((si) => si.status === "completed"))
    )
    .map((t) => {
      const coreItem = t.subItems[0];
      const starItem = t.subItems[3];
      return {
        id: t.id,
        title: t.title,
        projectNumber: t.projectNumber,
        sprintNumber: t.sprintNumber,
        calendarDay: t.calendarDay,
        roleName: ROLE_CATALOG[t.roleId].name,
        roleColor: ROLE_CATALOG[t.roleId].color,
        status: t.status,
        prUrl:
          typeof coreItem?.submittedPayload?.prUrl === "string" &&
          isSafeHttpsUrl(coreItem.submittedPayload.prUrl)
            ? coreItem.submittedPayload.prUrl
            : undefined,
        starSummary:
          typeof starItem?.submittedPayload?.notes === "string"
            ? starItem.submittedPayload.notes
            : undefined,
      };
    });

  const nonWeekendTasks = (prog?.tasks ?? []).filter((t) => !t.isWeekend);
  const missedCount = nonWeekendTasks.filter((t) => t.status === "missed").length;
  const oaPassedCount = (state.toolWorkspaces?.[user.id]?.oaResults ?? []).filter(
    (r) => r.passed === r.total
  ).length;
  const interviewBankStats = getInterviewBankStats(
    INTERVIEW_BANK_60,
    state.toolWorkspaces?.[user.id]?.interviewBankAttempts
  );
  const studentInterviews = (state.interviewScores ?? []).filter(
    (r) => r.userId === user.id
  );

  const reliabilityScore =
    completedSubtasks.length > 0
      ? Math.round((realCount / completedSubtasks.length) * 100)
      : dailyDeliverables.length > 0
        ? Math.round(
            (dailyDeliverables.length / Math.max(1, dailyDeliverables.length + missedCount)) * 100
          )
        : oaPassedCount > 0 ||
            interviewBankStats.independentSolves > 0 ||
            studentInterviews.length > 0
          ? 100
          : 0;

  const hashPayload = `${user.id}:${user.githubUsername}:${completedSubtasks.length}:${dailyDeliverables.length}:${memberships.length}`;
  const proofSecret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.DATA_ENCRYPTION_KEY?.trim() ||
    "roleloop-proof-hmac-dev";
  const verificationHash =
    "PROOF-" +
    crypto
      .createHmac("sha256", proofSecret)
      .update(hashPayload)
      .digest("hex")
      .slice(0, 16)
      .toUpperCase();

  const interviewAverageScore =
    studentInterviews.length === 0
      ? null
      : Math.round(
          studentInterviews.reduce((acc, r) => acc + r.score, 0) /
            studentInterviews.length
        );

  const publicUser = { ...user };
  delete (publicUser as Partial<User>).passwordHash;
  publicUser.email = "";

  const toolWs = state.toolWorkspaces?.[user.id];
  const masteredTopicIds = toolWs?.masteredTopicIds ?? [];
  const qualifierAttempts = Object.values(toolWs?.qualifierAttempts ?? {});
  const qualifierAttemptedCount = qualifierAttempts.length;
  const qualifierQualifiedCount = qualifierAttempts.filter((a) => a.qualified).length;
  const latestQualityReport = toolWs?.latestQualityReport ?? null;
  const atsScore = computeVerifiedAtsScore({
    masteredTopicIds,
    dailyDeliverablesCount: dailyDeliverables.length,
    completedSubtasksCount: completedSubtasks.length,
    rolesCoveredCount: prog ? Math.min(14, Math.max(1, prog.projectNumber)) : 1,
    qualityPassed: latestQualityReport?.status === "Passed",
    oaPassedCount,
    independentSolves: interviewBankStats.independentSolves,
    interviewAverageScore,
    qualifierAttemptedCount,
    qualifierQualifiedCount,
  });

  return {
    user: publicUser,
    groups,
    memberships: memberships.map((m) => ({
      ...m,
      roleName: ROLE_CATALOG[m.roleId].name,
      roleColor: ROLE_CATALOG[m.roleId].color,
    })),
    completedSubtasks,
    dailyDeliverables,
    currentProjectNumber: prog?.projectNumber ?? 1,
    rolesCoveredCount: prog ? Math.min(14, Math.max(1, prog.projectNumber)) : 1,
    artifacts: state.artifacts.filter((a) => a.submittedBy === user.id),
    feedbacks,
    interviewScores: studentInterviews,
    interviewAverageScore,
    oaPassedCount,
    interviewBankStats,
    latestQualityReport,
    masteredTopicIds,
    bugFixSolvedIds: toolWs?.bugFixSolvedIds ?? [],
    qualifierAttemptedCount,
    qualifierQualifiedCount,
    atsScore,
    reliabilityScore,
    verificationHash,
  };
}

export function resetStudentPasswordByInstitute(
  institutionId: string,
  studentId: string,
  newPassword: string
): void {
  const state = getState();
  const student = state.users.find(
    (u) =>
      u.id === studentId &&
      u.userType === "student" &&
      u.institutionId === institutionId
  );
  if (!student) {
    throw new Error("Student not found in this institution");
  }
  student.passwordHash = hashPassword(newPassword);
  clearFailedLogins(student.email);
  persistSingleUser(student);
  persistState(state);
}

export function resetInstitutePasswordByAdmin(
  institutionId: string,
  newPassword: string
): void {
  const state = getState();
  const inst = state.institutions.find((i) => i.id === institutionId);
  if (!inst) {
    throw new Error("Institution not found");
  }
  inst.adminPasswordHash = hashPassword(newPassword);
  clearFailedLogins(`inst:${inst.adminEmail}`);
  if (inst.code) {
    clearFailedLogins(`inst:${inst.code.toUpperCase()}:${inst.adminEmail.trim().toLowerCase()}`);
  }
  persistSingleInstitution(inst);
  persistState(state);
}

export function isReservedDemoEmail(_email: string): boolean {
  return false;
}

export function resetPasswordByVerifiedEmail(
  email: string,
  accountType: "student" | "institute",
  newPassword: string
): boolean {
  const state = getState();
  const cleanEmail = email.trim().toLowerCase();
  if (isReservedDemoEmail(cleanEmail)) return false;
  if (accountType === "student") {
    const student = state.users.find(
      (u) => u.userType === "student" && u.email.toLowerCase() === cleanEmail
    );
    if (!student) return false;
    student.passwordHash = hashPassword(newPassword);
    clearFailedLogins(student.email);
    persistSingleUser(student);
    persistState(state);
    return true;
  }
  const inst = state.institutions.find(
    (i) => i.adminEmail.toLowerCase() === cleanEmail
  );
  if (!inst) return false;
  inst.adminPasswordHash = hashPassword(newPassword);
  clearFailedLogins(`inst:${inst.adminEmail}`);
  if (inst.code) {
    clearFailedLogins(`inst:${inst.code.toUpperCase()}:${inst.adminEmail.trim().toLowerCase()}`);
  }
  persistSingleInstitution(inst);
  persistState(state);
  return true;
}

export function flagPasswordResetRequest(
  email: string,
  accountType: "student" | "institute"
): void {
  const state = getState();
  const cleanEmail = email.trim().toLowerCase();
  if (isReservedDemoEmail(cleanEmail)) return;
  if (accountType === "student") {
    const student = state.users.find(
      (u) => u.userType === "student" && u.email.toLowerCase() === cleanEmail
    );
    if (student) {
      const notif: AppNotification = {
        id: `notif-rst-${Date.now()}`,
        userId: student.id,
        title: "Faculty Feedback · Password Reset Requested",
        message: "Student requested a password reset on the login screen.",
        read: false,
        createdAt: new Date().toISOString(),
      };
      state.notifications.unshift(notif);
      persistSingleNotification(notif);
      persistState(state);
    }
  }
}

function computeStudentActivityStats(
  prog: StudentProgress | undefined,
  ws: StudentToolWorkspace | undefined
) {
  const shippedDaysCount = prog
    ? prog.tasks.filter((t) => t.status === "completed").length
    : 0;
  const codingSolvedCount = ws
    ? Object.values(ws.interviewBankAttempts ?? {}).filter(
        (a) => a?.solvedIndependently || (a?.solutionViewed && (a?.attemptsRun ?? 0) > 0)
      ).length
    : 0;
  const examsPassedCount = ws
    ? Object.values(ws.oaResults ?? {}).filter((o) => o?.passed).length
    : 0;
  const mocksQualifiedCount = ws
    ? Object.values(ws.qualifierAttempts ?? {}).filter((q) => q?.qualified).length
    : 0;
  const visualLessonsDone = ws && Array.isArray(ws.masteredTopicIds)
    ? ws.masteredTopicIds.length
    : 0;
  const rolesCoveredCount =
    prog && Array.isArray(prog.rolesExperienced) && prog.rolesExperienced.length > 0
      ? prog.rolesExperienced.length
      : 1;

  const stats = computeStudentStreakAndXp({
    shippedDaysCount,
    codingSolvedCount,
    examsPassedCount,
    mocksQualifiedCount,
    visualLessonsDone,
    rolesCoveredCount,
  });

  return { shippedDaysCount, stats };
}

export function getSuperAdminOverview() {
  const state = getState();
  const institutions = state.institutions.map((inst) => {
    const studentCount = state.users.filter(
      (u) =>
        u.userType === "student" &&
        (u.institutionId === inst.id || u.college === inst.name)
    ).length;
    const squadCount = state.groups.filter((g) => g.institutionId === inst.id).length;
    const safeInst = { ...inst };
    delete safeInst.adminPasswordHash;
    return {
      ...safeInst,
      seatLimit: inst.seatLimit ?? 500,
      planName: inst.planName ?? "Enterprise Campus",
      hasPassword: Boolean(inst.adminPasswordHash),
      studentCount,
      squadCount,
    };
  });

  const applications = (state.instituteApplications ?? []).map((app) => ({
    id: app.id,
    institutionName: app.institutionName,
    adminEmail: app.adminEmail,
    contactName: app.contactName,
    contactPhone: app.contactPhone,
    city: app.city,
    requestedSeats: app.requestedSeats,
    status: app.status,
    approvedCode: app.approvedCode,
    createdAt: app.createdAt,
  }));

  const customers = state.users
    .filter((u) => u.userType === "student")
    .map((u) => {
      const plan = getUserPlanStatus(u);
      const planCategory: "pro_active" | "free_trial" | "registered_pending" | "expired" =
        plan.hasProAccess
          ? "pro_active"
          : plan.planSelectionPending
            ? "registered_pending"
            : plan.proExpired || plan.trialExpired
              ? "expired"
              : "free_trial";
      const progress = state.studentProgress[u.id];
      const paymentSource: "Razorpay" | "Admin Grant" | "Campus" | "Free" =
        u.razorpayPaymentId && !u.razorpayPaymentId.startsWith("pay_admin")
          ? "Razorpay"
          : u.razorpayPaymentId?.startsWith("pay_admin")
            ? "Admin Grant"
            : u.institutionId &&
                u.institutionId !== "inst-open-cohort" &&
                u.institutionId !== "inst-ind"
              ? "Campus"
              : "Free";
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        githubUsername: u.githubUsername,
        planCategory,
        badgeLabel: plan.badgeLabel,
        hasProAccess: plan.hasProAccess,
        planTier: u.planTier ?? "free_trial",
        daysLeft: plan.proDaysLeft ?? (plan.hasProAccess ? undefined : plan.trialDaysLeft),
        proActivatedAt: u.proActivatedAt,
        proExpiresAt: plan.proExpiresAt ?? u.proExpiresAt,
        trialStartedAt: u.trialStartedAt,
        trialEndsAt: plan.trialEndsAt ?? u.trialEndsAt,
        emailVerified: Boolean(u.emailVerified),
        paymentSource,
        razorpayOrderId: u.razorpayOrderId,
        xp: computeStudentActivityStats(progress, state.toolWorkspaces?.[u.id]).stats.xp,
        completedDays: progress ? progress.tasks.filter((t) => t.status === "completed").length : 0,
        isDemoAccount: isReservedDemoEmail(u.email),
      };
    })
    .sort((a, b) => {
      const dateA = Date.parse(a.proActivatedAt || a.trialStartedAt || "") || 0;
      const dateB = Date.parse(b.proActivatedAt || b.trialStartedAt || "") || 0;
      return dateB - dateA;
    });

  const customerCounts = {
    total: customers.length,
    proActive: customers.filter((c) => c.planCategory === "pro_active").length,
    freeTrial: customers.filter((c) => c.planCategory === "free_trial").length,
    registeredPending: customers.filter((c) => c.planCategory === "registered_pending").length,
    expired: customers.filter((c) => c.planCategory === "expired").length,
  };

  return {
    totalInstitutions: institutions.length,
    totalStudents: customers.length,
    totalSquads: state.groups.length,
    pendingApplicationsCount: applications.filter((a) => a.status === "pending").length,
    customerCounts,
    customers,
    applications,
    institutions,
  };
}

export async function hydrateTrialIpsFromPostgres(): Promise<void> {
  if (IS_TEST || !process.env.DATABASE_URL) return;
  const ips = await loadTrialClaimedIpsFromPostgres();
  if (ips && ips.length > 0) {
    const state = getState();
    state.trialClaimedIps = Array.from(
      new Set([...(state.trialClaimedIps ?? []), ...ips])
    );
  }
}

export function hasIpClaimedFreeTrial(_clientIp?: string): boolean {
  return false;
}

export function getStudentPlanContext(userId?: string, _clientIp?: string) {
  const state = getState();
  const user = userId ? state.users.find((u) => u.id === userId) ?? null : null;
  const planStatus = { ...getUserPlanStatus(user) };
  return {
    authenticated: Boolean(user),
    planStatus,
    plans: PRICING_PLANS,
  };
}

export function getStudentAccessGateError(
  userId: string
): { status: 402; error: string; code: "PLAN_REQUIRED" | "TRIAL_EXPIRED" | "PRO_EXPIRED" } | null {
  const state = getState();
  const user = state.users.find((u) => u.id === userId);
  if (!user) return null;
  const plan = getUserPlanStatus(user);
  if (plan.planSelectionPending) {
    return {
      status: 402,
      code: "PLAN_REQUIRED",
      error: "Choose Free Starter (5 days, 1-time) or RoleLoop Pro at /pricing to continue.",
    };
  }
  if (plan.proExpired) {
    return {
      status: 402,
      code: "PRO_EXPIRED",
      error:
        "Your monthly RoleLoop Pro pass has ended. Renew RoleLoop Pro (₹199/mo) at /pricing to restore access.",
    };
  }
  if (plan.trialExpired) {
    return {
      status: 402,
      code: "TRIAL_EXPIRED",
      error:
        "Your 5-day Free Trial has ended. You are no longer eligible for ₹0 trial—upgrade to RoleLoop Pro (₹199/mo).",
    };
  }
  return null;
}

const DEFAULT_CAMPUS_EVENT_CODES = [
  "VIT-2026",
  "ROLELOOP-CAMPUS",
  "CAMPUS-LIVE",
  "PITCH-2026",
  "DEMO-2026",
];

export function isValidCampusEventCode(code?: string): boolean {
  const clean = (code ?? "").trim().toUpperCase();
  if (!clean) return false;
  const envCodes = (process.env.CAMPUS_DEMO_CODES ?? "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  if (DEFAULT_CAMPUS_EVENT_CODES.includes(clean) || envCodes.includes(clean)) {
    return true;
  }
  const state = getState();
  return state.institutions.some(
    (inst) => inst.code !== "OPEN-COHORT" && inst.code.toUpperCase() === clean
  );
}

export function activateStudentFreeTrial(
  userId: string,
  clientIp?: string,
  campusEventCode?: string
): User {
  const state = getState();
  const user = state.users.find((u) => u.id === userId && u.userType === "student");
  if (!user) {
    throw new Error("Authenticated student account required to start Free Trial.");
  }
  const plan = getUserPlanStatus(user);
  if (plan.hasProAccess && plan.tier === "pro") {
    throw new Error("Your account already has active Pro or Campus access.");
  }
  if (plan.freeTrialUsed || plan.trialExpired || !plan.eligibleForFreeTrial) {
    throw new Error(
      "You have already used your one-time 5-day Free Trial and are not eligible for ₹0 again. Purchase RoleLoop Pro (₹199/mo)."
    );
  }
  const trimmedCampusCode = (campusEventCode ?? "").trim();
  const campusExempt = isValidCampusEventCode(trimmedCampusCode);
  if (trimmedCampusCode && !campusExempt) {
    throw new Error(
      `Campus Event Code "${trimmedCampusCode}" was not recognized. Ask your coordinator or leave blank.`
    );
  }

  const nowIso = new Date().toISOString();
  user.planTier = "free_trial";
  user.planSelectionPending = false;
  user.freeTrialUsed = true;
  user.trialStartedAt = nowIso;
  user.trialEndsAt = new Date(
    Date.now() + FREE_STARTER_TRIAL_DAYS * 86_400_000
  ).toISOString();

  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
  pushNotification(
    user.id,
    "5-Day Free Starter Activated",
    campusExempt
      ? `Campus Event Code ${trimmedCampusCode.toUpperCase()} verified! Track 1 Visual Lessons + Project 1 (Days 1–5) are unlocked.`
      : "Track 1 Visual Lessons + Project 1 (Days 1–5) are unlocked. Upgrade to RoleLoop Pro (₹199/mo) anytime for all 18 tracks & 125 projects."
  );
  persistStateIfLocal(state);
  return user;
}

export function syncCommittedProSubscription(input: {
  user: User;
  paymentId: string;
  durationDays: number;
}): User {
  const state = getState();
  const idx = state.users.findIndex((u) => u.id === input.user.id);
  if (idx >= 0) {
    state.users[idx] = input.user;
  } else {
    state.users.push(input.user);
  }
  const cleanPaymentId = sanitizeText(input.paymentId, 80);
  if (cleanPaymentId) {
    const processed = state.processedPaymentIds ?? [];
    if (!processed.includes(cleanPaymentId)) {
      state.processedPaymentIds = [...processed.slice(-400), cleanPaymentId];
    }
  }
  const safeDurationDays =
    input.durationDays === 365 ? 365 : input.durationDays === 90 ? 90 : PRO_MONTHLY_DURATION_DAYS;
  pushNotification(
    input.user.id,
    safeDurationDays >= 365
      ? "RoleLoop 1-Year Pro Pass Activated ✓"
      : safeDurationDays >= 90
        ? "RoleLoop 3-Month Placement Sprint Activated ✓"
        : "RoleLoop Pro Activated (₹199/mo) ✓",
    "All 125 Projects & AI Live Labs, 14 Roles, 582 Visual Lessons across 18 Tracks (+ 142 Additional AI Academy Lessons), 360 Coding Arena Qs, Company Tools Lab & 40 Coding Exams are now unlocked!"
  );
  persistStateIfLocal(state);
  return input.user;
}

export function activateStudentProSubscription(input: {
  userId?: string;
  email?: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  durationDays?: number;
}): User {
  const state = getState();
  const cleanEmail = (input.email ?? "").trim().toLowerCase();
  const user =
    (input.userId
      ? state.users.find((u) => u.id === input.userId && u.userType === "student")
      : undefined) ??
    (cleanEmail
      ? state.users.find(
          (u) => u.email.trim().toLowerCase() === cleanEmail && u.userType === "student"
        )
      : undefined);
  if (!user) {
    throw new Error("Authenticated student account not found for Pro activation.");
  }

  const cleanOrderId = sanitizeText(input.razorpayOrderId, 80);
  const cleanPaymentId = sanitizeText(input.razorpayPaymentId, 80);
  const processed = state.processedPaymentIds ?? [];

  if (cleanPaymentId) {
    const claimedByOther = state.users.find(
      (u) =>
        u.id !== user.id &&
        (u.razorpayPaymentId === cleanPaymentId ||
          (cleanOrderId &&
            cleanOrderId !== "webhook-order" &&
            u.razorpayOrderId === cleanOrderId))
    );
    if (
      claimedByOther ||
      (processed.includes(cleanPaymentId) && user.razorpayPaymentId !== cleanPaymentId)
    ) {
      throw new Error(
        "Payment replay detected: this Razorpay payment ID has already been claimed by another account."
      );
    }
    // Same-user duplicate payment replay: return current account idempotently without extending expiry.
    if (processed.includes(cleanPaymentId) && user.razorpayPaymentId === cleanPaymentId) {
      return user;
    }
    state.processedPaymentIds = [...processed.slice(-400), cleanPaymentId];
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const prevEndMs = user.proExpiresAt ? Date.parse(user.proExpiresAt) : NaN;
  const baseMs = Number.isFinite(prevEndMs) && prevEndMs > nowMs ? prevEndMs : nowMs;
  const safeDurationDays =
    input.durationDays === 365 ? 365 : input.durationDays === 90 ? 90 : PRO_MONTHLY_DURATION_DAYS;
  const nextExpiresIso = new Date(
    baseMs + safeDurationDays * 86_400_000
  ).toISOString();

  user.planTier = "pro";
  user.planSelectionPending = false;
  user.proActivatedAt = nowIso;
  user.proExpiresAt = nextExpiresIso;
  user.razorpayOrderId = cleanOrderId;
  user.razorpayPaymentId = cleanPaymentId;

  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
  pushNotification(
    user.id,
    safeDurationDays >= 365
      ? "RoleLoop 1-Year Pro Pass Activated ✓"
      : safeDurationDays >= 90
        ? "RoleLoop 3-Month Placement Sprint Activated ✓"
        : "RoleLoop Pro Activated (₹199/mo) ✓",
    "All 125 Projects & AI Live Labs, 14 Roles, 582 Visual Lessons across 18 Tracks (+ 142 Additional AI Academy Lessons), 360 Coding Arena Qs, Company Tools Lab & 40 Coding Exams are now unlocked!"
  );
  persistStateIfLocal(state);
  return user;
}

export function createCommercialInstitution(input: {
  name: string;
  code: string;
  adminEmail: string;
  city: string;
  seatLimit?: number;
  planName?: string;
  adminPassword?: string;
  contactName?: string;
  contactPhone?: string;
}): Institution {
  const state = getState();
  const cleanCode = input.code.trim().toUpperCase();
  if (!input.name.trim() || !cleanCode || !input.adminEmail.includes("@")) {
    throw new Error("Valid institution name, code, and admin email are required");
  }
  const exists = state.institutions.some(
    (i) => i.code.toUpperCase() === cleanCode
  );
  if (exists) {
    throw new Error(`Institution code "${cleanCode}" already exists`);
  }

  const inst: Institution = {
    id: makeUniqueEntityId("inst"),
    name: input.name.trim(),
    code: cleanCode,
    adminEmail: input.adminEmail.trim().toLowerCase(),
    city: input.city.trim() || "India",
    seatLimit: Math.max(10, Number(input.seatLimit) || 500),
    planName: input.planName?.trim() || "Commercial Campus License",
    adminPasswordHash: input.adminPassword
      ? hashPassword(input.adminPassword)
      : undefined,
    contactName: input.contactName?.trim(),
    contactPhone: input.contactPhone?.trim(),
  };
  state.institutions.push(inst);
  persistState(state);
  return inst;
}

export function updateInstituteProfile(
  institutionId: string,
  patch: {
    programType?: "btech" | "degree" | "both";
    offeredCourses?: string[];
    contactName?: string;
    contactPhone?: string;
    designation?: string;
    affiliation?: string;
    city?: string;
  }
): Institution {
  const state = getState();
  const institution = state.institutions.find(
    (i) => i.id === institutionId || i.code === institutionId
  );
  if (!institution) throw new Error(`Institution ${institutionId} not found`);

  if (patch.programType && ["btech", "degree", "both"].includes(patch.programType)) {
    institution.programType = patch.programType;
  }
  if (Array.isArray(patch.offeredCourses)) {
    const cleaned = patch.offeredCourses
      .map((c) => sanitizeText(String(c), 48))
      .filter(Boolean)
      .slice(0, 20);
    if (cleaned.length > 0) {
      institution.offeredCourses = cleaned;
    }
  }
  if (typeof patch.contactName === "string" && patch.contactName.trim()) {
    institution.contactName = sanitizeText(patch.contactName, 80);
  }
  if (typeof patch.contactPhone === "string" && patch.contactPhone.trim()) {
    institution.contactPhone = sanitizeText(patch.contactPhone, 30);
  }
  if (typeof patch.designation === "string" && patch.designation.trim()) {
    institution.designation = sanitizeText(patch.designation, 80);
  }
  if (typeof patch.affiliation === "string") {
    institution.affiliation = sanitizeText(patch.affiliation, 100);
  }
  if (typeof patch.city === "string" && patch.city.trim()) {
    institution.city = sanitizeText(patch.city, 80);
  }
  persistSingleInstitution(institution);
  persistState(state);
  return stripInstitutionSecrets(institution);
}

export function submitInstituteApplication(input: {
  institutionName: string;
  adminEmail: string;
  contactName: string;
  contactPhone: string;
  designation?: string;
  affiliation?: string;
  programType?: "btech" | "degree" | "both";
  offeredCourses?: string[];
  city: string;
  requestedSeats?: number;
  password: string;
}): Omit<InstituteApplication, "adminPasswordHash"> {
  const state = getState();
  if (!state.instituteApplications) {
    state.instituteApplications = [];
  }
  const cleanEmail = input.adminEmail.trim().toLowerCase();
  if (!input.institutionName.trim() || !isValidEmailAddress(cleanEmail)) {
    throw new Error("Institution name and official email are required");
  }
  const existingPending = state.instituteApplications.find(
    (a) => a.adminEmail.toLowerCase() === cleanEmail && a.status === "pending"
  );
  if (existingPending) {
    throw new Error(
      "An application with this email is already pending review."
    );
  }

  const programType: "btech" | "degree" | "both" =
    input.programType === "degree" || input.programType === "both"
      ? input.programType
      : "btech";
  const offeredCourses =
    Array.isArray(input.offeredCourses) && input.offeredCourses.length > 0
      ? input.offeredCourses.map((c) => sanitizeText(String(c), 48)).filter(Boolean).slice(0, 20)
      : programType === "degree"
        ? ["BCA", "B.Sc Computer Science", "B.Com Computers"]
        : programType === "both"
          ? ["CSE", "AI & ML (CSM)", "EEE", "BCA", "B.Sc Computer Science", "B.Com Computers"]
          : ["CSE", "AI & ML (CSM)", "EEE", "ECE", "IT"];

  const app: InstituteApplication = {
    id: makeUniqueEntityId("app"),
    institutionName: sanitizeText(input.institutionName, 120),
    adminEmail: cleanEmail,
    contactName: sanitizeText(input.contactName, 80) || "Placement Cell",
    contactPhone: sanitizeText(input.contactPhone, 30) || "N/A",
    designation: sanitizeText(input.designation ?? "Training & Placement Officer (TPO)", 80),
    affiliation: sanitizeText(input.affiliation ?? "", 100),
    programType,
    offeredCourses,
    city: sanitizeText(input.city, 80) || "India",
    requestedSeats: Math.max(14, Math.min(10000, Number(input.requestedSeats) || 100)),
    adminPasswordHash: hashPassword(input.password),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  state.instituteApplications.unshift(app);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(
      upsertInstituteApplicationsToPostgres(
        state.instituteApplications as unknown as Array<Record<string, unknown>>
      )
    );
  }
  persistStateIfLocal(state);

  const safe = { ...app };
  delete (safe as Partial<InstituteApplication>).adminPasswordHash;
  return safe;
}

export function approveInstituteApplication(input: {
  applicationId: string;
  code: string;
  seatLimit?: number;
  planName?: string;
}): Institution {
  const state = getState();
  const app = (state.instituteApplications ?? []).find(
    (a) => a.id === input.applicationId
  );
  if (!app) throw new Error("Application not found");
  if (app.status === "approved") {
    throw new Error("Application is already approved");
  }

  const cleanCode = input.code.trim().toUpperCase();
  if (!cleanCode) throw new Error("Institution code is required");
  if (state.institutions.some((i) => i.code.toUpperCase() === cleanCode)) {
    throw new Error(`Institution code "${cleanCode}" is already in use`);
  }

  const inst: Institution = {
    id: makeUniqueEntityId("inst"),
    name: app.institutionName,
    code: cleanCode,
    adminEmail: app.adminEmail,
    city: app.city,
    seatLimit: Math.max(14, Number(input.seatLimit) || app.requestedSeats || 14),
    planName: input.planName?.trim() || "Approved Campus Pilot",
    adminPasswordHash: app.adminPasswordHash,
    contactName: app.contactName,
    contactPhone: app.contactPhone,
    designation: app.designation,
    affiliation: app.affiliation,
    programType: app.programType ?? "btech",
    offeredCourses: app.offeredCourses,
  };

  state.institutions.push(inst);
  app.status = "approved";
  app.approvedCode = cleanCode;
  persistState(state);
  return inst;
}

export function rejectInstituteApplication(applicationId: string): void {
  const state = getState();
  const app = (state.instituteApplications ?? []).find(
    (a) => a.id === applicationId
  );
  if (!app) throw new Error("Application not found");
  app.status = "rejected";
  persistState(state);
}

export interface RecruiterShortlistCandidate {
  name: string;
  githubUsername: string;
  graduationYear: number;
  roleId: RoleId;
  roleName: string;
  roleColor: Institution["city"] extends string ? typeof ROLE_CATALOG[RoleId]["color"] : never;
  projectNumber: number;
  rolesCovered: number;
  completedTasksCount: number;
  reliabilityScore: number;
  independentInterviewSolves?: number;
  guidedInterviewPractice?: number;
  qualityStatus?: "Pending Review" | "Passed" | "Failed";
  qualityGrade?: string;
  qualityCoveragePct?: number;
}

export function getRecruiterShortlistByCode(code: string): {
  institutionId: string;
  institutionName: string;
  institutionCode: string;
  city: string;
  candidates: RecruiterShortlistCandidate[];
  liveRoomsSummary: {
    openRoomsCount: number;
    inMatchCount: number;
    activeHumansTotal: number;
    totalRoomsCount: number;
  };
} | null {
  const state = getState();
  const cleanCode = code.trim().toUpperCase();
  const inst = state.institutions.find(
    (i) => i.code.toUpperCase() === cleanCode
  );
  if (!inst) return null;

  const students = state.users.filter(
    (u) =>
      u.userType === "student" &&
      !u.isSandboxTester &&
      (u.institutionId === inst.id || u.college === inst.name)
  );

  const candidates: RecruiterShortlistCandidate[] = students.map((u) => {
    const prog = state.studentProgress[u.id];
    const projectNumber = prog?.projectNumber ?? 1;
    const roleId = prog?.roleId ?? "backend";
    const rolesCovered = Math.min(14, Math.max(1, projectNumber));
    const completedTasksCount = prog
      ? prog.tasks.filter(
          (t) => !t.isWeekend && !/^(saturday|sunday)\s+off$/i.test(t.title) && t.status === "completed"
        ).length
      : 0;
    const missedCount = prog
      ? getVisibleDailyState(prog).missedTasks.length
      : 0;
    const bankStats = getInterviewBankStats(
      INTERVIEW_BANK_60,
      state.toolWorkspaces?.[u.id]?.interviewBankAttempts
    );
    const qualityRep = state.toolWorkspaces?.[u.id]?.latestQualityReport;
    const reliabilityScore = Math.max(
      70,
      Math.min(100, 100 - missedCount * 5)
    );

    return {
      name: u.name,
      githubUsername: u.githubUsername,
      graduationYear: u.graduationYear,
      roleId,
      roleName: ROLE_CATALOG[roleId].name,
      roleColor: ROLE_CATALOG[roleId].color,
      projectNumber,
      rolesCovered,
      completedTasksCount,
      reliabilityScore,
      independentInterviewSolves: bankStats.independentSolves,
      guidedInterviewPractice: bankStats.guidedPracticeSolves,
      qualityStatus: qualityRep?.status,
      qualityGrade: qualityRep?.securityGrade,
      qualityCoveragePct: qualityRep?.coveragePct,
    };
  });

  candidates.sort(
    (a, b) =>
      b.projectNumber - a.projectNumber ||
      b.completedTasksCount - a.completedTasksCount ||
      b.reliabilityScore - a.reliabilityScore
  );

  const dir = getRollingRoomsDirectory(inst.id);
  return {
    institutionId: inst.id,
    institutionName: inst.name,
    institutionCode: inst.code,
    city: inst.city,
    candidates,
    liveRoomsSummary: {
      openRoomsCount: dir.openRooms.length,
      inMatchCount: dir.inMatchCount,
      activeHumansTotal: dir.activeHumansTotal,
      totalRoomsCount: dir.totalRoomsCount,
    },
  };
}

export function persistSingleStudentProgress(userId: string): void {
  const state = getState();
  const prog = state.studentProgress[userId];
  if (prog) {
    recordScopedPgWrite("sf_student_progress", userId);
  }
  if (prog && process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(saveStudentProgressRow(userId, prog));
  }
}

export function listSquadMessages(channelKey: string): SquadMessage[] {
  const state = getState();
  return (state.squadMessages ?? []).filter((m) => m.channelKey === channelKey);
}

export function postSquadMessage(input: {
  channelKey: string;
  userId: string;
  senderName: string;
  roleBadge: string;
  badgeColor?: SquadMessage["badgeColor"];
  text: string;
  isAutoReply?: boolean;
}): SquadMessage {
  const state = getState();
  if (!state.squadMessages) state.squadMessages = [];
  const msg: SquadMessage = {
    id: makeUniqueEntityId("msg"),
    channelKey: input.channelKey,
    userId: input.userId,
    senderName: input.senderName,
    roleBadge: input.roleBadge,
    badgeColor: input.badgeColor ?? "mint",
    text: input.text,
    createdAt: new Date().toISOString(),
    isAutoReply: input.isAutoReply,
  };
  state.squadMessages.push(msg);
  if (state.squadMessages.length > 1000) {
    state.squadMessages = state.squadMessages.slice(-1000);
  }
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedSquadMessage(msg));
  }
  persistState(state);
  return msg;
}

export function getStudentToolWorkspace(userId: string): StudentToolWorkspace {
  const state = getState();
  if (!state.toolWorkspaces) state.toolWorkspaces = {};
  return (
    state.toolWorkspaces[userId] ?? {
      userId,
      updatedAt: new Date().toISOString(),
    }
  );
}

export function saveStudentToolWorkspace(
  userId: string,
  patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>
): StudentToolWorkspace {
  const state = getState();
  if (!state.toolWorkspaces) state.toolWorkspaces = {};
  const existing = getStudentToolWorkspace(userId);
  const next: StudentToolWorkspace = {
    ...existing,
    ...patch,
    userId,
    updatedAt: new Date().toISOString(),
  };
  state.toolWorkspaces[userId] = next;
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedToolWorkspace(next));
  }
  persistStateIfLocal(state);
  return next;
}

export function saveStudentProjectRepoSnapshot(
  userId: string,
  input: {
    projectNumber: number;
    sprintNumber: number;
    roleId: RoleId;
    files: ProjectRepoFile[];
    qualityReport?: QualityGateReport;
    processStages?: ProcessStageState[];
    auditLog?: ProcessAuditEntry[];
  }
): ProjectRepoSnapshot {
  const existingWs = getStudentToolWorkspace(userId);
  const existingRepos = existingWs.projectRepos ?? {};
  const key = String(input.projectNumber);
  const prevSnap = existingRepos[key];
  const mergedAudit = (input.auditLog ?? prevSnap?.auditLog ?? []).slice(0, 40);
  const snapshot: ProjectRepoSnapshot = {
    projectNumber: input.projectNumber,
    sprintNumber: input.sprintNumber,
    roleId: input.roleId,
    files: input.files.slice(0, 16),
    updatedAt: new Date().toISOString(),
    qualityReport: input.qualityReport ?? prevSnap?.qualityReport,
    processStages: input.processStages ?? prevSnap?.processStages,
    auditLog: mergedAudit,
  };
  saveStudentToolWorkspace(userId, {
    projectRepos: {
      ...existingRepos,
      [key]: snapshot,
    },
    ...(snapshot.qualityReport ? { latestQualityReport: snapshot.qualityReport } : {}),
  });
  return snapshot;
}

export function appendStudentSqlStatements(userId: string, newSql: string[]): string[] {
  if (newSql.length === 0) return getStudentToolWorkspace(userId).sqlStatements ?? [];
  const existing = getStudentToolWorkspace(userId);
  const combined = [...(existing.sqlStatements ?? []), ...newSql];
  // Always keep DDL schema statements (CREATE TABLE/INDEX) so user tables survive >50 inserts
  const ddl = combined.filter((s) => /^\s*CREATE\s+(?:TABLE|INDEX)\b/i.test(s)).slice(-20);
  const dml = combined.filter((s) => !/^\s*CREATE\s+(?:TABLE|INDEX)\b/i.test(s));
  const keepDml = Math.max(10, 50 - ddl.length);
  const statements = [...ddl, ...dml.slice(-keepDml)];
  saveStudentToolWorkspace(userId, { sqlStatements: statements });
  return statements;
}

export function appendStudentSqlStatement(userId: string, sql: string): string[] {
  return appendStudentSqlStatements(userId, [sql]);
}

export function resetStudentSqlSandbox(userId: string): void {
  saveStudentToolWorkspace(userId, { sqlStatements: [] });
}

export function saveMockInterviewScore(input: {
  userId: string;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  taskTitle: string;
  score: number;
  feedback: string[];
}): InterviewScoreRecord {
  const state = getState();
  if (!state.interviewScores) state.interviewScores = [];
  const rec: InterviewScoreRecord = {
    id: makeUniqueEntityId("int"),
    userId: input.userId,
    projectNumber: input.projectNumber,
    sprintNumber: input.sprintNumber,
    roleId: input.roleId,
    taskTitle: input.taskTitle,
    score: input.score,
    feedback: input.feedback,
    createdAt: new Date().toISOString(),
  };
  state.interviewScores.unshift(rec);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedInterviewScore(rec));
  }
  pushNotification(
    input.userId,
    `Mock Interview Graded (${input.score}%)`,
    `Project ${input.projectNumber} (${ROLE_CATALOG[input.roleId].name}) score saved to your Proof Portfolio.`
  );
  persistState(state);
  return rec;
}

export function listStudentInterviewScores(userId: string): InterviewScoreRecord[] {
  const state = getState();
  return (state.interviewScores ?? []).filter((r) => r.userId === userId);
}

export function createInterviewRequest(input: {
  institutionCode: string;
  studentUsername: string;
  recruiterName: string;
  recruiterEmail: string;
  companyName: string;
  message: string;
}): { request: InterviewRequest; student: User; institution: Institution } {
  const state = getState();
  const cleanCode = input.institutionCode.trim().toUpperCase();
  const inst = state.institutions.find((i) => i.code.toUpperCase() === cleanCode);
  if (!inst) throw new Error("Institution not found");

  const student = state.users.find(
    (u) =>
      u.githubUsername.toLowerCase() === input.studentUsername.trim().toLowerCase() &&
      u.userType === "student" &&
      (u.institutionId === inst.id || u.college === inst.name)
  );
  if (!student) throw new Error("Candidate not found in this campus shortlist");

  if (!state.interviewRequests) state.interviewRequests = [];
  const reqRecord: InterviewRequest = {
    id: makeUniqueEntityId("ireq"),
    institutionCode: inst.code,
    studentUsername: student.githubUsername,
    studentUserId: student.id,
    recruiterName: input.recruiterName,
    recruiterEmail: input.recruiterEmail,
    companyName: input.companyName,
    message: input.message,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  state.interviewRequests.unshift(reqRecord);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedInterviewRequest(reqRecord));
  }
  pushNotification(
    student.id,
    `Interview Request from ${input.companyName}`,
    `${input.recruiterName} (${input.recruiterEmail}) requested an interview: "${input.message.slice(0, 120)}"`
  );
  persistState(state);
  return { request: reqRecord, student, institution: inst };
}

export function updateInterviewRequestStatus(input: {
  requestId: string;
  institutionId: string;
  status: InterviewRequest["status"];
}): InterviewRequest {
  const state = getState();
  const inst = state.institutions.find((i) => i.id === input.institutionId);
  if (!inst) throw new Error("Institution not found");
  const req = (state.interviewRequests ?? []).find(
    (r) =>
      r.id === input.requestId &&
      r.institutionCode.toUpperCase() === inst.code.toUpperCase()
  );
  if (!req) throw new Error("Interview request not found");
  req.status = input.status;
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedInterviewRequest(req));
  }
  persistState(state);
  return req;
}

export function getPrimaryGroupIdForStudent(userId: string): string {
  const state = getState();
  const mem = state.memberships.find((m) => m.userId === userId);
  return mem?.groupId ?? "open-cohort";
}

export function listInterviewRequestsForInstitution(institutionId: string): InterviewRequest[] {
  const state = getState();
  const inst = state.institutions.find((i) => i.id === institutionId);
  if (!inst) return [];
  return (state.interviewRequests ?? []).filter(
    (r) => r.institutionCode.toUpperCase() === inst.code.toUpperCase()
  );
}

export function loginExistingOAuthStudent(input: {
  provider: "google" | "github";
  oauthId: string;
  email: string;
  name?: string;
  githubUsername?: string;
  emailVerified?: boolean;
}): User | null {
  const state = getState();
  const cleanEmail = input.email.trim().toLowerCase();
  if (isReservedDemoEmail(cleanEmail)) {
    return null;
  }
  const existing = state.users.find(
    (u) =>
      u.userType === "student" &&
      !u.isSandboxTester &&
      ((input.provider === "google" && u.googleOAuthId === input.oauthId) ||
        (input.provider === "github" && u.githubOAuthId === input.oauthId) ||
        (input.emailVerified && u.email.toLowerCase() === cleanEmail))
  );
  if (!existing) {
    return null;
  }
  return upsertOAuthStudent({
    ...input,
    name: input.name ?? existing.name,
  });
}

export function upsertOAuthStudent(input: {
  provider: "google" | "github";
  oauthId: string;
  email: string;
  name: string;
  githubUsername?: string;
  emailVerified?: boolean;
}): User {
  const state = getState();
  const cleanEmail = input.email.trim().toLowerCase();
  if (isReservedDemoEmail(cleanEmail)) {
    throw new Error("Reserved demo account cannot be modified via OAuth.");
  }
  const existing = state.users.find(
    (u) =>
      u.userType === "student" &&
      !u.isSandboxTester &&
      ((input.provider === "google" && u.googleOAuthId === input.oauthId) ||
        (input.provider === "github" && u.githubOAuthId === input.oauthId) ||
        (input.emailVerified && u.email.toLowerCase() === cleanEmail))
  );
  if (existing) {
    if (input.provider === "github") {
      existing.githubOAuthId = input.oauthId;
      if (input.githubUsername) {
        existing.githubUsername = resolveUniqueGithubUsername(
          state.users,
          input.githubUsername,
          existing.githubUsername,
          existing.id
        );
      }
      existing.githubVerified = true;
    } else {
      existing.googleOAuthId = input.oauthId;
    }
    if (input.emailVerified) {
      existing.emailVerified = true;
      existing.emailVerifiedAt = existing.emailVerifiedAt ?? new Date().toISOString();
    }
    getOrCreateStudentProgress(existing.id);
    persistSingleUser(existing);
    persistSingleStudentProgress(existing.id);
    persistState(state);
    return existing;
  }

  const openInst = ensureOpenCohortInstitution(state);
  const emailLocal = cleanEmail.split("@")[0] || "student";
  const resolvedGh = resolveUniqueGithubUsername(
    state.users,
    input.githubUsername || emailLocal,
    emailLocal
  );
  const defaultGradYear = new Date().getFullYear() + 1;
  const idPrefix = input.provider === "google" ? "u-go" : "u-gh";

  const user: User = {
    id: makeUniqueEntityId(idPrefix),
    name:
      sanitizeText(input.name || input.githubUsername || emailLocal, 80) ||
      "Student",
    email: cleanEmail,
    userType: "student",
    githubUsername: resolvedGh,
    googleOAuthId: input.provider === "google" ? input.oauthId : undefined,
    githubOAuthId: input.provider === "github" ? input.oauthId : undefined,
    githubVerified: input.provider === "github",
    emailVerified: Boolean(input.emailVerified),
    emailVerifiedAt: input.emailVerified ? new Date().toISOString() : undefined,
    profileCompleted: false,
    projectSelected: false,
    roleSelected: false,
    college: openInst.name,
    institutionId: openInst.id,
    department: "CSE",
    graduationYear: defaultGradYear,
    academicStage: inferAcademicStage(defaultGradYear),
    planTier: "free_trial",
    planSelectionPending: true,
    freeTrialUsed: false,
    isDemoAdvanceEnabled: false,
  };
  state.users.push(user);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(upsertNormalizedUser(user));
  }
  getOrCreateStudentProgress(user.id);
  persistSingleStudentProgress(user.id);
  pushNotification(
    user.id,
    input.provider === "google"
      ? "Google Account Linked — Complete Setup!"
      : "GitHub Verified & Welcome to RoleLoop!",
    input.provider === "google"
      ? `Signed in with ${cleanEmail}. Complete your 10-second onboarding profile to unlock your squad.`
      : `Signed in as @${user.githubUsername}. Complete your 10-second onboarding profile to unlock your squad.`
  );
  persistState(state);
  return user;
}

export function upsertGithubOAuthStudent(input: {
  githubOAuthId: string;
  githubUsername: string;
  name: string;
  email: string;
  emailVerifiedByGithub?: boolean;
}): User {
  return upsertOAuthStudent({
    provider: "github",
    oauthId: input.githubOAuthId,
    githubUsername: input.githubUsername,
    name: input.name,
    email: input.email,
    emailVerified: input.emailVerifiedByGithub,
  });
}

export function completeStudentOnboarding(
  userId: string,
  input: {
    name: string;
    joiningMode: "campus" | "solo";
    institutionCode?: string;
    college?: string;
    department?: string;
    graduationYear: number;
    githubUsername?: string;
    careerTrack?: CareerTrackId;
    skillLevel?: "zero" | "basics";
    placementTimeline?: "30d" | "90d" | "6m";
    password?: string;
    precomputedUsedSeats?: number;
  }
): { user: User; redirectTo: string } {
  const state = getState();
  const user = state.users.find(
    (u) => u.id === userId && u.userType === "student"
  );
  if (!user) {
    throw new Error("Student account not found.");
  }
  if (user.profileCompleted === true) {
    throw new Error("Onboarding has already been completed for this account.");
  }

  const cleanName = sanitizeText(input.name ?? "", 80);
  if (!cleanName) {
    throw new Error("Full name is required.");
  }

  const gradYear = Number(input.graduationYear);
  if (!Number.isFinite(gradYear) || gradYear < 2020 || gradYear > 2035) {
    throw new Error("Please select a valid graduation year.");
  }

  const requestedGhRaw = (input.githubUsername ?? "").trim().replace(/^@/, "");
  const requestedGh = sanitizeText(requestedGhRaw, 40).replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  if (requestedGh) {
    const takenByOther = state.users.some(
      (u) =>
        u.id !== user.id &&
        u.githubUsername.toLowerCase() === requestedGh.toLowerCase()
    );
    if (takenByOther) {
      throw new Error(
        "That portfolio/GitHub handle is already taken. Please choose another one."
      );
    }
    user.githubUsername = requestedGh;
  } else if (!user.githubUsername) {
    const emailLocal = user.email.split("@")[0] || "student";
    user.githubUsername = resolveUniqueGithubUsername(
      state.users,
      emailLocal,
      emailLocal,
      user.id
    );
  }

  user.name = cleanName;
  user.department = sanitizeText(input.department?.trim() || "CSE", 40) || "CSE";
  user.graduationYear = gradYear;
  user.academicStage = inferAcademicStage(gradYear);
  const chosenTrack: CareerTrackId =
    input.careerTrack && input.careerTrack in CAREER_TRACKS
      ? input.careerTrack
      : "full_14_rotation";
  user.careerTrack = chosenTrack;
  if (input.skillLevel === "zero" || input.skillLevel === "basics") {
    user.skillLevel = input.skillLevel;
  } else if (!user.skillLevel) {
    user.skillLevel = "zero";
  }
  if (
    input.placementTimeline === "30d" ||
    input.placementTimeline === "90d" ||
    input.placementTimeline === "6m"
  ) {
    user.placementTimeline = input.placementTimeline;
  } else if (!user.placementTimeline) {
    user.placementTimeline = "90d";
  }

  if (input.password && input.password.trim() && !user.passwordHash) {
    if (!isStrongPassword(input.password)) {
      throw new Error(PASSWORD_POLICY_ERROR);
    }
    user.passwordHash = hashPassword(input.password);
  }

  if (input.joiningMode === "campus") {
    const rawCode = input.institutionCode?.trim() ?? "";
    const institution = state.institutions.find(
      (inst) =>
        inst.code.toUpperCase() === rawCode.toUpperCase() &&
        inst.code !== "OPEN-COHORT"
    );
    if (!institution) {
      throw new Error(
        `Invalid campus code "${rawCode}". Check with your placement cell or switch to Individual / Solo.`
      );
    }

    const maxSeats = institution.seatLimit ?? 500;
    const usedSeats =
      typeof input.precomputedUsedSeats === "number"
        ? input.precomputedUsedSeats
        : state.users.filter(
            (u) =>
              u.id !== user.id &&
              u.userType === "student" &&
              u.institutionId === institution.id
          ).length;
    if (usedSeats >= maxSeats) {
      throw new Error(
        `Seat limit (${maxSeats}) reached for ${institution.name}. Ask your placement cell to upgrade seats.`
      );
    }

    user.institutionId = institution.id;
    user.college = institution.name;
    user.planTier = "pro";
    user.planSelectionPending = false;
    user.profileCompleted = true;
    user.projectSelected = false;
    user.roleSelected = false;

    const campusProg = getOrCreateStudentProgress(user.id);
    if (campusProg.completedSprintsCount === 0 && campusProg.completedProjectsCount === 0) {
      const startRole = getStartingRoleForTrack(chosenTrack, campusProg.baseRoleIndex);
      const startTasks = buildSprintDailyTasks(
        campusProg.projectNumber,
        campusProg.sprintNumber,
        startRole,
        "express_5d"
      );
      state.studentProgress[user.id] = {
        ...campusProg,
        careerTrack: chosenTrack,
        roleId: startRole,
        rolesExperienced: [startRole],
        paceMode: "express_5d",
        tasks: startTasks,
        tasksByRole: { [startRole]: startTasks },
      };
    } else {
      campusProg.careerTrack = chosenTrack;
    }
    persistSingleUser(user);
    persistSingleStudentProgress(user.id);
    persistStateIfLocal(state);
    return { user, redirectTo: "/home" };
  }

  const openInst = ensureOpenCohortInstitution(state);
  user.institutionId = openInst.id;
  user.college =
    sanitizeText(input.college?.trim() || "", 120) || openInst.name;
  user.profileCompleted = true;
  user.projectSelected = false;
  user.roleSelected = false;

  if (user.planTier !== "pro" && !user.trialStartedAt) {
    user.planTier = "free_trial";
    user.planSelectionPending = true;
  }

  const soloProg = getOrCreateStudentProgress(user.id);
  if (soloProg.completedSprintsCount === 0 && soloProg.completedProjectsCount === 0) {
    const startRole = getStartingRoleForTrack(chosenTrack, soloProg.baseRoleIndex);
    const startTasks = buildSprintDailyTasks(
      soloProg.projectNumber,
      soloProg.sprintNumber,
      startRole,
      "express_5d"
    );
    state.studentProgress[user.id] = {
      ...soloProg,
      careerTrack: chosenTrack,
      roleId: startRole,
      rolesExperienced: [startRole],
      paceMode: "express_5d",
      tasks: startTasks,
      tasksByRole: { [startRole]: startTasks },
    };
  } else {
    soloProg.careerTrack = chosenTrack;
  }
  persistSingleUser(user);
  persistSingleStudentProgress(user.id);
  persistStateIfLocal(state);

  const plan = getUserPlanStatus(user);
  const redirectTo =
    plan.planSelectionPending || plan.trialExpired
      ? "/pricing?onboarding=1"
      : "/workspace";

  return { user, redirectTo };
}

/**
 * Shared tenant & squad boundary guard: prevents cross-institution IDOR across
 * group, sprint, story, and subtask routes.
 */
export function canSessionAccessGroupTarget(
  session: { id: string; type: "student" | "institute" | "superadmin" },
  target: {
    groupId?: string;
    sprintId?: string;
    storyId?: string;
    subtaskId?: string;
  }
): boolean {
  if (session.type === "superadmin") return true;
  const state = getState();
  let groupId = target.groupId;

  if (!groupId && target.subtaskId) {
    const sub = state.subtasks.find((s) => s.id === target.subtaskId);
    const story = sub
      ? state.stories.find((st) => st.id === sub.storyId)
      : undefined;
    const sprint = story
      ? state.sprints.find((sp) => sp.id === story.sprintId)
      : undefined;
    groupId = sprint?.groupId;
  }
  if (!groupId && target.storyId) {
    const story = state.stories.find((st) => st.id === target.storyId);
    const sprint = story
      ? state.sprints.find((sp) => sp.id === story.sprintId)
      : undefined;
    groupId = sprint?.groupId;
  }
  if (!groupId && target.sprintId) {
    const sprint = state.sprints.find((sp) => sp.id === target.sprintId);
    groupId = sprint?.groupId;
  }

  if (!groupId) return false;
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return false;
  if (group.isOpenTeam) return true;

  if (
    session.type === "student" &&
    state.memberships.some(
      (m) => m.groupId === groupId && m.userId === session.id
    )
  ) {
    return true;
  }

  const callerInstId =
    session.type === "institute"
      ? session.id
      : state.users.find((u) => u.id === session.id)?.institutionId;

  return Boolean(callerInstId && group.institutionId === callerInstId);
}

export function isUserScrumMasterForSubtask(
  userId: string,
  subtaskId: string
): boolean {
  const state = getState();
  const sub = state.subtasks.find((s) => s.id === subtaskId);
  const story = sub ? state.stories.find((st) => st.id === sub.storyId) : undefined;
  const sprint = story ? state.sprints.find((sp) => sp.id === story.sprintId) : undefined;
  if (!sprint?.groupId) return false;
  return state.memberships.some(
    (m) =>
      m.groupId === sprint.groupId &&
      m.userId === userId &&
      m.roleId === "scrum_master"
  );
}

/**
 * Super-Admin helper: grants full RoleLoop Pro access to any registered
 * student account by email without requiring a Razorpay transaction.
 */
export async function grantProAccessByEmail(input: {
  email: string;
  durationDays?: number;
}): Promise<{
  userId: string;
  name: string;
  email: string;
  githubUsername: string;
  durationDays: number;
  proActivatedAt: string;
  proExpiresAt: string;
}> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error("Please enter a valid student email address.");
  }

  if (process.env.DATABASE_URL && !IS_TEST) {
    await hydrateUserByEmailFromPostgres(cleanEmail);
  }

  const state = getState();
  const user = state.users.find(
    (u) => u.userType === "student" && u.email.toLowerCase() === cleanEmail
  );
  if (!user) {
    throw new Error(
      `No registered student account found for ${cleanEmail}. Ask them to sign up first, then grant Pro access.`
    );
  }

  const days = Math.max(
    1,
    Math.min(3650, Math.round(Number(input.durationDays) || 365))
  );
  const nowMs = Date.now();
  const proActivatedAt = new Date(nowMs).toISOString();
  const proExpiresAt = new Date(
    nowMs + days * 24 * 60 * 60 * 1000
  ).toISOString();

  user.planTier = "pro";
  user.planSelectionPending = false;
  user.proActivatedAt = proActivatedAt;
  user.proExpiresAt = proExpiresAt;

  const notif: AppNotification = {
    id: makeUniqueEntityId("notif-admin-pro"),
    userId: user.id,
    title: "RoleLoop Pro Activated",
    message: `Full Pro access has been enabled for your account (${days} days). Sign out and sign back in once if any page still shows Free Starter.`,
    read: false,
    createdAt: proActivatedAt,
  };
  state.notifications.unshift(notif);

  persistSingleUser(user);
  persistSingleNotification(notif);
  persistStateIfLocal(state);

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    githubUsername: user.githubUsername,
    durationDays: days,
    proActivatedAt,
    proExpiresAt,
  };
}

export function removeInstitutionByAdmin(institutionId: string): {
  removedId: string;
  removedName: string;
  removedCode: string;
  reassignedStudents: number;
} {
  const state = getState();
  const cleanId = institutionId.trim();
  if (cleanId === "inst-open-cohort" || cleanId.toUpperCase() === "OPEN-COHORT") {
    throw new Error("Open Cohort cannot be removed because individual students depend on it.");
  }
  const inst = state.institutions.find((i) => i.id === cleanId);
  if (!inst) {
    throw new Error("Institution not found.");
  }
  if (inst.id === "inst-open-cohort" || inst.code.toUpperCase() === "OPEN-COHORT") {
    throw new Error("Open Cohort cannot be removed because individual students depend on it.");
  }

  ensureOpenCohortInstitution(state);
  let reassignedStudents = 0;
  for (const user of state.users) {
    if (user.userType === "student" && user.institutionId === inst.id) {
      user.institutionId = "inst-open-cohort";
      reassignedStudents += 1;
      if (process.env.DATABASE_URL && !IS_TEST) {
        trackPgWrite(upsertNormalizedUser(user));
      }
    }
  }

  state.institutions = state.institutions.filter((i) => i.id !== inst.id);
  if (process.env.DATABASE_URL && !IS_TEST) {
    trackPgWrite(deleteInstitutionFromPostgres(inst.id));
  }
  persistStateIfLocal(state);

  return {
    removedId: inst.id,
    removedName: inst.name,
    removedCode: inst.code,
    reassignedStudents,
  };
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  handle: string;
  college: string;
  xp: number;
  streakDays: number;
  rankLabel: string;
  isCurrentUser: boolean;
}

export interface StudentLeaderboardSnapshot {
  viewerCollege: string;
  myOverallRank: number | null;
  totalStudents: number;
  myCollegeRank: number | null;
  collegeStudentCount: number;
  allCampusTop10: LeaderboardEntry[];
  myCollegeTop10: LeaderboardEntry[];
}

function formatSafeDisplayName(name: string, githubUsername: string): string {
  const cleaned = name.replace(/\s*\(Interactive Demo\)/gi, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[parts.length - 1]![0]?.toUpperCase() ?? ""}.`;
  }
  return cleaned || githubUsername || "Learner";
}

/**
 * Computes ₹0 privacy-safe campus & global XP leaderboard from existing student progress & tool state.
 * Never exposes emails, phone numbers, or internal IDs.
 */
interface SharedLeaderboardIndex {
  expiresAt: number;
  userCount: number;
  scored: Array<{
    userId: string;
    displayName: string;
    handle: string;
    college: string;
    collegeNorm: string;
    xp: number;
    streakDays: number;
    rankLabel: string;
  }>;
  overallRankByUser: Map<string, number>;
  collegeByNorm: Map<string, { entries: Array<{
    userId: string;
    displayName: string;
    handle: string;
    college: string;
    collegeNorm: string;
    xp: number;
    streakDays: number;
    rankLabel: string;
  }>; rankByUser: Map<string, number> }>;
  viewerCollegeByUser: Map<string, string>;
}

const globalLeaderboardCache = globalThis as unknown as {
  __roleloopSharedLeaderboardIdx?: SharedLeaderboardIndex;
};

function getOrBuildSharedLeaderboardIndex(state: ReturnType<typeof getState>): SharedLeaderboardIndex {
  const now = Date.now();
  const cached = globalLeaderboardCache.__roleloopSharedLeaderboardIdx;
  if (cached && cached.expiresAt > now && cached.userCount === state.users.length) {
    return cached;
  }

  const students = state.users.filter((u) => u.userType === "student");
  const scored = students.map((u) => {
    const prog = state.studentProgress[u.id];
    const ws = state.toolWorkspaces?.[u.id];
    const { stats } = computeStudentActivityStats(prog, ws);
    const college = (u.college || "Open Cohort").trim();
    return {
      userId: u.id,
      displayName: formatSafeDisplayName(u.name, u.githubUsername),
      handle: u.githubUsername,
      college,
      collegeNorm: college.toLowerCase(),
      xp: stats.xp,
      streakDays: stats.streakDays,
      rankLabel: stats.rankLabel,
    };
  });

  scored.sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
    return a.handle.localeCompare(b.handle);
  });

  const overallRankByUser = new Map<string, number>();
  const viewerCollegeByUser = new Map<string, string>();
  const collegeByNorm = new Map<
    string,
    { entries: typeof scored; rankByUser: Map<string, number> }
  >();

  for (let i = 0; i < scored.length; i += 1) {
    const item = scored[i]!;
    overallRankByUser.set(item.userId, i + 1);
    viewerCollegeByUser.set(item.userId, item.college);
    let bucket = collegeByNorm.get(item.collegeNorm);
    if (!bucket) {
      bucket = { entries: [], rankByUser: new Map() };
      collegeByNorm.set(item.collegeNorm, bucket);
    }
    bucket.entries.push(item);
    bucket.rankByUser.set(item.userId, bucket.entries.length);
  }

  const index: SharedLeaderboardIndex = {
    expiresAt: now + 30_000,
    userCount: state.users.length,
    scored,
    overallRankByUser,
    collegeByNorm,
    viewerCollegeByUser,
  };
  globalLeaderboardCache.__roleloopSharedLeaderboardIdx = index;
  return index;
}

export function getStudentLeaderboardSnapshot(
  viewerUserId: string
): StudentLeaderboardSnapshot {
  const index = getOrBuildSharedLeaderboardIndex(getState());
  const viewerCollege = index.viewerCollegeByUser.get(viewerUserId) ?? "Open Cohort";
  const collegeBucket = index.collegeByNorm.get(viewerCollege.toLowerCase());
  const collegeEntries = collegeBucket?.entries ?? [];

  const toPublicEntry = (
    item: SharedLeaderboardIndex["scored"][number],
    idx: number
  ): LeaderboardEntry => ({
    rank: idx + 1,
    displayName: item.displayName,
    handle: item.handle,
    college: item.college,
    xp: item.xp,
    streakDays: item.streakDays,
    rankLabel: item.rankLabel,
    isCurrentUser: item.userId === viewerUserId,
  });

  return {
    viewerCollege,
    myOverallRank: index.overallRankByUser.get(viewerUserId) ?? null,
    totalStudents: index.scored.length,
    myCollegeRank: collegeBucket?.rankByUser.get(viewerUserId) ?? null,
    collegeStudentCount: collegeEntries.length,
    allCampusTop10: index.scored.slice(0, 10).map(toPublicEntry),
    myCollegeTop10: collegeEntries.slice(0, 10).map(toPublicEntry),
  };
}

/**
 * Read-only qualifier/task readiness score (0..100) for Verified Merit Rank.
 * Uses completed sprint tasks + passed OA/Qualifier mocks without mutating state.
 */
export function getStudentQualifierScores(userIds: string[]): Map<string, number> {
  const state = getState();
  const out = new Map<string, number>();
  for (const uid of userIds) {
    const prog = state.studentProgress[uid];
    const ws = state.toolWorkspaces?.[uid];
    const completedTasks = prog
      ? prog.tasks.filter(
          (t) =>
            !t.isWeekend &&
            !/^(saturday|sunday)\s+off$/i.test(t.title) &&
            t.status === "completed"
        ).length
      : 0;
    const oaList = Array.isArray(ws?.oaResults) ? ws.oaResults : [];
    const oaPassed = oaList.filter((r) => r && r.total > 0 && r.passed === r.total).length;
    const taskPct = Math.min(60, completedTasks * 12);
    const oaPct = Math.min(40, oaPassed * 20);
    out.set(uid, Math.min(100, taskPct + oaPct));
  }
  return out;
}

/**
 * Compact read-only RoleLoop activity summary for personalized Talking Camera interviews.
 * Lets Arjun/Meera reference real Coding Arena, OA, and sprint progress.
 */
export function getStudentInterviewActivitySummary(userId: string): string[] {
  const state = getState();
  const prog = state.studentProgress[userId];
  const ws = state.toolWorkspaces?.[userId];
  const lines: string[] = [];

  if (prog) {
    const done = prog.tasks.filter(
      (t) => !t.isWeekend && !/^(saturday|sunday)\s+off$/i.test(t.title) && t.status === "completed"
    ).length;
    if (done > 0 || prog.projectNumber > 1) {
      lines.push(`Completed ${done} sprint tasks (currently Project ${prog.projectNumber}, role: ${prog.roleId}).`);
    }
  }

  const attempts = Object.entries(ws?.interviewBankAttempts ?? {});
  if (attempts.length > 0) {
    const solved = attempts.filter(([, a]) => a?.solvedIndependently).map(([id]) => id).slice(0, 3);
    const struggled = attempts
      .filter(([, a]) => !a?.solvedIndependently && (a?.attemptsRun ?? 0) > 0)
      .map(([id]) => id)
      .slice(0, 3);
    if (solved.length > 0) lines.push(`Solved Coding Arena independently: ${solved.join(", ")}.`);
    if (struggled.length > 0) lines.push(`Attempted but struggled on Coding Arena: ${struggled.join(", ")}.`);
  }

  const oaList = Array.isArray(ws?.oaResults) ? ws.oaResults : [];
  if (oaList.length > 0) {
    const failedOa = oaList.filter((r) => r && r.total > 0 && r.passed < r.total).length;
    const passedOa = oaList.filter((r) => r && r.total > 0 && r.passed === r.total).length;
    lines.push(`OA mocks: ${passedOa} passed, ${failedOa} need revision.`);
  }
  return lines.slice(0, 4);
}
