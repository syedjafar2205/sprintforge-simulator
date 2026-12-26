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
  promptText: string;
  expectedConcepts: string[];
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
}

export interface InterviewTurnRecord {
  id: string;
  submissionId: string | null;
  nonceId: string;
  turnNumber: number; // 1, 2, or 3
  questionText: string;
  answerText: string;
  evaluation: TurnEvaluation | null;
  durationSec: number;
  timestampSec: number;
  createdAt: string;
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
  MAX_TURNS: 3,
  NONCE_EXPIRY_MS: 8 * 60 * 1000,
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

export const CameraPromptRequestSchema = z.object({
  mode: z.enum(["tech_interview", "hr_interview"]).default("tech_interview"),
  confidenceLevel: z.enum(["audio_only", "camera_verified"]).default("audio_only"),
  domain: z.string().trim().max(40).optional(),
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
  durationSeconds: z.number().int().min(1).max(420),
  projectRef: z.string().trim().max(80).optional().nullable(),
});

export const CameraFinalizeSchema = z.object({
  submissionId: z.string().trim().min(6).max(80),
  nonceId: z.string().trim().min(6).max(80),
  durationSeconds: z.number().int().min(1).max(420),
  tabSwitches: z.number().int().min(0).max(200).default(0),
  unusualPauses: z.number().int().min(0).max(200).default(0),
  localTranscriptFallback: z.string().max(12_000).optional(),
});

export const CameraPatchSchema = z.object({
  visibility: z.enum(["private", "recruiter", "public"]).optional(),
  consentConfirmed: z.boolean().optional(),
  isPinned: z.boolean().optional(),
});
