import type {
  AlgoLang,
  AnyVisualLesson,
  VisualTrack,
  VisualTrackId,
  VisualTrackMeta,
} from "./types";

export const VISUAL_TRACK_CATALOG: VisualTrackMeta[] = [
  {
    id: "sql",
    name: "SQL & Databases",
    pillLabel: "SQL DB (57)",
    tagline:
      "3-Zone Database -> Result -> Real App canvas across Queries, Joins, Windows, B-Trees & Real Apps",
    color: "mint",
    moduleCount: 9,
    lessonCount: 57,
  },
  {
    id: "algo",
    name: "Algorithms (Java & Python)",
    pillLabel: "Java & Python Algo (86)",
    tagline:
      "Isometric SVG visualizations synchronized with Java & Python code from Big-O through Dynamic Programming",
    color: "blue",
    moduleCount: 14,
    lessonCount: 86,
  },
  {
    id: "sysdesign",
    name: "System Design",
    pillLabel: "System Design (40)",
    tagline:
      "Live packet flows, millisecond telemetry, server load meters & whole-system architectures",
    color: "cyan",
    moduleCount: 9,
    lessonCount: 40,
  },
  {
    id: "backend",
    name: "Backend APIs (Java & Python)",
    pillLabel: "Backend APIs (12)",
    tagline:
      "Spring Boot & FastAPI request flows, JWT auth boundaries, ORM transactions & caching",
    color: "orange",
    moduleCount: 3,
    lessonCount: 12,
  },
  {
    id: "js_react",
    name: "JavaScript, TypeScript & React",
    pillLabel: "JS & React (16)",
    tagline:
      "Visual Event Loop, Type narrowing, React reconciliation & accessible async UI states",
    color: "lavender",
    moduleCount: 4,
    lessonCount: 16,
  },
  {
    id: "devops",
    name: "DevOps, Docker & CI/CD",
    pillLabel: "DevOps & CI (12)",
    tagline:
      "Multi-stage Docker builds, GitHub Actions gates, Sentry alerts & zero-downtime rollouts",
    color: "acid",
    moduleCount: 3,
    lessonCount: 12,
  },
  {
    id: "tools",
    name: "Company Engineering Tools",
    pillLabel: "Company Tools (12)",
    tagline:
      "Visual workflows for Jira specs, Git branching/rebasing, Postman tests & PR Code Reviews",
    color: "yellow",
    moduleCount: 3,
    lessonCount: 12,
  },
  {
    id: "ml",
    name: "Machine Learning Pipelines",
    pillLabel: "Machine Learning (12)",
    tagline:
      "Feature matrices, gradient descent steps, precision/recall tradeoffs & drift detection",
    color: "pink",
    moduleCount: 3,
    lessonCount: 12,
  },
  {
    id: "llm",
    name: "LLMs, RAG & Agents",
    pillLabel: "LLMs & RAG (12)",
    tagline:
      "Tokens, embeddings, vector retrieval, structured JSON schemas & guardrail pipelines",
    color: "cyan",
    moduleCount: 3,
    lessonCount: 12,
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
  const rawTrack = (trackParam ?? "sql").toLowerCase().trim();
  const parsedNum = Number(phaseOrModuleParam ?? "1");
  const safeNum = Number.isFinite(parsedNum) && parsedNum >= 1 ? parsedNum : 1;

  let trackId: VisualTrackId = "sql";
  let defaultAlgoLang: AlgoLang = "java";

  if (rawTrack === "java" || rawTrack === "dsa") {
    trackId = "algo";
    defaultAlgoLang = "java";
  } else if (rawTrack === "python") {
    // Legacy python?phase=6 backend links route to Backend APIs if phase >= 5, else Python Algo
    if (safeNum >= 5 && safeNum <= 10 && !trackParam?.includes("algo")) {
      trackId = "backend";
    } else {
      trackId = "algo";
    }
    defaultAlgoLang = "python";
  } else if (rawTrack === "algo") {
    trackId = "algo";
    defaultAlgoLang = "java";
  } else if (
    rawTrack === "sql" ||
    rawTrack === "sysdesign" ||
    rawTrack === "backend" ||
    rawTrack === "js_react" ||
    rawTrack === "devops" ||
    rawTrack === "tools" ||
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
    case "algo": {
      const m = await import("./algo");
      return m.ALGO_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "sysdesign": {
      const m = await import("./sysdesign");
      return m.SYSDESIGN_VISUAL_TRACK as VisualTrack<AnyVisualLesson>;
    }
    case "backend":
    case "devops":
    case "tools": {
      const m = await import("./applied-backend-devops-tools");
      return m.APPLIED_INFRA_TRACKS[trackId] as VisualTrack<AnyVisualLesson>;
    }
    case "js_react":
    case "ml":
    case "llm": {
      const m = await import("./applied-js-ai");
      return m.APPLIED_JS_AI_TRACKS[trackId] as VisualTrack<AnyVisualLesson>;
    }
  }
}

export async function loadAllVisualTracks(): Promise<VisualTrack<AnyVisualLesson>[]> {
  return Promise.all(VISUAL_TRACK_CATALOG.map((meta) => loadVisualTrack(meta.id)));
}
