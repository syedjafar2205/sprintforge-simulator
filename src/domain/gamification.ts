export interface StudentXpInput {
  shippedDaysCount: number;
  codingSolvedCount: number;
  examsPassedCount?: number;
  mocksQualifiedCount: number;
  visualLessonsDone: number;
  rolesCoveredCount: number;
}

export interface StudentStreakAndXpSummary {
  xp: number;
  streakDays: number;
  rankLabel: string;
}

/**
 * Computes transparent placement XP & practice streak at ₹0 from real completed work.
 */
export function computeStudentStreakAndXp(input: StudentXpInput): StudentStreakAndXpSummary {
  const shipped = Math.max(0, input.shippedDaysCount);
  const solved = Math.max(0, input.codingSolvedCount);
  const exams = Math.max(0, input.examsPassedCount ?? 0);
  const mocks = Math.max(0, input.mocksQualifiedCount);
  const lessons = Math.max(0, input.visualLessonsDone);
  const roles = Math.max(0, input.rolesCoveredCount);

  const xp =
    shipped * 40 +
    solved * 25 +
    exams * 50 +
    mocks * 100 +
    lessons * 10 +
    Math.max(0, roles - 1) * 35;

  // Activity milestone count derived from completed work units (not raw calendar-day login history).
  // Kept under `streakDays` for backwards compatibility with existing dashboard & portfolio consumers.
  const activityUnits =
    shipped + Math.floor(solved / 3) + exams + mocks + Math.floor(lessons / 5);
  const streakDays = activityUnits === 0 ? 0 : Math.min(30, Math.max(1, activityUnits));

  const rankLabel =
    xp >= 1000
      ? "Tier-1 Contender"
      : xp >= 450
        ? "Placement Ready"
        : xp >= 120
          ? "Sprint Contender"
          : "Starter Builder";

  return { xp, streakDays, rankLabel };
}

export function buildQualifierShareCardText(params: {
  mockNumber: number;
  title: string;
  score: number;
  total: number;
  qualified: boolean;
  aptitudeScore: number;
  codingScore: number;
  aptitudeTotal?: number;
  codingTotal?: number;
}): string {
  const status = params.qualified ? "QUALIFIED ✓" : "COMPLETED";
  const aptitudeTotal = params.aptitudeTotal ?? 15;
  const codingTotal = params.codingTotal ?? 15;
  return [
    `RoleLoop Placement Qualifier #${params.mockNumber} — ${status}`,
    `${params.title}: ${params.score}/${params.total} (Aptitude ${params.aptitudeScore}/${aptitudeTotal} · Coding ${params.codingScore}/${codingTotal})`,
    `Practice Visual Core CS + 360 Coding Challenges + Live Company Sprints on RoleLoop Pro: https://www.roleloop.in/mock-tests`,
  ].join("\n");
}

export function buildQualifierWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildAchievementLinkedInUrl(text: string): string {
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
}

export function buildCodingArenaShareText(params: {
  lang: string;
  challengeTitle: string;
  solvedCount: number;
}): string {
  return [
    `Solved "${params.challengeTitle}" (${params.lang.toUpperCase()}) on RoleLoop Coding Arena!`,
    `Progress: ${params.solvedCount}/360 Challenges · Browser Execution & Step-by-Step Proofs`,
    `Try it yourself: https://www.roleloop.in/challenges`,
  ].join("\n");
}
