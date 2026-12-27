import { VISUAL_TRACK_CATALOG } from "./visual-syllabus/catalog";
import type {
  CameraMode,
  InterviewDifficulty,
  VideoPromptRecord,
} from "./camera-types";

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
  // ---- ESSENTIAL FRESHER BEGINNER TECHNICAL QUESTIONS (Java, SQL, Python, JS/React, Core CS, Backend) ----
  {
    id: "tech-java-oops-01",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "Can you name the 4 main pillars of OOPs in Java and explain any two of them in simple words with an example?",
    expectedConcepts: ["encapsulation", "inheritance", "polymorphism", "abstraction", "example"],
    modelAnswer30s:
      "The 4 pillars of OOPs are Encapsulation, Inheritance, Polymorphism, and Abstraction. Encapsulation keeps data private inside a class and exposes it safely through methods, like a bank balance. Inheritance lets a child class reuse features from a parent class, like Dog extending Animal.",
    linkedTrackId: "core_cs",
    linkedLessonSlug: "cs-15-composition-over-inheritance",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-string-02",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "In Java, why is String called immutable? And when should you use StringBuilder instead of String?",
    expectedConcepts: ["cannot change", "new object", "memory", "loop", "stringbuilder", "mutable"],
    modelAnswer30s:
      "String is immutable in Java because once created, its value cannot change—every modification creates a new String object in memory. This helps security and caching. When joining many strings inside a loop, use StringBuilder because it updates the same object in place and is much faster.",
    linkedTrackId: "java",
    linkedLessonSlug: "java-strings",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-arraylist-03",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "What is the simple difference between an Array and an ArrayList in Java? When would you pick each one?",
    expectedConcepts: ["fixed size", "dynamic size", "generics", "primitive", "wrapper", "faster"],
    modelAnswer30s:
      "An Array has a fixed size and can store both primitive types like int and objects, so it is fast when you know the exact count. An ArrayList grows or shrinks automatically, stores objects only (like Integer), and gives handy methods like add() and remove().",
    linkedTrackId: "java",
    linkedLessonSlug: "java-collections",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-exception-04",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "How do try, catch, and finally work in Java? Does the finally block run even if there is an error?",
    expectedConcepts: ["try", "catch", "finally", "always runs", "cleanup", "exception"],
    modelAnswer30s:
      "You put risky code inside try, handle errors inside catch, and put cleanup code like closing files or database connections inside finally. Yes, finally runs whether an exception happens or not, unless the JVM shuts down abruptly.",
    linkedTrackId: "java",
    linkedLessonSlug: "java-exceptions",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-overload-05",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "What is the difference between method overloading and method overriding in Java? Give one quick example.",
    expectedConcepts: ["overloading", "same class", "different parameters", "overriding", "child class", "runtime"],
    modelAnswer30s:
      "Method overloading happens in the same class when two methods share a name but take different parameters, like add(int, int) and add(double, double). Method overriding happens in a child class redefining a parent method with the same signature to change behavior at runtime.",
    linkedTrackId: "java",
    linkedLessonSlug: "java-oop-equals",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-pk-fk-05",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "beginner",
    promptText:
      "In SQL, what is the difference between a PRIMARY KEY and a FOREIGN KEY? Can a PRIMARY KEY be empty or repeated?",
    expectedConcepts: ["unique", "not null", "link tables", "reference", "duplicate"],
    modelAnswer30s:
      "A PRIMARY KEY uniquely identifies every row in a table—it can never be NULL (empty) and never repeat. A FOREIGN KEY is a column in another table that links back to that primary key to connect tables together, like orders linking to users.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-keys",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-where-having-06",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "beginner",
    promptText:
      "What is the difference between WHERE and HAVING in SQL? Give one simple example.",
    expectedConcepts: ["before group by", "after group by", "rows", "aggregate", "count", "sum"],
    modelAnswer30s:
      "WHERE filters individual rows BEFORE grouping, while HAVING filters groups AFTER GROUP BY using functions like COUNT() or SUM(). For example, WHERE status='paid' picks paid orders first, and HAVING COUNT(*) > 3 keeps customers with more than 3 orders.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-group-by",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-core-stack-heap-07",
    mode: "tech_interview",
    domain: "core_cs",
    difficulty: "beginner",
    promptText:
      "In simple words, what is the difference between Stack memory and Heap memory when a program runs?",
    expectedConcepts: ["method calls", "local variables", "objects", "garbage collection", "lifo"],
    modelAnswer30s:
      "Stack memory stores method calls and local variables in LIFO order—it is very fast and clears automatically when a method finishes. Heap memory stores objects shared across methods and is cleaned later by Garbage Collection.",
    linkedTrackId: "core_cs",
    linkedLessonSlug: "os-memory",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-core-get-post-08",
    mode: "tech_interview",
    domain: "backend",
    difficulty: "beginner",
    promptText:
      "What is the difference between an HTTP GET request and a POST request? Which one should you use for login or signup?",
    expectedConcepts: ["read data", "send data", "url", "body", "security", "post"],
    modelAnswer30s:
      "GET fetches data and puts parameters in the URL, which can appear in browser history and server logs. POST sends data inside the request body. Always use POST over HTTPS for login or signup so passwords stay out of URLs.",
    linkedTrackId: "backend",
    linkedLessonSlug: "http-methods",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-basics-01",
    mode: "tech_interview",
    domain: "python",
    difficulty: "beginner",
    promptText:
      "In Python, what is the difference between a list and a tuple? When would you use a tuple instead of a list?",
    expectedConcepts: ["mutable", "immutable", "square brackets", "parentheses", "fixed data"],
    modelAnswer30s:
      "A list uses square brackets and is mutable, so you can add, remove, or edit items. A tuple uses parentheses and is immutable, so it cannot change after creation. Use a tuple for fixed data like coordinates or database records that should stay safe from accidental edits.",
    linkedTrackId: "python",
    linkedLessonSlug: "py-05-functions-errors",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-dict-02",
    mode: "tech_interview",
    domain: "python",
    difficulty: "beginner",
    promptText:
      "How does a Python dictionary store data, and why is looking up a key with dict.get() safer than dict[key]?",
    expectedConcepts: ["key value", "hash", "fast lookup", "keyerror", "default value"],
    modelAnswer30s:
      "A dictionary stores key-value pairs using hashing, so looking up a key is O(1) on average. If a key is missing, dict[key] crashes with a KeyError, while dict.get(key, default) safely returns None or your fallback value instead.",
    linkedTrackId: "python",
    linkedLessonSlug: "py-05-functions-errors",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-js-varletconst-01",
    mode: "tech_interview",
    domain: "js_react",
    difficulty: "beginner",
    promptText:
      "In JavaScript, what is the difference between var, let, and const? Which one should you use by default?",
    expectedConcepts: ["block scope", "function scope", "reassign", "const", "hoisting"],
    modelAnswer30s:
      "var is function-scoped and allows re-declaring, which causes bugs. let and const are block-scoped. Use const by default so references cannot be accidentally reassigned, and switch to let only when you know a variable's value must change, like a loop counter.",
    linkedTrackId: "js_react",
    linkedLessonSlug: "react-state-flow",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-react-props-state-02",
    mode: "tech_interview",
    domain: "js_react",
    difficulty: "beginner",
    promptText:
      "In React, what is the simple difference between props and state? Give one everyday example.",
    expectedConcepts: ["parent to child", "read only", "internal", "changes over time", "re-render"],
    modelAnswer30s:
      "Props are inputs passed from a parent component to a child and are read-only inside the child, like a product card's title. State is data owned and updated inside a component itself, like a counter or form input. Whenever state or props change, React re-renders the UI.",
    linkedTrackId: "js_react",
    linkedLessonSlug: "react-state-flow",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-delete-trunc-07",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "beginner",
    promptText:
      "What is the difference between DELETE, TRUNCATE, and DROP in SQL?",
    expectedConcepts: ["delete rows", "where clause", "truncate all", "drop table", "rollback"],
    modelAnswer30s:
      "DELETE removes selected rows using a WHERE clause and can be rolled back. TRUNCATE quickly clears every row in a table while keeping the table structure intact. DROP removes both the rows and the entire table definition from the database.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-keys",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-backend-status-01",
    mode: "tech_interview",
    domain: "backend",
    difficulty: "beginner",
    promptText:
      "What do HTTP status codes 200, 201, 400, 401, 404, and 500 mean in a REST API?",
    expectedConcepts: ["200 ok", "201 created", "400 bad request", "401 unauthorized", "404 not found", "500 server error"],
    modelAnswer30s:
      "200 means OK and 201 means a new resource was created. 400 means bad client input, 401 means the user is not logged in, and 404 means the resource was not found. 500 means an unexpected error happened on the server.",
    linkedTrackId: "backend",
    linkedLessonSlug: "http-methods",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },

  // ---- TECHNICAL ROUND (Placement-Ready & Scenario Questions) ----
  {
    id: "tech-dbms-acid-01",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "placement_ready",
    promptText:
      "Suppose two users click 'Buy Now' at the exact same millisecond on the last item in stock. How would you prevent overselling in SQL/DBMS?",
    expectedConcepts: ["transaction", "lock", "isolation", "atomic", "constraint", "rollback"],
    modelAnswer30s:
      "Wrap the checkout in a database transaction and use an atomic update like UPDATE items SET stock = stock - 1 WHERE id = ? AND stock > 0, or lock the row with SELECT FOR UPDATE. Adding a CHECK (stock >= 0) constraint also protects you from negative inventory.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-transactions",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-index-02",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "placement_ready",
    promptText:
      "An orders table has 5 million rows and searching by user_id and created_at is slow. How would you speed it up with indexing, and what trade-off does an index add?",
    expectedConcepts: ["composite index", "b-tree", "column order", "write overhead", "explain"],
    modelAnswer30s:
      "Add a composite B-tree index on (user_id, created_at) so the database jumps straight to that user's rows sorted by date, and verify it with EXPLAIN. The trade-off is extra storage and slightly slower INSERT and UPDATE writes because the index must stay updated.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-45-composite-indexes",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sql-join-03",
    mode: "tech_interview",
    domain: "sql",
    difficulty: "beginner",
    promptText:
      "Explain the difference between INNER JOIN, LEFT JOIN, and finding customers who have never placed an order.",
    expectedConcepts: ["inner join", "left join", "null", "is null", "matching rows"],
    modelAnswer30s:
      "INNER JOIN returns only rows that match in both tables. LEFT JOIN keeps every row from the left table and fills unmatched right columns with NULL. To find customers with zero orders, LEFT JOIN customers to orders and filter WHERE orders.id IS NULL.",
    linkedTrackId: "sql",
    linkedLessonSlug: "sql-joins",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-oops-solid-04",
    mode: "tech_interview",
    domain: "core_cs",
    difficulty: "placement_ready",
    promptText:
      "Using a real example like payments or notifications, explain abstraction, polymorphism, and why composition is often preferred over deep inheritance.",
    expectedConcepts: ["interface", "polymorphism", "abstraction", "composition", "coupling"],
    modelAnswer30s:
      "Define a PaymentMethod interface with a pay() method—that is abstraction. UPI, Card, and Wallet each implement pay() differently—that is polymorphism. Using composition (injecting a PaymentMethod object) stays flexible and avoids fragile deep inheritance trees when requirements change.",
    linkedTrackId: "core_cs",
    linkedLessonSlug: "cs-15-composition-over-inheritance",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-os-deadlock-05",
    mode: "tech_interview",
    domain: "core_cs",
    difficulty: "beginner",
    promptText:
      "What is a deadlock in Operating Systems? Give one practical example and explain one simple way engineers prevent it.",
    expectedConcepts: ["mutual exclusion", "hold and wait", "circular wait", "lock ordering", "timeout"],
    modelAnswer30s:
      "A deadlock happens when two threads wait forever for locks the other holds—for example, Thread A locks Account 1 and waits for Account 2 while Thread B does the opposite. Engineers prevent it with consistent lock ordering (always lock lower ID first) or using lock timeouts.",
    linkedTrackId: "core_cs",
    linkedLessonSlug: "os-deadlocks",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-cn-http-06",
    mode: "tech_interview",
    domain: "backend",
    difficulty: "placement_ready",
    promptText:
      "Walk through what happens from the moment you hit Enter on https://roleloop.in until the page loads in the browser.",
    expectedConcepts: ["dns", "tcp", "tls", "http", "server", "render"],
    modelAnswer30s:
      "First DNS translates roleloop.in to an IP address. Next the browser opens a TCP connection and completes a TLS handshake for HTTPS. Then it sends an HTTP GET request; the server returns HTML, CSS, and JS, and the browser parses and renders the page.",
    linkedTrackId: "backend",
    linkedLessonSlug: "http-lifecycle",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-dsa-hashmap-07",
    mode: "tech_interview",
    domain: "java",
    difficulty: "placement_ready",
    promptText:
      "How does a HashMap give O(1) lookup on average, and what happens when two different keys produce the same hash?",
    expectedConcepts: ["hash function", "bucket", "collision", "chaining", "equals", "load factor"],
    modelAnswer30s:
      "A HashMap converts each key into a bucket index using hashCode(), so lookup jumps directly to that bucket in O(1) time. If two keys collide in the same bucket, Java chains them in a linked list (or balanced tree when large) and compares keys with equals().",
    linkedTrackId: "java",
    linkedLessonSlug: "hash-maps",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-dsa-twopointer-08",
    mode: "tech_interview",
    domain: "java",
    difficulty: "placement_ready",
    promptText:
      "You have a sorted array of numbers and a target sum. How would you find two elements that add up to the target faster than nested loops?",
    expectedConcepts: ["two pointer", "left right", "sorted", "o(n)", "space o(1)"],
    modelAnswer30s:
      "Place one pointer at the start and one at the end of the sorted array. If their sum is too small, move the left pointer right; if too big, move the right pointer left. This finds the pair in O(n) time and O(1) extra space instead of O(n^2).",
    linkedTrackId: "java",
    linkedLessonSlug: "two-pointers",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-java-equals-09",
    mode: "tech_interview",
    domain: "java",
    difficulty: "beginner",
    promptText:
      "In Java, what is the difference between == and .equals(), and why should you override hashCode() whenever you override equals()?",
    expectedConcepts: ["reference", "value equality", "hashcode contract", "hashmap", "bucket"],
    modelAnswer30s:
      "== checks if two variables point to the same object reference in memory (or compares primitive values). .equals() compares logical content, like two Strings holding the same text. If you override equals(), you must override hashCode() so equal objects land in the same HashMap bucket.",
    linkedTrackId: "java",
    linkedLessonSlug: "java-oop-equals",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-mutable-10",
    mode: "tech_interview",
    domain: "python",
    difficulty: "placement_ready",
    promptText:
      "Explain the difference between a list, tuple, and dictionary in Python, and mention one common bug with mutable default arguments.",
    expectedConcepts: ["mutable", "immutable", "hashable", "default argument", "none"],
    modelAnswer30s:
      "A list is an ordered mutable sequence, a tuple is ordered and immutable, and a dictionary maps unique keys to values. A classic bug is writing def add(x, items=[]) because Python reuses that same default list across calls. Instead, default to items=None and create a new list inside the function.",
    linkedTrackId: "python",
    linkedLessonSlug: "py-05-functions-errors",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-py-generator-11",
    mode: "tech_interview",
    domain: "python",
    difficulty: "placement_ready",
    promptText:
      "If you need to read a 5 GB log file on a 4 GB RAM laptop in Python, why would you choose a generator with yield instead of returning a full list?",
    expectedConcepts: ["lazy evaluation", "memory", "yield", "iterator", "streaming"],
    modelAnswer30s:
      "A list loads all 5 GB into RAM at once and crashes with an out-of-memory error. A generator using yield reads and returns one line at a time lazily, keeping memory usage near zero while processing the entire file smoothly.",
    linkedTrackId: "python",
    linkedLessonSlug: "py-14-generators-yield",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-api-rest-12",
    mode: "tech_interview",
    domain: "backend",
    difficulty: "placement_ready",
    promptText:
      "A student clicks 'Pay Now' twice on slow college Wi-Fi. How would you design the backend payment API so they are never charged twice?",
    expectedConcepts: ["idempotency", "unique key", "status code", "atomic", "retry"],
    modelAnswer30s:
      "Generate a unique idempotency key on the client before submitting payment and send it in a header. On the server, store that key with a UNIQUE database constraint—if the same request arrives again, return the original payment result instead of charging the user twice.",
    linkedTrackId: "backend",
    linkedLessonSlug: "rest-idempotency",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sec-auth-13",
    mode: "tech_interview",
    domain: "qa_security",
    difficulty: "beginner",
    promptText:
      "What is the difference between authentication and authorization, and how should a web app safely store user passwords?",
    expectedConcepts: ["identity", "permission", "hash", "salt", "bcrypt", "scrypt"],
    modelAnswer30s:
      "Authentication confirms WHO you are (logging in with email and password). Authorization checks WHAT you are allowed to do (like admin vs student). Never store plain passwords—always hash them with a slow salted algorithm like bcrypt, scrypt, or Argon2.",
    linkedTrackId: "qa_security",
    linkedLessonSlug: "auth-security",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sec-sqli-14",
    mode: "tech_interview",
    domain: "qa_security",
    difficulty: "beginner",
    promptText:
      "Explain SQL injection in plain English and show how parameterized queries stop it completely.",
    expectedConcepts: ["untrusted input", "concatenation", "parameterized", "prepared statement", "data vs code"],
    modelAnswer30s:
      "SQL injection happens when user input is joined directly into a SQL string, letting attackers change the query's logic—like bypassing login with ' OR '1'='1. Parameterized queries (prepared statements) send user input separately from SQL code so the database always treats it strictly as data.",
    linkedTrackId: "qa_security",
    linkedLessonSlug: "sql-injection",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-react-state-15",
    mode: "tech_interview",
    domain: "js_react",
    difficulty: "placement_ready",
    promptText:
      "Why do React components re-render, and how do you decide between keeping state local with useState vs moving it up or memoizing?",
    expectedConcepts: ["state", "props", "re-render", "lifting state", "useeffect", "virtual dom"],
    modelAnswer30s:
      "A component re-renders when its state, props, or parent re-renders. Keep state local if only one component needs it, lift it to the nearest common parent when siblings share it, and only add useMemo or React.memo after measuring a real slowdown.",
    linkedTrackId: "js_react",
    linkedLessonSlug: "react-state-flow",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-js-async-16",
    mode: "tech_interview",
    domain: "js_react",
    difficulty: "placement_ready",
    promptText:
      "How does async/await work on JavaScript's single-threaded event loop without freezing the browser UI?",
    expectedConcepts: ["event loop", "promise", "call stack", "microtask", "non-blocking"],
    modelAnswer30s:
      "JavaScript runs on one thread, so slow work like fetch() is handed off to browser APIs. async/await is clean syntax over Promises: when it hits await, it pauses only that function and frees the call stack for clicks and rendering. Once ready, the callback resumes via the microtask queue.",
    linkedTrackId: "js_react",
    linkedLessonSlug: "js-event-loop",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sd-cache-17",
    mode: "tech_interview",
    domain: "sysdesign",
    difficulty: "placement_ready",
    promptText:
      "Your homepage makes the same heavy database query 500 times a second. How would caching with Redis help, and what happens when cached data goes stale?",
    expectedConcepts: ["cache-aside", "ttl", "invalidation", "cache miss", "fallback"],
    modelAnswer30s:
      "With cache-aside in Redis, the app checks Redis first in under a millisecond and only queries the DB on a cache miss, then stores the result with a TTL (expiry time). To avoid stale data, delete or update the cache key whenever the underlying record changes.",
    linkedTrackId: "sysdesign",
    linkedLessonSlug: "sd-caching-redis",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-sd-debug-18",
    mode: "tech_interview",
    domain: "sysdesign",
    difficulty: "placement_ready",
    promptText:
      "Production API latency suddenly jumped from 100 ms to 5 seconds right after a deploy. Walk through your first 10 minutes of debugging.",
    expectedConcepts: ["logs", "metrics", "rollback", "database", "recent deploy", "bottleneck"],
    modelAnswer30s:
      "First check if users are heavily impacted and prepare a quick rollback to restore health. Then inspect metrics and logs comparing before and after the deploy—look at slow SQL queries, external API timeouts, CPU/memory spikes, or missing indexes introduced in the release diff.",
    linkedTrackId: "sysdesign",
    linkedLessonSlug: "sd-observability",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-git-conflict-19",
    mode: "tech_interview",
    domain: "git",
    difficulty: "beginner",
    promptText:
      "You open a Pull Request and Git shows a merge conflict in a file your teammate also edited. How do you resolve it safely without losing either change?",
    expectedConcepts: ["pull", "fetch", "markers", "diff", "test", "commit"],
    modelAnswer30s:
      "First fetch and pull the latest base branch into your feature branch. Open the file, inspect the conflict markers between your change and your teammate's, combine both cleanly (ask them if unsure), remove the markers, run tests, and then commit and push the resolution.",
    linkedTrackId: "git",
    linkedLessonSlug: "git-merge-conflicts",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-llm-rag-20",
    mode: "tech_interview",
    domain: "llm",
    difficulty: "placement_ready",
    promptText:
      "If you build a college placement chatbot using an LLM, why use RAG instead of just pasting all PDFs into the prompt every time?",
    expectedConcepts: ["retrieval", "embeddings", "chunking", "context limit", "hallucination", "citations"],
    modelAnswer30s:
      "Pasting all PDFs breaks context limits, slows down every request, and increases cost. With RAG, we chunk PDFs once, save their embeddings in a vector index, retrieve only the top matching paragraphs for each question, and pass those with citations to cut hallucinations.",
    linkedTrackId: "llm",
    linkedLessonSlug: "llm-rag-basics",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-ml-overfit-21",
    mode: "tech_interview",
    domain: "ml",
    difficulty: "beginner",
    promptText:
      "Your ML model gets 98% accuracy on training data but only 62% on test data. What is happening and what are two ways to fix it?",
    expectedConcepts: ["overfitting", "generalization", "regularization", "cross-validation", "more data"],
    modelAnswer30s:
      "The model is overfitting—it memorized training noise instead of learning general patterns. To fix it, add more diverse training data, simplify the model or apply regularization/dropout, and verify real performance with cross-validation.",
    linkedTrackId: "ml",
    linkedLessonSlug: "ml-overfitting",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-devops-docker-22",
    mode: "tech_interview",
    domain: "devops",
    difficulty: "beginner",
    promptText:
      "A teammate says 'It works on my laptop!' How do Docker containers and CI pipelines prevent that problem before production?",
    expectedConcepts: ["container", "environment", "image", "ci", "automated tests", "reproducible"],
    modelAnswer30s:
      "Docker packages your app, exact runtime version, and libraries into one portable image so it runs identically on every laptop and server. A CI pipeline automatically builds that image and runs tests on every pull request, catching environment bugs before merge.",
    linkedTrackId: "devops",
    linkedLessonSlug: "devops-docker-basics",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-cloud-scale-23",
    mode: "tech_interview",
    domain: "cloud",
    difficulty: "beginner",
    promptText:
      "Explain horizontal scaling vs vertical scaling using a simple college exam-result website example.",
    expectedConcepts: ["vertical", "horizontal", "load balancer", "stateless", "single point of failure"],
    modelAnswer30s:
      "Vertical scaling means upgrading one server with more RAM and CPU—simple, but it hits a hardware ceiling and is a single point of failure. Horizontal scaling adds multiple smaller servers behind a load balancer so traffic on result day spreads safely across all of them.",
    linkedTrackId: "cloud",
    linkedLessonSlug: "cloud-scaling",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "tech-data-etl-24",
    mode: "tech_interview",
    domain: "data_eng",
    difficulty: "placement_ready",
    promptText:
      "Explain the difference between OLTP (app database) and OLAP (analytics warehouse), and why teams avoid running heavy monthly reports on the live checkout DB.",
    expectedConcepts: ["oltp", "olap", "row vs column", "latency", "etl", "read replica"],
    modelAnswer30s:
      "OLTP databases handle fast, small live transactions like orders using row storage. OLAP warehouses use columnar storage tuned for huge analytics scans. Running heavy monthly reports directly on checkout slows real buyers, so teams sync data via ETL to a replica or warehouse.",
    linkedTrackId: "data_eng",
    linkedLessonSlug: "data-oltp-olap",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },

  // ---- HR / BEHAVIORAL ROUND (Meera — HR Manager) ----
  {
    id: "hr-intro-01",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_intro",
    difficulty: "beginner",
    promptText:
      "Welcome! Let's start simply — tell me about yourself, your strongest project, and the kind of engineering role you are aiming for.",
    expectedConcepts: ["background", "project", "skills", "role fit", "concise"],
    modelAnswer30s:
      "Hi, I am [Your Name], a final-year [Branch] student focused on [Java / SQL / React]. Recently I built [Project Name], where I solved [problem] and learned [key takeaway]. I am excited to join a supportive fresher team where I can ship reliable features and grow quickly.",
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-roles",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-conflict-02",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_teamwork",
    difficulty: "placement_ready",
    promptText:
      "Tell me about a time a college project teammate missed a deadline or disagreed with your approach. How did you handle it?",
    expectedConcepts: ["situation", "task", "action", "result", "calm communication", "ownership"],
    modelAnswer30s:
      "During our final-year project, a teammate fell behind on the API module two days before demo. Instead of blaming them, I had a quick calm call to understand the blocker, split the remaining endpoints between us, and paired for an hour. We delivered on time with zero broken screens.",
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-communication",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-mistake-03",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_ownership",
    difficulty: "placement_ready",
    promptText:
      "Describe a bug or mistake you made during a project or hackathon. How did you catch it, fix it, and what did you change afterwards?",
    expectedConcepts: ["ownership", "root cause", "fix", "learning", "prevention"],
    modelAnswer30s:
      "In a hackathon demo, I pushed code with a missing null check that crashed the checkout page. I immediately owned up, rolled back the breaking line, reproduced it locally, and fixed it with validation. Afterwards, I started testing edge cases before pushing any demo change.",
    linkedTrackId: "qa_security",
    linkedLessonSlug: "qa-testing-mindset",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-strength-weak-04",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_growth",
    difficulty: "beginner",
    promptText:
      "What is one genuine strength you bring to a fresher team, and one real weakness you are actively working on right now?",
    expectedConcepts: ["specific example", "self-awareness", "improvement plan", "honesty"],
    modelAnswer30s:
      "One strength is breaking big problems into small testable tasks—that helped my team finish our capstone smoothly. One weakness I am improving is rushing straight into coding before double-checking edge cases, so I now write a 3-line checklist before opening my editor.",
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-feedback",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-learn-fast-05",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_growth",
    difficulty: "beginner",
    promptText:
      "Suppose you join our team and we ask you to work with a tech stack you have never used before. How do you ramp up in your first two weeks?",
    expectedConcepts: ["docs", "small task", "ask questions", "notes", "testing"],
    modelAnswer30s:
      "I read the official getting-started docs and run the existing repo on day one. Next I trace one small feature end-to-end, take short notes, and pick up a tiny starter ticket so I learn by shipping. If I am stuck past 30 minutes, I ask teammates with clear context.",
    linkedTrackId: "git",
    linkedLessonSlug: "git-team-workflow",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-pressure-06",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_pressure",
    difficulty: "placement_ready",
    promptText:
      "Tell me about a time you had exams, submissions, or multiple deadlines in the same week. How did you prioritize?",
    expectedConcepts: ["prioritize", "deadline", "trade-off", "communicate early", "result"],
    modelAnswer30s:
      "When semester exams overlapped with our project submission, I listed every deliverable by deadline and impact, finished core working features first, communicated clearly with my team about nice-to-haves we could skip, and protected daily exam revision blocks. Both passed smoothly.",
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-prioritization",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-why-role-07",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_intro",
    difficulty: "beginner",
    promptText:
      "Why do you want to start your career in this role rather than just taking any job offer?",
    expectedConcepts: ["motivation", "skills match", "growth", "contribution", "concrete reason"],
    modelAnswer30s:
      "I enjoy building practical software that solves everyday problems, and my projects align closely with this role's stack. Starting here lets me contribute immediately with the fundamentals I have practiced while learning production habits from experienced engineers.",
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-engineering-mindset",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-relocation-08",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_intro",
    difficulty: "beginner",
    promptText:
      "Are you comfortable relocating or working across different teams and shifts if a project launch needs it? Tell us what matters most to you in your first team.",
    expectedConcepts: ["clarity", "flexibility", "mentorship", "teamwork", "realistic expectations"],
    modelAnswer30s:
      "Yes, I am open to relocation and collaborating flexibly when launches require it. In my first team, what matters most to me is clear mentorship, regular code reviews, and a culture where freshers can ask honest questions and improve every sprint.",
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-teamwork",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-feedback-09",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_ownership",
    difficulty: "beginner",
    promptText:
      "How do you react when a senior reviewer leaves tough comments on your code or presentation?",
    expectedConcepts: ["listen", "not defensive", "clarify", "improve", "follow up"],
    modelAnswer30s:
      "I remind myself the feedback is about the code, not me personally. I read every comment calmly, ask a quick clarifying question if I do not understand why, apply the fix, and follow up so I never repeat the same mistake.",
    linkedTrackId: "git",
    linkedLessonSlug: "git-code-reviews",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-proudest-10",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_growth",
    difficulty: "placement_ready",
    promptText:
      "Which achievement outside your exam marks are you most proud of, and what does it say about how you work?",
    expectedConcepts: ["situation", "effort", "impact", "teamwork", "reflection"],
    modelAnswer30s:
      "I am proud of helping build a working campus event app from scratch in one month outside classes. It taught me how to stay consistent after small failures, ask for user feedback early, and finish something real people actually used.",
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-delivery",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-team-help-11",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_teamwork",
    difficulty: "beginner",
    promptText:
      "Tell me about a time you helped a classmate or teammate who was stuck. What did you do so they actually learned instead of just copying your work?",
    expectedConcepts: ["empathy", "explain step-by-step", "empower", "outcome"],
    modelAnswer30s:
      "When a classmate got stuck on SQL joins before a lab test, I drew two small tables on paper, walked through one example together, and then let them write the next query while I only gave hints. They cleared the test on their own.",
    linkedTrackId: "pm",
    linkedLessonSlug: "pm-mentoring",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
  {
    id: "hr-questions-for-us-12",
    mode: "hr_interview",
    domain: "hr",
    subtopic: "hr_intro",
    difficulty: "beginner",
    promptText:
      "Before we wrap up, imagine you are at the end of a real HR round — what two thoughtful questions would you ask the hiring manager, and why?",
    expectedConcepts: ["role success", "onboarding", "team culture", "growth", "curiosity"],
    modelAnswer30s:
      "I would ask: first, what does a successful fresher look like in the first 90 days on this team? Second, how do code reviews and mentorship work day-to-day? Both show I care about contributing well and growing with the team.",
    linkedTrackId: "sdlc_adlc",
    linkedLessonSlug: "sdlc-growth",
    prepSeconds: 5,
    maxSeconds: 60,
    isActive: true,
  },
];

export function pickCameraPrompt(options: {
  mode: CameraMode;
  domain?: string;
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
  excludeIds?: string[];
  randomFn?: () => number;
}): VideoPromptRecord {
  const rand = options.randomFn ?? Math.random;
  const exclude = new Set(options.excludeIds ?? []);
  const focusSet = new Set((options.focusTopics ?? []).map((t) => t.toLowerCase()));
  const byMode = SEEDED_CAMERA_PROMPTS.filter(
    (p) => p.isActive && p.mode === options.mode
  );

  // Filter by focus topics first (domain for tech, subtopic for HR)
  const matchesFocus = (p: VideoPromptRecord) =>
    focusSet.has(p.domain.toLowerCase()) ||
    (p.subtopic ? focusSet.has(p.subtopic.toLowerCase()) : false);

  const byFocus = focusSet.size > 0 ? byMode.filter(matchesFocus) : [];
  const byDomain =
    byFocus.length > 0
      ? byFocus
      : options.domain
        ? byMode.filter((p) => p.domain.toLowerCase() === options.domain?.toLowerCase())
        : [];
  const base = byDomain.length > 0 ? byDomain : byMode;

  const byDiff =
    options.difficulty && options.difficulty !== "project_deep_dive"
      ? base.filter((p) => (p.difficulty ?? "placement_ready") === options.difficulty)
      : [];
  const preferred = byDiff.length > 0 ? byDiff : base;

  const filtered = preferred.filter((p) => !exclude.has(p.id));
  const pool = filtered.length > 0 ? filtered : preferred.length > 0 ? preferred : SEEDED_CAMERA_PROMPTS;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rand() * pool.length)));
  return pool[idx];
}

export function getCameraPromptById(id: string): VideoPromptRecord | null {
  return SEEDED_CAMERA_PROMPTS.find((p) => p.id === id) ?? null;
}

/**
 * Fallback matcher for older saved interviews that did not record per-turn promptId.
 */
export function matchPromptByQuestionText(questionText: string): VideoPromptRecord | null {
  const q = (questionText || "").toLowerCase();
  if (!q || q.length < 10) return null;

  let best: VideoPromptRecord | null = null;
  let bestScore = 0;
  for (const p of SEEDED_CAMERA_PROMPTS) {
    let score = 0;
    const pWords = p.promptText
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    for (const w of pWords) {
      if (q.includes(w)) score += 1;
    }
    for (const c of p.expectedConcepts) {
      if (c.length >= 3 && q.includes(c.toLowerCase())) score += 2;
    }
    if (score > bestScore && score >= 5) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/**
 * Picks the next distinct, unasked interview prompt tailored to the student's chosen focusTopics & difficulty.
 */
export function pickNextDistinctPrompt(options: {
  mode: CameraMode;
  askedPromptIds: string[];
  preferredDomain?: string;
  focusTopics?: string[];
  difficulty?: InterviewDifficulty;
}): VideoPromptRecord {
  const asked = new Set(options.askedPromptIds);
  const focusSet = new Set((options.focusTopics ?? []).map((t) => t.toLowerCase()));
  const byMode = SEEDED_CAMERA_PROMPTS.filter((p) => p.isActive && p.mode === options.mode);
  const remaining = byMode.filter((p) => !asked.has(p.id));
  const candidates = remaining.length > 0 ? remaining : byMode;

  const matchesFocus = (p: VideoPromptRecord) =>
    focusSet.has(p.domain.toLowerCase()) ||
    (p.subtopic ? focusSet.has(p.subtopic.toLowerCase()) : false);

  const wantDiff =
    options.difficulty === "beginner"
      ? "beginner"
      : options.difficulty === "placement_ready"
        ? "placement_ready"
        : null;

  // Helper to pick randomly among unasked candidates (keeps rounds fresh every time)
  const pickRandom = (list: VideoPromptRecord[]) =>
    list[Math.floor(Math.random() * list.length)];

  // 1. Strict focus + exact difficulty match
  if (focusSet.size > 0 && wantDiff) {
    const exact = candidates.filter(
      (p) => matchesFocus(p) && (p.difficulty ?? "placement_ready") === wantDiff
    );
    if (exact.length > 0) return pickRandom(exact);
  }

  // 2. Focus match (any difficulty)
  if (focusSet.size > 0) {
    const focusMatch = candidates.filter(matchesFocus);
    if (focusMatch.length > 0) return pickRandom(focusMatch);
  }

  // 3. Difficulty match across mode
  if (wantDiff) {
    const diffMatch = candidates.filter(
      (p) => (p.difficulty ?? "placement_ready") === wantDiff
    );
    if (diffMatch.length > 0) return pickRandom(diffMatch);
  }

  // 4. Preferred domain fallback
  if (options.preferredDomain) {
    const dom = candidates.filter(
      (p) => p.domain.toLowerCase() === options.preferredDomain!.toLowerCase()
    );
    if (dom.length > 0) return pickRandom(dom);
  }
  return pickRandom(candidates) ?? SEEDED_CAMERA_PROMPTS[0];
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

export function buildSelfIntroOpeningQuestion(options: {
  mode: CameraMode;
  hasResume: boolean;
  skills: string[];
  projects: string[];
  targetRole?: string;
  focusLabels?: string[];
  sessionNumber?: number;
}): string {
  const topProject = options.projects[0];
  const rolePhrase = options.targetRole?.trim()
    ? ` for the ${options.targetRole.trim()} role`
    : "";
  const focusPhrase =
    options.focusLabels && options.focusLabels.length > 0
      ? ` — especially your work in ${options.focusLabels.slice(0, 2).join(" and ")}`
      : "";
  const variant = Math.max(0, (options.sessionNumber ?? 1) - 1) % 3;

  if (options.mode === "hr_interview") {
    if (topProject) {
      return variant === 1
        ? `Hi, glad to meet you${rolePhrase}! Give me a quick 30-second intro and tell me what you're most proud of in "${topProject.slice(0, 65)}".`
        : `Hi! Welcome${rolePhrase}. Please introduce yourself in simple words — your name, your branch, and tell me briefly about your project "${topProject.slice(0, 65)}".`;
    }
    if (variant === 1) {
      return `Hi, thanks for joining${rolePhrase}! Walk me through your background briefly — what are you studying, and why does this role interest you?`;
    }
    if (variant === 2) {
      return `Welcome! Before we dive in${rolePhrase}, tell me about yourself in 30 seconds — your strengths and one goal you're working on right now.`;
    }
    return `Hi! Welcome${rolePhrase}. Please introduce yourself briefly — your name, your college year, and what kind of job role you are preparing for.`;
  }
  if (options.hasResume && topProject) {
    return variant === 1
      ? `Hey, welcome${rolePhrase}! Start with a quick intro and tell me the hardest problem you personally solved in "${topProject.slice(0, 65)}".`
      : `Hi! Welcome to your technical round${rolePhrase}. First, please introduce yourself — your name, your skills, and briefly tell me what you built in "${topProject.slice(0, 65)}".`;
  }
  if (options.hasResume && options.skills.length > 0) {
    return variant === 1
      ? `Welcome${rolePhrase}! Give me a crisp 30-second intro, focusing on a real task you built using ${options.skills.slice(0, 2).join(" and ")}.`
      : `Hi! Welcome to your technical round${rolePhrase}. Please introduce yourself briefly — your name, your branch, and how you have used ${options.skills.slice(0, 2).join(" and ")}.`;
  }
  if (variant === 1) {
    return `Welcome${rolePhrase}! Let's jump right in — introduce yourself in 30 seconds and tell me which topic feels strongest for you today${focusPhrase}.`;
  }
  if (variant === 2) {
    return `Hi, good to have you here${rolePhrase}! Give me a quick intro — your background, one project or lab you built, and what you're practicing today.`;
  }
  return `Hi! Welcome to your technical round${rolePhrase}. First, please introduce yourself briefly — your name, your college year, and what you enjoy building${focusPhrase}.`;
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
      return `I noticed your project mentions MongoDB (${topProject.slice(0, 80)}). Why did you choose MongoDB there instead of PostgreSQL for order or payment data?`;
    }
    if (topSkill) {
      return `I saw ${topSkill} in your profile alongside "${topProject.slice(0, 85)}". Tell me in simple words what the main problem was and how you solved it.`;
    }
  }

  if (options.mode === "hr_interview" && topProject) {
    return `Looking at your work on "${topProject.slice(0, 85)}", what was your personal part in it and what did you learn from it?`;
  }

  return options.basePrompt.promptText;
}
