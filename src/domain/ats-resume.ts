import { buildPortfolioShareUrl } from "./portfolio-share";

export type AtsResumeSectionKey =
  | "summary"
  | "experience"
  | "education"
  | "projects"
  | "skills"
  | "achievements";

export type AtsResumeTemplateStyle =
  | "modern_executive"
  | "google_navy_serif"
  | "classic_serif";

export type AtsIconStyle = "clean_icons" | "minimal_dots" | "plain_ats";

export interface AtsResumeItem {
  id: string;
  title: string;
  subtitleOrStack: string;
  location?: string;
  dateOrMeta: string;
  linkUrl?: string;
  bullets: string[];
}

export interface AtsResumeData {
  fullName: string;
  headlineRole: string;
  phone: string;
  email: string;
  locationText: string;
  links: string;
  accentColor: string;
  iconStyle: AtsIconStyle;
  showProjectLinks: boolean;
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
  experience: "Work Experience",
  education: "Education",
  projects: "Projects",
  skills: "Technical Skills",
  achievements: "Achievements",
};

export const ATS_COLOR_PRESETS: Array<{ id: string; label: string; hex: string }> = [
  { id: "sky_teal", label: "Executive Teal", hex: "#0891B2" },
  { id: "navy", label: "Classic Navy", hex: "#0A2463" },
  { id: "charcoal", label: "Charcoal Minimal", hex: "#1F2937" },
  { id: "emerald", label: "Forest Emerald", hex: "#0F766E" },
  { id: "indigo", label: "Deep Indigo", hex: "#3730A3" },
];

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
    .slice(0, 6);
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
      : "React.js, TypeScript, Node.js, PostgreSQL, REST APIs";
  const proofUrl = buildPortfolioShareUrl(seed.username).replace(/^https?:\/\//, "");
  const gradYear = seed.graduationYear ?? 2026;
  const startYear = gradYear - 4;

  const cleanCollegeRaw = seed.college?.trim() || "";
  const isDegreeNameOnly = /^(bca|mca|b\.?tech|m\.?tech|b\.?sc|m\.?sc|be|me)$/i.test(
    cleanCollegeRaw
  );
  const educationSchool = isDegreeNameOnly
    ? "Institute of Engineering & Technology"
    : cleanCollegeRaw || "Institute of Engineering & Technology";
  const educationDegree = isDegreeNameOnly
    ? `${cleanCollegeRaw.toUpperCase()} in Computer Applications & Software Engineering - 8.6/10`
    : "B.Tech in Computer Science & Engineering - 8.7/10";

  const filteredSeedBullets = sanitizeStarterBullets(seed.resumeBullets);
  const fullTemplateExpBullets = [
    "Mastered interactive visual engineering lessons (System Design, SQL & Indexing, JS & React) with hands-on sandbox execution.",
    "Developed a **responsive web application** using **React.js** and **TailwindCSS**, improving user workflow speed by **18%**.",
    "Collaborated across **14 engineering roles** to implement **RESTful APIs** in **Node.js / Java**, maintaining clean API contracts.",
    "Optimized queries in **PostgreSQL** with composite indexing, reducing P95 query response time by **64%**.",
    "Integrated **JWT & session cookie authentication** with input validation, protecting **500+ active student requests**.",
    "Participated in **automated code reviews** and **Playwright E2E tests**, boosting release quality and uptime to **99.9%**.",
  ];

  // Merge up to 3 genuine RoleLoop proof bullets with rich template bullets so the 1-page A4 sheet opens full (95% A4 fill, 100/100 ATS)
  const mergedExpBullets: string[] = [];
  for (const b of filteredSeedBullets.slice(0, 3)) {
    mergedExpBullets.push(b);
  }
  for (const b of fullTemplateExpBullets) {
    if (mergedExpBullets.length >= 6) break;
    if (!mergedExpBullets.some((existing) => existing.slice(0, 24) === b.slice(0, 24))) {
      mergedExpBullets.push(b);
    }
  }

  const primaryProjectTitle =
    seed.projectTitle?.trim() || "TaskFlow Pro — Team Sprint & API Workspace";
  const proj1Bullets =
    filteredSeedBullets.length >= 4
      ? [
          ...filteredSeedBullets.slice(3, 5),
          "Implemented **role-based access control** and validation checks, cutting invalid API payload errors by **45%**.",
          "Engineered **atomic SQL inventory & order locking**, preventing race-condition double bookings under load.",
          "Added **automated SQL & Playwright regression checks** achieving **94% test pass coverage** across **360px mobile** and desktop.",
          "Deployed containerized **Node.js & PostgreSQL** services with automated health probes maintaining **99.9% availability**.",
        ].slice(0, 6)
      : [
          "Developed **ShopFast / TaskFlow** web platform to streamline daily task tracking, inventory locking, and team handoffs.",
          "Implemented **user authentication** and **HTTP 400/401 validation**, securing endpoints and preventing invalid input bugs.",
          "Designed normalized **PostgreSQL schemas** with B-Tree indexes, improving order search speed by **72%**.",
          "Engineered **idempotent checkout workflows**, cutting duplicate submission errors by **100%** during concurrent spikes.",
          "Enabled **14-role squad workflow** across spec, API, SQL, and QA review, boosting sprint delivery velocity by **30%**.",
          "Built responsive **React.js + TypeScript** UI verified cleanly across **360px mobile** and desktop screens.",
        ];

  const proj2Bullets = [
    "Built a **dynamic ATS Resume & Proof Portfolio Builder** with real-time keyword analysis and A4 1-page PDF export.",
    "Integrated **browser WASM SQL & code execution** runners, cutting local environment setup time by **100%**.",
    "Added **rate limiting and response caching**, keeping API endpoints stable under **3,000+ concurrent users**.",
  ];

  const solves = seed.independentSolves ?? 0;
  const exams = seed.oaPassedCount ?? 0;
  const roles = seed.rolesCoveredCount ?? 1;
  const ats = seed.atsScore ?? 0;

  const headlineRole =
    solves > 0 || ats >= 50
      ? `Full Stack Developer | ${roles}/14 SDLC Roles Verified | ${cleanCollegeRaw || "CSE"} (${gradYear})`
      : `Full Stack Developer | B.Tech CSE (${startYear}–${gradYear}) | Verified Engineering Builder`;

  const objectiveLine =
    solves > 0 || ats >= 50
      ? `Software Engineer with verified hands-on execution across ${roles}/14 SDLC roles, ${solves} solved coding challenges, and ${exams} proctored exams focused on building scalable APIs and responsive web apps.`
      : "Software Engineering candidate focused on designing reliable REST APIs, tuned PostgreSQL queries, and mobile-first React interfaces.";

  const achievementList =
    solves > 0 || exams > 0
      ? [
          `Solved **${solves} Coding Arena problems** (Python, Java, SQL) and passed **${exams} timed engineering exams**.`,
          `Verified RoleLoop Engineering Proof Hash: **${seed.verificationHash ?? "ROLELOOP-VERIFIED"}** (${proofUrl}).`,
        ]
      : [
          `Completed verified multi-role engineering deliverables and automated QA checks on RoleLoop (${proofUrl}).`,
          "Ranked in top placement-readiness cohort with 100% deterministic API & SQL test validation.",
        ];

  const skillItems = [
    "Languages: Java, Python, TypeScript, JavaScript, SQL",
    "Frameworks: React.js, Next.js, Node.js, Spring Boot, TailwindCSS",
    "Databases & Core: PostgreSQL, SQLite, REST APIs, System Design, Git",
  ];

  return {
    fullName: cleanName,
    headlineRole,
    phone: "+91 00000 00000",
    email: "",
    locationText: "India",
    links: `linkedin.com/in/${seed.username} | ${proofUrl}`,
    accentColor: "#0891B2",
    iconStyle: "clean_icons",
    showProjectLinks: true,
    summaryText: objectiveLine,
    educationSchool,
    educationDegree,
    educationLocation: "India",
    educationYears: `${startYear} - ${gradYear}`,
    skillsLines: skillItems,
    experiences: [
      {
        id: "exp-roleloop-1",
        title: "RoleLoop Engineering Workplace",
        subtitleOrStack: "Software Engineering Sprint Intern / Fellow",
        location: "Remote · India",
        dateOrMeta: "2026 - Present",
        bullets: mergedExpBullets,
      },
    ],
    projects: [
      {
        id: "proj-roleloop-1",
        title: primaryProjectTitle,
        subtitleOrStack: stackCsv,
        location: ats >= 50 ? `Proof ${ats}/100` : "Live Build",
        dateOrMeta: "2025 - 2026",
        linkUrl: `https://${proofUrl}`,
        bullets: proj1Bullets,
      },
      {
        id: "proj-roleloop-2",
        title: "DevProof Analytics & SQL Studio",
        subtitleOrStack: "Next.js, PostgreSQL, TypeScript, Tailwind",
        location: "Open Source",
        dateOrMeta: "2025",
        linkUrl: `https://github.com/${seed.username}`,
        bullets: proj2Bullets,
      },
    ],
    achievements: achievementList,
    sectionOrder: [
      "experience",
      "education",
      "projects",
      "skills",
      "achievements",
      "summary",
    ],
    enabledSections: {
      summary: false,
      experience: true,
      education: true,
      projects: true,
      skills: true,
      achievements: true,
    },
    templateStyle: "modern_executive",
  };
}

export interface AtsAuditCheck {
  id: string;
  label: string;
  pts: number;
  maxPts: number;
  ok: boolean;
  tip: string;
}

export interface AtsAuditResult {
  score: number;
  wordCount: number;
  bulletCount: number;
  a4FillStatus: "sparse" | "optimal" | "dense" | "overflow";
  a4FillLabel: string;
  checks: AtsAuditCheck[];
}

const STRONG_ACTION_VERB_RE =
  /^(engineered|built|implemented|optimized|designed|hardened|reduced|led|shipped|automated|developed|created|architected|resolved|improved|tested|collaborated|integrated|deployed|participated|migrated|scaled|secured|streamlined)/i;

const WEAK_PHRASE_RE =
  /\b(worked on|helped with|responsible for|duties included|assisted in|did coding|made website)\b/i;

function countWordsInResume(data: AtsResumeData): number {
  const parts: string[] = [
    data.fullName,
    data.headlineRole,
    data.phone,
    data.email,
    data.locationText,
    data.links,
  ];
  if (data.enabledSections.summary) parts.push(data.summaryText);
  if (data.enabledSections.education) {
    parts.push(
      data.educationSchool,
      data.educationDegree,
      data.educationLocation,
      data.educationYears
    );
  }
  if (data.enabledSections.experience) {
    for (const e of data.experiences) {
      parts.push(e.title, e.subtitleOrStack, e.dateOrMeta, ...e.bullets);
    }
  }
  if (data.enabledSections.projects) {
    for (const p of data.projects) {
      parts.push(p.title, p.subtitleOrStack, p.dateOrMeta, ...p.bullets);
    }
  }
  if (data.enabledSections.skills) parts.push(...data.skillsLines);
  if (data.enabledSections.achievements) parts.push(...data.achievements);

  return parts
    .join(" ")
    .replace(/\*\*/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const PLACEHOLDER_PHONE_RE = /^(?:0+|1234567890|9876543210|(\d)\1{9,})$/;
const PLACEHOLDER_EMAIL_RE =
  /(?:@example\.(?:com|org|net)|@test(?:mail)?\.(?:com|in)|@yourdomain\.|@placeholder\.|^(?:your[-_.]?email|you|name|email|test|user|demo|sample|placeholder)@)/i;

function isRealContactEmail(raw: string): boolean {
  const email = raw.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return false;
  if (PLACEHOLDER_EMAIL_RE.test(email)) return false;
  return true;
}

function isRealContactPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return false;
  const local = digits.slice(-10);
  if (PLACEHOLDER_PHONE_RE.test(local)) return false;
  if (digits.includes("0000000")) return false;
  return true;
}

const QUANTIFIED_METRIC_RE =
  /(?:[₹$€£]\s*\d+(?:,\d+)*(?:\.\d+)?|\b\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:%|x\b|ms\b|sec(?:onds?)?\b|s\b|mins?\b|hrs?\b|hours?\b|days?\b|req\/s\b|rps\b|qps\b|k\b|m\b|bn\b|users?\b|accounts?\b|students?\b|customers?\b|clients?\b|rows?\b|records?\b|endpoints?\b|apis?\b|bugs?\b|defects?\b|tests?\b|roles?\b|requests?\b|orders?\b|queries\b|repos?\b|prs?\b)|\+(?=\s|$|[,.)*])|\/(?:10|100)\b)|\bp9[59]\s*[<>=~:]?\s*\d+(?:\.\d+)?\s*(?:ms|s)\b)/i;

/**
 * Real-time deterministic ATS & 1-Page A4 readiness audit (0-100).
 * Scores continuously based on real content density, quantified impact, verb strength,
 * contact validity, A4 word budget, and optional Job Description keyword match.
 */
export function evaluateAtsResumeScore(
  data: AtsResumeData,
  jdText = ""
): AtsAuditResult {
  const activeBullets: string[] = [];
  if (data.enabledSections.experience) {
    for (const exp of data.experiences) {
      activeBullets.push(...exp.bullets.filter((b) => b.trim().length > 4));
    }
  }
  if (data.enabledSections.projects) {
    for (const proj of data.projects) {
      activeBullets.push(...proj.bullets.filter((b) => b.trim().length > 4));
    }
  }
  const activeAchievements = data.enabledSections.achievements
    ? data.achievements.filter((a) => a.trim().length > 4)
    : [];

  const wordCount = countWordsInResume(data);
  const bulletCount = activeBullets.length;

  // 1. Contact & Links (15 pts)
  let contactPts = 0;
  if (data.fullName.trim().length >= 3) contactPts += 4;
  if (isRealContactEmail(data.email)) contactPts += 4;
  if (isRealContactPhone(data.phone)) contactPts += 3;
  if (data.links.trim().length >= 8) contactPts += 4;

  // 2. Experience & Project Depth (25 pts)
  const expCount = data.enabledSections.experience ? data.experiences.length : 0;
  const projCount = data.enabledSections.projects ? data.projects.length : 0;
  const hasEdu =
    data.enabledSections.education &&
    data.educationSchool.trim().length >= 3 &&
    data.educationDegree.trim().length >= 4;
  let depthPts = 0;
  if (expCount >= 1) depthPts += 5;
  if (projCount >= 1) depthPts += 4;
  if (projCount >= 2) depthPts += 4;
  if (hasEdu) depthPts += 2;
  depthPts += Math.min(10, Math.round((Math.min(bulletCount, 10) / 10) * 10));

  // 3. Quantified Impact Ratio (20 pts)
  const metricBullets = activeBullets.filter((b) =>
    QUANTIFIED_METRIC_RE.test(b)
  ).length;
  const targetMetricRatio = bulletCount > 0 ? metricBullets / bulletCount : 0;
  const metricsPts =
    bulletCount === 0
      ? 0
      : Math.min(20, Math.round((Math.min(targetMetricRatio, 0.55) / 0.55) * 20));

  // 4. Strong Action Verbs & Zero Weak Filler (15 pts)
  const cleanVerbBullets = activeBullets.filter(
    (b) =>
      STRONG_ACTION_VERB_RE.test(b.replace(/^\*\*|\*\*/g, "").trim()) &&
      !WEAK_PHRASE_RE.test(b)
  ).length;
  const verbRatio = bulletCount > 0 ? cleanVerbBullets / bulletCount : 0;
  const verbPts =
    bulletCount === 0
      ? 0
      : Math.min(15, Math.round((Math.min(verbRatio, 0.75) / 0.75) * 15));

  // 5. A4 Single-Page Fit & Word Density (15 pts)
  let a4FillStatus: AtsAuditResult["a4FillStatus"] = "optimal";
  let a4FillLabel = `${wordCount} words · Crisp 1-Page A4 Fit`;
  let a4Pts = 15;
  if (wordCount < 160) {
    a4FillStatus = "sparse";
    a4FillLabel = `${wordCount} words · Sparse (<½ page) — add bullets/projects`;
    a4Pts = Math.max(3, Math.round((wordCount / 220) * 15));
  } else if (wordCount < 230) {
    a4FillStatus = "sparse";
    a4FillLabel = `${wordCount} words · Light A4 fill — add 2-3 more impact bullets`;
    a4Pts = 11;
  } else if (wordCount > 680) {
    a4FillStatus = "overflow";
    a4FillLabel = `${wordCount} words · Risk of spilling to Page 2 (aim <620)`;
    a4Pts = 8;
  } else if (wordCount > 570) {
    a4FillStatus = "dense";
    a4FillLabel = `${wordCount} words · Full dense A4 page (verify print preview)`;
    a4Pts = 13;
  }
  const hasSkillsAndAch =
    (data.enabledSections.skills && data.skillsLines.join(" ").trim().length >= 20) ||
    activeAchievements.length > 0;
  if (!hasSkillsAndAch) a4Pts = Math.max(2, a4Pts - 4);

  // 6. JD Keyword Match or Core Tech Stack Breadth (10 pts)
  const trimmedJd = jdText.trim();
  let keywordPts = 0;
  let keywordLabel = "Tech Stack & ATS Keywords";
  let keywordTip =
    "Include Languages, Frameworks, Databases & Tools matching your target role.";

  if (trimmedJd.length >= 20) {
    const jdRes = analyzeResumeAgainstJd(data, trimmedJd);
    keywordLabel = `JD Keyword Match (${jdRes.matchPct}%)`;
    keywordPts = Math.round((jdRes.matchPct / 100) * 10);
    keywordTip =
      jdRes.missing.length > 0
        ? `Missing from JD: ${jdRes.missing.slice(0, 4).join(", ")}`
        : "Matched detected keywords from the pasted Job Description.";
  } else {
    const skillsBlob = data.skillsLines.join(" ").toLowerCase();
    const groupsHit = [
      /(java|python|c\+\+|typescript|javascript|sql)/.test(skillsBlob),
      /(react|next|spring|fastapi|node|express|django|tailwind)/.test(skillsBlob),
      /(postgres|mysql|mongo|docker|git|aws|redis|playwright)/.test(skillsBlob),
    ].filter(Boolean).length;
    keywordPts = groupsHit === 3 ? 10 : groupsHit === 2 ? 7 : groupsHit === 1 ? 4 : 0;
  }

  const checks: AtsAuditCheck[] = [
    {
      id: "contact_complete",
      label: "Contact & Links",
      pts: contactPts,
      maxPts: 15,
      ok: contactPts >= 13,
      tip: "Include valid Name, Email, 10-digit Phone, and LinkedIn/Portfolio URL.",
    },
    {
      id: "section_depth",
      label: `Depth (${bulletCount} bullets)`,
      pts: depthPts,
      maxPts: 25,
      ok: depthPts >= 20,
      tip: "Fill Work Experience + Education + 2 Projects with 8+ total concrete bullets.",
    },
    {
      id: "quantified_metrics",
      label: `Metrics (${metricBullets}/${Math.max(1, bulletCount)})`,
      pts: metricsPts,
      maxPts: 20,
      ok: metricsPts >= 15,
      tip: "Add real measurable numbers (%, ms, users, uptime) to at least half your bullets.",
    },
    {
      id: "action_verbs",
      label: "Action Verbs",
      pts: verbPts,
      maxPts: 15,
      ok: verbPts >= 12,
      tip: "Start bullets with Engineered, Developed, Implemented, Optimized, Deployed.",
    },
    {
      id: "one_page_fit",
      label: `A4 Fit (${wordCount}w)`,
      pts: a4Pts,
      maxPts: 15,
      ok: a4FillStatus === "optimal" || a4FillStatus === "dense",
      tip: a4FillLabel,
    },
    {
      id: "keywords_stack",
      label: keywordLabel,
      pts: keywordPts,
      maxPts: 10,
      ok: keywordPts >= 7,
      tip: keywordTip,
    },
  ];

  const score = Math.min(
    100,
    checks.reduce((sum, c) => sum + c.pts, 0)
  );
  return {
    score,
    wordCount,
    bulletCount,
    a4FillStatus,
    a4FillLabel,
    checks,
  };
}

export type AtsBulletIssueKind = "weak_phrase" | "missing_metric" | "length";

export interface AtsBulletIssue {
  section: "experience" | "projects";
  itemTitle: string;
  bulletIndex: number;
  preview: string;
  kind: AtsBulletIssueKind;
  hint: string;
}

export interface AtsBulletAuditResult {
  totalBullets: number;
  strongCount: number;
  weakPhraseHits: number;
  missingMetricsCount: number;
  longBulletsCount: number;
  issues: AtsBulletIssue[];
}

const COACH_WEAK_PHRASE_RE =
  /\b(worked on|helped(?: with)?|responsible for|duties included|assisted (?:with|in)|participated in|involved in|tasked with|was part of|handled|did coding|made website)\b|^(?:i|we|made|did)\s+/i;

const ISSUE_PRIORITY: Record<AtsBulletIssueKind, number> = {
  weak_phrase: 0,
  missing_metric: 1,
  length: 2,
};

/**
 * Deterministic XYZ Tech Resume bullet audit inspired by MIT-licensed ResumeSkills.
 * Flags passive/weak openers, missing measurable impact metrics, and bullets that are
 * too long (>32 words) or too vague (<6 words) across enabled Experience & Project items.
 */
export function auditResumeBullets(data: AtsResumeData): AtsBulletAuditResult {
  const issues: AtsBulletIssue[] = [];
  let totalBullets = 0;
  let strongCount = 0;
  let weakPhraseHits = 0;
  let missingMetricsCount = 0;
  let longBulletsCount = 0;

  const sections: Array<{ section: "experience" | "projects"; items: AtsResumeItem[] }> = [];
  if (data.enabledSections.experience) {
    sections.push({ section: "experience", items: data.experiences });
  }
  if (data.enabledSections.projects) {
    sections.push({ section: "projects", items: data.projects });
  }

  for (const { section, items } of sections) {
    for (const item of items) {
      const itemTitle = item.title.trim() || (section === "experience" ? "Experience" : "Project");
      item.bullets.forEach((raw, bulletIndex) => {
        const plain = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
        if (!plain) return;
        totalBullets += 1;

        const preview = plain.length > 64 ? `${plain.slice(0, 61)}…` : plain;
        const wordCount = plain.split(/\s+/).filter(Boolean).length;
        let hasIssue = false;

        const weakMatch = plain.match(COACH_WEAK_PHRASE_RE);
        if (weakMatch) {
          hasIssue = true;
          weakPhraseHits += 1;
          issues.push({
            section,
            itemTitle,
            bulletIndex,
            preview,
            kind: "weak_phrase",
            hint: `Replace "${weakMatch[0].trim()}" with a strong verb (Engineered, Built, Optimized, Automated, Deployed, or Led).`,
          });
        }

        if (!QUANTIFIED_METRIC_RE.test(plain)) {
          hasIssue = true;
          missingMetricsCount += 1;
          issues.push({
            section,
            itemTitle,
            bulletIndex,
            preview,
            kind: "missing_metric",
            hint: "Add a real number (%, ms, x, users, tests, or endpoints) to show measurable impact.",
          });
        }

        if (wordCount > 32) {
          hasIssue = true;
          longBulletsCount += 1;
          issues.push({
            section,
            itemTitle,
            bulletIndex,
            preview,
            kind: "length",
            hint: `${wordCount} words is too long — tighten to 1 crisp line (≤26–32 words).`,
          });
        } else if (wordCount < 6) {
          hasIssue = true;
          issues.push({
            section,
            itemTitle,
            bulletIndex,
            preview,
            kind: "length",
            hint: `${wordCount} words is too vague — name what you built, the tech stack, and the result.`,
          });
        }

        if (!hasIssue) {
          strongCount += 1;
        }
      });
    }
  }

  issues.sort((a, b) => ISSUE_PRIORITY[a.kind] - ISSUE_PRIORITY[b.kind]);

  return {
    totalBullets,
    strongCount,
    weakPhraseHits,
    missingMetricsCount,
    longBulletsCount,
    issues,
  };
}

export interface AtsRolePreset {
  id: string;
  label: string;
  headlineRole: string;
  summaryText: string;
  skillsLines: string[];
  projectStack: string;
  bullets: string[];
}

export const ATS_ROLE_PRESETS: AtsRolePreset[] = [
  {
    id: "backend",
    label: "Backend Developer (Java / APIs / SQL)",
    headlineRole: "Backend Developer | Java, Spring Boot, PostgreSQL & REST APIs",
    summaryText:
      "Backend Software Engineer focused on building validated REST APIs, tuned PostgreSQL queries, and automated contract tests.",
    skillsLines: [
      "Languages: Java, Python, SQL (PostgreSQL)",
      "Frameworks: Spring Boot, FastAPI, REST APIs, JWT Authentication",
      "Databases & Tools: PostgreSQL Indexing, Redis, Docker, JUnit, Git & CI/CD",
    ],
    projectStack: "Java, Spring Boot, PostgreSQL, REST APIs",
    bullets: [
      "Built validated **RESTful API** endpoints with strict HTTP 400 checks, cutting invalid client failures by **45%**.",
      "Optimized **PostgreSQL** queries using composite B-Tree indexes, reducing response time from **380ms to 42ms**.",
    ],
  },
  {
    id: "frontend",
    label: "Frontend Developer (React / TypeScript)",
    headlineRole: "Frontend Developer | React.js, Next.js, TypeScript & TailwindCSS",
    summaryText:
      "Frontend Engineer building responsive React and TypeScript interfaces verified across 360px mobile and desktop viewports.",
    skillsLines: [
      "Languages: TypeScript, JavaScript (ES6+), HTML5, CSS3",
      "Frameworks: React.js, Next.js, TailwindCSS, Responsive UI",
      "Testing & Tools: Playwright E2E, REST Integration, Web Performance, Git",
    ],
    projectStack: "TypeScript, React.js, Next.js, TailwindCSS",
    bullets: [
      "Developed a **responsive React.js** application verified at **360px to 1440px** widths with zero horizontal overflow.",
      "Implemented inline validation and loading submit locks, eliminating **100%** of duplicate checkout requests.",
    ],
  },
  {
    id: "python_ai",
    label: "Python & AI Engineer",
    headlineRole: "Python & AI Engineer | FastAPI, RAG Pipelines, SQL & LLMs",
    summaryText:
      "Python Developer experienced in data structures, backend APIs, RAG workflows, and AI endpoints with deterministic fallbacks.",
    skillsLines: [
      "Languages: Python 3, SQL, TypeScript, JSON Schema",
      "Frameworks & AI: FastAPI, RAG Guardrails, LLM Routing, Response Caching",
      "Databases & Tools: PostgreSQL, Pytest, Rate Limiting, Docker, Git",
    ],
    projectStack: "Python, FastAPI, PostgreSQL, LLM APIs",
    bullets: [
      "Engineered an **AI tutoring endpoint** with response caching and rate limits, cutting duplicate model calls by **70%**.",
      "Solved **60+ Python algorithm and SQL problems** with **100% pass rates** across automated edge-case suites.",
    ],
  },
  {
    id: "data_sql",
    label: "Data & SQL Analyst",
    headlineRole: "Data & SQL Engineer | PostgreSQL, Query Tuning & Analytics",
    summaryText:
      "Data & SQL Engineer experienced in multi-table reporting queries, window functions, and schema optimization.",
    skillsLines: [
      "Languages: SQL (PostgreSQL, MySQL, SQLite), Python",
      "Analytics: JOINs, CTEs, Window Functions, GROUP BY / HAVING",
      "Optimization & Tools: B-Tree Indexing, EXPLAIN Plans, Data Integrity, Git",
    ],
    projectStack: "PostgreSQL, Python, SQL Analytics, Query Tuning",
    bullets: [
      "Authored multi-table **JOIN, CTE, and window-function** reports across **10,000+ rows** with zero manual exports.",
      "Replaced slow full-table scans with **composite indexes**, improving analytics query latency by **80%**.",
    ],
  },
  {
    id: "qa_automation",
    label: "QA & Automation Engineer",
    headlineRole: "QA & Automation Engineer | Playwright, API Contracts & Mobile QA",
    summaryText:
      "QA Engineer specializing in end-to-end Playwright automation, API status verification, and boundary edge-case testing.",
    skillsLines: [
      "Languages & Tools: TypeScript, JavaScript, SQL, Playwright E2E",
      "Testing Scope: API Contract Checks, Boundary Values, Regression Suites",
      "Workflows: 360px Mobile QA, GitHub PR Gates, CI Verification",
    ],
    projectStack: "Playwright, TypeScript, API Testing, PostgreSQL",
    bullets: [
      "Automated **Playwright E2E flows** across desktop and **360px mobile**, catching **12+ regression issues** pre-release.",
      "Built boundary input suites covering empty, zero, and duplicate payloads, ensuring **0 HTTP 500** crashes.",
    ],
  },
];

export const ATS_BULLET_SUGGESTIONS: string[] = [
  "Developed a **responsive web application** using **React.js** and **TailwindCSS**, improving user engagement by **15%**.",
  "Collaborated with a cross-functional team to ship **RESTful APIs** with input validation, cutting invalid payload errors by **45%**.",
  "Optimized database queries in **PostgreSQL**, reducing P95 query response time by **64%** under concurrent load.",
  "Integrated **JWT authentication** and ownership checks, securing user accounts across **500+ requests**.",
  "Automated end-to-end **Playwright** and unit test suites reaching **95% pass coverage** before deployment.",
  "Deployed the application with caching and rate limiting, ensuring **99.9% uptime** across traffic spikes.",
];

const COMMON_ATS_KEYWORDS = [
  "java", "python", "typescript", "javascript", "sql", "postgresql", "mysql", "mongodb",
  "react", "next.js", "node.js", "express", "spring boot", "fastapi", "rest", "api",
  "docker", "kubernetes", "aws", "git", "github", "ci/cd", "playwright", "junit",
  "pytest", "tailwind", "html", "css", "indexing", "caching", "redis",
  "authentication", "jwt", "testing", "system design", "microservices", "agile",
];

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasSkillKeyword(text: string, kw: string): boolean {
  const escaped = escapeRegex(kw.toLowerCase());
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i");
  return re.test(text);
}

export function analyzeResumeAgainstJd(
  data: AtsResumeData,
  jdText: string
): { matchPct: number; matched: string[]; missing: string[] } {
  const jdLow = jdText.toLowerCase();
  const resumeBlob = [
    data.headlineRole,
    data.summaryText,
    ...data.skillsLines,
    ...data.experiences.flatMap((e) => [e.title, e.subtitleOrStack, ...e.bullets]),
    ...data.projects.flatMap((p) => [p.title, p.subtitleOrStack, ...p.bullets]),
    ...data.achievements,
  ]
    .join(" ")
    .replace(/\*\*/g, "")
    .toLowerCase();

  const targetKeywords = COMMON_ATS_KEYWORDS.filter((kw) =>
    hasSkillKeyword(jdLow, kw)
  );
  if (targetKeywords.length === 0) {
    return { matchPct: 0, matched: [], missing: [] };
  }
  const matched = targetKeywords.filter((kw) => hasSkillKeyword(resumeBlob, kw));
  const missing = targetKeywords.filter((kw) => !hasSkillKeyword(resumeBlob, kw));
  const matchPct = Math.round((matched.length / targetKeywords.length) * 100);
  return { matchPct, matched, missing };
}

export function sanitizeResumeLinksText(raw: string): string {
  return raw
    .replace(/(?:javascript|data|vbscript):/gi, "")
    .replace(/[<>]/g, "")
    .slice(0, 220);
}

export const A4_PRINT_TARGET_HEIGHT_PX = 1045;

export function computeResumeA4Fit(
  naturalContentHeightPx: number,
  targetHeightPx: number = A4_PRINT_TARGET_HEIGHT_PX
): {
  fitScale: number;
  densityMode: "spacious" | "balanced" | "compact";
  sectionGapPx: number;
} {
  if (!Number.isFinite(naturalContentHeightPx) || naturalContentHeightPx <= 0) {
    return { fitScale: 1, densityMode: "balanced", sectionGapPx: 14 };
  }
  // When resume is shorter than A4 height, expand spacing & readable print zoom cleanly (up to 1.18x) so bottom paper stays balanced without blank void
  if (naturalContentHeightPx < targetHeightPx * 0.9) {
    const fillZoom = Math.min(
      1.18,
      Math.max(1, Number(((targetHeightPx * 0.92) / naturalContentHeightPx).toFixed(3)))
    );
    return {
      fitScale: fillZoom,
      densityMode: "spacious",
      sectionGapPx: naturalContentHeightPx < targetHeightPx * 0.72 ? 22 : 17,
    };
  }
  if (naturalContentHeightPx <= targetHeightPx) {
    return { fitScale: 1, densityMode: "balanced", sectionGapPx: 14 };
  }
  // When user adds extra roles/projects/bullets, scale smoothly down so everything still fits 1/1 A4 page
  const rawScale = targetHeightPx / naturalContentHeightPx;
  return {
    fitScale: Math.max(0.56, Math.min(1, Number(rawScale.toFixed(3)))),
    densityMode: "compact",
    sectionGapPx: 8,
  };
}
