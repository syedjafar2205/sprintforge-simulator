export interface SkillRecommendation {
  skill: string;
  detected: boolean;
  actionTitle: string;
  actionSubtitle: string;
  href: string;
}

export interface ResumeMatchResult {
  detectedSkills: string[];
  missingSkills: string[];
  readinessPct: number;
  recommendations: SkillRecommendation[];
}

const SKILL_RULES: Array<{
  skill: string;
  pattern: RegExp;
  actionTitle: string;
  actionSubtitle: string;
  href: string;
}> = [
  {
    skill: "Python",
    pattern: /\b(python|django|flask|fastapi|pandas|numpy)\b/i,
    actionTitle: "Python Zero-to-Hero & 120 Arena Problems",
    actionSubtitle: "Strengthen Python fundamentals, data structures & interview coding.",
    href: "/challenges",
  },
  {
    skill: "Java",
    pattern: /\b(java|spring\s*boot|jvm|maven|gradle|hibernate)\b/i,
    actionTitle: "Java Zero-to-Hero Visual Track",
    actionSubtitle: "Master JVM, OOP, Collections, and top campus Java coding patterns.",
    href: "/learn",
  },
  {
    skill: "SQL & Databases",
    pattern: /\b(sql|postgres|postgresql|mysql|mongodb|database|dbms)\b/i,
    actionTitle: "SQL Visual Track & Live SQL Lab",
    actionSubtitle: "Practice JOINs, GROUP BY, Window Functions & real Postgres queries.",
    href: "/tools",
  },
  {
    skill: "JavaScript / React",
    pattern: /\b(javascript|typescript|react|next\.?js|node\.?js|html|css)\b/i,
    actionTitle: "Frontend & Full-Stack Sprint Workspace",
    actionSubtitle: "Ship real UI features, fix edge cases & run automated checks.",
    href: "/workspace",
  },
  {
    skill: "REST APIs",
    pattern: /\b(rest|api|graphql|postman|express|endpoint|http)\b/i,
    actionTitle: "API Sandbox & Backend Sprint Tasks",
    actionSubtitle: "Test GET/POST/PUT payloads, auth headers & 400 validation guards.",
    href: "/tools",
  },
  {
    skill: "Git & Code Review",
    pattern: /\b(git|github|gitlab|pull\s*request|ci\/cd|docker)\b/i,
    actionTitle: "Git Merge Lab & PR Gate Practice",
    actionSubtitle: "Resolve real merge conflicts and pass CI quality checks.",
    href: "/tools",
  },
  {
    skill: "DSA & Problem Solving",
    pattern: /\b(dsa|data\s*structures|algorithms|Coding Arena|binary\s*search|dynamic\s*programming)\b/i,
    actionTitle: "Must-Do 75 Placement Coding Ladder",
    actionSubtitle: "Solve curated Easy -> Medium -> Hard problems with live test cases.",
    href: "/challenges",
  },
  {
    skill: "Generative AI / LLMs",
    pattern: /\b(ai|llm|rag|langchain|openai|gemini|machine\s*learning|ml)\b/i,
    actionTitle: "Generative & Agentic AI Academy",
    actionSubtitle: "Build RAG pipelines, tool-calling agents & 25 real AI projects.",
    href: "/ai-academy",
  },
];

export function analyzeResumeSkillsClientSide(resumeText: string): ResumeMatchResult {
  const clean = (resumeText || "").trim();
  const detectedSkills: string[] = [];
  const missingSkills: string[] = [];
  const recommendations: SkillRecommendation[] = [];

  for (const rule of SKILL_RULES) {
    const found = clean.length > 0 && rule.pattern.test(clean);
    if (found) {
      detectedSkills.push(rule.skill);
    } else {
      missingSkills.push(rule.skill);
    }
    recommendations.push({
      skill: rule.skill,
      detected: found,
      actionTitle: rule.actionTitle,
      actionSubtitle: rule.actionSubtitle,
      href: rule.href,
    });
  }

  // Prioritize missing core skills first so the student knows what to learn next
  recommendations.sort((a, b) => Number(a.detected) - Number(b.detected));

  const readinessPct =
    SKILL_RULES.length > 0
      ? Math.round((detectedSkills.length / SKILL_RULES.length) * 100)
      : 0;

  return {
    detectedSkills,
    missingSkills,
    readinessPct,
    recommendations: recommendations.slice(0, 4),
  };
}
