import type {
  AlgoLang,
  AnyVisualLesson,
  VisualTrack,
  VisualTrackId,
  VisualTrackMeta,
} from "./types";

export const VISUAL_TRACK_CATALOG: VisualTrackMeta[] = [
  {
    id: "java",
    name: "Java Zero to Hero",
    pillLabel: "Java (99)",
    level: "Start Here · Zero to Hero",
    tagline:
      "Start from zero (variables, loops, OOP, collections, streams & threads) through full interview algorithms with Java animations & live runner",
    color: "blue",
    moduleCount: 19,
    lessonCount: 99,
  },
  {
    id: "python",
    name: "Python Zero to Hero",
    pillLabel: "Python (98)",
    level: "Start Here · Zero to Hero",
    tagline:
      "Start from zero (basics, lists, dicts, functions, OOP, decorators & async) through full interview algorithms with Python animations & live Pyodide",
    color: "yellow",
    moduleCount: 19,
    lessonCount: 98,
  },
  {
    id: "sql",
    name: "SQL & Databases",
    pillLabel: "SQL DB (57)",
    level: "Start Here · Zero to Hero",
    tagline:
      "3-Zone Database -> Result -> Real App canvas across Queries, Joins, Windows, B-Trees & Real Apps",
    color: "mint",
    moduleCount: 9,
    lessonCount: 57,
  },
  {
    id: "web",
    name: "HTML, CSS & Responsive Web UI",
    pillLabel: "HTML & CSS (12)",
    level: "Start Here · Zero to Hero",
    tagline:
      "Semantic HTML tags, Flexbox & Grid layouts, mobile breakpoints, forms & accessible UI states",
    color: "pink",
    moduleCount: 3,
    lessonCount: 12,
  },
  {
    id: "js_react",
    name: "JavaScript, TypeScript & React",
    pillLabel: "JS & React (21)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero: how timers work, safe data checks, fast UI screen updates, hooks & page routing",
    color: "lavender",
    moduleCount: 5,
    lessonCount: 21,
  },
  {
    id: "sysdesign",
    name: "System Design",
    pillLabel: "System Design (41)",
    level: "Basics → Advanced",
    tagline:
      "Start from 1 server + DB to live packet flows, millisecond telemetry, caching & whole-system architectures",
    color: "cyan",
    moduleCount: 9,
    lessonCount: 41,
  },
  {
    id: "cloud",
    name: "Cloud Architecture & FinOps",
    pillLabel: "Cloud (27)",
    level: "Intermediate",
    tagline:
      "Compute, Kubernetes, VPC networking, storage tiers, CDN edge, IAM least privilege & multi-region DR",
    color: "cyan",
    moduleCount: 6,
    lessonCount: 27,
  },
  {
    id: "data_eng",
    name: "Data Engineering & Lakehouse",
    pillLabel: "Data Eng (31)",
    level: "Intermediate",
    tagline:
      "Medallion lakehouses, Delta/Iceberg, Spark shuffles, Airflow DAGs, dbt contracts, Flink & CDC",
    color: "mint",
    moduleCount: 10,
    lessonCount: 31,
  },
  {
    id: "backend",
    name: "Backend & Distributed Networking",
    pillLabel: "Backend & Net (39)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero (servers, APIs & DBs) through HTTP/1-3, TCP/TLS, Spring Boot & FastAPI, JWT auth & resilience",
    color: "orange",
    moduleCount: 9,
    lessonCount: 39,
  },
  {
    id: "git",
    name: "Git, GitHub & Team Workflow",
    pillLabel: "Git & GitHub (13)",
    level: "Start Here · Zero to Hero",
    tagline:
      "Save checkpoints, work on safe branches, merge pull requests, fix conflicts & ship cleanly",
    color: "mint",
    moduleCount: 3,
    lessonCount: 13,
  },
  {
    id: "core_cs",
    name: "Core CS (OS, DBMS, CN & OOPs)",
    pillLabel: "Core CS (17)",
    level: "Basics → Advanced",
    tagline:
      "Animated OS deadlocks & paging, DBMS ACID & B+ Trees, TCP/DNS networks, and OOPs SOLID",
    color: "lavender",
    moduleCount: 4,
    lessonCount: 17,
  },
  {
    id: "devops",
    name: "DevOps, IaC & GitOps",
    pillLabel: "DevOps & IaC (24)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero (DevOps, CI/CD & containers) through Kubernetes, canary rollouts, Terraform IaC & GitOps",
    color: "acid",
    moduleCount: 8,
    lessonCount: 24,
  },
  {
    id: "cybersec",
    name: "Cybersecurity, Zero Trust & SOC",
    pillLabel: "CyberSec (24)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero (CIA Triad & threats) through cryptography, TLS/PKI, Zero Trust, SSO/OIDC & SIEM/SOAR",
    color: "pink",
    moduleCount: 6,
    lessonCount: 24,
  },
  {
    id: "pm",
    name: "Technical Project Management",
    pillLabel: "PM (17)",
    level: "Start Here · Zero to Hero",
    tagline:
      "Charter, WBS, Critical Path, PERT estimation, RACI, Earned Value (EVM) & Risk Governance",
    color: "lavender",
    moduleCount: 5,
    lessonCount: 17,
  },
  {
    id: "sdlc_adlc",
    name: "SDLC & Agentic ADLC",
    pillLabel: "SDLC / ADLC (15)",
    level: "Basics → Advanced",
    tagline:
      "Waterfall, Agile, DevSecOps CI/CD compared side-by-side with Agentic ADLC & Human Gates",
    color: "cyan",
    moduleCount: 4,
    lessonCount: 15,
  },
  {
    id: "qa_security",
    name: "QA Testing & App Security",
    pillLabel: "QA & Security (13)",
    level: "Basics → Advanced",
    tagline:
      "Step-by-step automated tests, catching 0/empty bugs early, and blocking common hacker tricks",
    color: "orange",
    moduleCount: 3,
    lessonCount: 13,
  },
  {
    id: "ml",
    name: "Machine Learning Pipelines",
    pillLabel: "Machine Learning (17)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero (rules vs learning from data) through feature matrices, neural nets, CNNs & drift checks",
    color: "pink",
    moduleCount: 4,
    lessonCount: 17,
  },
  {
    id: "llm",
    name: "LLMs, RAG & Agents",
    pillLabel: "LLMs & RAG (17)",
    level: "Basics → Advanced",
    tagline:
      "Start from zero (GenAI, LLMs & Agents) through attention, embeddings, RAG retrieval, MCP tools & routing",
    color: "cyan",
    moduleCount: 4,
    lessonCount: 17,
  },
];

export const TOTAL_VISUAL_LESSONS = VISUAL_TRACK_CATALOG.reduce(
  (sum, t) => sum + t.lessonCount,
  0
);

export interface ResolvedTrackRoute {
  trackId: VisualTrackId;
  defaultAlgoLang: AlgoLang;
  moduleIdx: number;
}

export function resolveLegacyTrackAndModule(
  trackParam: string | null | undefined,
  phaseOrModuleParam: string | number | null | undefined
): ResolvedTrackRoute {
  const rawTrack = (trackParam ?? "java").toLowerCase().trim();
  const parsedNum = Number(phaseOrModuleParam ?? "1");
  const safeNum = Number.isFinite(parsedNum) && parsedNum >= 1 ? parsedNum : 1;

  let trackId: VisualTrackId = "java";
  let defaultAlgoLang: AlgoLang = "java";

  if (rawTrack === "java" || rawTrack === "dsa" || rawTrack === "algo") {
    trackId = "java";
    defaultAlgoLang = "java";
  } else if (rawTrack === "python") {
    trackId = "python";
    defaultAlgoLang = "python";
  } else if (rawTrack === "tools") {
    trackId = "backend";
  } else if (rawTrack === "html" || rawTrack === "css" || rawTrack === "web") {
    trackId = "web";
  } else if (rawTrack === "git" || rawTrack === "github") {
    trackId = "git";
  } else if (
    rawTrack === "qa_security" ||
    rawTrack === "qa" ||
    rawTrack === "testing"
  ) {
    trackId = "qa_security";
  } else if (
    rawTrack === "core_cs" ||
    rawTrack === "os" ||
    rawTrack === "dbms" ||
    rawTrack === "cn" ||
    rawTrack === "oops"
  ) {
    trackId = "core_cs";
  } else if (
    rawTrack === "data_eng" ||
    rawTrack === "data" ||
    rawTrack === "data-eng" ||
    rawTrack === "spark"
  ) {
    trackId = "data_eng";
  } else if (
    rawTrack === "cloud" ||
    rawTrack === "aws" ||
    rawTrack === "azure"
  ) {
    trackId = "cloud";
  } else if (
    rawTrack === "cybersec" ||
    rawTrack === "cyber" ||
    rawTrack === "security" ||
    rawTrack === "zero-trust"
  ) {
    trackId = "cybersec";
  } else if (
    rawTrack === "pm" ||
    rawTrack === "project-management" ||
    rawTrack === "project_management"
  ) {
    trackId = "pm";
  } else if (
    rawTrack === "sdlc_adlc" ||
    rawTrack === "sdlc" ||
    rawTrack === "adlc"
  ) {
    trackId = "sdlc_adlc";
  } else if (
    rawTrack === "sql" ||
    rawTrack === "sysdesign" ||
    rawTrack === "backend" ||
    rawTrack === "js_react" ||
    rawTrack === "devops" ||
    rawTrack === "ml" ||
    rawTrack === "llm"
  ) {
    trackId = rawTrack;
  }

  const meta =
    VISUAL_TRACK_CATALOG.find((t) => t.id === trackId) ??
    VISUAL_TRACK_CATALOG[0];

  // If caller passed an old 1..15 ?phase= param, proportion cleanly into 0..moduleCount-1
  const moduleIdx = Math.max(
    0,
    Math.min(meta.moduleCount - 1, safeNum <= meta.moduleCount ? safeNum - 1 : Math.floor(((safeNum - 1) * meta.moduleCount) / 15))
  );

  return { trackId, defaultAlgoLang, moduleIdx };
}

export async function loadVisualTrack(
  trackId: VisualTrackId
): Promise<VisualTrack<AnyVisualLesson>> {
  switch (trackId) {
    case "sql": {
      const m = await import("./sql");
      return m.SQL_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "java": {
      const [foundMod, algoMod] = await Promise.all([
        import("./java-zero-to-hero"),
        import("./algo"),
      ]);
      const baseOffset = foundMod.JAVA_FOUNDATION_MODULES.length;
      const dsaModules = algoMod.ALGO_VISUAL_TRACK.modules.map((mod, idx) => ({
        ...mod,
        moduleNumber: baseOffset + idx + 1,
        lessons: mod.lessons.map((l) => ({
          ...l,
          moduleNumber: baseOffset + idx + 1,
        })),
      }));
      return {
        ...algoMod.ALGO_VISUAL_TRACK,
        id: "java",
        name: "Java Zero to Hero",
        tagline:
          "Start from variables & loops, learn OOP & collections, and finish all 14 interview algorithm modules in plain English",
        color: "blue",
        modules: [...foundMod.JAVA_FOUNDATION_MODULES, ...dsaModules],
      } as VisualTrack<AnyVisualLesson>;
    }
    case "python": {
      const [foundMod, algoMod] = await Promise.all([
        import("./python-zero-to-hero"),
        import("./algo"),
      ]);
      const baseOffset = foundMod.PYTHON_FOUNDATION_MODULES.length;
      const dsaModules = algoMod.ALGO_VISUAL_TRACK.modules.map((mod, idx) => ({
        ...mod,
        moduleNumber: baseOffset + idx + 1,
        lessons: mod.lessons.map((l) => ({
          ...l,
          moduleNumber: baseOffset + idx + 1,
        })),
      }));
      return {
        ...algoMod.ALGO_VISUAL_TRACK,
        id: "python",
        name: "Python Zero to Hero",
        tagline:
          "Start from Python basics, lists, dicts, functions & OOP, then master all 14 interview algorithm modules visually",
        color: "yellow",
        modules: [...foundMod.PYTHON_FOUNDATION_MODULES, ...dsaModules],
      } as VisualTrack<AnyVisualLesson>;
    }
    case "sysdesign": {
      const m = await import("./sysdesign");
      return m.SYSDESIGN_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "backend":
    case "devops": {
      const m = await import("./applied-backend-devops-tools");
      return m.APPLIED_INFRA_TRACKS[trackId] as VisualTrack<AnyVisualLesson>;
    }
    case "js_react":
    case "ml":
    case "llm": {
      const m = await import("./applied-js-ai");
      return m.APPLIED_JS_AI_TRACKS[trackId] as VisualTrack<AnyVisualLesson>;
    }
    case "web":
    case "git":
    case "qa_security": {
      const m = await import("./applied-web-git-qa");
      return m.APPLIED_WEB_GIT_QA_TRACKS[trackId] as VisualTrack<AnyVisualLesson>;
    }
    case "core_cs": {
      const m = await import("./applied-core-cs");
      return m.CORE_CS_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "data_eng": {
      const m = await import("./tracks/data-eng");
      return m.DATA_ENG_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "cloud": {
      const m = await import("./tracks/cloud");
      return m.CLOUD_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "cybersec": {
      const m = await import("./tracks/cybersec");
      return m.CYBERSEC_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "pm": {
      const m = await import("./tracks/pm");
      return m.PM_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "sdlc_adlc": {
      const m = await import("./tracks/sdlc-adlc");
      return m.SDLC_ADLC_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
  }
}

export async function loadAllVisualTracks(): Promise<VisualTrack<AnyVisualLesson>[]> {
  return Promise.all(VISUAL_TRACK_CATALOG.map((meta) => loadVisualTrack(meta.id)));
}
