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
  everydayAnalogy: string;
  bruteForceVsOptimal: {
    brute: string;
    optimal: string;
  };
  workedExamples: WorkedExampleItem[];
}

interface PatternRule {
  test: (text: string) => boolean;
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

function cleanText(text: string): string {
  return text.replace(/`/g, "").trim();
}

const SPECIFIC_TOPIC_RULES: PatternRule[] = [
  // --- SQL Sub-Topics (ordered most-specific -> basic SELECT) ---
  {
    test: (t) => /\b(b-?tree|explain\s+analyze|seq scan|create\s+index|composite\s+index)\b/.test(t),
    expectedTime: "~1 ms (Index Scan)",
    expectedSpace: "Small Index Tree",
    analogy:
      "Think of the A-Z index at the back of a textbook: instead of flipping through all 500 pages one by one, you jump straight to the exact page number in 1 second.",
    brute: "Scanning every single row in a large table takes seconds when millions of rows exist.",
    optimal: "An index lets the database jump directly to matching rows in milliseconds.",
    mistakeLabel: "Common Mistake (Wrong Column Order in Composite Index)",
    mistakeInput: "INDEX(city, age) queried with WHERE age = 22",
    mistakeOutput: "Slow full table scan",
    mistakeWhy: "Always put the column you filter by first in a multi-column index, or create a separate index on age.",
  },
  {
    test: (t) => /\b(with\s+\w+\s+as|cte|window\s+function|over\s*\(|partition\s+by|row_number|dense_rank|rank\s*\()\b/.test(t),
    expectedTime: "1 Sorted Pass",
    expectedSpace: "Partition Window",
    analogy:
      "Think of a school marksheet: GROUP BY merges all students in a class into 1 summary row, while OVER(PARTITION BY class) keeps every student's row visible and prints their rank right beside their name.",
    brute: "Running separate subqueries for every single row slows down large reports.",
    optimal: "Window functions calculate totals or ranks across each group in one clean pass.",
    mistakeLabel: "Common Mistake (Confusing GROUP BY with OVER)",
    mistakeInput: "Need both individual order amount AND customer rank",
    mistakeOutput: "Use RANK() OVER (PARTITION BY user_id ORDER BY amount DESC)",
    mistakeWhy: "GROUP BY collapses rows into one summary row; OVER() keeps every detail row intact.",
  },
  {
    test: (t) => /\b(begin|commit|rollback|transaction|for update|isolation|deadlock|optimistic lock)\b/.test(t),
    expectedTime: "Atomic Lock",
    expectedSpace: "Row Lock Only",
    analogy:
      "Think of an ATM withdrawal: checking your balance and subtracting cash must happen together inside one locked transaction. If power cuts halfway, ROLLBACK cancels everything so no money disappears.",
    brute: "Updating balance without a transaction lets two parallel clicks spend the same ₹500 twice.",
    optimal: "Wrapping checks and updates in a transaction guarantees either both steps finish or neither does.",
    mistakeLabel: "Common Mistake (Check Then Update Without Lock)",
    mistakeInput: "Two buyers click Pay at the exact same millisecond for stock=1",
    mistakeOutput: "Use UPDATE products SET stock = stock - 1 WHERE id = ? AND stock > 0",
    mistakeWhy: "Combine the check directly inside the UPDATE WHERE condition or lock the row inside a transaction.",
  },
  {
    test: (t) => /\b(group\s+by|having)\b/.test(t),
    expectedTime: "1 Group Pass",
    expectedSpace: "1 Bucket Per Group",
    analogy:
      "Think of sorting coins into labeled jars by value (GROUP BY). First you drop coins into each jar, count them (COUNT/SUM), and only then use HAVING to keep jars with more than 1 coin.",
    brute: "Fetching every row into app code and counting with nested loops wastes memory.",
    optimal: "Let SQL group rows with GROUP BY and filter counted groups with HAVING.",
    mistakeLabel: "Common Mistake (Putting COUNT(*) inside WHERE)",
    mistakeInput: "SELECT user_id FROM orders WHERE COUNT(*) > 1",
    mistakeOutput: "Use GROUP BY user_id HAVING COUNT(*) > 1",
    mistakeWhy: "WHERE filters single rows BEFORE counting; HAVING filters counted groups AFTER GROUP BY.",
  },
  {
    test: (t) => /\b(left\s+join|inner\s+join|right\s+join|full\s+join|join\s+\w+\s+on)\b/.test(t),
    expectedTime: "Indexed Key Join",
    expectedSpace: "Matched Rows",
    analogy:
      "Picture two classroom Excel sheets: a Students sheet and an Exam Scores sheet. INNER JOIN shows only students who took the exam; LEFT JOIN shows every student, even if their score cell is blank (NULL).",
    brute: "Running one query per student to fetch their scores causes hundreds of slow database calls.",
    optimal: "A single JOIN combines both tables directly inside the database using the matching ID column.",
    mistakeLabel: "Common Mistake (Using INNER JOIN When Looking for Missing Records)",
    mistakeInput: "Find products that have ZERO orders",
    mistakeOutput: "Use LEFT JOIN orders o ON p.id = o.product_id WHERE o.id IS NULL",
    mistakeWhy: "INNER JOIN drops items with zero matches. Use LEFT JOIN + IS NULL to find unmatched items.",
  },
  {
    test: (t) => /\b(order\s+by|limit|offset|distinct)\b/.test(t),
    expectedTime: "O(n log n) / Top-K",
    expectedSpace: "Result Window",
    analogy:
      "Think of sorting student report cards from highest marks to lowest (ORDER BY DESC) and picking only the top 5 prizes (LIMIT 5).",
    brute: "Fetching all 50,000 rows and sorting them in browser memory wastes bandwidth.",
    optimal: "ORDER BY + LIMIT sends only the exact top rows you need to display.",
    mistakeLabel: "Common Mistake (Using = NULL Instead of IS NULL)",
    mistakeInput: "WHERE phone = NULL",
    mistakeOutput: "Use WHERE phone IS NULL",
    mistakeWhy: "In SQL, NULL means unknown/empty, so = NULL never matches; always write IS NULL or IS NOT NULL.",
  },
  {
    test: (t) => /\b(where|between|is\s+null|like\s+'|and\s+|or\s+)\b/.test(t) && /\b(select|from)\b/.test(t),
    expectedTime: "Single Filter Scan",
    expectedSpace: "Matching Rows Only",
    analogy:
      "Think of a college register: FROM picks the notebook (students), WHERE checks only the rows matching your condition (like branch = 'CSE' or marks >= 80), and skips everyone else.",
    brute: "Downloading the entire table and filtering inside JavaScript/Python slows down the app.",
    optimal: "WHERE filters unwanted rows inside the database before sending any data over the network.",
    mistakeLabel: "Common Mistake (Forgetting Quotes Around Text Values)",
    mistakeInput: "WHERE branch = CSE",
    mistakeOutput: "WHERE branch = 'CSE'",
    mistakeWhy: "Text values in SQL must use single quotes ('CSE'); numbers like 80 do not use quotes.",
  },
  {
    test: (t) => /\b(select\s+[\w*,\s]+\s+from|create\s+table|insert\s+into|update\s+\w+\s+set|sql)\b/.test(t),
    expectedTime: "Single Table Read",
    expectedSpace: "Selected Columns Only",
    analogy:
      "Think of a table like an Excel spreadsheet: each row is one person or item, and each column is one detail (name, branch, score). SELECT chooses which columns to show, and FROM names the sheet.",
    brute: "Using SELECT * when you only need 2 columns sends extra unused data across the network.",
    optimal: "List the exact column names you need (e.g. SELECT id, name FROM students) so queries stay fast and clear.",
    mistakeLabel: "Common Mistake (Missing Semicolon or Misspelled Column Name)",
    mistakeInput: "SELECT full_name FROM students (when column is called name)",
    mistakeOutput: "Check exact table column names first: SELECT id, name FROM students;",
    mistakeWhy: "Column names in SELECT must match the table schema exactly.",
  },

  // --- DSA & Coding Patterns ---
  {
    test: (t) => /\b(two sum|hash\s*map|hashmap|dict|dictionary|anagram|frequency|dedup|majority|unique in order)\b/.test(t),
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    analogy:
      "Imagine checking bill receipts at a counter: instead of flipping back through the whole folder for every receipt, write each price on a board as you see it so finding a matching pair takes 1 quick glance.",
    brute: "Checking every pair with two nested loops takes O(n^2), which gets too slow at 100,000 items.",
    optimal: "Storing seen values in a HashMap / dictionary finds matches in a single O(n) pass.",
    mistakeLabel: "Common Mistake (Using the Same Element Twice)",
    mistakeInput: "nums=[3, 2, 4], target=6",
    mistakeOutput: "[1, 2] (not [0, 0])",
    mistakeWhy: "Always check if the needed number is already in the map BEFORE saving the current index.",
  },
  {
    test: (t) => /\b(sliding window|longest unique|substring|subarray|contiguous|character replacement)\b/.test(t),
    expectedTime: "O(n)",
    expectedSpace: "O(k)",
    analogy:
      "Imagine sliding a two-hand frame along a row of train seats: move your right hand forward to add one person, and slide your left hand forward whenever a duplicate appears so you never recount from the start.",
    brute: "Checking every start-to-end slice from scratch takes O(n^2) steps.",
    optimal: "Moving left and right pointers forward once each finishes in a single O(n) pass.",
    mistakeLabel: "Common Mistake (Moving Left Pointer Backward)",
    mistakeInput: 's="abba"',
    mistakeOutput: '2 (slice "ab" or "ba")',
    mistakeWhy: "Always use left = max(left, lastSeen[ch] + 1) so left never jumps backward past already removed letters.",
  },
  {
    test: (t) => /\b(stack|bracket|parenthes|arraydeque|monotonic|daily temperatures|histogram|polish)\b/.test(t),
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    analogy:
      "Think of stacking plates on a kitchen counter: the last plate you place on top must be the first one you lift off. That matches how opening brackets must close in reverse order.",
    brute: "Scanning left and right repeatedly to find matching pairs takes O(n^2).",
    optimal: "Push openers onto a stack and pop when a matching closer arrives — one fast O(n) pass.",
    mistakeLabel: "Common Mistake (Popping an Empty Stack)",
    mistakeInput: 's="])"',
    mistakeOutput: "Return false safely (never crash on pop)",
    mistakeWhy: "Always check that the stack is not empty before calling pop(), and confirm it is empty at the very end.",
  },
  {
    test: (t) => /\b(binary search|rotated|peak|koko|first bad)\b/.test(t),
    expectedTime: "O(log n)",
    expectedSpace: "O(1)",
    analogy:
      "Like looking up a name in a 1,000-page directory: open straight to the middle page, drop the half where the name cannot be, and repeat. Even 1 million items take only 20 checks.",
    brute: "Checking items one by one from left to right takes O(n).",
    optimal: "Cutting the sorted range in half each step finds the answer in O(log n).",
    mistakeLabel: "Common Mistake (Infinite Loop on 2 Elements)",
    mistakeInput: "nums=[2, 4], target=4",
    mistakeOutput: "index 1",
    mistakeWhy: "Move left = mid + 1 and right = mid - 1 inside while (left <= right) so the window always shrinks.",
  },
  {
    test: (t) => /\b(dp|coin change|knapsack|climb|robber|edit distance|subsequence|word break|unique paths)\b/.test(t),
    expectedTime: "O(n * m)",
    expectedSpace: "O(n)",
    analogy:
      "Think of saving answers to small steps on sticky notes: once you already worked out the best score for step 4, read the note directly instead of doing the whole calculation all over again.",
    brute: "Repeating the exact same choices in plain recursion explodes to O(2^n) slow work.",
    optimal: "Save each solved step once in a small table so every sub-problem computes only once.",
    mistakeLabel: "Common Mistake (Wrong Starting Value for dp[0])",
    mistakeInput: "amount = 0",
    mistakeOutput: "0 coins needed",
    mistakeWhy: "Set dp[0] cleanly before looping, and fill unreachable amounts with a large number instead of 0.",
  },
  {
    test: (t) => /\b(tree|graph|bfs|dfs|island|orange|dijkstra|topological|trie|union|cluster|linked list)\b/.test(t),
    expectedTime: "O(V + E)",
    expectedSpace: "O(V)",
    analogy:
      "Imagine ripples spreading when a drop falls into water: BFS checks every neighbor 1 step away, then 2 steps away, while marking visited spots so you never walk in circles.",
    brute: "Re-visiting already checked nodes wastes time or loops forever in cycles.",
    optimal: "Keep a visited set so each node and connection is checked only once.",
    mistakeLabel: "Common Mistake (Marking Visited Too Late)",
    mistakeInput: "2x2 grid of 1s",
    mistakeOutput: "1 island (queue stays small)",
    mistakeWhy: "Mark a cell visited the instant you add it to the queue, not after popping it out.",
  },
  {
    test: (t) => /\b(heap|priorityqueue|top k|k closest|median|interval|meeting|rate limiter|reentrantlock)\b/.test(t),
    expectedTime: "O(n log k)",
    expectedSpace: "O(k)",
    analogy:
      "Think of keeping a Top-3 scoreboard card: whenever a new high score beats the lowest score on the card, swap it in. You never have to sort all 10,000 players.",
    brute: "Sorting every single item on every new arrival takes O(n^2 log n).",
    optimal: "A small heap or sorted interval scan keeps updates fast and clean.",
    mistakeLabel: "Common Mistake (Missing <= Boundary Check)",
    mistakeInput: "intervals=[[1, 4], [4, 5]]",
    mistakeOutput: "[[1, 5]] (touching edges merge)",
    mistakeWhy: "Use <= instead of < when endpoints touch, and always unlock locks inside a finally block.",
  },

  // --- Applied Web / Backend / Git / DevOps / AI Lessons ---
  {
    test: (t) => /\b(usestate|useeffect|react|hydration|ssr|virtual dom|jsx|component|props)\b/.test(t),
    expectedTime: "Instant UI Update",
    expectedSpace: "Component State",
    analogy:
      "Think of React state like a digital scoreboard at a cricket match: whenever the score variable changes via setScore, only that number updates on the screen instead of rebuilding the whole stadium.",
    brute: "Manually searching and rewriting HTML elements by hand causes mismatched screen bugs.",
    optimal: "Keep live screen data in React state so the UI always stays in sync with your data.",
    mistakeLabel: "Common Mistake (Changing State Directly Without Setter)",
    mistakeInput: "count = count + 1 instead of setCount(count + 1)",
    mistakeOutput: "Screen stays stuck showing old number",
    mistakeWhy: "Always call the setter function (like setCount) so React knows to redraw the screen.",
  },
  {
    test: (t) => /\b(http|rest|api|endpoint|fastapi|spring|@valid|400|200|201|middleware|jwt|cookie|auth|rbac)\b/.test(t),
    expectedTime: "~20-50 ms",
    expectedSpace: "Stateless Request",
    analogy:
      "Picture a restaurant waiter: the mobile screen places an order (request), the waiter checks if it is valid (validation/auth) before handing it to the kitchen (database), and brings back the meal (JSON response).",
    brute: "Letting bad or unverified inputs reach the database directly causes crashes or data leaks.",
    optimal: "Check login session and input rules at the API door and return clear status codes (400/401/200).",
    mistakeLabel: "Common Mistake (Returning HTTP 500 on Bad User Input)",
    mistakeInput: "User sends quantity = -5",
    mistakeOutput: "Return HTTP 400 with a clear error message",
    mistakeWhy: "Validate user inputs early and return 400 (client error) instead of letting the server crash with 500.",
  },
  {
    test: (t) => /\b(git|branch|merge|commit|pull request|rebase|conflict)\b/.test(t),
    expectedTime: "Clean Team History",
    expectedSpace: "Branch Isolation",
    analogy:
      "Think of a Git branch like making a safe photocopy of a project before editing: you test your new feature on your branch, and only merge it into main after checks pass so teammates are never broken.",
    brute: "Everyone editing main directly overwrites each other's files and breaks the live app.",
    optimal: "Work on feature branches, open a Pull Request, run checks, then merge cleanly.",
    mistakeLabel: "Common Mistake (Coding Directly on main Branch)",
    mistakeInput: "git push origin main with untested changes",
    mistakeOutput: "Create a feature branch first: git checkout -b fix/task",
    mistakeWhy: "Keep main always working; build and test changes on a named branch first.",
  },
  {
    test: (t) => /\b(docker|container|kubernetes|ci\/cd|rollback|cache|redis|load balancer|dns|tls)\b/.test(t),
    expectedTime: "Fast Reliable Deploy",
    expectedSpace: "Isolated Runtime",
    analogy:
      "Think of Docker like packing your whole kitchen inside a shipping container: whether it runs on your laptop or a cloud server, every tool and version inside stays identical so 'it works on my machine' problems disappear.",
    brute: "Installing packages manually on each server leads to missing library crashes in production.",
    optimal: "Package code in repeatable containers and run automated tests before every deploy.",
    mistakeLabel: "Common Mistake (Skipping Health Checks or Rollback Plan)",
    mistakeInput: "Deploy broken build with no readiness check",
    mistakeOutput: "Add a /api/health check and automated test gate before traffic switches",
    mistakeWhy: "Verify the app responds healthy before sending real user traffic to a new release.",
  },
  {
    test: (t) => /\b(xss|csrf|sql injection|sanitize|rate limit|qa|test|playwright|assertion)\b/.test(t),
    expectedTime: "Zero-Trust Guard",
    expectedSpace: "Minimal Overhead",
    analogy:
      "Think of input sanitization and automated tests like airport baggage scanning: check every incoming bag before it enters the plane, instead of trusting everything blindly.",
    brute: "Testing only by clicking around manually misses hidden security holes and edge bugs.",
    optimal: "Never concatenate raw user text into SQL/HTML, and verify edge cases automatically.",
    mistakeLabel: "Common Mistake (Joining User Text Directly Into SQL)",
    mistakeInput: "'SELECT * FROM users WHERE email = ' + userInput",
    mistakeOutput: "Use parameterized placeholders ($1 / ?)",
    mistakeWhy: "Parameterized queries keep user text treated strictly as data, stopping SQL injection.",
  },
  {
    test: (t) => /\b(variable|variables|data type|string\s+name|int\s+count)\b/.test(t),
    expectedTime: "O(1) Memory Access",
    expectedSpace: "1 Named Box",
    analogy:
      "Think of a variable like a labeled jar in a kitchen: you write a name on the sticker (like count or price) and store a value inside so you can read or update it anytime.",
    brute: "Hardcoding numbers directly in 10 places forces you to edit every line when a value changes.",
    optimal: "Store values once in clearly named variables so your code is easy to read and update.",
    mistakeLabel: "Common Mistake (Mismatching Type or Forgetting Initialization)",
    mistakeInput: "int count = \"hello\";",
    mistakeOutput: "Use matching types: int count = 5; String name = \"Aarav\";",
    mistakeWhy: "Keep numbers in int/double variables and text inside quotes for String variables.",
  },
  {
    test: (t) => /\b(rag|embedding|vector|llm|prompt|token|attention|ml|precision|recall|model)\b/.test(t),
    expectedTime: "Grounded AI Answer",
    expectedSpace: "Vector Chunks",
    analogy:
      "Think of RAG like an open-book exam instead of guessing from memory: first search the textbook for the exact matching paragraph, then ask the AI model to summarize only from those verified pages.",
    brute: "Asking a language model without context causes confident wrong answers (hallucinations).",
    optimal: "Fetch relevant verified snippets first, pass them in the prompt, and cap response size.",
    mistakeLabel: "Common Mistake (No Fallback When AI API Hits Rate Limits)",
    mistakeInput: "Free API returns 429 Too Many Requests under heavy student traffic",
    mistakeOutput: "Use cached explanations + instant built-in fallback",
    mistakeWhy: "Cache repeated topic questions and keep a reliable built-in answer ready so users never wait.",
  },
];

const DEFAULT_RULE: PatternRule = {
  test: () => true,
  expectedTime: "O(n)",
  expectedSpace: "O(1) – O(n)",
  analogy:
    "Break the problem into small steps: handle one item at a time in a clear order, track only the value you actually need, and check empty or single-item inputs first.",
  brute: "Repeating the same scan inside nested loops does extra slow work.",
  optimal: "One clean pass keeps your code easy to read and fast on large inputs.",
  mistakeLabel: "Common Mistake (Empty or 1-Item Input)",
  mistakeInput: "[] or single item",
  mistakeOutput: "Return a safe default without crashing",
  mistakeWhy: "Always check if the input is empty before accessing the first element.",
};

function selectTopicRule(text: string, isSqlHint = false): PatternRule {
  const lower = text.toLowerCase();
  for (const rule of SPECIFIC_TOPIC_RULES) {
    if (rule.test(lower)) return rule;
  }
  if (isSqlHint) {
    return SPECIFIC_TOPIC_RULES[7]!; // basic SELECT / FROM rule
  }
  return DEFAULT_RULE;
}

export function buildQuestionDeepGuide(q: InterviewBankQuestion): QuestionDeepGuide {
  const hay = `${q.title} ${q.companyPattern} ${q.prompt} ${q.starterCode}`;
  const rule = selectTopicRule(hay, q.lang === "sql");

  const constraints =
    q.lang === "sql"
      ? [
          "Standard SQLite / PostgreSQL syntax",
          "Exact column names required",
          "Handles 0 rows and NULL cleanly",
        ]
      : q.difficulty === "Easy"
        ? ["1 <= n <= 10^4", `Target Speed: ${rule.expectedTime}`, `Target Memory: ${rule.expectedSpace}`]
        : q.difficulty === "Medium"
          ? ["1 <= n <= 10^5", `Target Speed: ${rule.expectedTime}`, `Target Memory: ${rule.expectedSpace}`]
          : ["1 <= n <= 2 * 10^5", `Target Speed: ${rule.expectedTime}`, `Target Memory: ${rule.expectedSpace}`];

  const workedExamples: WorkedExampleItem[] = [];

  if (q.pythonCases && q.pythonCases.length > 0) {
    const visible = q.pythonCases.filter((c) => !c.hidden);
    const hidden = q.pythonCases.filter((c) => c.hidden);
    if (visible[0]) {
      workedExamples.push({
        label: "Example 1 · Normal Input",
        input: visible[0].argsJson,
        output: visible[0].expectedJson,
        why: cleanText(q.dryRunSteps[0] ?? q.explanation),
      });
    }
    const edgeCase = hidden[0] ?? visible[1];
    if (edgeCase) {
      workedExamples.push({
        label: "Example 2 · Edge Case",
        input: edgeCase.argsJson,
        output: edgeCase.expectedJson,
        why: cleanText(
          q.dryRunSteps[1] ?? "Checks empty, duplicate, or no-match boundary inputs cleanly."
        ),
      });
    }
  } else if (q.lang === "sql" && q.sqlCheck) {
    workedExamples.push({
      label: "Example 1 · Expected Columns & Rows",
      input: cleanText(q.sqlCheck.schemaNote ?? "products & orders tables"),
      output: `${q.sqlCheck.minRows}+ row(s) with [${q.sqlCheck.expectedCols.join(", ")}]`,
      why: cleanText(q.dryRunSteps[0] ?? q.explanation),
    });
    if (q.sqlCheck.expectedFirstRow) {
      workedExamples.push({
        label: "Example 2 · Expected First Row",
        input: `Clauses needed: ${q.sqlCheck.requiredSqlKeywords.join(", ")}`,
        output: JSON.stringify(q.sqlCheck.expectedFirstRow),
        why: cleanText(q.dryRunSteps[1] ?? "Filtering and sorting keep the top row consistent."),
      });
    }
  } else {
    workedExamples.push({
      label: "Example 1 · Normal Flow",
      input: cleanText(q.dryRunSteps[0] ?? q.realTimeContext),
      output: cleanText(q.dryRunSteps[1] ?? "Expected valid output"),
      why: cleanText(q.explanation),
    });
    workedExamples.push({
      label: "Example 2 · Edge Case Check",
      input: "Empty, duplicate, or invalid input",
      output: "Safe return value without crashing",
      why: cleanText(q.hint2),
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
    everydayAnalogy: rule.analogy,
    bruteForceVsOptimal: {
      brute: cleanText(rule.brute),
      optimal: cleanText(rule.optimal),
    },
    workedExamples: workedExamples.slice(0, 3),
  };
}

export interface LessonExampleItem {
  label: string;
  detail: string;
}

function buildTopicChecklist(fullContext: string, isSqlHint: boolean): string[] {
  const t = fullContext.toLowerCase();
  if (/\b(group\s+by|having)\b/.test(t)) {
    return [
      "SQL runs in this order: FROM -> WHERE (filters rows) -> GROUP BY (buckets) -> HAVING (filters groups) -> SELECT -> ORDER BY.",
      "Every non-aggregated column in SELECT should be listed inside GROUP BY.",
      "Never write COUNT(*) or SUM(...) inside WHERE — put group conditions in HAVING.",
    ];
  }
  if (/\b(left\s+join|inner\s+join|right\s+join|join\s+\w+\s+on)\b/.test(t)) {
    return [
      "INNER JOIN keeps only matching pairs; LEFT JOIN keeps every left-side row and fills missing right columns with NULL.",
      "To find rows with zero matches (e.g., products never ordered), filter WHERE right_table.id IS NULL after LEFT JOIN.",
      "Always qualify duplicate column names with table aliases (e.g. s.id, m.student_id) so SQL never errors on ambiguous columns.",
    ];
  }
  if (/\b(b-?tree|create\s+index|composite\s+index|explain\s+analyze|seq scan)\b/.test(t)) {
    return [
      "Leftmost Prefix Rule: INDEX(user_id, status) speeds up WHERE user_id = 1 AND status = 'paid', NOT status = 'paid' alone.",
      "Put equality columns (=) first in a composite index before range columns (>, <, BETWEEN).",
      "Indexes make reads very fast (O(log n)) while adding a tiny overhead to INSERT/UPDATE writes — index columns used in WHERE and JOIN.",
    ];
  }
  if (/\b(select|from|where|order\s+by|limit|insert|update|sql)\b/.test(t) || isSqlHint) {
    return [
      "Text values always need single quotes ('CSE'); numbers like 85 or 100 do not use quotes.",
      "Missing or empty values are NULL: always check with IS NULL or IS NOT NULL (never write = NULL).",
      "Select exact needed columns instead of SELECT *, and add LIMIT when displaying top rows or tables.",
    ];
  }
  if (/\b(binary search|rotated|peak)\b/.test(t)) {
    return [
      "Array or answer space MUST be sorted or monotonic before using Binary Search.",
      "Compute mid = left + Math.floor((right - left) / 2) to prevent 32-bit integer overflow in Java/C++.",
      "Always move left = mid + 1 or right = mid - 1 inside while (left <= right) so 2-element ranges never loop forever.",
    ];
  }
  if (/\b(two sum|hash\s*map|hashmap|dict|anagram|frequency)\b/.test(t)) {
    return [
      "Check if the complement (target - x) is already in the map BEFORE saving the current index so one index is never reused twice.",
      "Handle duplicate keys and negative numbers naturally by keeping full values/counts as keys.",
      "Dictionary/HashMap average lookup is O(1), turning slow O(n^2) pairs into a single O(n) scan.",
    ];
  }
  if (/\b(sliding window|two pointer|substring|subarray|contiguous)\b/.test(t)) {
    return [
      "Advance left with Math.max(left, lastSeen + 1) so the left edge never steps backward on duplicates.",
      "Handle empty arrays/strings first and initialize window best safely before entering the loop.",
      "Both pointers only move forward across the array once, keeping total time O(n).",
    ];
  }
  if (/\b(usestate|useeffect|react|component|props|hydration)\b/.test(t)) {
    return [
      "Never update React state variables directly — always pass a new value/array/object to the setter function.",
      "Keep all React Hooks (useState, useEffect, useMemo) above any early `if (...) return null;` checks so hook order stays fixed.",
      "Clean up timers/listeners inside `useEffect` return functions to avoid stale updates or memory leaks.",
    ];
  }
  if (/\b(http|rest|api|jwt|auth|400|401|validation|idempoten)\b/.test(t)) {
    return [
      "Validate inputs on the server first and return HTTP 400/422 instead of trusting frontend checks or crashing with 500.",
      "Always check session/user ownership before reading or editing records (HTTP 401 unauthenticated, 403 forbidden).",
      "Use idempotency keys or atomic database constraints on payments/orders so double clicks never create duplicate charges.",
    ];
  }
  return [
    "Trace normal inputs AND boundary cases first: empty input ([] / ''), single item, 0, and negative values.",
    "Track why each step changes state and verify time/memory stays efficient on large inputs (100,000+ items).",
    "Avoid mutating shared inputs unexpectedly when callers expect clean predictable output.",
  ];
}

/**
 * Builds topic-matched everyday examples, core rules checklist, and mistake checks
 * dynamically from the active lesson title, explanation, code/SQL snippet, and live step output.
 */
export function buildLessonMultiExamples(
  searchSource: string,
  primaryOutput?: string,
  lessonTitle?: string
): { analogy: string; examples: LessonExampleItem[]; mistake: string; checklist: string[] } {
  const fullContext = cleanText(`${lessonTitle ?? ""} ${searchSource}`);
  const isSqlHint = /\b(select\s+|from\s+|sql|table|rows|query)\b/i.test(fullContext);
  const chosen = selectTopicRule(fullContext, isSqlHint);
  const checklist = buildTopicChecklist(fullContext, isSqlHint);

  const examples: LessonExampleItem[] = [];
  if (primaryOutput) {
    examples.push({ label: "Live Step Output", detail: cleanText(primaryOutput) });
  }
  examples.push({
    label: lessonTitle ? `Everyday Example · ${cleanText(lessonTitle)}` : "Everyday Example",
    detail: chosen.analogy,
  });
  examples.push({
    label: "Core Rule & Best Practice",
    detail: `${chosen.optimal} (${chosen.expectedTime} · ${chosen.expectedSpace})`,
  });

  return {
    analogy: chosen.analogy,
    examples: examples.slice(0, 3),
    mistake: `${chosen.mistakeInput} -> ${chosen.mistakeOutput}. ${chosen.mistakeWhy}`,
    checklist,
  };
}

export interface WorkTaskGuide {
  whyCompanyNeedsIt: string;
  stepsToComplete: string[];
  checkBeforeSubmit: string;
}

const ROLE_WHY_MAP: Record<string, string> = {
  ba: "Companies lose time and money when developers build the wrong rules. Clear business rules prevent bugs before coding starts.",
  po: "Engineering teams rely on clear stories and acceptance rules so every developer and tester builds the exact same goal.",
  ui_ux: "Clean, predictable screens stop user confusion, accidental double-clicks, and lost sales on mobile phones.",
  designer: "Agreed API contracts and data schemas stop frontend and backend teams from breaking each other's code.",
  data_eng: "Databases power every screen. Good table rules and fast indexes stop slow pages and broken numbers.",
  frontend: "Users judge the product by what happens on screen — clear loading locks, clean errors, and mobile fit.",
  backend: "Server code protects money and user data by validating every input, handling concurrency, and blocking invalid actions.",
  manual_qa: "Finding edge-case bugs (zero, empty, double-click, bad input) before release protects real customers from crashes.",
  auto_qa: "Automated end-to-end checks guarantee old features stay working every time new code is deployed.",
  test_lead: "Final quality sign-off catches risky gaps across teams before releasing to live users.",
  security: "Security checks prevent attackers from stealing accounts, bypassing checks, or crashing APIs.",
  devops: "Safe build pipelines, health checks, and rollback plans keep the live site online during updates.",
  prod_ops: "Live log monitoring and quick root-cause fixes stop small errors from becoming big outages.",
  scrum_master: "Tracking blockers and keeping handoffs smooth helps the entire engineering team ship on schedule.",
};

/**
 * Generates clear everyday IT task context + step-by-step guide so any student
 * understands how to finish their real-company sprint ticket cleanly.
 */
export function buildWorkTaskGuide(input: {
  roleId: string;
  projectName: string;
  taskTitle: string;
  summary: string;
  bullets: string[];
}): WorkTaskGuide {
  const why =
    ROLE_WHY_MAP[input.roleId] ??
    "Real software teams rely on clear specs, edge-case checks, and proof before shipping changes.";
  const bulletSteps = input.bullets.slice(0, 3).map((b, i) => `Step ${i + 1}: ${cleanText(b)}`);
  const stepsToComplete =
    bulletSteps.length >= 2
      ? bulletSteps
      : [
          `Step 1: Read the goal for "${cleanText(input.taskTitle)}" in ${cleanText(input.projectName)}.`,
          "Step 2: Cover normal input plus edge cases (empty input, 0, negative, or duplicate click).",
          "Step 3: Review your work against the checklist and click Submit Work.",
        ];
  return {
    whyCompanyNeedsIt: why,
    stepsToComplete,
    checkBeforeSubmit: "Make sure you covered invalid inputs (0 / empty / error case) and verified your output.",
  };
}

export interface SymbolExplanation {
  token: string;
  meaning: string;
}

export interface InteractiveTryCase {
  id: "normal" | "empty" | "mistake";
  label: string;
  sampleInput: string;
  sampleOutput: string;
  explanation: string;
}

export interface LessonQuickCheck {
  question: string;
  options: [string, string];
  correctIdx: 0 | 1;
  explanation: string;
}

export interface ZeroKnowledgeLessonPack {
  symbols: SymbolExplanation[];
  tryCases: InteractiveTryCase[];
  quickCheck: LessonQuickCheck;
}

const SYMBOL_GUIDE_RULES: Array<{ test: RegExp; token: string; meaning: string }> = [
  { test: /\bSELECT\b/i, token: "SELECT", meaning: "Picks which columns you want to display in the result." },
  { test: /\*/i, token: "* (Star)", meaning: "Means 'ALL columns' instead of listing each column name." },
  { test: /\bFROM\b/i, token: "FROM", meaning: "Names the table/sheet where your data lives." },
  { test: /\bWHERE\b/i, token: "WHERE", meaning: "Filter rule: keeps only rows matching your condition." },
  { test: /\bJOIN\b/i, token: "JOIN", meaning: "Connects rows from two tables using a matching ID." },
  { test: /\bGROUP\s+BY\b/i, token: "GROUP BY", meaning: "Groups identical rows into buckets before counting/summing." },
  { test: /\bHAVING\b/i, token: "HAVING", meaning: "Filters those grouped buckets after counting/summing." },
  { test: /\bIS\s+NULL\b/i, token: "IS NULL", meaning: "Checks for empty/missing cells (never use = NULL)." },
  { test: /;/, token: "; (Semicolon)", meaning: "Marks the end of one statement cleanly." },
  { test: /=>|->/, token: "-> / =>", meaning: "Shows flow: takes input on the left and produces output on the right." },
  { test: /\{\}|\{\s*[^}]+\}/, token: "{ }", meaning: "Wraps a block of steps or a key-value map/dictionary." },
  { test: /\[\s*[^\]]*\]/, token: "[ ]", meaning: "Represents a list/array of items or looks up an index position." },
  { test: /\([^)]*\)/, token: "( )", meaning: "Holds inputs passed into a function, rule, or query helper." },
  { test: /==|===/, token: "== / ===", meaning: "Compares two values to ask 'are they equal?' (returns true/false)." },
  { test: /(^|[^=!<>])=([^=]|$)/, token: "=", meaning: "Stores the right-hand value into the left-hand name (or checks equality in SQL)." },
  { test: /\bfor\s*\(|\bfor\s+\w+\s+in\b/i, token: "for loop", meaning: "Repeats the steps inside once for every single item." },
  { test: /\bif\s*\(|\bif\s+[^:]+:/i, token: "if", meaning: "Makes a yes/no decision: only runs the block if the rule is true." },
];

/**
 * Generates symbol translations, 3 interactive 'What Happens If...?' cases,
 * and a 10-second sanity check question tailored to any topic for total beginners.
 */
export function buildZeroKnowledgeLessonPack(
  searchSource: string,
  lessonTitle?: string,
  primaryOutput?: string
): ZeroKnowledgeLessonPack {
  const fullContext = cleanText(`${lessonTitle ?? ""} ${searchSource}`);
  const isSqlHint = /\b(select\s+|from\s+|sql|table|rows|query)\b/i.test(fullContext);
  const chosen = selectTopicRule(fullContext, isSqlHint);

  const symbols: SymbolExplanation[] = [];
  for (const rule of SYMBOL_GUIDE_RULES) {
    if (rule.test.test(fullContext)) {
      symbols.push({ token: rule.token, meaning: rule.meaning });
      if (symbols.length >= 4) break;
    }
  }
  if (symbols.length === 0) {
    symbols.push(
      { token: "Input -> Step -> Output", meaning: "Every program reads input, runs one clear step at a time, and returns clean output." },
      { token: "Rule Check", meaning: "Stops zero, empty, or wrong values safely before bad data is saved." }
    );
  }

  const tryCases: InteractiveTryCase[] = isSqlHint
    ? [
        {
          id: "normal",
          label: "1. Normal Data",
          sampleInput: "Table has matching rows (e.g., 4 valid records)",
          sampleOutput: cleanText(primaryOutput || "Returns matching rows accurately"),
          explanation: chosen.optimal,
        },
        {
          id: "empty",
          label: "2. Zero / Missing (NULL)",
          sampleInput: "No matching rows OR missing cell value (NULL)",
          sampleOutput: "Returns 0 rows safely (no crash); check with IS NULL if needed",
          explanation: "Missing cells are NULL in SQL. Writing IS NULL keeps your filter safe when data is empty.",
        },
        {
          id: "mistake",
          label: "3. Common Trap",
          sampleInput: cleanText(chosen.mistakeInput),
          sampleOutput: cleanText(chosen.mistakeOutput),
          explanation: chosen.mistakeWhy,
        },
      ]
    : [
        {
          id: "normal",
          label: "1. Normal Input",
          sampleInput: "Valid non-empty input inside expected rules",
          sampleOutput: cleanText(primaryOutput || chosen.optimal),
          explanation: chosen.analogy,
        },
        {
          id: "empty",
          label: "2. Empty / 0 Input",
          sampleInput: "Input is 0, empty list [], or blank text ''",
          sampleOutput: "Returns safe default / HTTP 400 validation message (never crashes)",
          explanation: "Always check empty or 0 inputs on the very first line before computing.",
        },
        {
          id: "mistake",
          label: "3. Common Trap",
          sampleInput: cleanText(chosen.mistakeInput),
          sampleOutput: cleanText(chosen.mistakeOutput),
          explanation: chosen.mistakeWhy,
        },
      ];

  let quickCheck: LessonQuickCheck = {
    question: "Before running the main calculation, what should clean code check first?",
    options: [
      "Check empty, 0, or invalid inputs so it fails safely",
      "Skip checks and hope the user never enters empty values",
    ],
    correctIdx: 0,
    explanation: "Checking edge cases (empty / 0 / invalid input) first prevents unexpected crashes and wrong answers.",
  };

  if (/\b(group\s+by|having)\b/i.test(fullContext)) {
    quickCheck = {
      question: "You want only customers with total orders > 2. Which clause filters COUNT(*) > 2?",
      options: [
        "HAVING COUNT(*) > 2 (after GROUP BY)",
        "WHERE COUNT(*) > 2 (before GROUP BY)",
      ],
      correctIdx: 0,
      explanation: "WHERE filters individual rows first; HAVING filters bucket counts after GROUP BY.",
    };
  } else if (/\b(left\s+join|inner\s+join|join)\b/i.test(fullContext)) {
    quickCheck = {
      question: "You want EVERY student row shown, even if they have 0 exam records. Which JOIN keeps them?",
      options: [
        "LEFT JOIN (keeps unmatched left rows with NULL)",
        "INNER JOIN (drops rows without matches)",
      ],
      correctIdx: 0,
      explanation: "LEFT JOIN always preserves all rows from the left table, filling missing right cells with NULL.",
    };
  } else if (/\b(where|is\s+null)\b/i.test(fullContext) || isSqlHint) {
    quickCheck = {
      question: "In SQL, how do you safely find rows where the phone column is empty?",
      options: [
        "WHERE phone IS NULL",
        "WHERE phone = NULL",
      ],
      correctIdx: 0,
      explanation: "NULL means unknown/missing, so = NULL never returns true — always write IS NULL.",
    };
  } else if (/\b(hashmap|hash map|dictionary|dict|two sum)\b/i.test(fullContext)) {
    quickCheck = {
      question: "Why does a HashMap / Dictionary find a key faster than scanning a list?",
      options: [
        "It jumps directly by key in O(1) like a dictionary index",
        "It sorts the entire list from scratch on every search",
      ],
      correctIdx: 0,
      explanation: "A HashMap computes where each key lives directly, avoiding slow nested loops.",
    };
  } else if (/\b(http|rest|api|400|401|validation|idempoten)\b/i.test(fullContext)) {
    quickCheck = {
      question: "If a buyer submits quantity = -2, what status should the backend return?",
      options: [
        "HTTP 400 Bad Request with a clear error message",
        "HTTP 500 Internal Server Crash",
      ],
      correctIdx: 0,
      explanation: "Bad user input must be rejected cleanly with HTTP 400 validation errors instead of saving bad rows.",
    };
  }

  return { symbols, tryCases, quickCheck };
}

