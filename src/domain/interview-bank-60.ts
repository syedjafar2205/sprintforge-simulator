import { INTERVIEW_BANK_JAVA } from "./interview-bank-java";
import { INTERVIEW_BANK_JAVA_PLACEMENT } from "./interview-bank-java-placement";
import { INTERVIEW_BANK_JAVA_PRO } from "./interview-bank-java-pro";
import { INTERVIEW_BANK_PYTHON } from "./interview-bank-python";
import { INTERVIEW_BANK_PYTHON_PLACEMENT } from "./interview-bank-python-placement";
import { INTERVIEW_BANK_PYTHON_PRO } from "./interview-bank-python-pro";
import { INTERVIEW_BANK_SQL } from "./interview-bank-sql";
import { INTERVIEW_BANK_SQL_PRO } from "./interview-bank-sql-pro";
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
  INTERVIEW_BANK_PYTHON_PLACEMENT,
  INTERVIEW_BANK_PYTHON_PRO,
  INTERVIEW_BANK_SQL,
  INTERVIEW_BANK_SQL_PRO,
  INTERVIEW_BANK_JAVA,
  INTERVIEW_BANK_JAVA_PLACEMENT,
  INTERVIEW_BANK_JAVA_PRO,
  canUnlockHint1,
  canUnlockHint2,
  canUnlockSolution,
  evaluateJavaInterviewAttempt,
  evaluateSqlInterviewAttempt,
  getInterviewBankStats,
};
export type { InterviewBankLang, InterviewBankQuestion, InterviewBankStats };

export const INTERVIEW_BANK_ALL: InterviewBankQuestion[] = [
  ...INTERVIEW_BANK_PYTHON,
  ...INTERVIEW_BANK_PYTHON_PLACEMENT,
  ...INTERVIEW_BANK_PYTHON_PRO,
  ...INTERVIEW_BANK_SQL,
  ...INTERVIEW_BANK_SQL_PRO,
  ...INTERVIEW_BANK_JAVA,
  ...INTERVIEW_BANK_JAVA_PLACEMENT,
  ...INTERVIEW_BANK_JAVA_PRO,
];

/** Backward-compatible export containing the full 360-question Coding Arena bank (120 Py + 120 Java + 120 SQL). */
export const INTERVIEW_BANK_60: InterviewBankQuestion[] = INTERVIEW_BANK_ALL;
