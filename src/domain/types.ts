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
  examHoliday?: InstitutionExamHoliday;
}

export interface InstituteApplication {
  id: string;
  institutionName: string;
  adminEmail: string;
  contactName: string;
  contactPhone: string;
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

export interface User {
  id: string;
  name: string;
  email: string;
  userType: UserType;
  githubUsername: string;
  githubOAuthId?: string;
  githubVerified?: boolean;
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
  preferredTechStack?: string;
  planTier?: "free_trial" | "pro";
  trialStartedAt?: string;
  trialEndsAt?: string;
  proActivatedAt?: string;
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

export interface StudentProgress {
  userId: string;
  baseRoleIndex: number;
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  sprintStartDate: string;
  demoDayOffset: number;
  tasks: DailyTask[];
  completedProjectsCount: number;
  completedSprintsCount: number;
  fastTrackedFromProject?: number;
  placementDiagnosticScore?: number;
  preferredTechStack?: string;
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
}

export interface GroupMembership {
  id: string;
  groupId: string;
  userId: string;
  phaseNumber: number;
  roleId: RoleId;
  joinedAt: string;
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
  gitMergeSolvedIds?: string[];
  missedReviewTopicIds?: string[];
  playgroundSnippets?: SavedPlaygroundSnippet[];
  oaResults?: OaChallengeResult[];
  interviewBankAttempts?: Record<string, InterviewBankAttempt>;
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
