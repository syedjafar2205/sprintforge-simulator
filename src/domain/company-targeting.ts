import type { InterviewBankQuestion, InterviewBankLang } from "./interview-bank-types";

/**
 * Company-target pattern categorization, timed OA exam presets, and HR behavioral bank.
 *
 * Trademark note (nominative fair use): company names are referenced purely as
 * educational interview-pattern categories. RoleLoop is an independent platform
 * and is not endorsed by or affiliated with any mentioned company. No official
 * logos are used. Every OA exam is assembled from RoleLoop's own 360-question
 * Coding Arena bank.
 */

export const OA_DISCLAIMER =
  "Independent educational practice pattern. Company names are referenced solely to describe interview styles (nominative fair use); RoleLoop is not affiliated with or endorsed by these companies, and all trademarks belong to their respective owners.";

export type CompanyTargetFilterId =
  | "all"
  | "top_product"
  | "unicorn_startups"
  | "mass_recruiters";

export interface CompanyTargetFilter {
  id: CompanyTargetFilterId;
  label: string;
  matchKeywords: string[];
}

export const COMPANY_TARGET_FILTERS: CompanyTargetFilter[] = [
  { id: "all", label: "All Interview Patterns", matchKeywords: ["*"] },
  {
    id: "top_product",
    label: "Top Product Pattern (Cloud Scale Tech & Systems)",
    matchKeywords: ["Cloud Scale Tech", "Core Systems", "Algorithms"],
  },
  {
    id: "unicorn_startups",
    label: "Unicorn & Startups Pattern (E-Commerce Tech & FinTech)",
    matchKeywords: ["E-Commerce Tech", "Consumer Tech", "FinTech", "startup"],
  },
  {
    id: "mass_recruiters",
    label: "Mass Recruiters Pattern (National Campus OA / Enterprise IT / Global IT)",
    matchKeywords: ["Campus OA", "Enterprise IT", "Global IT", "nqt", "Consulting Tech", "Enterprise Services", "Digital Engineering", "Product Craft"],
  },
];

const TOP_PRODUCT_KEYWORDS = [
  "two sum", "group anagram", "anagram", "longest unique", "sliding window", "lru", "top k",
  "top-k", "merge k", "median of two sorted", "trapping rain", "number of islands",
  "rotting oranges", "binary search", "first bad version", "product except self",
  "topological", "cycle check", "minimum coins", "coin change", "max profit stock",
  "subarray sum", "kadane", "maximum subarray", "merge overlapping", "insert and merge",
  "non-overlapping", "intervals", "sort characters by frequency", "spiral matrix", "sudoku",
  "partition labels", "k closest", "sliding window maximum", "running median", "edit distance",
  "levenshtein", "word break", "longest increasing subsequence", "knapsack", "meeting rooms",
  "task scheduler", "minimum window substring", "largest rectangle", "histogram", "dijkstra",
  "shortest path", "trie", "prefix autocomplete", "disjoint set", "union-find", "clusters",
  "binary search tree", "level order", "level-order", "house robber", "min cost climbing",
  "climbing stairs", "jump game", "unique paths", "decode ways", "reverse polish", "palindrome", "palindromic",
  "three sum", "container with most water", "minimum size subarray", "character replacement",
  "contiguous array", "daily temperatures", "next greater", "rotated sorted", "peak index",
  "peak element", "koko", "balanced bracket", "valid parentheses", "monotonic", "min-heap",
  "heap", "priorityqueue", "bfs", "dfs", "graph", "linked list", "floyd", "tortoise", "hash map",
  "hashmap", "binary tree", "tree", "course schedule", "rate limiter", "window", "missing sequence",
  "rotate array", "move all zeroes", "deduplicate preserving", "majority element",
  "longest common prefix", "sorted and rotated", "check subset", "merge two sorted",
  "second largest", "second smallest", "validate 9x9", "obstacles", "binary grid",
];

const UNICORN_KEYWORDS = [
  "rate limiter", "token bucket", "circuit breaker", "retry", "backoff", "consistent hash",
  "limit order book", "outbox", "inverted index", "write-ahead", "ring buffer", "bloom filter",
  "cursor pagination", "keyset", "log stream", "deduplicator", "metrics", "thread", "concurrent",
  "completablefuture", "blockingqueue", "producer-consumer", "deadlock", "singleton",
  "optimistic locking", "spring boot", "controller", "paise", "bigdecimal", "idempotent",
  "bulkhead", "semaphore", "readwritelock", "atomic", "cas counter", "tenant", "distributed lock",
  "fencing", "api", "pagination", "ttl", "groupingby", "stream", "optional", "record dto",
  "comparator", "exception", "ledger", "quota", "correlation", "threadlocal", "rag",
  "chunked document", "exponential backoff", "webhook", "saas", "mrr", "trial conversion", "sla",
  "telemetry", "sessions", "invoice", "subscription", "idor", "explain", "index",
  "transactional", "migration", "anti-join", "left join", "window function", "rank", "scheduler",
  "feature flag", "fan-out", "bulkhead limiter", "time-series", "checksum", "allocator",
  "engine", "simulator", "audit", "reconciliation", "kafka", "queue",
];

const MASS_RECRUITER_KEYWORDS = [
  "reverse digits", "palindrome number", "armstrong", "prime", "gcd", "lcm", "fibonacci",
  "factorial", "leap year", "perfect number", "strong number", "automorphic", "harshad",
  "binary to decimal", "decimal to binary", "replace all 0", "second smallest", "second largest",
  "rotate array", "move all zeroes", "subset", "vowels", "consonants", "toggle case",
  "remove vowels", "first non-repeating", "capitalize", "strip brackets", "star pyramid",
  "pyramid", "pascal", "handshakes", "roman numeral", "ipv4", "snake case", "camel",
  "majority element", "run-length", "csv", "matrix transpose", "insertion sort", "bubble sort",
  "count vowels", "reverse string", "grid paths", "combinatorics", "missing number",
  "unique sorted intersection", "canonical email", "sanitizer", "where filter", "order by",
  "group by", "having", "distinct", "between", "like", "limit", "is null", "avg", "min/max",
  "inventory", "roster", "catalog", "screening", "cohort", "leaderboard", "basic",
];

function haystack(q: InterviewBankQuestion): string {
  return `${q.title} ${q.companyPattern} ${q.realTimeContext}`.toLowerCase();
}

const keywordRegexCache = new Map<string, RegExp>();

function hasKeyword(hay: string, kw: string): boolean {
  let re = keywordRegexCache.get(kw);
  if (!re) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i");
    keywordRegexCache.set(kw, re);
  }
  return re.test(hay);
}

function matchesAny(hay: string, keywords: string[]): boolean {
  return keywords.some((kw) => hasKeyword(hay, kw));
}

/** Classify a real bank question into one or more safe company-target categories. */
export function inferCompanyTargets(q: InterviewBankQuestion): CompanyTargetFilterId[] {
  const hay = haystack(q);
  const targets: CompanyTargetFilterId[] = [];
  if (matchesAny(hay, TOP_PRODUCT_KEYWORDS)) targets.push("top_product");
  if (matchesAny(hay, UNICORN_KEYWORDS)) targets.push("unicorn_startups");
  if (matchesAny(hay, MASS_RECRUITER_KEYWORDS)) targets.push("mass_recruiters");

  if (targets.length === 0) {
    // Guaranteed fallback so every one of the 360 questions is filterable.
    targets.push(q.difficulty === "Easy" ? "mass_recruiters" : "unicorn_startups");
  }
  return targets;
}

export function filterByCompanyTarget(
  questions: InterviewBankQuestion[],
  filterId: CompanyTargetFilterId
): InterviewBankQuestion[] {
  if (filterId === "all") return questions;
  return questions.filter((q) => inferCompanyTargets(q).includes(filterId));
}

// ---------------------------------------------------------------------------
// Company OA Timed Exam presets (assembled from the real 360-question bank)
// ---------------------------------------------------------------------------

export interface CompanyOaPresetSpec {
  id: string;
  title: string;
  companyLabel: string;
  targetFilter: Exclude<CompanyTargetFilterId, "all">;
  durationMinutes: number;
  passingCount: number;
  questionMix: { easy: number; medium: number; hard: number };
  /** Topics prioritized first so each preset builds a distinct question set. */
  priorityTopics: string[];
  /** Reverse tie-break order so presets sharing a category diverge cleanly. */
  reverseTieBreak?: boolean;
  disclaimer: string;
}

export const COMPANY_OA_PRESET_SPECS: CompanyOaPresetSpec[] = [
  {
    id: "amazon_sde_45",
    title: "SDE-1 OA Pattern (Cloud Scale Tech Style)",
    companyLabel: "Top Product · Sliding Window, LRU & Trees",
    targetFilter: "top_product",
    durationMinutes: 45,
    passingCount: 6,
    questionMix: { easy: 2, medium: 4, hard: 2 },
    priorityTopics: ["sliding window", "lru", "two sum", "heap", "top k", "islands", "oranges", "tree", "stock"],
    reverseTieBreak: false,
    disclaimer: OA_DISCLAIMER,
  },
  {
    id: "google_swe_60",
    title: "SWE L3 OA Pattern (Cloud Scale Systems Style)",
    companyLabel: "Top Product · Graphs, DP & Intervals",
    targetFilter: "top_product",
    durationMinutes: 60,
    passingCount: 6,
    questionMix: { easy: 1, medium: 3, hard: 4 },
    priorityTopics: ["dijkstra", "trie", "dp", "knapsack", "edit distance", "word break", "intervals", "median", "topological", "union-find", "histogram"],
    reverseTieBreak: true,
    disclaimer: OA_DISCLAIMER,
  },
  {
    id: "mass_recruiter_30",
    title: "Campus Coding OA (National Campus OA / Enterprise IT Style)",
    companyLabel: "Mass Recruiter · Fundamentals, Strings & Arrays",
    targetFilter: "mass_recruiters",
    durationMinutes: 30,
    passingCount: 6,
    questionMix: { easy: 3, medium: 4, hard: 1 },
    priorityTopics: ["palindrome", "prime", "gcd", "fibonacci", "rotate", "vowels", "anagram", "group by"],
    reverseTieBreak: false,
    disclaimer: OA_DISCLAIMER,
  },
];

export interface CompanyOaExam {
  spec: CompanyOaPresetSpec;
  lang: InterviewBankLang | "mixed";
  durationMinutes: number;
  questions: InterviewBankQuestion[];
}

function topicScore(q: InterviewBankQuestion, priorityTopics: string[]): number {
  const hay = haystack(q);
  let score = 0;
  for (const kw of priorityTopics) {
    if (hasKeyword(hay, kw)) score += 1;
  }
  return score;
}

function pickFromPoolByDifficulty(
  pool: InterviewBankQuestion[],
  difficulty: "Easy" | "Medium" | "Hard",
  count: number,
  taken: Set<string>,
  spec: CompanyOaPresetSpec,
  preferredLang?: InterviewBankLang
): InterviewBankQuestion[] {
  if (count <= 0) return [];
  const candidates = pool
    .filter((q) => q.difficulty === difficulty && !taken.has(q.id))
    .sort((a, b) => {
      const diffScore = topicScore(b, spec.priorityTopics) - topicScore(a, spec.priorityTopics);
      if (diffScore !== 0) return diffScore;
      return spec.reverseTieBreak ? b.number - a.number : a.number - b.number;
    });

  if (preferredLang) {
    const chosen = candidates.slice(0, count);
    for (const q of chosen) taken.add(q.id);
    return chosen;
  }

  // Round-robin across languages when no preferred language is specified.
  const byLang: Record<string, InterviewBankQuestion[]> = { python: [], java: [], sql: [] };
  for (const q of candidates) (byLang[q.lang] ??= []).push(q);
  const langs = ["python", "java", "sql"];
  const picked: InterviewBankQuestion[] = [];
  let idx = 0;
  while (picked.length < count) {
    const l = langs[idx % langs.length]!;
    const list = byLang[l]!;
    if (list.length > 0) {
      const q = list.shift()!;
      picked.push(q);
      taken.add(q.id);
    }
    idx += 1;
    if (idx > candidates.length + 6) break;
  }
  return picked;
}

export function buildCompanyOaExam(
  presetId: string,
  bank: InterviewBankQuestion[],
  preferredLang?: InterviewBankLang
): CompanyOaExam | null {
  const spec = COMPANY_OA_PRESET_SPECS.find((p) => p.id === presetId);
  if (!spec) return null;

  const total = spec.questionMix.easy + spec.questionMix.medium + spec.questionMix.hard;
  const categoryPool = filterByCompanyTarget(bank, spec.targetFilter);
  const langScopedPool = preferredLang
    ? categoryPool.filter((q) => q.lang === preferredLang)
    : categoryPool;
  // Use the language-matched category pool when it has enough problems; otherwise expand to all problems in that language.
  const pool =
    preferredLang && langScopedPool.length < total
      ? bank.filter((q) => q.lang === preferredLang)
      : langScopedPool;

  const taken = new Set<string>();
  const questions = [
    ...pickFromPoolByDifficulty(pool, "Easy", spec.questionMix.easy, taken, spec, preferredLang),
    ...pickFromPoolByDifficulty(pool, "Medium", spec.questionMix.medium, taken, spec, preferredLang),
    ...pickFromPoolByDifficulty(pool, "Hard", spec.questionMix.hard, taken, spec, preferredLang),
  ];

  if (questions.length < total) {
    const filler = pool
      .filter((q) => !taken.has(q.id))
      .sort((a, b) => (spec.reverseTieBreak ? b.number - a.number : a.number - b.number))
      .slice(0, total - questions.length);
    for (const q of filler) taken.add(q.id);
    questions.push(...filler);
  }

  // Sort Easy -> Medium -> Hard so the OA progresses naturally just like a real assessment.
  const diffRank: Record<InterviewBankQuestion["difficulty"], number> = { Easy: 0, Medium: 1, Hard: 2 };
  questions.sort((a, b) => diffRank[a.difficulty] - diffRank[b.difficulty] || a.number - b.number);

  return {
    spec,
    lang: preferredLang ?? "mixed",
    durationMinutes: spec.durationMinutes,
    questions: questions.slice(0, total),
  };
}

// ---------------------------------------------------------------------------
// UI helpers: filter chip counts, OA progress summary, countdown formatting
// ---------------------------------------------------------------------------

export interface CompanyFilterCounts {
  all: number;
  top_product: number;
  unicorn_startups: number;
  mass_recruiters: number;
}

export function companyFilterCounts(bank: InterviewBankQuestion[]): CompanyFilterCounts {
  const counts: CompanyFilterCounts = {
    all: bank.length,
    top_product: 0,
    unicorn_startups: 0,
    mass_recruiters: 0,
  };
  for (const q of bank) {
    for (const t of inferCompanyTargets(q)) {
      counts[t] += 1;
    }
  }
  return counts;
}

export interface OaAttemptSummary {
  attempted: number;
  passed: number;
  total: number;
  readyForNextRound: boolean;
}

export function buildOaAttemptSummary(
  examQuestions: InterviewBankQuestion[],
  attempts: Record<string, { solvedIndependently?: boolean; solutionViewed?: boolean; attemptsRun?: number }>
): OaAttemptSummary {
  let attempted = 0;
  let passed = 0;
  for (const q of examQuestions) {
    const att = attempts[q.id];
    if (!att) continue;
    const isPracticed =
      Boolean(att.solvedIndependently && !att.solutionViewed) ||
      Boolean(att.solutionViewed && (att.attemptsRun ?? 0) > 0);
    if (isPracticed) attempted += 1;
    if (Boolean(att.solvedIndependently && !att.solutionViewed)) passed += 1;
  }
  const total = examQuestions.length;
  const passing = Math.ceil(total * 0.75);
  return {
    attempted,
    passed,
    total,
    readyForNextRound: total > 0 && passed >= passing,
  };
}

export function formatOaCountdown(secondsLeft: number): string {
  const safe = Math.max(0, Math.floor(secondsLeft));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/** True when fewer than 5 minutes remain in a timed OA (drives the red warning banner). */
export function isOaTimeCritical(secondsLeft: number): boolean {
  return secondsLeft < 300;
}

// ---------------------------------------------------------------------------
// HR & Behavioral (STAR Method) interview bank + rubric evaluator
// ---------------------------------------------------------------------------

export interface HrBehavioralPrompt {
  id: string;
  prompt: string;
  whyAsked: string;
  conceptDeepDive: string;
  keywords: string[];
  sample: string;
}

const HR_CONFLICT_VARIANTS: Array<{ prompt: string; context: string }> = [
  {
    prompt: "Tell me about a time you had a conflict with a teammate about a technical decision. How did you resolve it?",
    context: "Disagreement over API design, code review, or ownership boundaries.",
  },
  {
    prompt: "Describe a situation where you were under an extremely tight deadline. What did you do?",
    context: "Production incident, campus deadline, or scope cut under time pressure.",
  },
  {
    prompt: "Tell me about a time you received harsh critical feedback. How did you respond and change?",
    context: "Code review rejection, demo failure, or manager feedback moment.",
  },
];

const HR_OWNERSHIP_VARIANTS: Array<{ prompt: string; context: string }> = [
  {
    prompt: "Describe a time you failed or missed a deadline. What happened and what did you change afterwards?",
    context: "Honest failure ownership + the concrete process change that followed.",
  },
  {
    prompt: "Tell me about a time you took ownership of something outside your assigned role. Why did you step up?",
    context: "Fixing a broken build, unblocking QA, or documenting undocumented systems.",
  },
  {
    prompt: "Walk me through the toughest bug or outage you personally debugged end-to-end. How did you find the root cause?",
    context: "Structured debugging: reproduce → isolate → fix → prevent regression.",
  },
];

const HR_CULTURE_VARIANTS: Array<{ prompt: string; context: string }> = [
  {
    prompt: "Why should we hire you over other candidates with similar marks?",
    context: "Differentiate with proof-of-work: shipped sprints, verified scores, metrics.",
  },
  {
    prompt: "Where do you see yourself in 2 years, and how does this role fit that plan?",
    context: "Growth trajectory aligned with the company's real career ladder.",
  },
];

const STAR_RUBRIC =
  "Interviewers grade STAR structure: Situation (context + stakes) -> Task (your specific responsibility) -> Action (what YOU did, first person) -> Result (quantified metric: %, ms, count, zero errors). Keep it 90 seconds, end on the metric.";

function starKeywords(extra: string[]): string[] {
  return ["situation", "task", "action", "result", "metric", ...extra];
}

export function buildHrBehavioralQuestions(input: {
  projectName: string;
  roleName: string;
  attemptSeed?: number;
}): HrBehavioralPrompt[] {
  const seed = Math.max(0, input.attemptSeed ?? 0);
  const conflict = HR_CONFLICT_VARIANTS[seed % HR_CONFLICT_VARIANTS.length]!;
  const ownership = HR_OWNERSHIP_VARIANTS[seed % HR_OWNERSHIP_VARIANTS.length]!;
  const culture = HR_CULTURE_VARIANTS[seed % HR_CULTURE_VARIANTS.length]!;

  return [
    {
      id: "hr-conflict",
      prompt: `1. [HR & Behavioral · Pressure] ${conflict.prompt}`,
      whyAsked: `Tests emotional maturity and structured communication under real workplace tension: ${conflict.context}`,
      conceptDeepDive: STAR_RUBRIC,
      keywords: starKeywords(["conflict", "deadline", "feedback", "listened", "agreed", "resolved", "timeline"]),
      sample:
        "Situation: Our API design disagreement risked slipping the sprint deadline. Task: I owned aligning both sides. Action: I wrote a 1-page trade-off doc, heard the backend lead's caching concern, and we agreed on a staged rollout. Result: We shipped on time with zero rollback and the doc became the team's default review template.",
    },
    {
      id: "hr-ownership",
      prompt: `2. [HR & Behavioral · Ownership & Failure] ${ownership.prompt}`,
      whyAsked: `Checks accountability and learning velocity — the #1 senior-engineer signal: ${ownership.context}`,
      conceptDeepDive: STAR_RUBRIC,
      keywords: starKeywords(["failure", "missed", "bug", "root cause", "fixed", "regression", "owner", "postmortem"]),
      sample:
        "Situation: I missed a self-imposed deadline because a flaky integration test kept failing silently. Task: The release was blocked on me. Action: I reproduced it locally, traced the root cause to a race in test setup, fixed it, and added a regression guard. Result: Suite went green, future flake rate dropped to zero, and I now timebox blockers to 30 minutes before escalating.",
    },
    {
      id: `hr-hire-${(seed % HR_CULTURE_VARIANTS.length) + 1}`,
      prompt: `3. [HR & Behavioral · Culture & Motivation] ${culture.prompt}`,
      whyAsked: `Evaluates self-awareness and genuine motivation: ${culture.context}`,
      conceptDeepDive: STAR_RUBRIC,
      keywords: starKeywords(["why should we hire", "strength", "learn", "grow", "team", "ship", "verified"]),
      sample:
        "Situation: Most candidates show marks; I show verified proof-of-work. Action: I completed real company-style sprints, passed a 4-round readiness loop, and can walk through my PRs, tests, and metrics today. Result: I ramp up fast — in my last sprint I shipped a validated feature with zero production defects, and I intend to do the same in my first 30 days here.",
    },
  ];
}

export interface HrStarEvaluation {
  total: number;
  feedback: string[];
  starCheck: {
    situation: boolean;
    action: boolean;
    result: boolean;
  };
}

/** Grade all HR behavioral answers against STAR coverage + keyword depth. */
export function evaluateHrBehavioralAnswers(
  questions: HrBehavioralPrompt[],
  answers: Record<string, string>
): HrStarEvaluation {
  let hits = 0;
  const feedback: string[] = [];
  for (const q of questions) {
    const ans = (answers[q.id] ?? "").toLowerCase();
    const matchedTerms = q.keywords.filter((kw) => ans.includes(kw));
    const matched = ans.trim().length >= 20 && matchedTerms.length >= 2;
    if (matched) {
      hits += 1;
      feedback.push(
        `${q.id.toUpperCase()}: Strong STAR structure (matched: ${matchedTerms.slice(0, 4).join(", ")}).`
      );
    } else {
      feedback.push(
        `${q.id.toUpperCase()}: Cover Situation, Task, Action, and a measured Result (keywords: ${q.keywords.slice(0, 5).join(", ")}).`
      );
    }
  }

  const combined = questions.map((q) => (answers[q.id] ?? "").toLowerCase()).join(" ");
  const starCheck = {
    situation:
      combined.includes("situation") ||
      combined.includes("when") ||
      combined.includes("problem") ||
      combined.includes("context"),
    action:
      combined.includes("action") ||
      /\bi\s+(built|fixed|wrote|resolved|added|reproduced|led|aligned|tested)\b/i.test(combined),
    result:
      combined.includes("result") ||
      /%/.test(combined) ||
      /\d+\s*(ms|s|x|defects|errors|users|days)/i.test(combined) ||
      combined.includes("zero") ||
      combined.includes("shipped on time"),
  };

  const total = questions.length > 0 ? Math.round((hits / questions.length) * 100) : 0;
  return { total, feedback, starCheck };
}
