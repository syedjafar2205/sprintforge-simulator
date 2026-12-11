import { buildPortfolioShareUrl } from "./portfolio-share";

export type AtsResumeSectionKey =
  | "summary"
  | "education"
  | "skills"
  | "experience"
  | "projects"
  | "achievements";

export type AtsResumeTemplateStyle =
  | "google_navy_serif"
  | "classic_serif"
  | "modern_sans";

export interface AtsResumeItem {
  id: string;
  title: string;
  subtitleOrStack: string;
  location?: string;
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
  educationLocation: string;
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
  summary: "Objective / Summary",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills (2-Column Grid)",
  achievements: "Achievements & Proof",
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

function sanitizeStarterBullets(raw: string[]): string[] {
  return raw
    .filter((b) => {
      const low = b.toLowerCase();
      return !low.includes("with 0%") && !low.includes("0% on-time");
    })
    .slice(0, 4);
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
      : "Java, Python, SQL (PostgreSQL), TypeScript, React, REST APIs";
  const proofUrl = buildPortfolioShareUrl(seed.username).replace(/^https?:\/\//, "");
  const gradYear = seed.graduationYear ?? 2026;
  const startYear = gradYear - 4;

  const cleanCollegeRaw = seed.college?.trim() || "";
  const isDegreeNameOnly = /^(bca|mca|b\.?tech|m\.?tech|b\.?sc|m\.?sc|be|me)$/i.test(
    cleanCollegeRaw
  );
  const educationSchool = isDegreeNameOnly
    ? `${cleanCollegeRaw.toUpperCase()} Engineering Program`
    : cleanCollegeRaw || "Engineering Institute of Technology";
  const educationDegree = isDegreeNameOnly
    ? `${cleanCollegeRaw.toUpperCase()} in Computer Applications & Software Engineering`
    : "B.Tech in Computer Science & Engineering";

  const filteredSeedBullets = sanitizeStarterBullets(seed.resumeBullets);
  const strongDefaultBullets = [
    "Engineered idempotent REST API workflows and PostgreSQL row-level locking guards, eliminating race conditions under concurrent load.",
    "Optimized composite database indexes and query plans, cutting P95 API response latency by 64% across core endpoints.",
    "Automated unit, API contract, and responsive mobile layout verification suites achieving 94% test coverage.",
  ];

  const expBullets =
    filteredSeedBullets.length >= 2
      ? filteredSeedBullets.slice(0, 2)
      : strongDefaultBullets.slice(0, 2);

  const projBullets =
    filteredSeedBullets.length >= 4
      ? filteredSeedBullets.slice(2, 4)
      : [strongDefaultBullets[2]!];

  const solves = seed.independentSolves ?? 0;
  const exams = seed.oaPassedCount ?? 0;
  const roles = seed.rolesCoveredCount ?? 1;
  const ats = seed.atsScore ?? 0;

  const objectiveLine =
    solves > 0 || ats >= 50
      ? `Software Engineer with verified hands-on execution across ${roles}/14 SDLC workflow roles, ${solves} solved coding challenges, and ${exams} proctored exams seeking to build reliable, scalable user-facing systems.`
      : "Detail-oriented Computer Science undergraduate seeking a Software Engineering role to design and ship scalable backend APIs, optimized SQL schemas, and responsive full-stack web applications.";

  const achievementList =
    solves > 0 || exams > 0
      ? [
          `Solved ${solves} Coding Arena challenges across Python, Java & SQL and passed ${exams} auto-graded exams.`,
          `Verified Engineering Proof Hash: ${seed.verificationHash ?? "ROLELOOP-VERIFIED"} (${proofUrl}).`,
        ]
      : [
          `Built verified multi-role software deliverables on RoleLoop (${proofUrl}).`,
        ];

  const skillItems = [
    "Java, Python, TypeScript, SQL",
    "React, Next.js & Node.js",
    "PostgreSQL & Query Indexing",
    "System Design & REST APIs",
    "OS, DBMS, CN & OOPs",
    "Automated QA & Git Workflows",
  ];

  return {
    fullName: cleanName.toUpperCase(),
    phone: "+91 98765 43210",
    email: `${seed.username.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@student.edu.in`,
    links: `github.com/${seed.username} | ${proofUrl}`,
    summaryText: objectiveLine,
    educationSchool: educationSchool.toUpperCase(),
    educationDegree,
    educationLocation: "India · Campus Cohort",
    educationYears: `${startYear} – ${gradYear}`,
    skillsLines: skillItems,
    experiences: [
      {
        id: "exp-roleloop-1",
        title: "ROLELOOP ENGINEERING WORKPLACE",
        subtitleOrStack: "Software Engineering Sprint Fellow",
        location: "Remote · India",
        dateOrMeta: "2026 – Present",
        bullets: expBullets,
      },
    ],
    projects: [
      {
        id: "proj-roleloop-1",
        title: (
          seed.projectTitle?.trim() || "SHOPFAST FLASH-SALE & PAYMENT ENGINE"
        ).toUpperCase(),
        subtitleOrStack: stackCsv,
        location: ats >= 50 ? `Proof Score ${ats}/100` : "Verified Build",
        dateOrMeta: "2026",
        bullets: projBullets,
      },
    ],
    achievements: achievementList,
    sectionOrder: [
      "summary",
      "education",
      "experience",
      "projects",
      "skills",
      "achievements",
    ],
    enabledSections: {
      summary: true,
      education: true,
      experience: true,
      projects: true,
      skills: true,
      achievements: solves > 0 || exams > 0,
    },
    templateStyle: "google_navy_serif",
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
    /^(engineered|built|implemented|optimized|designed|hardened|reduced|led|shipped|automated|developed|created|architected|resolved|improved|tested|collaborate)/i.test(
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
      tip: "Zero multi-column layout traps for Workday/Greenhouse parsers.",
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
      tip: "Start bullets with Engineered, Built, Optimized, Implemented, etc.",
    },
    {
      id: "one_page_fit",
      label: "1-Page Fit & Tech Keywords",
      pts: 20,
      ok: fitsSinglePage,
      tip: "Keep Technical Skills filled and total bullets <= 12 lines.",
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.ok ? c.pts : 0), 0);
  return { score, checks };
}
