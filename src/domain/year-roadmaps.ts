import type { PreferredProjectLanguage, RoleId } from "./types";
import type { VisualTrackId } from "./visual-syllabus/types";

export type StudyProgram = "btech" | "degree";
export type StudyYear = 1 | 2 | 3 | 4;
export type RoadmapTrackId =
  | "fullstack_java"
  | "python_ai"
  | "web_frontend"
  | "data_eng"
  | "cloud_devops"
  | "service_oa";

export interface StudyProfile {
  studyProgram: StudyProgram;
  studyYear: StudyYear;
  roadmapTrackId: RoadmapTrackId;
}

export interface RoadmapStep {
  id: string;
  label: string;
  kind: "learn" | "code" | "project" | "assessment";
  href: string;
  trackId?: VisualTrackId;
}

export interface RoadmapPhase {
  year: StudyYear;
  title: string;
  subtitle: string;
  arenaDifficulty: "Easy" | "Medium" | "Top75";
  projectHint: string;
  qualifierHint: string;
  steps: RoadmapStep[];
}

export interface RoadmapTrackSpec {
  id: RoadmapTrackId;
  label: string;
  tagline: string;
  arenaLang: "java" | "python" | "sql";
  playgroundLang: "java" | "python" | "js" | "sql";
  projectLanguages: PreferredProjectLanguage[];
  projectKeywords: string[];
  primaryRole: RoleId;
  recommendedRoles: RoleId[];
  recommendedStage: 1 | 2 | 3 | 4 | 5;
  trackOrder: VisualTrackId[];
  dailyByYear: Record<
    1 | 2 | 3 | 4,
    { learn: string; learnHref: string; code: string; codeHref: string; check: string; checkHref: string }
  >;
}

export const STUDY_PROFILE_UPDATED_EVENT = "roleloop:study-profile-updated";

export const VALID_STUDY_PROGRAMS = new Set<StudyProgram>(["btech", "degree"]);
export const VALID_ROADMAP_TRACKS = new Set<RoadmapTrackId>([
  "fullstack_java",
  "python_ai",
  "web_frontend",
  "data_eng",
  "cloud_devops",
  "service_oa",
]);

export const DEFAULT_STUDY_PROFILE: StudyProfile = {
  studyProgram: "btech",
  studyYear: 2,
  roadmapTrackId: "fullstack_java",
};

export const ROADMAP_TRACKS: RoadmapTrackSpec[] = [
  {
    id: "fullstack_java",
    label: "Full Stack Java",
    tagline: "Java, SQL, Web/React, Backend & System Design",
    arenaLang: "java",
    playgroundLang: "java",
    projectLanguages: ["java", "sql", "javascript"],
    projectKeywords: ["java", "spring", "sql", "postgres", "api", "ledger", "rest", "auth", "react"],
    primaryRole: "backend",
    recommendedRoles: ["backend", "frontend", "data_eng"],
    recommendedStage: 3,
    trackOrder: ["java", "sql", "web", "js_react", "backend", "sysdesign", "git", "cloud"],
    dailyByYear: {
      1: {
        learn: "1 Java or SQL visual lesson + quiz",
        learnHref: "/learn?track=java",
        code: "1 Easy Java problem",
        codeHref: "/challenges?lang=java&difficulty=Easy",
        check: "1 quick SQL basics review",
        checkHref: "/learn?track=sql",
      },
      2: {
        learn: "1 SQL, Web, or JS/React lesson + quiz",
        learnHref: "/learn?track=sql",
        code: "1 Easy/Med Java problem",
        codeHref: "/challenges?lang=java&difficulty=Medium",
        check: "1 mini project ticket",
        checkHref: "/workspace",
      },
      3: {
        learn: "1 Backend or System Design lesson + quiz",
        learnHref: "/learn?track=sysdesign",
        code: "1 Medium Java problem",
        codeHref: "/challenges?lang=java&difficulty=Medium",
        check: "1 PR bug hunt or Mock test",
        checkHref: "/qualifier",
      },
      4: {
        learn: "Revise 1 weak System Design or SQL topic",
        learnHref: "/learn?track=sql",
        code: "1 Top 75 Java interview problem",
        codeHref: "/challenges?lang=java&difficulty=Top75",
        check: "1 Strict OA mock or Voice HR",
        checkHref: "/qualifier",
      },
    },
  },
  {
    id: "python_ai",
    label: "Python + AI / ML",
    tagline: "Python, SQL, Data Eng, ML, LLMs & AI Studio",
    arenaLang: "python",
    playgroundLang: "python",
    projectLanguages: ["python", "sql"],
    projectKeywords: ["python", "ai", "llm", "rag", "agent", "ml", "fastapi", "data", "vector", "prompt"],
    primaryRole: "backend",
    recommendedRoles: ["backend", "data_eng", "designer"],
    recommendedStage: 3,
    trackOrder: ["python", "sql", "data_eng", "ml", "llm", "backend", "cloud", "git"],
    dailyByYear: {
      1: {
        learn: "1 Python or SQL visual lesson + quiz",
        learnHref: "/learn?track=python",
        code: "1 Easy Python problem",
        codeHref: "/challenges?lang=python&difficulty=Easy",
        check: "Try 1 AI Studio sample blueprint",
        checkHref: "/ai-studio",
      },
      2: {
        learn: "1 SQL or Data Eng lesson + quiz",
        learnHref: "/learn?track=data_eng",
        code: "1 Python DSA problem",
        codeHref: "/challenges?lang=python&difficulty=Medium",
        check: "1 AI Academy lesson",
        checkHref: "/ai-academy",
      },
      3: {
        learn: "1 ML or LLM/RAG visual lesson",
        learnHref: "/ai-academy",
        code: "1 Medium Python problem",
        codeHref: "/challenges?lang=python&difficulty=Medium",
        check: "Build 1 mini AI Workflow",
        checkHref: "/workflows",
      },
      4: {
        learn: "Revise 1 RAG / Agent / SQL concept",
        learnHref: "/ai-academy",
        code: "1 Top 75 Python problem",
        codeHref: "/challenges?lang=python&difficulty=Top75",
        check: "1 Strict OA mock or Voice interview",
        checkHref: "/interviews",
      },
    },
  },
  {
    id: "web_frontend",
    label: "Web Frontend",
    tagline: "HTML/CSS, JS/TypeScript, React, Git & APIs",
    arenaLang: "python",
    playgroundLang: "js",
    projectLanguages: ["javascript"],
    projectKeywords: ["react", "next", "ui", "frontend", "css", "html", "javascript", "typescript", "web", "dashboard"],
    primaryRole: "frontend",
    recommendedRoles: ["frontend", "ui_ux", "auto_qa"],
    recommendedStage: 3,
    trackOrder: ["web", "js_react", "git", "backend", "sysdesign", "qa_security", "sql"],
    dailyByYear: {
      1: {
        learn: "1 HTML/CSS or JS visual lesson + quiz",
        learnHref: "/learn?track=web",
        code: "1 Playground HTML/JS build",
        codeHref: "/playground",
        check: "1 quick Git workflow lesson",
        checkHref: "/learn?track=git",
      },
      2: {
        learn: "1 JS, TypeScript & React lesson",
        learnHref: "/learn?track=js_react",
        code: "1 Easy coding problem",
        codeHref: "/challenges?difficulty=Easy",
        check: "1 frontend sprint task",
        checkHref: "/workspace",
      },
      3: {
        learn: "1 Backend API or QA/Security lesson",
        learnHref: "/learn?track=backend",
        code: "1 Medium coding problem",
        codeHref: "/challenges?difficulty=Medium",
        check: "1 PR review / bug hunt",
        checkHref: "/tools",
      },
      4: {
        learn: "Revise React / Web Core concepts",
        learnHref: "/learn?track=js_react",
        code: "1 Top 75 problem",
        codeHref: "/challenges?difficulty=Top75",
        check: "1 Strict OA mock or Voice interview",
        checkHref: "/interviews",
      },
    },
  },
  {
    id: "data_eng",
    label: "Data Analyst / Engineer",
    tagline: "SQL, Python, Data Pipelines, Cloud & ML",
    arenaLang: "sql",
    playgroundLang: "sql",
    projectLanguages: ["sql", "python"],
    projectKeywords: ["sql", "data", "analytics", "etl", "pipeline", "warehouse", "spark", "postgres", "ledger", "report"],
    primaryRole: "data_eng",
    recommendedRoles: ["data_eng", "ba", "backend"],
    recommendedStage: 2,
    trackOrder: ["sql", "python", "data_eng", "cloud", "ml", "core_cs", "git"],
    dailyByYear: {
      1: {
        learn: "1 Free SQL visual lesson + quiz",
        learnHref: "/learn?track=sql",
        code: "1 Easy SQL query",
        codeHref: "/challenges?lang=sql&difficulty=Easy",
        check: "1 Python basics lesson",
        checkHref: "/learn?track=python",
      },
      2: {
        learn: "1 SQL Joins/Window or Python lesson",
        learnHref: "/learn?track=sql",
        code: "1 Medium SQL query",
        codeHref: "/challenges?lang=sql&difficulty=Medium",
        check: "1 Data Eng lesson",
        checkHref: "/learn?track=data_eng",
      },
      3: {
        learn: "1 Data Pipeline or Cloud lesson",
        learnHref: "/learn?track=data_eng",
        code: "1 Medium SQL problem",
        codeHref: "/challenges?lang=sql&difficulty=Medium",
        check: "1 Qualifier Aptitude/Tech mock",
        checkHref: "/qualifier",
      },
      4: {
        learn: "Revise SQL indexing & ETL tradeoffs",
        learnHref: "/learn?track=sql",
        code: "1 Top 75 SQL problem",
        codeHref: "/challenges?lang=sql&difficulty=Top75",
        check: "1 Strict OA mock or Voice interview",
        checkHref: "/qualifier",
      },
    },
  },
  {
    id: "cloud_devops",
    label: "Cloud & DevOps",
    tagline: "Core CS, Git, Cloud, DevOps, IaC & Security",
    arenaLang: "python",
    playgroundLang: "python",
    projectLanguages: ["cloud_devops", "python"],
    projectKeywords: ["cloud", "docker", "k8s", "kubernetes", "devops", "ci/cd", "terraform", "deploy", "sre", "monitor", "security", "aws"],
    primaryRole: "devops",
    recommendedRoles: ["devops", "prod_ops", "security"],
    recommendedStage: 5,
    trackOrder: ["core_cs", "git", "cloud", "devops", "cybersec", "backend", "sysdesign"],
    dailyByYear: {
      1: {
        learn: "1 Core CS or Git lesson + quiz",
        learnHref: "/learn?track=core_cs",
        code: "1 Easy Python scripting problem",
        codeHref: "/challenges?lang=python&difficulty=Easy",
        check: "1 GitHub team workflow lesson",
        checkHref: "/learn?track=git",
      },
      2: {
        learn: "1 Cloud or Backend networking lesson",
        learnHref: "/learn?track=cloud",
        code: "1 Easy/Med Python problem",
        codeHref: "/challenges?lang=python&difficulty=Medium",
        check: "1 sprint task in My Work",
        checkHref: "/workspace",
      },
      3: {
        learn: "1 DevOps, Docker or K8s lesson",
        learnHref: "/learn?track=devops",
        code: "1 Medium problem",
        codeHref: "/challenges?difficulty=Medium",
        check: "1 Security / PR bug check",
        checkHref: "/learn?track=cybersec",
      },
      4: {
        learn: "Revise System Design & Cloud FinOps",
        learnHref: "/learn?track=cloud",
        code: "1 Top 75 problem",
        codeHref: "/challenges?difficulty=Top75",
        check: "1 Strict OA mock or Voice interview",
        checkHref: "/interviews",
      },
    },
  },
  {
    id: "service_oa",
    label: "Service OA Fast Track",
    tagline: "TCS, Infosys & Wipro — Core CS, SQL, Java & Aptitude",
    arenaLang: "java",
    playgroundLang: "java",
    projectLanguages: ["java", "sql", "python"],
    projectKeywords: ["sql", "java", "crud", "ledger", "inventory", "booking", "auth", "banking", "student", "api"],
    primaryRole: "backend",
    recommendedRoles: ["backend", "manual_qa", "data_eng"],
    recommendedStage: 3,
    trackOrder: ["core_cs", "sql", "java", "python", "git", "backend", "web"],
    dailyByYear: {
      1: {
        learn: "1 Java or SQL basics lesson",
        learnHref: "/learn?track=sql",
        code: "1 Easy Java/Python problem",
        codeHref: "/challenges?difficulty=Easy",
        check: "1 Quant shortcuts tip",
        checkHref: "/qualifier?tab=shortcuts",
      },
      2: {
        learn: "1 Core CS (OS/DBMS/CN) lesson",
        learnHref: "/learn?track=core_cs",
        code: "1 Easy coding problem",
        codeHref: "/challenges?difficulty=Easy",
        check: "1 Quant shortcuts drill",
        checkHref: "/qualifier?tab=shortcuts",
      },
      3: {
        learn: "1 SQL or OOPs revision lesson",
        learnHref: "/learn?track=core_cs",
        code: "1 Medium Arena problem",
        codeHref: "/challenges?difficulty=Medium",
        check: "1 Qualifier Aptitude mock",
        checkHref: "/qualifier",
      },
      4: {
        learn: "Revise 1 weak Core CS / SQL topic",
        learnHref: "/learn?track=sql",
        code: "1 Top 75 placement problem",
        codeHref: "/challenges?difficulty=Top75",
        check: "1 Strict OA mock + HR voice drill",
        checkHref: "/qualifier",
      },
    },
  },
];

export function getRoadmapTrack(id?: string | null): RoadmapTrackSpec {
  return ROADMAP_TRACKS.find((t) => t.id === id) ?? ROADMAP_TRACKS[0];
}

export function doesProjectMatchRoadmap(
  project: {
    name?: string;
    domain?: string;
    featureScope?: string;
    coreLearning?: string;
    techStack?: string[];
    languages?: PreferredProjectLanguage[];
  },
  roadmapTrackId?: string | null
): boolean {
  const spec = getRoadmapTrack(roadmapTrackId);
  if (
    Array.isArray(project.languages) &&
    project.languages.some((l) => spec.projectLanguages.includes(l))
  ) {
    return true;
  }
  const haystack = [
    project.name,
    project.domain,
    project.featureScope,
    project.coreLearning,
    ...(project.techStack ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return spec.projectKeywords.some((kw) => {
    const k = kw.trim().toLowerCase();
    if (!k) return false;
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Require word boundaries so short tokens like "ai", "ui", "api", "rest" never match inside unrelated words
    return new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, "i").test(haystack);
  });
}

export function getRecommendedRolesForProject(
  roadmapTrackId?: string | null,
  projectContext?: string | null
): {
  primaryRole: RoleId;
  roles: RoleId[];
  stage: 1 | 2 | 3 | 4 | 5;
} {
  const spec = getRoadmapTrack(roadmapTrackId);
  const roles: RoleId[] = [...spec.recommendedRoles];
  const ctx = (projectContext ?? "").toLowerCase();
  const addRole = (r: RoleId) => {
    if (!roles.includes(r) && roles.length < 4) roles.push(r);
  };
  if (/\b(ai|llm|rag|agent|vector|ml)\b/.test(ctx)) {
    addRole("designer");
    addRole("data_eng");
  }
  if (/\b(security|fraud|auth|zero[\s-]?trust|ledger|payment)\b/.test(ctx)) {
    addRole("security");
  }
  if (/\b(sre|scale|cloud|deploy|k8s|monitor|incident)\b/.test(ctx)) {
    addRole("prod_ops");
  }
  return {
    primaryRole: spec.primaryRole,
    roles,
    stage: spec.recommendedStage,
  };
}

export function getMaxYearForProgram(program: StudyProgram): StudyYear {
  return program === "degree" ? 3 : 4;
}

export function formatStudyYearLabel(program: StudyProgram, year: StudyYear): string {
  const progLabel = program === "degree" ? "Degree" : "B.Tech";
  const maxYear = getMaxYearForProgram(program);
  const clamped = Math.min(year, maxYear);
  if (clamped === maxYear) return `${progLabel} · Final Yr`;
  const ord = clamped === 1 ? "1st" : clamped === 2 ? "2nd" : "3rd";
  return `${progLabel} · ${ord} Yr`;
}

export function inferStudyProfile(
  input: {
    studyProgram?: string | null;
    studyYear?: number | null;
    roadmapTrackId?: string | null;
    graduationYear?: number | null;
    programType?: string | null;
  },
  nowYear = new Date().getFullYear()
): StudyProfile {
  const studyProgram: StudyProgram =
    input.studyProgram === "degree" || input.studyProgram === "btech"
      ? input.studyProgram
      : input.programType === "degree"
        ? "degree"
        : "btech";

  const maxYr = getMaxYearForProgram(studyProgram);
  let studyYear: StudyYear;
  if (
    typeof input.studyYear === "number" &&
    input.studyYear >= 1 &&
    input.studyYear <= 4
  ) {
    studyYear = Math.min(maxYr, Math.floor(input.studyYear)) as StudyYear;
  } else if (typeof input.graduationYear === "number" && input.graduationYear >= 2024) {
    const remaining = input.graduationYear - nowYear;
    const computed = maxYr - Math.max(0, remaining);
    studyYear = Math.max(1, Math.min(maxYr, computed)) as StudyYear;
  } else {
    studyYear = Math.min(maxYr, 2) as StudyYear;
  }

  const roadmapTrackId: RoadmapTrackId = VALID_ROADMAP_TRACKS.has(
    input.roadmapTrackId as RoadmapTrackId
  )
    ? (input.roadmapTrackId as RoadmapTrackId)
    : "fullstack_java";

  return { studyProgram, studyYear, roadmapTrackId };
}

/**
 * Returns the calm 4-phase (or 3-phase for Degree) year roadmap strictly
 * mapped to real RoleLoop routes so students focus on one year at a time.
 */
export function buildYearPhases(profile: StudyProfile): RoadmapPhase[] {
  const track = getRoadmapTrack(profile.roadmapTrackId);
  const maxYr = getMaxYearForProgram(profile.studyProgram);
  const t = track.trackOrder;

  if (maxYr === 3) {
    return [
      {
        year: 1,
        title: "Year 1 · Foundations",
        subtitle: "Zero pressure: learn core syntax & SQL visually",
        arenaDifficulty: "Easy",
        projectHint: "Starter projects (#1–#3)",
        qualifierHint: "Skip strict OA for now — build confidence first",
        steps: [
          { id: "y1-l1", label: `Start ${t[0]?.toUpperCase()} Track`, kind: "learn", href: `/learn?track=${t[0]}`, trackId: t[0] },
          { id: "y1-l2", label: `Core ${t[1]?.toUpperCase()} Track`, kind: "learn", href: `/learn?track=${t[1]}`, trackId: t[1] },
          { id: "y1-c1", label: "Easy Coding Practice", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Easy` },
        ],
      },
      {
        year: 2,
        title: "Year 2 · Builder",
        subtitle: "Ship real team tickets & build steady DSA habits",
        arenaDifficulty: "Medium",
        projectHint: "Core team sprint projects",
        qualifierHint: "Try 1 light aptitude quiz per week",
        steps: [
          { id: "y2-l1", label: `Build ${t[2]?.toUpperCase()} Skills`, kind: "learn", href: `/learn?track=${t[2]}`, trackId: t[2] },
          { id: "y2-p1", label: "My Work Sprint Tasks", kind: "project", href: "/workspace" },
          { id: "y2-c1", label: "Medium Coding Arena", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Medium` },
        ],
      },
      {
        year: 3,
        title: "Final Year · Placement Mode",
        subtitle: "Strict OAs, Weak Spots, Interviews & Verified Portfolio",
        arenaDifficulty: "Top75",
        projectHint: "Polish portfolio-ready capstone proof",
        qualifierHint: "Strict OA Mode + Weekly Weak Spots drill",
        steps: [
          { id: "y3-q1", label: "Strict OA Qualifier Mocks", kind: "assessment", href: "/qualifier" },
          { id: "y3-c1", label: "Top 75 Placement Arena", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Top75` },
          { id: "y3-i1", label: "Mock Interview Room", kind: "assessment", href: "/interviews" },
        ],
      },
    ];
  }

  return [
    {
      year: 1,
      title: "1st Year · Foundations",
      subtitle: "Zero pressure: learn core syntax & SQL visually",
      arenaDifficulty: "Easy",
      projectHint: "Starter projects (#1–#3)",
      qualifierHint: "Skip strict OA pressure — focus on basics",
      steps: [
        { id: "b1-l1", label: `Start ${t[0]?.toUpperCase()} Track`, kind: "learn", href: `/learn?track=${t[0]}`, trackId: t[0] },
        { id: "b1-l2", label: `Core ${t[1]?.toUpperCase()} Track`, kind: "learn", href: `/learn?track=${t[1]}`, trackId: t[1] },
        { id: "b1-c1", label: "Easy Coding Practice", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Easy` },
      ],
    },
    {
      year: 2,
      title: "2nd Year · Core Builder",
      subtitle: "Connect DB + UI/API & ship real sprint tasks",
      arenaDifficulty: "Medium",
      projectHint: "Core team sprint projects",
      qualifierHint: "1 Quant shortcuts drill when free",
      steps: [
        { id: "b2-l1", label: `Build ${t[2]?.toUpperCase()} Skills`, kind: "learn", href: `/learn?track=${t[2]}`, trackId: t[2] },
        { id: "b2-p1", label: "My Work Sprint Tasks", kind: "project", href: "/workspace" },
        { id: "b2-c1", label: "Easy/Med Coding Arena", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Medium` },
      ],
    },
    {
      year: 3,
      title: "3rd Year · Job Ready",
      subtitle: "System Design, PR bug hunts & first mock tests",
      arenaDifficulty: "Medium",
      projectHint: "Intermediate & AI Live Lab projects",
      qualifierHint: "Start weekly Qualifier Mocks",
      steps: [
        { id: "b3-l1", label: `Advance: ${t[4]?.toUpperCase()} / ${t[5]?.toUpperCase()}`, kind: "learn", href: `/learn?track=${t[4] ?? t[0]}`, trackId: t[4] ?? t[0] },
        { id: "b3-p1", label: "PR Reviews & Work Tools", kind: "project", href: "/tools" },
        { id: "b3-q1", label: "Qualifier Mock Practice", kind: "assessment", href: "/qualifier" },
      ],
    },
    {
      year: 4,
      title: "Final Year · Placement Mode",
      subtitle: "Strict OAs, Weak Spots, Voice Interviews & Portfolio",
      arenaDifficulty: "Top75",
      projectHint: "Highlight verified capstone proof",
      qualifierHint: "Strict OA Mode + Weak Spots daily",
      steps: [
        { id: "b4-q1", label: "Strict OA Qualifier Mocks", kind: "assessment", href: "/qualifier" },
        { id: "b4-c1", label: "Top 75 Placement Arena", kind: "code", href: `/challenges?lang=${track.arenaLang}&difficulty=Top75` },
        { id: "b4-i1", label: "Voice Mock Interviews", kind: "assessment", href: "/interviews" },
      ],
    },
  ];
}

export function getActiveDailyFocus(profile: StudyProfile) {
  const track = getRoadmapTrack(profile.roadmapTrackId);
  const maxYr = getMaxYearForProgram(profile.studyProgram);
  const mappedYear = (
    maxYr === 3 && profile.studyYear === 3 ? 4 : Math.min(4, profile.studyYear)
  ) as 1 | 2 | 3 | 4;
  return track.dailyByYear[mappedYear];
}

export function getStudyProfileStorageKey(userId: string): string {
  return `roleloop_study_profile_${userId || "anon"}`;
}

export function readLocalStudyProfile(userId: string): Partial<StudyProfile> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getStudyProfileStorageKey(userId));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<StudyProfile>;
    return p && typeof p === "object" ? p : null;
  } catch {
    return null;
  }
}

export function saveLocalStudyProfile(userId: string, profile: StudyProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStudyProfileStorageKey(userId), JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(STUDY_PROFILE_UPDATED_EVENT, { detail: profile }));
  } catch {
    // ignore storage errors
  }
}
