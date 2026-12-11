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

export interface AtsRolePreset {
  id: string;
  label: string;
  summaryText: string;
  skillsLines: string[];
  projectStack: string;
  bullets: string[];
}

export const ATS_ROLE_PRESETS: AtsRolePreset[] = [
  {
    id: "backend",
    label: "Backend Developer (Java / APIs / SQL)",
    summaryText:
      "Software Engineer focused on building reliable REST APIs, database queries, and automated tests for production web applications.",
    skillsLines: [
      "Java, Python, SQL (PostgreSQL)",
      "Spring Boot, REST APIs, JSON Validation",
      "Database Indexing, Query Tuning, Transactions",
      "JUnit, Automated API Testing, Git & GitHub",
      "System Design Basics, Caching, Error Handling",
    ],
    projectStack: "Java, Spring Boot, PostgreSQL, REST APIs",
    bullets: [
      "Built validated REST API endpoints with clear HTTP 400 error checks, reducing failed client requests by 45%.",
      "Added database row locks and composite indexes, cutting query response time from 380ms to 42ms.",
    ],
  },
  {
    id: "frontend",
    label: "Frontend Developer (React / TypeScript)",
    summaryText:
      "Frontend Engineer building responsive, mobile-friendly React and TypeScript interfaces with clean state management and accessibility.",
    skillsLines: [
      "TypeScript, JavaScript (ES6+), HTML5, CSS3",
      "React, Next.js, Tailwind CSS, Responsive UI",
      "REST API Integration, Form Validation, State Hooks",
      "Playwright / End-to-End UI Testing, Git & PRs",
      "Web Performance & Mobile Layout Optimization",
    ],
    projectStack: "TypeScript, React, Next.js, Tailwind CSS",
    bullets: [
      "Designed mobile-first React components verified at 360px to 1440px widths with zero layout overflow.",
      "Added loading locks and inline error alerts on checkout forms, preventing 100% of duplicate submit clicks.",
    ],
  },
  {
    id: "python_ai",
    label: "Python & AI Engineer",
    summaryText:
      "Python Developer skilled in data structures, backend APIs, prompt workflows, and building reliable AI-assisted applications with fallback safety.",
    skillsLines: [
      "Python 3, SQL, TypeScript, REST APIs",
      "FastAPI, Data Structures & Algorithms, JSON Schemas",
      "LLM Integration, Prompt Design, Response Caching",
      "Automated Pytest Suites, Edge-Case Verification",
      "Git Workflows, Rate Limiting, Clean Logging",
    ],
    projectStack: "Python, FastAPI, SQL, LLM APIs",
    bullets: [
      "Built an AI tutoring endpoint with response caching and rate limits, cutting duplicate API calls by 70%.",
      "Solved 60+ Python algorithm and SQL problems with 100% pass rates across hidden test cases.",
    ],
  },
  {
    id: "data_sql",
    label: "Data & SQL Analyst",
    summaryText:
      "Data & SQL Engineer experienced in writing fast queries, joining multi-table datasets, and fixing slow reporting pipelines.",
    skillsLines: [
      "SQL (PostgreSQL, SQLite), Python, Excel / CSV",
      "JOINs, GROUP BY, HAVING, Window Functions, CTEs",
      "B-Tree Indexing, EXPLAIN Query Plan Tuning",
      "Data Cleaning, Schema Constraints, Integrity Checks",
      "Reporting Dashboards, Git & Documentation",
    ],
    projectStack: "PostgreSQL, SQLite, Python, Query Tuning",
    bullets: [
      "Wrote multi-table JOIN, CTE, and window-function reports processing 10,000+ order rows with zero manual steps.",
      "Replaced slow full-table scans with composite indexes, improving analytics query speed by 80%.",
    ],
  },
  {
    id: "qa_automation",
    label: "QA & Automation Engineer",
    summaryText:
      "QA Engineer focused on catching edge-case bugs early, writing end-to-end Playwright test suites, and verifying API & mobile quality.",
    skillsLines: [
      "Manual QA, Test Case Design, Bug Reproduction",
      "Playwright End-to-End Automation, TypeScript",
      "API Status & Contract Testing, SQL Verification",
      "Mobile 360px & Cross-Browser UI Testing",
      "GitHub PR Gates, CI Verification, Jira Workflows",
    ],
    projectStack: "Playwright, TypeScript, API Testing, SQL",
    bullets: [
      "Automated end-to-end Playwright user flows across desktop and 360px mobile views, catching 12+ regression bugs before release.",
      "Authored boundary test suites covering empty, zero, and duplicate inputs to ensure zero HTTP 500 crashes.",
    ],
  },
];

export const ATS_BULLET_SUGGESTIONS: string[] = [
  "Built and tested REST API routes with input checks, cutting invalid-request crashes to zero.",
  "Optimized SQL queries using composite indexes and EXPLAIN plans, improving read latency by 65%.",
  "Designed responsive React interfaces verified at 360px mobile and desktop widths with zero overflow.",
  "Automated end-to-end Playwright and unit test suites reaching 95% pass coverage before release.",
  "Implemented response caching and rate limiting to keep endpoints fast under 3,000+ user traffic.",
  "Debugged and resolved 10+ edge-case issues across API validation, authentication, and database state.",
];

const COMMON_ATS_KEYWORDS = [
  "java", "python", "typescript", "javascript", "sql", "postgresql", "mysql",
  "react", "next.js", "node.js", "spring boot", "fastapi", "rest", "api",
  "docker", "kubernetes", "git", "github", "ci/cd", "playwright", "junit",
  "pytest", "tailwind", "html", "css", "indexing", "caching", "redis",
  "authentication", "testing", "system design", "microservices", "agile",
];

export function analyzeResumeAgainstJd(
  data: AtsResumeData,
  jdText: string
): { matchPct: number; matched: string[]; missing: string[] } {
  const jdLow = jdText.toLowerCase();
  const resumeBlob = [
    data.summaryText,
    ...data.skillsLines,
    ...data.experiences.flatMap((e) => [e.title, e.subtitleOrStack, ...e.bullets]),
    ...data.projects.flatMap((p) => [p.title, p.subtitleOrStack, ...p.bullets]),
    ...data.achievements,
  ]
    .join(" ")
    .toLowerCase();

  const targetKeywords = COMMON_ATS_KEYWORDS.filter((kw) => jdLow.includes(kw));
  if (targetKeywords.length === 0) {
    return { matchPct: 0, matched: [], missing: [] };
  }
  const matched = targetKeywords.filter((kw) => resumeBlob.includes(kw));
  const missing = targetKeywords.filter((kw) => !resumeBlob.includes(kw));
  const matchPct = Math.round((matched.length / targetKeywords.length) * 100);
  return { matchPct, matched, missing };
}

export function sanitizeResumeLinksText(raw: string): string {
  return raw
    .replace(/(?:javascript|data|vbscript):/gi, "")
    .replace(/[<>]/g, "")
    .slice(0, 220);
}

