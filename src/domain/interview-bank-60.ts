import { INTERVIEW_BANK_JAVA } from "./interview-bank-java";
import { INTERVIEW_BANK_PYTHON } from "./interview-bank-python";
import { INTERVIEW_BANK_SQL } from "./interview-bank-sql";
import {
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
  type InterviewBankLang,
  type InterviewBankQuestion,
  type InterviewBankStats,
} from "./interview-bank-types";

export {
  INTERVIEW_BANK_PYTHON,
  INTERVIEW_BANK_SQL,
  INTERVIEW_BANK_JAVA,
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
};
export type { InterviewBankLang, InterviewBankQuestion, InterviewBankStats };

export const INTERVIEW_BANK_60: InterviewBankQuestion[] = [
  ...INTERVIEW_BANK_PYTHON,
  ...INTERVIEW_BANK_SQL,
  ...INTERVIEW_BANK_JAVA,
];
