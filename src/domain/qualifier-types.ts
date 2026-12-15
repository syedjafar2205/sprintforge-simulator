export type QualifierSection = "aptitude" | "coding";

export type QualifierCompanyTag =
  | "National Campus OA"
  | "Enterprise IT"
  | "Graduate Tech OA"
  | "Consulting Tech"
  | "Core Campus OA"
  | "Digital Engineering"
  | "Product Craft"
  | "All-MNC Placement";

export interface QualifierQuestion {
  id: string;
  mockNumber: number;
  section: QualifierSection;
  topic: string;
  companyTag: QualifierCompanyTag;
  difficulty: "Medium" | "Hard";
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface QualifierMockSpec {
  id: string;
  mockNumber: number;
  title: string;
  companyPattern: string;
  subtitle: string;
  durationMinutes: number;
  passingScore: number;
  isFreeStarter: boolean;
  questions: QualifierQuestion[];
}

export interface QualifierEvaluationSummary {
  mockId: string;
  mockNumber: number;
  score: number;
  total: number;
  aptitudeScore: number;
  aptitudeTotal: number;
  codingScore: number;
  codingTotal: number;
  percentage: number;
  qualified: boolean;
  attemptedCount: number;
}

export const QUALIFIER_DURATION_MINUTES = 45;
export const QUALIFIER_PASSING_SCORE = 20;

export function evaluateQualifierAnswers(
  mock: QualifierMockSpec,
  answers: Record<string, number>
): QualifierEvaluationSummary {
  let aptitudeScore = 0;
  let codingScore = 0;
  let aptitudeTotal = 0;
  let codingTotal = 0;
  let attemptedCount = 0;

  for (const q of mock.questions) {
    if (q.section === "aptitude") aptitudeTotal += 1;
    else codingTotal += 1;

    const chosen = answers[q.id];
    if (typeof chosen === "number" && chosen >= 0 && chosen <= 3) {
      attemptedCount += 1;
      if (chosen === q.answerIndex) {
        if (q.section === "aptitude") aptitudeScore += 1;
        else codingScore += 1;
      }
    }
  }

  const score = aptitudeScore + codingScore;
  const total = mock.questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  return {
    mockId: mock.id,
    mockNumber: mock.mockNumber,
    score,
    total,
    aptitudeScore,
    aptitudeTotal,
    codingScore,
    codingTotal,
    percentage,
    qualified: score >= mock.passingScore,
    attemptedCount,
  };
}
