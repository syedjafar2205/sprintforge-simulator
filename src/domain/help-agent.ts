import { PLAIN_ENGLISH_GLOSSARY } from "./plain-english";
import { getDetailedProjectSpec } from "./projects-100";
import { ROLE_CAREER_GUIDES } from "./role-guides";
import { ROLE_CATALOG } from "./roles";
import type { RoleId } from "./types";
import { VISUAL_TRACK_CATALOG } from "./visual-syllabus/catalog";

export interface HelpActionLink {
  label: string;
  href?: string;
  action?: "open_support" | "open_pricing";
  suggestQuery?: string;
}

export interface HelpCodeExample {
  language: string;
  code: string;
}

export interface HelpUserContext {
  studentName?: string;
  username?: string;
  activeRoleName?: string;
  projectNumber?: number;
  isPro?: boolean;
}

export interface HelpReply {
  title: string;
  answer?: string;
  steps: string[];
  codeExample?: HelpCodeExample;
  followUps?: string[];
  actions?: HelpActionLink[];
  mode?: "llm" | "smart_local";
}

export interface QuickHelpChip {
  label: string;
  query: string;
}

interface CodingTutorTopic {
  id: string;
  phrases: string[];
  keywords: string[];
  title: string;
  answer: string;
  steps: string[];
  codeExample?: HelpCodeExample;
  followUps?: string[];
  actions?: HelpActionLink[];
}

const CODING_TUTOR_TOPICS: CodingTutorTopic[] = [
  {
    id: "tutor-binary-search",
    phrases: ["binary search", "log n search", "sorted array search"],
    keywords: ["binary", "search", "sorted", "mid", "logn"],
    title: "Binary Search — O(log n) Pattern & Code",
    answer:
      "Binary search repeatedly halves a sorted search range by comparing the middle element (`mid = left + (right - left) // 2`) with your target, cutting 1,000,000 items down to ~20 checks.",
    steps: [
      "1. Always verify the array is sorted (monotonic) before starting `left = 0`, `right = n - 1`.",
      "2. Use `left + Math.floor((right - left) / 2)` instead of `(left + right) / 2` to prevent integer overflow in Java.",
      "3. Return immediately on `nums[mid] === target`; otherwise move `left = mid + 1` or `right = mid - 1`.",
    ],
    codeExample: {
      language: "python",
      code: "def binary_search(nums, target):\n    left, right = 0, len(nums) - 1\n    while left <= right:\n        mid = left + (right - left) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            left = mid + 1\n        else:\n            right = mid - 1\n    return -1",
    },
    followUps: ["How do I avoid infinite loops in binary search?", "Show me Two Sum with a HashMap"],
    actions: [
      { label: "Practice in Playground", href: "/playground" },
      { label: "See Algo Visuals", href: "/learn?track=java" },
    ],
  },
  {
    id: "tutor-two-sum",
    phrases: ["two sum", "pair sum", "hashmap lookup", "target pair"],
    keywords: ["two", "sum", "hashmap", "complement", "dict", "map"],
    title: "Two Sum Pattern — O(n) HashMap Complement",
    answer:
      "Instead of nested O(n^2) loops checking every pair, store each seen number and its index inside a HashMap/dictionary as you scan once from left to right.",
    steps: [
      "1. For each number `x` at index `i`, compute `need = target - x`.",
      "2. Check `if need in seen`: if yes, return `[seen[need], i]` right away.",
      "3. Otherwise save `seen[x] = i` after checking so the same element isn't reused twice.",
    ],
    codeExample: {
      language: "python",
      code: "def two_sum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        need = target - x\n        if need in seen:\n            return [seen[need], i]\n        seen[x] = i\n    return []",
    },
    followUps: ["Explain Big-O time complexity", "Open 40 Auto-Graded Exams"],
    actions: [{ label: "Try in Coding Playground", href: "/playground" }],
  },
  {
    id: "tutor-sql-join-salary",
    phrases: ["second highest salary", "2nd highest", "sql join", "left join", "inner join", "group by"],
    keywords: ["join", "salary", "highest", "having", "distinct", "dense_rank", "group"],
    title: "SQL Joins, Aggregations & Top-N Queries",
    answer:
      "SQL joins link related tables via matching keys (`INNER JOIN` keeps matches; `LEFT JOIN` preserves unmatched left rows as `NULL`). For rankings like 2nd highest salary, `DENSE_RANK()` or `MAX(salary) WHERE salary < (SELECT MAX(salary)...)` avoids duplicate-tie bugs.",
    steps: [
      "1. Filter individual rows with `WHERE` **before** grouping; filter grouped totals (`COUNT(*) > 1`) with `HAVING` **after** `GROUP BY`.",
      "2. Use `LEFT JOIN` when finding items with **zero** matching orders (`WHERE o.id IS NULL`).",
      "3. Prefer `DENSE_RANK() OVER (ORDER BY salary DESC)` when ties can exist.",
    ],
    codeExample: {
      language: "sql",
      code: "SELECT MAX(salary) AS second_highest\nFROM employees\nWHERE salary < (SELECT MAX(salary) FROM employees);",
    },
    followUps: ["How do SQL indexes speed up slow queries?", "Explain ACID transactions"],
    actions: [
      { label: "Learn SQL Visually (Free)", href: "/learn?track=sql" },
      { label: "Run SQL in Playground", href: "/playground" },
    ],
  },
  {
    id: "tutor-sql-index",
    phrases: ["sql index", "slow query", "b-tree", "seq scan", "create index", "explain analyze"],
    keywords: ["index", "btree", "slow", "explain", "latency", "composite"],
    title: "Fixing Slow SQL Queries with B-Tree Indexes",
    answer:
      "When PostgreSQL scans an entire table (`Seq Scan`), queries slow from 1ms to 400ms+ at scale. Adding a B-Tree index on frequently filtered or joined columns turns millions of row checks into ~3 tree hops (`Index Scan`).",
    steps: [
      "1. Put the highest-equality filter columns **first** in a composite index: `(tenant_id, status, created_at)`.",
      "2. Avoid wrapping indexed columns in functions like `WHERE LOWER(email) = ...` unless you build an expression index.",
      "3. Run `EXPLAIN ANALYZE` to confirm PostgreSQL switched from `Seq Scan` to `Index Scan`.",
    ],
    codeExample: {
      language: "sql",
      code: "CREATE INDEX idx_orders_user_status ON orders(user_id, status);\nEXPLAIN ANALYZE\nSELECT id, total_paise FROM orders WHERE user_id = 42 AND status = 'paid';",
    },
    followUps: ["Explain ACID transactions", "Show me 2nd highest salary SQL"],
    actions: [{ label: "Open SQL Track (Free)", href: "/learn?track=sql" }],
  },
  {
    id: "tutor-recursion-dp",
    phrases: ["recursion", "dynamic programming", "memoization", "fibonacci", "coin change"],
    keywords: ["recursion", "dp", "dynamic", "memo", "base", "subproblem"],
    title: "Recursion & Dynamic Programming Made Simple",
    answer:
      "Every recursive function needs two things: a **base case** that stops the chain, and a smaller subproblem moving toward it. When the same subproblem gets recomputed repeatedly, cache results in a `memo` map to turn exponential O(2^n) time into O(n).",
    steps: [
      "1. Write the base case first (`if n <= 2: return n`) so the call stack never overflows.",
      "2. Identify the state parameters (`i`, `remaining`) that uniquely define a subproblem.",
      "3. Store the result inside `memo` before returning so duplicate calls resolve in O(1).",
    ],
    codeExample: {
      language: "python",
      code: "def climb_stairs(n, memo=None):\n    if memo is None: memo = {}\n    if n <= 2: return n\n    if n not in memo:\n        memo[n] = climb_stairs(n - 1, memo) + climb_stairs(n - 2, memo)\n    return memo[n]",
    },
    followUps: ["Explain Big-O time complexity", "Show me Binary Search"],
    actions: [{ label: "Practice in Playground", href: "/playground" }],
  },
  {
    id: "tutor-react-hooks",
    phrases: ["react hook", "usestate", "useeffect", "re-render", "react state"],
    keywords: ["react", "usestate", "useeffect", "hook", "render", "props"],
    title: "React `useState` & `useEffect` Without Bugs",
    answer:
      "`useState` stores reactive UI data and triggers re-renders on update, while `useEffect` handles external side effects (network fetches, timers, listeners) cleanly after render.",
    steps: [
      "1. Never mutate state arrays/objects directly — pass a fresh copy (`[...prev, item]`).",
      "2. Return a cleanup function (`cancelled = true` or `clearTimeout`) inside `useEffect` to prevent race conditions.",
      "3. Keep dependencies exact so effects don't loop infinitely or read stale state.",
    ],
    codeExample: {
      language: "tsx",
      code: "useEffect(() => {\n  let cancelled = false;\n  fetch('/api/daily').then(r => r.json()).then(d => {\n    if (!cancelled) setData(d);\n  });\n  return () => { cancelled = true; };\n}, []);",
    },
    followUps: ["Explain JWT auth & security", "Explain async/await race condition"],
    actions: [{ label: "Open Coding Playground", href: "/playground" }],
  },
  {
    id: "tutor-security-jwt",
    phrases: ["jwt auth", "how jwt works", "idor vulnerability", "xss attack", "csrf protection"],
    keywords: ["jwt", "idor", "xss", "csrf", "owasp", "cookie", "hmac"],
    title: "Production Auth & Security Boundaries (JWT, IDOR, CSRF)",
    answer:
      "Real company apps verify identity **server-side** on every API request using signed `HttpOnly` session cookies and check resource ownership (`session.id === resource.ownerId`) to block IDOR URL tampering.",
    steps: [
      "1. Sign tokens with HMAC-SHA256 inside `HttpOnly`, `SameSite=Lax`, `Secure` cookies so scripts cannot steal them.",
      "2. Never trust client-supplied `userId` or `price` — read identity from the verified session and look up pricing server-side.",
      "3. Enforce Same-Origin CSRF checks and distributed rate limits on state-changing routes.",
    ],
    followUps: ["What is Idempotency Key?", "Explain Race Condition & Locking"],
    actions: [{ label: "View Security Overview", href: "/security" }],
  },
  {
    id: "tutor-complexity",
    phrases: ["time complexity", "space complexity", "big o", "big-o"],
    keywords: ["complexity", "bigo", "constant", "logarithmic", "linear", "quadratic"],
    title: "Big-O Complexity Cheat Sheet for Placements",
    answer:
      "Coding judges expect ~10^7 operations/sec or less: `O(1)` and `O(log n)` scale to billions, `O(n)` / `O(n log n)` easily pass `n <= 10^5`, while nested `O(n^2)` loops time out past `n > 5,000`.",
    steps: [
      "• `O(1)` — HashMap lookup, array index read (`seen[x]`)",
      "• `O(log n)` — Binary Search, balanced BST lookup",
      "• `O(n)` — Single scan, sliding window, two pointers",
      "• `O(n log n)` — MergeSort / Timsort, Heap top-K problems",
      "• `O(n^2)` — Nested pair loops (optimize using a HashMap!)",
    ],
    followUps: ["Show me Two Sum in O(n)", "Show me Binary Search in O(log n)"],
    actions: [{ label: "Try 40 Auto-Graded Exams", href: "/playground" }],
  },
];

function findProjectAnswer(q: string, ctx?: HelpUserContext): HelpReply | null {
  const projMatch = q.match(/\bproject\s*#?\s*(\d{1,3})\b/i);
  const asksCurrentProject =
    /\b(my project|current project|about this project|what am i building|project overview)\b/i.test(q);

  let targetNum: number | null = projMatch ? Number(projMatch[1]) : null;
  if (!targetNum && asksCurrentProject) {
    targetNum = ctx?.projectNumber ?? 1;
  }
  if (!targetNum) {
    const namedHits: Array<[number, RegExp]> = [
      [1, /\bshopfast\b/i],
      [2, /\bpulseguard\b|\bdouble-debit\b/i],
      [3, /\bdocutruth\b|\brag\b|\bhallucination\b/i],
      [4, /\bpulsecare\b|\btriage\b/i],
      [5, /\bveripay\b|\briskguard\b/i],
    ];
    for (const [num, rx] of namedHits) {
      if (rx.test(q)) {
        targetNum = num;
        break;
      }
    }
  }
  if (!targetNum || targetNum < 1 || targetNum > 125) return null;

  const spec = getDetailedProjectSpec(targetNum);
  return {
    title: `Project #${spec.projectNumber}: ${spec.name}`,
    answer: `${spec.realWorldScenario} Domain: **${spec.domain}**.`,
    steps: [
      `**Core Skill Focus:** ${spec.coreLearning}`,
      `**Key Deliverable You Ship:** ${spec.keyDeliverable}`,
      `**Tech Stack:** ${spec.techStack.join(" · ")}`,
    ],
    followUps: [
      "How do I start Day 1?",
      "How do I submit today's Workspace task?",
    ],
    actions: [
      { label: "Open My Role Workspace", href: "/workspace" },
      { label: "View 125 Real Projects", href: "/workspace?tab=roadmap" },
    ],
    mode: "smart_local",
  };
}

function findRoleGuideAnswer(q: string): HelpReply | null {
  const roleMatchers: Array<[RoleId, RegExp]> = [
    ["ba", /\bbusiness analyst\b/i],
    ["po", /\bproduct owner\b/i],
    ["ui_ux", /\bui\/ux\b|\bux designer\b|\bwireframe\b/i],
    ["designer", /\bsolution designer\b|\bapi contract\b/i],
    ["scrum_master", /\bscrum master\b/i],
    ["data_eng", /\bdata engineer\b|\bdatabase engineer\b/i],
    ["backend", /\bbackend\b|\bbackend developer\b/i],
    ["frontend", /\bfrontend\b|\bfrontend developer\b/i],
    ["security", /\bappsec\b|\bsecurity engineer\b/i],
    ["manual_qa", /\bmanual qa\b/i],
    ["auto_qa", /\bautomation qa\b|\bqa engineer\b/i],
    ["test_lead", /\bqa lead\b|\btest lead\b/i],
    ["devops", /\bdevops\b|\bci\/cd\b/i],
    ["prod_ops", /\bsre\b|\bsite reliability\b|\bproduction sre\b|\bprod ops\b/i],
  ];

  const isRoleQuestion =
    /\b(what does|responsibilities|interview|skills|career|job|role|work|do|become)\b/i.test(q);
  if (!isRoleQuestion) return null;

  for (const [roleId, rx] of roleMatchers) {
    if (rx.test(q)) {
      const def = ROLE_CATALOG[roleId];
      const guide = ROLE_CAREER_GUIDES[roleId];
      if (!def || !guide) continue;
      return {
        title: `${def.name} — Role Guide & Live Interview`,
        answer: `${guide.headline} (${guide.careerPaths}).`,
        steps: [
          `**Day-to-Day Work:** ${guide.dayToDay[0]}`,
          `**Must-Learn Skills:** ${guide.mustLearnSkills.slice(0, 3).join(", ")}`,
          `**Top Interview Question:** "${guide.interviewFocus[0]}"`,
        ],
        followUps: [
          "How do all 14 company roles connect?",
          "Show me Backend or SQL interview examples",
        ],
        actions: [
          { label: `Study ${def.shortLabel} Track`, href: guide.learnHref },
          { label: "See 14-Role Team Workflow", href: "/flow" },
        ],
        mode: "smart_local",
      };
    }
  }
  return null;
}

function findTrackAnswer(q: string): HelpReply | null {
  const asksTrack = /\b(track|course|module|syllabus|visual|learn)\b/i.test(q);
  if (!asksTrack) return null;
  for (const t of VISUAL_TRACK_CATALOG) {
    if (
      q.includes(t.id.replace("_", " ")) ||
      q.includes(t.name.toLowerCase()) ||
      (t.id === "sql" && /\bsql\b/i.test(q)) ||
      (t.id === "sysdesign" && /\bsystem design\b/i.test(q)) ||
      (t.id === "llm" && /\b(ai|llm|rag)\b/i.test(q))
    ) {
      return {
        title: `${t.name} (${t.lessonCount} Interactive Visual Lessons)`,
        answer: t.tagline,
        steps: [
          `Contains **${t.moduleCount} structured modules** (${t.lessonCount} step-by-step animated lessons).`,
          t.id === "sql"
            ? "Track 1 (SQL & Databases) is **100% FREE** from Day 1 — tap Explore Topics inside Visual Learning Hub."
            : "Included in **RoleLoop Pro (₹199/mo)** and all active Campus Licenses.",
        ],
        actions: [
          { label: `Open ${t.name}`, href: `/learn?track=${t.id}` },
          { label: "Practice in Playground", href: "/playground" },
        ],
        mode: "smart_local",
      };
    }
  }
  return null;
}

interface HelpKnowledgeEntry {
  id: string;
  phrases: string[];
  keywords: string[];
  title: string;
  answer?: string;
  steps: string[];
  followUps?: string[];
  actions?: HelpActionLink[];
  boostPaths?: string[];
}

const SYNONYM_MAP: Record<string, string> = {
  cost: "price",
  fees: "price",
  fee: "price",
  money: "price",
  rupee: "price",
  rupees: "price",
  inr: "price",
  pay: "price",
  payment: "price",
  upgrade: "pro",
  subscription: "pro",
  unlocking: "unlock",
  unlocked: "unlock",
  locked: "lock",
  submitting: "submit",
  submitted: "submit",
  starting: "start",
  started: "start",
  beginners: "beginner",
  topics: "topic",
  lessons: "lesson",
  courses: "course",
  modules: "topic",
  roles: "role",
  switching: "switch",
  changing: "switch",
  change: "switch",
  exams: "exam",
  tests: "test",
  testing: "test",
  errors: "error",
  failing: "fail",
  failed: "fail",
  bug: "error",
  bugs: "error",
  issue: "error",
  stuck: "hint",
  helpme: "help",
  resume: "portfolio",
  resum: "portfolio",
  cv: "portfolio",
  certificate: "portfolio",
  certficate: "portfolio",
  certificates: "portfolio",
  cert: "portfolio",
  pdf: "portfolio",
  download: "portfolio",
  compnay: "company",
  interveiw: "interview",
  voice: "interview",
  mic: "interview",
  speak: "interview",
  chalenge: "challenges",
  challenge: "challenges",
  ladder: "arena",
  top75: "arena",
  leaderboard: "streak",
  ranking: "streak",
  rank: "streak",
  xp: "streak",
  dbms: "core_cs",
  oops: "core_cs",
  networking: "core_cs",
  os: "core_cs",
  rooms: "room",
  squads: "squad",
  teammates: "squad",
  wifi: "wifi",
  network: "wifi",
  ip: "wifi",
  phone: "mobile",
  android: "mobile",
  iphone: "mobile",
  otp: "login",
  signin: "login",
  signup: "login",
  register: "login",
  account: "login",
  google: "login",
  password: "password",
  forgot: "password",
  audit: "audit",
  ci: "audit",
  gate: "audit",
  quality: "audit",
  standups: "standup",
  interview: "interview",
  interviews: "interview",
  placement: "placement",
  placements: "placement",
  job: "placement",
  jobs: "placement",
  recruiter: "placement",
  hiring: "placement",
  monaco: "editor",
  ide: "editor",
  zip: "editor",
  codespaces: "editor",
  paste: "paste",
  copy: "paste",
  cheat: "paste",
};

const STOP_WORDS = new Set([
  "how",
  "do",
  "i",
  "can",
  "we",
  "you",
  "me",
  "my",
  "the",
  "a",
  "an",
  "is",
  "are",
  "was",
  "to",
  "of",
  "in",
  "on",
  "for",
  "with",
  "about",
  "this",
  "that",
  "it",
  "what",
  "where",
  "when",
  "why",
  "please",
  "tell",
  "show",
  "explain",
  "does",
  "did",
  "will",
  "need",
  "want",
]);

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹+\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => SYNONYM_MAP[tok] ?? tok)
    .filter((tok) => !STOP_WORDS.has(tok));
}

const HELP_KNOWLEDGE_BASE: HelpKnowledgeEntry[] = [
  {
    id: "start-day1",
    phrases: ["start day 1", "how to start", "new user", "first time", "where do i start"],
    keywords: ["start", "begin", "first", "beginner", "day1", "day", "onboarding"],
    title: "How to Complete Day 1 in 3 Easy Steps",
    steps: [
      "1. Pick Project #1 (ShopFast Commerce) and pick a starter role like Backend or Frontend.",
      "2. Open Visual Learning Hub and watch Lesson 1 (3 short animated steps, ~3 minutes).",
      "3. Open My Role Workspace, edit the starter code, tap Run Unit Tests, and click Submit Work.",
    ],
    actions: [
      { label: "Watch Visual Lesson 1", href: "/learn" },
      { label: "Open Workspace", href: "/workspace" },
    ],
  },
  {
    id: "topics-learn",
    phrases: ["browse topics", "visual learning", "all topics", "where are topics"],
    keywords: ["topic", "lesson", "visual", "course", "track", "curriculum", "learn"],
    boostPaths: ["/learn"],
    title: "Using Visual Learning Hub & Topics",
    steps: [
      "1. Tap the bright yellow 'Explore Topics' button at the top of Visual Learning Hub to jump straight to any module or lesson.",
      "2. Track 1 (SQL & Databases — 57 lessons) is 100% FREE from Day 1.",
      "3. The other 17 tracks (18 tracks total, including Java, Python, System Design, React, DevOps, ML, LLM & Core CS) unlock with RoleLoop Pro (₹199/mo).",
    ],
    actions: [
      { label: "Open Visual Learning Hub", href: "/learn" },
      { label: "See Pro Plan (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "submit-workspace",
    phrases: ["submit day 1", "submit work", "how to submit", "workspace task", "complete task"],
    keywords: ["submit", "workspace", "task", "check", "solve", "daily"],
    boostPaths: ["/workspace"],
    title: "How to Solve & Submit Today's Workspace Task",
    steps: [
      "1. Read the short problem summary and 3 checklist steps inside your task brief.",
      "2. Edit the code inside the editor on the right and tap 'Run Code' or 'Run Unit Tests'.",
      "3. Once tests look good, click 'Submit Work' below the editor to save your progress and mark Day 1 complete.",
    ],
    actions: [{ label: "Go to My Role Workspace", href: "/workspace" }],
  },
  {
    id: "super-hint",
    phrases: ["super hint", "i am stuck", "not passing", "code failing", "expected result"],
    keywords: ["hint", "error", "fail", "wrong", "stuck", "bug", "issue", "fix"],
    boostPaths: ["/workspace"],
    title: "Stuck on a Task or Failing Tests?",
    steps: [
      "1. Tap the glowing yellow 'Super Hint' button near the top right of your Workspace task.",
      "2. Read the step-by-step fix and working example inside Super Hint — it explains the exact edge case your code missed.",
      "3. Update your code in the editor, tap 'Run Unit Tests', and submit again.",
    ],
    actions: [{ label: "Open Workspace", href: "/workspace" }],
  },
  {
    id: "switch-role",
    phrases: ["switch role", "change role", "explore other roles", "14 roles"],
    keywords: ["role", "switch", "backend", "frontend", "qa", "devops", "14"],
    boostPaths: ["/workspace", "/flow"],
    title: "Choosing or Switching Between 14 Team Roles",
    steps: [
      "1. Open My Work (/workspace) or My Team (/flow) to view available team roles.",
      "2. On Free Starter, you work through Days 1–5 on your chosen role (and unlock multi-role switching after Sprint 1 or with Pro).",
      "3. With RoleLoop Pro or a Campus code, you can switch across all 14 IT team roles anytime.",
    ],
    actions: [
      { label: "Open Workspace", href: "/workspace" },
      { label: "See 14-Role Team Workflow", href: "/flow" },
    ],
  },
  {
    id: "day2-unlock",
    phrases: ["day 2 unlock", "next day", "when does day 2", "4 am"],
    keywords: ["day2", "tomorrow", "unlock", "04:00", "wait", "pace", "fast", "bonus"],
    boostPaths: ["/workspace"],
    title: "When Does Day 2 (Next Day) Unlock?",
    steps: [
      "1. Each project runs on a 5-day Express pace (~15–20 mins/day) so beginners finish a full project by Day 5.",
      "2. Right after passing today's task, use the next-day unlock action when available for self-paced advance — otherwise Day 2 unlocks at 04:00 AM IST.",
      "3. While waiting, you can practice free snippets in Coding Playground or watch Visual Lessons.",
    ],
    actions: [
      { label: "Practice in Playground", href: "/playground" },
      { label: "Watch Visual Lessons", href: "/learn" },
    ],
  },
  {
    id: "code-audit",
    phrases: ["code audit", "ci gate", "quality gate", "security grade"],
    keywords: ["audit", "grade", "coverage", "reliability", "owasp", "quality"],
    boostPaths: ["/workspace"],
    title: "How Code Audit & CI Gate Works",
    steps: [
      "1. Open My Work (/workspace) and edit your starter files in the built-in IDE.",
      "2. Running code automatically scans for security issues, unhandled errors, and test pass status.",
      "3. Confirm all unit tests pass and zero security/reliability blockers remain before shipping.",
    ],
    actions: [
      { label: "Open My Work", href: "/workspace" },
      { label: "Open Coding Playground", href: "/playground" },
    ],
  },
  {
    id: "standup-chat",
    phrases: ["squad chat", "daily standup", "peer review", "team chat"],
    keywords: ["standup", "chat", "squad", "message", "review", "peer"],
    boostPaths: ["/workspace"],
    title: "Using Standup & Squad Chat",
    steps: [
      "1. Open your team's Squad Workspace (/groups/[groupId]/workspace) to post daily standups and track what your 14-slot squad shipped.",
      "2. Use Squad Chat inside your group workspace to discuss blockers or review teammate PRs.",
      "3. Note: Team Standup, Squad Chat, and Mock Interview unlock with RoleLoop Pro (₹199/mo).",
    ],
    actions: [
      { label: "Open My Work", href: "/workspace" },
      { label: "Upgrade to Pro (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "mock-interview",
    phrases: ["mock interview", "interview prep", "interview questions"],
    keywords: ["interview", "mock", "hr", "viva"],
    boostPaths: ["/workspace", "/playground"],
    title: "Mock Interview & 360 Coding Arena Challenges",
    steps: [
      "1. Open Live Interview (/interviews) to practice role-specific behavioral and architecture answers.",
      "2. Open Coding Arena (/challenges) to solve 360 real-time Python, Java & SQL problems (120 per language) with hidden test cases.",
      "3. Both unlock completely with RoleLoop Pro (from ₹199/mo) or a Campus license.",
    ],
    actions: [
      { label: "Open Live Interview", href: "/interviews" },
      { label: "Open Coding Arena", href: "/challenges" },
      { label: "See Pro Plan", action: "open_pricing" },
    ],
  },
  {
    id: "playground",
    phrases: ["coding playground", "5-line", "run code", "first program"],
    keywords: ["playground", "console", "compile", "run", "program", "5-line", "snippet", "editor"],
    boostPaths: ["/playground"],
    title: "Using Coding Playground (Free Browser IDE)",
    steps: [
      "1. Open Coding Playground from the left sidebar.",
      "2. Pick your language (Java 17, Python 3.12, JS/TS, SQL, or HTML/CSS) — all 5 consoles are 100% FREE.",
      "3. Pick one of the 5-line starter buttons for an instant snippet, then tap 'Run Code' to see live output.",
    ],
    actions: [{ label: "Open Coding Playground", href: "/playground" }],
  },
  {
    id: "ai-academy",
    phrases: ["agentic ai", "ai agent", "ai academy", "learn ai", "how ai works", "run live ai test"],
    keywords: ["ai", "agent", "agentic", "rag", "mcp", "prompt", "llm", "tokens", "academy"],
    boostPaths: ["/ai-academy", "/learn"],
    title: "AI & Agentic AI Academy (Basics to Multi-Agent)",
    steps: [
      "1. Open AI & Agentic AI from Essential Steps in the left sidebar.",
      "2. Study 176 visual lessons covering Tokens, Prompts, RAG, Tool Calling & Multi-Agent workflows.",
      "3. Switch to Interactive AI Labs to test Hybrid RAG, Prompt Injection Firewall & Evaluators by clicking 'Run Live AI Test'.",
    ],
    actions: [
      { label: "Open AI & Agentic AI", href: "/ai-academy" },
      { label: "Unlock Full Track (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "coding-arena",
    phrases: ["coding arena", "coding challenges", "dsa challenges", "360 challenges", "top 75"],
    keywords: ["arena", "challenges", "Coding Arena", "dsa", "360", "python", "java", "sql"],
    boostPaths: ["/challenges", "/playground"],
    title: "Coding Arena & Top 75 Placement Pattern Ladder",
    steps: [
      "1. Open Coding Arena directly under Essential Steps in the left sidebar.",
      "2. Pick Python, Java, or SQL — click 'Must-Do 75' for a curated 75-problem placement ladder or step through Easy, Medium & Hard.",
      "3. Pro (₹199/mo) unlocks all 360 Basic-to-Pro problems, test cases, and step-by-step explanations.",
    ],
    actions: [
      { label: "Open Coding Arena", href: "/challenges" },
      { label: "Unlock Pro (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "exams-bank",
    phrases: ["coding exam", "40 exams", "360 questions", "360 challenges", "auto-graded"],
    keywords: ["exam", "40", "360", "question", "oa", "challenge"],
    boostPaths: ["/playground"],
    title: "40 Auto-Graded Exams & 360 Coding Challenges",
    steps: [
      "1. In Coding Playground, switch to Coding Exam mode for 40 Auto-Graded timed exams.",
      "2. Open Coding Arena (/challenges) for 360 Basic-to-Pro coding problems across Python, Java, and SQL.",
      "3. Upgrade to RoleLoop Pro (₹199/mo, ₹499/3mo, or ₹1,199/yr) to unlock all assessments and challenges and save verified scores to your portfolio.",
    ],
    actions: [
      { label: "Browse Exams & Qs", href: "/playground" },
      { label: "Unlock Pro (₹199/mo)", action: "open_pricing" },
    ],
  },
  {
    id: "squad-room",
    phrases: ["squad room", "auto join", "join room", "open rooms", "ai coworker"],
    keywords: ["room", "squad", "join", "auto-join", "coworker", "slot", "14-slot", "private"],
    boostPaths: ["/"],
    title: "How 14-Slot Daily Squad Rooms Work",
    steps: [
      "1. Each room holds 14 seats across different engineering roles.",
      "2. Tap 'Open My Role Workspace' to join your squad room right away — AI coworkers cover any empty seats so you never wait.",
      "3. Focus cleanly on today's sprint task in My Role Workspace.",
    ],
    actions: [{ label: "Go to Workspace", href: "/workspace" }],
  },
  {
    id: "pricing-pro",
    phrases: ["how much", "pro plan", "199", "free vs pro", "what is free", "why locked"],
    keywords: ["price", "pro", "free", "lock", "trial", "5-day", "razorpay", "billing", "199"],
    title: "What Is Free vs RoleLoop Pro (₹199/mo)?",
    steps: [
      "• FREE (5-Day Starter): Project #1 (Days 1–5), Visual Track 1 (57 SQL lessons), 5 Free AI lessons + AI-101 Lab, 15 Easy Coding Arena problems, and all 5 Coding Playground consoles.",
      "• PRO (₹199/mo · ₹499/3mo · ₹1,199/yr): All 125 real projects & AI live labs, all 14 IT roles, 580+ visual lessons (incl. Core CS & AI), 12 Skill Assessments, 360 Coding Arena Qs, Work Tools, and your live Verified Portfolio.",
      "• Tap 'Switch to Pro' in the top bar anytime to pay safely via Razorpay (UPI/Card).",
    ],
    actions: [{ label: "View Plans & Upgrade", action: "open_pricing" }],
  },
  {
    id: "college-wifi-code",
    phrases: ["wifi limit", "ip limit", "campus code", "shared wifi", "campus event"],
    keywords: ["wifi", "campus", "code", "exceeded", "college"],
    title: "Shared College Wi-Fi & Campus Event Codes",
    steps: [
      "1. If several students register on the same college Wi-Fi, free trial IP limits can trigger.",
      "2. Enter the Campus Event Code shared by your teacher/coordinator (e.g. VIT-2026) during onboarding or on the Plan screen to bypass the shared-Wi-Fi limit free.",
      "3. If your college isn't listed yet, upgrade to Pro (₹199/mo) or email support@roleloop.in.",
    ],
    actions: [
      { label: "View Plan Screen", href: "/pricing" },
      { label: "Message Support", action: "open_support" },
    ],
  },
  {
    id: "portfolio-cert",
    phrases: ["verified portfolio", "resume bullets", "ats resume", "digital certificate", "certificate"],
    keywords: ["portfolio", "badge", "shipped", "ats", "jd"],
    boostPaths: ["/portfolio"],
    title: "ATS Resume Studio (PDF) & Verified Digital Certificate",
    steps: [
      "1. Open 'Verified Portfolio' in Essential Steps to launch the editable Google-style 1-Page ATS Resume Studio with live 100/100 readiness scoring.",
      "2. Tap 'Digital Certificate' to preview your RoleLoop Verified Certificate — PDF export & LinkedIn badge unlock automatically once you complete Project #1 (5 sprint days), hit ATS ≥ 60, or pass 5 Coding Solves + 1 Exam.",
      "3. Use the JD Matcher inside your portfolio to check exact fit against recruiter job descriptions.",
    ],
    actions: [{ label: "Open Verified Portfolio", href: "/portfolio/priya_strict" }],
  },
  {
    id: "leaderboard-streak",
    phrases: ["xp leaderboard", "campus rank", "daily streak", "my rank"],
    keywords: ["streak", "leaderboard", "xp", "campus", "rank"],
    boostPaths: ["/", "/qualifier"],
    title: "Daily Streak, XP & Campus Leaderboard",
    steps: [
      "1. Every shipped sprint day, Coding Arena solve, visual lesson, and Qualifier pass builds your real Streak & XP score.",
      "2. Open Qualifier Test and tap 'XP Rank' to view My College Top 10 & All Campus rankings.",
      "3. After passing any Qualifier Mock or Coding Arena problem, share your score card via Copy, WhatsApp, or LinkedIn.",
    ],
    actions: [
      { label: "Go to Workspace", href: "/workspace" },
      { label: "Open Qualifier Mocks", href: "/qualifier" },
    ],
  },
  {
    id: "mock-interview-voice",
    phrases: ["mock interview", "voice mic", "speak button", "follow up probe"],
    keywords: ["interview", "voice", "mic", "speak", "grader"],
    boostPaths: ["/interviews"],
    title: "Technical & Voice Mock Interviewer (Pro)",
    steps: [
      "1. Open Live Interview (/interviews) to drill role-specific + STAR questions on your shipped work.",
      "2. Click 'Speak' above any answer box in Chrome/Edge (HTTPS or localhost) to dictate live with your mic, then click 'Stop Mic'.",
      "3. Submit to receive structured engineering rubric scoring, a realistic Interviewer Follow-Up Probe, and verified portfolio credit.",
    ],
    actions: [{ label: "Open Live Interview", href: "/interviews" }],
  },
  {
    id: "core-cs-track",
    phrases: ["core cs", "operating systems", "computer networks", "oops"],
    keywords: ["core_cs", "dbms", "os", "cn", "oops"],
    boostPaths: ["/learn", "/tracks"],
    title: "Visual Core CS Track (OS, DBMS, CN & OOPs)",
    steps: [
      "1. Open Visual Learning Hub and select 'Core CS (OS, DBMS, CN & OOPs)' from the Tech Track dropdown.",
      "2. Step through 17 animated architecture & memory lessons covering Processes vs Threads, Deadlocks, MVCC/ACID, B+ Trees, TCP/TLS, and Runtime Polymorphism.",
      "3. Test yourself immediately with the 8-question Core CS Rapid-Fire Interview Quiz below the canvas.",
    ],
    actions: [{ label: "Open Core CS Visuals", href: "/learn?track=core_cs" }],
  },
  {
    id: "sidebar-tools",
    phrases: ["more company tools", "125 real projects", "100-project roadmap", "team workflow", "delivery flow", "company tools", "what is company tools"],
    keywords: ["sidebar", "menu", "roadmap", "flow", "workflow", "tools", "125", "100"],
    title: "Sidebar Groups & Company Tools",
    steps: [
      "1. Learn: Visual Learning Hub, AI & Agentic AI, and Coding Playground. Practice: Coding Arena, My Projects, My Team, My Work, and Work Tools.",
      "2. AI Suite: AI Workflows & Agent Guide. Get Hired: Qualifier Test, Live Interview & My Portfolio (plus Plan & Billing).",
      "3. On mobile phones, tap the menu button (≡) at the top left to switch sections anytime.",
    ],
    actions: [
      { label: "Open Work Tools", href: "/tools" },
      { label: "Open My Projects", href: "/workspace?tab=roadmap" },
    ],
  },
  {
    id: "editor-modes",
    phrases: ["smart editor", "expand editor", "zip download", "auto save"],
    keywords: ["editor", "monaco", "expand", "fullscreen", "reset", "save", "draft"],
    boostPaths: ["/workspace"],
    title: "Code Editor Controls (Smart Editor, Expand & Reset)",
    steps: [
      "1. Your code saves automatically in your browser as you type (Auto-save).",
      "2. Tap 'Smart Editor' on desktop for VS Code-style syntax highlighting with full code editing support.",
      "3. Want a clean start? Click 'Reset' inside the top-right bar of the editor.",
    ],
    actions: [{ label: "Open Workspace", href: "/workspace" }],
  },
  {
    id: "copy-paste-guard",
    phrases: ["copy paste", "anti paste", "plagiarism", "copied code"],
    keywords: ["paste", "plagiarism", "detection", "typing", "cheat"],
    title: "Why Does RoleLoop Track Copy-Paste?",
    steps: [
      "1. Recruiters trust RoleLoop portfolios because solutions are genuinely written, not blindly pasted from ChatGPT.",
      "2. You can still reference Super Hint or notes — just type your solution cleanly in your own words inside the editor.",
      "3. Clean typing metrics boost your Reliability & Anti-Cheat verification badge for placements.",
    ],
  },
  {
    id: "mobile-phone",
    phrases: ["on mobile", "android phone", "small screen", "mobile view"],
    keywords: ["mobile", "screen", "responsive", "scroll", "tab", "drawer"],
    title: "Tips for Using RoleLoop on Mobile Phones",
    steps: [
      "1. Inside My Work, use the compact view toggle above the brief to switch smoothly between reading the task and typing code.",
      "2. Tap the top-left ≡ menu icon to open navigation anytime.",
      "3. You can drag this 'Ask Help' button to any corner that keeps your code clearly visible.",
    ],
  },
  {
    id: "auth-login",
    phrases: ["forgot password", "email otp", "google sign in", "github username", "login issue"],
    keywords: ["login", "password", "gmail", "github", "verify", "signout"],
    title: "Sign In, Password Reset & Optional GitHub Handle",
    steps: [
      "1. You can sign in using Email + Password, 6-digit Email OTP verification, or Google Sign-In.",
      "2. Beginners don't need GitHub — RoleLoop automatically generates a clean handle from your name/email.",
      "3. Forgot your password? Use the Reset Password option on the Sign In popup.",
    ],
    actions: [{ label: "Contact Support", action: "open_support" }],
  },
  {
    id: "placement-job",
    phrases: ["get a job", "recruiter shortlist", "campus placement", "jd matcher"],
    keywords: ["placement", "jd", "match", "shortlist", "company", "hire"],
    title: "How RoleLoop Helps You Get Shortlisted for Jobs",
    steps: [
      "1. Finish 5-day projects (aim for the 4-project 30-Day Placement Track) to collect real verified deliverables and passing code audits.",
      "2. Open 'Verified Portfolio' to paste a real company's Job Description into the JD Matcher and export ATS resume bullets.",
      "3. Partner colleges share Recruiter Shortlist boards ranking students by verified project proof & exam scores.",
    ],
    actions: [{ label: "Preview Verified Portfolio", href: "/portfolio/priya_strict" }],
  },
  {
    id: "java-python-sql-help",
    phrases: ["how to run java", "how to run python", "how to write sql", "syntax help"],
    keywords: ["java", "python", "sql", "html", "css", "javascript", "typescript", "query", "select"],
    title: "Quick Guide: Java, Python, SQL & JS in Browser",
    steps: [
      "1. SQL: Runs real SQL tables in your browser (try Track 1 Visual Lessons first — it's free!).",
      "2. Python & JS/TS: Run live in your browser with zero setup (Python takes ~2 seconds on first load while WebAssembly boots).",
      "3. Java 17: Needs a `public class Main` and `public static void main(String[] args)` method — tap a 5-line starter in Playground to see the exact template!",
    ],
    actions: [
      { label: "Open Coding Playground", href: "/playground" },
      { label: "Watch Track 1 SQL Visuals", href: "/learn" },
    ],
  },
  {
    id: "what-is-roleloop",
    phrases: [
      "what is this app",
      "what is this tool",
      "what this tool will do",
      "what will this tool do",
      "what does this tool do",
      "what is roleloop",
      "what is the use of this",
      "use of this app",
      "use of this tool",
      "how students get help",
      "how student get help",
      "how can a student benefit",
      "what is this",
      "why use roleloop",
    ],
    keywords: [
      "roleloop",
      "tool",
      "app",
      "website",
      "platform",
      "purpose",
      "use",
      "benefit",
      "student",
      "help",
    ],
    title: "What RoleLoop Is & How It Helps Students",
    answer:
      "**RoleLoop** is a hands-on IT company sprint simulator built to turn college students and job seekers into job-ready engineers—without boring textbook-only theory.",
    steps: [
      "1. Visual Learning Hub (/learn): Understand SQL, Java, Python, Algorithms & System Design with animated step-by-step diagrams first.",
      "2. Real Role Workspace (/workspace): Pick a live project & a real IT role (Backend, Frontend, QA, DevOps, BA, Data, AppSec, SRE) and ship daily 15-minute engineering tickets with AI teammates & CI checks.",
      "3. Browser IDE & Placement Prep (/challenges, /playground & /qualifier): Practice Java, Python, JS/TS, SQL & HTML in-browser, solve 360 coding problems, take 10 MNC Qualifier Mock Tests, and export a Verified Portfolio with ATS Resume Bullets.",
    ],
    followUps: [
      "How do I start Day 1?",
      "What is free vs ₹199 Pro?",
      "How does RoleLoop help get jobs?",
    ],
    actions: [
      { label: "Open Workspace", href: "/workspace" },
      { label: "Try Track 1 SQL Free", href: "/learn" },
    ],
  },
  {
    id: "tour-guide",
    phrases: ["take a tour", "page tour", "walkthrough", "show buttons"],
    keywords: ["tour", "walkthrough", "guide", "explain", "buttons"],
    title: "Interactive Page Tours Are Everywhere",
    steps: [
      "1. Look for the 'Tour' button with a compass icon in the header bar of Visual Hub, Playground, Company Tools, and Portfolio.",
      "2. Clicking 'Tour' spotlights each main button step by step so you always know what to click next.",
    ],
  },
];

/**
 * Probability-weighted intent matcher ported from the classic Python
 * `message_probability` + `check_all_messages` chatbot algorithm.
 */
export function messageProbability(
  userInput: string[],
  recognisedWords: string[],
  singleResponse = false,
  requiredWords: string[] = []
): number {
  if (recognisedWords.length === 0) return 0;
  let messageCertainty = 0;
  let hasRequiredWords = true;

  for (const word of userInput) {
    if (recognisedWords.includes(word)) {
      messageCertainty += 1;
    }
  }

  const certaintyPercentage = (messageCertainty / recognisedWords.length) * 100;

  for (const word of requiredWords) {
    if (!userInput.includes(word)) {
      hasRequiredWords = false;
      break;
    }
  }

  if (hasRequiredWords || singleResponse) {
    return certaintyPercentage;
  }
  return 0;
}

function getPageName(pathname: string): string {
  if (pathname.startsWith("/learn")) return "Visual Learning Hub";
  if (pathname.startsWith("/workspace")) return "My Role Workspace";
  if (pathname.startsWith("/challenges")) return "Coding Arena";
  if (pathname.startsWith("/ai-academy")) return "AI & Agentic AI";
  if (pathname.startsWith("/playground")) return "Coding Playground";
  if (pathname.startsWith("/flow")) return "Team Workflow";
  if (pathname.startsWith("/tools")) return "Company Tools";
  if (pathname.startsWith("/workflows")) return "AI Workflows";
  if (pathname.startsWith("/agent-guide")) return "Agent Guide";
  if (pathname.startsWith("/qualifier")) return "Qualifier Test";
  if (pathname.startsWith("/interviews")) return "Live Interview";
  if (pathname.startsWith("/portfolio")) return "Verified Portfolio";
  if (pathname.startsWith("/pricing")) return "Plans & Billing";
  return "Home";
}

export function getQuickHelpChipsForPath(
  pathname: string,
  isPro?: boolean
): QuickHelpChip[] {
  if (pathname.startsWith("/learn")) {
    return [
      { label: "Where are all topics?", query: "topics" },
      ...(isPro
        ? [{ label: "Core CS & Interview Quiz", query: "core cs" }]
        : [{ label: "Why are Java/Python locked?", query: "free vs pro" }]),
      { label: "How do I practice this code?", query: "playground" },
    ];
  }
  if (pathname.startsWith("/workspace")) {
    return [
      { label: "How do I submit Day 1?", query: "How do I submit Day 1?" },
      { label: "Stuck on failing tests", query: "super hint failing" },
      { label: "When does Day 2 unlock?", query: "day 2 unlock" },
    ];
  }
  if (pathname.startsWith("/ai-academy")) {
    return [
      { label: "What is Agentic AI?", query: "agentic ai" },
      { label: "How does RAG work?", query: "ai academy" },
      ...(isPro
        ? [{ label: "How do AI Live Labs work?", query: "run live ai test" }]
        : [{ label: "Free vs Pro AI lessons", query: "free vs pro" }]),
    ];
  }
  if (pathname.startsWith("/challenges")) {
    return [
      { label: "How does Coding Arena work?", query: "coding arena" },
      ...(isPro
        ? [{ label: "Top 75 Placement Ladder", query: "top 75" }]
        : [{ label: "Free vs Pro challenges", query: "free vs pro" }]),
      { label: "Go to Coding Playground", query: "playground" },
    ];
  }
  if (pathname.startsWith("/playground")) {
    return [
      { label: "How do I run code?", query: "run code playground" },
      { label: "How do Exams & 360 Qs work?", query: "40 exams 360 questions" },
      { label: "Where are 5-line starters?", query: "5-line" },
    ];
  }
  if (pathname.startsWith("/workflows")) {
    return [
      { label: "What is Agentic AI?", query: "agentic ai" },
      { label: "How do AI Live Labs work?", query: "run live ai test" },
      { label: "See 14-Role Team Workflow", query: "delivery flow" },
    ];
  }
  if (pathname.startsWith("/agent-guide")) {
    return [
      { label: "How does RAG work?", query: "ai academy" },
      { label: "What is Agentic AI?", query: "agentic ai" },
      { label: "Open Coding Playground", query: "playground" },
    ];
  }
  if (pathname.startsWith("/qualifier")) {
    return [
      { label: "How does XP Rank work?", query: "xp leaderboard" },
      { label: "How do Exams & 360 Qs work?", query: "40 exams 360 questions" },
      { label: "Open Live Interview", query: "mock interview" },
    ];
  }
  if (pathname.startsWith("/interviews")) {
    return [
      { label: "How does voice mock interview work?", query: "voice mic mock interview" },
      { label: "Open Coding Arena", query: "coding arena" },
      { label: "How does ATS Resume PDF work?", query: "ats resume" },
    ];
  }
  if (pathname.startsWith("/pricing")) {
    return [
      { label: "Shared college Wi-Fi limit?", query: "wifi limit campus code" },
      { label: "How do I start Day 1?", query: "start day 1" },
      ...(isPro
        ? [{ label: "Open Coding Arena", query: "coding arena" }]
        : [{ label: "What is free vs ₹199 Pro?", query: "what is free vs pro" }]),
    ];
  }
  if (pathname.startsWith("/flow")) {
    return [
      { label: "How do 14 roles connect?", query: "switch role 14" },
      { label: "How do I start Day 1?", query: "start day 1" },
      { label: "Go back to coding", query: "submit workspace" },
    ];
  }
  if (pathname.startsWith("/tools")) {
    return [
      { label: "How do Company Tools work?", query: "company tools" },
      { label: "How do I submit tasks?", query: "submit workspace" },
      { label: "See 14-Role Flow", query: "delivery flow" },
    ];
  }
  if (pathname.startsWith("/portfolio")) {
    return [
      { label: "How does ATS Resume PDF work?", query: "ats resume" },
      { label: "How does JD Matcher work?", query: "placement jd matcher" },
      { label: "Go to Day 1 task", query: "start day 1" },
    ];
  }
  return [
    { label: "How do I start Day 1?", query: "start day 1" },
    { label: "How do Squad Rooms work?", query: "squad room" },
    ...(isPro
      ? [{ label: "Open Coding Arena", query: "coding arena" }]
      : [{ label: "What is free vs ₹199 Pro?", query: "what is free vs pro" }]),
  ];
}

interface ProbabilityCandidate {
  id: string;
  reply: HelpReply;
  probability: number;
}

export function applyProFilterToReply(
  reply: HelpReply,
  isPro?: boolean
): HelpReply {
  if (!isPro) return reply;

  const cleanPricingCopy = (line: string): string =>
    line
      .replace(
        /Pro \(₹199\/mo\) unlocks all 360[^.]*\./gi,
        "All 360 problems, hidden test cases, and step-by-step explanations are unlocked on your Pro account."
      )
      .replace(
        /Upgrade to RoleLoop Pro \([^)]+\) to unlock[^.]*\./gi,
        "All 40 exams, 360 Coding Arena problems, and verified portfolio scores are active on your Pro account."
      )
      .replace(
        /Note:\s*Team Standup, Squad Chat, and Mock Interview unlock with RoleLoop Pro \([^)]+\)\.?/gi,
        "Team Standup, Squad Chat, and Mock Interview are unlocked on your Pro account."
      )
      .replace(
        /Both unlock completely with RoleLoop Pro \([^)]+\)[^.]*\./gi,
        "Both Mock Interview and Coding Arena are unlocked on your Pro account."
      );

  const filteredActions = reply.actions?.filter(
    (act) =>
      act.action !== "open_pricing" &&
      act.href !== "/pricing" &&
      !/unlock pro|unlock full track|upgrade to pro|see pro plan|view plans|free vs pro/i.test(
        act.label
      )
  );

  const filteredFollowUps = reply.followUps?.filter(
    (fu) => !/free vs|₹199|\bpro plan\b|unlock pro|upgrade to pro|pricing/i.test(fu)
  );

  return {
    ...reply,
    answer: reply.answer ? cleanPricingCopy(reply.answer) : reply.answer,
    steps: reply.steps.map(cleanPricingCopy),
    followUps:
      filteredFollowUps && filteredFollowUps.length > 0
        ? filteredFollowUps
        : undefined,
    actions:
      filteredActions && filteredActions.length > 0
        ? filteredActions
        : undefined,
  };
}

export function checkAllMessages(
  splitMessage: string[],
  rawQuery: string,
  pathname = "/",
  ctx?: HelpUserContext
): HelpReply {
  const q = rawQuery
    .trim()
    .toLowerCase()
    .replace(/\bcompnay\b/g, "company")
    .replace(/\bcertficate\b/g, "certificate")
    .replace(/\bresum\b/g, "resume")
    .replace(/\bresme\b/g, "resume")
    .replace(/\bqualifer\b/g, "qualifier")
    .replace(/\barenna\b/g, "arena")
    .replace(/\bcodng\b/g, "coding")
    .replace(/\bwrokspace\b/g, "workspace")
    .replace(/\bplaygroud\b/g, "playground")
    .replace(/\binterveiw\b/g, "interview")
    .replace(/\bchalenge\b/g, "challenge")
    .replace(/\blader\b/g, "ladder");
  const pageName = getPageName(pathname);
  const firstName = ctx?.studentName ? ctx.studentName.trim().split(" ")[0] : "";
  const normalizedTokens = normalizeTokens(q);
  const combinedTokens = Array.from(new Set([...splitMessage, ...normalizedTokens]));

  const candidates: ProbabilityCandidate[] = [];
  const registerResponse = (
    id: string,
    reply: HelpReply,
    inputWords: string[],
    singleResponse = false,
    requiredWords: string[] = []
  ) => {
    const prob = messageProbability(
      splitMessage,
      inputWords,
      singleResponse,
      requiredWords
    );
    const synProb = messageProbability(
      combinedTokens,
      inputWords,
      singleResponse,
      requiredWords
    );
    const baseProb = Math.max(prob, synProb);
    candidates.push({
      id,
      reply,
      probability: baseProb,
    });
  };

  const contextGreeting = pathname.startsWith("/workspace")
    ? `You're in My Role Workspace${ctx?.projectNumber ? ` (Project #${ctx.projectNumber})` : ""}${ctx?.activeRoleName ? ` as ${ctx.activeRoleName}` : ""}. Need help running tests or submitting today's task?`
    : pathname.startsWith("/learn")
      ? "You're in Visual Learning Hub! Tap yellow 'Explore Topics' to jump to any module, or click 'Practice Coding' to try code live."
      : pathname.startsWith("/playground")
        ? "You're in Coding Playground! Pick a language or tap a 5-line starter button to run code right away."
        : "You're in RoleLoop! Tell me what you want to do next—start Day 1, watch a visual lesson, join a squad room, or understand any tech word.";

  registerResponse(
    "hello",
    {
      title: `Hi${firstName ? ` ${firstName}` : ""}! How can I help you on ${pageName}?`,
      steps: [
        contextGreeting,
        ctx?.isPro
          ? "Try asking: 'How do I submit Day 1?', 'Explain Binary Search with code', or 'How does ATS Resume work?'."
          : "Try asking: 'How do I submit Day 1?', 'What is free vs ₹199 Pro?', or 'What does API mean?'.",
      ],
      actions: [
        { label: "How do I start Day 1?", suggestQuery: "How do I start Day 1?" },
        ...(ctx?.isPro
          ? [{ label: "Open Coding Arena", href: "/challenges" }]
          : [{ label: "What is free vs Pro?", suggestQuery: "What is free vs Pro?" }]),
      ],
      mode: "smart_local",
    },
    ["hello", "hi", "hii", "hey", "helo", "hola", "namaste"],
    true
  );

  registerResponse(
    "doing-great",
    {
      title: "I'm doing great. What about you?",
      steps: [
        `Ready to help you navigate ${pageName} and build your RoleLoop projects smoothly.`,
      ],
      mode: "smart_local",
    },
    ["what", "how", "are", "you", "doing"],
    false,
    ["you", "doing"]
  );

  registerResponse(
    "bot-name",
    {
      title: "My name is RoleLoop Bot",
      steps: [
        "I'm your RoleLoop Copilot — ask me anything about your workspace, lessons, ATS Resume, Certificates, coding concepts, or Pro plans.",
      ],
      mode: "smart_local",
    },
    ["what", "is", "your", "name"],
    false,
    ["your", "name"]
  );

  registerResponse(
    "who-are-you",
    {
      title: "I'm RoleLoop Help Guide Bot",
      steps: [
        "1. Navigation Help: Ask where any feature lives (Topics, 40 Exams, 360 Qs, Squad Rooms, Roadmap, Qualifier Test).",
        "2. Task Troubleshooting: Ask how to run unit tests, unlock Day 2, use Super Hint, or fix Java/Python/SQL setup.",
        "3. Plain-English Tech Terms: Ask 'What is SQL?', 'What is HTTP 400?', or 'What is a PR?' for simple everyday examples.",
      ],
      actions: [
        { label: "Show me Day 1 steps", suggestQuery: "How do I start Day 1?" },
        { label: "Watch Visual Lesson 1", href: "/learn" },
      ],
      mode: "smart_local",
    },
    ["who", "are", "you"],
    false,
    ["who", "you"]
  );

  registerResponse(
    "what-you-do",
    {
      title: "I'm Your RoleLoop Help Guide",
      steps: [
        "I help students navigate RoleLoop, solve daily sprint tasks, and understand coding concepts in simple English.",
        "Try asking about Day 1 start, Topics, Super Hint, Qualifier Test, or Pro features.",
      ],
      actions: [{ label: "Show me Day 1 steps", suggestQuery: "How do I start Day 1?" }],
      mode: "smart_local",
    },
    ["what", "can", "you", "do", "features"],
    false,
    ["you", "do"]
  );

  registerResponse(
    "how-help",
    {
      title: "How RoleLoop Helps Students Every Day",
      answer:
        "I help you navigate RoleLoop, solve coding & SQL bugs, explain project specs, and guide you step-by-step toward placement readiness.",
      steps: [
        `Ask me where any feature lives on ${pageName}, why a test fails, what an engineering word means, or how to finish today's task.`,
        "For platform benefits: RoleLoop gives visual lessons, real 14-role company sprints, live browser coding labs, MNC mock tests, and verified portfolio proof.",
      ],
      followUps: [
        "What does this app do?",
        "How do I start Day 1?",
        "How do I get shortlisted for jobs?",
      ],
      actions: [
        { label: "Start Track 1 Free", href: "/learn" },
        { label: "Open Workspace", href: "/workspace" },
      ],
      mode: "smart_local",
    },
    ["how", "student", "students", "you", "help", "people", "get"],
    false,
    ["help"]
  );

  registerResponse(
    "language",
    {
      title: "I mostly talk in English",
      steps: [
        "Ask me any question in simple English and I'll reply with short step-by-step instructions.",
      ],
      mode: "smart_local",
    },
    ["language", "speak"],
    false,
    ["language"]
  );

  registerResponse(
    "eat",
    {
      title: "Currently I'm running cleanly in browser memory :)",
      steps: [
        "Zero paid AI servers needed — ask any RoleLoop question anytime!",
      ],
      mode: "smart_local",
    },
    ["what", "do", "you", "eat"],
    false,
    ["eat"]
  );

  registerResponse(
    "love",
    {
      title: "Thank you!",
      steps: [
        `Happy to help you build on RoleLoop! Let me know what you'd like to tackle next on ${pageName}.`,
      ],
      mode: "smart_local",
    },
    ["i", "love", "you"],
    false,
    ["love", "you"]
  );

  registerResponse(
    "like",
    {
      title: "Thank you!",
      steps: [
        "Glad to hear that! Keep shipping your daily tasks.",
      ],
      mode: "smart_local",
    },
    ["i", "like", "you"],
    false,
    ["like", "you"]
  );

  registerResponse(
    "thanks-good",
    {
      title: "You're welcome! Thank you!",
      steps: [
        `Whenever you're stuck on ${pageName} or want a quick explanation, just tap 'Ask Help' again.`,
      ],
      mode: "smart_local",
    },
    ["thanks", "thank", "great", "good", "well", "awesome", "cool", "nice"],
    true
  );

  registerResponse(
    "bye",
    {
      title: "Okay! Hope to see you again.",
      steps: [
        "Good luck with your sprint! Tap Ask Help anytime you need guidance.",
      ],
      mode: "smart_local",
    },
    ["bye", "goodbye", "close", "exit"],
    true
  );

  // Score coding/CS tutor topics using exact messageProbability + phrase boosts
  for (const tutor of CODING_TUTOR_TOPICS) {
    let prob = messageProbability(combinedTokens, tutor.keywords, true);
    for (const phrase of tutor.phrases) {
      if (q.includes(phrase)) {
        prob += 50;
      }
    }
    if (prob > 0) {
      candidates.push({
        id: tutor.id,
        probability: prob,
        reply: {
          title: tutor.title,
          answer: tutor.answer,
          steps: tutor.steps,
          codeExample: tutor.codeExample,
          followUps: tutor.followUps,
          actions: tutor.actions,
          mode: "smart_local",
        },
      });
    }
  }

  // Score every RoleLoop product/navigation guide using probability + exact phrase boosts
  for (const entry of HELP_KNOWLEDGE_BASE) {
    const recognised = Array.from(
      new Set(
        entry.keywords.flatMap((kw) => {
          const norm = SYNONYM_MAP[kw] ?? kw;
          return [kw.toLowerCase(), norm.toLowerCase()];
        })
      )
    );
    let prob = messageProbability(combinedTokens, recognised, true);
    for (const phrase of entry.phrases) {
      if (q.includes(phrase)) {
        prob += 45;
      }
    }
    if (prob > 0 && entry.boostPaths?.some((p) => pathname.startsWith(p))) {
      prob += 10;
    }
    const portfolioHref = ctx?.username
      ? `/portfolio/${encodeURIComponent(ctx.username)}`
      : "/portfolio/priya_strict";
    const resolvedActions = entry.actions?.map((a) =>
      a.href === "/portfolio/priya_strict" ? { ...a, href: portfolioHref } : a
    );
    candidates.push({
      id: entry.id,
      probability: prob,
      reply: {
        title: entry.title,
        answer: entry.answer,
        steps: entry.steps,
        followUps: entry.followUps,
        actions: resolvedActions,
        mode: "smart_local",
      },
    });
  }

  candidates.sort((a, b) => b.probability - a.probability);
  const bestMatch = candidates[0];

  if (bestMatch && bestMatch.probability >= 1) {
    // Allow explicit specific project / role / track queries to enrich generic matches cleanly
    const specificProject = findProjectAnswer(q, ctx);
    if (specificProject && bestMatch.probability < 55) {
      return specificProject;
    }
    const specificRole = findRoleGuideAnswer(q);
    if (specificRole && bestMatch.probability < 55) {
      return specificRole;
    }
    const specificTrack = findTrackAnswer(q);
    if (specificTrack && bestMatch.probability < 55) {
      return specificTrack;
    }
    return bestMatch.reply;
  }

  const projectReply = findProjectAnswer(q, ctx);
  if (projectReply) return projectReply;

  const roleReply = findRoleGuideAnswer(q);
  if (roleReply) return roleReply;

  const trackReply = findTrackAnswer(q);
  if (trackReply) return trackReply;

  // Fallback to Plain-English tech term glossary lookup with word boundaries
  const matchesTerm = (haystack: string, needle: string): boolean => {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
  };
  const glossaryHit = PLAIN_ENGLISH_GLOSSARY.find(
    (term) =>
      matchesTerm(q, term.id.replace(/-/g, " ")) ||
      term.term
        .toLowerCase()
        .split(/[\s,/()]+/)
        .some((part) => part.length >= 3 && (matchesTerm(q, part) || normalizedTokens.includes(part))) ||
      term.matchWords.some((kw) => kw.length >= 2 && matchesTerm(q, kw.toLowerCase()))
  );

  if (glossaryHit) {
    return {
      title: `What is "${glossaryHit.term}"?`,
      answer: glossaryHit.simpleMeaning,
      steps: [
        `**Everyday Example:** ${glossaryHit.everydayExample}`,
      ],
      followUps: ["Show me SQL or code examples", "How does this apply in Day 1?"],
      actions: [
        { label: "Watch Visual Lessons", href: "/learn" },
        { label: "Back to Workspace", href: "/workspace" },
      ],
      mode: "smart_local",
    };
  }

  return {
    title: `Need More Help on ${pageName}?`,
    answer: `I couldn't find an exact built-in topic matching "${rawQuery.trim().slice(0, 48)}" yet, but I can explain any RoleLoop feature, role, project, SQL query, Java/Python algorithm, or placement question.`,
    steps: [
      "• **RoleLoop Help:** Ask about Day 1 setup, Topics, Super Hint, Qualifier Test, Verified Portfolio, or ₹199 Pro.",
      "• **Coding & CS:** Ask about `Binary Search`, `Two Sum`, `SQL JOIN`, `B-Tree Index`, `Recursion`, `React Hooks`, or `JWT Security`.",
      "• **Projects & Roles:** Ask e.g. `'What is Project 2?'` or `'What does a Backend Developer do?'`.",
    ],
    followUps: [
      "Explain Binary Search with code",
      "What does a Backend Developer do?",
      "Explain SQL Joins & 2nd highest salary",
    ],
    actions: [
      { label: "Show me Day 1 steps", suggestQuery: "How do I start Day 1?" },
      { label: "Message Support Team", action: "open_support" },
    ],
    mode: "smart_local",
  };
}

export function answerHelpQuestion(
  rawQuery: string,
  pathname = "/",
  ctx?: HelpUserContext
): HelpReply {
  const clean = rawQuery.trim();
  const pageName = getPageName(pathname);
  const firstName = ctx?.studentName ? ctx.studentName.trim().split(" ")[0] : "";

  if (!clean) {
    return applyProFilterToReply(
      {
        title: `Hi${firstName ? ` ${firstName}` : ""}! Ask Anything About RoleLoop`,
        steps: [
          `You're currently on ${pageName}${ctx?.activeRoleName ? ` (${ctx.activeRoleName})` : ""}.`,
          ctx?.isPro
            ? "Ask me things like: 'How do I submit Day 1?', 'Explain Binary Search with code', 'How does ATS Resume work?', or 'What does a Backend Developer do?'."
            : "Ask me things like: 'How do I submit Day 1?', 'What is an API?', 'Why is Java locked?', or 'What is Pro vs Free?'.",
        ],
        mode: "smart_local",
      },
      ctx?.isPro
    );
  }

  const normalizedWords = clean
    .toLowerCase()
    .replace(/\bcompnay\b/g, "company")
    .replace(/\bqualifer\b/g, "qualifier")
    .replace(/\barenna\b/g, "arena")
    .replace(/\bcodng\b/g, "coding")
    .replace(/\bwrokspace\b/g, "workspace")
    .replace(/\bplaygroud\b/g, "playground")
    .replace(/\bresme\b/g, "resume")
    .split(/\s+|[,;?!.-]\s*/)
    .filter(Boolean);

  return applyProFilterToReply(
    checkAllMessages(normalizedWords, clean, pathname, ctx),
    ctx?.isPro
  );
}
