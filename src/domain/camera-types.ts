import { z } from "zod";

export type CameraMode =
  | "tech_interview"
  | "hr_interview"
  | "pitch"
  | "explainer";

export type ConfidenceLevel = "audio_only" | "camera_verified";

export type CameraVisibility = "private" | "recruiter" | "public";

export type CameraSubmissionStatus =
  | "uploading"
  | "processing"
  | "ready"
  | "failed"
  | "deleted";

export type InterviewPersonaId = "arjun" | "meera";

export type InterviewDifficulty = "beginner" | "placement_ready" | "project_deep_dive";

export type CompanyBarId = "service" | "startup" | "product";

export const COMPANY_BAR_OPTIONS: Array<{
  id: CompanyBarId;
  label: string;
  desc: string;
}> = [
  { id: "service", label: "Service / TCS-Infosys", desc: "Fundamentals, OOPs, SQL joins & clear calm English" },
  { id: "startup", label: "Startup Full-Stack", desc: "Debugging, shipping trade-offs & ownership" },
  { id: "product", label: "Product SDE-1", desc: "Complexity, edge cases, scale & measurable metrics" },
];

export interface ClaimLedgerEntry {
  claim: string;
  status: "unverified" | "solid" | "partial" | "bluff";
  turn: number;
}

export interface FocusTopicOption {
  id: string;
  label: string;
  mode: "tech_interview" | "hr_interview";
  trackId: string;
}

export const TECH_FOCUS_TOPICS: FocusTopicOption[] = [
  { id: "java", label: "Java & OOPs", mode: "tech_interview", trackId: "java" },
  { id: "sql", label: "SQL & DBMS", mode: "tech_interview", trackId: "sql" },
  { id: "python", label: "Python", mode: "tech_interview", trackId: "python" },
  { id: "js_react", label: "JS & React", mode: "tech_interview", trackId: "js_react" },
  { id: "backend", label: "Backend & APIs", mode: "tech_interview", trackId: "backend" },
  { id: "core_cs", label: "Core CS (OS/CN)", mode: "tech_interview", trackId: "core_cs" },
  { id: "sysdesign", label: "System Design", mode: "tech_interview", trackId: "sysdesign" },
  { id: "qa_security", label: "Security & QA", mode: "tech_interview", trackId: "qa_security" },
  { id: "git", label: "Git & PRs", mode: "tech_interview", trackId: "git" },
  { id: "devops", label: "Docker & CI/CD", mode: "tech_interview", trackId: "devops" },
  { id: "cloud", label: "Cloud Basics", mode: "tech_interview", trackId: "cloud" },
  { id: "ml", label: "ML & Data", mode: "tech_interview", trackId: "ml" },
  { id: "llm", label: "AI & RAG", mode: "tech_interview", trackId: "llm" },
  { id: "data_eng", label: "Data Engineering", mode: "tech_interview", trackId: "data_eng" },
];

export const HR_FOCUS_TOPICS: FocusTopicOption[] = [
  { id: "hr_intro", label: "Intro & Role Fit", mode: "hr_interview", trackId: "sdlc_adlc" },
  { id: "hr_teamwork", label: "Teamwork & Conflict", mode: "hr_interview", trackId: "pm" },
  { id: "hr_ownership", label: "Mistakes & Ownership", mode: "hr_interview", trackId: "qa_security" },
  { id: "hr_growth", label: "Strengths & Growth", mode: "hr_interview", trackId: "pm" },
  { id: "hr_pressure", label: "Deadlines & Pressure", mode: "hr_interview", trackId: "pm" },
];

export const TARGET_ROLE_PRESETS = [
  "Java Backend Fresher",
  "Full-Stack Developer",
  "Python / AI Engineer",
  "Data & SQL Analyst",
  "QA / DevOps Fresher",
] as const;

export const INTERVIEW_DIFFICULTY_OPTIONS: Array<{
  id: InterviewDifficulty;
  label: string;
  desc: string;
}> = [
  {
    id: "beginner",
    label: "Beginner Fresher",
    desc: "Core basics & simple everyday explanations",
  },
  {
    id: "placement_ready",
    label: "Placement Ready",
    desc: "Real company scenarios, trade-offs & follow-ups",
  },
  {
    id: "project_deep_dive",
    label: "Project Deep-Dive",
    desc: "Probes your resume, projects & design choices",
  },
];

export interface InterviewPersonaMeta {
  id: InterviewPersonaId;
  name: string;
  role: string;
  mode: "tech_interview" | "hr_interview";
  tagline: string;
  ttsVoice: string;
  portraitDir: string;
  accentLabel: string;
}

export const INTERVIEW_PERSONAS: Record<InterviewPersonaId, InterviewPersonaMeta> = {
  arjun: {
    id: "arjun",
    name: "Arjun",
    role: "Senior Engineer",
    mode: "tech_interview",
    tagline: "DSA, OOPs, DBMS, SQL, OS, CN, debugging & your project architecture",
    ttsVoice: "aura-2-apollo-en",
    portraitDir: "/interviewers/arjun",
    accentLabel: "Technical Round",
  },
  meera: {
    id: "meera",
    name: "Meera",
    role: "HR Manager",
    mode: "hr_interview",
    tagline: "Intro, strengths, teamwork conflicts, STAR stories & role fit",
    ttsVoice: "aura-2-thalia-en",
    portraitDir: "/interviewers/meera",
    accentLabel: "HR Round",
  },
};

export interface VideoPromptRecord {
  id: string;
  mode: CameraMode;
  domain: string;
  difficulty?: "beginner" | "placement_ready";
  subtopic?: string;
  promptText: string;
  expectedConcepts: string[];
  modelAnswer30s?: string;
  linkedTrackId: string;
  linkedLessonSlug: string;
  prepSeconds: number;
  maxSeconds: number;
  isActive: boolean;
}

export interface ResumeContext {
  source: "portfolio" | "resume_upload" | "combined";
  skills: string[];
  projects: string[];
  rawSummary: string;
}

export interface CameraNonceRecord {
  id: string;
  userId: string;
  promptId: string;
  mode: CameraMode;
  confidenceLevel: ConfidenceLevel;
  personaId: InterviewPersonaId;
  maxTurns: number;
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
  companyBar?: CompanyBarId;
  targetRole?: string;
  sessionBlueprint?: string[];
  weakThemes?: string[];
  pastQuestions?: string[];
  activityContext?: string[];
  claims?: ClaimLedgerEntry[];
  resumeContext: ResumeContext | null;
  issuedAt: string;
  expiresAt: string;
  consumedAt: string | null;
}

export interface TurnEvaluation {
  coveredConcepts: string[];
  missingConcepts: string[];
  needsHint: boolean;
  strengthNote: string;
  gentleNote: string;
  scoreEstimate: number; // 0..100
  interviewerThought?: string;
  claimPicked?: string;
  strategy?: string;
  modelAnswer30s?: string;
}

export interface InterviewTurnRecord {
  id: string;
  submissionId: string | null;
  nonceId: string;
  turnNumber: number; // 1..10
  promptId?: string;
  questionText: string;
  answerText: string;
  evaluation: TurnEvaluation | null;
  durationSec: number;
  timestampSec: number;
  createdAt: string;
}

export interface ImprovementStep {
  title: string;
  action: string;
  lessonPath?: string;
  lessonLabel?: string;
}

export interface CameraRubric {
  clarity: number;
  structure: number;
  techDepth: number;
  originality: number;
  composure: number;
  overall: number;
  summary: string;
  coachingTips: string[];
  strengths?: string[];
  missingAreas?: string[];
  improvementPlan?: ImprovementStep[];
  hireSignal?: "Strong Hire" | "Hire" | "Borderline" | "Needs Prep";
  contradictions?: string[];
  gradedBy: "llm" | "builtin";
  fairnessNote: string;
}

export interface FixItCard {
  turnNumber: number;
  questionText: string;
  whatYouSaid: string;
  whatWasMissing: string;
  modelAnswer30s: string;
  linkedTrackId: string;
  linkedLessonSlug: string;
  linkedLessonPath: string;
  linkedLessonLabel: string;
  retryPrompt: string;
}

export interface ReviewFlags {
  tabSwitches: number;
  unusualPauses: number;
  status: "ok" | "needs_review";
}

export interface VideoSubmissionRecord {
  id: string;
  userId: string;
  promptId: string;
  projectRef: string | null;
  mode: CameraMode;
  confidenceLevel: ConfidenceLevel;
  personaId: InterviewPersonaId;
  domain: string;
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
  targetRole?: string;
  r2Key: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  visibility: CameraVisibility;
  isPinned: boolean;
  status: CameraSubmissionStatus;
  transcript: string;
  rubricJson: CameraRubric | null;
  fixItCards: FixItCard[];
  reviewFlags: ReviewFlags;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CameraQuotaInfo {
  tier: "free" | "pro" | "institute";
  usedThisMonth: number;
  monthlyLimit: number;
  remaining: number;
  pinnedCount: number;
  maxPinned: number;
}

export const CAMERA_LIMITS = {
  MAX_TURNS: 10,
  PREP_SECONDS: 5,
  SILENCE_AUTO_STOP_MS: 4_500,
  NONCE_EXPIRY_MS: 20 * 60 * 1000,
  MAX_UPLOAD_BYTES: 20 * 1024 * 1024, // 20 MB hard cap
  MAX_PINNED_VIDEOS: 5,
  PRACTICE_RETENTION_DAYS: 7,
  FREE_MONTHLY_RANKED_LIMIT: 2,
  PRO_MONTHLY_RANKED_LIMIT: 25,
  INSTITUTE_MONTHLY_RANKED_LIMIT: 30,
  ALLOWED_VIDEO_MIMES: [
    "video/webm",
    "video/webm;codecs=vp8,opus",
    "video/mp4",
    "audio/webm",
    "audio/webm;codecs=opus",
    "audio/mp4",
    "audio/ogg",
  ] as const,
};

export function normalizeBaseMime(raw: string): string {
  return (raw || "").split(";")[0].trim().toLowerCase();
}

export function isAllowedCameraMime(raw: string): boolean {
  const base = normalizeBaseMime(raw);
  return (
    base === "video/webm" ||
    base === "video/mp4" ||
    base === "audio/webm" ||
    base === "audio/mp4" ||
    base === "audio/ogg"
  );
}

/** Assigns stable chronological numbers (oldest = Session 1, newest = Session N). */
export function buildSessionNumberMap(
  submissions: Array<{ id: string; createdAt: string }>
): Map<string, number> {
  const ordered = [...submissions].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
  const map = new Map<string, number>();
  ordered.forEach((s, idx) => {
    map.set(s.id, idx + 1);
  });
  return map;
}

export const CameraPromptRequestSchema = z.object({
  mode: z.enum(["tech_interview", "hr_interview"]).default("tech_interview"),
  confidenceLevel: z.enum(["audio_only", "camera_verified"]).default("audio_only"),
  domain: z.string().trim().max(40).optional(),
  focusTopics: z.array(z.string().trim().min(2).max(32)).max(6).optional(),
  difficulty: z.enum(["beginner", "placement_ready", "project_deep_dive"]).optional(),
  companyBar: z.enum(["service", "startup", "product"]).optional(),
  targetRole: z.string().trim().max(80).optional(),
  questionCount: z.number().int().min(3).max(CAMERA_LIMITS.MAX_TURNS).optional(),
  projectRef: z.string().trim().max(80).optional(),
  resumeText: z.string().max(12_000).optional(),
  retryPromptText: z.string().trim().max(600).optional(),
  retryTrackId: z.string().trim().max(40).optional(),
  retryLessonSlug: z.string().trim().max(80).optional(),
});

export const CameraUploadUrlSchema = z.object({
  nonceId: z.string().trim().min(6).max(80),
  mimeType: z.string().trim().min(5).max(80),
  sizeBytes: z.number().int().min(1).max(CAMERA_LIMITS.MAX_UPLOAD_BYTES),
  durationSeconds: z.number().int().min(1).max(1800),
  projectRef: z.string().trim().max(80).optional().nullable(),
});

export const CameraFinalizeSchema = z.object({
  submissionId: z.string().trim().min(6).max(80),
  nonceId: z.string().trim().min(6).max(80),
  durationSeconds: z.number().int().min(1).max(1800),
  tabSwitches: z.number().int().min(0).max(200).default(0),
  unusualPauses: z.number().int().min(0).max(200).default(0),
  localTranscriptFallback: z.string().max(12_000).optional(),
  mediaUploadSkipped: z.boolean().optional(),
});

export const CameraPatchSchema = z.object({
  visibility: z.enum(["private", "recruiter", "public"]).optional(),
  consentConfirmed: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});

// ---- Phase 2: Idea Cards (60s Project & Original Idea Pitch) ----
export interface IdeaCardRecord {
  submissionId: string;
  userId: string;
  title: string;
  problem: string;
  solution: string;
  architectureNote: string;
  targetImpact: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export const IdeaCardSchema = z.object({
  title: z.string().trim().min(3).max(90),
  problem: z.string().trim().min(10).max(500),
  solution: z.string().trim().min(10).max(600),
  architectureNote: z.string().trim().max(400).default(""),
  targetImpact: z.string().trim().max(240).default(""),
  tags: z.array(z.string().trim().min(1).max(28)).max(6).default([]),
});

// ---- Phase 3: Verified Merit Rank (strictly separate from Campus XP / likes) ----
export interface MeritRankEntry {
  rank: number;
  userId: string;
  name: string;
  username: string;
  collegeName: string;
  qualifierScore: number; // 0..100 (40% weight)
  interviewScore: number; // 0..100 (30% weight)
  pitchScore: number; // 0..100 (20% weight)
  peerScore: number; // 0..100 (10% weight)
  meritScore: number; // weighted total 0..100
  pinnedVideos: number;
  hasIdeaCard: boolean;
}

// ---- Phase 4: Structured Feedback Chips & Moderation Reports ----
export type VideoFeedbackChipType =
  | "clear_explanation"
  | "strong_hook"
  | "learned_something"
  | "build_with_me";

export const FEEDBACK_CHIP_OPTIONS: Array<{
  id: VideoFeedbackChipType;
  label: string;
}> = [
  { id: "clear_explanation", label: "Clear Explanation" },
  { id: "strong_hook", label: "Strong Hook" },
  { id: "learned_something", label: "Learned Something" },
  { id: "build_with_me", label: "Build With Me" },
];

export type VideoFeedbackCounts = Record<VideoFeedbackChipType, number>;

export const VideoFeedbackSchema = z.object({
  chipType: z.enum([
    "clear_explanation",
    "strong_hook",
    "learned_something",
    "build_with_me",
  ]),
});

export interface VideoReportRecord {
  id: string;
  submissionId: string;
  reporterId: string;
  reason: string;
  status: "open" | "reviewed" | "dismissed";
  createdAt: string;
}

export const VideoReportSchema = z.object({
  reason: z.string().trim().min(5).max(400),
});
