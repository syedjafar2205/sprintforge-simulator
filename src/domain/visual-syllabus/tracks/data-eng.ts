import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
  TelemetryCardSpec,
  VisualTrack,
} from "../types";

const st = (
  id: string,
  label: string,
  sub: string,
  state: AppliedStep["stages"][number]["state"],
  badge?: string
): AppliedStep["stages"][number] => ({
  id,
  label,
  sub,
  state,
  ...(badge ? { badge } : {}),
});

const tm = (
  label: string,
  value: string,
  status: TelemetryCardSpec["status"] = "ok"
): TelemetryCardSpec => ({ label, value, status });

const kv = (
  key: string,
  val: string,
  highlight = false
): AppliedStep["stateInspect"][number] => ({
  key,
  val,
  ...(highlight ? { highlight: true } : {}),
});

type StepSpec = {
  tag: AppliedStep["tag"];
  title: string;
  explanation: string;
  caption?: string;
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  zones?: IsoFloorZone[];
  noteCard?: StageNoteCard;
  code: string;
  codeLang?: AppliedVisualLesson["codeLang"];
  activeLines: number[];
  packet: string;
  telemetry: TelemetryCardSpec[];
  stages: AppliedStep["stages"];
  inspect: Array<{ key: string; val: string; highlight?: boolean }>;
};

function makeDataLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string | undefined,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "data_eng",
    id,
    moduleNumber,
    title,
    codeLang,
    ...(runnableSnippet ? { runnableSnippet } : {}),
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      ...(s.caption ? { caption: s.caption } : {}),
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      ...(s.zones ? { zones: s.zones } : {}),
      ...(s.noteCard ? { noteCard: s.noteCard } : {}),
      code: s.code,
      ...(s.codeLang ? { codeLang: s.codeLang } : {}),
      activeLines: s.activeLines,
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect,
    })),
  };
}

export const DATA_ENG_VISUAL_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "data_eng",
  name: "Data Engineering & Lakehouse",
  tagline:
    "Pipelines, Spark, Airflow, Delta/Iceberg, Flink & CDC, Star Schemas, dbt & Data Mesh",
  color: "mint",
  modules: [
    {
      moduleNumber: 1,
      title: "Data Eng Fundamentals",
      lessons: [
        makeDataLesson(
          "de-01-roles-etl-vs-elt",
          1,
          "What Is a Data Pipeline? (Roles & ETL vs ELT)",
          "python",
          `raw_orders = [
    {"id": "ORD-101", "cents": 4990, "status": "paid"},
    {"id": "ORD-102", "cents": None, "status": "failed"},
    {"id": "ORD-103", "cents": 12500, "status": "paid"},
]

def run_elt_pipeline(rows):
    staged = [dict(r, ingested_at="2026-05-01T10:00Z") for r in rows]
    curated = [
        {"order_id": r["id"], "usd": r["cents"] / 100.0}
        for r in staged
        if r["status"] == "paid" and r["cents"] is not None
    ]
    return len(staged), curated

staged_cnt, gold = run_elt_pipeline(raw_orders)
print(f"ELT staged={staged_cnt} raw rows, curated={gold}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is a Data Pipeline & Who Owns Each Layer?",
              explanation:
                "Every app writes live orders into an OLTP database built for fast single-row lookups, not scanning 100M rows for revenue reports. Data Engineers move and reshape data into analytics storage so Analysts and ML Engineers have trustworthy tables.",
              caption: "App OLTP DB -> Data Engineer Pipeline -> Analytics & ML Consumers",
              keyIdea:
                "Data Engineers build reliable plumbing from messy app databases to clean analytical datasets.",
              whatChanged: [
                "Separated analytical scans from live checkout OLTP traffic",
                "Clear handoff: Data Eng ingests & models; Analysts build BI",
              ],
              notice:
                "Never point heavy executive BI dashboards directly at your live production checkout database!",
              zones: [
                { id: "src", label: "App Producer", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "eng", label: "Data Eng Pipeline", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "cns", label: "Analytics & ML", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Data Team Roles at a Glance",
                kind: "cheatsheet",
                rows: [
                  { label: "Data Engineer", value: "Pipelines & Tables", badge: "Infra" },
                  { label: "Analytics Eng", value: "dbt SQL Models", badge: "Modeling" },
                  { label: "Data Analyst", value: "KPIs & Dashboards", badge: "BI" },
                ],
              },
              code: `# Live app DB stays fast for users; pipeline feeds analytics
orders = extract_oltp("orders_db", since="2026-05-01")
load_to_lake("obj://orders-lake/raw/", orders)`,
              activeLines: [2, 3],
              packet: "Pipeline Handoff",
              telemetry: [
                tm("OLTP Impact", "Isolated", "ok"),
                tm("Pipeline Owner", "Data Eng", "ok"),
                tm("Consumers", "BI + ML", "ok"),
              ],
              stages: [
                st("oltp", "App OLTP DB", "Live Orders", "done"),
                st("pipe", "Data Pipeline", "Extract & Clean", "active", "Data Eng"),
                st("bi", "BI & ML Mart", "Fast Analytics", "idle"),
              ],
              inspect: [
                kv("producer", "orders_oltp_db", true),
                kv("owner", "Data Engineering"),
                kv("consumers", "BI, ML Features"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Classic ETL Transforms Before Loading",
              explanation:
                "In legacy ETL, an external server extracts orders, filters nulls in memory, and loads ONLY cleaned rows into the warehouse. If finance changes a metric rule later, the discarded raw history is gone.",
              keyIdea: "ETL saves warehouse space, but discards raw events before storage.",
              whatChanged: [
                "Transform worker drops failed rows before warehouse insert",
                "Raw JSON payload is never persisted in object storage",
              ],
              notice: "Re-running historical backfills in ETL requires re-querying source databases.",
              code: `# Legacy ETL: transform in Python before load
rows = extract_orders(since="2026-05-01")
clean = [normalize(r) for r in rows if r["status"] == "paid"]
warehouse.bulk_insert("fact_orders", clean)`,
              activeLines: [2, 3, 4],
              packet: "Pre-Load Transform",
              telemetry: [
                tm("Raw Retained", "No", "warn"),
                tm("Backfill Cost", "High", "bad"),
                tm("Bottleneck", "ETL Worker", "warn"),
              ],
              stages: [
                st("src", "Source OLTP", "Orders + Clicks", "done"),
                st("xf", "ETL Worker", "Filter & Reshape", "active", "Bottleneck"),
                st("wh", "Warehouse", "Curated Only", "idle"),
              ],
              inspect: [
                kv("pattern", "ETL", true),
                kv("raw_replay", "Unavailable"),
                kv("compute_host", "External Worker"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Modern ELT Lands 100% Raw Data First",
              explanation:
                "ELT copies raw events straight into cheap Managed Object Storage first, then uses elastic SQL or Spark compute to transform on demand. When business rules change, you replay raw history in minutes.",
              keyIdea: "Decoupling storage from compute lets you keep 100% of raw history cheaply.",
              whatChanged: [
                "Raw append lands unmodified in object lake staging",
                "Elastic SQL warehouse transforms in parallel downstream",
              ],
              notice: "Always tag raw rows with `_ingested_at` and `_source_file` metadata.",
              code: `-- Modern ELT: load raw first, transform inside warehouse
COPY INTO raw.orders FROM 'obj://orders-lake/raw/';
CREATE OR REPLACE TABLE mart.daily_gmv AS
SELECT order_date, SUM(amount_cents)/100.0 AS gmv
FROM raw.orders WHERE status = 'paid' GROUP BY 1;`,
              activeLines: [2, 3, 4],
              packet: "Raw Landing",
              telemetry: [
                tm("Raw Retained", "100%", "ok"),
                tm("Elastic Scale", "SQL Engine", "ok"),
                tm("Replayable", "Yes", "ok"),
              ],
              stages: [
                st("src", "Source OLTP", "Raw Append", "done"),
                st("raw", "Object Lake", "Immutable JSON", "done", "Replayable"),
                st("sql", "SQL Transform", "Elastic Compute", "active", "Parallel"),
                st("bi", "GMV Mart", "Dashboard Ready", "idle"),
              ],
              inspect: [
                kv("pattern", "ELT", true),
                kv("raw_replay", "Full History"),
                kv("transform_engine", "Warehouse MPP"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: PII Leakage in Raw ELT Zones",
              explanation:
                "Because ELT dumps everything into raw storage first, unmasked SSNs or payment card tokens can leak into analytics buckets unless scrubbed pre-load via hybrid EtLT.",
              keyIdea: "Use hybrid EtLT: mask or tokenize sensitive PII before landing in the raw lake.",
              whatChanged: [
                "Inline tokenizer hashes emails and strips SSNs pre-write",
                "Compliance boundary stays intact across every lake zone",
              ],
              notice: "Never rely solely on downstream views to hide raw PII from lake IAM roles.",
              code: `# Hybrid EtLT: redact PII before raw lake write
def sanitize_event(ev: dict) -> dict:
    ev["email_hash"] = sha256(ev.pop("email"))
    ev.pop("ssn", None)
    return ev`,
              activeLines: [2, 3, 4],
              packet: "EtLT PII Guard",
              telemetry: [
                tm("PII in Lake", "0 fields", "ok"),
                tm("Compliance", "PCI / HIPAA", "ok"),
                tm("Risk", "Mitigated", "ok"),
              ],
              stages: [
                st("src", "Patient App", "Raw Event", "done"),
                st("mask", "PII Tokenizer", "Hash & Strip", "active", "EtLT Guard"),
                st("raw", "Raw Lake", "Safe Pseudonyms", "done"),
              ],
              inspect: [
                kv("ssn_stored", "Stripped", true),
                kv("email", "SHA-256 Hash"),
                kv("audit_pass", "Verified"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-02-data-ingestion-patterns",
          1,
          "Data Ingestion Patterns (Batch, Micro-Batch & CDC)",
          "python",
          `modes = [
    {"mode": "Batch", "cadence_sec": 86400, "db_load": "Low"},
    {"mode": "Micro-Batch", "cadence_sec": 60, "db_load": "Low"},
    {"mode": "CDC Stream", "cadence_sec": 1, "db_load": "Minimal"},
]
for m in modes:
    print(f"{m['mode']:12s} | lag={m['cadence_sec']}s | source_load={m['db_load']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Choosing Between Scheduled Batch, Micro-Batch & Streaming",
              explanation:
                "Not every table needs sub-second streaming! Daily finance settlements run cheaply as hourly/daily Batch jobs, dashboards needing 1-minute freshness use Micro-Batch, and fraud alerts use continuous Streaming.",
              caption: "Match ingestion latency to business value: Batch (hours) -> Micro-Batch (mins) -> Stream (ms)",
              keyIdea: "Start with the simplest ingestion cadence that meets your consumer freshness SLA.",
              whatChanged: [
                "Mapped three workloads to Batch, Micro-Batch, and Streaming tiers",
                "Avoided running 24/7 streaming clusters for once-a-day CSV drops",
              ],
              notice: "Over-engineering real-time streaming for a weekly executive report wastes 5x compute cost.",
              zones: [
                { id: "bat", label: "Batch (Hours)", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "mic", label: "Micro-Batch (Min)", fromIdx: 1, toIdx: 1, tone: "amber" },
                { id: "str", label: "Streaming (Sec)", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Ingestion Pattern Comparison",
                kind: "bars",
                rows: [
                  { label: "Daily Batch", value: "24h lag · $", pct: 25, badge: "Cheapest" },
                  { label: "Micro-Batch", value: "60s lag · $$", pct: 55, badge: "Balanced" },
                  { label: "Streaming CDC", value: "<1s lag · $$$", pct: 90, badge: "Real-Time" },
                ],
              },
              code: `# Pick ingestion cadence by freshness SLA
sla_config = {
    "daily_finance_close": "batch_cron_02_utc",
    "ops_inventory":       "micro_batch_60s",
    "fraud_scoring":       "continuous_stream",
}`,
              activeLines: [3, 4, 5],
              packet: "SLA Match",
              telemetry: [
                tm("Batch Cost", "1x Base", "ok"),
                tm("Micro-Batch", "60s Lag", "ok"),
                tm("Stream Lag", "< 500 ms", "ok"),
              ],
              stages: [
                st("bat", "Batch Cron", "Hourly / Daily", "done", "Lowest Cost"),
                st("mic", "Micro-Batch", "Every 60 Sec", "active", "Balanced"),
                st("str", "Event Stream", "Sub-Second", "done", "Low Latency"),
              ],
              inspect: [
                kv("batch_lag", "1h - 24h"),
                kv("micro_batch_lag", "30s - 5m", true),
                kv("stream_lag", "< 1s"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Incremental Watermark Pulls vs Full Table Snapshots",
              explanation:
                "Full-extracting a 500M-row table every night saturates network links. Incremental pulls track a high-watermark column (`WHERE updated_at > :last_seen`) so each run fetches only changed rows.",
              keyIdea: "Track a durable high-watermark checkpoint so batch loads stay O(delta), not O(total).",
              whatChanged: [
                "Query filters `updated_at > '2026-05-01T09:00Z'` using index",
                "Run time drops from 45 minutes to 18 seconds",
              ],
              notice: "Always use `>=` with deduplication on tie timestamps so rows sharing the exact boundary second are never skipped.",
              code: `-- Incremental watermark extract (with overlap + dedupe)
SELECT * FROM orders
WHERE updated_at >= :last_watermark - INTERVAL '5 minutes'
ORDER BY updated_at ASC;`,
              activeLines: [2, 3],
              packet: "Watermark Pull",
              telemetry: [
                tm("Rows Read", "12k vs 500M", "ok"),
                tm("Runtime", "18 sec", "ok"),
                tm("Boundary Safe", "5m Overlap", "ok"),
              ],
              stages: [
                st("wm", "Read Watermark", "09:00 UTC", "done"),
                st("sql", "Delta Query", "updated_at >=", "active", "12k Rows"),
                st("mrg", "Merge Target", "Dedup & Commit", "done"),
              ],
              inspect: [
                kv("watermark", "2026-05-01T09:00Z", true),
                kv("overlap_guard", "5 minutes"),
                kv("rows_scanned", "12,400"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: API Rate Limits & Non-Idempotent Retries",
              explanation:
                "Pulling SaaS REST APIs without exponential backoff triggers `429 Too Many Requests`. And appending retries without a deterministic partition overwrite creates duplicate rows!",
              keyIdea: "Honor `Retry-After` headers and write each batch to a date partition atomically.",
              whatChanged: [
                "Added jittered exponential backoff on HTTP 429/503 responses",
                "Partition replace (`INSERT OVERWRITE`) makes retries 100% safe",
              ],
              notice: "Log the exact cursor page token on failure so multi-hour API backfills don't restart from page 1.",
              code: `# Idempotent partition write prevents retry duplicates
write_partition(df, path="obj://lake/api_events/dt=2026-05-01/", mode="overwrite")`,
              activeLines: [2],
              packet: "Idempotent Sink",
              telemetry: [
                tm("Retry Safe", "100%", "ok"),
                tm("429 Backoff", "Exponential", "ok"),
                tm("Duplicates", "0", "ok"),
              ],
              stages: [
                st("api", "SaaS API", "429 -> Backoff", "active", "Jitter"),
                st("buf", "Stage Batch", "dt=2026-05-01", "done"),
                st("s3", "Partition Swap", "Atomic Replace", "done"),
              ],
              inspect: [
                kv("write_mode", "overwrite_partition", true),
                kv("backoff", "exp + jitter"),
                kv("duplicates", "0"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-03-lake-warehouse-lakehouse",
          1,
          "Data Lake vs Warehouse vs Lakehouse",
          "python",
          `platforms = {
    "Data Warehouse": {"format": "Proprietary", "acid": True, "unstructured": False},
    "Data Lake":      {"format": "Open Parquet", "acid": False, "unstructured": True},
    "Lakehouse":      {"format": "Open Iceberg/Delta", "acid": True, "unstructured": True},
}
for name, p in platforms.items():
    print(f"{name:15s} | format={p['format']:18s} | ACID={p['acid']} | ML/Files={p['unstructured']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Data Warehouse: Fast SQL & ACID, Locked Storage",
              explanation:
                "Traditional Data Warehouses give analysts blazing SQL speed and ACID transactions, but store data in proprietary closed tables—making direct Python ML training on images, logs, or raw Parquet expensive.",
              caption: "Warehouse = fast governed BI SQL; Lake = cheap open files; Lakehouse = both in one tier",
              keyIdea: "Warehouses excel at structured SQL BI, but struggle with unstructured AI/ML data.",
              whatChanged: [
                "Structured tables indexed in proprietary columnar storage",
                "ML team must export Parquet copies back out to object storage",
              ],
              notice: "Copying data between a warehouse and a separate ML data lake doubles storage and governance drift.",
              zones: [
                { id: "wh", label: "Warehouse Tier", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "ml", label: "ML Export Gap", fromIdx: 2, toIdx: 2, tone: "rose" },
              ],
              noteCard: {
                title: "Architecture Comparison Matrix",
                kind: "cheatsheet",
                rows: [
                  { label: "Warehouse", value: "ACID + Fast SQL", badge: "Closed" },
                  { label: "Raw Data Lake", value: "Cheap + Unstruct", badge: "No ACID" },
                  { label: "Lakehouse", value: "ACID + Open + ML", badge: "Best Both" },
                ],
              },
              code: `-- Warehouse excels at structured BI, but locks tables
CREATE TABLE analytics.sales_fact (
    order_id STRING, amount DECIMAL(10,2), region STRING
);`,
              activeLines: [2, 3],
              packet: "Closed Warehouse",
              telemetry: [
                tm("SQL Speed", "Very Fast", "ok"),
                tm("ACID Tx", "Yes", "ok"),
                tm("Open Format", "Locked", "warn"),
              ],
              stages: [
                st("ing", "ETL Loader", "Structured Only", "done"),
                st("wh", "Warehouse", "Proprietary Col", "active", "Fast SQL"),
                st("ml", "ML Pipeline", "Needs Export", "error", "2x Copy"),
              ],
              inspect: [
                kv("acid", "True"),
                kv("unstructured_ml", "Unsupported", true),
                kv("format", "Proprietary"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Raw Data Lake: Infinite Open Storage, No Transactions",
              explanation:
                "Data Lakes store cheap Parquet, JSON, images, and audio on Managed Object Storage. Anyone (Spark, Trino, PyTorch) can read the files—but without a transaction log, concurrent updates turn lakes into 'data swamps'.",
              keyIdea: "Raw Data Lakes unlock low-cost scale and ML files, but lack ACID consistency.",
              whatChanged: [
                "Raw Parquet and image files land directly in cheap object buckets",
                "Concurrent overwrites risk dirty reads and corrupt folder states",
              ],
              notice: "Deleting a single GDPR user row in a raw Parquet lake requires rewriting entire date folders.",
              code: `# Raw Data Lake: open files, but zero ACID guarantees
spark.read.parquet("obj://lake/raw/events/").write.mode("append").parquet(out)`,
              activeLines: [2],
              packet: "Raw Object Lake",
              telemetry: [
                tm("Storage Cost", "Very Low", "ok"),
                tm("AI/ML Files", "Supported", "ok"),
                tm("ACID Safety", "None", "bad"),
              ],
              stages: [
                st("raw", "All Data Types", "Parquet + Media", "done"),
                st("obj", "Object Store", "No Tx Log", "error", "Data Swamp"),
                st("eng", "Spark/PyTorch", "Dirty Read Risk", "idle"),
              ],
              inspect: [
                kv("storage_cost", "Pennies/TB", true),
                kv("acid_tx", "False"),
                kv("gdpr_delete", "Hard"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Lakehouse: Open Parquet + ACID Metadata Log = One Unified Copy",
              explanation:
                "A Lakehouse adds an open metadata layer (Delta Lake or Apache Iceberg) directly over Managed Object Storage. Now BI SQL engines AND PyTorch ML trainers read the exact same governed, ACID-safe tables with zero duplication.",
              keyIdea: "Lakehouse merges warehouse ACID reliability with open data lake cost and AI flexibility.",
              whatChanged: [
                "Single Iceberg/Delta copy serves both SQL BI and Spark ML",
                "ACID commits, time travel, and row-level deletes work on object storage",
              ],
              notice: "Open table formats prevent vendor lock-in: Spark, Flink, DuckDB, and Trino all query the same table.",
              code: `-- Unified Lakehouse table: ACID SQL + direct ML Parquet access
CREATE TABLE lakehouse.orders (
    order_id STRING, amount DOUBLE, event_ts TIMESTAMP
) USING iceberg PARTITIONED BY (days(event_ts));`,
              activeLines: [2, 3, 4],
              packet: "Unified Lakehouse",
              telemetry: [
                tm("Copies Kept", "1 Single Copy", "ok"),
                tm("ACID + SQL", "Full Support", "ok"),
                tm("Vendor Lock", "Zero (Open)", "ok"),
              ],
              stages: [
                st("obj", "Object Storage", "Open Parquet", "done"),
                st("log", "Iceberg/Delta", "ACID Snapshot", "active", "Unified"),
                st("use", "SQL BI + ML", "Zero Duplication", "done"),
              ],
              inspect: [
                kv("architecture", "Lakehouse", true),
                kv("engines", "SQL + Spark + ML"),
                kv("acid_commits", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Uncatalogued Shadow Lakes Without Governance",
              explanation:
                "Even with Lakehouse tables, letting 10 teams dump tables into random object prefixes without a central metastore/catalog breaks discovery and access control.",
              keyIdea: "Always front Lakehouse tables with a unified Data Catalog for schema, lineage, and RBAC.",
              whatChanged: [
                "Registered every table in a central Iceberg REST / Unity-style catalog",
                "Row-level and column-level permissions enforced across all engines",
              ],
              notice: "Catalog governance ensures one source of truth for permissions regardless of query engine.",
              code: `-- Query through governed catalog instead of raw bucket paths
SELECT region, SUM(amount) FROM prod_catalog.sales.orders GROUP BY 1;`,
              activeLines: [2],
              packet: "Catalog Guard",
              telemetry: [
                tm("Discovery", "Central Catalog", "ok"),
                tm("Access Policy", "Enforced", "ok"),
                tm("Shadow Files", "Blocked", "ok"),
              ],
              stages: [
                st("cat", "Central Catalog", "Auth + Schema", "active", "Governed"),
                st("ice", "Iceberg Tables", "Scoped Reads", "done"),
                st("bi", "Analysts & ML", "Trusted Access", "done"),
              ],
              inspect: [
                kv("catalog", "prod_catalog", true),
                kv("raw_path_access", "Restricted"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Apache Spark & PySpark",
      lessons: [
        makeDataLesson(
          "de-04-spark-driver-executors-stages",
          2,
          "Driver, Executors, Stages & Tasks",
          "python",
          `partitions = [[12, 8, 5], [20, 4], [15, 10, 6]]
# Narrow map runs locally inside each executor partition
mapped = [[x * 2 for x in part] for part in partitions]
# Wide reduce aggregates across partitions back to driver
total = sum(sum(part) for part in mapped)
print("Mapped partitions:", mapped)
print("Final total:", total)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Driver Coordinates the DAG; Executors Process Partitions",
              explanation:
                "When you submit a Spark job, the Driver builds the execution DAG and requests Executor containers from the Cluster Manager. Each Executor holds data partitions in memory and runs parallel Tasks across CPU cores.",
              caption: "Driver (Control Plane) schedules Tasks onto distributed Executors (Data Plane)",
              keyIdea: "The Driver plans and schedules; Executors perform all distributed data processing.",
              whatChanged: [
                "Driver compiles DataFrame logic into a physical DAG",
                "Cluster Manager provisions 4 Executors with 4 Task slots each",
              ],
              notice: "Never call `.collect()` on a billion-row DataFrame—it pulls all rows into Driver RAM and crashes!",
              zones: [
                { id: "ctl", label: "Control Plane", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "dat", label: "Data Plane Workers", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Spark Execution Hierarchy",
                kind: "cheatsheet",
                rows: [
                  { label: "Job", value: "1 per Spark Action", badge: "Top" },
                  { label: "Stage", value: "Split at Shuffles", badge: "DAG" },
                  { label: "Task", value: "1 per Partition", badge: "Core" },
                ],
              },
              code: `spark = SparkSession.builder.appName("EventsRollup").getOrCreate()
df = spark.read.parquet("obj://lake/events/")
summary = df.filter("status = 200").groupBy("region").count()`,
              activeLines: [1, 2, 3],
              packet: "DAG Planning",
              telemetry: [
                tm("Executors", "4 Nodes", "ok"),
                tm("Task Slots", "16 Cores", "ok"),
                tm("Evaluation", "Lazy DAG", "ok"),
              ],
              stages: [
                st("drv", "Spark Driver", "Plans Task DAG", "active", "Control"),
                st("cm", "Cluster Mgr", "Allocates Nodes", "done"),
                st("ex", "4 Executors", "16 Task Slots", "idle"),
              ],
              inspect: [
                kv("driver_role", "DAG + Scheduler", true),
                kv("executors", "4 x 4 cores"),
                kv("tasks_per_part", "1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Narrow Transformations Pipeline With Zero Network I/O",
              explanation:
                "Operations like `filter()`, `select()`, and `withColumn()` depend only on rows inside the SAME partition. Spark fuses them into a single Stage using Whole-Stage CodeGen with zero network traffic.",
              keyIdea: "Narrow transformations pipeline in RAM inside one partition at maximum speed.",
              whatChanged: [
                "Filter and column math fused into Stage 0 Task loops",
                "Zero bytes shuffled across the cluster network",
              ],
              notice: "Push `filter()` as early as possible so Parquet skips unread row groups automatically.",
              code: `# Stage 0: Narrow ops fused into one fast loop
stage0 = (
    df.filter("event_date = '2026-05-01'")
      .withColumn("latency_sec", col("latency_ms") / 1000.0)
)`,
              activeLines: [3, 4],
              packet: "Narrow Pipeline",
              telemetry: [
                tm("Shuffle Bytes", "0 MB", "ok"),
                tm("Stage", "Stage 0", "ok"),
                tm("CodeGen", "Fused", "ok"),
              ],
              stages: [
                st("p1", "Partition 1", "Filter + Map", "active", "Local CPU"),
                st("p2", "Partition 2", "Filter + Map", "active", "Local CPU"),
                st("p3", "Partition 3", "Filter + Map", "active", "Local CPU"),
              ],
              inspect: [
                kv("transform_type", "Narrow", true),
                kv("network_io", "0 bytes"),
                kv("stage_boundary", "None"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Wide Transformations Trigger Shuffle Stage Boundaries",
              explanation:
                "A `groupBy('region').count()` requires matching keys from ALL partitions to meet on the same Executor. Spark writes shuffle files to disk, exchanges data over the network, and starts Stage 1.",
              keyIdea: "Wide ops (`groupBy`, `join`, `repartition`) cut the DAG into separate Stages via disk/network shuffle.",
              whatChanged: [
                "Stage 0 writes hash-partitioned shuffle blocks to local NVMe",
                "Stage 1 fetches matching `region` blocks to compute counts",
              ],
              notice: "Every Action (`write`, `count`, `show`) triggers a Job divided into Stages at each shuffle.",
              code: `# Wide transform creates Stage 0 -> Shuffle -> Stage 1
counts = stage0.groupBy("region").count()
counts.write.mode("overwrite").parquet("obj://lake/gold/regions/")`,
              activeLines: [2, 3],
              packet: "Shuffle Stage",
              telemetry: [
                tm("Stages", "Stage 0 -> 1", "warn"),
                tm("Shuffle I/O", "Disk + Net", "warn"),
                tm("Output", "Written", "ok"),
              ],
              stages: [
                st("s0", "Stage 0 Map", "Write Shuffle", "done"),
                st("shf", "Network Shuffle", "Hash By Region", "active", "Boundary"),
                st("s1", "Stage 1 Reduce", "Sum & Write", "idle"),
              ],
              inspect: [
                kv("stage_cut", "groupBy('region')", true),
                kv("shuffle_io", "Active"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Driver OOM From `.collect()` or `.toPandas()`",
              explanation:
                "Calling `df.collect()` or `df.toPandas()` on a 40 GB DataFrame tries to serialize every executor partition onto the single Driver JVM—crashing the job with `OutOfMemoryError`.",
              keyIdea: "Aggregate or `.limit()` before pulling results to the Driver; write large outputs directly from Executors.",
              whatChanged: [
                "Replaced `df.collect()` with `df.write.parquet(...)` from Executors",
                "Driver memory stays under 1 GB throughout 40 GB job",
              ],
              notice: "Use `df.show(20)` or `df.take(20)` when inspecting samples interactively.",
              code: `# BAD: pulls 40 GB into single Driver node -> OOM!
# rows = huge_df.collect()
# GOOD: Executors write directly in parallel
huge_df.write.mode("overwrite").parquet("obj://lake/curated/out/")`,
              activeLines: [4],
              packet: "Driver OOM Guard",
              telemetry: [
                tm("Driver RAM", "820 MB Safe", "ok"),
                tm("Write Path", "Parallel Exec", "ok"),
                tm("OOM Risk", "0%", "ok"),
              ],
              stages: [
                st("bad", ".collect()", "40GB -> Driver!", "error", "Driver OOM"),
                st("fix", "Exec Write", "Parallel Sinks", "active", "Safe"),
                st("ok", "Job Success", "Zero Spill", "done"),
              ],
              inspect: [
                kv("driver_ram", "820 MB", true),
                kv("pattern", "Executor Parallel Write"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-05-spark-dataframes-catalyst",
          2,
          "DataFrames & Lazy Catalyst Execution Plan",
          "python",
          `plan = [
    "1. Unresolved Logical Plan (User Code)",
    "2. Analyzed Logical Plan (Catalog Schema Check)",
    "3. Optimized Logical Plan (Predicate Pushdown + Projection)",
    "4. Physical Plan (Cost-Based Join Selection + CodeGen)",
]
for step in plan:
    print(step)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Lazy Evaluation Builds a Recipe Before Touching Any Bytes",
              explanation:
                "When you write `df.select(...).filter(...)`, Spark executes ZERO data reads immediately. Instead, it records a logical graph and waits until an Action (`count()`, `write()`) so Catalyst can optimize the entire pipeline holistically.",
              keyIdea: "Transformations are lazy recipes; Actions trigger execution after full-pipeline optimization.",
              whatChanged: [
                "DataFrame chain captured as an Unresolved Logical Plan",
                "Zero disk or network I/O occurs until `.write()` runs",
              ],
              notice: "Because evaluation is lazy, calling `.explain(True)` lets you inspect the exact physical plan before running!",
              code: `# Transformations are lazy — no bytes read yet!
clean = (
    spark.read.parquet("obj://lake/orders/")
    .select("order_id", "country", "amount")
    .filter("country = 'US'")
)
clean.explain(mode="formatted")`,
              activeLines: [2, 3, 4, 5],
              packet: "Lazy Recipe",
              telemetry: [
                tm("Bytes Read", "0 MB (Lazy)", "ok"),
                tm("Optimizer", "Catalyst", "ok"),
                tm("Plan Mode", "Formatted", "ok"),
              ],
              stages: [
                st("usr", "PySpark Code", "select + filter", "done"),
                st("cat", "Catalyst AST", "Logical Graph", "active", "Lazy"),
                st("act", "Action Wait", "No I/O Yet", "idle"),
              ],
              inspect: [
                kv("evaluated", "False (Lazy)", true),
                kv("optimizer", "Catalyst"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Predicate Pushdown & Column Pruning Slash I/O 90%",
              explanation:
                "Even if you apply `.filter('country = US')` AFTER a projection, Catalyst pushes the filter down into the Parquet reader (`PushedFilters`) and prunes unused columns—skipping 90% of file bytes on disk.",
              keyIdea: "Catalyst pushes filters and column selection directly into Parquet file headers.",
              whatChanged: [
                "Pruned 42 unused columns down to 3 needed columns",
                "Parquet row-group min/max stats skipped 85% of chunks",
              ],
              notice: "Keep filters as native Spark SQL expressions rather than opaque Python UDFs so pushdown still works!",
              code: `# Catalyst rewrites: Read ONLY 3 cols + push filter to Parquet
# FileScan parquet [order_id, country, amount]
# PushedFilters: [IsNotNull(country), EqualTo(country,US)]`,
              activeLines: [2, 3],
              packet: "Pushdown Prune",
              telemetry: [
                tm("Cols Read", "3 / 45", "ok"),
                tm("Row Groups", "85% Skipped", "ok"),
                tm("Speedup", "9.4x", "ok"),
              ],
              stages: [
                st("opt", "Catalyst Rule", "Push Filter Down", "done"),
                st("prq", "Parquet Scan", "Read 3 Cols Only", "active", "90% Less I/O"),
                st("cpu", "CodeGen Loop", "Fast Vectorized", "done"),
              ],
              inspect: [
                kv("pushed_filters", "EqualTo(country,US)", true),
                kv("pruned_cols", "42 skipped"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Python UDFs Break Catalyst & Tungsten Memory",
              explanation:
                "Using a row-by-row `@udf` forces Spark to serialize rows out of JVM Tungsten off-heap memory into a Python worker process via pickle—often slowing jobs 10x–30x and blocking filter pushdown.",
              keyIdea: "Prefer built-in `pyspark.sql.functions` (or Pandas/Arrow vectorized UDFs) over standard Python UDFs.",
              whatChanged: [
                "Replaced Python `@udf` string parser with native `F.regexp_extract`",
                "Job runtime dropped from 14 minutes to 38 seconds",
              ],
              notice: "Standard Python UDFs are black boxes to Catalyst; built-in SQL functions run inside compiled JVM bytecode.",
              code: `# BAD: serializes every row JVM -> Python worker!
# @udf("string") def clean_code(s): return s.strip().upper()
# GOOD: runs natively inside JVM Tungsten engine
df.withColumn("code", F.upper(F.trim(F.col("code"))))`,
              activeLines: [4],
              packet: "Native SQL Fn",
              telemetry: [
                tm("JVM->Py Copy", "0 Rows", "ok"),
                tm("Runtime", "14m -> 38s", "ok"),
                tm("Tungsten", "Enabled", "ok"),
              ],
              stages: [
                st("bad", "Python @udf", "Pickle Slowdown", "error", "10x Slower"),
                st("nat", "F.upper/trim", "JVM Bytecode", "active", "22x Faster"),
                st("ok", "Stage Finish", "38 Seconds", "done"),
              ],
              inspect: [
                kv("udf_bypass", "Native F.upper", true),
                kv("speedup", "22x"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-06-spark-shuffles-partitioning-caching",
          2,
          "Shuffles, Partitioning & Caching",
          "python",
          `total_bytes = 24_000_000_000  # 24 GB
target_part_bytes = 128_000_000  # 128 MB sweet spot
ideal_partitions = total_bytes // target_part_bytes
print(f"Ideal partitions for 24 GB: {ideal_partitions} (~128 MB each)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Right-Sizing Partitions (128 MB Sweet Spot)",
              explanation:
                "Too few partitions (e.g., 4 partitions for 24 GB) cause 6 GB tasks that spill to disk and OOM. Too many (50,000 tiny 500 KB tasks) waste seconds per task on scheduler overhead. Target ~128 MB per partition.",
              keyIdea: "Healthy Spark parallelism keeps each partition around 100–200 MB in memory.",
              whatChanged: [
                "Adjusted shuffle partitions from default 200 to match 24 GB volume",
                "Eliminated disk spill and tiny-task scheduling tax",
              ],
              notice: "Watch the Spark UI 'Shuffle Spill (Memory / Disk)' metric—any disk spill slows tasks dramatically.",
              code: `# Size partitions to ~128 MB each (not default 200 blindly)
spark.conf.set("spark.sql.shuffle.partitions", "192")
df.repartition(192, "tenant_id")`,
              activeLines: [2, 3],
              packet: "128MB Sizing",
              telemetry: [
                tm("Part Size", "~125 MB", "ok"),
                tm("Disk Spill", "0 MB", "ok"),
                tm("Task Skew", "Balanced", "ok"),
              ],
              stages: [
                st("in", "24 GB Input", "Hash Partition", "done"),
                st("prt", "192 Parts", "125 MB Each", "active", "Sweet Spot"),
                st("cpu", "16 Cores", "Zero Spill", "done"),
              ],
              inspect: [
                kv("target_part_mb", "128 MB", true),
                kv("partitions", "192"),
                kv("disk_spill", "0 B"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. `repartition(n)` vs `coalesce(n)` Before Writing Files",
              explanation:
                "`repartition(n)` does a full network shuffle to produce evenly sized partitions (good for scaling up or balancing skew). `coalesce(n)` merges partitions locally WITHOUT a full shuffle—ideal for shrinking 500 small partitions into 10 files right before write.",
              keyIdea: "Use `coalesce()` to shrink partitions cheaply before write; use `repartition()` when you need a full rebalance.",
              whatChanged: [
                "Replaced `repartition(10)` before write with `coalesce(10)`",
                "Eliminated an unnecessary full-cluster shuffle before Parquet output",
              ],
              notice: "Because `coalesce()` skips the shuffle, it can narrow upstream parallelism if called immediately after a heavy transform!",
              code: `# Merge 500 tiny partitions -> 10 clean output files with ZERO shuffle
clean_df.coalesce(10).write.mode("overwrite").parquet(out_path)`,
              activeLines: [2],
              packet: "Coalesce Write",
              telemetry: [
                tm("Output Files", "10 Clean", "ok"),
                tm("Extra Shuffle", "0 Bytes", "ok"),
                tm("Write Speed", "2.8x Faster", "ok"),
              ],
              stages: [
                st("mny", "500 Parts", "Small Output", "done"),
                st("coa", "coalesce(10)", "Local Merge", "active", "No Shuffle"),
                st("out", "10 Parquet", "Clean Bucket", "done"),
              ],
              inspect: [
                kv("operator", "coalesce(10)", true),
                kv("shuffle_avoided", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Caching Everything Burns Executor RAM & Spills",
              explanation:
                "Calling `.cache()` on a DataFrame used only ONCE wastes memory and serialization CPU. Cache ONLY when an expensive cleaned DataFrame is reused by 2+ downstream branches—and always `.unpersist()` when done.",
              keyIdea: "Cache only multi-use DataFrames; use `MEMORY_AND_DISK` and unpersist after the branch completes.",
              whatChanged: [
                "Cached `base_features` once before splitting into 3 ML outputs",
                "Unpersisted immediately afterward to free Executor heap",
              ],
              notice: "Remember `.cache()` is lazy too—the cache populates only on the first Action.",
              code: `base_features = expensive_join_df.persist(StorageLevel.MEMORY_AND_DISK)
write_model_a(base_features)
write_model_b(base_features)
base_features.unpersist()`,
              activeLines: [1, 4],
              packet: "Smart Cache",
              telemetry: [
                tm("Reused", "2 Branches", "ok"),
                tm("Recompute", "0x", "ok"),
                tm("RAM Freed", "Unpersisted", "ok"),
              ],
              stages: [
                st("per", "persist()", "Pin Shared DF", "done"),
                st("use", "2 Actions", "Read From RAM", "active", "Cached Hit"),
                st("fre", "unpersist()", "Heap Released", "done"),
              ],
              inspect: [
                kv("storage_level", "MEMORY_AND_DISK", true),
                kv("reuse_count", "2"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-07-spark-skew-joins-aqe",
          2,
          "Tuning Data Skew, Broadcast Joins & AQE",
          "python",
          `tasks_ms = [4100, 4200, 3900, 4050, 294000]  # 1 straggler!
median_ms = sorted(tasks_ms)[len(tasks_ms) // 2]
skew_ratio = max(tasks_ms) / median_ms
print(f"Median={median_ms}ms | Max={max(tasks_ms)}ms | Skew={skew_ratio:.1f}x")`,
          [
            {
              tag: "WATCH OUT",
              title: "1. The 99%-Done Straggler Task Problem (Data Skew)",
              explanation:
                "When 95% of clicks belong to `user_id = 'guest'` or one huge merchant, hashing by `merchant_id` sends 100M rows to Task #14 while 199 other tasks finish in 4 seconds and sit idle waiting.",
              keyIdea: "One skewed hot key stalls the entire Stage because Spark waits for the slowest Task.",
              whatChanged: [
                "199 tasks finished in 4s; Task #14 processed 90% of rows for 5m",
                "Cluster CPU utilization dropped to 2% during tail wait",
              ],
              notice: "Check `NULL` join keys first—thousands of `NULL` keys hash to the exact same partition!",
              code: `-- Check for skewed hot keys or NULLs before joining!
SELECT merchant_id, COUNT(*) AS cnt
FROM raw.orders GROUP BY 1 ORDER BY 2 DESC LIMIT 5;`,
              activeLines: [2, 3],
              packet: "Skew Diagnosis",
              telemetry: [
                tm("199 Tasks", "4.1 sec", "ok"),
                tm("Task #14", "294 sec", "bad"),
                tm("Skew Ratio", "72x", "bad"),
              ],
              stages: [
                st("t1", "Tasks 0..198", "Done in 4s", "done"),
                st("t14", "Task #14 Hot", "90% of Rows!", "error", "Straggler"),
                st("wait", "Stage Barrier", "Blocked 5m", "idle"),
              ],
              inspect: [
                kv("hot_key", "guest / top_tenant", true),
                kv("max_task_sec", "294s"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Broadcast Hash Join Eliminates Shuffles for Small Dimensions",
              explanation:
                "Joining a 500M-row `fact_orders` table against a 40 MB `dim_merchants` table via Shuffle Sort-Merge Join moves 500M rows across the network. `broadcast(dim)` copies the 40 MB table to every Executor once—zero shuffle on the big table!",
              keyIdea: "Broadcast small dimension tables (< 100 MB) so the large fact table never shuffles.",
              whatChanged: [
                "Rewrote SortMergeJoin to BroadcastHashJoin",
                "Fact table stayed completely local; runtime dropped 12x",
              ],
              notice: "Avoid broadcasting tables larger than ~200 MB or Driver/Executor memory can OOM.",
              code: `from pyspark.sql.functions import broadcast

joined = fact_orders.join(broadcast(dim_merchants), "merchant_id")`,
              activeLines: [3],
              packet: "Broadcast Join",
              telemetry: [
                tm("Fact Shuffle", "0 Bytes", "ok"),
                tm("Dim Broadcast", "40 MB", "ok"),
                tm("Join Time", "18s vs 4m", "ok"),
              ],
              stages: [
                st("dim", "40MB Dim", "Send to All", "done", "Broadcast"),
                st("fct", "500M Facts", "Zero Shuffle", "active", "Local Hash"),
                st("out", "Joined Out", "12x Faster", "done"),
              ],
              inspect: [
                kv("join_strategy", "BroadcastHashJoin", true),
                kv("fact_shuffled", "0 MB"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Adaptive Query Execution (AQE) Splits Skewed Partitions Live",
              explanation:
                "Spark 3+ Adaptive Query Execution (AQE) inspects real shuffle byte sizes at runtime, dynamically coalesces tiny partitions, converts Sort-Merge joins to Broadcast, and splits skewed hot partitions automatically.",
              keyIdea: "Enable AQE (`spark.sql.adaptive.enabled = true`) so Spark auto-tunes plans using runtime stats.",
              whatChanged: [
                "AQE detected Task #14 held 8 GB and split it into 16 sub-tasks",
                "Stage wall-clock time fell from 294s to 24s automatically",
              ],
              notice: "For extreme non-AQE aggregations, key salting (`concat(key, '_', rand()%16)`) spreads hot keys manually.",
              code: `spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")`,
              activeLines: [1, 2, 3],
              packet: "AQE Skew Split",
              telemetry: [
                tm("AQE", "Enabled", "ok"),
                tm("Hot Split", "1 -> 16 Sub", "ok"),
                tm("Wall Time", "294s -> 24s", "ok"),
              ],
              stages: [
                st("stat", "Runtime Stats", "Detects 8GB Key", "done"),
                st("aqe", "AQE Planner", "Splits Skew 16x", "active", "Auto-Tuned"),
                st("ok", "Balanced Run", "24s Finish", "done"),
              ],
              inspect: [
                kv("aqe_enabled", "true", true),
                kv("skew_join_split", "16 sub-tasks"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Pipeline Orchestration",
      lessons: [
        makeDataLesson(
          "de-08-airflow-scheduler-dags",
          3,
          "Airflow Scheduler, Executor & DAGs",
          "python",
          `dag = {"extract": ["clean_silver"], "clean_silver": ["build_gold"], "build_gold": []}
order = []
visited = set()
def topo(node):
    if node in visited:
        return
    visited.add(node)
    order.append(node)
    for nxt in dag[node]:
        topo(nxt)
topo("extract")
print("DAG Execution Order:", " -> ".join(order))`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is a DAG? (Directed Acyclic Graph)",
              explanation:
                "Pipelines have strict ordering: you must land Bronze before Silver, and Silver before Gold. A DAG defines tasks as nodes and dependencies (`>>`) as one-way arrows with NO cycles—preventing infinite loops.",
              caption: "Scheduler checks Metadata DB -> Queues Ready Tasks -> Workers Execute DAG",
              keyIdea: "Airflow orchestrates WHEN tasks run and in WHAT order—it shouldn't crunch gigabytes itself.",
              whatChanged: [
                "Defined `extract >> transform_silver >> publish_gold` dependencies",
                "Cycle check passes; downstream tasks wait for upstream success",
              ],
              notice: "Keep heavy compute in Spark, dbt, or SQL—use Airflow strictly as the lightweight control plane.",
              zones: [
                { id: "ctl", label: "Airflow Control", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "wrk", label: "External Compute", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Airflow Core Components",
                kind: "cheatsheet",
                rows: [
                  { label: "Scheduler", value: "Reads DAGs & queues", badge: "Brain" },
                  { label: "Metadata DB", value: "Task states & logs", badge: "Postgres" },
                  { label: "Executor", value: "K8s / Celery workers", badge: "Runners" },
                ],
              },
              code: `with DAG("daily_orders_elt", schedule="@daily", catchup=False) as dag:
    t1 = SparkSubmitOperator(task_id="bronze_ingest", ...)
    t2 = BashOperator(task_id="dbt_silver_gold", bash_command="dbt build")
    t1 >> t2`,
              activeLines: [1, 4],
              packet: "DAG Definition",
              telemetry: [
                tm("Graph Cycles", "0 (Acyclic)", "ok"),
                tm("Schedule", "@daily", "ok"),
                tm("Control Plane", "Airflow", "ok"),
              ],
              stages: [
                st("sch", "Scheduler", "Parses DAG File", "active", "Control"),
                st("mdb", "Metadata DB", "Tracks States", "done"),
                st("wrk", "Workers/K8s", "Runs t1 -> t2", "idle"),
              ],
              inspect: [
                kv("dag_id", "daily_orders_elt", true),
                kv("dependency", "t1 >> t2"),
                kv("compute_host", "Spark / dbt"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Scheduler, Metadata DB & Kubernetes/Celery Executors",
              explanation:
                "The Scheduler polls the Metadata DB for tasks whose schedule arrived and upstream parents succeeded, pushes them to the Executor queue, and workers run each task in an isolated container.",
              keyIdea: "Separating Scheduler from Workers lets you scale task concurrency horizontally on Kubernetes.",
              whatChanged: [
                "Scheduler marks `bronze_ingest` Queued after midnight data interval",
                "KubernetesExecutor spins up an isolated Pod for the task",
              ],
              notice: "Never run heavy top-level SQL/HTTP calls outside task functions—the Scheduler parses the DAG file every 30s!",
              code: `# BAD: runs every 30s inside Scheduler parse loop!
# rows = requests.get("https://api.internal/meta").json()
# GOOD: fetch inside @task so ONLY workers run it!
@task
def fetch_api_meta():
    return requests.get("https://api.internal/meta").json()`,
              activeLines: [4, 5, 6],
              packet: "Task Dispatch",
              telemetry: [
                tm("Parse Time", "45 ms", "ok"),
                tm("Executor", "K8s Pods", "ok"),
                tm("Isolation", "Per-Task Pod", "ok"),
              ],
              stages: [
                st("sch", "Scheduler", "Fast 45ms Parse", "done"),
                st("exe", "K8s Executor", "Spawn Task Pod", "active", "Isolated"),
                st("fin", "Metadata DB", "Mark Success", "done"),
              ],
              inspect: [
                kv("executor", "KubernetesExecutor", true),
                kv("scheduler_safe", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Passing Huge Datasets Through XComs",
              explanation:
                "Airflow XComs store small metadata in the Metadata Postgres DB. Pushing a 200 MB DataFrame via `return df` crashes Postgres! Pass only the object storage URI (`obj://lake/tmp/batch.parquet`) between tasks.",
              keyIdea: "Pass file paths or table partitions in XComs—never raw data rows.",
              whatChanged: [
                "Switched XCom payload from raw JSON rows to 64-byte object path",
                "Metadata DB size and latency remain flat",
              ],
              notice: "Also set `catchup=False` unless you intentionally want 365 historical runs triggered on first deploy!",
              code: `@task
def extract_to_lake(ds=None):
    uri = f"obj://lake/tmp/orders_{ds}.parquet"
    write_parquet(uri)
    return uri  # Only pass the tiny URI via XCom!`,
              activeLines: [3, 5],
              packet: "URI-Only XCom",
              telemetry: [
                tm("XCom Size", "64 bytes", "ok"),
                tm("DB Bloat", "0 MB", "ok"),
                tm("Catchup", "Controlled", "ok"),
              ],
              stages: [
                st("bad", "Raw DF XCom", "200MB -> DB!", "error", "Crashes DB"),
                st("uri", "Return URI", "64-Byte Path", "active", "Safe XCom"),
                st("nxt", "Next Task", "Reads Bucket", "done"),
              ],
              inspect: [
                kv("xcom_payload", "obj://...parquet", true),
                kv("size_bytes", "64"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-09-airflow-retries-backfills-slas",
          3,
          "Retries, Idempotent Backfills & SLAs",
          "python",
          `partitions = {}
def run_day_task(logical_date, rows):
    # Idempotent: overwrite ONLY logical_date partition
    partitions[logical_date] = list(rows)
    return len(partitions[logical_date])

run_day_task("2026-05-01", ["o1", "o2"])
run_day_task("2026-05-01", ["o1", "o2"])  # Safe re-run!
print("Rows after 2 runs (still 2!):", partitions["2026-05-01"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Logical Date (`ds`) vs Execution Wall-Clock Time",
              explanation:
                "In Airflow, a DAG run for `2026-05-01` runs right after the day closes on `2026-05-02 00:05`. Always filter SQL/files using `{{ ds }}` (the logical data interval), NEVER `datetime.now()`!",
              keyIdea: "Using `{{ ds }}` makes backfilling last month's data identical to running today's batch.",
              whatChanged: [
                "Replaced `date.today()` with Airflow's `ds` logical date parameter",
                "Re-running May 1st three months later processes May 1st data cleanly",
              ],
              notice: "Using `datetime.now()` inside a pipeline breaks historical backfills permanently.",
              code: `-- Deterministic partition query using logical date {{ ds }}
INSERT OVERWRITE TABLE silver.daily_orders PARTITION (dt = '{{ ds }}')
SELECT * FROM bronze.orders WHERE DATE(created_at) = '{{ ds }}';`,
              activeLines: [2, 3],
              packet: "Logical Date {{ ds }}",
              telemetry: [
                tm("Backfill Safe", "Deterministic", "ok"),
                tm("Clock Used", "{{ ds }}", "ok"),
                tm("Drift Risk", "0%", "ok"),
              ],
              stages: [
                st("ds", "Interval {{ ds }}", "2026-05-01", "done"),
                st("sql", "Filter & Write", "dt = 2026-05-01", "active", "Partitioned"),
                st("ok", "Repeatable", "Same Output", "done"),
              ],
              inspect: [
                kv("logical_date", "2026-05-01", true),
                kv("uses_now", "False"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Retries with Exponential Backoff & Idempotent Writes",
              explanation:
                "Transient network blips shouldn't wake up on-call. Configure `retries=3` with `retry_exponential_backoff=True`. Because the write replaces ONLY partition `dt={{ ds }}`, retrying after a partial fail leaves zero duplicates.",
              keyIdea: "Retries only work safely when every task is idempotent (re-running yields the exact same result).",
              whatChanged: [
                "Added 3 exponential retries (1m -> 2m -> 4m) on transient errors",
                "Atomic partition overwrite guarantees zero duplicate rows on retry",
              ],
              notice: "Never use `INSERT INTO` without deleting/overwriting the target `ds` partition first!",
              code: `default_args = {
    "retries": 3,
    "retry_delay": timedelta(minutes=1),
    "retry_exponential_backoff": True,
}`,
              activeLines: [2, 3, 4],
              packet: "Safe Backoff Retry",
              telemetry: [
                tm("Retries", "3x Exp Backoff", "ok"),
                tm("Idempotent", "Partition Swap", "ok"),
                tm("Duplicates", "0", "ok"),
              ],
              stages: [
                st("try", "Attempt 1", "API 503 Blip", "error", "Retry 1m"),
                st("rt2", "Attempt 2", "Clean Succeeds", "active", "Idempotent"),
                st("ok", "Partition Set", "Zero Dupes", "done"),
              ],
              inspect: [
                kv("max_retries", "3", true),
                kv("backoff_mode", "Exponential"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Missing SLA Alerts & Unbounded Backfill Floods",
              explanation:
                "If a job hangs quietly until 10 AM, executives see stale metrics all morning. Set `sla=timedelta(hours=2)` alerts AND cap `max_active_runs=3` so a 90-day backfill doesn't DDoS your source database!",
              keyIdea: "Set pipeline SLAs for freshness warnings and cap `max_active_runs` to protect source DBs during backfills.",
              whatChanged: [
                "Added 07:00 UTC SLA alert on Gold mart completion",
                "Capped `max_active_runs=3` during 60-day historical backfill",
              ],
              notice: "Combine `on_failure_callback` with chat/pager hooks so failures surface in seconds.",
              code: `with DAG(
    "gold_revenue",
    max_active_runs=3,  # Prevents 90-day backfill from DDoSing DB!
    default_args={"sla": timedelta(hours=2), "on_failure_callback": notify_oncall},
): ...`,
              activeLines: [3, 4],
              packet: "SLA + Run Cap",
              telemetry: [
                tm("Active Cap", "Max 3 Runs", "ok"),
                tm("SLA Alert", "2h Deadline", "ok"),
                tm("DB Safety", "Protected", "ok"),
              ],
              stages: [
                st("bf", "90-Day Backfill", "Queued Smoothly", "done"),
                st("cap", "Max 3 Active", "Source Safe", "active", "Throttled"),
                st("sla", "SLA Monitor", "On-Time Alert", "done"),
              ],
              inspect: [
                kv("max_active_runs", "3", true),
                kv("sla_budget", "2 hours"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-10-airflow-sensors-dependencies",
          3,
          "Monitoring, Sensors & Cross-DAG Dependencies",
          "python",
          `worker_slot_busy = False
def deferrable_sensor_check(file_ready):
    if not file_ready:
        return "YIELD_TO_TRIGGERER (0 worker slots used)"
    return "WAKE_WORKER_AND_RUN"

print("File missing:", deferrable_sensor_check(False))
print("File arrived:", deferrable_sensor_check(True))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Waiting for Upstream Data With Sensors (and Deferrables!)",
              explanation:
                "When an external partner drops files at unpredictable times, a Sensor waits for the file before launching Spark. Classic `poke` sensors hold an entire worker slot idle; modern `deferrable=True` sensors suspend into an async Triggerer freeing 100% of worker slots!",
              keyIdea: "Always use `deferrable=True` (or `mode='reschedule'`) on Sensors so waiting doesn't deadlock worker pools.",
              whatChanged: [
                "Switched blocking `poke` sensor to async `deferrable=True`",
                "Freed 12 worker slots during 2-hour upstream partner waits",
              ],
              notice: "10 classic `poke` sensors waiting at once can fill your entire Airflow worker pool and freeze every other DAG!",
              code: `wait_for_partner = ObjectKeySensor(
    task_id="wait_partner_csv",
    bucket_key="drop/{{ ds }}/feed.csv",
    deferrable=True,  # Uses lightweight async Triggerer, 0 worker slots!
    timeout=7200,
)`,
              activeLines: [4, 5],
              packet: "Deferrable Sensor",
              telemetry: [
                tm("Worker Slots", "0 Held Idle", "ok"),
                tm("Deadlock Risk", "0%", "ok"),
                tm("Timeout", "2h Guarded", "ok"),
              ],
              stages: [
                st("sns", "Sensor Start", "Check drop/", "done"),
                st("trg", "Async Trigger", "Polls Lightweight", "active", "0 Slots"),
                st("wrk", "Spark Task", "Runs On Arrival", "idle"),
              ],
              inspect: [
                kv("deferrable", "True", true),
                kv("worker_slots_held", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Data-Aware Scheduling (Datasets) Over Brittle Cron Guessing",
              explanation:
                "Scheduling `gold_dag` at 02:30 hoping `silver_dag` finished at 02:15 causes race conditions on slow days. Dataset / Asset-aware triggers automatically launch `gold_dag` the instant `silver_dag` emits an update to `silver.orders`!",
              keyIdea: "Trigger downstream DAGs on Dataset/Asset completion events instead of fragile clock offsets.",
              whatChanged: [
                "`silver_dag` declares `outlets=[silver_orders_asset]`",
                "`gold_dag` schedules directly on `[silver_orders_asset]`",
              ],
              notice: "Combine Dataset triggers with `ExternalTaskSensor` when crossing legacy DAGs without Asset support.",
              code: `silver_orders = Dataset("iceberg://prod/silver/orders")

# Producer DAG declares outlets=[silver_orders]
# Consumer Gold DAG triggers automatically:
with DAG("gold_kpis", schedule=[silver_orders]):
    build_executive_marts()`,
              activeLines: [1, 5],
              packet: "Dataset Trigger",
              telemetry: [
                tm("Race Bugs", "Eliminated", "ok"),
                tm("Trigger Mode", "Event-Driven", "ok"),
                tm("Wait Waste", "0 min", "ok"),
              ],
              stages: [
                st("sil", "Silver DAG", "Commits Table", "done"),
                st("evt", "Dataset Event", "silver.orders", "active", "Published"),
                st("gld", "Gold DAG", "Starts Instantly", "done"),
              ],
              inspect: [
                kv("schedule_type", "Dataset Asset", true),
                kv("clock_guessing", "Removed"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Zombie Tasks & Missing Timeout Guards",
              explanation:
                "A hanging SQL lock or stalled HTTP stream can leave a task spinning for 36 hours without failing—blocking tomorrow's run silently. Set `execution_timeout` on every operator and `timeout` on every sensor.",
              keyIdea: "Never leave an Airflow task or sensor without an explicit timeout.",
              whatChanged: [
                "Set `execution_timeout=timedelta(minutes=45)` across operators",
                "Stalled job fails loudly at 45m instead of blocking 2 days",
              ],
              notice: "Emit Airflow task duration and failure metrics to your observability stack to catch creeping slowdowns early.",
              code: `run_spark = SparkSubmitOperator(
    task_id="silver_merge",
    execution_timeout=timedelta(minutes=45),
    on_failure_callback=page_data_oncall,
)`,
              activeLines: [3, 4],
              packet: "Timeout Guard",
              telemetry: [
                tm("Hang Cap", "45 min Max", "ok"),
                tm("Silent Stall", "Blocked", "ok"),
                tm("Metrics", "Emitted", "ok"),
              ],
              stages: [
                st("run", "Task Running", "Lock Stall", "error", ">45m"),
                st("tmo", "Timeout Guard", "Kills Cleanly", "active", "Fail Loud"),
                st("alt", "On-Call Ping", "Fast Recovery", "done"),
              ],
              inspect: [
                kv("execution_timeout", "45m", true),
                kv("zombie_risk", "Mitigated"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "Modern Lakehouse Architecture",
      lessons: [
        makeDataLesson(
          "de-11-medallion-bronze-silver-gold",
          4,
          "Medallion Architecture (Bronze, Silver & Gold)",
          "python",
          `bronze = [
    {"tx": "TX-1", "amt": "100.50", "ts": 1},
    {"tx": "TX-1", "amt": "100.50", "ts": 1},
    {"tx": "TX-2", "amt": "-5.00", "ts": 2},
]
seen = set()
silver = []
for row in bronze:
    amt = float(row["amt"])
    if row["tx"] not in seen and amt > 0:
        seen.add(row["tx"])
        silver.append({"tx": row["tx"], "amt": amt})

gold_total = sum(r["amt"] for r in silver)
print(f"Bronze={len(bronze)} -> Silver={len(silver)} -> Gold USD={gold_total:.2f}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Bronze Layer: Immutable Append-Only Raw Truth",
              explanation:
                "Every webhook and event lands into Bronze tables exactly as received—duplicates, string numbers, and messy JSON included—so you always preserve a complete replayable audit trail.",
              caption: "Bronze (Raw Truth) -> Silver (Cleaned & Deduped) -> Gold (Business Marts)",
              keyIdea: "Bronze is your immutable system of record; never overwrite or mutate it in place.",
              whatChanged: [
                "Raw webhooks appended with `_ingested_at` timestamp",
                "Duplicate TX-1 preserved for deterministic replay",
              ],
              notice: "Partition Bronze by `_ingest_date`, not event date, to avoid thousands of tiny scattered files.",
              zones: [
                { id: "br", label: "Bronze Raw", fromIdx: 0, toIdx: 1, tone: "amber" },
                { id: "sg", label: "Silver & Gold", fromIdx: 2, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Medallion Quality Progression",
                kind: "bars",
                rows: [
                  { label: "Bronze", value: "Raw Append-Only", pct: 35, badge: "Truth" },
                  { label: "Silver", value: "Typed & Deduped", pct: 70, badge: "Conformed" },
                  { label: "Gold", value: "Aggregated KPIs", pct: 100, badge: "BI Ready" },
                ],
              },
              code: `-- Bronze: append-only raw payment webhooks
INSERT INTO bronze.payment_webhooks
SELECT raw_json, current_timestamp() AS _ingested_at
FROM stream_ingest_topic;`,
              activeLines: [2, 3],
              packet: "Bronze Append",
              telemetry: [
                tm("Layer", "Bronze", "ok"),
                tm("Deduped", "No (Raw)", "warn"),
                tm("Audit Trail", "Immutable", "ok"),
              ],
              stages: [
                st("wh", "Webhook API", "Event Stream", "done"),
                st("br", "Bronze Table", "Raw Append-Only", "active", "Immutable"),
                st("si", "Silver Table", "Waiting", "idle"),
                st("go", "Gold Mart", "Waiting", "idle"),
              ],
              inspect: [
                kv("bronze_rows", "3 (1 dup)", true),
                kv("schema", "Raw JSON"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Silver Layer: Typed, Cleansed & Deduplicated Entities",
              explanation:
                "Silver jobs cast strings into strict types, quarantine invalid negative amounts, and deduplicate by `tx_id` via `MERGE INTO` so every team queries reliable conformed entities.",
              keyIdea: "Silver is the single clean enterprise layer of deduplicated entities.",
              whatChanged: [
                "Duplicate TX-1 collapsed to one canonical row",
                "Invalid negative TX-2 routed to quarantine table for debugging",
              ],
              notice: "Quarantine bad records instead of silently dropping them so engineers can replay fixes.",
              code: `MERGE INTO silver.payments t
USING deduped_bronze s ON t.tx_id = s.tx_id
WHEN NOT MATCHED AND s.amount > 0 THEN INSERT *;`,
              activeLines: [1, 2, 3],
              packet: "Silver Cleanse",
              telemetry: [
                tm("Duplicates", "0", "ok"),
                tm("Quarantined", "1 row", "warn"),
                tm("Typed Schema", "Enforced", "ok"),
              ],
              stages: [
                st("br", "Bronze Raw", "3 Raw Events", "done"),
                st("si", "Silver Clean", "Typed & Deduped", "active", "1 Valid"),
                st("qr", "Quarantine", "Bad Amount Row", "error", "1 Bad"),
                st("go", "Gold Mart", "Ready Next", "idle"),
              ],
              inspect: [
                kv("silver_rows", "1 valid", true),
                kv("quarantined", "TX-2 (-5.00)"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Gold Layer: Business-Ready Aggregations & Star Marts",
              explanation:
                "Gold tables pre-join Silver payments with dimensions to serve sub-second BI dashboards and settlement reports with one canonical metric formula.",
              keyIdea: "Gold optimizes for query speed and consistent business KPI definitions.",
              whatChanged: [
                "Daily merchant volume materialized into Gold rollup",
                "BI tools read pre-computed KPIs in under 150ms",
              ],
              notice: "Keep Gold lean: every Gold table should have a named owner and freshness SLA.",
              code: `CREATE OR REPLACE TABLE gold.daily_merchant_volume AS
SELECT merchant_id, DATE(paid_at) AS day,
       COUNT(*) AS tx_count, SUM(amount_usd) AS volume_usd
FROM silver.payments GROUP BY 1, 2;`,
              activeLines: [1, 2, 3],
              packet: "Gold Rollup",
              telemetry: [
                tm("Query p95", "120 ms", "ok"),
                tm("Metric Drift", "0%", "ok"),
                tm("Consumers", "BI + ML", "ok"),
              ],
              stages: [
                st("br", "Bronze", "Raw Truth", "done"),
                st("si", "Silver", "Clean Entities", "done"),
                st("go", "Gold Mart", "Merchant Rollups", "active", "120ms p95"),
                st("bi", "Exec Reports", "Consistent KPIs", "done"),
              ],
              inspect: [
                kv("gold_metric", "volume_usd", true),
                kv("grain", "merchant x day"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Unnecessary Batch Hops Inflating Latency",
              explanation:
                "Chaining 6 separate hourly batch hops between Bronze and Gold multiplies storage writes and delays real-time alerts by hours. Stream Bronze -> Silver incrementally using checkpoints.",
              keyIdea: "Medallion is a logical quality model, not a requirement for slow multi-hour batch chains.",
              whatChanged: [
                "Incremental streaming updates Silver in 45-second micro-batches",
                "End-to-end freshness improved from 3 hours to 45 seconds",
              ],
              notice: "Avoid full-table rescans on every run—read only new snapshots incrementally.",
              code: `spark.readStream.table("bronze.payment_webhooks") \\
  .dropDuplicates(["tx_id"]) \\
  .writeStream.option("checkpointLocation", "/chk/silver") \\
  .toTable("silver.payments")`,
              activeLines: [1, 2, 3],
              packet: "Incremental Hop",
              telemetry: [
                tm("Freshness", "45 sec", "ok"),
                tm("Full Rescans", "0", "ok"),
                tm("Write Amp", "Low", "ok"),
              ],
              stages: [
                st("br", "Bronze Stream", "New Micro-Batch", "done"),
                st("si", "Silver Merge", "Incremental Only", "active", "45s Lag"),
                st("go", "Gold View", "Fresh Metrics", "done"),
              ],
              inspect: [
                kv("mode", "Incremental", true),
                kv("lag_sec", "45"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-12-open-table-formats",
          4,
          "Open Table Formats (Delta, Iceberg & Hudi)",
          "python",
          `formats = [
    {"name": "Delta Lake", "log": "_delta_log/*.json", "strength": "Spark & Unified Lakehouse"},
    {"name": "Apache Iceberg", "log": "metadata.json + manifests", "strength": "Multi-Engine & Hidden Partitioning"},
    {"name": "Apache Hudi", "log": ".hoodie timeline", "strength": "High-Speed Record-Level Upserts"},
]
for f in formats:
    print(f"{f['name']:15s} | log={f['log']:26s} | {f['strength']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Raw Parquet Folders Break Under Concurrent Writes",
              explanation:
                "Plain Parquet folders on object storage have no transaction log. If a Spark job crashes halfway through writing 50 files, BI readers see half-written corrupt revenue totals.",
              caption: "Open Table Formats add an atomic metadata log above immutable Parquet files",
              keyIdea: "Object storage lacks multi-file atomicity; open table formats add ACID logs on top.",
              whatChanged: [
                "Partial job crash leaves 23/50 Parquet files exposed",
                "Readers observe inconsistent totals mid-write",
              ],
              notice: "Raw bucket `LIST` calls also degrade painfully once a folder holds millions of files.",
              zones: [
                { id: "wr", label: "Writer Engine", fromIdx: 0, toIdx: 0, tone: "indigo" },
                { id: "meta", label: "Table Log Layer", fromIdx: 1, toIdx: 1, tone: "amber" },
                { id: "rd", label: "Readers", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Delta vs Iceberg vs Hudi",
                kind: "cheatsheet",
                rows: [
                  { label: "Delta Lake", value: "_delta_log JSON", badge: "Spark Native" },
                  { label: "Apache Iceberg", value: "Snapshot Tree", badge: "Multi-Engine" },
                  { label: "Apache Hudi", value: "Timeline + Index", badge: "Fast Upserts" },
                ],
              },
              code: `# Plain Parquet: partial failure corrupts readers!
df.write.mode("overwrite").parquet("obj://orders-lake/orders/")
# Crash at file 23/50 -> readers see half a table`,
              activeLines: [2, 3],
              packet: "Partial Write Bug",
              telemetry: [
                tm("ACID Commit", "None", "bad"),
                tm("Dirty Reads", "Possible", "bad"),
                tm("Bucket LIST", "Slow", "warn"),
              ],
              stages: [
                st("wr", "Spark Writer", "Crashes 23/50", "error", "Failed"),
                st("obj", "Raw Parquet", "Corrupt Folder", "error", "Half Data"),
                st("rd", "BI Reader", "Wrong Sums!", "error"),
              ],
              inspect: [
                kv("files_written", "23 / 50", true),
                kv("atomicity", "Broken"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. How Delta, Iceberg & Hudi Commit Atomically",
              explanation:
                "All three formats write new Parquet data files silently first, then commit a single metadata entry (`_delta_log/00001.json`, Iceberg `metadata.json` snapshot, or Hudi `.hoodie` commit). Readers only read files in the latest committed snapshot.",
              keyIdea: "Data files are written out-of-band; a single atomic metadata commit publishes the new table state.",
              whatChanged: [
                "New Parquet file written quietly without affecting live readers",
                "Atomic pointer flip publishes Snapshot v1 cleanly",
              ],
              notice: "Iceberg manifests store per-file min/max column stats so engines prune 95% of files before opening them.",
              code: `-- Atomic snapshot commit in Iceberg / Delta
INSERT INTO lake.orders VALUES ('ORD-801', 99.00, TIMESTAMP '2026-05-01');
-- Writes part-002.parquet -> commits Snapshot v1 atomically`,
              activeLines: [2, 3],
              packet: "Atomic Snapshot",
              telemetry: [
                tm("Isolation", "Snapshot", "ok"),
                tm("Dirty Reads", "0", "ok"),
                tm("File Pruning", "Min/Max Stats", "ok"),
              ],
              stages: [
                st("wr", "Writer Job", "Write part-002", "done"),
                st("log", "Metadata Log", "Commit Snap v1", "active", "Atomic"),
                st("rd", "Query Engine", "Consistent View", "done"),
              ],
              inspect: [
                kv("snapshot_id", "v1", true),
                kv("pruning", "Manifest Stats"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Iceberg Hidden Partitioning & Multi-Engine Interop",
              explanation:
                "In legacy Hive tables, users had to query a separate `date_str` column or scan the whole table. Iceberg tracks `days(event_ts)` inside metadata automatically (Hidden Partitioning), and lets Spark, Trino, Flink, and DuckDB share one table.",
              keyIdea: "Hidden partitioning prevents full-table scans when analysts filter by timestamp columns directly.",
              whatChanged: [
                "Query filtering `event_ts >= '2026-05-01'` auto-prunes partitions",
                "Spark writes and Trino/DuckDB reads share exact same Iceberg catalog",
              ],
              notice: "You can even evolve Iceberg partition granularity (monthly -> daily) later without rewriting historical files!",
              code: `-- Hidden partitioning: analysts filter timestamp naturally
SELECT COUNT(*) FROM prod.orders
WHERE event_ts >= TIMESTAMP '2026-05-01 00:00:00';`,
              activeLines: [2, 3],
              packet: "Hidden Partition",
              telemetry: [
                tm("Partition Scan", "Auto-Pruned", "ok"),
                tm("Multi-Engine", "Spark+Trino", "ok"),
                tm("Partition Evol", "Zero Rewrite", "ok"),
              ],
              stages: [
                st("sql", "User Filter", "event_ts >= ...", "done"),
                st("ice", "Iceberg Meta", "Maps to days()", "active", "Pruned"),
                st("tr", "Any Engine", "Fast Scan", "done"),
              ],
              inspect: [
                kv("partition_spec", "days(event_ts)", true),
                kv("engines", "Spark, Flink, Trino"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Small Files & Compaction (OPTIMIZE / VACUUM)",
              explanation:
                "Streaming micro-batches every minute generate 1,440 tiny 50 KB Parquet files per day, destroying query latency. Schedule background compaction and snapshot expiration (`VACUUM` / `expire_snapshots`).",
              keyIdea: "Compact tiny files into 128–512 MB Parquet files and keep snapshot retention >= 7 days.",
              whatChanged: [
                "Compaction merged 1,200 tiny files into 4 crisp 256 MB files",
                "Query latency fell from 18s to 0.9s",
              ],
              notice: "Never expire snapshots with 0-hour retention while long-running batch readers are active!",
              code: `-- Compact small files & expire old snapshots safely
OPTIMIZE lake.events ZORDER BY (tenant_id, event_ts);
VACUUM lake.events RETAIN 168 HOURS;`,
              activeLines: [2, 3],
              packet: "File Compaction",
              telemetry: [
                tm("File Count", "1200 -> 4", "ok"),
                tm("Scan Time", "18s -> 0.9s", "ok"),
                tm("Retention", "7 days", "ok"),
              ],
              stages: [
                st("sm", "1,200 Small", "50 KB Each", "error", "Slow Scan"),
                st("opt", "Compaction", "Bin-Pack 256MB", "active", "Z-Order"),
                st("ok", "4 Big Files", "Sub-Sec Reads", "done", "20x Faster"),
              ],
              inspect: [
                kv("target_file_mb", "256 MB", true),
                kv("vacuum_hours", "168"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-13-acid-schema-evolution-time-travel",
          4,
          "ACID Transactions, Schema Evolution & Time Travel",
          "python",
          `snapshots = [
    {"v": 0, "cols": ["id", "amt"], "rows": 1000},
    {"v": 1, "cols": ["id", "amt", "promo"], "rows": 1450},
]
def query_as_of(ver):
    return next(s for s in snapshots if s["v"] == ver)

print("Current v1:", query_as_of(1))
print("Time travel v0:", query_as_of(0))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Optimistic Concurrency Control for Lakehouse ACID",
              explanation:
                "When two Spark jobs write concurrently to the same Iceberg/Delta table, Optimistic Concurrency Control checks if they touched disjoint partitions. If they conflict on the same files, the second writer retries cleanly instead of corrupting data.",
              keyIdea: "Snapshot Isolation lets readers never block writers and prevents torn concurrent commits.",
              whatChanged: [
                "Writer A (US partition) and Writer B (EU partition) commit cleanly",
                "Same-file conflict triggers safe retry on new snapshot",
              ],
              notice: "Partitioning writes by region or date minimizes optimistic commit retries across parallel jobs.",
              code: `-- Concurrent GDPR DELETE + Streaming Append commit safely
DELETE FROM lake.users WHERE user_id = 'u_42';`,
              activeLines: [2],
              packet: "ACID Isolation",
              telemetry: [
                tm("Isolation", "Snapshot", "ok"),
                tm("Concurrency", "Optimistic", "ok"),
                tm("Corruptions", "0", "ok"),
              ],
              stages: [
                st("wa", "Writer A (US)", "New Snap v2", "done"),
                st("wb", "Writer B (EU)", "Check Conflict", "active", "Disjoint OK"),
                st("v3", "Snapshot v3", "Both Committed", "done"),
              ],
              inspect: [
                kv("concurrency", "OCC", true),
                kv("gdpr_delete", "Row-Level ACID"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Safe Schema Evolution via Stable Column IDs",
              explanation:
                "Old Hive tables matched columns by position—renaming or reordering columns broke every historical Parquet file! Iceberg assigns immutable numeric `field_id` tags so adding, renaming, or widening (`int -> long`) never rewrites old files.",
              keyIdea: "Column-ID tracking makes schema evolution instant metadata changes with zero data rewrite.",
              whatChanged: [
                "Added nullable `promo_code` column and widened `amt` int->long",
                "Historical queries return NULL for `promo_code` on old files",
              ],
              notice: "Always use `mergeSchema` deliberately—unchecked auto-evolution can accidentally accept typo columns.",
              code: `-- Zero-rewrite metadata schema evolution
ALTER TABLE lake.orders ADD COLUMN promo_code STRING;
ALTER TABLE lake.orders ALTER COLUMN qty TYPE BIGINT;`,
              activeLines: [2, 3],
              packet: "Schema Evolution",
              telemetry: [
                tm("Files Copied", "0", "ok"),
                tm("Column Track", "Field ID", "ok"),
                tm("Old Queries", "Still Valid", "ok"),
              ],
              stages: [
                st("alt", "ALTER TABLE", "Add promo_code", "done"),
                st("fid", "Field ID Map", "id=4 Assigned", "active", "Metadata Only"),
                st("qry", "Unified Read", "Old + New Files", "done"),
              ],
              inspect: [
                kv("field_id", "4 (promo_code)", true),
                kv("rewrite_tb", "0 TB"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Time Travel & 1-Second Rollback After Bad Deploys",
              explanation:
                "Because old Parquet files stay untouched until expired, you can query `VERSION AS OF 1` to audit yesterday's ML training features or restore a table instantly after a buggy ETL deploy.",
              keyIdea: "Immutable files + versioned snapshots deliver Git-like rollback on petabyte tables.",
              whatChanged: [
                "Buggy transform doubled totals in Snapshot v2",
                "`RESTORE TABLE TO VERSION AS OF 1` fixed prod in 1.4 seconds",
              ],
              notice: "Pin ML training runs to exact Snapshot IDs so experiments are 100% reproducible.",
              code: `-- Audit or recover instantly without restoring cold backups
SELECT COUNT(*) FROM lake.ledger VERSION AS OF 1;
RESTORE TABLE lake.ledger TO VERSION AS OF 1;`,
              activeLines: [2, 3],
              packet: "Time Travel v1",
              telemetry: [
                tm("Recovery", "< 2 sec", "ok"),
                tm("Data Loss", "0 rows", "ok"),
                tm("Snapshot", "v1 Restored", "ok"),
              ],
              stages: [
                st("v2", "Buggy v2", "Doubled Rows", "error", "Rolled Back"),
                st("log", "Snapshot Ptr", "Flip Back to v1", "active", "Instant"),
                st("v1", "Clean v1", "Restored Live", "done"),
              ],
              inspect: [
                kv("restored_ver", "v1", true),
                kv("rto_seconds", "1.4s"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "Real-Time Streaming",
      lessons: [
        makeDataLesson(
          "de-14-flink-stream-processing",
          5,
          "Apache Flink & Stateful Stream Processing",
          "python",
          `state = {}
events = [("user_1", 25), ("user_2", 10), ("user_1", 40)]
for uid, amt in events:
    state[uid] = state.get(uid, 0) + amt
    print(f"Keyed RocksDB state[{uid}] = {state[uid]}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. True Event-at-a-Time Streaming vs Micro-Batching",
              explanation:
                "Micro-batch engines wake up every few seconds to process mini-batches. Apache Flink processes every single event continuously as it arrives—achieving 10–50 millisecond latency for live fraud detection and anomaly alerts.",
              caption: "Kafka Partition -> Keyed Flink Operators -> Embedded RocksDB State -> Low-Latency Sink",
              keyIdea: "Flink treats streams as first-class unbounded data, yielding sub-50ms end-to-end latency.",
              whatChanged: [
                "Events flow continuously through Source -> KeyBy -> Window -> Sink",
                "Fraud alert fires 22ms after suspicious swipe arrives",
              ],
              notice: "Use Flink when sub-second latency or complex per-key event patterns matter; micro-batch suffices for 1-minute dashboards.",
              zones: [
                { id: "src", label: "Event Broker", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "flk", label: "Flink Stateful Graph", fromIdx: 1, toIdx: 2, tone: "indigo" },
                { id: "snk", label: "Alert Sink", fromIdx: 3, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Stream Processing Characteristics",
                kind: "sparkline",
                sparkline: [18, 22, 19, 25, 21, 20, 22],
                rows: [
                  { label: "p99 Latency", value: "22 ms", badge: "Continuous" },
                  { label: "State Store", value: "RocksDB", badge: "Local NVMe" },
                  { label: "Throughput", value: "1M+ ev/sec", badge: "Parallel" },
                ],
              },
              code: `stream = env.from_source(kafka_source, WatermarkStrategy.no_watermarks(), "tx")
alerts = stream.key_by(lambda tx: tx.card_id).process(FraudDetector())`,
              activeLines: [1, 2],
              packet: "Continuous Stream",
              telemetry: [
                tm("Latency p99", "22 ms", "ok"),
                tm("Mode", "Continuous", "ok"),
                tm("State Backend", "RocksDB", "ok"),
              ],
              stages: [
                st("kaf", "Event Stream", "1M Events/s", "done"),
                st("key", "keyBy(card_id)", "Route By Key", "done"),
                st("flk", "Flink Operator", "RocksDB Lookup", "active", "22ms p99"),
                st("snk", "Fraud Alert", "Instant Action", "idle"),
              ],
              inspect: [
                kv("engine", "Apache Flink", true),
                kv("latency_ms", "22"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Keyed State Partitioning With Embedded RocksDB",
              explanation:
                "Instead of hammering an external Redis cluster over the network for every event, Flink stores running counters per `card_id` inside an embedded local RocksDB instance on each TaskManager, scaling cleanly to terabytes of state.",
              keyIdea: "`keyBy()` co-locates all events for a key with that key's local RocksDB state.",
              whatChanged: [
                "Same `card_id` always hashes to the exact same Flink subtask",
                "Local RocksDB read/write avoids network round-trips per event",
              ],
              notice: "RocksDB spills safely to local NVMe SSD when state outgrows TaskManager JVM heap.",
              code: `class FraudDetector(KeyedProcessFunction):
    def open(self, ctx):
        self.spend_5m = ctx.get_state(ValueStateDescriptor("spend", Types.FLOAT()))
    def process_element(self, tx, ctx):
        total = (self.spend_5m.value() or 0.0) + tx.amount
        self.spend_5m.update(total)`,
              activeLines: [3, 5, 6],
              packet: "Local RocksDB",
              telemetry: [
                tm("Net Hops", "0 (Co-Located)", "ok"),
                tm("State Cap", "Terabytes", "ok"),
                tm("Spill Safe", "NVMe SSD", "ok"),
              ],
              stages: [
                st("kb", "keyBy(card_id)", "Consistent Hash", "done"),
                st("rdb", "RocksDB Local", "Sub-ms Read", "active", "Local State"),
                st("upd", "Update Total", "Emit If > Limit", "done"),
              ],
              inspect: [
                kv("state_backend", "RocksDB", true),
                kv("external_db_calls", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unbounded Keyed State Growth Without State TTL",
              explanation:
                "Millions of one-time `session_id` or `card_id` keys accumulate forever in RocksDB unless you attach a `StateTtlConfig`—causing disk exhaustion and slow checkpoints months later.",
              keyIdea: "Always configure a State TTL on keyed streaming state so expired keys compact away automatically.",
              whatChanged: [
                "Attached 7-day `StateTtlConfig` to `spend_5m` descriptor",
                "RocksDB size stabilized at 18 GB instead of growing unbounded",
              ],
              notice: "Choose `OnCreateAndWrite` TTL refresh so active users stay cached while dormant keys expire.",
              code: `ttl = StateTtlConfig.new_builder(Time.days(7)) \\
    .set_update_type(StateTtlConfig.UpdateType.OnCreateAndWrite).build()
desc = ValueStateDescriptor("spend", Types.FLOAT())
desc.enable_time_to_live(ttl)`,
              activeLines: [1, 4],
              packet: "State TTL Guard",
              telemetry: [
                tm("State Size", "Capped 18GB", "ok"),
                tm("TTL Policy", "7 Days", "ok"),
                tm("Disk OOM", "Prevented", "ok"),
              ],
              stages: [
                st("bad", "No TTL", "Grows Forever!", "error", "Disk Full"),
                st("ttl", "7d State TTL", "Auto-Cleanup", "active", "Bounded"),
                st("ok", "Stable Rocks", "18 GB Steady", "done"),
              ],
              inspect: [
                kv("state_ttl", "7 days", true),
                kv("cleanup", "RocksDB Compaction"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-15-event-time-windows-watermarks",
          5,
          "Event Time, Windows & Watermarks",
          "python",
          `events = [
    {"ts": 10, "val": 5},
    {"ts": 14, "val": 7},
    {"ts": 12, "val": 3},  # Out of order by 2s
    {"ts": 22, "val": 9},  # Advances watermark past [10, 20)
]
allowed_lateness = 2
max_ts, win = 0, []
for e in events:
    max_ts = max(max_ts, e["ts"])
    wm = max_ts - allowed_lateness
    if 10 <= e["ts"] < 20:
        win.append(e["val"])
    if wm >= 20:
        print(f"Window [10,20) closed at wm={wm}, sum={sum(win)}")
        break`,
          [
            {
              tag: "CONCEPT",
              title: "1. Event Time vs Processing Time",
              explanation:
                "A mobile user taps 'Pay' at 10:00:05 in a tunnel, and the packet arrives at 10:03:00. Processing Time buckets it into 10:03 (wrong!); Event Time uses the payload's `event_ts` (10:00).",
              keyIdea: "Always window analytics by Event Time so network delays never distort metrics.",
              whatChanged: [
                "Flink extracts `event_ts` from each event payload",
                "Out-of-order click lands in the true 10:00 window",
              ],
              notice: "Processing Time is non-deterministic: replaying the same Kafka topic produces different charts!",
              code: `CREATE TABLE clicks (
  user_id STRING,
  event_ts TIMESTAMP(3),
  WATERMARK FOR event_ts AS event_ts - INTERVAL '5' SECOND
) WITH ('connector' = 'kafka', 'topic' = 'app.clicks');`,
              activeLines: [3, 4],
              packet: "Event Time Parse",
              telemetry: [
                tm("Clock Mode", "Event Time", "ok"),
                tm("Replayable", "Deterministic", "ok"),
                tm("Watermark Lag", "5 sec", "ok"),
              ],
              stages: [
                st("kaf", "Broker Topic", "Out-of-Order Ev", "done"),
                st("ts", "Extract TS", "event_ts=10:00", "active", "Event Time"),
                st("win", "1-Min Window", "Bucket [10:00]", "idle"),
              ],
              inspect: [
                kv("event_ts", "10:00:05", true),
                kv("ingest_ts", "10:03:00"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Watermarks Decide When a Window Can Safely Emit",
              explanation:
                "Because events arrive out of order, Flink needs to know when a 10-second window is complete. A Watermark (`max_ts - 5s`) signals no earlier events are expected, closing `[10, 20)` and emitting sum `15`.",
              keyIdea: "Watermark = max observed event_ts minus bounded out-of-orderness slack.",
              whatChanged: [
                "Event at `t=22` advances Watermark to `20`",
                "Tumbling window `[10, 20)` fires exact count/sum",
              ],
              notice: "Tumbling windows are fixed non-overlapping buckets; Sliding/Hopping windows overlap; Session windows group by inactivity gap.",
              code: `-- Tumbling 10-second event-time window
SELECT window_start, window_end, COUNT(*) AS clicks
FROM TABLE(TUMBLE(TABLE clicks, DESCRIPTOR(event_ts), INTERVAL '10' SECONDS))
GROUP BY window_start, window_end;`,
              activeLines: [2, 3],
              packet: "Watermark Trigger",
              telemetry: [
                tm("Watermark", "t = 20", "ok"),
                tm("Window", "[10, 20) Fired", "ok"),
                tm("Accuracy", "Exact", "ok"),
              ],
              stages: [
                st("in", "Event t=22", "Advances Max TS", "done"),
                st("wm", "Watermark 20", "Slack = 2s", "active", "Closes Win"),
                st("em", "Emit Sum=15", "To OLAP Sink", "done"),
              ],
              inspect: [
                kv("max_event_ts", "22", true),
                kv("watermark", "20", true),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Late Data Drops & Idle Partition Freeze",
              explanation:
                "Events arriving 4 hours late (past the watermark) are dropped by default unless captured via `sideOutputLateData`. Also, one completely idle Kafka partition can freeze the entire job's watermark unless `withIdleness()` is set!",
              keyIdea: "Route ultra-late data to a side-output DLQ and enable `withIdleness()` on sparse partitions.",
              whatChanged: [
                "Captured 4h-late mobile syncs in `late_events` side output",
                "Enabled 30s partition idleness so quiet shards don't stall windows",
              ],
              notice: "Reconcile side-output late events in a nightly batch merge into Silver/Gold.",
              code: `val stream = keyed.window(TumblingEventTimeWindows.of(minutes(1)))
  .allowedLateness(minutes(5))
  .sideOutputLateData(lateTag)
  .sum("amount")`,
              activeLines: [2, 3],
              packet: "Late Side Output",
              telemetry: [
                tm("Silent Drops", "0", "ok"),
                tm("Idle Guard", "withIdleness", "ok"),
                tm("Late DLQ", "Captured", "ok"),
              ],
              stages: [
                st("lt", "4h Late Event", "Past Watermark", "error", "Too Late"),
                st("so", "Side Output", "Late DLQ Topic", "active", "Captured"),
                st("bt", "Batch Patch", "Reconciles Gold", "done"),
              ],
              inspect: [
                kv("allowed_lateness", "5 min", true),
                kv("idle_timeout", "30s"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-16-exactly-once-checkpointing",
          5,
          "Exactly-Once Semantics & Checkpointing",
          "python",
          `checkpoint = {"offset": 98400, "window_sum": 420}
# Simulate crash at offset 98403 before next checkpoint
in_flight = [(98401, 10), (98402, 20), (98403, 5)]
# Recovery rewinds Kafka offset to 98400 and RocksDB sum to 420!
recovered_sum = checkpoint["window_sum"]
for off, val in in_flight:
    recovered_sum += val
print("Recovered exact sum after replay:", recovered_sum)`,
          [
            {
              tag: "CONCEPT",
              title: "1. At-Least-Once vs Exactly-Once Processing",
              explanation:
                "If a stream worker crashes after incrementing a sum in Redis but before committing the Kafka offset, restarting replays the same event and double-counts revenue! Exactly-once ensures each event affects final state and sinks once—even across crashes.",
              keyIdea: "Exactly-once doesn't mean zero retries—it means retries never double-count state or outputs.",
              whatChanged: [
                "Crash mid-batch no longer inflates billing counters",
                "Offset and RocksDB state snapshot stay atomically aligned",
              ],
              notice: "Internal Flink state can be exactly-once alone, while end-to-end exactly-once requires a transactional or idempotent sink.",
              code: `env.enable_checkpointing(30_000)  # Every 30s
env.get_checkpoint_config().set_checkpointing_mode(EXACTLY_ONCE)
env.get_checkpoint_config().set_checkpoint_storage("obj://chk/flink/")`,
              activeLines: [1, 2, 3],
              packet: "Aligned Barrier",
              telemetry: [
                tm("Semantics", "Exactly-Once", "ok"),
                tm("Interval", "30 sec", "ok"),
                tm("Duplicates", "0", "ok"),
              ],
              stages: [
                st("bar", "Chk Barrier", "Offset 98,400", "done"),
                st("rdb", "RocksDB Snap", "State Copied", "active", "Aligned"),
                st("obj", "Object Store", "Durable Chk", "done"),
              ],
              inspect: [
                kv("checkpoint_mode", "EXACTLY_ONCE", true),
                kv("kafka_offset", "98400"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Chandy-Lamport Checkpoint Barriers Flow Without Stopping",
              explanation:
                "Flink injects special Checkpoint Barrier markers into Kafka partitions. As barriers pass each operator, the operator snapshots its state asynchronously to Managed Object Storage while traffic keeps flowing.",
              keyIdea: "Barrier alignment captures a globally consistent snapshot without stopping the streaming pipeline.",
              whatChanged: [
                "Barrier #42 flowed Source -> Map -> Window -> Sink",
                "Async snapshot uploaded to object storage in 1.2s",
              ],
              notice: "If heavy backpressure slows barrier alignment, enable Unaligned Checkpoints to keep recovery times bounded.",
              code: `# Enable unaligned checkpoints when backpressure spikes
env.get_checkpoint_config().enable_unaligned_checkpoints()
env.get_checkpoint_config().set_min_pause_between_checkpoints(10_000)`,
              activeLines: [2, 3],
              packet: "Async Snapshot",
              telemetry: [
                tm("Pause Time", "0 ms", "ok"),
                tm("Upload", "Async 1.2s", "ok"),
                tm("Recovery", "< 10 sec", "ok"),
              ],
              stages: [
                st("src", "Source Barrier", "Injects #42", "done"),
                st("win", "Window Snap", "Async Copy", "active", "Zero Stop"),
                st("snk", "2PC Sink", "Pre-Commit", "done"),
              ],
              inspect: [
                kv("checkpoint_id", "#42", true),
                kv("unaligned_mode", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Non-Transactional Sinks Break End-to-End Exactly-Once",
              explanation:
                "Even with Flink checkpoints enabled, writing straight to a plain append-only sink without two-phase commit (2PC) or idempotent upserts will write duplicate rows upon rewind!",
              keyIdea: "Pair Flink checkpoints with either a 2PC transactional sink (Kafka/Iceberg) or idempotent upserts (`MERGE`).",
              whatChanged: [
                "Configured Iceberg/Kafka sink with two-phase commit on checkpoint",
                "Uncommitted rows become visible only after checkpoint #42 succeeds",
              ],
              notice: "Always test crash recovery by killing a TaskManager mid-stream in staging!",
              code: `-- Iceberg sink commits snapshot ONLY when Flink checkpoint completes
SET 'execution.checkpointing.interval' = '30s';
INSERT INTO lakehouse.live_orders SELECT * FROM kafka_orders;`,
              activeLines: [2, 3],
              packet: "2PC Sink Commit",
              telemetry: [
                tm("End-to-End", "Exactly-Once", "ok"),
                tm("Sink Mode", "2PC / Upsert", "ok"),
                tm("Crash Dupes", "0", "ok"),
              ],
              stages: [
                st("pre", "Pre-Commit", "Write Temp File", "done"),
                st("chk", "Chk #42 Done", "All Operators OK", "active", "2PC Gate"),
                st("vis", "Iceberg Live", "Atomic Visible", "done"),
              ],
              inspect: [
                kv("sink_protocol", "Two-Phase Commit", true),
                kv("duplicates_on_crash", "0"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-17-cdc-transaction-logs",
          5,
          "Change Data Capture (CDC) Transaction Logs",
          "javascript",
          `const walEvents = [
  { op: "c", after: { id: 1, status: "pending", amt: 40 } },
  { op: "u", before: { id: 1, status: "pending" }, after: { id: 1, status: "paid", amt: 40 } },
  { op: "d", before: { id: 1, status: "paid" }, after: null },
];
const lake = new Map();
for (const e of walEvents) {
  if (e.op === "d") lake.delete(e.before.id);
  else lake.set(e.after.id, e.after);
}
console.log("Final replicated rows:", lake.size);`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Polling OLTP Tables Hurts Prod & Misses Deletes",
              explanation:
                "Running `SELECT * FROM orders WHERE updated_at > ?` every 30s hammers primary Postgres CPU AND completely misses hard `DELETE` statements.",
              keyIdea: "Query polling adds OLTP load and loses hard deletes and intermediate updates.",
              whatChanged: [
                "Polling query spikes primary OLTP CPU by 28%",
                "Hard-deleted rows never reach the lakehouse",
              ],
              notice: "Log-based CDC captures every commit sequentially without running SQL polls.",
              code: `-- Polling anti-pattern: misses hard DELETEs & adds DB load
SELECT * FROM orders WHERE updated_at > '2026-05-01 10:00:00';`,
              codeLang: "sql",
              activeLines: [2],
              packet: "OLTP Poll Load",
              telemetry: [
                tm("Primary CPU", "+28%", "bad"),
                tm("Deletes Caught", "Missed!", "bad"),
                tm("Lag", "30-60s", "warn"),
              ],
              stages: [
                st("db", "Primary DB", "High Poll Load", "error", "+28% CPU"),
                st("pl", "Cron Poller", "Misses DELETE", "error", "Gap"),
                st("lk", "Lakehouse", "Stale Rows", "idle"),
              ],
              inspect: [
                kv("method", "Polling", true),
                kv("hard_deletes", "Lost"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Log-Based CDC Tails Postgres WAL Sequentially",
              explanation:
                "Debezium attaches to Postgres logical replication and reads the Write-Ahead Log (WAL) sequentially. Every `INSERT`, `UPDATE`, and `DELETE` streams into Kafka in milliseconds with <2% DB overhead.",
              keyIdea: "Tailing the WAL captures 100% of committed changes—including deletes—in commit order.",
              whatChanged: [
                "Debezium reads WAL slot sequentially in commit order",
                "Structured `before`/`after` JSON envelopes stream to broker",
              ],
              notice: "Enable `wal_level = logical` and `REPLICA IDENTITY FULL` if consumers need full `before` values.",
              code: `{
  "op": "u",
  "before": { "id": 101, "status": "pending" },
  "after":  { "id": 101, "status": "paid", "amt": 40 },
  "source": { "lsn": 94812032, "table": "orders" }
}`,
              activeLines: [2, 3, 4],
              packet: "WAL Stream",
              telemetry: [
                tm("DB Overhead", "< 2% CPU", "ok"),
                tm("Latency", "120 ms", "ok"),
                tm("Deletes", "Captured", "ok"),
              ],
              stages: [
                st("pg", "Postgres WAL", "Logical Slot", "done"),
                st("dbz", "Debezium", "Parse WAL Log", "active", "120ms"),
                st("kaf", "Event Broker", "c / u / d Events", "done"),
                st("lk", "Iceberg Sink", "Upsert/Delete", "idle"),
              ],
              inspect: [
                kv("op_code", "u (update)", true),
                kv("lsn", "94812032"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Initial Snapshot + Seamless WAL Cutover",
              explanation:
                "When onboarding an existing 50M-row table, CDC takes an incremental chunked snapshot first, records the exact WAL LSN, and switches seamlessly to live streaming with zero missed rows.",
              keyIdea: "Snapshot + WAL LSN bookmark delivers complete backfill plus live real-time replication.",
              whatChanged: [
                "Snapshot reads existing rows in small non-blocking chunks",
                "Stream resumes from exact LSN without gaps or duplicates",
              ],
              notice: "Use incremental chunked snapshots so you never hold long locks on live OLTP tables.",
              code: `{
  "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
  "snapshot.mode": "initial",
  "slot.name": "orders_cdc_slot"
}`,
              activeLines: [3, 4],
              packet: "Snapshot Handoff",
              telemetry: [
                tm("Table Lock", "Minimal", "ok"),
                tm("Cutover Gap", "0 rows", "ok"),
                tm("Ordering", "Per-Key LSN", "ok"),
              ],
              stages: [
                st("sn", "Init Snapshot", "Chunked Reads", "done"),
                st("lsn", "LSN Bookmark", "Exact Cutover", "active", "Zero Gap"),
                st("st", "Live Stream", "Real-Time CDC", "done"),
              ],
              inspect: [
                kv("snapshot_mode", "initial", true),
                kv("cutover_gap", "0 events"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Unconsumed Replication Slots Fill Primary Disk",
              explanation:
                "If a CDC connector crashes over the weekend, Postgres refuses to delete old WAL files because the replication slot hasn't acknowledged them—filling 100% of primary DB disk!",
              keyIdea: "Always set `max_slot_wal_keep_size` and alert on replication slot lag.",
              whatChanged: [
                "Set `max_slot_wal_keep_size = '50GB'` safety cap",
                "Heartbeat query advances LSN even on low-traffic tables",
              ],
              notice: "Add a periodic heartbeat table update so quiet databases still advance WAL offsets.",
              code: `ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';
-- Debezium heartbeat keeps LSN advancing on quiet DBs:
-- "heartbeat.interval.ms": "10000"`,
              activeLines: [1, 3],
              packet: "WAL Disk Guard",
              telemetry: [
                tm("WAL Cap", "50 GB Max", "ok"),
                tm("Disk Outage", "Prevented", "ok"),
                tm("Heartbeat", "10 sec", "ok"),
              ],
              stages: [
                st("bad", "Stalled Slot", "WAL Fills Disk!", "error", "Outage Risk"),
                st("cap", "WAL Cap 50GB", "Safety Valve", "active", "Protected"),
                st("hb", "Heartbeat 10s", "Advances LSN", "done"),
              ],
              inspect: [
                kv("wal_keep_cap", "50GB", true),
                kv("heartbeat_ms", "10000"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 6,
      title: "Data Modeling & Warehousing",
      lessons: [
        makeDataLesson(
          "de-18-star-schema-facts-dims",
          6,
          "Star Schemas: Facts & Dimensions",
          "python",
          `dim_customer = {10: {"id": "C-7", "tier": "Free"}, 11: {"id": "C-7", "tier": "Pro"}}
facts = [{"order": "O-1", "cust_sk": 10, "usd": 20}, {"order": "O-2", "cust_sk": 11, "usd": 99}]
for f in facts:
    print(f["order"], "USD:", f["usd"], "Tier:", dim_customer[f["cust_sk"]]["tier"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Central Fact Table Surrounded by Descriptive Dimensions",
              explanation:
                "Instead of 14 normalized OLTP tables, analytics models place a central Fact table (`fact_orders` holding numeric measures + foreign keys) surrounded by wide Dimension tables (`dim_customer`, `dim_product`, `dim_date`).",
              caption: "1 Fact Table (Measurements & SKs) + Conformed Dimension Tables (Context)",
              keyIdea: "Facts store measurable business events; Dimensions store descriptive attributes for slicing.",
              whatChanged: [
                "Replaced 12-table 3NF join web with a 1-hop Star Schema",
                "Analysts write clean, predictable SQL aggregations",
              ],
              notice: "Always declare the exact grain of a fact table first (e.g., '1 row per order line item').",
              zones: [
                { id: "dim", label: "Dimensions (Who/What)", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "fct", label: "Center Fact", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "ctx", label: "Time & Product", fromIdx: 2, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Fact vs Dimension Cheat Sheet",
                kind: "cheatsheet",
                rows: [
                  { label: "Fact Table", value: "Tall, Narrow, Numeric", badge: "Events" },
                  { label: "Dimension", value: "Wide, Descriptive", badge: "Context" },
                  { label: "Surrogate SK", value: "Warehouse-Owned ID", badge: "Join Key" },
                ],
              },
              code: `SELECT d.calendar_month, p.category, SUM(f.net_revenue)
FROM fact_orders f
JOIN dim_date d    ON f.date_sk = d.date_sk
JOIN dim_product p ON f.product_sk = p.product_sk
GROUP BY 1, 2;`,
              activeLines: [2, 3, 4],
              packet: "Star Join",
              telemetry: [
                tm("Join Hops", "1 Hop", "ok"),
                tm("Grain", "1 Row/Item", "ok"),
                tm("BI Speed", "Fast", "ok"),
              ],
              stages: [
                st("dc", "dim_customer", "Tier & Region", "done"),
                st("fo", "fact_orders", "Measures + SKs", "active", "Center Fact"),
                st("dp", "dim_product", "SKU & Category", "done"),
                st("dd", "dim_date", "Fiscal Calendar", "done"),
              ],
              inspect: [
                kv("fact_grain", "order_item", true),
                kv("measures", "qty, net_revenue"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Transaction vs Periodic Snapshot vs Accumulating Facts",
              explanation:
                "Choose the right Fact pattern: Transaction facts record individual events (`fact_orders`), Periodic Snapshots capture end-of-day balances (`fact_daily_inventory`), and Accumulating Snapshots track lifecycle milestones (`ordered -> packed -> delivered`).",
              keyIdea: "Different business questions call for Transaction, Periodic Snapshot, or Accumulating Snapshot facts.",
              whatChanged: [
                "Order fulfillment funnel modeled as Accumulating Snapshot with 3 milestone timestamps",
                "Daily warehouse stock modeled as Periodic Snapshot",
              ],
              notice: "Never mix rows of different grains inside the same Fact table!",
              code: `-- Accumulating Snapshot: 1 row per shipment updated at each milestone
CREATE TABLE fact_shipments (
    shipment_id STRING,
    ordered_ts TIMESTAMP, shipped_ts TIMESTAMP, delivered_ts TIMESTAMP
);`,
              activeLines: [2, 3, 4],
              packet: "3 Fact Types",
              telemetry: [
                tm("Tx Fact", "Per Event", "ok"),
                tm("Snapshot", "Per Day", "ok"),
                tm("Lifecycle", "Milestones", "ok"),
              ],
              stages: [
                st("tx", "Tx Fact", "Every Order", "done"),
                st("ps", "Day Snapshot", "Stock Level", "active", "Periodic"),
                st("ac", "Lifecycle", "Ship Funnel", "done"),
              ],
              inspect: [
                kv("fact_pattern", "Accumulating", true),
                kv("mixed_grains", "Never"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Star vs Snowflake & Fact-to-Fact Fan-Out",
              explanation:
                "Over-normalizing dimensions into Snowflake sub-tables forces extra joins on every BI query. Even worse: joining two Fact tables directly (`fact_orders` x `fact_shipments`) multiplies rows—always join Facts through shared Conformed Dimensions!",
              keyIdea: "Keep dimensions flat (Star over Snowflake) and bridge multiple Facts via Conformed Dimensions.",
              whatChanged: [
                "Flattened `category` & `brand` directly onto `dim_product`",
                "Aggregated `fact_orders` and `fact_returns` separately by `date_sk`",
              ],
              notice: "Modern columnar engines compress repeated string values like `category` effortlessly—no need to snowflake!",
              code: `-- Aggregate each Fact separately, then join on Conformed Dimension
WITH ord AS (SELECT date_sk, SUM(amt) gmv FROM fact_orders GROUP BY 1),
     ret AS (SELECT date_sk, SUM(amt) ref FROM fact_returns GROUP BY 1)
SELECT d.day, ord.gmv, COALESCE(ret.ref, 0) FROM dim_date d ...`,
              activeLines: [2, 3, 4],
              packet: "Conformed Join",
              telemetry: [
                tm("Fan-Out Bug", "Eliminated", "ok"),
                tm("Dim Shape", "Flat Star", "ok"),
                tm("Compression", "Dictionary", "ok"),
              ],
              stages: [
                st("bad", "Fact x Fact", "Row Explosion!", "error", "Fan-Out"),
                st("agg", "Pre-Aggregate", "By date_sk", "active", "Safe"),
                st("dim", "Conformed Dim", "Exact KPI", "done"),
              ],
              inspect: [
                kv("schema_style", "Flat Star", true),
                kv("fanout_prevented", "True"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-19-scd-types-0-to-3",
          6,
          "Slowly Changing Dimensions (SCD Types 0–3)",
          "python",
          `dim = [
    {"sk": 10, "id": "C-7", "tier": "Free", "prev_tier": None, "curr": False},
    {"sk": 11, "id": "C-7", "tier": "Pro",  "prev_tier": "Free", "curr": True},
]
print("SCD2 rows for C-7:", dim)
print("Current row:", next(r for r in dim if r["curr"]))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Type 0 (Immutable) & Type 1 (Overwrite Without History)",
              explanation:
                "SCD Type 0 never changes (like `birth_date` or `signup_date`). SCD Type 1 overwrites attributes in place—great for fixing spelling typos in a customer name, where old typos aren't needed for auditing.",
              caption: "Type 0: Fixed · Type 1: Overwrite · Type 2: New Row History · Type 3: Prev Column",
              keyIdea: "Use Type 0 for immutable facts and Type 1 when historical values never affect past reports.",
              whatChanged: [
                "Fixed customer name spelling in place with SCD Type 1",
                "Zero extra dimension rows generated",
              ],
              notice: "Never use SCD Type 1 for pricing tier or sales region if finance audits historical attribution!",
              zones: [
                { id: "t01", label: "Fixed / Overwrite", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "t23", label: "History Tracking", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "SCD Types 0–3 Comparison",
                kind: "cheatsheet",
                rows: [
                  { label: "Type 0", value: "Never Changes", badge: "Fixed" },
                  { label: "Type 1", value: "Overwrite In Place", badge: "No History" },
                  { label: "Type 2", value: "New Row + Dates", badge: "Full Audit" },
                  { label: "Type 3", value: "prev_col Column", badge: "1-Step" },
                ],
              },
              code: `-- SCD Type 1: overwrite typo in place
UPDATE dim_customer
SET full_name = 'Aarav Mehta'
WHERE customer_id = 'C-7' AND is_current = TRUE;`,
              activeLines: [2, 3, 4],
              packet: "SCD1 Overwrite",
              telemetry: [
                tm("History Kept", "None", "warn"),
                tm("Row Growth", "0 rows", "ok"),
                tm("Use Case", "Typo Fixes", "ok"),
              ],
              stages: [
                st("t0", "SCD Type 0", "Locked Forever", "done"),
                st("t1", "SCD Type 1", "In-Place UPDATE", "active", "Overwrite"),
                st("t2", "SCD Type 2", "Full History", "idle"),
              ],
              inspect: [
                kv("scd_type", "Type 1", true),
                kv("history_kept", "False"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SCD Type 2: Full Point-in-Time History With Surrogate Keys",
              explanation:
                "When customer C-7 upgrades from Free to Pro on March 1, SCD Type 2 closes the old row (`valid_to = 2026-03-01`, `is_current = FALSE`) and inserts a new row (`sk = 11`, `tier = 'Pro'`, `is_current = TRUE`).",
              keyIdea: "Surrogate keys let February orders stay linked to 'Free' while March orders link to 'Pro'.",
              whatChanged: [
                "Closed `sk=10` with `is_current=FALSE`",
                "Inserted `sk=11` with open `valid_to = 9999-12-31`",
              ],
              notice: "Always join fact tables to SCD2 dimensions on the surrogate key (`cust_sk`), never natural ID alone.",
              code: `UPDATE dim_customer SET valid_to = '2026-03-01', is_current = FALSE
WHERE customer_id = 'C-7' AND is_current = TRUE;
INSERT INTO dim_customer (sk, customer_id, tier, valid_from, valid_to, is_current)
VALUES (11, 'C-7', 'Pro', '2026-03-01', '9999-12-31', TRUE);`,
              activeLines: [1, 3, 4],
              packet: "SCD2 New Version",
              telemetry: [
                tm("History Kept", "Full Audit", "ok"),
                tm("Surrogate Key", "sk=10 -> 11", "ok"),
                tm("Fan-Out", "0%", "ok"),
              ],
              stages: [
                st("old", "sk=10 Free", "Closed Mar 1", "done", "Historical"),
                st("new", "sk=11 Pro", "is_current=true", "active", "Current"),
                st("fct", "fact_orders", "Exact Tier Join", "done"),
              ],
              inspect: [
                kv("feb_tier", "Free (sk=10)", true),
                kv("mar_tier", "Pro (sk=11)", true),
              ],
            },
            {
              tag: "STATE",
              title: "3. SCD Type 3: Side-by-Side Previous Column",
              explanation:
                "When analysts only need to compare 'Current Territory' vs 'Prior Territory' after a single annual reorganization, SCD Type 3 adds a `previous_territory` column on the same row instead of creating new rows.",
              keyIdea: "SCD Type 3 tracks exactly one prior state on the same row for simple before/after comparisons.",
              whatChanged: [
                "Moved `West` into `previous_region` and updated `current_region = 'Central'`",
                "Row count stays 1:1 with natural key",
              ],
              notice: "Type 3 forgets anything older than 1 change—use Type 2 whenever full timeline history is required.",
              code: `-- SCD Type 3: keep current + 1 previous value in same row
UPDATE dim_rep
SET previous_region = current_region, current_region = 'Central'
WHERE rep_id = 'R-14';`,
              activeLines: [2, 3],
              packet: "SCD3 Prev Col",
              telemetry: [
                tm("History Depth", "1 Step Back", "ok"),
                tm("Row Count", "1:1 Natural", "ok"),
                tm("Before/After", "1-Col Query", "ok"),
              ],
              stages: [
                st("cur", "West -> Prev", "Shift Column", "done"),
                st("upd", "Central -> Cur", "Same Row", "active", "SCD Type 3"),
                st("rep", "BI Compare", "Old vs New", "done"),
              ],
              inspect: [
                kv("previous_region", "West", true),
                kv("current_region", "Central"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Natural-Key Joins on SCD2 Double-Count Revenue",
              explanation:
                "Joining `fact_orders` to `dim_customer` on `customer_id` instead of `cust_sk` without filtering `is_current = TRUE` multiplies every order by the number of historical customer rows!",
              keyIdea: "Joining facts to multi-row SCD2 dimensions without surrogate keys silently inflates metrics.",
              whatChanged: [
                "Replaced `ON f.customer_id = d.customer_id` with `ON f.cust_sk = d.sk`",
                "Eliminated 2x revenue double-counting in executive reports",
              ],
              notice: "Enforce surrogate-key uniqueness and fact row-count preservation tests in CI!",
              code: `-- BUG: joins 1 order to 2 SCD2 rows (2x revenue!)
-- JOIN dim_customer d ON f.customer_id = d.customer_id
-- FIX: always join on point-in-time surrogate key
JOIN dim_customer d ON f.cust_sk = d.sk;`,
              activeLines: [4],
              packet: "Fan-Out Guard",
              telemetry: [
                tm("Row Fan-Out", "Prevented", "ok"),
                tm("Join Key", "cust_sk", "ok"),
                tm("Revenue Diff", "$0.00", "ok"),
              ],
              stages: [
                st("bad", "Natural Join", "2x Inflated!", "error", "Fan-Out Bug"),
                st("fix", "SK Join", "f.cust_sk = d.sk", "active", "1-to-1 Safe"),
                st("ok", "Finance KPI", "Exact Revenue", "done"),
              ],
              inspect: [
                kv("bad_sum", "$238 (2x bug)"),
                kv("exact_sum", "$119 (fixed)", true),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-20-oltp-vs-olap-columnar",
          6,
          "OLTP vs OLAP & Columnar Storage",
          "python",
          `rows = [
    {"id": 1, "country": "US", "amt": 50},
    {"id": 2, "country": "IN", "amt": 30},
    {"id": 3, "country": "US", "amt": 70},
]
# Columnar Parquet stores columns contiguously -> reads ONLY 'amt' & 'country'!
col_country = [r["country"] for r in rows]
col_amt = [r["amt"] for r in rows]
print("US Sum (touched 2 cols only):", sum(a for c, a in zip(col_country, col_amt) if c == "US"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Row-Oriented (OLTP) vs Columnar (OLAP Parquet/ORC)",
              explanation:
                "OLTP databases (Postgres/MySQL) store all 50 columns of one row together on disk so updating 1 order is instant. OLAP warehouses and Parquet store each column together contiguously—so `SUM(amount)` reads ONLY the `amount` column and skips 49 others!",
              caption: "Row Store = Fast Single-Row Writes · Columnar Store = 10x–50x Faster Analytical Scans",
              keyIdea: "Row stores optimize single-record lookups; Columnar stores optimize wide analytical aggregations.",
              whatChanged: [
                "OLTP read 100% of row bytes; Parquet read only 1 column (2% of bytes)",
                "Dictionary + RLE encoding compressed repeated strings 8x smaller",
              ],
              notice: "Never use Parquet for high-frequency single-row point updates—that's what OLTP is for!",
              zones: [
                { id: "row", label: "OLTP Row Pages", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "col", label: "OLAP Column Chunks", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "OLTP vs OLAP Benchmark",
                kind: "bars",
                rows: [
                  { label: "OLTP Point Lookup", value: "0.8 ms", pct: 95, badge: "Row Store" },
                  { label: "OLAP 1B-Row SUM()", value: "0.4 sec", pct: 90, badge: "Columnar" },
                  { label: "Parquet Compression", value: "6x - 10x", pct: 85, badge: "RLE / Dict" },
                ],
              },
              code: `-- OLAP query reads ONLY 2 columns out of 80 in Parquet!
SELECT country, SUM(amount)
FROM lake.fact_orders
GROUP BY 1;`,
              activeLines: [1, 2],
              packet: "Columnar Scan",
              telemetry: [
                tm("Cols Scanned", "2 / 80", "ok"),
                tm("Compression", "8x RLE+Dict", "ok"),
                tm("Scan Speed", "40x Faster", "ok"),
              ],
              stages: [
                st("oltp", "OLTP Row DB", "Reads All 80 Cols", "done"),
                st("col", "Parquet Cols", "Read 2 Cols Only", "active", "97% Skipped"),
                st("simd", "Vectorized CPU", "SIMD Sum", "done"),
              ],
              inspect: [
                kv("storage_layout", "Columnar", true),
                kv("io_reduction", "97%"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Row Groups, Min/Max Zone Maps & Dictionary Encoding",
              explanation:
                "Parquet splits data into ~128 MB Row Groups and stores min/max statistics in the file footer. When you filter `order_date = '2026-05-01'`, the engine skips every Row Group whose `[min, max]` doesn't overlap—zero decompression needed.",
              keyIdea: "Sorting/clustering data by your most-filtered columns makes Parquet zone maps skip 95%+ of data.",
              whatChanged: [
                "Clustered table by `(tenant_id, order_date)`",
                "Row-group min/max footer skipped 19 of 20 row groups",
              ],
              notice: "Dictionary encoding turns repeated strings like `'United States'` into tiny 2-bit integers!",
              code: `-- Clustering / Z-Ordering tightens Parquet min/max bounds
OPTIMIZE lake.fact_orders ZORDER BY (tenant_id, order_date);`,
              activeLines: [2],
              packet: "Zone Map Skip",
              telemetry: [
                tm("Groups Read", "1 / 20", "ok"),
                tm("Dict Encode", "Active", "ok"),
                tm("CPU Saved", "95%", "ok"),
              ],
              stages: [
                st("ftr", "Parquet Footer", "Check Min/Max", "done"),
                st("skp", "Skip 19 Groups", "Out of Range", "active", "Zone Map"),
                st("rd", "Read 1 Group", "Fast Result", "done"),
              ],
              inspect: [
                kv("zorder_cols", "tenant_id, order_date", true),
                kv("groups_pruned", "95%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: High-Cardinality UUIDs & `SELECT *` on Columnar",
              explanation:
                "Running `SELECT *` on an 80-column Parquet table throws away columnar pruning completely! And sorting by a random UUID scatters min/max ranges across every row group, defeating data skipping.",
              keyIdea: "Project only needed columns in SQL (`SELECT col1, col2`) and sort by time or tenant, never random UUIDs.",
              whatChanged: [
                "Replaced `SELECT *` with explicit 4-column projection",
                "Changed cluster key from `order_uuid` to `(order_date, region)`",
              ],
              notice: "Always name exact columns in dbt and BI models instead of `SELECT *`.",
              code: `-- BAD: SELECT * FROM fact_orders (reads all 80 columns!)
-- GOOD: project only required columns
SELECT order_id, order_date, region, net_usd FROM fact_orders;`,
              activeLines: [3],
              packet: "Projection Guard",
              telemetry: [
                tm("Bytes Read", "-94%", "ok"),
                tm("SELECT *", "Eliminated", "ok"),
                tm("Sort Key", "Date + Region", "ok"),
              ],
              stages: [
                st("bad", "SELECT *", "Reads 80 Cols!", "error", "Wastes I/O"),
                st("prj", "4 Cols Only", "Column Pruned", "active", "94% Less"),
                st("ok", "Sub-Sec BI", "Low Cost", "done"),
              ],
              inspect: [
                kv("projected_cols", "4 / 80", true),
                kv("sort_key", "order_date, region"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 7,
      title: "Data Quality & Observability",
      lessons: [
        makeDataLesson(
          "de-21-automated-quality-contracts",
          7,
          "Automated Data Quality Contracts",
          "python",
          `batch = [
    {"order_id": "O-1", "usd": 49.0},
    {"order_id": "O-2", "usd": -12.0},
]
errors = [r["order_id"] for r in batch if not r["order_id"] or r["usd"] <= 0]
print("Contract violations:", errors)
print("Gate decision:", "HALT_PUBLISH" if errors else "PROMOTE_GOLD")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Write-Audit-Publish (WAP) Stops Bad Data Before Prod",
              explanation:
                "Even if Spark exits with status 0, silent null spikes or duplicate IDs can poison executive dashboards. With Write-Audit-Publish, jobs write into a staging branch, run automated quality assertions, and only atomically swap to Prod if 100% pass.",
              caption: "Stage Write -> Automated Quality Gate -> Atomic Prod Publish (or Quarantine)",
              keyIdea: "Never overwrite live production Gold tables until automated quality checks pass.",
              whatChanged: [
                "Pipeline writes new batch to `audit_branch` first",
                "Failed `usd > 0` check halts swap; yesterday's clean Gold stays live",
              ],
              notice: "Stale-but-accurate Gold data is far better than silently publishing corrupted totals.",
              zones: [
                { id: "wr", label: "Write Stage", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "au", label: "Contract Gate", fromIdx: 1, toIdx: 1, tone: "amber" },
                { id: "pb", label: "Atomic Swap", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Core Automated Quality Assertions",
                kind: "cheatsheet",
                rows: [
                  { label: "Completeness", value: "not_null(pk)", badge: "Schema" },
                  { label: "Uniqueness", value: "unique(order_id)", badge: "Dedup" },
                  { label: "Validity", value: "amount > 0", badge: "Domain" },
                ],
              },
              code: `-- Write-Audit-Publish (WAP) on Iceberg branches
WRITE INTO lake.orders@audit_branch ...;
-- Run automated expectations -> pass?
CALL catalog.fast_forward('lake.orders', 'main', 'audit_branch');`,
              activeLines: [2, 4],
              packet: "WAP Gate",
              telemetry: [
                tm("Bad Data Live", "0 sec", "ok"),
                tm("Audit Branch", "Verified", "ok"),
                tm("Swap Mode", "Atomic", "ok"),
              ],
              stages: [
                st("wr", "Write Audit", "Staging Branch", "done"),
                st("au", "Quality Gate", "Check Contracts", "active", "WAP Gate"),
                st("pb", "Publish Prod", "Atomic Swap", "done"),
              ],
              inspect: [
                kv("pattern", "Write-Audit-Publish", true),
                kv("prod_exposure", "Zero"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Declarative Expectations & Quarantine Tables",
              explanation:
                "When 50 out of 5M rows fail a format rule (e.g., negative refund or unknown currency), crashing the entire 3 AM batch blocks 99.999% good data. Route bad rows into a `quarantine` table with the failure reason while good rows advance.",
              keyIdea: "Choose per rule: Fail-Pipeline on systemic breaks vs Quarantine-Row on isolated bad records.",
              whatChanged: [
                "Rows failing `amount > 0` diverted to `quarantine.orders`",
                "Alert fires if quarantine ratio exceeds 1% of total batch",
              ],
              notice: "Always attach `_quarantine_reason` and `_ingested_at` so engineers can replay fixed rows easily.",
              code: `valid_df = df.filter("order_id IS NOT NULL AND amount > 0")
quarantine_df = df.filter("order_id IS NULL OR amount <= 0") \\
    .withColumn("_reason", F.lit("invalid_amount_or_pk"))`,
              activeLines: [1, 2, 3],
              packet: "Quarantine Split",
              telemetry: [
                tm("Good Rows", "99.99%", "ok"),
                tm("Quarantined", "Tagged", "warn"),
                tm("Threshold", "< 1% Safe", "ok"),
              ],
              stages: [
                st("chk", "Rule Engine", "Row Validation", "done"),
                st("ok", "Silver Valid", "4.99M Clean", "active", "Proceed"),
                st("qr", "Quarantine", "50 Bad Rows", "error", "Logged"),
              ],
              inspect: [
                kv("quarantine_rate", "0.001%", true),
                kv("halt_threshold", "1.0%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Testing Schema Without Testing Distribution Drift",
              explanation:
                "A batch can have zero NULLs and unique IDs, yet still be broken because an upstream bug started sending amounts in dollars instead of cents (100x drop in mean)! Combine schema checks with statistical distribution bounds.",
              keyIdea: "Check both row-level constraints AND batch-level statistical bounds (row count, mean, p95).",
              whatChanged: [
                "Added 7-day rolling mean check on `order_usd`",
                "Caught 100x currency unit bug within 5 minutes of landing",
              ],
              notice: "Compare today's volume against the same day last week so normal weekend dips don't trigger false alarms.",
              code: `# Batch-level distribution guard catches unit bugs (cents vs USD)
assert 20.0 <= batch_mean_usd <= 150.0, f"Mean drift: {batch_mean_usd}"`,
              activeLines: [2],
              packet: "Drift Guard",
              telemetry: [
                tm("Unit Bug", "Caught!", "ok"),
                tm("Mean Check", "$20 - $150", "ok"),
                tm("False Alarms", "Low", "ok"),
              ],
              stages: [
                st("sc", "Schema Pass", "Types OK", "done"),
                st("st", "Stat Monitor", "Mean = $0.65!", "error", "100x Drop"),
                st("hl", "Halt Swap", "Unit Bug Caught", "done"),
              ],
              inspect: [
                kv("batch_mean", "$0.65 (ALERT)", true),
                kv("expected_range", "$20 - $150"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-22-lineage-freshness-slas",
          7,
          "Data Lineage & Freshness SLAs",
          "python",
          `today_rows = 1200
baseline_avg = 50000
drop_pct = (baseline_avg - today_rows) / baseline_avg * 100
status = "CIRCUIT_BREAKER_TRIP" if drop_pct > 40 else "OK"
print(f"Volume drop: {drop_pct:.1f}% -> {status}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. The 5 Pillars of Data Observability",
              explanation:
                "Observability tracks five signals automatically across every critical table: Freshness (did it update on time?), Volume (did row count crash?), Schema (did a column rename?), Distribution (did nulls spike?), and Lineage (who depends on it?).",
              keyIdea: "Green pipeline logs don't prove healthy data—monitor the 5 data observability pillars directly.",
              whatChanged: [
                "Automated monitors track freshness SLA and 7-day volume baseline",
                "Caught a 97% upstream drop before dashboards opened at 9 AM",
              ],
              notice: "Freshness and Volume monitors alone catch over 70% of real production data incidents.",
              code: `checks = {
    "freshness_min": 12,        # SLA <= 30 min
    "volume_vs_7d": -97.6,      # ALERT: >40% drop!
    "null_user_id_pct": 0.0,    # Distribution check
}`,
              activeLines: [2, 3, 4],
              packet: "5-Pillar Check",
              telemetry: [
                tm("Freshness", "12 min", "ok"),
                tm("Volume Drop", "-97.6%", "bad"),
                tm("Null Rate", "0.0%", "ok"),
              ],
              stages: [
                st("fr", "Freshness", "12m <= 30m", "done"),
                st("vl", "Volume Check", "1.2k vs 50k!", "error", "Anomaly!"),
                st("ds", "Distribution", "Nulls 0.0%", "done"),
                st("al", "Pager Alert", "Owner Notified", "active"),
              ],
              inspect: [
                kv("pillar_failed", "Volume", true),
                kv("expected_rows", "~50,000"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Column-Level Lineage Traces Blast Radius Instantly",
              explanation:
                "When a backend team considers renaming `unit_price`, OpenLineage column-level graphs map every downstream staging model, Gold fact, ML feature, and executive chart that reads `unit_price`—in seconds.",
              keyIdea: "Column-level lineage answers 'who breaks if I touch this column?' before the PR merges.",
              whatChanged: [
                "OpenLineage mapped `raw.orders.unit_price -> stg -> fct -> exec_bi`",
                "Impacted 4 downstream owners auto-tagged on the schema PR",
              ],
              notice: "Emit OpenLineage metadata events natively from Spark, Airflow, and dbt into one catalog.",
              code: `# Column lineage graph for unit_price
raw.orders.unit_price
  -> stg_orders.unit_price_usd
    -> fct_orders.gross_gmv
      -> bi.exec_revenue_dashboard`,
              activeLines: [2, 3, 4],
              packet: "Column Lineage",
              telemetry: [
                tm("Impact Trace", "4 Assets", "ok"),
                tm("MTTR", "4h -> 8m", "ok"),
                tm("Standard", "OpenLineage", "ok"),
              ],
              stages: [
                st("raw", "raw.orders", "unit_price", "done"),
                st("stg", "stg_orders", "unit_price_usd", "active", "Traced"),
                st("fct", "fct_orders", "gross_gmv", "active", "Impacted"),
                st("bi", "Exec Chart", "Auto-Notified", "done"),
              ],
              inspect: [
                kv("root_col", "raw.orders.unit_price", true),
                kv("downstream_cnt", "4 assets"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Freshness SLA Blindness & Alert Fatigue",
              explanation:
                "Static `rows > 10000` thresholds page engineers every Sunday when B2B traffic dips naturally. Use day-of-week seasonal baselines and attach explicit Freshness SLAs only on Tier-1 tables.",
              keyIdea: "Compare against same-weekday seasonality and reserve P1 pages for Tier-1 tables.",
              whatChanged: [
                "Switched static threshold to 4-same-weekday rolling baseline",
                "Noisy false-positive alerts dropped by 88%",
              ],
              notice: "Always surface data freshness timestamps directly inside BI dashboards so users trust what they see.",
              code: `# Seasonality-aware check compares Sunday to past 4 Sundays
expected = avg_last_4_same_weekdays("fct_orders")
alert = today_count < expected * 0.65`,
              activeLines: [2, 3],
              packet: "Seasonal SLA",
              telemetry: [
                tm("False Alerts", "-88%", "ok"),
                tm("Baseline", "Day-of-Week", "ok"),
                tm("Alert Trust", "High", "ok"),
              ],
              stages: [
                st("st", "Static Rule", "Sunday Noise!", "error", "Noisy"),
                st("se", "Seasonal Base", "4-Sun Rolling", "active", "Smart"),
                st("sl", "Clean Alerts", "Real Bugs Only", "done"),
              ],
              inspect: [
                kv("baseline", "Same Weekday", true),
                kv("noise_reduction", "88%"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 8,
      title: "Cloud Data Platforms",
      lessons: [
        makeDataLesson(
          "de-23-object-lake-serverless-sql",
          8,
          "Object Lake & Serverless SQL",
          "python",
          `queries = [
    {"name": "full_json_scan", "gb_scanned": 420},
    {"name": "parquet_partitioned", "gb_scanned": 3.5},
]
cost_per_tb = 5.0
for q in queries:
    cost = (q["gb_scanned"] / 1000.0) * cost_per_tb
    print(f"{q['name']:20s} | scanned={q['gb_scanned']:5.1f} GB | cost=\${cost:.4f}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Decoupled Object Storage + Serverless SQL Federation",
              explanation:
                "Modern cloud data platforms separate durable Managed Object Storage from elastic Serverless SQL compute pools. Analysts query Parquet or Iceberg files directly with standard SQL—paying strictly per terabyte scanned or query second with zero always-on clusters.",
              caption: "Managed Object Storage (Cold/Hot Files) + Serverless SQL Pool = Elastic Ad-Hoc Analytics",
              keyIdea: "Serverless SQL lets you query open lake files immediately without provisioning permanent cluster VMs.",
              whatChanged: [
                "Ad-hoc query spun up serverless SQL workers for 6 seconds",
                "Compute released immediately to $0 idle cost afterward",
              ],
              notice: "Serverless pay-per-TB engines punish unpartitioned `SELECT *` JSON scans—convert to partitioned Parquet first!",
              zones: [
                { id: "obj", label: "Object Lake Layer", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "sql", label: "Serverless Compute", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "out", label: "Federated Result", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "JSON vs Partitioned Parquet Scan",
                kind: "bars",
                rows: [
                  { label: "Raw JSON Scan", value: "420 GB · $2.10", pct: 95, badge: "Costly" },
                  { label: "Parquet + Partition", value: "3.5 GB · $0.02", pct: 8, badge: "120x Cheaper" },
                ],
              },
              code: `-- Query partitioned Iceberg/Parquet directly via Serverless SQL
SELECT region, COUNT(*), SUM(usd)
FROM object_lake.orders_parquet
WHERE dt >= '2026-05-01' AND dt <= '2026-05-07'
GROUP BY 1;`,
              activeLines: [2, 3, 4],
              packet: "Serverless SQL",
              telemetry: [
                tm("Idle Cost", "$0.00", "ok"),
                tm("Bytes Scanned", "3.5 GB", "ok"),
                tm("Query Cost", "$0.02", "ok"),
              ],
              stages: [
                st("obj", "Object Lake", "Parquet + Meta", "done"),
                st("sql", "Serverless SQL", "Elastic Pool", "active", "Pay/Query"),
                st("res", "BI Output", "6s Response", "done"),
              ],
              inspect: [
                kv("compute_model", "Serverless SQL", true),
                kv("idle_billing", "$0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Federated Joins Across Object Lake & Operational SQL",
              explanation:
                "Instead of building fragile ETL pipelines just to combine live customer tiers from Managed Postgres with 20 TB of clickstreams in Object Storage, federated SQL pushes filters down to both sources and joins them on the fly.",
              keyIdea: "Query federation joins live operational tables and lakehouse history without extra ETL hops.",
              whatChanged: [
                "Federated engine pushed `WHERE active = true` down to Postgres",
                "Joined small dimension result directly with Object Lake Parquet",
              ],
              notice: "Never federate massive 100M-row table joins directly against production OLTP—use CDC into the Lakehouse for heavy joins!",
              code: `-- Federated read: small OLTP lookup + massive Object Lake events
SELECT c.tier, COUNT(e.event_id)
FROM federated_pg.customers c
JOIN object_lake.click_events e ON c.id = e.customer_id
WHERE e.dt = '2026-05-01' GROUP BY 1;`,
              activeLines: [3, 4, 5],
              packet: "Federated Query",
              telemetry: [
                tm("Extra ETL", "0 Jobs", "ok"),
                tm("OLTP Pushdown", "Filtered", "ok"),
                tm("Freshness", "Live", "ok"),
              ],
              stages: [
                st("pg", "Managed PG", "Small Lookup", "done"),
                st("fed", "SQL Federator", "Pushdown Join", "active", "No Copy"),
                st("obj", "Object Lake", "Pruned Parquet", "done"),
              ],
              inspect: [
                kv("federated_sources", "PG + Object Lake", true),
                kv("etl_copied", "0 MB"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unbounded Scan Bills on Serverless Pay-Per-TB",
              explanation:
                "One analyst running `SELECT * FROM raw_json_logs` in a loop can scan 200 TB over a weekend and burn an entire month's budget! Enforce per-query byte caps and daily team scan quotas.",
              keyIdea: "Set hard `MAX_BYTES_BILLED` limits and convert hot JSON folders to partitioned Parquet.",
              whatChanged: [
                "Configured 500 GB per-query scan guardrail on ad-hoc workgroup",
                "Auto-cancelled runaway unpartitioned scan before billing spike",
              ],
              notice: "Teach analysts to preview tables with `LIMIT 10` on partitioned slices rather than scanning raw roots.",
              code: `-- Workgroup cost guardrail: abort any query scanning > 500 GB
SET QUERY_MAX_BYTES_SCANNED = 500000000000;`,
              activeLines: [2],
              packet: "Scan Cap Guard",
              telemetry: [
                tm("Query Cap", "500 GB Max", "ok"),
                tm("Runaway Bill", "Blocked", "ok"),
                tm("Parquet Conv", "120x Saved", "ok"),
              ],
              stages: [
                st("bad", "SELECT * JSON", "40TB Scan!", "error", "Aborted"),
                st("cap", "Workgroup Cap", "500 GB Limit", "active", "Blocked"),
                st("ok", "Partitioned", "3.5 GB OK", "done"),
              ],
              inspect: [
                kv("max_bytes_cap", "500 GB", true),
                kv("budget_protected", "True"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-24-unified-lakehouse-analytics",
          8,
          "Unified Lakehouse Analytics",
          "python",
          `workspace = {
    "catalog": "unified_governance",
    "compute": ["interactive_sql", "spark_batch", "ml_gpu"],
    "storage": "open_iceberg_delta_object_store",
}
print("Unified engines sharing 1 governed copy:", workspace["compute"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. One Governed Lakehouse Serving SQL, Spark & AI/ML",
              explanation:
                "Unified Lakehouse platforms combine elastic SQL warehouses, auto-scaling Spark notebooks, streaming pipelines, and ML feature stores over a single open Iceberg/Delta storage tier—eliminating cross-platform data copies.",
              keyIdea: "Bring diverse compute engines (SQL, Spark, ML) to one governed open data copy.",
              whatChanged: [
                "SQL BI, PySpark ETL, and ML training read exact same table version",
                "Eliminated nightly export jobs between warehouse and ML buckets",
              ],
              notice: "Shared governance means a column masked for PII stays masked in SQL, Spark, and notebooks alike.",
              code: `unified_platform:
  storage: open_table_format_on_object_store
  catalog: central_unity_governance
  engines: [serverless_sql_warehouse, autoscaling_spark, ml_workbench]`,
              activeLines: [2, 3, 4],
              packet: "Unified Platform",
              telemetry: [
                tm("Data Copies", "1 Single Copy", "ok"),
                tm("Engines", "SQL + Spark + ML", "ok"),
                tm("Policy Sync", "Unified", "ok"),
              ],
              stages: [
                st("cat", "Unified Cat", "RBAC + Lineage", "done"),
                st("tbl", "Open Tables", "1 Lake Copy", "active", "Zero Copy"),
                st("eng", "SQL/Spark/ML", "Shared Access", "done"),
              ],
              inspect: [
                kv("single_copy", "True", true),
                kv("engines", "3 Shared"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Elastic Multi-Cluster Scaling & Photon/Vectorized Execution",
              explanation:
                "At 9 AM Monday when 200 analysts open dashboards simultaneously, Serverless Lakehouse SQL auto-scales compute clusters in seconds using vectorized C++/SIMD engines, then auto-suspends after 5 minutes of idle time.",
              keyIdea: "Auto-scaling concurrency clusters + 5-minute auto-suspend balance fast BI with lean cloud spend.",
              whatChanged: [
                "Monday 9 AM spike auto-scaled from 1 to 4 SQL clusters with 0 queuing",
                "Evening idle auto-suspend cut non-working-hour compute spend 65%",
              ],
              notice: "Separate interactive BI clusters from heavy nightly ETL clusters so batch jobs never slow down dashboards.",
              code: `sql_warehouse_pool:
  size: Medium
  min_clusters: 1
  max_clusters: 4        # Auto-scales concurrency spikes
  auto_stop_minutes: 5   # Suspends when idle!`,
              activeLines: [4, 5],
              packet: "Elastic Auto-Stop",
              telemetry: [
                tm("Queue Wait", "0 sec", "ok"),
                tm("Idle Bill", "Auto-Stop 5m", "ok"),
                tm("Vector Engine", "SIMD Fast", "ok"),
              ],
              stages: [
                st("am", "9AM 200 Users", "Scale 1 -> 4", "active", "Zero Queue"),
                st("vec", "Vector Engine", "Sub-Sec BI", "done"),
                st("pm", "Idle 5 Min", "Auto-Suspend", "done"),
              ],
              inspect: [
                kv("max_clusters", "4", true),
                kv("auto_stop_min", "5"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Leaving Always-On Oversized Clusters Idle",
              explanation:
                "Creating an X-Large notebook cluster with `auto_terminate = off` for a 20-minute experiment burns thousands of dollars over the weekend!",
              keyIdea: "Enforce cluster policies requiring short auto-termination and isolated workload pools.",
              whatChanged: [
                "Cluster policy enforces max 30-minute idle auto-termination",
                "Isolated Interactive BI pool from Heavy ETL pool",
              ],
              notice: "Tag every cluster with `owner` and `team` for transparent FinOps chargeback.",
              code: `cluster_policy:
  autotermination_minutes: { max: 30, default: 15 }
  spot_workers: true`,
              activeLines: [2, 3],
              packet: "Cluster Policy",
              telemetry: [
                tm("Idle Leak", "0 hrs", "ok"),
                tm("Auto-Term", "15-30 min", "ok"),
                tm("FinOps Savings", "60%", "ok"),
              ],
              stages: [
                st("bad", "No Auto-Stop", "Weekend Burn!", "error", "Waste"),
                st("pol", "Cluster Policy", "15m Auto-Stop", "active", "Enforced"),
                st("ok", "Clean FinOps", "60% Saved", "done"),
              ],
              inspect: [
                kv("autoterm_max", "30 min", true),
                kv("spot_workers", "Enabled"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-25-petabyte-columnar-warehousing",
          8,
          "Petabyte Columnar Warehousing & Streaming",
          "python",
          `warehouse = {
    "storage": "micro_partitioned_columnar",
    "compute": "independent_virtual_warehouses",
    "streaming_ingest": "micro_batch_pipe_to_table",
}
print("Zero-copy cloning + elastic MPP:", warehouse)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Decoupled MPP Compute Warehouses & Micro-Partitions",
              explanation:
                "Cloud petabyte warehouses automatically shred ingested tables into compressed 16–50 MB immutable columnar micro-partitions in Managed Object Storage, while independent Virtual Warehouses (Compute) mount only the partitions needed for each query.",
              keyIdea: "Independent Virtual Warehouses share one storage layer with zero resource contention.",
              whatChanged: [
                "Loading Warehouse writes new micro-partitions while BI Warehouse reads cleanly",
                "Zero lock contention between heavy ETL and executive dashboards",
              ],
              notice: "Result caching returns repeated identical BI queries in <50ms at zero compute cost!",
              code: `-- Separate compute pools share the exact same storage cleanly
USE WAREHOUSE etl_loader_xl;   -- Nightly ingest compute
USE WAREHOUSE bi_readers_m;    -- Isolated dashboard compute`,
              activeLines: [2, 3],
              packet: "Isolated Compute",
              telemetry: [
                tm("Contention", "0%", "ok"),
                tm("Micro-Parts", "16 MB Col", "ok"),
                tm("Result Cache", "24h Free", "ok"),
              ],
              stages: [
                st("etl", "ETL Pool XL", "Writes Storage", "done"),
                st("str", "Micro-Parts", "Shared Storage", "active", "Zero Lock"),
                st("bi", "BI Pool M", "Sub-Sec Reads", "done"),
              ],
              inspect: [
                kv("compute_isolation", "Per-Workload", true),
                kv("result_cache", "Enabled"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Zero-Copy Cloning & Continuous Streaming Ingest",
              explanation:
                "Need a 50 TB production database in Staging to test a migration? Zero-Copy Cloning creates a writable Staging table in 1 second by copying ONLY metadata pointers—paying $0 extra storage until you modify rows. Continuous streaming pipes land Kafka events every few seconds.",
              keyIdea: "Zero-Copy Clones copy metadata pointers, not terabytes, making Staging environments instant and free.",
              whatChanged: [
                "Created full 50 TB `staging_orders` clone in 1.1 seconds",
                "Continuous streaming pipe lands events within 15 seconds",
              ],
              notice: "Clone production schemas into ephemeral PR test environments inside CI/CD!",
              code: `-- Instant 50 TB staging environment using ZERO extra storage!
CREATE DATABASE staging_db CLONE prod_db;`,
              activeLines: [2],
              packet: "Zero-Copy Clone",
              telemetry: [
                tm("Clone Time", "1.1 sec", "ok"),
                tm("Extra Storage", "0 TB", "ok"),
                tm("Stream Lag", "15 sec", "ok"),
              ],
              stages: [
                st("prd", "Prod 50 TB", "Micro-Parts", "done"),
                st("cln", "Clone Pointers", "Metadata Only", "active", "1.1s Free"),
                st("stg", "Staging Test", "Safe Writes", "done"),
              ],
              inspect: [
                kv("clone_storage", "0 TB extra", true),
                kv("stream_lag", "15s"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Over-Clustering Costs & Oversized Warehouse Tiers",
              explanation:
                "Doubling warehouse compute from Medium (4 credits/hr) to 2X-Large (32 credits/hr) for a small query wastes 8x credits if the query isn't I/O-bound! And clustering keys on rarely filtered columns burn continuous background re-clustering spend.",
              keyIdea: "Scale UP warehouse size for large spilled scans; scale OUT clusters for high user concurrency.",
              whatChanged: [
                "Right-sized BI pool to Small with multi-cluster scale-out",
                "Removed unused clustering key, saving $3,200/month",
              ],
              notice: "Monitor queries spilling to remote storage to know when scaling UP is genuinely needed.",
              code: `-- Scale UP for huge single-query spill; scale OUT for concurrency
ALTER WAREHOUSE bi_pool SET WAREHOUSE_SIZE = 'SMALL' MAX_CLUSTER_COUNT = 5;`,
              activeLines: [2],
              packet: "Right-Size Pool",
              telemetry: [
                tm("Scale Up", "Big Queries", "ok"),
                tm("Scale Out", "Concurrency", "ok"),
                tm("Credits Saved", "58%", "ok"),
              ],
              stages: [
                st("bad", "2XL Always-On", "8x Overpay!", "error", "Oversized"),
                st("fit", "Small x5 Out", "Matches Load", "active", "58% Saved"),
                st("ok", "Zero Spill", "Fast & Lean", "done"),
              ],
              inspect: [
                kv("size", "SMALL", true),
                kv("max_clusters", "5"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 9,
      title: "Analytics Engineering with dbt",
      lessons: [
        makeDataLesson(
          "de-26-dbt-models-sources-ref",
          9,
          "dbt Models, Sources & ref() Lineage",
          "python",
          `models = {
    "stg_orders": ["source:raw.orders"],
    "stg_users":  ["source:raw.users"],
    "fct_orders": ["ref:stg_orders", "ref:stg_users"],
}
print("dbt DAG dependencies:")
for m, deps in models.items():
    print(f"  {m} <- {deps}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Version-Controlled SQL Select Statements as Software",
              explanation:
                "Instead of hand-running fragile `CREATE TABLE` scripts in a GUI, dbt turns every transformation into a pure `SELECT` file in Git. You write the `SELECT`; dbt builds the DDL/DML, resolves execution order, and runs in dev vs prod schemas cleanly.",
              caption: "Sources (Raw) -> Staging Models (ref) -> Marts (Gold) Built in Automatic DAG Order",
              keyIdea: "dbt brings Git version control, modularity, testing, and environments to SQL transformations.",
              whatChanged: [
                "Converted ad-hoc GUI scripts into modular `stg_` and `fct_` SQL files",
                "Dev runs build safely into `dev_alice` schema without touching prod",
              ],
              notice: "Follow the 3-layer dbt convention: `staging/` (1:1 clean views) -> `intermediate/` -> `marts/` (Gold tables).",
              zones: [
                { id: "src", label: "Raw Sources", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "stg", label: "Staging Views", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "mrt", label: "Gold Marts", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "dbt Materialization Cheatsheet",
                kind: "cheatsheet",
                rows: [
                  { label: "view", value: "Zero Storage · Staging", badge: "Fast Build" },
                  { label: "table", value: "Full Rebuild · Marts", badge: "Fast BI" },
                  { label: "incremental", value: "Append/Merge New", badge: "Large Data" },
                ],
              },
              code: `-- models/marts/fct_orders.sql
SELECT o.order_id, u.tier, o.amount_usd
FROM {{ ref('stg_orders') }} o
JOIN {{ ref('stg_users') }} u ON o.user_id = u.user_id`,
              activeLines: [3, 4],
              packet: "dbt ref() DAG",
              telemetry: [
                tm("Lineage", "Auto-Built", "ok"),
                tm("Environments", "dev -> prod", "ok"),
                tm("Git Tracked", "100%", "ok"),
              ],
              stages: [
                st("src", "source('raw')", "Raw Landing", "done"),
                st("stg", "stg_orders", "ref() View", "done"),
                st("fct", "fct_orders", "Materialized", "active", "Auto Order"),
              ],
              inspect: [
                kv("dag_resolver", "source() + ref()", true),
                kv("dev_schema", "dev_alice"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Why `source()` and `ref()` Replace Hardcoded Table Names",
              explanation:
                "Hardcoding `FROM prod_db.raw.orders` breaks testing in staging! Using `{{ source('raw', 'orders') }}` and `{{ ref('stg_orders') }}` automatically swaps schemas per environment AND constructs the full dependency DAG.",
              keyIdea: "`source()` registers raw inputs; `ref()` links models to build the exact execution DAG automatically.",
              whatChanged: [
                "dbt compiled `ref('stg_orders')` to `dev.stg_orders` in PR tests",
                "Execution DAG runs `stg_orders` and `stg_users` in parallel before `fct_orders`",
              ],
              notice: "Declare source freshness SLAs right inside `sources.yml` so dbt warns when raw loads lag!",
              code: `# models/staging/sources.yml
sources:
  - name: raw
    freshness:
      warn_after: { count: 2, period: hour }
    tables:
      - name: orders`,
              activeLines: [4, 5, 7],
              packet: "Source Freshness",
              telemetry: [
                tm("Hardcoded DBs", "0", "ok"),
                tm("Freshness SLA", "2 Hours", "ok"),
                tm("Parallel Run", "Auto DAG", "ok"),
              ],
              stages: [
                st("yml", "sources.yml", "Freshness 2h", "done"),
                st("cmp", "Jinja Compile", "Env Schema Map", "active", "ref()"),
                st("dag", "Parallel Run", "stg -> fct", "done"),
              ],
              inspect: [
                kv("source_freshness", "2h warn", true),
                kv("hardcoded_refs", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Circular `ref()` Loops & Heavy View Chains",
              explanation:
                "Making Model A `ref()` Model B while Model B `ref()`s Model A fails compilation with a cycle error. Also, stacking 5 deep `materialized='view'` layers forces BI tools to re-compute complex joins on every dashboard click!",
              keyIdea: "Materialize Staging as cheap `view`s and customer-facing Gold Marts as `table` or `incremental`.",
              whatChanged: [
                "Switched Gold `fct_orders` from `view` to `table` materialization",
                "BI dashboard load time fell from 14s to 0.3s",
              ],
              notice: "Keep staging models as thin 1:1 renames/casts—put heavy joins in intermediate or mart tables.",
              code: `{{ config(materialized='table') }}
-- Gold marts materialize physically so BI reads in milliseconds`,
              activeLines: [1],
              packet: "Mart Table Config",
              telemetry: [
                tm("BI Latency", "14s -> 0.3s", "ok"),
                tm("View Depth", "Bounded", "ok"),
                tm("Cycles", "0", "ok"),
              ],
              stages: [
                st("bad", "5 Deep Views", "14s BI Click!", "error", "Re-Computes"),
                st("tbl", "Gold = Table", "Pre-Built", "active", "0.3s BI"),
                st("ok", "Happy BI", "46x Faster", "done"),
              ],
              inspect: [
                kv("mart_type", "table", true),
                kv("bi_latency", "300 ms"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-27-dbt-incremental-snapshots",
          9,
          "Incremental Models & SCD2 Snapshots",
          "python",
          `existing = {"O-1": 20, "O-2": 50}
incoming = [{"id": "O-2", "amt": 55}, {"id": "O-3", "amt": 80}]
for row in incoming:
    existing[row["id"]] = row["amt"]  # Upsert via unique_key!
print("Merged incremental table:", existing)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Incremental Models Process Only New/Updated Rows",
              explanation:
                "Rebuilding a 5-billion-row `fct_events` table from scratch every hour wastes thousands of dollars. With `materialized='incremental'` and `is_incremental()`, dbt filters to rows newer than `MAX(updated_at)` in the target table and merges only the delta.",
              keyIdea: "`is_incremental()` turns O(all history) builds into fast O(recent delta) merges.",
              whatChanged: [
                "Incremental run scanned only the last 2 hours instead of 3 years",
                "Run time fell from 42 minutes to 35 seconds",
              ],
              notice: "Always pair `unique_key` with `incremental_strategy='merge'` so updated orders overwrite cleanly without duplicates!",
              code: `{{ config(materialized='incremental', unique_key='order_id') }}
SELECT order_id, status, amount_usd, updated_at
FROM {{ ref('stg_orders') }}
{% if is_incremental() %}
  WHERE updated_at >= (SELECT MAX(updated_at) FROM {{ this }})
{% endif %}`,
              activeLines: [1, 4, 5, 6],
              packet: "Incremental Merge",
              telemetry: [
                tm("Rows Scanned", "-99.5%", "ok"),
                tm("Runtime", "42m -> 35s", "ok"),
                tm("Duplicates", "0 (MERGE)", "ok"),
              ],
              stages: [
                st("max", "Read MAX(ts)", "From {{ this }}", "done"),
                st("flt", "Delta Filter", "Last 2 Hours", "active", "99% Less"),
                st("mrg", "MERGE INTO", "Upsert by Key", "done"),
              ],
              inspect: [
                kv("materialized", "incremental", true),
                kv("unique_key", "order_id"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Automated SCD Type 2 History With `dbt snapshot`",
              explanation:
                "Writing custom SCD Type 2 `UPDATE` + `INSERT` SQL by hand is error-prone. `dbt snapshot` automatically compares source rows and maintains `dbt_valid_from`, `dbt_valid_to`, and `dbt_scd_id` columns for you!",
              keyIdea: "`dbt snapshot` builds audit-ready SCD Type 2 tables with 8 lines of configuration.",
              whatChanged: [
                "Detected `tier` change from `'Free'` -> `'Pro'` on `C-7`",
                "Closed old row and opened new row with `dbt_valid_to = NULL`",
              ],
              notice: "Prefer `strategy='timestamp'` with a reliable `updated_at` column; use `strategy='check'` only when no timestamp exists.",
              code: `{% snapshot scd_customers %}
{{ config(target_schema='snapshots', unique_key='customer_id',
          strategy='timestamp', updated_at='updated_at') }}
SELECT customer_id, tier, email, updated_at FROM {{ source('raw', 'customers') }}
{% endsnapshot %}`,
              activeLines: [2, 3, 4],
              packet: "dbt Snapshot SCD2",
              telemetry: [
                tm("SCD Type", "Type 2 Auto", "ok"),
                tm("Cols Added", "valid_from/to", "ok"),
                tm("Hand SQL", "0 Lines", "ok"),
              ],
              stages: [
                st("src", "Source Table", "C-7 -> Pro", "done"),
                st("snp", "dbt snapshot", "Diff Timestamp", "active", "Auto SCD2"),
                st("hist", "History Table", "2 Rows Validated", "done"),
              ],
              inspect: [
                kv("strategy", "timestamp", true),
                kv("scd_columns", "dbt_valid_from/to"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Late-Arriving Updates Missed by Strict `MAX(ts)`",
              explanation:
                "If an offline mobile order syncs 2 hours late with an older `updated_at`, filtering `> MAX(updated_at)` skips it forever! Also, changing column logic in SQL requires running `dbt run --full-refresh` once.",
              keyIdea: "Use a lookback window (`- INTERVAL '3 days'`) in `is_incremental()` to catch late-arriving deltas.",
              whatChanged: [
                "Added 3-day lookback window inside `is_incremental()`",
                "Late-arriving order updates merged cleanly into target table",
              ],
              notice: "Set `full_refresh=false` in config on giant immutable event logs so nobody accidentally triggers a 50 TB rebuild!",
              code: `{% if is_incremental() %}
  -- 3-day lookback catches late-arriving mobile & webhook updates
  WHERE updated_at >= DATEADD(day, -3, (SELECT MAX(updated_at) FROM {{ this }}))
{% endif %}`,
              activeLines: [3],
              packet: "3-Day Lookback",
              telemetry: [
                tm("Late Updates", "Captured", "ok"),
                tm("Merge Key", "Idempotent", "ok"),
                tm("Rebuild Guard", "Protected", "ok"),
              ],
              stages: [
                st("lt", "Late Record", "2h Behind Max", "error"),
                st("lb", "3-Day Lookback", "Included Safe", "active", "Caught"),
                st("ok", "Clean Merge", "Zero Gaps", "done"),
              ],
              inspect: [
                kv("lookback_days", "3", true),
                kv("late_loss", "0 rows"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-28-dbt-testing-docs-contracts",
          9,
          "dbt Testing, Docs & CI/CD Data Contracts",
          "python",
          `contract_cols = {"order_id": "string", "amount_usd": "decimal"}
actual_cols = {"order_id": "string", "amount_usd": "float"}
mismatches = [k for k, v in contract_cols.items() if actual_cols.get(k) != v]
print("Contract check:", "FAIL -> " + str(mismatches) if mismatches else "PASS")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Schema Tests, Singular Tests & `dbt build`",
              explanation:
                "In dbt, tests live alongside models in `schema.yml`. Generic tests verify `not_null`, `unique`, `accepted_values`, and `relationships` (foreign keys), while `dbt build` runs each model AND immediately tests it before downstream marts run!",
              keyIdea: "`dbt build` halts broken models before bad rows ever propagate downstream.",
              whatChanged: [
                "Added `unique` + `not_null` on `order_id` and `relationships` on `user_id`",
                "Failed test on `stg_orders` prevented `fct_orders` from updating",
              ],
              notice: "Always run `dbt build` (test-as-you-go) instead of `dbt run` followed by `dbt test` at the end.",
              code: `models:
  - name: fct_orders
    columns:
      - name: order_id
        tests: [unique, not_null]
      - name: status
        tests:
          - accepted_values: { values: ['paid', 'refunded', 'pending'] }`,
              activeLines: [5, 7, 8],
              packet: "dbt build Gate",
              telemetry: [
                tm("Tests Run", "4 Assertions", "ok"),
                tm("Bad Downstream", "Blocked", "ok"),
                tm("Mode", "dbt build", "ok"),
              ],
              stages: [
                st("run", "Build Model", "stg_orders", "done"),
                st("tst", "Run Tests", "unique + valid", "active", "Inline Gate"),
                st("nxt", "Downstream", "Runs If Green", "done"),
              ],
              inspect: [
                kv("command", "dbt build", true),
                kv("tests", "unique, not_null, values"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Model Contracts Enforce Types & Docs Before Merge",
              explanation:
                "Enforcing `contract: { enforced: true }` on public Gold models guarantees column names and data types (`decimal(10,2)` vs `float`) NEVER silently change—breaking downstream dashboards or ML pipelines.",
              keyIdea: "Model contracts turn SQL schemas into strict API interfaces enforced at build time.",
              whatChanged: [
                "Enabled `contract.enforced: true` on `fct_orders`",
                "Auto-generated searchable `dbt docs` lineage site for analysts",
              ],
              notice: "Use `access: public` vs `private` on models so other teams only depend on contracted Gold interfaces.",
              code: `models:
  - name: fct_orders
    config:
      contract: { enforced: true }
    columns:
      - { name: order_id, data_type: string, constraints: [{ type: not_null }] }
      - { name: amount_usd, data_type: numeric(12,2) }`,
              activeLines: [4, 6, 7],
              packet: "Enforced Contract",
              telemetry: [
                tm("Type Lock", "Enforced", "ok"),
                tm("Docs Site", "Auto-Built", "ok"),
                tm("Access", "Public API", "ok"),
              ],
              stages: [
                st("con", "Contract YAML", "Types + NonNull", "done"),
                st("cmp", "Build Check", "Verifies Exact", "active", "Enforced"),
                st("doc", "dbt docs", "Live Lineage", "done"),
              ],
              inspect: [
                kv("contract_enforced", "true", true),
                kv("amount_type", "numeric(12,2)"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Merging SQL PRs Without Slim CI (`state:modified+`)",
              explanation:
                "Testing SQL changes only locally (or rebuilding 1,000 models on every tiny PR) slows teams down. Slim CI uses `dbt build --select state:modified+ --defer` to test ONLY the modified model + its downstream dependents against prod!",
              keyIdea: "Slim CI tests modified models and downstream impacts in minutes inside GitHub Actions before merge.",
              whatChanged: [
                "CI compares PR manifest against prod `manifest.json`",
                "Builds & tests 4 impacted models in 90 seconds instead of 40 minutes",
              ],
              notice: "Store the production `manifest.json` artifact after every main merge so Slim CI can diff against it.",
              code: `# Slim CI in GitHub Actions: test ONLY modified models + children
dbt build --select state:modified+ --defer --state ./prod_artifacts`,
              activeLines: [2],
              packet: "Slim CI Diff",
              telemetry: [
                tm("Models Built", "4 / 400", "ok"),
                tm("PR CI Time", "90 sec", "ok"),
                tm("Prod Safe", "Defer Read", "ok"),
              ],
              stages: [
                st("pr", "PR Opened", "1 Model Edited", "done"),
                st("slm", "state:modified+", "4 Impacted Only", "active", "90s CI"),
                st("ok", "PR Mergeable", "All Tests Green", "done"),
              ],
              inspect: [
                kv("selector", "state:modified+", true),
                kv("defer_prod", "True"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 10,
      title: "Advanced Data Architecture",
      lessons: [
        makeDataLesson(
          "de-29-data-mesh-vs-fabric",
          10,
          "Data Mesh vs Data Fabric",
          "python",
          `data_product = {
    "name": "payments.settlement_ledger_v2",
    "owner": "payments-domain-team",
    "sla_freshness_min": 15,
    "schema_contract": "semver:2.1.0",
    "discoverable": True,
}
assert data_product["owner"] != "central-it"
print("Valid Data Mesh Product:", data_product["name"], "owned by", data_product["owner"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Central Data Teams Bottleneck at Org Scale",
              explanation:
                "As companies grow to dozens of product squads, one central data team cannot understand every domain's nuances—creating a 6-week ticket backlog for minor metric updates.",
              caption: "Data Mesh (Org & Domain Ownership) vs Data Fabric (Active Metadata Automation)",
              keyIdea: "Centralized data ownership breaks down as domain count and schema velocity grow.",
              whatChanged: [
                "Domain teams wait 6 weeks on 1 central data engineering queue",
                "Business context gets lost across team handoffs",
              ],
              notice: "A small startup (<25 engineers) does NOT need Data Mesh—a central data team moves faster there!",
              zones: [
                { id: "msh", label: "Data Mesh (Org)", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "fab", label: "Data Fabric (Tech)", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Data Mesh vs Data Fabric",
                kind: "cheatsheet",
                rows: [
                  { label: "Data Mesh", value: "Domain Ownership", badge: "People/Org" },
                  { label: "Data Fabric", value: "Active Metadata", badge: "Tech Layer" },
                  { label: "Combined", value: "Mesh on Fabric", badge: "Best Both" },
                ],
              },
              code: `# Central Bottleneck: every domain waits on 1 central team
Checkout Squad --ticket--> [ Central Data Team ] <--ticket-- Risk Squad`,
              activeLines: [2],
              packet: "Central Backlog",
              telemetry: [
                tm("Lead Time", "6 weeks", "bad"),
                tm("Context Loss", "High", "bad"),
                tm("Backlog", "48 Tickets", "warn"),
              ],
              stages: [
                st("d1", "Checkout Team", "Domain Owners", "done"),
                st("ct", "Central Data", "Overloaded!", "error", "Bottleneck"),
                st("d2", "Risk Team", "Blocked 6 Wks", "error"),
              ],
              inspect: [
                kv("bottleneck", "Central Data Team", true),
                kv("lead_time", "6 weeks"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Data Mesh: Domain Products + Self-Serve Platform",
              explanation:
                "Data Mesh rests on 4 pillars: Domain Ownership, Data as a Product (with SLAs & contracts), a Self-Serve Data Platform, and Federated Computational Governance.",
              keyIdea: "Domain teams own their curated data products; the platform team builds golden self-serve templates.",
              whatChanged: [
                "Payments squad publishes `settlement_ledger_v2` with 15m SLA",
                "Self-serve platform automates Iceberg storage, CI, and IAM",
              ],
              notice: "Without a strong self-serve platform, Data Mesh collapses into disconnected silos.",
              code: `data_product: payments.settlement_ledger_v2
owner: payments-domain-team
output_ports: [iceberg_table, event_topic]
sla: { freshness_min: 15, availability: 99.9% }`,
              activeLines: [1, 2, 4],
              packet: "Data Product",
              telemetry: [
                tm("Ownership", "Domain Team", "ok"),
                tm("Platform", "Self-Serve", "ok"),
                tm("SLA", "15 min", "ok"),
              ],
              stages: [
                st("dom", "Payments Team", "Owns Product", "active", "Domain"),
                st("plt", "Self-Serve Plt", "CI + Iceberg", "done", "Golden Path"),
                st("gov", "Fed Governance", "Auto PII Policy", "done"),
              ],
              inspect: [
                kv("architecture", "Data Mesh", true),
                kv("owner", "payments-domain"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Data Fabric: Active Metadata & Automated Governance",
              explanation:
                "Data Fabric is a technology layer: an active metadata knowledge graph automatically catalogs multi-cloud tables, detects PII, enforces unified masking, and recommends joins across engines.",
              keyIdea: "Data Mesh reorganizes people and ownership; Data Fabric automates integration via active metadata.",
              whatChanged: [
                "Active metadata graph scans Postgres, Iceberg, and warehouse schemas",
                "Policy engine auto-tags and masks PII across every query engine",
              ],
              notice: "Mesh and Fabric work together—many enterprises run Mesh ownership atop a Fabric metadata layer.",
              code: `catalog.scan_sources(["postgres", "iceberg", "warehouse"])
policy_engine.auto_tag("PII.EMAIL", action="MASK_FOR_NON_PRIV")`,
              activeLines: [1, 2],
              packet: "Active Metadata",
              telemetry: [
                tm("Focus", "Tech + Meta", "ok"),
                tm("Auto-Tagging", "Active", "ok"),
                tm("Multi-Cloud", "Unified", "ok"),
              ],
              stages: [
                st("src", "Multi-Source", "PG + Iceberg", "done"),
                st("fab", "Metadata Graph", "Auto-Discover", "active", "Data Fabric"),
                st("pol", "Policy Layer", "Unified Masking", "done"),
              ],
              inspect: [
                kv("architecture", "Data Fabric", true),
                kv("core_engine", "Active Metadata"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Premature Mesh Creating Incompatible Silos",
              explanation:
                "Decentralizing before agreeing on global entity IDs (`customer_uuid`) and shared table standards leads to 8 teams inventing 8 incompatible definitions of a customer.",
              keyIdea: "Standardize global entity keys, Open Table Formats, and catalog discovery before decentralizing.",
              whatChanged: [
                "Federated guild locked canonical `customer_uuid` across domains",
                "All data products register in one searchable catalog",
              ],
              notice: "Start with 1–2 pilot domains before rolling Data Mesh org-wide.",
              code: `standards:
  global_keys: [customer_uuid, merchant_uuid]
  table_format: apache_iceberg
  catalog: unified_open_catalog`,
              activeLines: [2, 3, 4],
              packet: "Interop Standard",
              telemetry: [
                tm("Silo Risk", "Mitigated", "ok"),
                tm("Global Keys", "Enforced", "ok"),
                tm("Discovery", "1 Catalog", "ok"),
              ],
              stages: [
                st("sil", "8 Silo Schemas", "Broken Joins", "error", "Anti-Pattern"),
                st("std", "Global IDs", "customer_uuid", "active", "Federated"),
                st("cat", "Unified Cat", "Cross-Domain OK", "done"),
              ],
              inspect: [
                kv("global_key", "customer_uuid", true),
                kv("format", "Apache Iceberg"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-30-producer-consumer-contracts",
          10,
          "Producer-Consumer Data Contracts",
          "python",
          `contract = {
    "dataset": "checkout.order_paid",
    "version": "2.0.0",
    "required_fields": {"order_id": "string", "amount_cents": "int64"},
    "sla_minutes": 10,
}
print("Contract enforced at producer CI:", contract["dataset"], contract["version"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Scraping Internal App DBs Breaks Data Pipelines",
              explanation:
                "When data engineers scrape a microservice's private Postgres table directly, a backend engineer renaming `price` to `price_cents` during a sprint silently breaks 12 downstream BI reports and ML models.",
              keyIdea: "Treat analytics events as public APIs backed by explicit Producer-Consumer Data Contracts.",
              whatChanged: [
                "Replaced raw internal table scraping with a versioned event contract",
                "Backend team now owns backward-compatible schema evolution",
              ],
              notice: "An uncontracted internal database table is an implementation detail, never a stable data product.",
              code: `# Data Contract YAML owned by Producer, checked in CI!
dataset: checkout.order_paid
owner: checkout-api-team
schema:
  order_id: { type: string, required: true }
  amount_cents: { type: int64, minimum: 1 }`,
              activeLines: [2, 5, 6],
              packet: "Contract Spec",
              telemetry: [
                tm("Breakage", "Caught in CI", "ok"),
                tm("Owner", "Producer Team", "ok"),
                tm("Schema", "Versioned", "ok"),
              ],
              stages: [
                st("prd", "Backend Team", "Publishes v2", "done"),
                st("con", "Contract Gate", "Protobuf / JSON", "active", "Enforced"),
                st("cns", "Data Lake", "Safe Ingestion", "done"),
              ],
              inspect: [
                kv("contract_owner", "checkout-api-team", true),
                kv("breaking_pr", "Blocked in CI"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Schema Registry & Compatibility Modes (Backward vs Full)",
              explanation:
                "A Schema Registry checks every new Protobuf/Avro/JSON schema against compatibility rules before producers can publish. Backward compatibility lets new consumers read old events; Full compatibility lets old AND new consumers coexist during rolling upgrades.",
              keyIdea: "Schema Registry compatibility rules stop breaking renames before a single bad event hits Kafka.",
              whatChanged: [
                "Added optional field `promo_code` with default `null` (Backward OK)",
                "Registry rejected deleting required `amount_cents` field",
              ],
              notice: "To make a breaking change, publish a new versioned topic (`order_paid.v2`) with a deprecation window!",
              code: `# Schema Registry check: BACKWARD_TRANSITIVE compatibility
compatibility: BACKWARD_TRANSITIVE
allowed_changes: ["add optional field with default"]
blocked_changes: ["rename field", "delete required field", "narrow type"]`,
              activeLines: [2, 3, 4],
              packet: "Registry Check",
              telemetry: [
                tm("Compat Mode", "Backward", "ok"),
                tm("Renames", "Blocked", "ok"),
                tm("Rolling Safe", "Yes", "ok"),
              ],
              stages: [
                st("ci", "Producer PR", "Edit Schema", "done"),
                st("reg", "Schema Reg", "Check Backward", "active", "Passed"),
                st("kaf", "Topic Publish", "Zero Breakage", "done"),
              ],
              inspect: [
                kv("compat_mode", "BACKWARD_TRANSITIVE", true),
                kv("bad_publish", "Rejected"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Semantic Drift Without Value Constraints",
              explanation:
                "Even if `amount` stays an `int64`, changing its meaning from USD cents to INR paise passes syntactic JSON Schema checks while corrupting global revenue! Encode semantic units and value bounds inside the contract.",
              keyIdea: "Include units, enums, nullability, and freshness SLAs inside Data Contracts—not just data types.",
              whatChanged: [
                "Explicitly named field `amount_minor_units` + required `currency_iso`",
                "Runtime validator routes non-ISO currencies to DLQ",
              ],
              notice: "Pair every contract with an automated SLO check for freshness and completeness.",
              code: `semantic_rules:
  amount_minor_units: { unit: "minor_currency_unit", min: 0 }
  currency_iso: { pattern: "^[A-Z]{3}$", required: true }`,
              activeLines: [2, 3],
              packet: "Semantic Guard",
              telemetry: [
                tm("Unit Explicit", "minor_units", "ok"),
                tm("Currency Check", "ISO-4217", "ok"),
                tm("Silent Drift", "0%", "ok"),
              ],
              stages: [
                st("typ", "Type Check", "int64 Valid", "done"),
                st("sem", "Semantic Rule", "Unit + Currency", "active", "Verified"),
                st("ok", "Trusted Data", "Zero Unit Bugs", "done"),
              ],
              inspect: [
                kv("unit_field", "amount_minor_units", true),
                kv("sla_included", "True"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-31-multi-tenant-isolation-scale",
          10,
          "Multi-Tenant Data Isolation at Scale",
          "python",
          `def query_tenant_orders(ctx_tenant, rows):
    # Mandatory tenant predicate injected by query gateway
    return [r for r in rows if r["tenant_id"] == ctx_tenant]

data = [{"tenant_id": "t_alpha", "usd": 100}, {"tenant_id": "t_beta", "usd": 999}]
print("Alpha sees only Alpha:", query_tenant_orders("t_alpha", data))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Pool vs Bridge vs Silo Multi-Tenant Storage Models",
              explanation:
                "B2B SaaS platforms isolate tenant analytics across three models: Silo (separate bucket/DB per huge enterprise), Bridge (shared catalog, separate table/schema per tenant), or Pool (shared Iceberg tables partitioned & Z-ordered by `tenant_id` with Row-Level Security).",
              keyIdea: "Pool shared Iceberg tables for 99% of tenants; reserve Silo storage for strict regulated enterprise tenants.",
              whatChanged: [
                "Standard tenants share partitioned Iceberg Pool with RLS",
                "Regulated healthcare tenant gets dedicated Silo KMS key + bucket",
              ],
              notice: "Creating 50,000 separate databases (Silo for everyone) destroys schema migration speed and metadata caches!",
              code: `tenant_tiers:
  standard:   { model: "pool", rls_col: "tenant_id", partition: "tenant_bucket" }
  enterprise: { model: "silo", dedicated_kms_key: true }`,
              activeLines: [2, 3],
              packet: "Tenant Tiering",
              telemetry: [
                tm("Pool Scale", "50k Tenants", "ok"),
                tm("Silo Option", "Regulated", "ok"),
                tm("Cross-Read", "0%", "ok"),
              ],
              stages: [
                st("std", "Standard Pool", "Shared + RLS", "active", "99% Tenants"),
                st("ent", "Enterprise Silo", "Dedicated KMS", "done", "Regulated"),
                st("cat", "Catalog Policy", "Unified Audit", "done"),
              ],
              inspect: [
                kv("default_model", "Pool + RLS", true),
                kv("enterprise_model", "Silo + CMK"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Row-Level Security (RLS), Dynamic Masking & Per-Tenant Keys",
              explanation:
                "In a Pool model, a Row Access Policy automatically injects `WHERE tenant_id = CURRENT_TENANT()` on every SQL scan—and Dynamic Column Masking hides PII from non-privileged analysts. Per-tenant KMS keys even enable instant GDPR crypto-shredding.",
              keyIdea: "Enforce tenant isolation inside the database/catalog engine—never trust app dashboards to add `WHERE tenant_id = ?`.",
              whatChanged: [
                "RLS policy attached to `silver.orders` at catalog level",
                "Queries from `t_alpha` physically cannot return `t_beta` rows",
              ],
              notice: "Always pair RLS with `tenant_id` clustering so queries for one small tenant don't scan all 50,000 tenants' files!",
              code: `-- Catalog Row-Level Security policy: enforced on ALL engines
CREATE ROW ACCESS POLICY tenant_isolation AS (tid STRING) RETURNS BOOLEAN ->
  tid = CURRENT_SESSION_TENANT() OR IS_ROLE('sec_auditor');
ALTER TABLE silver.orders ADD ROW ACCESS POLICY tenant_isolation ON (tenant_id);`,
              activeLines: [2, 3, 4],
              packet: "RLS Enforcement",
              telemetry: [
                tm("Tenant Leak", "Impossible", "ok"),
                tm("Clustering", "By tenant_id", "ok"),
                tm("Scan Pruned", "99.8%", "ok"),
              ],
              stages: [
                st("ctx", "Session Auth", "tid=t_alpha", "done"),
                st("rls", "RLS Policy", "Inject Filter", "active", "Enforced"),
                st("ice", "Clustered Read", "1 Tenant Files", "done"),
              ],
              inspect: [
                kv("rls_policy", "tenant_isolation", true),
                kv("cross_tenant_leak", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Noisy-Neighbor Tenants & Partition Skew",
              explanation:
                "If Tenant #1 generates 100x more events than 9,999 small tenants combined, a shared Spark job or dashboard query can let Tenant #1 starve everyone else—and plain `PARTITION BY (tenant_id)` creates 10,000 tiny file folders!",
              keyIdea: "Use `bucket(64, tenant_id)` instead of raw `tenant_id` partitioning, and isolate noisy whales to dedicated compute pools.",
              whatChanged: [
                "Switched `PARTITION BY (tenant_id)` to `bucket(64, tenant_id)` + Z-order",
                "Routed top whale tenant queries to dedicated compute pool",
              ],
              notice: "Monitor per-tenant query CPU and scan bytes to spot noisy neighbors before they impact SLAs.",
              code: `-- Avoid 50,000 tiny tenant folders: use Iceberg bucket partitioning!
CREATE TABLE lake.tenant_events (...)
USING iceberg
PARTITIONED BY (days(event_ts), bucket(64, tenant_id));`,
              activeLines: [4],
              packet: "Bucket Isolation",
              telemetry: [
                tm("Tiny Folders", "Eliminated", "ok"),
                tm("Whale Pool", "Isolated", "ok"),
                tm("p95 Fair", "Stable", "ok"),
              ],
              stages: [
                st("bad", "1 Folder/Tenant", "50k Tiny Files!", "error", "Meta Bloat"),
                st("bkt", "bucket(64, tid)", "Clean 256MB", "active", "Pruned"),
                st("ok", "Fair Compute", "SLA Protected", "done"),
              ],
              inspect: [
                kv("partition_spec", "days + bucket(64)", true),
                kv("noisy_neighbor", "Pool Isolated"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
