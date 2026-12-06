import type { AcademyTrack, AcademyTrackId } from "./academy-types";
import type { JellykitAccent } from "./types";

export interface AcademyTrackMeta {
  id: AcademyTrackId;
  name: string;
  pillLabel: string;
  tagline: string;
  color: JellykitAccent;
  phaseCount: number;
  topicCount: number;
}

export const ACADEMY_TRACK_META: AcademyTrackMeta[] = [
  {
    id: "java",
    name: "Java & Spring Boot",
    pillLabel: "Java & Spring Boot",
    tagline:
      "Zero-to-Production Enterprise Backend — from first variable to Spring Security & Scale",
    color: "orange",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "python",
    name: "Python & FastAPI",
    pillLabel: "Python & FastAPI",
    tagline:
      "Readable Backend, Automation & AI Scripting — zero-to-production in 15 guided phases",
    color: "blue",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "sql",
    name: "SQL & PostgreSQL",
    pillLabel: "SQL & PostgreSQL",
    tagline:
      "Relational Modeling, Joins, B-Tree Indexes, EXPLAIN ANALYZE & Multi-Tenant Security",
    color: "mint",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "js_react",
    name: "JavaScript, React & Next.js",
    pillLabel: "JavaScript, React & Next.js",
    tagline:
      "Accessible Components, Async Hooks, App Router, Security & Web Vitals",
    color: "lavender",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "dsa",
    name: "DSA & Coding Interviews",
    pillLabel: "DSA & Coding Interviews",
    tagline:
      "Arrays, Hashing, Sliding Window, Stacks, Trees, Graphs & DP paired with Real Production Systems",
    color: "cyan",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "ml",
    name: "Machine Learning & Data Science",
    pillLabel: "Machine Learning & Data Science",
    tagline:
      "Features, Leakage Prevention, Precision/Recall, Model Serving & Drift Monitoring",
    color: "yellow",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "llm",
    name: "Gen-AI, LLMs, RAG & Agents",
    pillLabel: "Gen-AI, LLMs, RAG & Agents",
    tagline:
      "Tokens, Structured JSON, Embeddings, Hybrid Search, Grounded RAG, Evals & Guardrails",
    color: "pink",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "tools",
    name: "Company Tools (Git, Jira, Figma, Postman, Sentry)",
    pillLabel: "Company Tools (Git, Jira, Figma, Postman, Sentry)",
    tagline:
      "Full MNC Workflow: Planning, Design Tokens, API Testing, E2E Specs, Docker & Observability",
    color: "acid",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "sysdesign",
    name: "System Design (LLD & HLD)",
    pillLabel: "System Design (LLD & HLD)",
    tagline:
      "P99 Latency, Caching Stampedes, Sharding, CAP, Idempotency, Queues & High-Scale MNC Blueprints",
    color: "cyan",
    phaseCount: 15,
    topicCount: 60,
  },
  {
    id: "devops",
    name: "Cloud, Linux, Docker & DevOps",
    pillLabel: "Cloud, Linux, Docker & DevOps",
    tagline:
      "Linux Signals, Nginx TLS, Multi-Stage Docker, GitHub CI/CD, Kubernetes, Tracing & Zero-Downtime Rollouts",
    color: "mint",
    phaseCount: 15,
    topicCount: 60,
  },
];

export const TOTAL_ACADEMY_TOPICS = ACADEMY_TRACK_META.reduce(
  (sum, item) => sum + item.topicCount,
  0
);

export function isValidAcademyTrackId(
  value: string | null | undefined
): value is AcademyTrackId {
  return ACADEMY_TRACK_META.some((m) => m.id === value);
}

const trackPromiseCache = new Map<AcademyTrackId, Promise<AcademyTrack>>();

/**
 * Dynamically imports a single track module so Next.js code-splits the 600-topic
 * curriculum into 10 lightweight on-demand chunks instead of bundling everything
 * into the initial `/learn` page payload.
 */
export function loadAcademyTrack(id: AcademyTrackId): Promise<AcademyTrack> {
  const cached = trackPromiseCache.get(id);
  if (cached) return cached;

  let loader: Promise<AcademyTrack>;
  switch (id) {
    case "java":
      loader = import("./academy-tracks/java").then((m) => m.JAVA_TRACK);
      break;
    case "python":
      loader = import("./academy-tracks/python").then((m) => m.PYTHON_TRACK);
      break;
    case "sql":
      loader = import("./academy-tracks/sql").then((m) => m.SQL_TRACK);
      break;
    case "js_react":
      loader = import("./academy-tracks/js_react").then(
        (m) => m.JS_REACT_TRACK
      );
      break;
    case "dsa":
      loader = import("./academy-tracks/dsa").then((m) => m.DSA_TRACK);
      break;
    case "ml":
      loader = import("./academy-tracks/ml").then((m) => m.ML_TRACK);
      break;
    case "llm":
      loader = import("./academy-tracks/llm").then((m) => m.LLM_TRACK);
      break;
    case "tools":
      loader = import("./academy-tracks/tools").then((m) => m.TOOLS_TRACK);
      break;
    case "sysdesign":
      loader = import("./academy-tracks/sysdesign").then(
        (m) => m.SYSDESIGN_TRACK
      );
      break;
    case "devops":
      loader = import("./academy-tracks/devops").then((m) => m.DEVOPS_TRACK);
      break;
  }

  trackPromiseCache.set(id, loader);
  return loader;
}

export async function loadAllAcademyTracks(): Promise<AcademyTrack[]> {
  return Promise.all(ACADEMY_TRACK_META.map((m) => loadAcademyTrack(m.id)));
}
