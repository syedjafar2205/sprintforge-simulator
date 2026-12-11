import { buildPortfolioShareUrl } from "./portfolio-share";

export type AtsResumeSectionKey =
  | "summary"
  | "education"
  | "skills"
  | "experience"
  | "projects"
  | "achievements";

export type AtsResumeTemplateStyle =
  | "classic_serif"
  | "modern_sans"
  | "compact_tech";

export interface AtsResumeItem {
  id: string;
  title: string;
  subtitleOrStack: string;
  dateOrMeta: string;
  bullets: string[];
}

export interface AtsResumeData {
  fullName: string;
  phone: string;
  email: string;
  links: string;
  summaryText: string;
  educationSchool: string;
  educationDegree: string;
  educationYears: string;
  skillsLines: string[];
  experiences: AtsResumeItem[];
  projects: AtsResumeItem[];
  achievements: string[];
  sectionOrder: AtsResumeSectionKey[];
  enabledSections: Record<AtsResumeSectionKey, boolean>;
  templateStyle: AtsResumeTemplateStyle;
}

export const ATS_SECTION_LABELS: Record<AtsResumeSectionKey, string> = {
  summary: "Professional Summary",
  education: "Education",
  skills: "Technical Skills",
  experience: "Experience / Internships",
  projects: "Verified Engineering Projects",
  achievements: "Achievements & Certifications",
};

export interface DefaultAtsResumeSeed {
  username: string;
  studentName?: string;
  college?: string;
  graduationYear?: number;
  projectTitle?: string;
  techStack?: string[];
  rolesCoveredCount?: number;
  oaPassedCount?: number;
  independentSolves?: number;
  atsScore?: number;
  verificationHash?: string;
  resumeBullets: string[];
}

export function buildDefaultAtsResumeData(
  seed: DefaultAtsResumeSeed
): AtsResumeData {
  const cleanName = (seed.studentName ?? seed.username)
    .replace(/\s*\(Interactive Demo\)/gi, "")
    .trim();
  const stackCsv =
    seed.techStack && seed.techStack.length > 0
      ? seed.techStack.join(", ")
      : "Java, Python, SQL (PostgreSQL), TypeScript, React, REST APIs, Git";
  const proofUrl = buildPortfolioShareUrl(seed.username).replace(/^https?:\/\//, "");
  const gradYear = seed.graduationYear ?? 2026;
  const startYear = gradYear - 4;

  const projectBullets =
    seed.resumeBullets.length > 0
      ? seed.resumeBullets.slice(0, 4)
      : [
          "Engineered production sprint deliverables across backend, database, and UI verification suites achieving 94% automated coverage.",
          "Implemented atomic database constraints and input validation guards to eliminate race conditions under concurrent load.",
        ];

  return {
    fullName: cleanName.toUpperCase(),
    phone: "+91 98765 43210",
    email: `${seed.username.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@student.edu.in`,
    links: `github.com/${seed.username} | ${proofUrl}`,
    summaryText: `Computer Science undergraduate with verified hands-on engineering across ${seed.rolesCoveredCount ?? 1}/14 SDLC workflow roles, ${seed.independentSolves ?? 0} independent coding challenges solved, and ${seed.oaPassedCount ?? 0} proctored coding exams passed.`,
    educationSchool: seed.college?.trim() || "Engineering Institute of Technology",
    educationDegree: "B.Tech in Computer Science & Engineering",
    educationYears: `${startYear} – ${gradYear}`,
    skillsLines: [
      `Languages & Core CS: Java, Python, TypeScript, SQL, OS, DBMS, Computer Networks, OOPs`,
      `Frameworks & Tools: ${stackCsv}`,
    ],
    experiences: [
      {
        id: "exp-roleloop-1",
        title: "Software Engineering Sprint Fellow",
        subtitleOrStack: "RoleLoop Simulated Engineering Workplace",
        dateOrMeta: "2026 · Remote",
        bullets: projectBullets.slice(0, 2),
      },
    ],
    projects: [
      {
        id: "proj-roleloop-1",
        title: seed.projectTitle?.trim() || "ShopFast Flash-Sale & Payment Reliability Engine",
        subtitleOrStack: stackCsv,
        dateOrMeta: `ATS Proof ${seed.atsScore ?? 90}/100`,
        bullets:
          projectBullets.length > 2
            ? projectBullets.slice(2, 4)
            : projectBullets.slice(0, 2),
      },
    ],
    achievements: [
      `Solved ${seed.independentSolves ?? 0} Coding Arena challenges across Python, Java & SQL and passed ${seed.oaPassedCount ?? 0} auto-graded exams.`,
      `Verified Engineering Proof Hash: ${seed.verificationHash ?? "ROLELOOP-VERIFIED"} (${proofUrl}).`,
    ],
    sectionOrder: [
      "education",
      "skills",
      "experience",
      "projects",
      "achievements",
      "summary",
    ],
    enabledSections: {
      summary: false,
      education: true,
      skills: true,
      experience: true,
      projects: true,
      achievements: true,
    },
    templateStyle: "classic_serif",
  };
}

export interface AtsAuditCheck {
  id: string;
  label: string;
  pts: number;
  ok: boolean;
  tip: string;
}

/**
 * Deterministic ₹0 ATS readiness audit (out of 100) checking real parser & recruiter standards.
 */
export function evaluateAtsResumeScore(data: AtsResumeData): {
  score: number;
  checks: AtsAuditCheck[];
} {
  const activeBullets: string[] = [];
  if (data.enabledSections.experience) {
    for (const exp of data.experiences) {
      activeBullets.push(...exp.bullets.filter((b) => b.trim().length > 0));
    }
  }
  if (data.enabledSections.projects) {
    for (const proj of data.projects) {
      activeBullets.push(...proj.bullets.filter((b) => b.trim().length > 0));
    }
  }
  const activeAchievements = data.enabledSections.achievements
    ? data.achievements.filter((a) => a.trim().length > 0)
    : [];

  const hasContact =
    data.fullName.trim().length >= 2 &&
    data.email.includes("@") &&
    data.phone.trim().length >= 8 &&
    data.links.trim().length >= 6;

  const hasMetrics = activeBullets.some((b) =>
    /\d+(%|ms|x|\+|k|s|\/100)?/i.test(b)
  );
  const hasActionVerbs = activeBullets.some((b) =>
    /^(engineered|built|implemented|optimized|designed|hardened|reduced|led|shipped|automated|developed|created|architected|resolved|improved|tested)/i.test(
      b.trim()
    )
  );
  const skillsLength = data.enabledSections.skills
    ? data.skillsLines.join(" ").trim().length
    : 0;
  const totalLinesCount =
    activeBullets.length +
    activeAchievements.length +
    (data.enabledSections.summary && data.summaryText.trim() ? 2 : 0) +
    (data.enabledSections.education ? 1 : 0);
  const fitsSinglePage =
    totalLinesCount >= 3 && totalLinesCount <= 14 && skillsLength >= 25;

  const checks: AtsAuditCheck[] = [
    {
      id: "parser_safe",
      label: "Single-Column ATS Safe",
      pts: 20,
      ok: true,
      tip: "Zero tables/multi-column traps; clean standard headings.",
    },
    {
      id: "contact_complete",
      label: "Complete Contact & Links",
      pts: 20,
      ok: hasContact,
      tip: "Include Name, Email (@), Phone, and GitHub/Proof URL.",
    },
    {
      id: "quantified_metrics",
      label: "Quantified Metrics (%, ms, x)",
      pts: 20,
      ok: hasMetrics,
      tip: "Add numbers/impact metrics (e.g., 64% faster, 94% coverage) in bullets.",
    },
    {
      id: "action_verbs",
      label: "Strong Action Verbs",
      pts: 20,
      ok: hasActionVerbs,
      tip: "Start bullets with Built, Engineered, Optimized, Implemented, etc.",
    },
    {
      id: "one_page_fit",
      label: "1-Page Fit & Tech Keywords",
      pts: 20,
      ok: fitsSinglePage,
      tip: "Keep Technical Skills filled and total bullets + achievements <= 12 lines.",
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.ok ? c.pts : 0), 0);
  return { score, checks };
}
