import type { InterviewBankQuestion } from "./interview-bank-types";

export interface WorkedExampleItem {
  label: string;
  input: string;
  output: string;
  why: string;
}

export interface QuestionDeepGuide {
  expectedTime: string;
  expectedSpace: string;
  constraints: string[];
  kidFriendlyAnalogy: string;
  bruteForceVsOptimal: {
    brute: string;
    optimal: string;
  };
  workedExamples: WorkedExampleItem[];
}

interface PatternRule {
  keywords: string[];
  expectedTime: string;
  expectedSpace: string;
  analogy: string;
  brute: string;
  optimal: string;
  mistakeLabel: string;
  mistakeInput: string;
  mistakeOutput: string;
  mistakeWhy: string;
}

const PATTERN_RULES: PatternRule[] = [
  {
    keywords: ["hash", "dict", "two sum", "anagram", "frequency", "dedup", "majority"],
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    analogy:
      "Imagine checking receipts in a school fair: instead of flipping through the entire notebook for every new receipt, write each price on a board indexed by amount so looking up a match takes 1 instant glance.",
    brute: "Nested `for` loops check every pair (`O(n^2)`) — 100,000 items = 10 billion checks (Time Limit Exceeded).",
    optimal: "A Hash Map / dict stores seen values in `O(1)` average lookup — solves 100,000 items in a single `O(n)` pass.",
    mistakeLabel: "Common Beginner Trap (Self-Match / Stale Insert)",
    mistakeInput: "nums=[3, 2, 4], target=6",
    mistakeOutput: "[1, 2] (NOT [0, 0])",
    mistakeWhy: "Always check `if need in seen` BEFORE inserting the current element into the map, otherwise index 0 matches with itself!",
  },
  {
    keywords: ["sliding window", "longest unique", "substring", "subarray", "contiguous", "character replacement"],
    expectedTime: "O(n)",
    expectedSpace: "O(k) (charset/window)",
    analogy:
      "Picture sliding a 2-finger cardboard frame across a line of train bogies: widen the right hand to board new passengers, and pull the left hand forward the moment a rule breaks so you never re-count from the start.",
    brute: "Re-checking every subarray from scratch takes `O(n^2)` or `O(n^3)`.",
    optimal: "Move `left` and `right` pointers forward only once each — guaranteed `O(n)` total steps.",
    mistakeLabel: "Common Beginner Trap (Moving `left` Backward)",
    mistakeInput: 's="abba"',
    mistakeOutput: "2 (substring \"ab\" or \"ba\")",
    mistakeWhy: "When seeing the second 'a' at index 3, `last['a'] = 0` is already left of `left = 2`. Use `left = max(left, last[ch] + 1)` so `left` never jumps backward!",
  },
  {
    keywords: ["stack", "bracket", "parenthes", "monotonic", "daily temperatures", "histogram", "polish"],
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    analogy:
      "Think of stacking lunchboxes in a tiffin carrier: the last box you put on top MUST be the first one you lift off (`LIFO`). That's why stacks naturally match nested brackets or 'next warmer day'.",
    brute: "Repeatedly scanning left/right for matching pairs takes `O(n^2)`.",
    optimal: "Each item enters and leaves the stack at most once -> linear `O(n)`.",
    mistakeLabel: "Common Beginner Trap (Popping an Empty Stack)",
    mistakeInput: 's="])"',
    mistakeOutput: "False (do NOT crash on pop())",
    mistakeWhy: "Always check `if not stack:` before popping, and check `len(stack) == 0` at the end to catch leftover unclosed openers like `'((('`.",
  },
  {
    keywords: ["binary search", "rotated", "peak", "koko", "first bad"],
    expectedTime: "O(log n)",
    expectedSpace: "O(1)",
    analogy:
      "Like finding a word in a 1,000-page paper dictionary: open straight to page 500, throw away the wrong half, then open to the middle of the remaining pages. Even 1 billion items take only 30 splits!",
    brute: "Checking elements one by one takes `O(n)` (too slow on sorted search benchmarks).",
    optimal: "Cutting the search range in half each step finds the answer in `O(log n)`.",
    mistakeLabel: "Common Beginner Trap (Infinite Loop on `mid`)",
    mistakeInput: "nums=[2, 4], target=4",
    mistakeOutput: "index 1",
    mistakeWhy: "Use `while left <= right:` with `left = mid + 1` and `right = mid - 1` (or strict shrink bounds) so a 2-element slice never loops forever.",
  },
  {
    keywords: ["dp", "coin", "knapsack", "climb", "robber", "edit distance", "subsequence", "word break", "paths"],
    expectedTime: "O(n * m)",
    expectedSpace: "O(n) / O(n * m)",
    analogy:
      "Think of solving tough math homework by writing small step answers on sticky notes: once you know the answer for step 4, you never recalculate it — you just read the sticky note!",
    brute: "Plain recursion retries the exact same subproblems exponentially (`O(2^n)`).",
    optimal: "Dynamic Programming caches each sub-state once in an array/table so every state computes once.",
    mistakeLabel: "Common Beginner Trap (Missing Base Case / Zero Case)",
    mistakeInput: "amount=0 or n=0",
    mistakeOutput: "0 steps/coins",
    mistakeWhy: "Always initialize `dp[0]` cleanly before looping, and fill unreachable states with `INF` (not `0`) for minimum problems.",
  },
  {
    keywords: ["tree", "graph", "bfs", "dfs", "island", "orange", "dijkstra", "topological", "trie", "union", "cluster"],
    expectedTime: "O(V + E)",
    expectedSpace: "O(V)",
    analogy:
      "Imagine pouring water onto a maze grid (`BFS`): ripples spread ring by ring (`1 step`, `2 steps`, `3 steps`) while chalk marks visited tiles so water never circles back forever.",
    brute: "Re-exploring visited nodes causes exponential paths or infinite cycles.",
    optimal: "A `visited` set + queue (`BFS`) or recursion (`DFS`) touches each node and edge once.",
    mistakeLabel: "Common Beginner Trap (Marking Visited Too Late)",
    mistakeInput: "2x2 connected grid of 1s",
    mistakeOutput: "1 island (not infinite queue growth)",
    mistakeWhy: "Mark a neighbor visited the moment you push it onto the queue, NOT when you pop it — otherwise duplicates flood memory!",
  },
  {
    keywords: ["heap", "priority", "top k", "k closest", "median", "interval", "meeting", "rate limiter", "lock", "lru", "thread"],
    expectedTime: "O(n log k)",
    expectedSpace: "O(k)",
    analogy:
      "Imagine keeping a 'Top 3 leaderboard' sticky note during a game: whenever a new high score beats the smallest score on the note, swap it in. You never have to sort all 10,000 players!",
    brute: "Full sort on every arrival takes `O(n^2 log n)`.",
    optimal: "A size-k Min-Heap or sorted interval scan keeps updates fast at `O(log k)` per item.",
    mistakeLabel: "Common Beginner Trap (Boundary Equality)",
    mistakeInput: "intervals=[[1, 4], [4, 5]]",
    mistakeOutput: "[[1, 5]] (touching endpoints merge)",
    mistakeWhy: "Check `nextStart <= prevEnd` (with `<=`, not just `<`) when merging touching intervals or pruning expired timestamps.",
  },
];

const SQL_RULE: PatternRule = {
  keywords: ["select", "join", "group", "having", "window", "sql", "cte"],
  expectedTime: "1 Index/Table Pass",
  expectedSpace: "Result Set Only",
  analogy:
    "Picture two classroom Excel sheets (`Students` and `Marks`): `WHERE` hides rows before counting, `GROUP BY` puts rows into team buckets, `HAVING` drops small buckets, and `LEFT JOIN` keeps students even if their mark sheet is missing (`NULL`).",
  brute: "Fetching entire tables into app code and looping (`N+1` queries) wastes network & memory.",
  optimal: "Let SQL filter, join, and aggregate directly inside the database engine in 1 declarative query.",
  mistakeLabel: "Common SQL Mistake (`WHERE` vs `HAVING`)",
  mistakeInput: "Filter groups with COUNT(*) > 1",
  mistakeOutput: "Use GROUP BY ... HAVING COUNT(*) > 1",
  mistakeWhy: "Put normal column filters (`stock = 0`) in `WHERE` before grouping, and aggregate filters (`COUNT(*) > 1`) in `HAVING` after `GROUP BY`!",
};

const DEFAULT_RULE: PatternRule = {
  keywords: [],
  expectedTime: "O(n)",
  expectedSpace: "O(1) – O(n)",
  analogy:
    "Think step by step like organizing your study desk: process one card cleanly in order, remember only the single piece of state you need, and check empty/1-item edge cases first.",
  brute: "Repeated nested passes re-do work unnecessarily.",
  optimal: "One structured pass keeps time linear and code readable under interview pressure.",
  mistakeLabel: "Common Beginner Trap (Empty / 1-Element Input)",
  mistakeInput: "[] or single item",
  mistakeOutput: "Safe default without IndexError",
  mistakeWhy: "Always guard `if not items:` / `nums.length == 0` at the top before reading `items[0]`!",
};

function selectRule(q: InterviewBankQuestion): PatternRule {
  if (q.lang === "sql") return SQL_RULE;
  const hay = `${q.title} ${q.companyPattern} ${q.prompt}`.toLowerCase();
  for (const rule of PATTERN_RULES) {
    if (rule.keywords.some((kw) => hay.includes(kw))) {
      return rule;
    }
  }
  return DEFAULT_RULE;
}

export function buildQuestionDeepGuide(q: InterviewBankQuestion): QuestionDeepGuide {
  const rule = selectRule(q);
  const constraints =
    q.lang === "sql"
      ? [
          "Standard SQLite / PostgreSQL dialect",
          "Exact output column names required",
          "Handles 0 matching rows & NULL safely",
        ]
      : q.difficulty === "Easy"
        ? ["1 <= n <= 10^4", `Target Time: ${rule.expectedTime}`, `Target Space: ${rule.expectedSpace}`]
        : q.difficulty === "Medium"
          ? ["1 <= n <= 10^5", `Target Time: ${rule.expectedTime}`, `Target Space: ${rule.expectedSpace}`]
          : ["1 <= n <= 2 * 10^5 (strict TLE guard)", `Target Time: ${rule.expectedTime}`, `Target Space: ${rule.expectedSpace}`];

  const workedExamples: WorkedExampleItem[] = [];

  if (q.pythonCases && q.pythonCases.length > 0) {
    const visible = q.pythonCases.filter((c) => !c.hidden);
    const hidden = q.pythonCases.filter((c) => c.hidden);
    if (visible[0]) {
      workedExamples.push({
        label: "Example 1 · Standard Case",
        input: visible[0].argsJson,
        output: visible[0].expectedJson,
        why: q.dryRunSteps[0] ?? q.explanation,
      });
    }
    const edgeCase = hidden[0] ?? visible[1];
    if (edgeCase) {
      workedExamples.push({
        label: "Example 2 · Edge / Boundary Case",
        input: edgeCase.argsJson,
        output: edgeCase.expectedJson,
        why: q.dryRunSteps[1] ?? "Verifies boundary handling (empty, duplicate, or no-match condition) without crashing.",
      });
    }
  } else if (q.lang === "sql" && q.sqlCheck) {
    workedExamples.push({
      label: "Example 1 · Expected Columns & Row Shape",
      input: q.sqlCheck.schemaNote ?? "products & orders tables",
      output: `${q.sqlCheck.minRows}+ row(s) with [${q.sqlCheck.expectedCols.join(", ")}]`,
      why: q.dryRunSteps[0] ?? q.explanation,
    });
    if (q.sqlCheck.expectedFirstRow) {
      workedExamples.push({
        label: "Example 2 · Verified First Output Row",
        input: `Clauses: ${q.sqlCheck.requiredSqlKeywords.join(", ")}`,
        output: JSON.stringify(q.sqlCheck.expectedFirstRow),
        why: q.dryRunSteps[1] ?? "Sorting/filtering ensures deterministic top row.",
      });
    }
  } else {
    workedExamples.push({
      label: "Example 1 · Core Execution Flow",
      input: q.dryRunSteps[0] ?? q.realTimeContext,
      output: q.dryRunSteps[1] ?? "Valid output matching specification",
      why: q.explanation,
    });
    workedExamples.push({
      label: "Example 2 · Edge-Case Guard",
      input: "Empty, duplicate, or invalid input payload",
      output: "Safe fallback without unhandled exception",
      why: q.hint2,
    });
  }

  workedExamples.push({
    label: rule.mistakeLabel,
    input: rule.mistakeInput,
    output: rule.mistakeOutput,
    why: rule.mistakeWhy,
  });

  return {
    expectedTime: rule.expectedTime,
    expectedSpace: rule.expectedSpace,
    constraints,
    kidFriendlyAnalogy: rule.analogy,
    bruteForceVsOptimal: {
      brute: rule.brute,
      optimal: rule.optimal,
    },
    workedExamples: workedExamples.slice(0, 3),
  };
}

export interface LessonExampleItem {
  label: string;
  detail: string;
}

/**
 * Generates multiple concrete beginner-friendly examples for any visual lesson step
 * so concepts stay crystal clear even without prior coding experience.
 */
export function buildLessonMultiExamples(
  searchSource: string,
  primaryOutput?: string
): { analogy: string; examples: LessonExampleItem[]; mistake: string } {
  const lower = searchSource.toLowerCase();
  let matched: PatternRule | null = null;
  if (/\b(select|join|group by|having|index|sql|cte|window|postgres)\b/.test(lower)) {
    matched = SQL_RULE;
  } else {
    for (const r of PATTERN_RULES) {
      if (r.keywords.some((kw) => lower.includes(kw))) {
        matched = r;
        break;
      }
    }
  }
  const chosen = matched ?? DEFAULT_RULE;
  const examples: LessonExampleItem[] = [];
  if (primaryOutput) {
    examples.push({ label: "Live Step Output", detail: primaryOutput });
  }
  examples.push({
    label: "Everyday Example",
    detail: chosen.analogy,
  });
  examples.push({
    label: "Why Optimal Matters",
    detail: chosen.optimal,
  });
  return {
    analogy: chosen.analogy,
    examples: examples.slice(0, 3),
    mistake: `${chosen.mistakeInput} -> ${chosen.mistakeOutput}. ${chosen.mistakeWhy}`,
  };
}
