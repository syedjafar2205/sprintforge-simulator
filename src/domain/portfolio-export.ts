export interface PortfolioBulletInput {
  studentName: string;
  githubUsername: string;
  rolesCoveredCount: number;
  currentProjectNumber: number;
  reliabilityScore: number;
  interviewAverageScore: number | null;
  oaPassedCount?: number;
  oaLanguages?: string[];
  independentSolves?: number;
  masteredTopicIds?: string[];
  qualifierAttemptedCount?: number;
  qualifierQualifiedCount?: number;
  projectName?: string;
  projectDomain?: string;
  techStack?: string[];
  qualityReport?: {
    status: string;
    securityGrade: string;
    coveragePct: number;
  } | null;
  dailyDeliverables: Array<{
    title: string;
    roleName: string;
    projectNumber: number;
    sprintNumber: number;
    prUrl?: string;
    starSummary?: string;
  }>;
  completedSubtasks: Array<{
    title: string;
    ciStatus: string;
    prUrl?: string;
  }>;
  verificationHash: string;
}

function cleanDeliverableTitle(raw: string): string {
  return raw
    .trim()
    .replace(/^Day\s+\d+\s*[:·\-–—]?\s*/i, "")
    .replace(/^(Core\s+Happy\s+Flow|Negative\s+Edge\s+Checks|Full\s+Verification|STAR\s+Summary)\s*[:·\-–—]\s*/i, "")
    .replace(/\s*[·\-–—]\s*(Core\s+Happy\s+Flow|First\s+Working\s+Form\s*\/\s*Table|Negative\s+Edge\s+Checks|Edge\s+Guard|Full\s+Verification|STAR\s+Summary)$/i, "")
    .trim();
}

function formatFullSentence(raw: string): string {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;
}

/**
 * Builds crisp, realistic ATS software-engineering resume bullets strictly from
 * verified deliverables, code audits, assessments, and tech stacks ($0, zero AI API).
 */
export function buildPortfolioResumeBullets(
  input: PortfolioBulletInput
): string[] {
  const realDeliverables = input.dailyDeliverables.filter(
    (d) => d.title.trim() && !/^(saturday|sunday)\s+off$/i.test(d.title.trim())
  );
  const masteredIds = input.masteredTopicIds ?? [];
  const hasRealWork =
    realDeliverables.length > 0 ||
    input.completedSubtasks.length > 0 ||
    (input.oaPassedCount ?? 0) > 0 ||
    (input.independentSolves ?? 0) > 0 ||
    masteredIds.length > 0 ||
    (input.qualifierAttemptedCount ?? 0) > 0 ||
    input.interviewAverageScore !== null;

  if (!hasRealWork) {
    return [];
  }

  const projectHeadline = input.projectName
    ? input.projectName.split(":")[0].trim()
    : input.projectDomain ?? "full-stack web application";
  const stackSuffix =
    input.techStack && input.techStack.length > 0
      ? ` using ${input.techStack.slice(0, 4).join(", ")}`
      : "";
  const auditClause =
    input.qualityReport && input.qualityReport.coveragePct > 0
      ? input.qualityReport.status.toLowerCase() === "passed"
        ? `, passing automated security (${input.qualityReport.securityGrade}) and ${input.qualityReport.coveragePct}% code coverage gates`
        : `, with automated quality status "${input.qualityReport.status}" (security grade ${input.qualityReport.securityGrade}, ${input.qualityReport.coveragePct}% coverage)`
      : "";

  const bullets: string[] = [];

  if (realDeliverables.length > 0 || input.completedSubtasks.length > 0) {
    const primaryRoles = Array.from(
      new Set(realDeliverables.map((d) => d.roleName).filter(Boolean))
    );
    const roleSummary =
      primaryRoles.length > 0
        ? primaryRoles.slice(0, 2).join(" & ")
        : `${input.rolesCoveredCount}-role cross-functional squad`;
    bullets.push(
      `Engineered production deliverables on ${projectHeadline}${stackSuffix} as ${roleSummary}, maintaining ${input.reliabilityScore}% on-time milestone delivery${auditClause}.`
    );
  } else {
    bullets.push(
      `Completed verified engineering work on ${projectHeadline}${stackSuffix} across ${input.rolesCoveredCount} lifecycle workflows with ${input.reliabilityScore}% on-time delivery reliability.`
    );
  }

  for (const d of realDeliverables.slice(0, 4)) {
    const cleanTitle = cleanDeliverableTitle(d.title);
    const starSentence = d.starSummary ? formatFullSentence(d.starSummary) : "";
    if (starSentence && starSentence.length >= 24) {
      bullets.push(
        `Delivered "${cleanTitle}" (${d.roleName}): ${starSentence}`
      );
    } else {
      bullets.push(
        `Implemented and verified "${cleanTitle}" as ${d.roleName}, validating edge-case failures and regression guards.`
      );
    }
  }

  for (const sub of input.completedSubtasks.slice(
    0,
    Math.max(0, 4 - realDeliverables.length)
  )) {
    const passed = sub.ciStatus.toLowerCase() === "passed";
    bullets.push(
      `Shipped "${sub.title.trim()}" via peer-reviewed pull request${passed ? " with automated CI checks passing" : ""}.`
    );
  }

  if ((input.oaPassedCount ?? 0) > 0) {
    const verifiedLangs = (input.oaLanguages ?? [])
      .map((l) => l.trim())
      .filter(Boolean);
    const langClause =
      verifiedLangs.length > 0 ? ` (${verifiedLangs.join(", ")})` : "";
    bullets.push(
      `Solved ${input.oaPassedCount} timed Online Assessment coding challenges${langClause} passing 100% hidden unit test suites.`
    );
  }

  if (masteredIds.length > 0) {
    const trackTags = Array.from(
      new Set(
        masteredIds.map((id) => {
          if (id.startsWith("sql")) return "SQL & Indexing";
          if (id.startsWith("sd-") || id.startsWith("sys")) return "System Design";
          if (id.startsWith("algo")) return "Java & DSA";
          if (id.startsWith("py")) return "Python";
          if (id.startsWith("js") || id.startsWith("react") || id.startsWith("ts")) return "JS & React";
          if (id.startsWith("be") || id.startsWith("api")) return "Backend APIs";
          if (id.startsWith("qa") || id.startsWith("sec")) return "QA & Security";
          if (id.startsWith("dev") || id.startsWith("git")) return "Git & DevOps";
          return "Core Engineering";
        })
      )
    ).slice(0, 4);
    bullets.push(
      `Mastered ${masteredIds.length} interactive visual engineering lessons (${trackTags.join(", ")}) with hands-on sandbox execution.`
    );
  }

  if ((input.qualifierAttemptedCount ?? 0) > 0) {
    bullets.push(
      `Completed ${input.qualifierAttemptedCount} placement Qualifier mock exam(s) (${input.qualifierQualifiedCount ?? 0} qualified) across aptitude, SQL, and coding traps.`
    );
  }

  if (input.interviewAverageScore !== null) {
    bullets.push(
      `Achieved ${input.interviewAverageScore}% average score across structured technical and architectural STAR design reviews.`
    );
  }

  return bullets;
}

export interface AtsScoreBreakdown {
  totalPoints: number;
  learningsPoints: number;
  deliveryPoints: number;
  codingPoints: number;
  assessmentPoints: number;
  tierLabel: string;
  masteredLessonsCount: number;
}

export function computeVerifiedAtsScore(input: {
  masteredTopicIds?: string[];
  dailyDeliverablesCount: number;
  completedSubtasksCount: number;
  rolesCoveredCount: number;
  qualityPassed?: boolean;
  oaPassedCount?: number;
  independentSolves?: number;
  interviewAverageScore?: number | null;
  qualifierAttemptedCount?: number;
  qualifierQualifiedCount?: number;
}): AtsScoreBreakdown {
  const mastered = input.masteredTopicIds ?? [];
  const trackPrefixes = new Set(mastered.map((id) => id.split(/[-_]/)[0] || "core"));
  const learningsPoints = Math.min(
    25,
    mastered.length * 2 + (trackPrefixes.size >= 3 ? 5 : 0)
  );
  const hasShippedWork =
    input.dailyDeliverablesCount > 0 || input.completedSubtasksCount > 0;
  const deliveryPoints = hasShippedWork
    ? Math.min(
        35,
        input.dailyDeliverablesCount * 4 +
          input.completedSubtasksCount * 5 +
          (input.qualityPassed ? 8 : 0) +
          (input.rolesCoveredCount >= 3 ? 5 : 0)
      )
    : 0;
  const codingPoints = Math.min(
    20,
    (input.oaPassedCount ?? 0) * 4 + (input.independentSolves ?? 0) * 2
  );
  const assessmentPoints = Math.min(
    20,
    Math.round(((input.interviewAverageScore ?? 0) / 100) * 12) +
      (input.qualifierQualifiedCount ?? 0) * 4 +
      ((input.qualifierAttemptedCount ?? 0) > 0 ? 4 : 0)
  );
  const totalPoints = Math.min(
    100,
    learningsPoints + deliveryPoints + codingPoints + assessmentPoints
  );
  const tierLabel =
    totalPoints >= 80
      ? "Interview Ready"
      : totalPoints >= 50
        ? "Strong Builder"
        : totalPoints >= 20
          ? "Rising Apprentice"
          : "Getting Started";

  return {
    totalPoints,
    learningsPoints,
    deliveryPoints,
    codingPoints,
    assessmentPoints,
    tierLabel,
    masteredLessonsCount: mastered.length,
  };
}
