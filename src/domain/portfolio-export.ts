export interface PortfolioBulletInput {
  studentName: string;
  githubUsername: string;
  rolesCoveredCount: number;
  currentProjectNumber: number;
  reliabilityScore: number;
  interviewAverageScore: number | null;
  oaPassedCount?: number;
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

/**
 * Deterministically builds clean, recruiter-ready ATS resume bullet points
 * strictly from verified sprint deliverables & metrics ($0, zero AI API).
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

  const bullets: string[] = [
    `Delivered production-style 2-week engineering sprints across ${input.rolesCoveredCount}/14 IT MNC roles (Project ${input.currentProjectNumber}/100) with ${input.reliabilityScore}% on-time delivery reliability.`,
  ];

  for (const d of realDeliverables.slice(0, 4)) {
    const cleanTitle = d.title.trim();
    const starNote = d.starSummary
      ? ` — ${d.starSummary.replace(/\s+/g, " ").slice(0, 110).trim()}`
      : "";
    const prNote = d.prUrl ? ` (${d.prUrl})` : "";
    bullets.push(
      `[${d.roleName}] Built & verified "${cleanTitle}" in Project ${d.projectNumber} Sprint ${d.sprintNumber}${starNote}${prNote}.`
    );
  }

  for (const sub of input.completedSubtasks.slice(0, Math.max(0, 4 - realDeliverables.length))) {
    bullets.push(
      `Shipped verified sprint subtask "${sub.title}" with CI verification (${sub.ciStatus})${sub.prUrl ? ` (${sub.prUrl})` : ""}.`
    );
  }

  if ((input.oaPassedCount ?? 0) > 0) {
    bullets.push(
      `Cleared ${input.oaPassedCount} browser-executed Python/JS/SQL Online Assessment challenges with 100% hidden test-case verification.`
    );
  }

  if (input.interviewAverageScore !== null) {
    bullets.push(
      `Completed structured engineering mock interviews with ${input.interviewAverageScore}% average STAR rubric score (${input.reliabilityScore}% delivery reliability · Proof ID: ${input.verificationHash}).`
    );
  } else {
    bullets.push(
      `Verified delivery record across ${input.rolesCoveredCount}/14 engineering roles with ${input.reliabilityScore}% on-time reliability (@${input.githubUsername} · Proof ID: ${input.verificationHash}).`
    );
  }

  return bullets;
}
