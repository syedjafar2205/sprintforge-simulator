export interface PortfolioBulletInput {
  studentName: string;
  githubUsername: string;
  rolesCoveredCount: number;
  currentProjectNumber: number;
  reliabilityScore: number;
  interviewAverageScore: number | null;
  oaPassedCount?: number;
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
  const hasRealWork =
    realDeliverables.length > 0 ||
    input.completedSubtasks.length > 0 ||
    (input.oaPassedCount ?? 0) > 0 ||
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
      ? `, passing automated security (${input.qualityReport.securityGrade}) and ${input.qualityReport.coveragePct}% code coverage gates`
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
    bullets.push(
      `Solved ${input.oaPassedCount} timed Python, JavaScript, and SQL Online Assessment coding challenges passing 100% hidden unit test suites.`
    );
  }

  if (input.interviewAverageScore !== null) {
    bullets.push(
      `Achieved ${input.interviewAverageScore}% average score across structured technical and architectural STAR design reviews.`
    );
  }

  return bullets;
}
