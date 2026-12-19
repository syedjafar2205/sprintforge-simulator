import type {
  InterviewBankLang,
  InterviewBankQuestion,
} from "./interview-bank-types";
import type { InterviewBankAttempt } from "./types";

export interface PlacementLadderEntry {
  question: InterviewBankQuestion;
  pattern: string;
}

const PY_JAVA_PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers & Sliding Window",
  "Stack, Queue & Binary Search",
  "Linked List, Trees & Graphs",
  "Greedy & Dynamic Programming",
] as const;

const SQL_PATTERNS = [
  "Filtering & Aggregations",
  "Multi-Table JOINs & Grouping",
  "Subqueries & CTEs",
  "Window Functions & Ranking",
  "Query Tuning & Edge Cases",
] as const;

export function inferLadderPattern(q: InterviewBankQuestion): string {
  const hay = `${q.title} ${q.companyPattern}`.toLowerCase();
  if (q.lang === "sql") {
    if (/(window|row_number|rank|dense_rank|lead|lag|running|moving|percentile)/i.test(hay)) {
      return SQL_PATTERNS[3];
    }
    if (/(\bcte\b|\bwith\b\s+\w+\s+as\s*\(|\bsubquery\b|\brecursive\b|\bexists\b|\bpivot\b)/i.test(hay)) {
      return SQL_PATTERNS[2];
    }
    if (/(join|group by|having|department|cohort|retention|self)/i.test(hay)) {
      return SQL_PATTERNS[1];
    }
    if (/(index|null|duplicate|dedup|distinct|median|gap|island)/i.test(hay)) {
      return SQL_PATTERNS[4];
    }
    return SQL_PATTERNS[0];
  }

  if (/(\bdp\b|dynamic\s+programming|dynamic|knapsack|coin|climb|subsequence|robber|edit|grid|path|greedy|interval)/i.test(hay)) {
    return PY_JAVA_PATTERNS[4];
  }
  if (/(tree|bst|trie|graph|bfs|dfs|topo|dijkstra|island|linked list|cycle|node)/i.test(hay)) {
    return PY_JAVA_PATTERNS[3];
  }
  if (/(stack|queue|heap|priority|bracket|binary search|rotated|koko|median)/i.test(hay)) {
    return PY_JAVA_PATTERNS[2];
  }
  if (/(two pointer|window|substring|anagram|palindrome|container|water|3sum|sort)/i.test(hay)) {
    return PY_JAVA_PATTERNS[1];
  }
  return PY_JAVA_PATTERNS[0];
}

/**
 * Selects a balanced 75-challenge Placement Must-Do Ladder (25 Python + 25 Java + 25 SQL):
 * per language: 8 Easy, 12 Medium, 5 Hard in problem-number order.
 */
export function buildPlacementLadder75(
  allQuestions: InterviewBankQuestion[]
): Record<InterviewBankLang, PlacementLadderEntry[]> {
  const out: Record<InterviewBankLang, PlacementLadderEntry[]> = {
    python: [],
    java: [],
    sql: [],
  };

  for (const lang of ["python", "java", "sql"] as InterviewBankLang[]) {
    const byLang = allQuestions
      .filter((q) => q.lang === lang)
      .sort((a, b) => a.number - b.number);
    const picked: InterviewBankQuestion[] = [
      ...byLang.filter((q) => q.difficulty === "Easy").slice(0, 8),
      ...byLang.filter((q) => q.difficulty === "Medium").slice(0, 12),
      ...byLang.filter((q) => q.difficulty === "Hard").slice(0, 5),
    ];
    if (picked.length < 25) {
      const seen = new Set(picked.map((q) => q.id));
      for (const q of byLang) {
        if (picked.length >= 25) break;
        if (!seen.has(q.id)) {
          picked.push(q);
          seen.add(q.id);
        }
      }
    }
    picked.sort((a, b) => a.number - b.number);
    out[lang] = picked.slice(0, 25).map((question) => ({
      question,
      pattern: inferLadderPattern(question),
    }));
  }

  return out;
}

export function buildPlacementLadderIdSet(
  allQuestions: InterviewBankQuestion[]
): Set<string> {
  const map = buildPlacementLadder75(allQuestions);
  const ids = new Set<string>();
  for (const lang of ["python", "java", "sql"] as InterviewBankLang[]) {
    for (const entry of map[lang]) ids.add(entry.question.id);
  }
  return ids;
}

export function getPlacementLadderStats(
  allQuestions: InterviewBankQuestion[],
  attempts: Record<string, InterviewBankAttempt>
): {
  total: number;
  solvedTotal: number;
  byLang: Record<InterviewBankLang, { total: number; solved: number }>;
} {
  const map = buildPlacementLadder75(allQuestions);
  let total = 0;
  let solvedTotal = 0;
  const byLang: Record<InterviewBankLang, { total: number; solved: number }> = {
    python: { total: 0, solved: 0 },
    java: { total: 0, solved: 0 },
    sql: { total: 0, solved: 0 },
  };
  for (const lang of ["python", "java", "sql"] as InterviewBankLang[]) {
    for (const entry of map[lang]) {
      total += 1;
      byLang[lang].total += 1;
      const att = attempts[entry.question.id];
      const practiced = Boolean(
        (att?.solvedIndependently && !att.solutionViewed) ||
          (att?.solutionViewed && (att?.attemptsRun ?? 0) > 0)
      );
      if (practiced) {
        solvedTotal += 1;
        byLang[lang].solved += 1;
      }
    }
  }
  return { total, solvedTotal, byLang };
}
