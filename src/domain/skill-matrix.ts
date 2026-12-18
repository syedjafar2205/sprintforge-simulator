export type SkillVerificationLevel = "not_started" | "practicing" | "verified";

export interface SkillCompetencyItem {
  id: string;
  label: string;
  level: SkillVerificationLevel;
  evidenceSummary: string;
  practiceHref: string;
  practiceLabel: string;
}

export interface EvidenceSkillMatrixInput {
  masteredTopicIds: string[];
  oaPassedCount: number;
  independentSolves: number;
  dailyDeliverablesCount: number;
  completedSubtasksCount: number;
  bugDrillsSolvedCount?: number;
  rolesCoveredCount: number;
  qualifierQualifiedCount: number;
  interviewAverageScore: number;
  publishedWorkflowsCount: number;
  hasQualityGatePass: boolean;
}

export interface EvidenceSkillMatrixResult {
  skills: SkillCompetencyItem[];
  verifiedCount: number;
  practicingCount: number;
  nextRecommendedSkill: SkillCompetencyItem;
}

function countTopicsMatching(ids: string[], pattern: RegExp): number {
  let count = 0;
  for (const id of ids) {
    if (pattern.test(id)) count += 1;
  }
  return count;
}

/**
 * Pure, honest, evidence-backed engineering skill matrix.
 * Never inflates progress: a skill only reaches "verified" when backed by
 * real completed lessons, passing code runs, sprint deliverables, or assessments.
 */
export function computeEvidenceSkillMatrix(
  input: EvidenceSkillMatrixInput
): EvidenceSkillMatrixResult {
  const topics = input.masteredTopicIds ?? [];

  const sqlLessons = countTopicsMatching(topics, /^(sql|data_eng|db)/i);
  const dsaLessons = countTopicsMatching(topics, /^(algo|java|python|dsa)/i);
  const backendLessons = countTopicsMatching(topics, /^(backend|api|node|js_react)/i);
  const gitLessons = countTopicsMatching(topics, /^(git|devops|linux|cloud)/i);
  const qaSecLessons = countTopicsMatching(topics, /^(qa|sec|cyber|test)/i);
  const sysDesignLessons = countTopicsMatching(topics, /^(sd-|sysdesign|core_cs)/i);
  const aiLessons = countTopicsMatching(topics, /^(ai-|agent|llm|rag)/i);

  const skills: SkillCompetencyItem[] = [
    {
      id: "sql-databases",
      label: "SQL & Databases",
      level:
        sqlLessons >= 5 && input.dailyDeliverablesCount >= 2
          ? "verified"
          : sqlLessons >= 1 || input.dailyDeliverablesCount >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary:
        sqlLessons > 0
          ? `${sqlLessons} SQL/DB lessons mastered · ${input.dailyDeliverablesCount} sprint deliverables`
          : "No SQL visual lessons or DB sprint checks completed yet",
      practiceHref: "/learn?track=sql",
      practiceLabel: "Practice SQL Track",
    },
    {
      id: "dsa-coding",
      label: "DSA & Problem Solving",
      level:
        input.oaPassedCount >= 3 || input.independentSolves >= 5
          ? "verified"
          : input.oaPassedCount >= 1 || input.independentSolves >= 1 || dsaLessons >= 2
            ? "practicing"
            : "not_started",
      evidenceSummary:
        input.oaPassedCount > 0 || input.independentSolves > 0
          ? `${input.oaPassedCount} OA judges passed · ${input.independentSolves} independent solves`
          : dsaLessons > 0
            ? `${dsaLessons} Python/Java visual lessons mastered`
            : "No timed coding challenges passed yet",
      practiceHref: "/challenges",
      practiceLabel: "Open Coding Arena",
    },
    {
      id: "backend-apis",
      label: "Backend & REST APIs",
      level:
        input.dailyDeliverablesCount >= 3 && input.rolesCoveredCount >= 2
          ? "verified"
          : input.dailyDeliverablesCount >= 1 || backendLessons >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary:
        input.dailyDeliverablesCount > 0
          ? `${input.dailyDeliverablesCount} sprint tasks shipped across ${input.rolesCoveredCount} role(s)`
          : backendLessons > 0
            ? `${backendLessons} backend/web lessons mastered`
            : "Complete Day 1 sprint task in My Work to start verifying",
      practiceHref: "/workspace",
      practiceLabel: "Open My Work",
    },
    {
      id: "production-debugging",
      label: "Production Debugging",
      level:
        (input.bugDrillsSolvedCount ?? 0) >= 3 ||
        input.completedSubtasksCount >= 3 ||
        (input.dailyDeliverablesCount >= 2 && input.oaPassedCount >= 2)
          ? "verified"
          : (input.bugDrillsSolvedCount ?? 0) >= 1 ||
              input.completedSubtasksCount >= 1 ||
              input.dailyDeliverablesCount >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary:
        (input.bugDrillsSolvedCount ?? 0) > 0 || input.completedSubtasksCount > 0
          ? `${input.bugDrillsSolvedCount ?? 0} bug drill(s) fixed · ${input.completedSubtasksCount} subtask(s) verified`
          : "Solve real production incident tickets in Bug Drills",
      practiceHref: "/playground?lab=bug_drills",
      practiceLabel: "Open Bug Drills",
    },
    {
      id: "git-terminal",
      label: "Git & Terminal Workflow",
      level:
        gitLessons >= 3 && input.dailyDeliverablesCount >= 2
          ? "verified"
          : gitLessons >= 1 || input.dailyDeliverablesCount >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary:
        gitLessons > 0
          ? `${gitLessons} Git/DevOps lessons mastered`
          : "Practice branching, merge conflicts & CLI logs in Git Lab",
      practiceHref: "/playground?lab=git_linux",
      practiceLabel: "Open Git & Linux Lab",
    },
    {
      id: "qa-security",
      label: "QA, Testing & Security",
      level:
        input.hasQualityGatePass || (qaSecLessons >= 3 && input.qualifierQualifiedCount >= 1)
          ? "verified"
          : qaSecLessons >= 1 || input.qualifierQualifiedCount >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary: input.hasQualityGatePass
        ? "Passed Quality & Security Gate verification"
        : qaSecLessons > 0
          ? `${qaSecLessons} QA/Security lessons mastered`
          : "Pass a Qualifier Mock or QA/Security visual track",
      practiceHref: "/qualifier",
      practiceLabel: "Take Qualifier Test",
    },
    {
      id: "system-design",
      label: "System Design & Architecture",
      level:
        sysDesignLessons >= 4 && input.interviewAverageScore >= 70
          ? "verified"
          : sysDesignLessons >= 1 || input.interviewAverageScore >= 50
            ? "practicing"
            : "not_started",
      evidenceSummary:
        sysDesignLessons > 0
          ? `${sysDesignLessons} System Design lessons · ${input.interviewAverageScore}% mock interview avg`
          : "Explore System Design Sim & Architecture track",
      practiceHref: "/playground?lab=sysdesign",
      practiceLabel: "Open System Design Sim",
    },
    {
      id: "ai-workflows",
      label: "AI & Agentic Workflows",
      level:
        input.publishedWorkflowsCount >= 1 && aiLessons >= 2
          ? "verified"
          : input.publishedWorkflowsCount >= 1 || aiLessons >= 1
            ? "practicing"
            : "not_started",
      evidenceSummary:
        input.publishedWorkflowsCount > 0
          ? `${input.publishedWorkflowsCount} live AI workflow(s) published · ${aiLessons} AI lessons`
          : aiLessons > 0
            ? `${aiLessons} AI & Agentic AI lessons mastered`
            : "Build & evaluate an AI workflow or AI Lab",
      practiceHref: "/workflows",
      practiceLabel: "Open AI Workflows",
    },
  ];

  const verifiedCount = skills.filter((s) => s.level === "verified").length;
  const practicingCount = skills.filter((s) => s.level === "practicing").length;

  // Recommend first "practicing" skill to push over the line, or first "not_started", else fallback
  const nextRecommendedSkill =
    skills.find((s) => s.level === "practicing") ??
    skills.find((s) => s.level === "not_started") ??
    skills[0];

  return {
    skills,
    verifiedCount,
    practicingCount,
    nextRecommendedSkill,
  };
}
