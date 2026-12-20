export interface JdSkillGap {
  skill: string;
  status: "matched" | "gap";
  evidence?: string;
  recommendedHref: string;
  recommendedLabel: string;
}

export interface JdMatchReport {
  matchPct: number;
  detectedKeywords: number;
  matchedCount: number;
  items: JdSkillGap[];
  tailoredPitch: string;
}

interface JdSkillRule {
  skill: string;
  jdTerms: string[];
  proofTerms: string[];
  alwaysVerifiedIf?: (ctx: JdCandidateSignals) => string | null;
  recommendedHref: string;
  recommendedLabel: string;
}

export interface JdCandidateSignals {
  resumeBullets: string[];
  rolesCoveredCount: number;
  currentProjectNumber: number;
  reliabilityScore: number;
  oaPassedCount: number;
  interviewAverageScore: number | null;
}

const JD_SKILL_RULES: JdSkillRule[] = [
  {
    skill: "REST APIs & Backend Validation",
    jdTerms: ["api", "rest", "backend", "node", "java", "spring", "python", "fastapi", "endpoint", "http"],
    proofTerms: ["backend", "api", "postman", "400", "200", "endpoint", "server"],
    alwaysVerifiedIf: (c) =>
      c.rolesCoveredCount >= 3 ? `Verified across ${c.rolesCoveredCount}/14 sprint role rotations` : null,
    recommendedHref: "/learn?track=java&phase=1",
    recommendedLabel: "Study API & Java Track",
  },
  {
    skill: "SQL, PostgreSQL & Query Tuning",
    jdTerms: ["sql", "postgres", "postgresql", "database", "index", "join", "query", "schema", "rdbms"],
    proofTerms: ["sql", "postgres", "schema", "index", "db", "data"],
    recommendedHref: "/learn?track=sql&phase=1",
    recommendedLabel: "Practice SQL Track",
  },
  {
    skill: "React, TypeScript & Responsive Frontend",
    jdTerms: ["react", "next", "nextjs", "typescript", "javascript", "frontend", "css", "tailwind", "ui", "responsive"],
    proofTerms: ["frontend", "react", "ui", "ux", "responsive", "mobile", "figma"],
    recommendedHref: "/learn?track=js_react&phase=1",
    recommendedLabel: "Study JS & React Track",
  },
  {
    skill: "Data Structures, Algorithms & Problem Solving",
    jdTerms: ["dsa", "algorithm", "algorithms", "coding", "complexity", "problem solving", "binary search", "data structures"],
    proofTerms: ["oa", "judge", "hidden test", "algorithm", "python", "js"],
    alwaysVerifiedIf: (c) =>
      c.oaPassedCount > 0 ? `${c.oaPassedCount} OA judges passed (100% hidden tests)` : null,
    recommendedHref: "/playground",
    recommendedLabel: "Solve 40 OA Judges",
  },
  {
    skill: "Security, Auth & OWASP Hygiene",
    jdTerms: ["security", "auth", "owasp", "xss", "csrf", "sql injection", "idor", "rbac"],
    proofTerms: ["security", "appsec", "auth", "idor", "csrf", "xss", "sqli", "owasp"],
    recommendedHref: "/tools?tool=github",
    recommendedLabel: "Complete Spot 2 Bugs Security PRs",
  },
  {
    skill: "Git Workflows, Code Review & CI/CD",
    jdTerms: ["git", "github", "pull request", "code review", "ci/cd", "ci", "devops", "docker", "deploy"],
    proofTerms: ["ci", "pr", "github", "devops", "verified", "shipped"],
    alwaysVerifiedIf: (c) =>
      c.reliabilityScore >= 50 ? `${c.reliabilityScore}% sprint delivery reliability & CI proof` : null,
    recommendedHref: "/tools?tool=github",
    recommendedLabel: "Practice Git & PR Lab",
  },
  {
    skill: "QA Testing, Edge Cases & Reliability",
    jdTerms: ["qa", "testing", "playwright", "vitest", "jest", "regression", "unit test", "e2e"],
    proofTerms: ["qa", "test", "ci", "regression", "edge", "verify"],
    recommendedHref: "/learn?track=devops&phase=1",
    recommendedLabel: "Study QA & CI/CD Track",
  },
  {
    skill: "Agile Sprints, Ownership & STAR Communication",
    jdTerms: ["agile", "scrum", "jira", "sprint", "ownership", "communication", "stakeholder", "collaboration"],
    proofTerms: ["sprint", "star", "mock interview", "role", "jira", "reliability"],
    alwaysVerifiedIf: (c) =>
      c.interviewAverageScore !== null
        ? `${c.interviewAverageScore}% Mock STAR Interview average`
        : c.rolesCoveredCount > 0
          ? `${c.rolesCoveredCount}/14 agile squad roles practiced`
          : null,
    recommendedHref: "/interviews",
    recommendedLabel: "Complete STAR Interview",
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTerm(text: string, term: string): boolean {
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(term)}(?=$|[^a-z0-9])`, "i");
  return pattern.test(text);
}

export function analyzeJdMatch(
  jdText: string,
  signals: JdCandidateSignals
): JdMatchReport {
  const normalizedJd = jdText.trim();
  const corpus = signals.resumeBullets.join(" \n ");

  const relevantRules = JD_SKILL_RULES.filter((r) =>
    r.jdTerms.some((term) => hasTerm(normalizedJd, term))
  );
  const rulesToScore = relevantRules.length > 0 ? relevantRules : JD_SKILL_RULES.slice(0, 5);

  const items: JdSkillGap[] = rulesToScore.map((rule) => {
    const bulletMatch = rule.proofTerms.some((t) => hasTerm(corpus, t));
    const signalEvidence = rule.alwaysVerifiedIf?.(signals) ?? null;
    if (bulletMatch || signalEvidence) {
      return {
        skill: rule.skill,
        status: "matched",
        evidence:
          signalEvidence ??
          `Backed by verified sprint deliverables in your Proof Portfolio`,
        recommendedHref: rule.recommendedHref,
        recommendedLabel: rule.recommendedLabel,
      };
    }
    return {
      skill: rule.skill,
      status: "gap",
      recommendedHref: rule.recommendedHref,
      recommendedLabel: rule.recommendedLabel,
    };
  });

  const matchedCount = items.filter((i) => i.status === "matched").length;
  const matchPct = items.length > 0 ? Math.round((matchedCount / items.length) * 100) : 0;

  const topMatched = items
    .filter((i) => i.status === "matched")
    .map((i) => i.skill)
    .slice(0, 3);
  const firstGap = items.find((i) => i.status === "gap");

  const tailoredPitch =
    topMatched.length > 0
      ? `Proven across ${signals.rolesCoveredCount}/14 real SDLC sprint roles (${signals.reliabilityScore}% reliability) with verified proof in ${topMatched.join(", ")}.${firstGap ? ` Closing "${firstGap.skill}" raises match score to 100%.` : " Ready to apply directly with verified portfolio proof!"}`
      : `Complete 1-2 sprint deliverables, OA judges, and mock interviews to unlock verified proof coverage for this role.`;

  return {
    matchPct,
    detectedKeywords: rulesToScore.length,
    matchedCount,
    items,
    tailoredPitch,
  };
}
