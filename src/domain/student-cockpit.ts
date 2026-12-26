export type TargetRolePackId =
  | "fullstack_js"
  | "product_sde"
  | "service_campus"
  | "data_ai"
  | "qa_sdet";

export interface TargetRolePackSpec {
  id: TargetRolePackId;
  label: string;
  shortLabel: string;
  subtitle: string;
  recommendedLearnTrack: string;
  recommendedArenaLang: "python" | "java" | "sql";
  dailyFocusLabel: string;
}

export const TARGET_ROLE_PACKS: TargetRolePackSpec[] = [
  {
    id: "fullstack_js",
    label: "Full-Stack Web Developer (JS/TS · SQL · React)",
    shortLabel: "Full-Stack",
    subtitle: "Frontend UI, Node/API routes, SQL queries & PR workflows",
    recommendedLearnTrack: "sql",
    recommendedArenaLang: "sql",
    dailyFocusLabel: "SQL + API Sprint Flow",
  },
  {
    id: "product_sde",
    label: "Product SDE (Java / Python · DSA · Sys Design)",
    shortLabel: "Product SDE",
    subtitle: "Top-75 coding ladder, clean edge cases & architecture",
    recommendedLearnTrack: "java",
    recommendedArenaLang: "java",
    dailyFocusLabel: "DSA Patterns + Code Review",
  },
  {
    id: "service_campus",
    label: "Campus Placements (Python / Java · SQL · Core CS)",
    shortLabel: "Campus Prep",
    subtitle: "Qualifier timed mocks, OS/DBMS/CN + coding basics",
    recommendedLearnTrack: "python",
    recommendedArenaLang: "python",
    dailyFocusLabel: "Python Basics + Timed Mocks",
  },
  {
    id: "data_ai",
    label: "AI & Data Engineer (Python · SQL · LLMs & RAG)",
    shortLabel: "AI & Data",
    subtitle: "LLMs, RAG pipelines, SQL analytics & visual AI agents",
    recommendedLearnTrack: "sql",
    recommendedArenaLang: "python",
    dailyFocusLabel: "AI Academy + SQL Tuning",
  },
  {
    id: "qa_sdet",
    label: "Automation QA / SDET (Playwright · Selenium · API)",
    shortLabel: "QA / SDET",
    subtitle: "Regression suites, boundary assertions & Bug Monitor",
    recommendedLearnTrack: "qa_security",
    recommendedArenaLang: "java",
    dailyFocusLabel: "E2E Assertions + PR Gate",
  },
];

export interface DailyStudyTask {
  id: string;
  label: string;
  minutes: number;
  detail: string;
  href: string;
  ctaLabel: string;
}

export interface DailyStudyPlan {
  pack: TargetRolePackSpec;
  totalMinutes: number;
  tasks: DailyStudyTask[];
}

export function getTargetRolePack(packId?: string | null): TargetRolePackSpec {
  return (
    TARGET_ROLE_PACKS.find((p) => p.id === packId) ?? TARGET_ROLE_PACKS[0]!
  );
}

/**
 * Builds a concise, zero-overwhelm 45-minute daily checklist tailored to the student's target role
 * and live spaced-repetition due count.
 */
export function buildDailyStudyPlan(params: {
  packId?: string | null;
  dueReviewCount?: number;
  trackLabel?: string;
}): DailyStudyPlan {
  const pack = getTargetRolePack(params.packId);
  const dueCount = Math.max(0, params.dueReviewCount ?? 0);

  const tasks: DailyStudyTask[] = [
    {
      id: "visual_lesson",
      label: "Watch & Trace 1 Visual Lesson",
      minutes: 10,
      detail: `${params.trackLabel || pack.recommendedLearnTrack.toUpperCase()} interactive step-by-step trace + 10s check`,
      href: `/learn?track=${pack.recommendedLearnTrack}`,
      ctaLabel: "Open Lesson",
    },
    {
      id: "flashcard_review",
      label:
        dueCount > 0
          ? `Revise ${dueCount} Due Flashcard${dueCount === 1 ? "" : "s"}`
          : "5-Min Mistake Notebook & Notes",
      minutes: 5,
      detail:
        dueCount > 0
          ? "Active recall on yesterday's tricky questions"
          : "Review saved cheat notes or bookmark 1 tricky concept",
      href: "/challenges?tab=notebook",
      ctaLabel: "Open Notebook",
    },
    {
      id: "coding_problem",
      label: `Solve 1 ${pack.recommendedArenaLang.toUpperCase()} Coding Challenge`,
      minutes: 15,
      detail: `${pack.dailyFocusLabel} with hidden test cases & line hints`,
      href: "/challenges",
      ctaLabel: "Open Arena",
    },
    {
      id: "sprint_work",
      label: "Ship 1 Sprint Deliverable in My Work",
      minutes: 15,
      detail: "Use Guided Starter + Run & Verify inside your role IDE",
      href: "/workspace",
      ctaLabel: "Open My Work",
    },
  ];

  return {
    pack,
    totalMinutes: tasks.reduce((acc, t) => acc + t.minutes, 0),
    tasks,
  };
}

export interface LessonBookmarkNote {
  id: string;
  trackId: string;
  title: string;
  note: string;
  everydayTip: string;
  savedAt: string;
}

const BOOKMARK_KEY_PREFIX = "roleloop_lesson_notes_";

export function loadLessonBookmarks(userScope = "anon"): LessonBookmarkNote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${BOOKMARK_KEY_PREFIX}${userScope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (x): x is LessonBookmarkNote =>
            Boolean(x && typeof x === "object" && "id" in x && "title" in x)
        )
      : [];
  } catch {
    return [];
  }
}

export function saveLessonBookmarks(
  userScope: string,
  items: LessonBookmarkNote[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${BOOKMARK_KEY_PREFIX}${userScope}`,
      JSON.stringify(items.slice(-80))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function upsertLessonBookmark(
  current: LessonBookmarkNote[],
  entry: Omit<LessonBookmarkNote, "savedAt">
): LessonBookmarkNote[] {
  const savedAt = new Date().toISOString();
  const next = current.filter((x) => x.id !== entry.id);
  next.unshift({ ...entry, savedAt });
  return next.slice(0, 80);
}

export function removeLessonBookmark(
  current: LessonBookmarkNote[],
  id: string
): LessonBookmarkNote[] {
  return current.filter((x) => x.id !== id);
}

/**
 * Generates an everyday, jargon-free explanation using relatable campus/real-world examples
 * with zero external AI/API cost.
 */
export function buildEverydaySimpleExplanation(params: {
  title: string;
  trackId?: string;
  whatIsIt: string;
  whyTeamsUseIt: string;
}): { headline: string; simpleStory: string; dailyRule: string } {
  const hay = `${params.title} ${params.whatIsIt} ${params.trackId ?? ""}`.toLowerCase();

  if (/\b(select|where|join|group by|sql|table|index|cte|database)\b/.test(hay)) {
    return {
      headline: "Everyday Hostel & Canteen Picture",
      simpleStory:
        "Think of your database table like a college register sheet. Instead of reading all 1,000 pages every time, you ask one exact question ('Show only CSE students with CGPA above 8') so only the 5 matching names land on your screen.",
      dailyRule: "Filter rows in SQL first -> send less data -> app feels instant.",
    };
  }
  if (/\b(array|list|hash|dict|map|pointer|window|binary search|loop|sort)\b/.test(hay)) {
    return {
      headline: "Everyday Roll-Number & Locker Picture",
      simpleStory:
        "Searching one by one through 1,000 exam papers takes minutes. Keeping a quick index locker (HashMap) or splitting the stack in half each time (Binary Search) finds the exact paper in just a few hops.",
      dailyRule: "Avoid checking every pair twice — remember seen values or move pointers inward.",
    };
  }
  if (/\b(api|http|route|endpoint|rest|status|400|401|403|idempoten|checkout)\b/.test(hay)) {
    return {
      headline: "Everyday Metro Ticket Counter Picture",
      simpleStory:
        "Think of your API route like a ticket clerk behind a glass window. Before issuing a ticket, the clerk verifies ID (401/403), checks qty >= 1 (400 if zero), and stamps a token so double-tapping Pay on slow Wi-Fi never charges twice.",
      dailyRule: "Validate bad input at the door before touching the database.",
    };
  }
  if (/\b(rag|llm|agent|prompt|embedding|vector|mcp|token)\b/.test(hay)) {
    return {
      headline: "Everyday Open-Book Exam Picture",
      simpleStory:
        "A raw AI model answers from memory like a closed-book test and sometimes guesses. RAG + Tools turns it into an open-book assistant: first fetch the exact verified page from your docs, then answer cleanly with real rules.",
      dailyRule: "Retrieve verified context first, enforce output rules, then take action.",
    };
  }
  if (/\b(git|branch|commit|merge|rebase|docker|ci|pipeline)\b/.test(hay)) {
    return {
      headline: "Everyday Exam Draft Folder Picture",
      simpleStory:
        "Think of a Git branch like making a clean photocopy of your project report before editing Chapter 3. If something breaks, the main file stays safe — and CI automatically checks every test before merging.",
      dailyRule: "Never edit live production directly; test your branch and commit small steps.",
    };
  }

  return {
    headline: "Plain-English Mental Model",
    simpleStory: `${params.whatIsIt.replace(/`/g, "")} In daily engineering, it keeps messy edge cases out and predictable results flowing to the user screen.`,
    dailyRule: params.whyTeamsUseIt.replace(/`/g, ""),
  };
}

/**
 * Normalizes technical text into smooth, natural spoken English so browser
 * speechSynthesis never stumbles over symbols, slashes, arrows, or code ticks.
 */
export function normalizeForSpeech(raw: string): string {
  return raw
    .replace(/[`*_~#]/g, "")
    .replace(/->|=>|→/g, " leads to ")
    .replace(/<-|←/g, " comes from ")
    .replace(/!=/g, " is not equal to ")
    .replace(/===/g, " strictly equals ")
    .replace(/==/g, " equals ")
    .replace(/>=/g, " is greater than or equal to ")
    .replace(/<=/g, " is less than or equal to ")
    .replace(/\bO\(1\)/g, "constant time")
    .replace(/\bO\(n\)/gi, "linear time")
    .replace(/\bO\(log n\)/gi, "logarithmic time")
    .replace(/\bO\(n log n\)/gi, "n log n time")
    .replace(/\bO\(n\^2\)/gi, "quadratic time")
    .replace(/\be\.g\.,?/gi, "for example,")
    .replace(/\bi\.e\.,?/gi, "that is,")
    .replace(/\bvs\.?/gi, "versus")
    .replace(/\s*[·|•—–]\s*/g, ", ")
    .replace(/\s*\/\s*/g, " or ")
    .replace(/\(([^)]*)\)/g, ", $1, ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,+/g, ",")
    .replace(/\.\s*\.+/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a spoken script into clean, complete sentences so iOS/Android
 * speechSynthesis speaks smoothly without breaking mid-sentence.
 */
export function splitSpeechSentences(script: string): string[] {
  const normalized = normalizeForSpeech(script);
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

/**
 * Formats a clean spoken script for the browser speechSynthesis Audio Teacher.
 */
export function buildLessonAudioScript(params: {
  title: string;
  whatIsIt: string;
  whyTeamsUseIt: string;
  realLifePicture: string;
  commonMistake: string;
}): string {
  const clean = (s: string) => normalizeForSpeech(s).replace(/[.!?]+$/, "");
  return [
    `Lesson: ${clean(params.title)}.`,
    `What is this? ${clean(params.whatIsIt)}.`,
    `Why teams use it: ${clean(params.whyTeamsUseIt)}.`,
    `Real life picture: ${clean(params.realLifePicture)}.`,
    `Watch out for this common mistake: ${clean(params.commonMistake)}.`,
  ].join(" ");
}

export interface FriendlyErrorDiagnosis {
  errorType: string;
  lineHint?: number;
  plainMeaning: string;
  socraticHint: string;
}

/**
 * Deterministic Socratic Error Translator ($0): turns cryptic Python / Java / JS / SQL errors
 * and failed assertion messages into a clear line-aware explanation without spoiling the solution.
 */
export function translateExecutionError(params: {
  lang: "python" | "java" | "sql" | "js" | "ts" | "tsx" | string;
  errorText: string;
  code?: string;
  failedCaseSummary?: string;
}): FriendlyErrorDiagnosis {
  const raw = `${params.errorText || ""} ${params.failedCaseSummary || ""}`.trim();
  const lineMatch =
    raw.match(/\bline\s+(\d+)\b/i) ??
    raw.match(/:(\d+):\d*\b/) ??
    raw.match(/\.java:(\d+)\b/i);
  const lineHint = lineMatch ? Number(lineMatch[1]) : undefined;

  if (/IndentationError|unexpected indent|expected an indented block/i.test(raw)) {
    return {
      errorType: "Python Indentation Mismatch",
      lineHint,
      plainMeaning:
        "Python uses spaces (usually 4 spaces) to know which lines belong inside `def`, `if`, or `for`.",
      socraticHint:
        "Check the spaces right before this line — every statement inside the same `if` or `for` block must start at the exact same column.",
    };
  }
  if (/SyntaxError|';' expected|unexpected token|unterminated/i.test(raw)) {
    return {
      errorType: "Syntax / Typo Issue",
      lineHint,
      plainMeaning:
        "A bracket `()`, brace `{}`, quote, colon `:`, or semicolon `;` is missing or mismatched.",
      socraticHint:
        lineHint
          ? `Look closely at line ${lineHint} (and the line just above it) for an unclosed bracket or missing colon/semicolon.`
          : "Scan your last edited lines for an unclosed quote, parenthesis, or missing colon/semicolon.",
    };
  }
  if (/IndexError|ArrayIndexOutOfBounds|StringIndexOutOfBounds|out of range/i.test(raw)) {
    return {
      errorType: "Index Out of Bounds",
      lineHint,
      plainMeaning:
        "Your loop or lookup tried to read a position that does not exist (like index `n` on an array of size `n`, or reading index `0` of an empty list).",
      socraticHint:
        "Check your loop bound (`i < len` instead of `<= len`) and guard empty inputs (`if len == 0`) before indexing `[0]`.",
    };
  }
  if (/KeyError|NoSuchElement/i.test(raw)) {
    return {
      errorType: "Missing Dictionary / Map Key",
      lineHint,
      plainMeaning:
        "Your code looked up a key in a dict/HashMap before checking whether that key already exists.",
      socraticHint:
        "Use `.get(key, 0)` (Python) or `.getOrDefault(key, 0)` / `containsKey` (Java) before reading or incrementing.",
    };
  }
  if (/NullPointerException|NoneType|undefined|Cannot read propert/i.test(raw)) {
    return {
      errorType: "Null / Empty Value Access",
      lineHint,
      plainMeaning:
        "A variable or object was `null` / `None` / `undefined` when your code tried to read a field or call a method on it.",
      socraticHint:
        "Verify what your helper returns when input is empty or missing, and add a quick `if (!val)` / `if x is None` guard first.",
    };
  }
  if (/ZeroDivisionError|division by zero|ArithmeticException/i.test(raw)) {
    return {
      errorType: "Division by Zero",
      lineHint,
      plainMeaning:
        "A denominator evaluated to `0` on an edge case (like empty array count = 0 or `qty = 0`).",
      socraticHint:
        "Guard against `count == 0` or `denom == 0` before dividing.",
    };
  }
  if (/no such column|no such table|syntax error at or near|missing.*SELECT|SQL/i.test(raw) && params.lang === "sql") {
    return {
      errorType: "SQL Query / Column Mismatch",
      lineHint,
      plainMeaning:
        "The SQL engine expected a specific table/column name, filter condition, or keyword order (`SELECT ... FROM ... WHERE ... ORDER BY`).",
      socraticHint:
        "Double-check the exact table & column names in the prompt, and verify whether `GROUP BY` or `ORDER BY` is needed.",
    };
  }
  if (/NameError|ReferenceError|cannot find symbol|is not defined/i.test(raw)) {
    return {
      errorType: "Undefined Variable or Function Name",
      lineHint,
      plainMeaning:
        "Your code referenced a variable, import, or method name that wasn't declared yet or has a small spelling mismatch.",
      socraticHint:
        "Check capitalization (`userId` vs `userid`) and make sure every variable is initialized before it is read.",
    };
  }
  if (/0\/|failed|Expected|mismatch|HTTP 400|Assertion/i.test(raw)) {
    return {
      errorType: "Edge Case / Output Mismatch",
      lineHint,
      plainMeaning:
        "Your code ran without crashing, but an edge case (like `0`, negative values, duplicates, or return format) didn't match the expected output.",
      socraticHint:
        "Compare your actual output vs Expected in the test log above — trace your `if` condition step by step on the smallest failing input.",
    };
  }

  return {
    errorType: "Check Your Logic Step-by-Step",
    lineHint,
    plainMeaning:
      "Execution stopped before passing all checks. Read the message above to locate the exact line.",
    socraticHint:
      "Print or inspect intermediate values on a tiny sample input and check edge cases (`0`, empty input, invalid status).",
  };
}
