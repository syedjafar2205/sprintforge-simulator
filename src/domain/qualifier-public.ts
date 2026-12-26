import type {
  QualifierCompanyTag,
  QualifierSection,
} from "./qualifier-types";

// Anchor: Monday Dec 7, 2026 at 04:00:00 AM IST (UTC+05:30) == 2026-12-06T22:30:00Z
export const QUALIFIER_WEEK_EPOCH_MS = Date.UTC(2026, 11, 6, 22, 30, 0);
export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface QualifierWeekInfo {
  currentWeek: number;
  weekStartedMs: number;
  nextRefreshMs: number;
  msUntilRefresh: number;
  countdownLabel: string;
}

export interface RedactedQualifierQuestion {
  id: string;
  mockNumber: number;
  section: QualifierSection;
  topic: string;
  companyTag: QualifierCompanyTag;
  difficulty: "Medium" | "Hard";
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  /** Populated only after server-side submission or single weak-spot answer check */
  answerIndex?: 0 | 1 | 2 | 3;
  /** Populated only after server-side submission or single weak-spot answer check */
  explanation?: string;
}

export interface RedactedQualifierMockSpec {
  id: string;
  mockNumber: number;
  title: string;
  companyPattern: string;
  subtitle: string;
  durationMinutes: number;
  passingScore: number;
  isFreeStarter: boolean;
  questions: RedactedQualifierQuestion[];
}

export function getQualifierWeekInfo(nowMs = Date.now()): QualifierWeekInfo {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const elapsed = Math.max(0, safeNow - QUALIFIER_WEEK_EPOCH_MS);
  const weekOffset = Math.floor(elapsed / ONE_WEEK_MS);
  const currentWeek = weekOffset + 1;
  const weekStartedMs = QUALIFIER_WEEK_EPOCH_MS + weekOffset * ONE_WEEK_MS;
  const nextRefreshMs = weekStartedMs + ONE_WEEK_MS;
  const msUntilRefresh = Math.max(0, nextRefreshMs - safeNow);

  const totalMins = Math.floor(msUntilRefresh / 60_000);
  const days = Math.floor(totalMins / (24 * 60));
  const hours = Math.floor((totalMins % (24 * 60)) / 60);
  const mins = totalMins % 60;
  const countdownLabel = `${days}d ${hours}h ${mins}m`;

  return {
    currentWeek,
    weekStartedMs,
    nextRefreshMs,
    msUntilRefresh,
    countdownLabel,
  };
}
