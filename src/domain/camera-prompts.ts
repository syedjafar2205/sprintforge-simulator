import { VISUAL_TRACK_CATALOG } from "./visual-syllabus/catalog";
import type { CameraMode, VideoPromptRecord } from "./camera-types";

const VALID_TRACK_IDS = new Set<string>(VISUAL_TRACK_CATALOG.map((t) => t.id));

/**
 * Validated RoleLoop visual track lesson links for Fix-It Cards.
 * Every linkedTrackId is strictly verified against VISUAL_TRACK_CATALOG.
 */
export function buildSafeLessonPath(trackId: string, lessonSlug?: string): string {
  const safeTrack = VALID_TRACK_IDS.has(trackId) ? trackId : "core_cs";
  if (lessonSlug && /^[a-z0-9-]+$/i.test(lessonSlug)) {
    return `/learn?track=${encodeURIComponent(safeTrack)}&lesson=${encodeURIComponent(lessonSlug)}`;
  }
  return `/learn?track=${encodeURIComponent(safeTrack)}`;
}

export function getTrackDisplayName(trackId: string): string {
  return VISUAL_TRACK_CATALOG.find((t) => t.id === trackId)?.name ?? "Core CS Visual Track";
}

export const SEEDED_CAMERA_PROMPTS: VideoPromptRecord[] = [
  // ---- TECHNICAL ROUND (Arjun — Senior Engineer) ----
  {
    id: "tech-dbms-acid-01",
    mode: "tech_interview",
    domain: "sql",
    promptText:
      "Suppose two users click 'Buy Now' at the exact same millisecond on the last item in stock. How would you prevent overselling in SQL/DBMS?",
    expectedConcepts: ["transaction", "lock", "isolation", "atomic", "constraint", "rollback"],
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-transactions",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-index-02",
    mode: "tech_interview",
    domain: "sql",
    promptText:
      "An orders table has 5 million rows and searching by user_id and created_at is slow. How would you speed it up with indexing, and what trade-off does an index add?",
    expectedConcepts: ["composite index", "b-tree", "column order", "write overhead", "explain"],
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-45-composite-indexes",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-join-03",
    mode: "tech_interview",
    domain: "sql",
    promptText:
      "Explain the difference between INNER JOIN, LEFT JOIN, and finding customers who have never placed an order.",
    expectedConcepts: ["inner join", "left join", "null", "is null", "matching rows"],
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-joins",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-oops-solid-04",
    mode: "tech_interview",
    domain: "core_cs",
    promptText:
      "Using a real example like payments or notifications, explain abstraction, polymorphism, and why composition is often preferred over deep inheritance.",
    expectedConcepts: ["interface", "polymorphism", "abstraction", "composition", "coupling"],
    linkedTrackId: "core_cs",
    linkedLessonSlug: "cs-15-composition-over-inheritance",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-os-deadlock-05",
    mode: "tech_interview",
    domain: "core_cs",
    promptText:
      "What is a deadlock in Operating Systems? Give one practical example and explain one simple way engineers prevent it.",
    expectedConcepts: ["mutual exclusion", "hold and wait", "circular wait", "lock ordering", "timeout"],
    linkedTrackId: "core_cs",
    linkedLessonSlug: "os-deadlocks",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-cn-http-06",
    mode: "tech_interview",
    domain: "backend",
    promptText:
      "Walk through what happens from the moment you hit Enter on https://roleloop.in until the page loads in the browser.",
    expectedConcepts: ["dns", "tcp", "tls", "http", "server", "render"],
    linkedTrackId: "backend",
    linkedLessonSlug: "http-lifecycle",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-dsa-hashmap-07",
    mode: "tech_interview",
    domain: "java",
    promptText:
      "How does a HashMap give O(1) lookup on average, and what happens when two different keys produce the same hash?",
    expectedConcepts: ["hash function", "bucket", "collision", "chaining", "equals", "load factor"],
    linkedTrackId: "java",
    linkedLessonSlug: "hash-maps",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-dsa-twopointer-08",
    mode: "tech_interview",
    domain: "java",
    promptText:
      "You have a sorted array of numbers and a target sum. How would you find two elements that add up to the target faster than nested loops?",
    expectedConcepts: ["two pointer", "left right", "sorted", "o(n)", "space o(1)"],
    linkedTrackId: "java",
    linkedLessonSlug: "two-pointers",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-equals-09",
    mode: "tech_interview",
    domain: "java",
    promptText:
      "In Java, what is the difference between == and .equals(), and why should you override hashCode() whenever you override equals()?",
    expectedConcepts: ["reference", "value equality", "hashcode contract", "hashmap", "bucket"],
    linkedTrackId: "java",
    linkedLessonSlug: "java-oop-equals",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-mutable-10",
    mode: "tech_interview",
    domain: "python",
    promptText:
      "Explain the difference between a list, tuple, and dictionary in Python, and mention one common bug with mutable default arguments.",
    expectedConcepts: ["mutable", "immutable", "hashable", "default argument", "none"],
    linkedTrackId: "python",
    linkedLessonSlug: "py-05-functions-errors",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-generator-11",
    mode: "tech_interview",
    domain: "python",
    promptText:
      "If you need to read a 5 GB log file on a 4 GB RAM laptop in Python, why would you choose a generator with yield instead of returning a full list?",
    expectedConcepts: ["lazy evaluation", "memory", "yield", "iterator", "streaming"],
    linkedTrackId: "python",
    linkedLessonSlug: "py-14-generators-yield",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-api-rest-12",
    mode: "tech_interview",
    domain: "backend",
    promptText:
      "A student clicks 'Pay Now' twice on slow college Wi-Fi. How would you design the backend payment API so they are never charged twice?",
    expectedConcepts: ["idempotency", "unique key", "status code", "atomic", "retry"],
    linkedTrackId: "backend",
    linkedLessonSlug: "rest-idempotency",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sec-auth-13",
    mode: "tech_interview",
    domain: "qa_security",
    promptText:
      "What is the difference between authentication and authorization, and how should a web app safely store user passwords?",
    expectedConcepts: ["identity", "permission", "hash", "salt", "bcrypt", "scrypt"],
    linkedTrackId: "qa_security",
    linkedLessonSlug: "auth-security",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sec-sqli-14",
    mode: "tech_interview",
    domain: "qa_security",
    promptText:
      "Explain SQL injection in plain English and show how parameterized queries stop it completely.",
    expectedConcepts: ["untrusted input", "concatenation", "parameterized", "prepared statement", "data vs code"],
    linkedTrackId: "qa_security",
    linkedLessonSlug: "sql-injection",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-react-state-15",
    mode: "tech_interview",
    domain: "js_react",
    promptText:
      "Why do React components re-render, and how do you decide between keeping state local with useState vs moving it up or memoizing?",
    expectedConcepts: ["state", "props", "re-render", "lifting state", "useeffect", "virtual dom"],
    linkedTrackId: "js_react",
    linkedLessonSlug: "react-state-flow",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-js-async-16",
    mode: "tech_interview",
    domain: "js_react",
    promptText:
      "How does async/await work on JavaScript's single-threaded event loop without freezing the browser UI?",
    expectedConcepts: ["event loop", "promise", "call stack", "microtask", "non-blocking"],
    linkedTrackId: "js_react",
    linkedLessonSlug: "js-event-loop",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sd-cache-17",
    mode: "tech_interview",
    domain: "sysdesign",
    promptText:
      "Your homepage makes the same heavy database query 500 times a second. How would caching with Redis help, and what happens when cached data goes stale?",
    expectedConcepts: ["cache-aside", "ttl", "invalidation", "cache miss", "fallback"],
    linkedTrackId: "sysdesign",
    linkedLessonSlug: "sd-caching-redis",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sd-debug-18",
    mode: "tech_interview",
    domain: "sysdesign",
    promptText:
      "Production API latency suddenly jumped from 100 ms to 5 seconds right after a deploy. Walk through your first 10 minutes of debugging.",
    expectedConcepts: ["logs", "metrics", "rollback", "database", "recent deploy", "bottleneck"],
    linkedTrackId: "sysdesign",
    linkedLessonSlug: "sd-observability",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-git-conflict-19",
    mode: "tech_interview",
    domain: "git",
    promptText:
      "You open a Pull Request and Git shows a merge conflict in a file your teammate also edited. How do you resolve it safely without losing either change?",
    expectedConcepts: ["pull", "fetch", "markers", "diff", "test", "commit"],
    linkedTrackId: "git",
    linkedLessonSlug: "git-merge-conflicts",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-llm-rag-20",
    mode: "tech_interview",
    domain: "llm",
    promptText:
      "If you build a college placement chatbot using an LLM, why use RAG instead of just pasting all PDFs into the prompt every time?",
    expectedConcepts: ["retrieval", "embeddings", "chunking", "context limit", "hallucination", "citations"],
    linkedTrackId: "llm",
    linkedLessonSlug: "llm-rag-basics",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-ml-overfit-21",
    mode: "tech_interview",
    domain: "ml",
    promptText:
      "Your ML model gets 98% accuracy on training data but only 62% on test data. What is happening and what are two ways to fix it?",
    expectedConcepts: ["overfitting", "generalization", "regularization", "cross-validation", "more data"],
    linkedTrackId: "ml",
    linkedLessonSlug: "ml-overfitting",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-devops-docker-22",
    mode: "tech_interview",
    domain: "devops",
    promptText:
      "A teammate says 'It works on my laptop!' How do Docker containers and CI pipelines prevent that problem before production?",
    expectedConcepts: ["container", "environment", "image", "ci", "automated tests", "reproducible"],
    linkedTrackId: "devops",
    linkedLessonSlug: "devops-docker-basics",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-cloud-scale-23",
    mode: "tech_interview",
    domain: "cloud",
    promptText:
      "Explain horizontal scaling vs vertical scaling using a simple college exam-result website example.",
    expectedConcepts: ["vertical", "horizontal", "load balancer", "stateless", "single point of failure"],
    linkedTrackId: "cloud",
    linkedLessonSlug: "cloud-scaling",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-data-etl-24",
    mode: "tech_interview",
    domain: "data_eng",
    promptText:
      "Explain the difference between OLTP (app database) and OLAP (analytics warehouse), and why teams avoid running heavy monthly reports on the live checkout DB.",
    expectedConcepts: ["oltp", "olap", "row vs column", "latency", "etl", "read replica"],
    linkedTrackId: "data_eng",
    linkedLessonSlug: "data-oltp-olap",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },

  // ---- HR / BEHAVIORAL ROUND (Meera — HR Manager) ----
  {
    id: "hr-intro-01",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Welcome! Let's start simply — tell me about yourself, your strongest project, and the kind of engineering role you are aiming for.",
    expectedConcepts: ["background", "project", "skills", "role fit", "concise"],
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-roles",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-conflict-02",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Tell me about a time a college project teammate missed a deadline or disagreed with your approach. How did you handle it?",
    expectedConcepts: ["situation", "task", "action", "result", "calm communication", "ownership"],
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-communication",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-mistake-03",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Describe a bug or mistake you made during a project or hackathon. How did you catch it, fix it, and what did you change afterwards?",
    expectedConcepts: ["ownership", "root cause", "fix", "learning", "prevention"],
    linkedTrackId: "qa_security",
    linkedLessonSlug: "qa-testing-mindset",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-strength-weak-04",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "What is one genuine strength you bring to a fresher team, and one real weakness you are actively working on right now?",
    expectedConcepts: ["specific example", "self-awareness", "improvement plan", "honesty"],
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-feedback",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-learn-fast-05",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Suppose you join our team and we ask you to work with a tech stack you have never used before. How do you ramp up in your first two weeks?",
    expectedConcepts: ["docs", "small task", "ask questions", "notes", "testing"],
    linkedTrackId: "git",
    linkedLessonSlug: "git-team-workflow",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-pressure-06",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Tell me about a time you had exams, submissions, or multiple deadlines in the same week. How did you prioritize?",
    expectedConcepts: ["prioritize", "deadline", "trade-off", "communicate early", "result"],
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-prioritization",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-why-role-07",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Why do you want to start your career in this role rather than just taking any job offer?",
    expectedConcepts: ["motivation", "skills match", "growth", "contribution", "concrete reason"],
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-engineering-mindset",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-relocation-08",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Are you comfortable relocating or working across different teams and shifts if a project launch needs it? Tell us what matters most to you in your first team.",
    expectedConcepts: ["clarity", "flexibility", "mentorship", "teamwork", "realistic expectations"],
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-teamwork",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-feedback-09",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "How do you react when a senior reviewer leaves tough comments on your code or presentation?",
    expectedConcepts: ["listen", "not defensive", "clarify", "improve", "follow up"],
    linkedTrackId: "git",
    linkedLessonSlug: "git-code-reviews",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-proudest-10",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Which achievement outside your exam marks are you most proud of, and what does it say about how you work?",
    expectedConcepts: ["situation", "effort", "impact", "teamwork", "reflection"],
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-delivery",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-team-help-11",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Tell me about a time you helped a classmate or teammate who was stuck. What did you do so they actually learned instead of just copying your work?",
    expectedConcepts: ["empathy", "explain step-by-step", "empower", "outcome"],
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-mentoring",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-questions-for-us-12",
    mode: "hr_interview",
    domain: "hr",
    promptText:
      "Before we wrap up, imagine you are at the end of a real HR round — what two thoughtful questions would you ask the hiring manager, and why?",
    expectedConcepts: ["role success", "onboarding", "team culture", "growth", "curiosity"],
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-growth",
    prepSeconds: 15,
    maxSeconds: 60,
    isActive: true,
  },
];

export function pickCameraPrompt(options: {
  mode: CameraMode;
  domain?: string;
  excludeIds?: string[];
  randomFn?: () => number;
}): VideoPromptRecord {
  const rand = options.randomFn ?? Math.random;
  const exclude = new Set(options.excludeIds ?? []);
  const byMode = SEEDED_CAMERA_PROMPTS.filter(
    (p) => p.isActive && p.mode === options.mode
  );
  const byDomain = options.domain
    ? byMode.filter((p) => p.domain.toLowerCase() === options.domain?.toLowerCase())
    : [];
  const base = byDomain.length > 0 ? byDomain : byMode;
  const filtered = base.filter((p) => !exclude.has(p.id));
  const pool = filtered.length > 0 ? filtered : base.length > 0 ? base : SEEDED_CAMERA_PROMPTS;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rand() * pool.length)));
  return pool[idx];
}

export function getCameraPromptById(id: string): VideoPromptRecord | null {
  return SEEDED_CAMERA_PROMPTS.find((p) => p.id === id) ?? null;
}

const KNOWN_SKILLS = [
  "Java", "Spring Boot", "Hibernate", "Python", "Django", "FastAPI", "Flask",
  "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Express",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Git", "GitHub",
  "Linux", "REST API", "GraphQL", "HTML", "CSS", "Tailwind",
  "Machine Learning", "PyTorch", "TensorFlow", "RAG", "LangChain", "LLM",
  "OOPs", "DBMS", "OS", "CN", "DSA", "System Design",
];

/**
 * Extracts skills & project highlights cleanly from resume text + portfolio data
 * without needing any external service (₹0 fast path).
 */
export function extractSkillsAndProjectsFromText(rawText: string): {
  skills: string[];
  projects: string[];
} {
  const text = (rawText || "").slice(0, 12_000);
  const lower = text.toLowerCase();
  const skills: string[] = [];
  for (const s of KNOWN_SKILLS) {
    const escaped = s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (re.test(lower)) skills.push(s);
    if (skills.length >= 12) break;
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 12 && l.length <= 180);

  const projects: string[] = [];
  for (const line of lines) {
    if (/(project|built|developed|engineered|created|app|portal|tracker|system|api|dashboard|ecommerce|e-commerce|chatbot)/i.test(line)) {
      const cleaned = line.replace(/^[-•*0-9.)\s]+/, "").trim();
      if (cleaned.length >= 10 && !projects.includes(cleaned)) {
        projects.push(cleaned.slice(0, 140));
      }
    }
    if (projects.length >= 4) break;
  }

  return { skills, projects };
}

export function buildPersonalizedOpeningQuestion(options: {
  mode: CameraMode;
  basePrompt: VideoPromptRecord;
  skills: string[];
  projects: string[];
}): string {
  const topSkill = options.skills[0];
  const topProject = options.projects[0];

  if (options.mode === "tech_interview" && topProject) {
    if (/mongodb/i.test(topProject) || options.skills.some((s) => /^mongodb$/i.test(s))) {
      return `I noticed your project mentions MongoDB (${topProject.slice(0, 80)}). Why did you choose MongoDB there instead of PostgreSQL for transactional data?`;
    }
    if (topSkill) {
      return `I saw ${topSkill} in your profile alongside "${topProject.slice(0, 85)}". Walk me through the hardest technical decision or bug you solved in it.`;
    }
  }

  if (options.mode === "hr_interview" && topProject) {
    return `Welcome! Looking at your work on "${topProject.slice(0, 85)}", tell me about yourself, what you personally built in it, and one challenge you overcame.`;
  }

  return options.basePrompt.promptText;
}
