export type RoleId =
  | "ba"
  | "po"
  | "ui_ux"
  | "designer"
  | "scrum_master"
  | "frontend"
  | "backend"
  | "data_eng"
  | "security"
  | "manual_qa"
  | "auto_qa"
  | "test_lead"
  | "devops"
  | "prod_ops";

export type UserType = "student" | "mentor" | "institute";

export interface InstitutionExamHoliday {
  paused: boolean;
  reason: string;
  pausedAt?: string;
}

export interface InstitutionWeeklyTarget {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  minTasksGoal: number;
  publishedAt: string;
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  adminEmail: string;
  city: string;
  seatLimit?: number;
  planName?: string;
  adminPasswordHash?: string;
  contactName?: string;
  contactPhone?: string;
  designation?: string;
  affiliation?: string;
  programType?: "btech" | "degree" | "both";
  offeredCourses?: string[];
  examHoliday?: InstitutionExamHoliday;
  weeklyTarget?: InstitutionWeeklyTarget | null;
}

export interface InstituteApplication {
  id: string;
  institutionName: string;
  adminEmail: string;
  contactName: string;
  contactPhone: string;
  designation?: string;
  affiliation?: string;
  programType?: "btech" | "degree" | "both";
  offeredCourses?: string[];
  city: string;
  requestedSeats: number;
  adminPasswordHash: string;
  status: "pending" | "approved" | "rejected";
  approvedCode?: string;
  createdAt: string;
}

export type RoleLoopAccent =
  | "yellow"
  | "lavender"
  | "orange"
  | "blue"
  | "mint"
  | "pink"
  | "coral"
  | "cyan"
  | "acid";

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortLabel: string;
  description: string;
  deliverableType: string;
  color: RoleLoopAccent;
  baseMaxSeats: number;
  expandedMaxSeats: number;
}

export type CareerTrackId =
  | "fullstack_backend"
  | "frontend_ui"
  | "data_ai"
  | "qa_devops_sec"
  | "full_14_rotation";

export type ProjectLanguageId =
  | "all"
  | "python"
  | "java"
  | "javascript"
  | "sql"
  | "cloud_devops";

export type PreferredProjectLanguage = Exclude<ProjectLanguageId, "all">;

export interface RoleProjectStackOption {
  id: PreferredProjectLanguage;
  label: string;
  shortLabel: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  userType: UserType;
  githubUsername: string;
  githubOAuthId?: string;
  githubVerified?: boolean;
  googleOAuthId?: string;
  profileCompleted?: boolean;
  projectSelected?: boolean;
  roleSelected?: boolean;
  lobbyTourDone?: boolean;
  wsTourDone?: boolean;
  college: string;
  institutionId?: string;
  department?: string;
  graduationYear: number;
  passwordHash?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  isDemoAdvanceEnabled?: boolean;
  isSandboxTester?: boolean;
  academicStage?: "foundation" | "placement";
  skillLevel?: "zero" | "basics";
  placementTimeline?: "30d" | "90d" | "6m";
  preferredTechStack?: string;
  preferredLanguage?: PreferredProjectLanguage;
  careerTrack?: CareerTrackId;
  planTier?: "free_trial" | "pro";
  planSelectionPending?: boolean;
  freeTrialUsed?: boolean;
  trialStartedAt?: string;
  trialEndsAt?: string;
  proActivatedAt?: string;
  proExpiresAt?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}

export interface ProUpgradeRequest {
  id: string;
  userId?: string;
  name: string;
  email: string;
  planCode: "pro_monthly";
  amountInr: number;
  upiReference: string;
  note?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedAt?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export type DailyTaskStatus = "locked" | "pending" | "missed" | "completed";

export interface DailySubItem {
  id: string;
  label: string;
  promptHint: string;
  steps: string[];
  exampleFormat: string;
  status: "pending" | "completed";
  submittedPayload?: Record<string, unknown>;
}

export interface DailyTask {
  id: string;
  projectNumber: number;
  sprintNumber: number;
  calendarDay: number;
  workingDayNumber: number | null;
  isWeekend: boolean;
  roleId: RoleId;
  title: string;
  description: string;
  coreLearning?: string;
  plainEnglishSummary?: string;
  learnings: string[];
  bulletPoints?: string[];
  expectedResultExample?: string;
  subItems: DailySubItem[];
  status: DailyTaskStatus;
  submittedPayload?: Record<string, unknown>;
}

export type PaceMode = "express_5d" | "full_sprint";
export type RoomPaceBadge = "cohort_5d" | "express_self_paced";

export interface StudentProgress {
  userId: string;
  baseRoleIndex: number;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  sprintStartDate: string;
  demoDayOffset: number;
  tasks: DailyTask[];
  tasksByRole?: Partial<Record<RoleId, DailyTask[]>>;
  completedProjectsCount: number;
  completedSprintsCount: number;
  careerTrack?: CareerTrackId;
  rolesExperienced?: RoleId[];
  fastTrackedFromProject?: number;
  placementDiagnosticScore?: number;
  preferredTechStack?: string;
  preferredLanguage?: PreferredProjectLanguage;
  paceMode?: PaceMode;
  bonusUnlockDate?: string;
  bonusUnlocksUsedToday?: number;
  roomPaceBadge?: RoomPaceBadge;
}

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  institutionId: string;
  mentorId: string;
  githubRepoUrl: string;
  isOpenTeam: boolean;
  currentPhase: number;
  currentSprint: number;
  minSeats: number;
  maxSeats: number;
  isRollingPublicRoom?: boolean;
  roomNumber?: number;
  batchDateIso?: string;
  projectNumber?: number;
  cheersCount?: number;
  lastCheerAt?: string;
}

export interface GroupMembership {
  id: string;
  groupId: string;
  userId: string;
  phaseNumber: number;
  roleId: RoleId;
  joinedAt: string;
  lastActiveAt?: string;
  reclaimedAt?: string;
}

export interface RoleAvailability {
  roleId: RoleId;
  name: string;
  color: RoleLoopAccent;
  maxSeats: number;
  takenSeats: number;
  available: boolean;
  reason?: string;
}

export type SprintStatus = "active" | "closed";

export interface SprintDemo {
  demoUrl: string;
  summary: string;
  retroWentWell: string;
  retroImprove: string;
  submittedBy: string;
  submittedAt: string;
}

export interface Sprint {
  id: string;
  groupId: string;
  phaseNumber: number;
  sprintNumber: number;
  status: SprintStatus;
  startDate: string;
  endDate: string;
  goal: string;
  demo?: SprintDemo;
  retroNotes?: string[];
}

export interface MentorFeedback {
  id: string;
  subtaskId: string;
  mentorId: string;
  mentorName: string;
  comment: string;
  createdAt: string;
}

export type StoryStatus =
  | "backlog"
  | "ready_for_design"
  | "in_sprint"
  | "ready_for_release"
  | "deployed"
  | "sprint_done";

export interface Story {
  id: string;
  sprintId: string;
  storyKey: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  status: StoryStatus;
  priority: "P0" | "P1" | "P2";
}

export type SubtaskStatus =
  | "todo"
  | "in_progress"
  | "peer_review"
  | "done"
  | "bug_rework";

export type ArtifactType =
  | "user_story"
  | "design_spec"
  | "sprint_ceremony"
  | "github_pr"
  | "manual_test_run"
  | "bug_report"
  | "auto_test_pr"
  | "qa_signoff"
  | "prod_release"
  | "fallback_template";

export type CiStatus = "pending" | "passed" | "failed" | "not_required";

export interface Subtask {
  id: string;
  storyId: string;
  roleId: RoleId;
  title: string;
  assigneeId: string | null;
  status: SubtaskStatus;
  isFallbackSimulated: boolean;
  reworkCount: number;
  prUrl?: string;
  ciStatus: CiStatus;
  peerReviewedBy?: string;
}

export interface SubtaskArtifact {
  id: string;
  subtaskId: string;
  submittedBy: string;
  artifactType: ArtifactType;
  payload: Record<string, unknown>;
  ciStatus: CiStatus;
  createdAt: string;
}

export interface Standup {
  id: string;
  sprintId: string;
  userId: string;
  roleId: RoleId;
  yesterday: string;
  today: string;
  blocker: string;
  createdAt: string;
}

export interface StoryBlueprint {
  storyKey: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  priority: "P0" | "P1" | "P2";
  roleTasks: Partial<Record<RoleId, string>>;
}

export interface SprintBlueprint {
  phaseNumber: number;
  sprintNumber: number;
  phaseTheme: string;
  goal: string;
  stories: StoryBlueprint[];
}

export interface SquadMessage {
  id: string;
  channelKey: string;
  userId: string;
  senderName: string;
  roleBadge: string;
  badgeColor: RoleLoopAccent;
  text: string;
  createdAt: string;
  isAutoReply?: boolean;
}

export interface InterviewScoreRecord {
  id: string;
  userId: string;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  taskTitle: string;
  score: number;
  feedback: string[];
  createdAt: string;
}

export interface SavedPlaygroundSnippet {
  id: string;
  title: string;
  lang: "java" | "python" | "js" | "sql" | "html";
  code: string;
  savedAt: string;
}

export interface OaChallengeResult {
  challengeId: string;
  lang: "js" | "python" | "sql" | "java";
  passed: number;
  total: number;
  passedAt: string;
}

export interface SubmissionTelemetry {
  pastedChars: number;
  typedChars: number;
  runCount: number;
  pasteRatioPct: number;
}

export interface InterviewBankAttempt {
  questionId: string;
  attemptsRun: number;
  hintsUnlocked: number;
  solutionViewed: boolean;
  solvedIndependently: boolean;
  lastCode?: string;
  updatedAt: string;
}

export interface QualifierAttempt {
  mockId: string;
  mockNumber: number;
  score: number;
  total: number;
  aptitudeScore: number;
  codingScore: number;
  qualified: boolean;
  answers: Record<string, number>;
  timeSpentSec: number;
  completedAt: string;
}

export interface SpacedRepetitionItem {
  id: string;
  source: "qualifier" | "arena";
  title: string;
  topic: string;
  lang?: "python" | "java" | "sql" | "mcq";
  intervalDays: 3 | 7;
  addedAt: string;
  nextReviewAt: string;
  attemptsCount: number;
  resolved?: boolean;
}

export interface StudentToolWorkspace {
  userId: string;
  jiraCol?: "todo" | "in_progress" | "in_review" | "done";
  jiraPriority?: "P0 Critical" | "P1 High" | "P2 Medium";
  jiraPoints?: number;
  jiraAcChecked?: boolean[];
  jiraComments?: string[];
  cmsLocale?: string;
  cmsHeadline?: string;
  cmsSubcopy?: string;
  cmsCta?: string;
  cmsStatus?: "Draft" | "Published";
  prApproved?: boolean;
  prMerged?: boolean;
  prComments?: string[];
  sentryResolved?: boolean;
  sqlStatements?: string[];
  masteredTopicIds?: string[];
  passedPhaseIds?: string[];
  bugReviewIds?: string[];
  bugFixSolvedIds?: string[];
  recentLearning?: Array<{
    id: string;
    kind: string;
    title: string;
    subtitle: string;
    href: string;
    percent: number;
    progressLabel: string;
    quizAttempted?: boolean;
    updatedAt: number;
  }>;
  dismissedTours?: string[];
  gitMergeSolvedIds?: string[];
  missedReviewTopicIds?: string[];
  lessonBookmarks?: string[];
  lessonNotes?: Record<string, string>;
  studyProgram?: "btech" | "degree";
  studyYear?: 1 | 2 | 3 | 4;
  roadmapTrackId?: string;
  playgroundSnippets?: SavedPlaygroundSnippet[];
  oaResults?: OaChallengeResult[];
  interviewBankAttempts?: Record<string, InterviewBankAttempt>;
  qualifierAttempts?: Record<string, QualifierAttempt>;
  wrongAnswerQueue?: SpacedRepetitionItem[];
  projectRepos?: Record<string, ProjectRepoSnapshot>;
  latestQualityReport?: QualityGateReport;
  updatedAt: string;
}

export interface InterviewRequest {
  id: string;
  institutionCode: string;
  studentUsername: string;
  studentUserId: string;
  recruiterName: string;
  recruiterEmail: string;
  companyName: string;
  message: string;
  status: "pending" | "accepted" | "scheduled";
  createdAt: string;
}

export type IdeFileLanguage =
  | "sql"
  | "tsx"
  | "ts"
  | "js"
  | "css"
  | "python"
  | "html"
  | "json"
  | "md"
  | "java"
  | "xml"
  | "yaml";

export interface ProjectRepoFile {
  path: string;
  language: IdeFileLanguage;
  content: string;
  folder?: string;
  readOnly?: boolean;
  updatedAt?: string;
}

export type QualitySeverity = "blocker" | "high" | "medium" | "low";
export type QualityCategory = "security" | "reliability" | "maintainability";
export type QualityGateGrade = "A" | "B" | "C" | "D" | "E";

export interface QualityIssue {
  id: string;
  filePath: string;
  line: number;
  category: QualityCategory;
  severity: QualitySeverity;
  rule: string;
  title: string;
  beginnerHint: string;
  snippet?: string;
}

export interface QualityGateReport {
  status: "Pending Review" | "Passed" | "Failed";
  analyzedAt: string;
  linesOfCode: number;
  securityGrade: QualityGateGrade;
  reliabilityGrade: QualityGateGrade;
  maintainabilityGrade: QualityGateGrade;
  securityIssues: number;
  reliabilityBugs: number;
  maintainabilitySmells: number;
  severityCounts: Record<QualityCategory, { h: number; m: number; l: number }>;
  securityHotspots: number;
  acceptedIssues: number;
  coveragePct: number;
  linesToCover: number;
  duplicationPct: number;
  duplicationLines: number;
  newIssuesCount: number;
  fixedSinceLastRun: number;
  issues: QualityIssue[];
  fileSummaries: Array<{
    path: string;
    lines: number;
    issues: number;
    grade: QualityGateGrade;
  }>;
}

export type ProcessStageId =
  | "plan"
  | "implement"
  | "quality_gate"
  | "test_review"
  | "deliver";

export interface ProcessStageState {
  id: ProcessStageId;
  label: string;
  description: string;
  status: "done" | "active" | "blocked" | "pending";
  detail: string;
  updatedAt?: string;
}

export interface ProcessAuditEntry {
  id: string;
  timestamp: string;
  stage: ProcessStageId;
  action: string;
  actor: string;
  summary: string;
  badge?: string;
}

export interface ProjectRepoSnapshot {
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  files: ProjectRepoFile[];
  updatedAt: string;
  qualityReport?: QualityGateReport;
  processStages?: ProcessStageState[];
  auditLog?: ProcessAuditEntry[];
}

export type WorkspaceTemplateEngine =
  | "esbuild-react"
  | "html-preview"
  | "node-rest"
  | "js-worker"
  | "pyodide-python"
  | "pyodide-notebook"
  | "pglite-postgres"
  | "mingo-mongo"
  | "java-sandbox"
  | "playwright-qa"
  | "codespaces-heavy";

export interface WorkspaceTemplate {
  id: string;
  title: string;
  badge: string;
  specLabel: string;
  category: "frontend" | "backend" | "data" | "database" | "testing" | "heavy";
  engine: WorkspaceTemplateEngine;
  color: RoleLoopAccent;
  description: string;
  shortNote: string;
  freeInBrowser: boolean;
  defaultActiveFile: string;
  files: ProjectRepoFile[];
  sampleRequests?: Array<{
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    body?: string;
  }>;
  notebookCells?: Array<{
    id: string;
    kind: "markdown" | "code";
    source: string;
    expectedOutput?: string;
  }>;
  sqlStarterQueries?: string[];
  mongoCollectionSeed?: Record<string, unknown[]>;
}

