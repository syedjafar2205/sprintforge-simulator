export interface PlainEnglishTerm {
  id: string;
  term: string;
  matchWords: string[];
  simpleMeaning: string;
  everydayExample: string;
}

export const PLAIN_ENGLISH_GLOSSARY: PlainEnglishTerm[] = [
  {
    id: "api-route",
    term: "API Route / Endpoint",
    matchWords: ["endpoint", "route", "@app.", "rest", "api"],
    simpleMeaning: "A specific server URL (like a shop service window) that accepts a request and sends back clean data.",
    everydayExample: "When your browser asks GET /products/p1, the backend finds product p1 and hands back JSON details.",
  },
  {
    id: "http-400",
    term: "HTTP 400 / 422 (Bad Input)",
    matchWords: ["400", "422", "validation", "pydantic", "zod", "bad request"],
    simpleMeaning: "The server politely rejecting broken user input (like negative price or empty email) before touching the database.",
    everydayExample: "Like a train booking counter saying 'Enter a valid passenger age >= 1' before printing a ticket.",
  },
  {
    id: "http-404",
    term: "HTTP 404 (Not Found)",
    matchWords: ["404", "not found", "missing"],
    simpleMeaning: "The requested item ID does not exist in the database, so the server stops cleanly instead of crashing.",
    everydayExample: "Asking for Roll #999 in a 50-student class register.",
  },
  {
    id: "idempotency",
    term: "Idempotency Key",
    matchWords: ["idempoten", "double", "retry", "duplicate charge"],
    simpleMeaning: "A unique receipt stamp ensuring clicking Pay 3 times on slow internet only deducts money ONCE.",
    everydayExample: "Like an elevator button: pressing Floor 5 three times still takes you to Floor 5 once cleanly.",
  },
  {
    id: "race-condition",
    term: "Race Condition & Locking",
    matchWords: ["race", "concurrent", "oversell", "lock", "atomic", "reentrantlock"],
    simpleMeaning: "When two people grab the last seat at the same millisecond and both think they won—fixed by updating safely in one atomic step.",
    everydayExample: "Two friends buying the final movie ticket unless the booking sheet locks the seat while updating.",
  },
  {
    id: "sql-index",
    term: "Database Index (B-Tree)",
    matchWords: ["index", "b-tree", "seq scan", "explain", "latency"],
    simpleMeaning: "A sorted lookup table inside PostgreSQL that jumps straight to a matching row in 1ms instead of scanning millions of rows.",
    everydayExample: "Using the alphabetical index at the back of a textbook instead of flipping every single page.",
  },
  {
    id: "sql-join",
    term: "INNER JOIN vs LEFT JOIN",
    matchWords: ["join", "left join", "inner join", "is null"],
    simpleMeaning: "Combining two related tables (like Orders + Products). LEFT JOIN keeps items even if they have zero orders yet.",
    everydayExample: "Attendance sheet: LEFT JOIN keeps every enrolled student even if they have 0 lab submissions so far.",
  },
  {
    id: "acid-tx",
    term: "ACID Transaction",
    matchWords: ["transaction", "acid", "rollback", "commit", "@transactional"],
    simpleMeaning: "All-or-nothing rule: either every database change succeeds together, or everything rolls back safely.",
    everydayExample: "UPI transfer: never deduct Rs 500 from your bank unless Rs 500 is also credited to the shopkeeper.",
  },
  {
    id: "paise",
    term: "Integer Paise (Minor Units)",
    matchWords: ["paise", "cents", "integer", "float"],
    simpleMeaning: "Storing money as whole rupees × 100 integers (e.g. ₹199.50 -> 19950) so decimals never lose 1 rupee by rounding error.",
    everydayExample: "Counting coins in total paise (100, 250) instead of messy decimal fractions like 0.1 + 0.2.",
  },
  {
    id: "schema-migration",
    term: "Schema & Migration",
    matchWords: ["schema", "migration", "create table", "ddl", "foreign key"],
    simpleMeaning: "The blueprint of database tables, column rules, and links between tables (like Student linked to Group).",
    everydayExample: "Designing neat Excel column headers and rules before anyone starts typing rows in.",
  },
  {
    id: "idor-security",
    term: "IDOR / Access Scoping (OWASP)",
    matchWords: ["idor", "owasp", "xss", "csrf", "rbac", "sanitize", "auth"],
    simpleMeaning: "Checking on the server that the logged-in user actually owns the data they requested, blocking sneaky URL tampering.",
    everydayExample: "Changing /marks?student=101 to 102 should be blocked unless you are Student 102 or the teacher.",
  },
  {
    id: "cache-redis",
    term: "Caching & TTL (Redis)",
    matchWords: ["cache", "redis", "ttl", "hit", "miss"],
    simpleMeaning: "Keeping frequently asked answers in fast temporary memory for a short timer (TTL) so the database stays fast.",
    everydayExample: "Keeping the top 10 books on the front desk for quick handout instead of walking to the back storeroom each time.",
  },
  {
    id: "async-loop",
    term: "Async / Non-Blocking",
    matchWords: ["async", "await", "asyncio", "httpx", "completablefuture", "promise"],
    simpleMeaning: "Not freezing the whole worker while waiting on slow internet/DB replies—handling other users during the wait.",
    everydayExample: "A chef chopping vegetables while the kettle boils instead of staring silently at the stove.",
  },
  {
    id: "git-pr-ci",
    term: "Pull Request (PR) & CI Checks",
    matchWords: ["pr", "pull request", "ci", "branch", "merge", "playwright", "vitest"],
    simpleMeaning: "Submitting your code changes for a teammate's review and automatic test checks before adding them to the main product.",
    everydayExample: "Proofreading and running spellcheck before publishing a newspaper article to all readers.",
  },
  {
    id: "rag-llm",
    term: "RAG & Embeddings (AI)",
    matchWords: ["rag", "embedding", "chunk", "vector", "llm", "prompt", "hallucinat"],
    simpleMeaning: "Looking up real trusted handbook pages first and giving ONLY those facts to the AI so it doesn't invent fake answers.",
    everydayExample: "An open-book exam where you check the exact textbook paragraph before writing your answer.",
  },
  {
    id: "sprint-role",
    term: "Agile Sprint & User Story",
    matchWords: ["sprint", "story", "acceptance criteria", "brd", "standup", "retro", "backlog"],
    simpleMeaning: "A focused 5-day sprint where Product writes clear rules, Dev builds features, QA tests edge cases, and DevOps ships.",
    everydayExample: "Planning 1 focused milestone cleanly—write outline, build, test, and ship together with teammates.",
  },
  {
    id: "sentry-sre",
    term: "Observability & Stack Trace (Bug Monitor)",
    matchWords: ["bug monitor", "5xx", "500", "stack trace", "p95", "p99", "rollback", "sigterm"],
    simpleMeaning: "Live health alarm showing the exact failing file and line when real users hit a crash, plus safely switching back if an update breaks.",
    everydayExample: "A car dashboard warning light pointing directly to which tire is flat.",
  },
  {
    id: "openapi",
    term: "OpenAPI Contract",
    matchWords: ["openapi", "contract"],
    simpleMeaning: "A shared menu card agreed between Frontend and Backend listing exact URL paths, inputs, and outputs.",
    everydayExample: "Ordering from a fixed restaurant menu so the kitchen never receives unexpected dish names.",
  },
];

/**
 * Picks up to `maxItems` plain-English glossary cards matching words found
 * inside the current screen text so beginners understand scary jargon right away.
 */
export function extractMatchingTerms(
  text: string,
  maxItems = 4
): PlainEnglishTerm[] {
  const hits: PlainEnglishTerm[] = [];
  for (const entry of PLAIN_ENGLISH_GLOSSARY) {
    const matched = entry.matchWords.some((w) => {
      const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = /^[a-z0-9_/\-\s]+$/i.test(w)
        ? new RegExp(`\\b${escaped}\\b`, "i")
        : new RegExp(escaped, "i");
      return re.test(text);
    });
    if (matched) {
      hits.push(entry);
      if (hits.length >= maxItems) break;
    }
  }
  return hits;
}

/**
 * Translates common starter code lines (Python, SQL, JavaScript, Java, DevOps)
 * into simple everyday human sentences so a beginner knows what every line does.
 */
export function explainCodeLineInSimpleWords(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return "Blank spacing line to keep code easy to read.";
  const isJsPrivateField = /^#[A-Za-z_$][\w$]*\s*(?:=|;|\()/.test(trimmed);
  const isPrefixDecrement = /^--[A-Za-z_$][\w$.\[\]]*\s*;?$/.test(trimmed);
  if (
    trimmed.startsWith("//") ||
    (trimmed.startsWith("#") && !isJsPrivateField) ||
    (trimmed.startsWith("--") && !isPrefixDecrement)
  ) {
    return `Note for humans (${trimmed.replace(/^[#/\-\s]+/, "")}) — ignored by the computer.`;
  }
  if (/^def\s+(\w+)/.test(trimmed)) {
    const fn = trimmed.match(/^def\s+(\w+)/)?.[1] ?? "helper";
    return `Creates a reusable step-by-step recipe called \`${fn}\` so you can run it whenever needed.`;
  }
  if (/^async\s+def\s+(\w+)/.test(trimmed)) {
    const fn = trimmed.match(/^async\s+def\s+(\w+)/)?.[1] ?? "task";
    return `Creates a non-blocking task \`${fn}\` that lets other work run while waiting on network/DB.`;
  }
  if (/^function\s+(\w+)/.test(trimmed) || /^export\s+(?:async\s+)?function\s+(\w+)/.test(trimmed)) {
    const fn = trimmed.match(/function\s+(\w+)/)?.[1] ?? "helper";
    return `Defines a named JavaScript/TypeScript function \`${fn}\` to process data cleanly.`;
  }
  if (/if\s+.*\b(not in|<=|==\s*null|==\s*None|<=\s*0|!\w+|isEmpty)/.test(trimmed)) {
    return `Safety guard: checks early if input is missing, zero, or invalid BEFORE bad data causes a crash.`;
  }
  if (/^return\s+.*(404|400|409|422|error|false|-1)/i.test(trimmed)) {
    return `Stops early on invalid/missing input and hands back a clear failure result or status code.`;
  }
  if (/^return\s+/i.test(trimmed)) {
    return `Hands back the finished, clean answer from the function to whoever called it.`;
  }
  if (/^(print|console\.log|System\.out\.println)\(/.test(trimmed)) {
    return `Prints the answer on your screen so you can check that your code really worked.`;
  }
  if (/^SELECT\b/i.test(trimmed)) {
    if (/\bLEFT\s+JOIN\b/i.test(trimmed)) {
      return `Asks the database to show EVERY row from the first table, plus matching rows from the second (if any).`;
    }
    if (/\bJOIN\b/i.test(trimmed)) {
      return `Combines matching rows from two related tables together in one result.`;
    }
    if (/\bGROUP\s+BY\b/i.test(trimmed)) {
      return `Buckets matching rows into groups (like sales per user or category) and summarizes totals.`;
    }
    return `Asks the database cleanly for ONLY the specific columns and rows matching your filter.`;
  }
  if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(trimmed)) {
    return `Builds a fast sorted lookup index on the table so future searches run in ~1ms instead of scanning every row.`;
  }
  if (/^CREATE\s+TABLE\b/i.test(trimmed)) {
    return `Defines a new database table with strict column names and data types.`;
  }
  if (/^(INSERT\s+INTO|UPDATE\s+|DELETE\s+FROM)\b/i.test(trimmed)) {
    return `Safely writes, updates, or cleans rows inside the database table.`;
  }
  if (/^@(?:app\.|PostMapping|GetMapping|Transactional|Valid)/i.test(trimmed)) {
    return `Framework label that automatically wires web URLs, validation rules, or database safety around this function.`;
  }
  if (/\bfor\b.*\bin\b|\bfor\s*\(/.test(trimmed)) {
    return `Repeats through every item one by one cleanly from start to end.`;
  }
  if (/^(import|from)\b/.test(trimmed)) {
    return `Brings in a trusted built-in tool/library so you don't have to reinvent it from scratch.`;
  }
  return `Runs this exact step in sequence and passes its result cleanly into the next line.`;
}
