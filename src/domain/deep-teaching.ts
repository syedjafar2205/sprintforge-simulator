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

export type TeachingTrackScope =
  | "sql"
  | "java"
  | "python"
  | "web"
  | "js_react"
  | "backend"
  | "git"
  | "sysdesign"
  | "core_cs"
  | "data_eng"
  | "cloud"
  | "devops"
  | "cybersec"
  | "qa_security"
  | "ml"
  | "llm"
  | "aiops"
  | "stories"
  | "pm"
  | "sdlc_adlc"
  | "tools";

export interface TopicRule {
  scope?: "sql" | "non_sql" | "any";
  tracks?: string[];
  test: (text: string) => boolean;
  whatIsIt: string;
  whyTeamsUseIt: string;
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

export interface MultiExampleBreakdown {
  whatIsIt: string;
  whyTeamsUseIt: string;
  analogy: string;
  examples: LessonExampleItem[];
  mistake: string;
  spokenMistake: string;
  checklist: string[];
}

const SQL_STATEMENT_REGEX =
  /\b(SELECT\s+[\w*.,\s()]+\s+FROM\b|CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX)\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|(?:LEFT|INNER|RIGHT|FULL)\s+JOIN\b|GROUP\s+BY\b|EXPLAIN\s+ANALYZE\b)/i;

export function isActualSqlContext(
  trackId?: string,
  codeSnippet?: string,
  fullContext?: string
): boolean {
  if (trackId === "sql") return true;
  if (trackId) {
    if (trackId === "data_eng" || trackId === "backend") {
      return Boolean(codeSnippet && SQL_STATEMENT_REGEX.test(codeSnippet));
    }
    return false;
  }
  const source = codeSnippet ?? fullContext ?? "";
  return SQL_STATEMENT_REGEX.test(source);
}

function cleanText(text: string): string {
  return text.replace(/`/g, "").trim();
}

const SPECIFIC_TOPIC_RULES: TopicRule[] = [
  // --- Data Engineering & Lakehouse (placed before generic SQL SELECT so dbt/Medallion/Spark lessons keep Data Eng context) ---
  {
    scope: "any",
    tracks: ["data_eng", "cloud", "aiops"],
    test: (t) => /\b(medallion|bronze|silver|gold|lakehouse|delta\s*lake|iceberg|parquet|time\s*travel|z-?order)\b/.test(t),
    whatIsIt:
      "A Medallion Lakehouse (like Delta Lake or Apache Iceberg) stores data in open cloud files organized in three stages: raw Bronze, cleaned Silver, and ready-to-report Gold tables, with database-style safety.",
    whyTeamsUseIt:
      "Data teams use it so analysts and AI pipelines share one reliable copy of data without corrupting files during updates or paying expensive warehouse lock-in fees.",
    expectedTime: "Columnar Scan + Partition Skip",
    expectedSpace: "Open Parquet + Tx Log",
    analogy:
      "Think of a restaurant kitchen: Bronze is raw groceries straight from the truck, Silver is washed and chopped ingredients, and Gold is plated dishes ready for customers.",
    brute: "Querying messy raw JSON files directly causes slow scans, duplicate rows, and broken dashboards.",
    optimal: "Clean and deduplicate once from Bronze -> Silver -> Gold using ACID transaction logs.",
    mistakeLabel: "Common Mistake (Writing Millions of Tiny Files)",
    mistakeInput: "Streaming job writes 1 KB files every second",
    mistakeOutput: "Compact small files into 128 MB+ Parquet chunks regularly",
    mistakeWhy: "Too many tiny files make metadata listing slower than reading the actual data.",
  },
  {
    scope: "any",
    tracks: ["data_eng", "cloud"],
    test: (t) => /\b(spark|pyspark|shuffle|repartition|coalesce|broadcast\s*join|data\s*skew|salting|executor)\b/.test(t),
    whatIsIt:
      "Apache Spark splits huge datasets across many worker machines to process them in parallel; a shuffle happens when workers exchange data over the network to group or join matching keys.",
    whyTeamsUseIt:
      "Engineering teams rely on Spark partitioning and broadcast joins so terabytes of logs finish processing in minutes instead of crashing a single machine.",
    expectedTime: "Parallel Stage Execution",
    expectedSpace: "Distributed Memory + Spill",
    analogy:
      "Think of sorting 100,000 exam papers with 10 teachers: if one teacher gets 90% of the papers (data skew), everyone waits on that single overloaded teacher.",
    brute: "Shuffling giant tables across the network or letting one hot key overload a single executor stalls the whole job.",
    optimal: "Broadcast small lookup tables to every worker and salt skewed keys so work spreads evenly.",
    mistakeLabel: "Common Mistake (Using repartition(1) on Huge Data)",
    mistakeInput: "df.repartition(1).write.parquet(...) on 50 GB",
    mistakeOutput: "Use coalesce(N) or partitionBy() with balanced shard counts",
    mistakeWhy: "Forcing all data onto 1 executor causes out-of-memory crashes.",
  },
  {
    scope: "any",
    tracks: ["data_eng", "cloud", "backend"],
    test: (t) => /\b(airflow|dag|dbt|cdc|change data capture|debezium|flink|watermark|backfill|slowly changing|scd)\b/.test(t),
    whatIsIt:
      "Airflow DAGs schedule pipeline steps in the right order, dbt turns SQL transforms into tested modular tables, and CDC streams live database changes without heavy full-table copies.",
    whyTeamsUseIt:
      "Data teams depend on DAGs, dbt tests, and CDC so broken upstream data is caught automatically before executives or ML models read wrong numbers.",
    expectedTime: "Incremental / Event-Time",
    expectedSpace: "Idempotent Partition",
    analogy:
      "Think of an automated car assembly line (DAG): wheels cannot attach before the frame is bolted, and sensors halt the belt if a part fails inspection (dbt test).",
    brute: "Running brittle cron scripts with full-table overwrites silently drops late events or duplicates rows on retries.",
    optimal: "Make every pipeline task idempotent (safe to re-run), test schema contracts in dbt, and stream inserts/updates via CDC.",
    mistakeLabel: "Common Mistake (Non-Idempotent Pipeline Retries)",
    mistakeInput: "INSERT INTO daily_sales on retry without clearing partition",
    mistakeOutput: "Use MERGE or overwrite the exact date partition cleanly",
    mistakeWhy: "When an Airflow task retries after a transient failure, non-idempotent writes double-count revenue.",
  },

  // --- SQL & Database Rules ---
  {
    scope: "sql",
    test: (t) => /\b(explain\s+analyze|seq scan|index[- ]only scan|query plan|stale.*statistics)\b/.test(t),
    whatIsIt:
      "EXPLAIN ANALYZE is the database's X-ray tool: it shows the exact step-by-step path the engine took (full scan vs index lookup) and how many milliseconds each step actually spent.",
    whyTeamsUseIt:
      "Backend and data teams run EXPLAIN ANALYZE to pinpoint why a query is slow before guessing or adding unnecessary indexes.",
    expectedTime: "Diagnostic Plan Read",
    expectedSpace: "Zero Extra Storage",
    analogy:
      "Think of checking Google Maps traffic before driving: instead of guessing why you're late, EXPLAIN ANALYZE highlights the exact roadblock (Seq Scan) costing 95% of your time.",
    brute: "Guessing which index to add without checking the execution plan wastes disk space and slows writes.",
    optimal: "Inspect EXPLAIN ANALYZE actual rows vs estimated rows, then index the selective filter or join column.",
    mistakeLabel: "Common Mistake (Only Reading EXPLAIN Without ANALYZE)",
    mistakeInput: "EXPLAIN SELECT ... (estimates only, does not run query)",
    mistakeOutput: "EXPLAIN ANALYZE SELECT ... (measures real runtime & rows)",
    mistakeWhy: "Outdated table statistics can mislead plain EXPLAIN estimates; ANALYZE shows true execution time.",
  },
  {
    scope: "sql",
    test: (t) => /\b(b\+?[- ]?tree|create\s+(?:unique\s+|partial\s+)?index|composite\s+index|leftmost prefix|over-indexing)\b/.test(t),
    whatIsIt:
      "A B+ Tree index is a balanced, sorted lookup tree that keeps keys ordered at the bottom level so the database jumps to any record in 3–4 hops instead of reading millions of rows.",
    whyTeamsUseIt:
      "Engineering teams rely on B+ Tree indexes so user logins, order lookups, and feed queries finish in ~1 ms even when tables grow to tens of millions of rows.",
    expectedTime: "O(log n) (~1 ms Lookup)",
    expectedSpace: "Sorted Index Pages",
    analogy:
      "Think of the A-Z index at the back of a textbook: instead of flipping through all 500 pages one by one, you jump straight to the exact page number in 1 second.",
    brute: "Scanning every single row in a large table takes seconds when millions of rows exist.",
    optimal: "A B+ Tree index lets the database jump directly to matching rows in milliseconds.",
    mistakeLabel: "Common Mistake (Wrong Column Order in Composite Index)",
    mistakeInput: "Composite index (city, age) queried only with age = 22",
    mistakeOutput: "Put the equality/leading filter column first, or add a dedicated index",
    mistakeWhy: "A multi-column index sorts by the leftmost column first; skipping it forces a slow full scan.",
  },
  {
    scope: "any",
    test: (t) => /\blsm[- ]?tree\b/.test(t),
    whatIsIt:
      "An LSM-Tree (Log-Structured Merge-Tree) buffers writes in an in-memory memtable backed by a write-ahead log (WAL), then flushes sorted, immutable SSTables to disk and merges them in the background via compaction.",
    whyTeamsUseIt:
      "Write-heavy databases (like RocksDB, Cassandra, and ScyllaDB) use LSM-Trees to turn random writes into fast sequential appends.",
    expectedTime: "O(1) WAL + O(log M) Memtable / multi-level SSTable read",
    expectedSpace: "Memtable + Compacted SSTables",
    analogy:
      "Think of jotting notes onto a desk pad (memtable) while logging a backup copy (WAL), then periodically filing clean, sorted folders (SSTables) and merging overlapping folders (compaction).",
    brute: "Updating scattered B+ Tree pages on disk for every write causes slow random I/O under heavy write traffic.",
    optimal: "Append writes sequentially to the WAL + memtable, flush sorted SSTables, and use Bloom filters plus compaction to keep reads fast.",
    mistakeLabel: "Common Mistake (Ignoring Compaction & Read Amplification)",
    mistakeInput: "Writing nonstop without compaction tuning or Bloom filters",
    mistakeOutput: "Size compaction strategy to workload and enable Bloom filters on SSTables",
    mistakeWhy: "Too many unmerged SSTables slow down reads and cause disk space spikes during compaction.",
  },
  {
    scope: "sql",
    test: (t) => /\b(with\s+\w+\s+as|\bctes?\b|window\s+function|over\s*\(|partition\s+by|row_number|dense_rank|rank\s*\(|lag\s*\(|lead\s*\()\b/.test(t),
    whatIsIt:
      "A CTE (WITH ...) names a temporary step so complex queries read top-to-bottom like clean code, while Window Functions (OVER) compute ranks or running totals without collapsing individual rows.",
    whyTeamsUseIt:
      "Analytics and backend engineers use CTEs and Window Functions to write readable leaderboards, running balances, and top-N-per-group queries in one database pass.",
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
    scope: "any",
    test: (t) => /\b(mvcc|isolation\s+level|dirty\s+read|non-repeatable|phantom\s+read|lost\s+update|write-ahead\s+log|\bwal\b|serializable)\b/.test(t),
    whatIsIt:
      "MVCC (Multi-Version Concurrency Control) and Isolation Levels let many users read and write the database at the same time by giving readers a clean snapshot without blocking writers.",
    whyTeamsUseIt:
      "Teams depend on MVCC and proper isolation rules so concurrent checkouts or wallet transfers never see half-finished edits or overwrite each other's balances.",
    expectedTime: "Snapshot Read + Row Lock",
    expectedSpace: "Versioned Row Undo Log",
    analogy:
      "Think of editing a Google Doc while someone prints a PDF: MVCC hands the printer a frozen snapshot of page 1 as of 10:00 AM, so your live edits never smear the printout.",
    brute: "Letting two requests read balance=500 and write back without row locks or atomic checks loses money.",
    optimal: "Use MVCC snapshots for fast reads and atomic updates or row locks for concurrent writes.",
    mistakeLabel: "Common Mistake (Read-Then-Write Race on Balances)",
    mistakeInput: "Two requests read stock = 1, both subtract 1 -> stock becomes -1",
    mistakeOutput: "Guard updates atomically inside a transaction or check stock > 0 in the update",
    mistakeWhy: "Concurrent transactions under Read Committed can both read the old value before either commits.",
  },
  {
    scope: "sql",
    test: (t) => /\b(begin|commit|rollback|transaction|for update|optimistic lock)\b/.test(t),
    whatIsIt:
      "A database transaction wraps multiple SQL writes into one all-or-nothing unit (ACID): either every step succeeds together on COMMIT, or ROLLBACK undoes everything cleanly.",
    whyTeamsUseIt:
      "Payment, booking, and inventory teams require transactions so a crash halfway through never deducts money without creating the order.",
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
    scope: "sql",
    test: (t) => /\b(group\s+by|having)\b/.test(t),
    whatIsIt:
      "GROUP BY bundles matching rows into summary buckets (like total orders per customer), and HAVING filters out buckets after counting or summing.",
    whyTeamsUseIt:
      "Product and finance teams use GROUP BY + HAVING to build revenue totals, daily active counts, and fraud alerts directly inside the database.",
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
    scope: "sql",
    test: (t) => /\b(left\s+join|inner\s+join|right\s+join|full\s+join|join\s+\w+\s+on)\b/.test(t),
    whatIsIt:
      "A SQL JOIN stitches rows from two separate tables together side by side whenever their shared ID column matches.",
    whyTeamsUseIt:
      "Teams normalize data into clean tables (like Users and Orders) to avoid duplicate copies, then use JOINs to combine them cleanly on demand.",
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
    scope: "sql",
    test: (t) => /\b(order\s+by|limit|offset|distinct|keyset|cursor\s+pagin)\b/.test(t),
    whatIsIt:
      "ORDER BY sorts query results, LIMIT/OFFSET grabs a specific page of rows, and Keyset (Cursor) pagination jumps straight past the last seen ID for fast infinite scrolling.",
    whyTeamsUseIt:
      "Every feed, leaderboard, and search page relies on sorting and cursor pagination so page 500 loads just as fast as page 1.",
    expectedTime: "O(n log n) / Top-K",
    expectedSpace: "Result Window",
    analogy:
      "Think of sorting student report cards from highest marks to lowest (ORDER BY DESC) and picking only the top 5 prizes (LIMIT 5).",
    brute: "Fetching all 50,000 rows or skipping 40,000 rows with deep OFFSET wastes database CPU.",
    optimal: "ORDER BY + LIMIT (or WHERE id > last_seen_id LIMIT 20) sends only the exact page you need.",
    mistakeLabel: "Common Mistake (Using = NULL Instead of IS NULL)",
    mistakeInput: "WHERE phone = NULL",
    mistakeOutput: "Use WHERE phone IS NULL",
    mistakeWhy: "In SQL, NULL means unknown/empty, so = NULL never matches; always write IS NULL or IS NOT NULL.",
  },
  {
    scope: "sql",
    test: (t) =>
      /\b(where|between|is\s+(?:not\s+)?null|like\s+')\b/.test(t) &&
      /\b(select|from|update|delete)\b/.test(t),
    whatIsIt:
      "WHERE is SQL's row filter: it checks every row against a condition (like score >= 80 or phone IS NULL) and keeps only the matches.",
    whyTeamsUseIt:
      "Filtering inside the database with WHERE stops apps from downloading thousands of irrelevant rows over the network.",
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
    scope: "sql",
    test: (t) => /\b(select\s+[\w*,\s]+\s+from|create\s+table|insert\s+into|update\s+\w+\s+set|sql)\b/.test(t),
    whatIsIt:
      "SQL is the standard language for talking to relational tables: SELECT chooses which columns to read, FROM names the table, and INSERT/UPDATE add or change rows.",
    whyTeamsUseIt:
      "Every backend, analytics, and AI product stores core business records (users, orders, payments) in SQL tables and queries them with these commands.",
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

  // --- Advanced AI, ML & Agentic AI (placed before generic cache/security rules so KV-Cache & Guardrails stay domain-accurate) ---
  {
    scope: "non_sql",
    test: (t) => /\b(kv[- ]?cache|paged\s*attention|speculative\s*decoding|vllm|continuous\s*batching|quantization|int8|int4)\b/.test(t),
    whatIsIt:
      "KV-Cache saves the AI model's earlier math calculations for tokens it already read so generating each new word doesn't re-read the whole prompt from scratch.",
    whyTeamsUseIt:
      "AI infrastructure teams use KV-Cache, PagedAttention, and quantization to cut GPU costs and make live chat replies stream 3x–10x faster.",
    expectedTime: "O(n) Decode Step (No Recompute)",
    expectedSpace: "Paged GPU KV Blocks",
    analogy:
      "Think of reading a long mystery novel: instead of re-reading chapters 1–10 every time you start chapter 11, you keep a sticky-note summary on your desk (KV-Cache) and only compute the new page.",
    brute: "Recomputing attention across all 10,000 previous tokens on every single output word melts GPUs.",
    optimal: "Put static system instructions first so KV-Cache reuses them across requests, and batch active users continuously.",
    mistakeLabel: "Common Mistake (Putting Dynamic Timestamps at the Top of System Prompts)",
    mistakeInput: "System prompt starts with 'Current time: 14:02:11' followed by 3,000 tokens of rules",
    mistakeOutput: "Put static rules/tools FIRST and dynamic user input LAST",
    mistakeWhy: "Any changing word at the very start invalidates the entire prefix KV-Cache for every request.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(self-attention|transformer|autoregressive|subword\s*token|bpe\s*token|context\s*window|lost\s+in\s+the\s+middle|temperature|top-p)\b/.test(t),
    whatIsIt:
      "A Transformer reads text as small word pieces (tokens) and uses Self-Attention to connect related words across a sentence so it can predict the most helpful next token one by one.",
    whyTeamsUseIt:
      "Understanding tokens, attention, and context windows helps engineers control AI cost, prevent forgotten middle details, and tune creativity with temperature.",
    expectedTime: "Token-by-Token Stream",
    expectedSpace: "Context Window Memory",
    analogy:
      "Think of reading 'The trophy didn't fit in the suitcase because it was too big': Self-Attention spotlights 'trophy' so the model knows what 'it' refers to, inside a fixed working desk (context window).",
    brute: "Stuffing 50 pages of unorganized text into a prompt makes the model miss facts buried in the middle.",
    optimal: "Keep prompts concise, place key instructions at the start/end, and use low temperature (0–0.2) for factual work.",
    mistakeLabel: "Common Mistake (Treating Context Window Like Permanent Memory)",
    mistakeInput: "Passing huge chat logs until older rules silently fall off the window",
    mistakeOutput: "Summarize older turns and retrieve only top relevant facts",
    mistakeWhy: "Once tokens exceed the context limit or crowd the middle, accuracy drops sharply.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(graph\s*rag|rerank|hybrid\s*(?:vector\s*)?search|bm25|hnsw|vector\s*search|embedding|cosine\s*similarity|recursive\s*chunking|\brag\b)\b/.test(t),
    whatIsIt:
      "Embeddings turn text meaning into number coordinates so search finds matching ideas even with different words; Hybrid RAG combines keyword + vector search + rerankers (or knowledge graphs) to feed verified facts to the AI.",
    whyTeamsUseIt:
      "Product teams use Hybrid RAG and Graph RAG so company chatbots quote exact internal docs with citations instead of making up plausible-sounding lies.",
    expectedTime: "~30-80 ms Retrieval",
    expectedSpace: "Vector + Keyword Index",
    analogy:
      "Think of RAG like an open-book exam instead of guessing from memory: first search the textbook for the exact matching paragraph (Hybrid Search + Reranker), then ask the AI model to answer only from those verified pages.",
    brute: "Asking a language model without context causes confident wrong answers (hallucinations).",
    optimal: "Combine BM25 exact keywords + vector similarity, filter by user permissions first, and rerank the top chunks.",
    mistakeLabel: "Common Mistake (Skipping Permission Filters Before Vector Search)",
    mistakeInput: "Search all company PDFs first, then hope the LLM hides HR salaries",
    mistakeOutput: "Filter vector index by tenant_id / user role BEFORE retrieving chunks",
    mistakeWhy: "If private chunks enter the prompt, an LLM can leak them in its reply.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(lora|qlora|fine-tun|peft|rlhf|dpo|distillation|synthetic\s+training)\b/.test(t),
    whatIsIt:
      "Fine-tuning teaches a base AI model new style or domain skills on custom examples; LoRA freezes the giant base model and trains tiny lightweight adapter layers instead of billions of weights.",
    whyTeamsUseIt:
      "AI teams use LoRA/QLoRA and DPO alignment when prompting alone isn't enough, getting specialized accuracy at a fraction of full training GPU cost.",
    expectedTime: "Adapter Training Run",
    expectedSpace: "~1% Trainable Weights (LoRA)",
    analogy:
      "Think of hiring a trained general chef (base model) and handing them a pocket recipe booklet for your exact restaurant style (LoRA adapter) instead of sending them back to culinary school from scratch.",
    brute: "Full fine-tuning updates billions of parameters, needing huge GPU clusters and risking forgetting general skills.",
    optimal: "Try clean prompting + RAG first; when consistent style/format matters, train a small LoRA/QLoRA adapter on curated examples.",
    mistakeLabel: "Common Mistake (Using Fine-Tuning to Memorize Changing Facts)",
    mistakeInput: "Fine-tuning the model every night on today's stock prices or docs",
    mistakeOutput: "Use RAG for live/changing facts; use LoRA for style, format, or domain reasoning",
    mistakeWhy: "Weights update slowly and still hallucinate facts; RAG keeps live data fresh and citable.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(\bmcp\b|model\s*context\s*protocol|react\s*(?:loop|& planning)|tool\s*calling|function\s*calling|json\s*schema|agent\s*loop)\b/.test(t),
    whatIsIt:
      "A ReAct Agent runs a Think -> Act (Tool Call) -> Observe loop to solve multi-step goals, while MCP (Model Context Protocol) acts as a universal plug so any AI model connects cleanly to tools, files, and APIs.",
    whyTeamsUseIt:
      "Engineering teams adopt structured tool calling and MCP so AI assistants can safely query real databases, run checks, and reuse integrations across apps.",
    expectedTime: "Bounded Step Loop",
    expectedSpace: "Tool Schema + Scratchpad",
    analogy:
      "Think of MCP like a USB-C port for AI: instead of wiring custom cables for every database and app, tools expose one standard MCP plug that any agent can use safely.",
    brute: "Letting an agent run unlimited free-form loops or raw shell commands causes infinite retries and unsafe actions.",
    optimal: "Validate tool arguments against strict JSON schemas, cap max_steps, and require approval for destructive writes.",
    mistakeLabel: "Common Mistake (Thinking the LLM Executes Code Directly)",
    mistakeInput: "Expecting the model itself to run SQL or hit Stripe",
    mistakeOutput: "LLM only emits JSON tool requests; your backend validates and executes them",
    mistakeWhy: "Your server code owns authentication, rate limits, and permission checks before running any tool.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(multi-agent|supervisor|handoff|fan-out|reflection|checkpointing|agent\s*memory|compaction)\b/.test(t),
    whatIsIt:
      "A Multi-Agent Supervisor acts like a team lead: it breaks a complex task into specialist sub-tasks, hands each piece to focused worker agents, and checkpoints progress so long runs never lose state.",
    whyTeamsUseIt:
      "Teams split huge workflows into supervisor + specialist agents when one giant prompt gets confused juggling 20 tools and instructions at once.",
    expectedTime: "Coordinated Fan-Out",
    expectedSpace: "Scoped Worker Contexts",
    analogy:
      "Think of a hospital ER: a triage supervisor routes heart cases to cardiology and broken bones to orthopedics instead of asking one doctor to do every lab test alone.",
    brute: "Cramming 25 tools and conflicting instructions into one agent prompt leads to wrong tool picks and runaway token bills.",
    optimal: "Give each sub-agent a narrow role, pass concise handoff summaries, and save checkpoints at every milestone.",
    mistakeLabel: "Common Mistake (Passing Full Raw Transcripts Between Every Agent)",
    mistakeInput: "Forwarding 40,000 tokens of raw chat logs to every worker",
    mistakeOutput: "Pass a crisp structured brief + checkpoint state per handoff",
    mistakeWhy: "Trimmed handoffs keep worker agents fast, focused, and far cheaper.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(prompt\s*injection|red[- ]?team|crescendo|guardrail|human-in-the-loop|sandboxing|pii)\b/.test(t),
    whatIsIt:
      "Guardrails are automated safety filters that scan inputs and outputs for hidden attacks (prompt injection), leaked personal data (PII), or risky actions, while Red-Teaming tests your AI like an attacker before launch.",
    whyTeamsUseIt:
      "Security-conscious teams enforce guardrails and human-in-the-loop approvals so tricked webpages or clever users cannot force an AI agent to leak secrets or delete data.",
    expectedTime: "~10-40 ms Policy Check",
    expectedSpace: "Isolated Sandbox + Rules",
    analogy:
      "Think of guardrails like an airport security belt plus a pilot lock: untrusted luggage (user text or webpages) is scanned and tagged separately so it can never walk into the cockpit and steer the plane.",
    brute: "Relying only on 'please don't leak secrets' inside the system prompt fails against encoded or multi-turn attacks.",
    optimal: "Isolate untrusted data tags, enforce server-side tool allowlists, redact PII, and require human confirmation for high-risk actions.",
    mistakeLabel: "Common Mistake (Only Filtering Plain English Keywords)",
    mistakeInput: "Blocking only the exact phrase 'ignore previous instructions'",
    mistakeOutput: "Decode/canonicalize inputs and enforce strict backend permission boundaries",
    mistakeWhy: "Attackers easily bypass keyword lists with Base64, typos, or multi-turn Crescendo prompts.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(golden\s*eval|llm\s*judge|faithfulness|opentelemetry|ai\s*ops|aiops|semantic\s*cache|model\s*routing|agent\s*observability)\b/.test(t),
    whatIsIt:
      "Golden Evals are automated test suites that grade AI answers for accuracy and safety before shipping, while AIOps tracing logs every prompt, tool call, latency, and dollar spent.",
    whyTeamsUseIt:
      "AI teams rely on golden evals and OpenTelemetry traces so a small prompt edit never silently breaks production quality or explodes monthly API bills.",
    expectedTime: "Pre-Release CI Gate",
    expectedSpace: "Trace Spans + Eval Set",
    analogy:
      "Think of Golden Evals like a school's standardized answer key: before changing a teacher's study guide (prompt), you re-grade 100 past exam questions to prove scores didn't drop.",
    brute: "Judging an AI feature by 'it looked good on 2 manual chats' misses regressions on real customer edge cases.",
    optimal: "Run deterministic checks + rubric LLM-judge evals in CI, route simple queries to fast small models, and cache repeats.",
    mistakeLabel: "Common Mistake (Logging Only Final Text Without Step Traces)",
    mistakeInput: "Only saving the final chatbot reply when an agent fails",
    mistakeOutput: "Trace every LLM call, retrieved chunk, and tool latency as nested spans",
    mistakeWhy: "Without step-level traces, you cannot tell whether retrieval, reasoning, or a tool API caused the error.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(gradient\s*descent|linear\s*regression|logistic\s*regression|decision\s*tree|confusion\s*matrix|precision|recall|roc-auc|data\s*leakage|feature\s*drift|neural\s*network|cnn|backprop|train\/val\/test)\b/.test(t),
    whatIsIt:
      "Supervised Machine Learning learns mathematical patterns from labeled historical examples (features -> target) by shrinking prediction error step by step, then proves it works on unseen test data.",
    whyTeamsUseIt:
      "Data science teams use ML pipelines to predict delivery ETAs, detect fraud, and spot churn, monitoring drift so accuracy stays sharp as real-world habits change.",
    expectedTime: "Train Offline · ms Inference",
    expectedSpace: "Feature Matrix + Weights",
    analogy:
      "Think of studying for an exam with practice tests: you learn from practice questions (train set), tune your strategy on mock quizzes (validation), and never peek at the real final exam (test set) early.",
    brute: "Fitting scalers on the whole dataset before splitting leaks test answers and creates fake 99% offline scores.",
    optimal: "Split train/val/test FIRST, track Precision/Recall for imbalanced classes, and alert on live feature drift.",
    mistakeLabel: "Common Mistake (Using Accuracy Alone on Imbalanced Fraud Data)",
    mistakeInput: "99% normal orders, 1% fraud -> dummy model predicts 'normal' for all = 99% accuracy",
    mistakeOutput: "Measure Precision, Recall, and PR-AUC instead of raw accuracy",
    mistakeWhy: "On rare events like fraud or bugs, high accuracy hides 0% detection of the cases you actually care about.",
  },

  // --- Advanced Backend & System Design Rules ---
  {
    scope: "non_sql",
    test: (t) => /\b(consistent\s*hash|hash\s*ring|virtual\s*node)\b/.test(t),
    whatIsIt:
      "Consistent Hashing arranges cache or database servers on a virtual circle (ring) so adding or removing one server only moves a tiny slice of keys to its neighbor instead of reshuffling everything.",
    whyTeamsUseIt:
      "Distributed cache and storage teams use consistent hashing with virtual nodes so scaling a cluster up or down doesn't wipe out 75% of cached data at once.",
    expectedTime: "O(log N) Ring Lookup",
    expectedSpace: "O(N * V) Virtual Ring",
    analogy:
      "Think of students sitting around a circular table: if one new student joins between seat 3 and 4, only the papers right beside that gap shift — nobody else across the whole room changes seats.",
    brute: "Using hash(key) % numServers reshuffles almost every single key whenever one server is added or crashes.",
    optimal: "Map servers (with virtual nodes) and keys onto a 0–360° hash ring so only 1/N keys move on change.",
    mistakeLabel: "Common Mistake (Skipping Virtual Nodes on the Hash Ring)",
    mistakeInput: "Placing only 3 physical server points on the ring",
    mistakeOutput: "Assign 100+ virtual nodes per server so load spreads evenly",
    mistakeWhy: "Few physical points can clump randomly and leave one server holding 60% of all keys.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(load\s*balanc|round\s*robin|least\s*connections|reverse\s*proxy|l7\s+load)\b/.test(t),
    whatIsIt:
      "A Load Balancer sits in front of multiple app servers like a traffic cop, spreading incoming user requests evenly and automatically skipping any server that fails its health check.",
    whyTeamsUseIt:
      "Teams use load balancers so apps stay fast during traffic spikes and never go offline when a single server restarts or crashes.",
    expectedTime: "< 1 ms Routing Hop",
    expectedSpace: "Stateless Pool Table",
    analogy:
      "Think of a bank manager at the entrance directing customers to whichever teller counter is free (Round Robin or Least Connections), and closing Counter 2 immediately if the computer freezes.",
    brute: "Sending every user to one server IP causes timeouts at peak hours and total downtime during deploys.",
    optimal: "Keep app servers stateless behind a health-checked load balancer so traffic routes around dead nodes in seconds.",
    mistakeLabel: "Common Mistake (Storing Login Sessions in Server RAM)",
    mistakeInput: "Server A stores logged-in user in local memory; next click hits Server B",
    mistakeOutput: "Store sessions in shared Redis or signed JWTs so any server can serve any user",
    mistakeWhy: "Load balancers rotate requests across servers; local RAM sessions randomly log users out.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(rate\s*limit|token\s*bucket|leaky\s*bucket|throttl)\b/.test(t),
    whatIsIt:
      "Rate Limiting (like the Token Bucket algorithm) caps how many requests a user or IP can send per second, letting brief normal bursts pass while blocking bots or abusive floods with HTTP 429.",
    whyTeamsUseIt:
      "API teams protect login routes, AI endpoints, and databases with rate limiters so one noisy script or scraper can't crash the service for everyone else.",
    expectedTime: "O(1) Atomic Counter",
    expectedSpace: "1 Bucket Per Key (Redis)",
    analogy:
      "Think of an arcade ticket bucket that refills at 5 tokens per second up to a max of 20: a normal player can click fast in a short burst, while a spam bot empties the bucket and waits politely.",
    brute: "Allowing unlimited requests per IP lets brute-force login bots and accidental loops overwhelm your servers.",
    optimal: "Use a Redis Token Bucket or Sliding Window counter per user/IP and return HTTP 429 with Retry-After.",
    mistakeLabel: "Common Mistake (Rate Limiting Only in Local Process Memory)",
    mistakeInput: "Each of 10 servers keeps its own counter -> attacker gets 10x limit",
    mistakeOutput: "Share rate-limit counters in centralized Redis using atomic Lua/INCR",
    mistakeWhy: "Behind a load balancer, local counters let attackers multiply their allowed quota by server count.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(cach(?:e|ing)|redis|eviction|lru|ttl|write-through|cache\s*stampede|cache-aside)\b/.test(t),
    whatIsIt:
      "Caching (often with Redis) stores copies of frequently read data in ultra-fast RAM so repeat requests return in ~1 ms instead of hitting the slower disk database every time.",
    whyTeamsUseIt:
      "High-traffic teams cache hot profiles, product catalogs, and session data so databases stay calm even when millions of users view the same pages.",
    expectedTime: "~1 ms RAM Hit",
    expectedSpace: "Bounded LRU + TTL",
    analogy:
      "Think of keeping your favorite notebook on top of your desk (Cache) instead of walking down to the library basement (Database) every five minutes for the exact same formula.",
    brute: "Querying the primary database for the same homepage banner 50,000 times per second melts CPU.",
    optimal: "Use Cache-Aside with a sensible TTL, evict cold keys (LRU), and prevent stampedes with singleflight/locks.",
    mistakeLabel: "Common Mistake (Caching Forever Without Invalidation or TTL)",
    mistakeInput: "Product price updated in DB, cache has no TTL -> users see old price for days",
    mistakeOutput: "Invalidate or update the cache key on writes AND set a safety TTL",
    mistakeWhy: "Stale cache data causes confusing bugs unless writes delete/refresh keys and TTL acts as a safety net.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(kafka|message\s*queue|pub\/sub|dead[- ]?letter|\bdlq\b|consumer\s*group|backpressure)\b/.test(t),
    whatIsIt:
      "A Message Queue or Kafka log decouples work: the API drops a task note into a durable queue and replies immediately, while background workers process tasks at a safe steady pace.",
    whyTeamsUseIt:
      "Backend teams use queues and Kafka so slow emails, video processing, or traffic spikes never freeze user checkout screens.",
    expectedTime: "Async Non-Blocking",
    expectedSpace: "Durable Partition Log",
    analogy:
      "Think of a coffee shop order ticket rail: the cashier hands you a receipt right away (HTTP 202) and clips your ticket to the rail (Queue) so baristas make drinks smoothly without blocking the register.",
    brute: "Sending emails, PDFs, and webhooks synchronously inside the HTTP checkout request causes 10-second timeouts.",
    optimal: "Enqueue heavy work with a retry policy and route repeatedly failing 'poison pill' messages to a Dead-Letter Queue (DLQ).",
    mistakeLabel: "Common Mistake (No Dead-Letter Queue for Poison Messages)",
    mistakeInput: "One corrupt event fails forever and blocks the entire partition queue",
    mistakeOutput: "Move messages to a DLQ after 3–5 retries so healthy traffic keeps flowing",
    mistakeWhy: "Without a DLQ and idempotent consumers, one bad message stalls every user behind it.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(saga|outbox|two-phase\s*commit|2pc|compensating\s*tx|distributed\s*tx)\b/.test(t),
    whatIsIt:
      "The Saga and Transactional Outbox patterns coordinate changes across separate microservices safely: each service updates its own DB + outbox table atomically, and runs compensating undo steps if a later step fails.",
    whyTeamsUseIt:
      "Payments and order teams use Sagas and Outbox tables instead of brittle cross-DB locks so Order, Payment, and Inventory never drift out of sync during crashes.",
    expectedTime: "Eventual Atomic Saga",
    expectedSpace: "Outbox + Step State",
    analogy:
      "Think of booking a trip across 3 separate websites (Flight, Hotel, Car): if the Car rental sells out at step 3, a Saga runs compensating actions to cancel Flight and Hotel cleanly instead of locking all 3 websites globally.",
    brute: "Saving to your DB and then calling Kafka/another API without an Outbox loses events if the server crashes between the two lines.",
    optimal: "Write the business row and Outbox event in ONE local DB transaction, then publish and run idempotent Saga steps.",
    mistakeLabel: "Common Mistake (Dual-Write Without Transactional Outbox)",
    mistakeInput: "db.save(order); kafka.publish(orderCreated); // crash happens here!",
    mistakeOutput: "Save order + outbox_event in the same local DB transaction, then relay asynchronously",
    mistakeWhy: "Two separate network calls cannot be atomic; an Outbox guarantees the event is never lost.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(cqrs|event\s*sourcing|append-only\s*event|read\s*projection)\b/.test(t),
    whatIsIt:
      "CQRS separates write commands from read queries so each can scale independently, while Event Sourcing stores every state change as an append-only history log instead of overwriting one row.",
    whyTeamsUseIt:
      "Banking ledgers, audit systems, and collaborative apps use CQRS and Event Sourcing for complete audit trails and ultra-fast custom read views.",
    expectedTime: "Fast Append + Read View",
    expectedSpace: "Immutable Event Log",
    analogy:
      "Think of a bank passbook vs erasing your balance with a pencil: Event Sourcing records every deposit and withdrawal line by line forever, and CQRS builds a fast summary balance card for quick glances.",
    brute: "Forcing complex analytics reads and strict transactional writes onto one overloaded table schema slows both down.",
    optimal: "Apply CQRS/Event Sourcing only where audit history or asymmetric read/write scaling truly justifies the complexity.",
    mistakeLabel: "Common Mistake (Expecting Synchronous Read Consistency After Async Projection)",
    mistakeInput: "User edits profile -> read replica hasn't projected the event yet -> shows old name",
    mistakeOutput: "Show optimistic UI or pass version/token until projection catches up",
    mistakeWhy: "Async read projections lag by milliseconds; UI and APIs must handle eventual consistency gracefully.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(circuit\s*breaker|exponential\s*backoff|jitter|hedged|idempoten|bulkhead)\b/.test(t),
    whatIsIt:
      "A Circuit Breaker stops calling a failing downstream service for a short cooldown so errors don't cascade, while Exponential Backoff + Jitter spaces out retries and Idempotency prevents duplicate charges.",
    whyTeamsUseIt:
      "Production backend teams use circuit breakers, jittered retries, and idempotency keys so a third-party slowdown never takes down the entire platform or double-bills users.",
    expectedTime: "Fail-Fast Cooldown",
    expectedSpace: "Small Error Counter",
    analogy:
      "Think of a home electrical circuit breaker: when an appliance shorts out, the breaker trips open immediately to save the whole house wiring, then tests once later before turning power back on.",
    brute: "Retrying a dead service immediately in tight loops creates a 'thundering herd' that finishes killing it.",
    optimal: "Set strict timeouts, retry with exponential backoff + random jitter, trip open on repeated 5xx/429s, and attach idempotency keys to writes.",
    mistakeLabel: "Common Mistake (Retrying Non-Idempotent POST Payments Without a Key)",
    mistakeInput: "Timeout on POST /pay -> client retries -> user charged twice",
    mistakeOutput: "Send a unique Idempotency-Key header stored atomically on the server",
    mistakeWhy: "Networks drop responses even after payment succeeded; idempotency keys make retries safe.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(sharding|\bshard\b|replication|read\s*replica|read-your-writes|consensus|raft|paxos|\bcap\b|leader\s+election|unique\s*ids|snowflake)\b/.test(t),
    whatIsIt:
      "Replication copies data to backup/read nodes for safety and read speed, while Sharding splits huge tables horizontally across multiple databases by a shard key (like user_id) when one machine runs out of write capacity.",
    whyTeamsUseIt:
      "Hyper-scale teams combine replication, consensus (Raft), and sharding to stay online across zone failures and handle millions of writes per second.",
    expectedTime: "Scoped Shard Hop",
    expectedSpace: "Partitioned Storage",
    analogy:
      "Think of a growing library: Replication puts exact photocopies of popular books in 3 branches so lines stay short, while Sharding puts A–M books in Building 1 and N–Z in Building 2 when one building is full.",
    brute: "Sharding too early adds painful cross-shard joins, while sharding by a hot key (like today's date) overloads one shard.",
    optimal: "Scale reads with replicas first (pinning immediate post-write reads to primary), and shard by high-cardinality tenant/user IDs only when needed.",
    mistakeLabel: "Common Mistake (Hot-Shard Key or Stale Read-After-Write)",
    mistakeInput: "User updates profile on Primary, refreshes page, hits lagging Read Replica -> sees old data",
    mistakeOutput: "Route the user's own reads to Primary for ~2 seconds after a write",
    mistakeWhy: "Async replication lags by milliseconds; pinning recent writers preserves 'read your own writes'.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(api\s*gateway|service\s*mesh|sidecar|envoy|istio|\bbff\b|service\s*discovery|graphql|grpc)\b/.test(t),
    whatIsIt:
      "An API Gateway is the single front door for outside clients (handling auth, rate limits, and routing), whereas a Service Mesh manages secure service-to-service traffic inside the cluster using lightweight sidecar proxies.",
    whyTeamsUseIt:
      "Microservice teams use API Gateways and Service Meshes so every service gets mutual TLS encryption, retries, and metrics without duplicating plumbing code.",
    expectedTime: "~1-2 ms Proxy Hop",
    expectedSpace: "Sidecar / Edge Router",
    analogy:
      "Think of an office campus: the API Gateway is the front security reception desk checking visitor badges, while the Service Mesh is the internal intercom and badge-locked hallways between departments.",
    brute: "Making mobile apps call 15 internal microservice ports directly exposes security holes and slow round-trips.",
    optimal: "Terminate external auth/rate limits at the API Gateway, and use mTLS + retries between internal services.",
    mistakeLabel: "Common Mistake (Chaining 8 Synchronous Microservice Calls for 1 Click)",
    mistakeInput: "A -> B -> C -> D -> E -> F synchronously -> 1 slow node breaks the whole chain",
    mistakeOutput: "Flatten dependencies, parallelize independent calls, or use async events",
    mistakeWhy: "Multiplying failure odds across deep synchronous chains destroys uptime.",
  },

  // --- Applied JS Event Loop (placed before DSA Stack/Heap so 'call stack' / 'microtasks' match JS) ---
  {
    scope: "non_sql",
    test: (t) => /\b(event\s*loop|microtask|macrotask|closure|lexical\s*scope|async\/await|abortcontroller|call\s*stack)\b/.test(t),
    whatIsIt:
      "The JavaScript Event Loop runs one piece of code at a time on the Call Stack, drains high-priority Promises (microtasks) first, and then picks timers/clicks (macrotasks); Closures let inner functions remember outer variables even after the outer function finishes.",
    whyTeamsUseIt:
      "Frontend and Node.js developers master the Event Loop, Closures, and AbortController so UI clicks never freeze and stale API responses don't overwrite newer searches.",
    expectedTime: "Non-Blocking Turn",
    expectedSpace: "Call Stack + Queues",
    analogy:
      "Think of a single chef (Call Stack) at a pass counter: finish the current dish completely, immediately handle any VIP rush notes (Microtasks/Promises) before picking the next regular ticket (setTimeout/Macrotask).",
    brute: "Running heavy synchronous loops on the main thread freezes scrolling and ignores button clicks.",
    optimal: "Keep tasks asynchronous, cancel outdated fetches with AbortController, and watch for stale closure variables.",
    mistakeLabel: "Common Mistake (Expecting setTimeout(0) to Run Before Promise.then)",
    mistakeInput: "setTimeout(() => log('A'), 0); Promise.resolve().then(() => log('B'));",
    mistakeOutput: "Prints 'B' first, then 'A'",
    mistakeWhy: "Microtasks (Promises) always empty completely before the Event Loop runs the next macrotask timer.",
  },

  // --- DSA & Core CS Patterns ---
  {
    scope: "non_sql",
    test: (t) => /\b(two sum|hash\s*map|hashmap|dict|dictionary|anagram|frequency|dedup|majority|unique in order)\b/.test(t),
    whatIsIt:
      "A HashMap (or Dictionary) stores key -> value pairs using a fast hash formula so looking up, inserting, or checking if an item exists takes ~1 step (O(1)) regardless of list size.",
    whyTeamsUseIt:
      "Engineers use HashMaps everywhere—from counting frequencies and deduplicating events to caching user profiles—to eliminate slow nested loops.",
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
    scope: "non_sql",
    test: (t) => /\b(sliding window|two pointer|longest unique|substring|subarray|contiguous|character replacement)\b/.test(t),
    whatIsIt:
      "Sliding Window / Two Pointers tracks a moving range `[left..right]` across an array or string, expanding the right end and shrinking the left end so every element is touched at most twice.",
    whyTeamsUseIt:
      "Engineers use sliding windows for rate limiters, streaming analytics, and fast text/subarray searches in linear O(n) time.",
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
    scope: "non_sql",
    test: (t) => /\b(stack|bracket|parenthes|arraydeque|monotonic|daily temperatures|histogram|polish)\b/.test(t),
    whatIsIt:
      "A Stack is a Last-In, First-Out (LIFO) pile where you only push onto and pop from the top—ideal for matching nested brackets, undo history, and monotonic 'next greater element' scans.",
    whyTeamsUseIt:
      "Compilers, browser back-buttons, expression parsers, and call-stack runtime engines all rely on stacks for O(1) push/pop tracking.",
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
    scope: "non_sql",
    test: (t) => /\b(binary search|rotated|peak|koko|first bad)\b/.test(t),
    whatIsIt:
      "Binary Search finds a target (or valid threshold) in sorted or monotonic data by checking the midpoint and throwing away half the search space every single step.",
    whyTeamsUseIt:
      "Databases, Git bisect, and search engines use binary search so finding 1 item among 1 billion sorted entries takes only ~30 comparisons.",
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
    scope: "non_sql",
    test: (t) => /\b(\bdp\b|dynamic\s*programming|memoiz|coin change|knapsack|climb|robber|edit distance|subsequence|word break|unique paths)\b/.test(t),
    whatIsIt:
      "Dynamic Programming (DP) and Memoization solve big optimization problems by breaking them into overlapping smaller steps and saving each step's answer so you never recompute the same work twice.",
    whyTeamsUseIt:
      "Text diffing (Git/editors), spell-check edit distance, route pricing, and resource scheduling all use DP to turn exponential wait times into milliseconds.",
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
    scope: "non_sql",
    test: (t) => /\b(\bheaps?\b|priority\s*queue|priorityqueue|top k|k closest|median|interval|meeting)\b/.test(t),
    whatIsIt:
      "A Heap (Priority Queue) is a tree-like structure that always keeps the smallest (min-heap) or largest (max-heap) item right at the top for instant access without sorting the entire collection.",
    whyTeamsUseIt:
      "Task schedulers, Top-K leaderboards, Dijkstra shortest paths, and streaming median trackers use heaps to update priorities in O(log k) time.",
    expectedTime: "O(n log k)",
    expectedSpace: "O(k)",
    analogy:
      "Think of keeping a Top-3 scoreboard card: whenever a new high score beats the lowest score on the card, swap it in. You never have to sort all 10,000 players.",
    brute: "Sorting every single item on every new arrival takes O(n^2 log n).",
    optimal: "A small heap or sorted interval scan keeps updates fast and clean.",
    mistakeLabel: "Common Mistake (Missing <= Boundary Check)",
    mistakeInput: "intervals=[[1, 4], [4, 5]]",
    mistakeOutput: "[[1, 5]] (touching edges merge)",
    mistakeWhy: "Use <= instead of < when endpoints touch, and keep heap size capped at k for Top-K problems.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(\btries?\b|prefix\s*tree|autocomplete)\b/.test(t),
    whatIsIt:
      "A Trie (Prefix Tree) stores words character-by-character along shared branches so searching all words starting with a prefix like 'app' takes steps proportional only to the word length, not total dictionary size.",
    whyTeamsUseIt:
      "Search bars, IDE autocomplete, spell-checkers, and IP routing tables use Tries to suggest matches in microseconds as you type.",
    expectedTime: "O(L) Per Word Length",
    expectedSpace: "Shared Prefix Nodes",
    analogy:
      "Think of a dictionary thumb-tab tree: 'car', 'card', and 'cart' all share the path c -> a -> r instead of repeating those letters from scratch, and a checkmark marks where each complete word ends.",
    brute: "Scanning 500,000 stored words with startsWith() on every keystroke lags the UI.",
    optimal: "Walk one character per node down the Trie and mark terminal words with `isEnd = true`.",
    mistakeLabel: "Common Mistake (Forgetting the Word-End Flag)",
    mistakeInput: "Insert 'apple', then search('app')",
    mistakeOutput: "search('app') = false, startsWith('app') = true",
    mistakeWhy: "Only return true for full word search when the final node has `isEnd === true`.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(union[- ]?find|disjoint\s*set|connected\s*component|kruskal)\b/.test(t),
    whatIsIt:
      "Union-Find (Disjoint Set) tracks which items belong to the same connected group, letting you merge two groups or check if two items are already connected in nearly O(1) time.",
    whyTeamsUseIt:
      "Network engineers, social graphs, and minimum-spanning-tree algorithms use Union-Find to detect cycles and merge dynamic clusters fast.",
    expectedTime: "O(α(n)) ≈ O(1)",
    expectedSpace: "O(n) Parent + Rank",
    analogy:
      "Think of friend groups wearing team captain badges: to check if two people are on the same team, follow their captain pointers (with path compression flattening the chain for next time).",
    brute: "Running a full BFS/DFS graph traversal every single time two nodes connect takes O(V + E) per edge.",
    optimal: "Use Path Compression in `find()` and Union by Rank/Size in `union()`.",
    mistakeLabel: "Common Mistake (Omitting Path Compression or Rank)",
    mistakeInput: "Chaining 100,000 nodes linearly without flattening",
    mistakeOutput: "Assign parent[x] = find(parent[x]) during find()",
    mistakeWhy: "Without path compression, the parent tree degrades into a slow linked chain.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(bit\s*manipulation|bitwise|\bxor\b|bitmask|set\s*bits|power\s+of\s+two)\b/.test(t),
    whatIsIt:
      "Bit Manipulation operates directly on the 0s and 1s inside numbers using fast CPU operators (AND, OR, XOR, shifts) to pack flags, test parity, or cancel duplicate pairs.",
    whyTeamsUseIt:
      "Systems programmers, permissions masks, network headers, and compression codecs use bitwise ops for O(1) speed and compact memory.",
    expectedTime: "O(1) CPU Instruction",
    expectedSpace: "O(1)",
    analogy:
      "Think of a row of 8 light switches in one compact box: each switch is ON (1) or OFF (0), and XOR flips a switch or cancels identical pairs (`a ^ a = 0`) cleanly.",
    brute: "Allocating an array of booleans or a HashSet just to track small sets or single unpaired numbers wastes RAM.",
    optimal: "Use `n > 0 && (n & (n - 1)) === 0` to check powers of two and `XOR` to cancel paired duplicates.",
    mistakeLabel: "Common Mistake (Bitwise Operator Precedence Bugs)",
    mistakeInput: "Writing `n & 1 == 0` in C/C++/JS/Java without parentheses",
    mistakeOutput: "Always wrap bitwise checks: `(n & 1) == 0`",
    mistakeWhy: "`==` binds tighter than `&`, evaluating `1 == 0` first in C/C++/JS (Java rejects `int & boolean` at compile time, while Python binds `&` tighter).",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(tree|graph|bfs|dfs|island|orange|dijkstra|topological|cluster|linked list|shortest path)\b/.test(t),
    whatIsIt:
      "Graphs model connected networks (nodes + edges) while Trees are cycle-free hierarchies; BFS explores layer-by-layer (shortest unweighted path), DFS goes deep down one branch, and Dijkstra finds cheapest weighted paths.",
    whyTeamsUseIt:
      "Maps navigation (Dijkstra), dependency builds (Topological Sort), social feeds, and file folders all run on graph and tree traversals.",
    expectedTime: "O(V + E) BFS/DFS; O((V + E) log V) binary-heap Dijkstra",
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
    scope: "non_sql",
    test: (t) => /\b(deadlock|mutex|semaphore|reentrantlock|context\s*switch|\bpcb\b|paging|page\s*fault|virtual\s*address|thrashing|round\s*robin.*quantum|convoy\s*effect)\b/.test(t),
    whatIsIt:
      "Operating Systems use Context Switching and Paging to let many apps share finite CPU and RAM safely, while Mutexes guard shared data—and a Deadlock freezes threads when each holds a lock the other is waiting for.",
    whyTeamsUseIt:
      "Backend and systems engineers understand locks, paging, and context switching so production servers don't freeze in deadlocks or thrash memory under load.",
    expectedTime: "Bounded Lock / Frame Map",
    expectedSpace: "PCB + Page Table",
    analogy:
      "Think of two cooks in one narrow kitchen: Cook A holds the only knife waiting for the pan, and Cook B holds the pan waiting for the knife (Deadlock)—while Paging swaps unused cookbooks to a shelf (disk) to keep counter space (RAM) free.",
    brute: "Acquiring multiple locks in inconsistent orders or spawning thousands of threads causes deadlocks and CPU thrashing.",
    optimal: "Always acquire locks in one fixed global order, unlock inside `finally`, and bound thread pools.",
    mistakeLabel: "Common Mistake (Locking A->B in Thread 1 and B->A in Thread 2)",
    mistakeInput: "Two threads grab Account 1 & Account 2 in opposite order",
    mistakeOutput: "Always lock lower ID first (`min(id1, id2)` -> `max(id1, id2)`)",
    mistakeWhy: "Consistent lock ordering breaks the circular-wait condition, making deadlocks impossible.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(tcp|3-way\s*handshake|syn-ack|time_wait|\budp\b|\btls\b|https|\bdns\b)\b/.test(t),
    whatIsIt:
      "DNS translates a domain name into an IP address, TCP runs a 3-step hello (SYN -> SYN-ACK -> ACK) to guarantee packets arrive in order, and TLS encrypts the tunnel so nobody on Wi-Fi can read your data.",
    whyTeamsUseIt:
      "Every API call, browser load, and microservice hop depends on DNS, TCP connection pooling, and TLS to stay fast and tamper-proof.",
    expectedTime: "1–2 RTT Setup (Reused Pool)",
    expectedSpace: "Socket + Session Key",
    analogy:
      "Think of a phone call before sharing a secret: first look up the number (DNS), say 'Hello, can you hear me? / Yes, I hear you!' (TCP 3-way handshake), then switch to a private code only you two share (TLS).",
    brute: "Opening a brand-new TCP + TLS connection for every single API request adds hundreds of milliseconds of handshake delay.",
    optimal: "Reuse persistent HTTP/keep-alive connection pools and TLS 1.3 session resumption.",
    mistakeLabel: "Common Mistake (Disabling Certificate Verification in Code)",
    mistakeInput: "requests.get(url, verify=False)",
    mistakeOutput: "Keep TLS verification enabled and renew certificates automatically",
    mistakeWhy: "Skipping certificate checks exposes users to silent Man-in-the-Middle attacks.",
  },

  // --- Cloud, DevOps & Cybersecurity Rules ---
  {
    scope: "non_sql",
    test: (t) => /\b(kubernetes|\bk8s\b|\bpods?\b|\bhpa\b|ingress|control\s*plane|ephemeral\s*pod)\b/.test(t),
    whatIsIt:
      "Kubernetes orchestrates containers across a cluster of machines: it runs apps inside Pods, restarts crashed pods automatically, exposes traffic via Services/Ingress, and scales replicas up/down with HPA.",
    whyTeamsUseIt:
      "Cloud engineering teams run Kubernetes so microservices self-heal from hardware failures and roll out updates with zero downtime.",
    expectedTime: "Self-Healing Reconcile",
    expectedSpace: "Pod Requests / Limits",
    analogy:
      "Think of Kubernetes like a smart fleet dispatcher: you declare 'always keep 3 delivery vans (Pods) running', and if Van #2 breaks down, the dispatcher immediately spins up a replacement without waking an engineer.",
    brute: "Manually SSH-ing into VMs to restart crashed containers or edit nginx configs breaks during traffic spikes.",
    optimal: "Set accurate CPU/memory requests, readiness probes, and graceful `preStop` drains before deploying Pods.",
    mistakeLabel: "Common Mistake (Missing Readiness Probes or CPU Requests)",
    mistakeInput: "Rolling update sends live user requests to a Pod still booting",
    mistakeOutput: "Define readinessProbe + resource requests so HPA & Service routing stay accurate",
    mistakeWhy: "Without readiness probes, Kubernetes routes traffic before the app is ready, causing 502 errors.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(terraform|\biac\b|gitops|canary|blue-green|argo\s*cd|infrastructure\s+as\s+code)\b/.test(t),
    whatIsIt:
      "Infrastructure as Code (Terraform) defines servers, networks, and databases as versioned config files, while GitOps and Canary Rollouts ship changes via Git PRs to 5% of users first before going 100% live.",
    whyTeamsUseIt:
      "Platform teams rely on Terraform and GitOps canary rollouts so environments match identically and bad releases are caught on 5% traffic instead of hurting everyone.",
    expectedTime: "Plan -> Apply -> Canary",
    expectedSpace: "Remote State Lock",
    analogy:
      "Think of Terraform like an architect's blueprint saved in Git: instead of clicking randomly in a cloud console (and forgetting what you clicked), every server matches the reviewed blueprint, and Canary opens the new menu to just 1 table before the whole restaurant.",
    brute: "Clicking manual changes in the AWS/GCP console causes configuration drift and unrepeatable outages.",
    optimal: "Store Terraform state remotely with locking, review `terraform plan` in PRs, and gate canary promotions on error-rate metrics.",
    mistakeLabel: "Common Mistake (Editing Cloud Resources Manually Outside Terraform)",
    mistakeInput: "Fixing a firewall rule in the web console without updating .tf files",
    mistakeOutput: "Make all infra changes through Git PRs + Terraform plan/apply",
    mistakeWhy: "Manual console edits create drift that the next Terraform run can unexpectedly overwrite.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(docker|container|dockerfile|immutable\s*artifact|ci\/cd|rollback|cache)\b/.test(t),
    whatIsIt:
      "Docker packages your app code, runtime, and exact library versions into one portable container image so it runs identically on your laptop and any cloud server.",
    whyTeamsUseIt:
      "Software teams pair Docker containers with CI/CD pipelines so every commit is tested automatically and shipped consistently without 'works on my machine' surprises.",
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
    scope: "non_sql",
    test: (t) => /\b(zero\s*trust|\boidc\b|\bpki\b|\bmtls\b|\bssrf\b|\bwaf\b|\bsiem\b|\bsoar\b|argon2|least\s+privilege|cia\s+triad|kms|envelope\s+encryption)\b/.test(t),
    whatIsIt:
      "Zero Trust assumes any network can be breached—requiring strong identity (OIDC), encrypted certificates (PKI/mTLS), edge blocking (WAF/SSRF guards), and centralized threat alerts (SIEM/SOAR) on every request.",
    whyTeamsUseIt:
      "Security teams enforce Zero Trust, OIDC, and SIEM monitoring so stolen passwords or one compromised container cannot spread across the whole company.",
    expectedTime: "Zero-Trust Verification",
    expectedSpace: "Least-Privilege Scope",
    analogy:
      "Think of Zero Trust like a high-security bank building: even if someone walks past the front lobby door, every vault room still checks their live ID badge (OIDC/mTLS), logs every entry (SIEM), and locks down unauthorized doors.",
    brute: "Assuming anything inside your private VPC network is safe lets attackers pivot freely once inside.",
    optimal: "Verify short-lived OIDC/mTLS identities on every hop, hash passwords with Argon2id, block internal IPs from SSRF, and alert via SIEM.",
    mistakeLabel: "Common Mistake (Using Static Long-Lived API Keys or Plain SHA-256 for Passwords)",
    mistakeInput: "Storing passwords with unsalted SHA-256 or checking in long-lived cloud keys",
    mistakeOutput: "Use salted Argon2id for passwords and short-lived OIDC tokens for workloads",
    mistakeWhy: "Fast hashes can be brute-forced in seconds and static keys never expire if leaked.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(xss|csrf|sql injection|sanitize|qa|test|playwright|assertion|regression|unit test)\b/.test(t),
    whatIsIt:
      "Automated QA tests verify that normal and tricky edge-case inputs behave correctly, while Input Sanitization and Parameterized Queries stop attackers from injecting fake code or SQL into your app.",
    whyTeamsUseIt:
      "Engineering and QA teams run automated tests and security sanitization in CI so new features never break checkout flows or leak user data.",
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

  // --- Applied Web, JS/TS, React, Backend, Git, Java/Python Core, PM & SDLC/ADLC ---
  {
    scope: "non_sql",
    test: (t) => /\b(typescript|discriminated\s*union|narrowing|generic|structural\s*typing|runtime\s*parsing)\b/.test(t),
    whatIsIt:
      "TypeScript adds compile-time type labels (like Generics and Discriminated Unions) on top of JavaScript so your editor catches missing fields and impossible states before users ever hit them.",
    whyTeamsUseIt:
      "Web teams rely on TypeScript and runtime schema validation (like Zod) to refactor large codebases safely and catch mismatched backend API payloads immediately.",
    expectedTime: "Compile-Time Check",
    expectedSpace: "Zero Runtime Overhead",
    analogy:
      "Think of TypeScript like color-coded electrical plugs: if a function expects a `User` object and you accidentally pass a `string`, your editor buzzes red immediately instead of crashing in a customer's browser.",
    brute: "Using `any` or blind `as MyType` casts on untrusted API JSON hides runtime crashes.",
    optimal: "Narrow union types with `switch (state.status)` and validate external API JSON at runtime.",
    mistakeLabel: "Common Mistake (Trusting TypeScript Casts on Network Data)",
    mistakeInput: "const user = (await res.json()) as User; // types vanish at runtime!",
    mistakeOutput: "Validate incoming API responses with a runtime schema or type guard",
    mistakeWhy: "TypeScript types are erased in the browser; only runtime checks protect against malformed server JSON.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(usestate|useeffect|react|hydration|ssr|virtual\s*dom|jsx|component|props|next\.js|optimistic\s*ui|custom\s*hook)\b/.test(t),
    whatIsIt:
      "React builds interfaces out of reusable components driven by State and Props: when state updates via Hooks like `useState`, React calculates the minimal screen diff and updates only what changed.",
    whyTeamsUseIt:
      "Product frontend teams use React and Next.js so complex interactive dashboards stay predictable, fast, and easy to reuse across pages.",
    expectedTime: "Instant UI Update",
    expectedSpace: "Component State",
    analogy:
      "Think of React state like a digital scoreboard at a cricket match: whenever the score variable changes via setScore, only that number updates on the screen instead of rebuilding the whole stadium.",
    brute: "Manually searching and rewriting HTML elements by hand causes mismatched screen bugs.",
    optimal: "Keep live screen data in React state, update immutably, and avoid unnecessary `useEffect` chains for derived values.",
    mistakeLabel: "Common Mistake (Changing State Directly Without Setter)",
    mistakeInput: "count = count + 1 instead of setCount(count + 1)",
    mistakeOutput: "Screen stays stuck showing old number",
    mistakeWhy: "Always call the setter function (like setCount) so React knows to redraw the screen.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(flexbox|css\s*grid|semantic\s*html|aria|responsive|breakpoint|layout\s*stability)\b/.test(t),
    whatIsIt:
      "Semantic HTML names what each block means (`<button>`, `<nav>`, `<main>`), while Flexbox and CSS Grid arrange cards and columns smoothly from 360px phones up to wide desktop monitors.",
    whyTeamsUseIt:
      "Frontend teams use semantic tags, Flexbox/Grid, and ARIA labels so apps work cleanly on every phone size, keyboard, and screen reader.",
    expectedTime: "60 FPS Layout",
    expectedSpace: "Fluid Viewport",
    analogy:
      "Think of Semantic HTML like clear room signs ('Exit', 'Kitchen') and Flexbox/Grid like adjustable bookshelves that fold into 1 stack on a narrow wall (mobile) and expand to 3 columns on a wide wall (desktop).",
    brute: "Using `<div onClick>` everywhere and fixed `width: 900px` boxes breaks keyboard navigation and overflows phones.",
    optimal: "Use native `<button>`/`<label>` elements, `min-w-0`, and responsive grids (`grid-cols-1 sm:grid-cols-2`).",
    mistakeLabel: "Common Mistake (Fixed Pixel Widths Causing Mobile Scrollbars)",
    mistakeInput: "width: 600px on a card viewed on a 360px phone",
    mistakeOutput: "Use w-full / max-w-full with break-words and flex-wrap",
    mistakeWhy: "Fluid widths adapt safely across every phone without clipping buttons off-screen.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(http\s+status|rest\s+api|endpoint|fastapi|spring\s+boot|@valid|middleware|jwt\s+token|session\s+cookie)\b/.test(t),
    whatIsIt:
      "A Backend REST API is the server bridge between your app screen and the database: it validates incoming requests, checks login/permissions (JWT or cookies), runs business logic, and returns clear HTTP status codes.",
    whyTeamsUseIt:
      "Teams put validation, auth, and pricing rules on the backend API because browsers can be tampered with, while the server stays the single source of truth.",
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
    scope: "non_sql",
    test: (t) => /\b(git|branch|merge|commit|pull request|rebase|conflict)\b/.test(t),
    whatIsIt:
      "Git tracks every saved snapshot (commit) of your code over time, letting teammates build features on isolated branches and combine them safely through reviewed Pull Requests.",
    whyTeamsUseIt:
      "Engineering teams rely on Git branches and Pull Requests so 50 developers can edit the same project at once without overwriting each other's work.",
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
    scope: "non_sql",
    test: (t) => /\b(\bwbs\b|critical\s*path|\bpert\b|\braci\b|earned\s*value|\bevm\b|scope\s*creep|charter)\b/.test(t),
    whatIsIt:
      "Project Management tools like WBS (breaking big goals into concrete tasks), Critical Path (the longest zero-slack chain), RACI (who owns what), and EVM (tracking cost vs progress) turn big launches into predictable delivery.",
    whyTeamsUseIt:
      "Tech leads and PMs use these frameworks to spot schedule delays weeks early, stop silent scope creep, and keep every role aligned on one deadline.",
    expectedTime: "Predictable Milestone Plan",
    expectedSpace: "Clear WBS + Owners",
    analogy:
      "Think of planning a wedding or college fest: the WBS lists every checklist item, RACI names one person accountable per task, and the Critical Path tells you which delays immediately push back opening day.",
    brute: "Letting everyone assume 'someone else is handling it' or adding last-minute features blows past launch dates.",
    optimal: "Assign one Accountable owner per deliverable, protect the critical path, and log scope changes explicitly.",
    mistakeLabel: "Common Mistake (Assigning Two 'Accountable' Owners in RACI)",
    mistakeInput: "Both Backend Lead and QA Lead marked 'A' for release sign-off",
    mistakeOutput: "Exactly ONE 'A' (Accountable) per task; others can be 'R', 'C', or 'I'",
    mistakeWhy: "When two people are accountable, critical decisions fall through the cracks.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(\bsdlc\b|\badlc\b|waterfall|agile|human\s*gate)\b/.test(t),
    whatIsIt:
      "SDLC is the step-by-step lifecycle for building traditional deterministic software (Plan -> Build -> Test -> Deploy), while ADLC adapts that lifecycle for AI agents using golden evaluations, guardrails, and human review gates.",
    whyTeamsUseIt:
      "Modern engineering teams combine SDLC reliability with ADLC safety gates so AI features ship rapidly without unpredictable failures in production.",
    expectedTime: "Repeatable Release Loop",
    expectedSpace: "CI/CD + Eval Gates",
    analogy:
      "Think of SDLC vs ADLC like building a railway track vs training a self-driving shuttle: traditional trains follow fixed steel rails you test once, while AI shuttles read dynamic roads and need ongoing eval tests plus a human brake pedal.",
    brute: "Shipping AI agents with only traditional unit tests misses prompt drift and probabilistic hallucinations.",
    optimal: "Pair automated code CI checks with ADLC golden eval datasets and human approval for high-impact actions.",
    mistakeLabel: "Common Mistake (Skipping Eval Suites After Small Prompt Edits)",
    mistakeInput: "Tweaking 2 lines of a system prompt and pushing straight to production",
    mistakeOutput: "Run automated ADLC regression evals before every prompt or model merge",
    mistakeWhy: "Small wording changes can unexpectedly break tool calls or formatting in edge cases.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(variable|variables|data type|string\s+name|int\s+count)\b/.test(t),
    whatIsIt:
      "A Variable is a named storage box in memory (like `price = 200` or `name = 'Aarav'`) with a Data Type that tells the language whether it holds numbers, text, or true/false values.",
    whyTeamsUseIt:
      "Every program uses clearly named variables and types so data can be read, updated, and checked safely without hardcoding raw values everywhere.",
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
    scope: "non_sql",
    test: (t) => /\b(class|object|oop|inheritance|polymorphism|encapsulation|interface|solid|abstract)\b/.test(t),
    whatIsIt:
      "Object-Oriented Programming (OOP) bundles related data and behavior into reusable blueprints called Classes, using interfaces and SOLID principles so parts can swap cleanly without rewriting everything.",
    whyTeamsUseIt:
      "Java, TypeScript, and Python backend teams use OOP and SOLID interfaces so new payment providers or storage drivers plug in without breaking existing callers.",
    expectedTime: "Clean Modular Dispatch",
    expectedSpace: "Encapsulated Object",
    analogy:
      "Think of a universal power outlet (Interface): whether you plug in a phone charger or a laptop (different Classes), the wall wiring doesn't change as long as both follow the same plug shape.",
    brute: "Cramming giant `if/else` chains for every new provider into one file breaks existing code on every edit.",
    optimal: "Keep classes small, hide internal state (encapsulation), and depend on clean interfaces.",
    mistakeLabel: "Common Mistake (Deep Inheritance Hierarchies Instead of Composition)",
    mistakeInput: "5 levels of subclasses overriding parent methods unpredictably",
    mistakeOutput: "Prefer small interfaces + composition (`has-a`) over deep inheritance (`is-a`)",
    mistakeWhy: "Composition stays flexible when requirements change without fragile base-class bugs.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(for\s*loop|while\s*loop|recursion|recursive|base\s*case|decorator|async\s*def|stream|lambda)\b/.test(t),
    whatIsIt:
      "Loops repeat a block of steps cleanly over a collection, while Recursion solves a problem by having a function call itself on a smaller piece until it hits a stopping Base Case.",
    whyTeamsUseIt:
      "Developers use loops, streams, and recursion to process lists, walk folder/DOM trees, and avoid copying repetitive lines of code.",
    expectedTime: "O(n) Iterations",
    expectedSpace: "O(1) Loop / O(d) Stack",
    analogy:
      "Think of climbing stairs: a loop counts steps 1 -> 2 -> 3 with one counter, while recursion is like Russian nesting dolls—you open smaller dolls until you reach the tiny solid core (base case).",
    brute: "Writing a recursive function without a clear base case overflows the call stack and crashes the program.",
    optimal: "Guard the stopping base case on line 1 of recursion, or use a simple iterative loop when depth can be huge.",
    mistakeLabel: "Common Mistake (Missing Base Case or Off-By-One Loop Bound)",
    mistakeInput: "for (int i = 0; i <= arr.length; i++)",
    mistakeOutput: "Use i < arr.length (valid indexes are 0 to length - 1)",
    mistakeWhy: "Accessing index `arr.length` throws an out-of-bounds crash on the very last step.",
  },
  {
    scope: "non_sql",
    test: (t) => /\b(llm|prompt|token|ml|model|ai\s+agent)\b/.test(t),
    whatIsIt:
      "Large Language Models (LLMs) are neural networks trained on massive text corpora to predict helpful replies from a prompt, turning natural language into structured reasoning or tool actions.",
    whyTeamsUseIt:
      "Product teams embed LLMs with grounded context and validation schemas to automate support, search, summarization, and multi-step workflows.",
    expectedTime: "Grounded AI Answer",
    expectedSpace: "Context Window",
    analogy:
      "Think of an LLM like a super-well-read assistant: when you give clear instructions, examples, and verified reference notes in the prompt, it produces accurate work instead of guessing.",
    brute: "Asking a language model without context causes confident wrong answers (hallucinations).",
    optimal: "Fetch relevant verified snippets first, pass them in the prompt, and cap response size.",
    mistakeLabel: "Common Mistake (No Fallback When AI API Hits Rate Limits)",
    mistakeInput: "Free API returns 429 Too Many Requests under heavy student traffic",
    mistakeOutput: "Use cached explanations + instant built-in fallback",
    mistakeWhy: "Cache repeated topic questions and keep a reliable built-in answer ready so users never wait.",
  },
];

const DEFAULT_RULE: TopicRule = {
  whatIsIt:
    "This building block processes clean inputs step by step to turn raw data or user actions into reliable, predictable software output.",
  whyTeamsUseIt:
    "Engineering teams break problems into small, testable rules with explicit edge-case guards so systems stay fast and bug-free in production.",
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

const DOMAIN_FALLBACK_RULES: Partial<Record<string, TopicRule>> = {
  sql: {
    scope: "sql",
    whatIsIt:
      "SQL (Structured Query Language) is how applications ask relational databases to read, filter, join, and safely update structured rows inside tables.",
    whyTeamsUseIt:
      "Every company stores core records like users, orders, and balances in SQL tables so queries stay accurate, fast, and transaction-safe.",
    test: () => true,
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
  java: {
    scope: "non_sql",
    whatIsIt:
      "Java is a strongly typed, object-oriented programming language where every variable, class, and collection declares its exact type so bugs are caught at compile time.",
    whyTeamsUseIt:
      "Enterprise backend, fintech, and Android teams rely on Java for predictable memory safety, fast JVM performance, and reliable multi-threaded servers.",
    test: () => true,
    expectedTime: "O(1) – O(n)",
    expectedSpace: "Stack + Heap",
    analogy:
      "Think of Java variables like labeled storage lockers with strict size tags: an `int` locker holds whole numbers (`int projectsDone = 3`), and a `String` locker holds text (`String student = \"Aarav\"`), so the compiler catches wrong types before your program even runs.",
    brute: "Repeating manual checks or untyped work makes code harder to read and easier to break.",
    optimal: "Use clear Java types, methods, and small clean loops so every step is predictable and bug-free.",
    mistakeLabel: "Common Mistake (Using == Instead of .equals() for Strings)",
    mistakeInput: 'name == "Aarav"',
    mistakeOutput: 'name.equals("Aarav")',
    mistakeWhy: "In Java, == compares object memory addresses for Strings; always use .equals() to compare text values.",
  },
  python: {
    scope: "non_sql",
    whatIsIt:
      "Python is a clean, readable programming language built around clear indentation and rich built-in collections (lists, dicts, sets) for fast problem-solving.",
    whyTeamsUseIt:
      "Data engineering, backend API, and AI teams choose Python because prototypes, automation scripts, and ML pipelines can be written clearly and quickly.",
    test: () => true,
    expectedTime: "O(1) – O(n)",
    expectedSpace: "O(1) – O(n)",
    analogy:
      "Think of Python code like writing a clean recipe step by step: indentation groups the steps that belong together, and variables hold values (`score = 92`, `items = [1, 2, 3]`) without boilerplate.",
    brute: "Nested loops or mutating lists while iterating can cause slow runs or skipped elements.",
    optimal: "Use clear functions, lists/dicts, and guard empty inputs first so Python code stays concise and fast.",
    mistakeLabel: "Common Mistake (Mutable Default Argument in Python)",
    mistakeInput: "def add_item(x, items=[]):",
    mistakeOutput: "def add_item(x, items=None): items = [] if items is None else items",
    mistakeWhy: "A default list `[]` is shared across every call; initialize it inside the function using `None`.",
  },
  git: {
    scope: "non_sql",
    whatIsIt:
      "Git is a version-control system that records snapshots of your project so you can safely branch, experiment, review changes, and undo mistakes anytime.",
    whyTeamsUseIt:
      "Software teams use Git and GitHub Pull Requests so many engineers can collaborate on one codebase without losing work or breaking main.",
    test: () => true,
    expectedTime: "Instant Local Snapshot",
    expectedSpace: "Delta Objects",
    analogy:
      "Think of Git branches like parallel draft notebooks: you make experimental edits on a feature branch without touching the clean `main` notebook until tests pass and your team reviews it.",
    brute: "Pushing untested changes straight to `main` breaks builds for the entire team.",
    optimal: "Branch off `main`, commit small focused changes, and merge through a reviewed Pull Request.",
    mistakeLabel: "Common Mistake (Committing Directly to main Without Pulling)",
    mistakeInput: "git commit on stale main",
    mistakeOutput: "git checkout -b feat/my-change -> commit -> Pull Request",
    mistakeWhy: "Working on a short-lived feature branch keeps `main` always deployable and avoids messy conflicts.",
  },
  data_eng: {
    scope: "non_sql",
    whatIsIt:
      "Data Engineering builds reliable pipelines that extract raw events from apps and databases, clean and model them in lakehouses, and deliver trusted tables for analytics and AI.",
    whyTeamsUseIt:
      "Companies rely on data pipelines so dashboards, billing reports, and machine learning features always run on fresh, accurate, deduplicated data.",
    test: () => true,
    expectedTime: "Incremental Batch / Stream",
    expectedSpace: "Partitioned Lakehouse",
    analogy:
      "Think of Data Engineering like a city water treatment network: raw river water (app logs) flows through filtration stages (Bronze -> Silver -> Gold) and quality sensors (dbt tests) before reaching every tap.",
    brute: "Running manual CSV exports or unpartitioned full-table scans breaks as data grows to billions of rows.",
    optimal: "Build idempotent incremental pipelines with partition pruning, schema checks, and clear SLAs.",
    mistakeLabel: "Common Mistake (No Schema or Null Checks Before Publishing Gold Tables)",
    mistakeInput: "Upstream column renamed or null IDs silently zero out revenue dashboards",
    mistakeOutput: "Enforce schema contracts + not_null/unique tests before downstream promotion",
    mistakeWhy: "Catching bad data at ingestion stops corrupt metrics from reaching executive reports or ML models.",
  },
  devops: {
    scope: "non_sql",
    whatIsIt:
      "DevOps automates how code is built, tested, packaged into containers, and safely rolled out to live servers with monitoring and instant rollback.",
    whyTeamsUseIt:
      "Engineering teams rely on DevOps CI/CD and Infrastructure as Code to ship updates multiple times a day without manual server mistakes or outages.",
    test: () => true,
    expectedTime: "Automated CI/CD",
    expectedSpace: "Immutable Container",
    analogy:
      "Think of Docker and CI/CD like shipping sealed food containers with an automated quality inspector: the exact same tested container runs on your laptop, staging, and production servers.",
    brute: "SSH-ing into a live server to edit files by hand causes 'works on my machine' outages.",
    optimal: "Build immutable artifacts in CI, run automated tests, and roll out with health checks and fast rollback.",
    mistakeLabel: "Common Mistake (Deploying Without Health Checks or Rollback)",
    mistakeInput: "Replace all live instances at once",
    mistakeOutput: "Rolling/canary deploy + /health readiness probe",
    mistakeWhy: "Readiness probes stop traffic from hitting a broken release before users see 5xx errors.",
  },
  cloud: {
    scope: "non_sql",
    whatIsIt:
      "Cloud Architecture rents on-demand compute, storage, networking, and managed databases across global availability zones so systems scale up during spikes and stay online if hardware fails.",
    whyTeamsUseIt:
      "Teams use cloud platforms to launch globally in minutes, pay only for resources used (FinOps), and achieve high availability without owning data centers.",
    test: () => true,
    expectedTime: "Low-Latency Edge / Region",
    expectedSpace: "Auto-Scaled",
    analogy:
      "Think of cloud infrastructure like electricity from a power grid: instead of buying a giant generator for peak festival night, you spin up compute, storage, and load balancers on demand and scale down when quiet.",
    brute: "Putting everything on one single server creates a single point of failure.",
    optimal: "Separate stateless app servers, managed storage, and health-checked load balancers across zones.",
    mistakeLabel: "Common Mistake (Leaving Public Access Open on Storage or DB)",
    mistakeInput: "0.0.0.0/0 open directly to database port",
    mistakeOutput: "Private subnet + least-privilege IAM role",
    mistakeWhy: "Only public load balancers should face the internet; databases stay inside private networks.",
  },
  cybersec: {
    scope: "non_sql",
    whatIsIt:
      "Cybersecurity protects user accounts, data, and servers from real attacks by combining strong encryption, strict server-side identity checks, and continuous threat monitoring.",
    whyTeamsUseIt:
      "Every engineering organization enforces security controls so attackers cannot steal customer records, hijack sessions, or take services offline.",
    test: () => true,
    expectedTime: "Zero-Trust Verification",
    expectedSpace: "Minimal Attack Surface",
    analogy:
      "Think of application security like airport checkpoints: never trust a boarding pass just because someone walked through the front door — verify identity, check permissions for every action, and sanitize every input.",
    brute: "Relying only on hiding buttons in the frontend leaves backend APIs wide open.",
    optimal: "Enforce authentication, ownership checks, parameterized inputs, and least privilege on the server.",
    mistakeLabel: "Common Mistake (Trusting Client-Sent User IDs or Roles)",
    mistakeInput: "Accepting userId or isAdmin directly from request body",
    mistakeOutput: "Always derive identity from the signed server session/token",
    mistakeWhy: "Attackers can edit any browser request body; only server-verified sessions are trustworthy.",
  },
  llm: {
    scope: "non_sql",
    whatIsIt:
      "Generative AI & Agentic LLM systems combine language models with retrieved company data (RAG), structured tool calling (MCP), and safety guardrails to solve multi-step tasks reliably.",
    whyTeamsUseIt:
      "Teams build LLM and agent pipelines to turn messy human questions, documents, and workflows into grounded, automated software actions.",
    test: () => true,
    expectedTime: "Token Stream",
    expectedSpace: "Context Window",
    analogy:
      "Think of an AI / LLM pipeline like an open-book exam: giving the model clean, retrieved reference facts and clear output rules produces accurate answers instead of guesses.",
    brute: "Stuffing huge unverified text into one vague prompt increases hallucinations and token cost.",
    optimal: "Retrieve focused context, enforce structured output schemas, and verify tool calls with guardrails.",
    mistakeLabel: "Common Mistake (Trusting Model Output Without Validation)",
    mistakeInput: "Executing raw LLM output directly as code or action",
    mistakeOutput: "Validate schema, permissions, and citations before acting",
    mistakeWhy: "LLMs predict likely text; deterministic guardrails keep production apps safe and reliable.",
  },
  ml: {
    scope: "non_sql",
    whatIsIt:
      "Machine Learning trains mathematical models on labeled historical examples so software can predict prices, classify risks, or spot anomalies on brand-new unseen inputs.",
    whyTeamsUseIt:
      "Product and data teams apply ML where hand-written `if/else` rules fail—like fraud scoring, demand forecasting, and personalized ranking.",
    test: () => true,
    expectedTime: "Train Offline · Infer Fast",
    expectedSpace: "Model Weights",
    analogy:
      "Think of Machine Learning like studying practice exams: the model learns patterns from labeled training examples, then you test it on unseen validation data to make sure it actually generalizes.",
    brute: "Evaluating accuracy on the same data used for training hides overfitting.",
    optimal: "Always split train/validation/test sets cleanly and measure generalization on unseen data.",
    mistakeLabel: "Common Mistake (Data Leakage Between Train and Test Sets)",
    mistakeInput: "Fitting scalers or encoders on the full dataset before splitting",
    mistakeOutput: "Split train/test FIRST, then fit preprocessing on train only",
    mistakeWhy: "Leaking test statistics inflates offline metrics and fails badly in real production.",
  },
  web: {
    scope: "non_sql",
    whatIsIt:
      "HTML & CSS form the visual foundation of every website: HTML defines meaningful page structure (headings, buttons, forms), while CSS controls responsive spacing, colors, and mobile-to-desktop layouts.",
    whyTeamsUseIt:
      "Web teams write clean semantic HTML and fluid CSS so sites load fast, adapt smoothly from 360px phones to monitors, and stay accessible to everyone.",
    test: () => true,
    expectedTime: "60 FPS Render",
    expectedSpace: "Responsive DOM",
    analogy:
      "Think of a web page like a house: HTML is the walls and doors (structure), CSS is the paint and layout (style), and semantic tags help both browsers and screen readers navigate cleanly.",
    brute: "Hardcoding fixed pixel widths breaks layouts on 360px mobile screens.",
    optimal: "Use semantic HTML, Flexbox/Grid, and responsive sizing so layouts adapt cleanly to every viewport.",
    mistakeLabel: "Common Mistake (Forgetting Mobile Overflow & Accessibility)",
    mistakeInput: "Fixed width: 900px container on mobile",
    mistakeOutput: "Use max-width: 100%, flex-wrap, and accessible labels",
    mistakeWhy: "Fluid containers prevent horizontal scrollbars and keep buttons easy to tap on phones.",
  },
  js_react: {
    scope: "non_sql",
    whatIsIt:
      "JavaScript, TypeScript, and React power interactive web apps: JS handles async events and logic, TypeScript catches data bugs early, and React updates the visible screen automatically when state changes.",
    whyTeamsUseIt:
      "Frontend teams build with JS/TS and React so user clicks, forms, and live API feeds feel instant and stay maintainable as apps grow.",
    test: () => true,
    expectedTime: "Reactive Render",
    expectedSpace: "Component State",
    analogy:
      "Think of React state like a scoreboard: whenever the score updates via `setState`, React automatically redraws only the changed numbers on screen without reloading the whole page.",
    brute: "Mutating state arrays/objects directly stops React from detecting updates.",
    optimal: "Update state immutably (`setItems([...items, next])`) and keep derived values computed cleanly.",
    mistakeLabel: "Common Mistake (Mutating State In-Place)",
    mistakeInput: "items.push(newItem); setItems(items);",
    mistakeOutput: "setItems((prev) => [...prev, newItem]);",
    mistakeWhy: "React compares object references; creating a new array/object triggers a reliable re-render.",
  },
  backend: {
    scope: "non_sql",
    whatIsIt:
      "Backend Engineering builds the server-side APIs, authentication, validation rules, and network services that protect data and connect frontends to databases safely.",
    whyTeamsUseIt:
      "Teams rely on backend services to enforce business rules, process payments safely, and keep sensitive customer records off user devices.",
    test: () => true,
    expectedTime: "Low-Latency API",
    expectedSpace: "Stateless Handler",
    analogy:
      "Think of a backend API route like a bank teller: it checks your request form first (validation), verifies your ID (auth), performs the action safely, and returns a clear status code (200/201/400).",
    brute: "Passing raw request inputs straight into business logic causes crashes and bad state.",
    optimal: "Validate inputs at the boundary, return clean HTTP status codes, and handle errors predictably.",
    mistakeLabel: "Common Mistake (Returning 200 OK on Errors or Missing Validation)",
    mistakeInput: "Crash with 500 when quantity <= 0",
    mistakeOutput: "Return HTTP 400 Bad Request with clear JSON error",
    mistakeWhy: "Explicit 4xx validation responses let clients recover cleanly without corrupting server state.",
  },
  sysdesign: {
    scope: "non_sql",
    whatIsIt:
      "System Design is the blueprint for connecting servers, caches, databases, and queues so an app stays fast and reliable when traffic grows from 100 users to millions.",
    whyTeamsUseIt:
      "Senior engineers use system design patterns to prevent bottlenecks, avoid single points of failure, and keep latency low under heavy load.",
    test: () => true,
    expectedTime: "High Throughput",
    expectedSpace: "Horizontally Scaled",
    analogy:
      "Think of system design like running a busy highway toll plaza: adding caches, queues, and multiple lanes (load balancers) keeps traffic moving smoothly even when 10x more cars arrive at once.",
    brute: "Routing all heavy traffic synchronously through one database bottlenecks fast.",
    optimal: "Combine caching for hot reads, async queues for slow work, and horizontal scaling for stateless services.",
    mistakeLabel: "Common Mistake (Ignoring Bottlenecks & Failure Modes)",
    mistakeInput: "Designing only for 10 users on one box",
    mistakeOutput: "Identify read/write ratio, cache layer, timeouts & retries",
    mistakeWhy: "Real distributed systems always plan for latency spikes, retries, and partial node failures.",
  },
  core_cs: {
    scope: "non_sql",
    whatIsIt:
      "Core CS explains what happens under the hood when code runs: how the Operating System schedules threads and RAM, how Databases store and lock rows, and how Networks deliver packets.",
    whyTeamsUseIt:
      "Engineers use Core CS fundamentals to diagnose deadlocks, memory leaks, slow queries, and network timeouts in real production systems.",
    test: () => true,
    expectedTime: "OS / Network / OOP Core",
    expectedSpace: "Process & Memory",
    analogy:
      "Think of Core CS like understanding how a car engine works: knowing how the OS schedules threads, how memory is allocated, and how packets travel over TCP/HTTP lets you debug real production bugs fast.",
    brute: "Treating memory, threads, and networks as black boxes makes slowdowns mysterious.",
    optimal: "Connect every high-level feature back to processes, memory layout, locks, and network round-trips.",
    mistakeLabel: "Common Mistake (Confusing Concurrency, Locks & Deadlocks)",
    mistakeInput: "Two threads locking resources in opposite order",
    mistakeOutput: "Always acquire locks in a consistent order or use lock-free designs",
    mistakeWhy: "Consistent lock ordering eliminates circular waits and prevents production deadlocks.",
  },
  qa_security: {
    scope: "non_sql",
    whatIsIt:
      "QA Testing & App Security verifies that features work across edge cases (zero, empty, double-clicks) and blocks common vulnerabilities before users ever touch a release.",
    whyTeamsUseIt:
      "Teams pair automated QA regression tests with security checks so every deploy ships confidently without breaking checkout or leaking data.",
    test: () => true,
    expectedTime: "Automated Regression",
    expectedSpace: "Isolated Test Suite",
    analogy:
      "Think of QA & Security testing like a pre-flight checklist: before any release ships, automated tests verify both the happy path and tricky edge cases (empty inputs, 0, double clicks, unauthorized access).",
    brute: "Clicking around manually once misses regressions every time code changes.",
    optimal: "Write repeatable unit + integration tests covering normal, boundary, and negative security paths.",
    mistakeLabel: "Common Mistake (Testing Only the Happy Path)",
    mistakeInput: "Only testing valid input like qty = 1",
    mistakeOutput: "Also test qty = 0, qty = -5, missing auth, and duplicate submits",
    mistakeWhy: "Most real customer bugs happen on boundary and invalid inputs, not on the happy path.",
  },
  pm: {
    scope: "non_sql",
    whatIsIt:
      "Technical Project Management organizes goals, timelines, budgets, ownership (RACI), and risk mitigation so cross-functional engineering teams deliver projects on time.",
    whyTeamsUseIt:
      "Organizations rely on clear PM structure to keep scope realistic, surface blockers early, and align engineers, designers, and stakeholders.",
    test: () => true,
    expectedTime: "Predictable Delivery",
    expectedSpace: "Clear Scope & Risk Plan",
    analogy:
      "Think of Project Management like planning a college tech fest: you define clear scope (what's in vs out), build a timeline with milestones, assign owners (RACI), and watch risks early so launch day runs smoothly.",
    brute: "Starting work without agreed scope, owners, or buffer leads to chaos and missed deadlines.",
    optimal: "Break work into a clear WBS, assign single accountable owners, and track risks and changes visibly.",
    mistakeLabel: "Common Mistake (Silent Scope Creep)",
    mistakeInput: "Adding unapproved features mid-sprint without adjusting schedule",
    mistakeOutput: "Log a formal Change Request & trade off timeline/scope explicitly",
    mistakeWhy: "Unchecked additions silently derail cost, schedule, and team quality.",
  },
  sdlc_adlc: {
    scope: "non_sql",
    whatIsIt:
      "SDLC & Agentic ADLC compare the traditional software delivery lifecycle (planning, coding, CI/CD) with the AI Agent lifecycle that adds continuous prompt evaluations and human-in-the-loop safety gates.",
    whyTeamsUseIt:
      "Engineering leaders use SDLC and ADLC together so both deterministic APIs and probabilistic AI agents ship safely with clear quality gates.",
    test: () => true,
    expectedTime: "Repeatable Lifecycle",
    expectedSpace: "Deterministic + Eval Gates",
    analogy:
      "Think of SDLC vs ADLC like building a bridge vs training a self-driving shuttle: traditional SDLC code follows deterministic rules you unit-test once, while AI ADLC agents adapt dynamically and need continuous evaluation, guardrails, and human review gates.",
    brute: "Deploying AI agents using only deterministic pass/fail assumptions misses probabilistic failures.",
    optimal: "Combine deterministic SDLC CI/CD reliability with ADLC golden-set evals, trajectories, and safety guardrails.",
    mistakeLabel: "Common Mistake (Skipping Eval Suites Before Deploying Agents)",
    mistakeInput: "Prompt tweaked -> shipped straight to live users",
    mistakeOutput: "Run regression evals + trajectory checks + guardrail assertions first",
    mistakeWhy: "A single prompt tweak can break earlier tool calls unless automated ADLC evals catch regressions.",
  },
  aiops: {
    scope: "non_sql",
    whatIsIt:
      "AIOps & MLOps monitor live AI models in production—tracking latency, token cost, cache hit rates, drift, and fallback circuit breakers so apps stay fast and reliable.",
    whyTeamsUseIt:
      "Teams run AIOps telemetry and fallback routing so provider rate limits (429s) or model drift never stall live users.",
    test: () => true,
    expectedTime: "Sub-Second Telemetry",
    expectedSpace: "Traces + Fallback Cache",
    analogy:
      "Think of AIOps like a flight control dashboard for AI: it watches fuel (token spend), engine heat (latency), and automatically switches to backup generators (circuit breaker) if one cloud API slows down.",
    brute: "Calling a single AI provider without caching, tracing, or fallbacks leaves your whole app fragile.",
    optimal: "Trace every step, cache repeated queries, and route around 429/5xx spikes automatically.",
    mistakeLabel: "Common Mistake (No Rate-Limit Fallback or Cost Tracking)",
    mistakeInput: "Single provider returns 429 during peak traffic -> app errors out",
    mistakeOutput: "Add a circuit breaker, semantic cache, and fast fallback model",
    mistakeWhy: "Resilient routing keeps users unblocked and budgets predictable.",
  },
  stories: {
    scope: "non_sql",
    whatIsIt:
      "Visual AI Stories walk through real-world software scenarios step by step—turning abstract AI, RAG, and Agent concepts into concrete everyday scenes you can picture immediately.",
    whyTeamsUseIt:
      "Engineers grasp system trade-offs much faster when they can see how data, prompts, tools, and guardrails interact in a realistic product story.",
    test: () => true,
    expectedTime: "Interactive Story Flow",
    expectedSpace: "Real Product Context",
    analogy:
      "Think of an AI Visual Story like watching a kitchen team during dinner rush: you see exactly who reads the ticket, who checks the pantry (RAG), and who double-checks allergies (Guardrails) before food goes out.",
    brute: "Memorizing buzzwords without seeing how components connect makes interviews and real builds confusing.",
    optimal: "Follow the real request from user click to tool execution and final guardrail check.",
    mistakeLabel: "Common Mistake (Skipping Guardrails in Real User Flows)",
    mistakeInput: "Letting an AI assistant issue refunds or edits without verifying policy",
    mistakeOutput: "Enforce deterministic backend checks and human approval on risky steps",
    mistakeWhy: "Real products pair AI flexibility with strict backend rules.",
  },
};

function selectTopicRule(
  text: string,
  isSqlHint = false,
  trackId?: string
): TopicRule {
  const lower = text.toLowerCase();
  for (const rule of SPECIFIC_TOPIC_RULES) {
    if (rule.scope === "sql" && !isSqlHint) continue;
    if (rule.scope === "non_sql" && isSqlHint) continue;
    if (rule.tracks && (!trackId || !rule.tracks.includes(trackId))) continue;
    if (rule.test(lower)) return rule;
  }
  if (isSqlHint) {
    return DOMAIN_FALLBACK_RULES.sql!;
  }
  if (trackId && DOMAIN_FALLBACK_RULES[trackId]) {
    return DOMAIN_FALLBACK_RULES[trackId]!;
  }
  if (trackId === "tools") {
    return DOMAIN_FALLBACK_RULES.backend!;
  }
  return DEFAULT_RULE;
}

export function buildQuestionDeepGuide(q: InterviewBankQuestion): QuestionDeepGuide {
  const hay = `${q.title} ${q.companyPattern} ${q.prompt} ${q.starterCode}`;
  const rule = selectTopicRule(hay, q.lang === "sql", q.lang);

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

function buildTopicChecklist(
  fullContext: string,
  isSqlHint: boolean,
  trackId?: string
): string[] {
  const t = fullContext.toLowerCase();
  if (isSqlHint) {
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
    return [
      "Text values always need single quotes ('CSE'); numbers like 85 or 100 do not use quotes.",
      "Missing or empty values are NULL: always check with IS NULL or IS NOT NULL (never write = NULL).",
      "Select exact needed columns instead of SELECT *, and add LIMIT when displaying top rows or tables.",
    ];
  }
  if (trackId === "git") {
    return [
      "Always create a dedicated feature branch (`git checkout -b feat/...`) instead of committing directly to `main`.",
      "Run `git status` and `git diff` before committing so secrets or debug files are never committed.",
      "Keep commits small and focused so code reviews and rollbacks stay clean.",
    ];
  }
  if (trackId === "devops" || trackId === "cloud") {
    return [
      "Never hardcode API keys or passwords inside Dockerfiles or config files — inject them via environment secrets.",
      "Add health/readiness checks so load balancers only route live traffic to healthy instances.",
      "Automate build, test, and rollback steps in CI/CD so releases are repeatable.",
    ];
  }
  if (trackId === "cybersec") {
    return [
      "Always authenticate and authorize on the server — never trust client-side checks or user-supplied role flags.",
      "Use parameterized queries and output escaping to prevent injection and XSS attacks.",
      "Apply least privilege so every service and token only has the minimum permissions it needs.",
    ];
  }
  if (trackId === "llm" || trackId === "ml" || trackId === "aiops" || trackId === "stories") {
    return [
      "Ground AI responses with verified context/data and validate structured outputs before executing actions.",
      "Always test edge cases: ambiguous prompts, empty retrieval results, and token/latency budgets.",
      "Track quality metrics on unseen evaluation cases so improvements are measurable, not guesses.",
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
  lessonTitle?: string,
  trackId?: string,
  codeSnippet?: string
): MultiExampleBreakdown {
  const fullContext = cleanText(`${lessonTitle ?? ""} ${searchSource}`);
  const isSqlHint = isActualSqlContext(trackId, codeSnippet, fullContext);
  const chosen = selectTopicRule(fullContext, isSqlHint, trackId);
  const checklist = buildTopicChecklist(fullContext, isSqlHint, trackId);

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
    whatIsIt: chosen.whatIsIt,
    whyTeamsUseIt: chosen.whyTeamsUseIt,
    analogy: chosen.analogy,
    examples: examples.slice(0, 3),
    mistake: `${chosen.mistakeInput} -> ${chosen.mistakeOutput}. ${chosen.mistakeWhy}`,
    spokenMistake: cleanText(chosen.mistakeWhy),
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

const SYMBOL_GUIDE_RULES: Array<{
  scope: "sql" | "code" | "any";
  test: RegExp;
  token: string;
  meaning: string;
}> = [
  { scope: "sql", test: /\bSELECT\b/i, token: "SELECT", meaning: "Picks which columns you want to display in the result." },
  { scope: "sql", test: /\bSELECT\s+\*/i, token: "* (Star)", meaning: "Means 'ALL columns' instead of listing each column name." },
  { scope: "sql", test: /\bFROM\b/i, token: "FROM", meaning: "Names the table/sheet where your data lives." },
  { scope: "sql", test: /\bWHERE\b/i, token: "WHERE", meaning: "Filter rule: keeps only rows matching your condition." },
  { scope: "sql", test: /\bJOIN\b/i, token: "JOIN", meaning: "Connects rows from two tables using a matching ID." },
  { scope: "sql", test: /\bGROUP\s+BY\b/i, token: "GROUP BY", meaning: "Groups identical rows into buckets before counting/summing." },
  { scope: "sql", test: /\bHAVING\b/i, token: "HAVING", meaning: "Filters those grouped buckets after counting/summing." },
  { scope: "sql", test: /\bIS\s+NULL\b/i, token: "IS NULL", meaning: "Checks for empty/missing cells (never use = NULL)." },
  { scope: "code", test: /\b(String|int|boolean|double|const|let)\s+[a-zA-Z_]/, token: "Type / Variable", meaning: "Declares a named box to hold a value (text, number, or true/false)." },
  { scope: "code", test: /\b(System\.out\.print|print\(|console\.log)\b/, token: "print / log", meaning: "Displays the value or message in the console output." },
  { scope: "code", test: /\b(def|function|class)\s+[a-zA-Z_]/, token: "def / class", meaning: "Defines a reusable function or blueprint you can call anytime." },
  { scope: "code", test: /\breturn\b/, token: "return", meaning: "Sends the finished result back to whoever called this function." },
  { scope: "any", test: /;/, token: "; (Semicolon)", meaning: "Marks the end of one statement cleanly." },
  { scope: "code", test: /=>|->/, token: "-> / =>", meaning: "Shows flow: takes input on the left and produces output on the right." },
  { scope: "code", test: /\{\}|\{\s*[^}]+\}/, token: "{ }", meaning: "Wraps a block of steps or a key-value map/dictionary." },
  { scope: "code", test: /\[\s*[^\]]*\]/, token: "[ ]", meaning: "Represents a list/array of items or looks up an index position." },
  { scope: "any", test: /\([^)]*\)/, token: "( )", meaning: "Holds inputs passed into a function, rule, or helper." },
  { scope: "code", test: /==|===/, token: "== / ===", meaning: "Compares two values to ask 'are they equal?' (returns true/false)." },
  { scope: "code", test: /(^|[^=!<>])=([^=]|$)/, token: "=", meaning: "Stores the right-hand value into the left-hand variable name." },
  { scope: "code", test: /\bfor\s*\(|\bfor\s+\w+\s+in\b/i, token: "for loop", meaning: "Repeats the steps inside once for every single item." },
  { scope: "code", test: /\bif\s*\(|\bif\s+[^:]+:/i, token: "if", meaning: "Makes a yes/no decision: only runs the block if the rule is true." },
];

/**
 * Generates symbol translations, 3 interactive 'What Happens If...?' cases,
 * and a 10-second sanity check question tailored to any topic for total beginners.
 */
export function buildZeroKnowledgeLessonPack(
  searchSource: string,
  lessonTitle?: string,
  primaryOutput?: string,
  trackId?: string,
  codeSnippet?: string
): ZeroKnowledgeLessonPack {
  const fullContext = cleanText(`${lessonTitle ?? ""} ${searchSource}`);
  const isSqlHint = isActualSqlContext(trackId, codeSnippet, fullContext);
  const chosen = selectTopicRule(fullContext, isSqlHint, trackId);

  // Scan actual code snippet when available so plain English prose never triggers code/SQL symbols
  const symbolSource = codeSnippet !== undefined ? codeSnippet : fullContext;
  const symbols: SymbolExplanation[] = [];
  for (const rule of SYMBOL_GUIDE_RULES) {
    if (rule.scope === "sql" && !isSqlHint) continue;
    if (rule.scope === "code" && isSqlHint) continue;
    if (rule.test.test(symbolSource)) {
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

  if (isSqlHint) {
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
    } else {
      quickCheck = {
        question: "In SQL, how do you safely find rows where the phone column is empty?",
        options: [
          "WHERE phone IS NULL",
          "WHERE phone = NULL",
        ],
        correctIdx: 0,
        explanation: "NULL means unknown/missing, so = NULL never returns true — always write IS NULL.",
      };
    }
  } else if (trackId === "git") {
    quickCheck = {
      question: "Where should you build and test a new feature before merging into main?",
      options: [
        "On a dedicated feature branch reviewed via Pull Request",
        "Directly on main without testing",
      ],
      correctIdx: 0,
      explanation: "Feature branches isolate changes so `main` stays clean and deployable.",
    };
  } else if (trackId === "cybersec") {
    quickCheck = {
      question: "Where must authentication and permission checks always be enforced?",
      options: [
        "On the backend server using the verified session/token",
        "Only by hiding buttons in the frontend UI",
      ],
      correctIdx: 0,
      explanation: "Anyone can bypass UI buttons with curl/DevTools — server-side authorization is mandatory.",
    };
  } else if (trackId === "llm" || trackId === "ml" || trackId === "aiops" || trackId === "stories") {
    quickCheck = {
      question: "How do you reduce AI hallucinations in production apps?",
      options: [
        "Provide grounded context (RAG) and validate structured outputs",
        "Ask the model to guess without any reference data",
      ],
      correctIdx: 0,
      explanation: "Grounded retrieval plus schema/guardrail validation keeps AI answers accurate and safe.",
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

