import type {
  AppliedStep,
  AppliedVisualLesson,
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
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  code: string;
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
  runnableSnippet: string,
  steps: [StepSpec, StepSpec, StepSpec, StepSpec]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "data_eng",
    id,
    moduleNumber,
    title,
    codeLang,
    runnableSnippet,
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      code: s.code,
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
    "Medallion lakehouses, Delta/Iceberg, Spark shuffles, Airflow DAGs, dbt contracts, Flink & CDC",
  color: "mint",
  modules: [
    {
      moduleNumber: 1,
      title: "Lakehouse & Storage Architecture",
      lessons: [
        makeDataLesson(
          "de-01-etl-vs-elt",
          1,
          "What Is Data Engineering? (ETL vs ELT)",
          "python",
          `raw_orders = [
    {"id": "SF-101", "cents": 4990, "status": "paid"},
    {"id": "SF-102", "cents": None, "status": "failed"},
    {"id": "SF-103", "cents": 12500, "status": "paid"},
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
              title: "1. Classic ETL Transforms Before Loading",
              explanation:
                "In legacy ETL at ShopFast, an external server extracts orders, cleans nulls in memory, and writes only final rows into the warehouse. If a business rule changes, raw history is gone.",
              keyIdea: "ETL saves warehouse compute, but discards raw events before storage.",
              whatChanged: [
                "Transform worker filters rows before warehouse insert",
                "Raw JSON payload never lands in object storage",
              ],
              notice: "Re-running historical backfills in ETL requires re-extracting source DBs.",
              code: `# Legacy ETL: transform in Python before load
rows = extract_shopfast_orders(since="2026-05-01")
clean = [normalize(r) for r in rows if r["status"] == "paid"]
warehouse.bulk_insert("fact_orders", clean)`,
              activeLines: [2, 3],
              packet: "Pre-Load Transform",
              telemetry: [
                tm("Raw Retained", "No", "warn"),
                tm("Backfill Cost", "High", "bad"),
                tm("Bottleneck", "ETL Server", "warn"),
              ],
              stages: [
                st("src", "ShopFast OLTP", "Orders + Clicks DB", "done"),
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
              tag: "FLOW",
              title: "2. Modern ELT Lands Raw Data First",
              explanation:
                "ELT copies raw ShopFast events directly into cheap cloud storage or raw warehouse tables first, then uses elastic SQL/Spark compute to transform on demand.",
              keyIdea: "Decoupling storage from compute lets you keep 100% of raw history cheaply.",
              whatChanged: [
                "Raw append lands unmodified in lakehouse staging",
                "Warehouse SQL handles heavy joins in parallel",
              ],
              notice: "Cheap object storage makes landing raw JSON orders cost pennies per TB.",
              code: `-- Modern ELT: load raw first, transform inside warehouse
COPY INTO raw.shopfast_orders FROM 's3://shopfast-lake/raw/';
CREATE OR REPLACE TABLE mart.daily_gmv AS
SELECT order_date, SUM(amount_cents)/100.0 AS gmv
FROM raw.shopfast_orders WHERE status = 'paid' GROUP BY 1;`,
              activeLines: [2, 3, 4],
              packet: "Raw Landing",
              telemetry: [
                tm("Raw Retained", "100%", "ok"),
                tm("Elastic Scale", "SQL Engine", "ok"),
                tm("Replayable", "Yes", "ok"),
              ],
              stages: [
                st("src", "ShopFast OLTP", "Raw Append Stream", "done"),
                st("raw", "Raw Lake Zone", "Immutable JSON", "done", "Replayable"),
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
              tag: "STATE",
              title: "3. Schema Drift Resilience in ELT",
              explanation:
                "When ShopFast adds a `promo_code` field to checkout events, ELT still lands the JSON safely in raw storage without paging on-call at 3 AM.",
              keyIdea: "Schema-on-read in raw landing isolates ingestion from downstream model breaks.",
              whatChanged: [
                "New `promo_code` field captured in raw VARIANT column",
                "Curated mart updates next sprint without data loss",
              ],
              notice: "Always tag raw rows with `_ingested_at` and `_source_file` metadata.",
              code: `INSERT INTO raw.checkout_events (payload, _ingested_at)
VALUES ('{"id":"SF-901","promo_code":"LAUNCH20"}', CURRENT_TIMESTAMP);
-- Downstream dbt model extracts payload:promo_code safely`,
              activeLines: [1, 2],
              packet: "Schema Drift Safe",
              telemetry: [
                tm("Ingest Uptime", "99.99%", "ok"),
                tm("Data Loss", "0 rows", "ok"),
                tm("New Columns", "Captured", "ok"),
              ],
              stages: [
                st("ev", "Checkout v2", "Added promo_code", "done"),
                st("raw", "Raw VARIANT", "Zero Ingest Error", "active", "Captured"),
                st("mart", "Curated Mart", "Backfill Anytime", "done"),
              ],
              inspect: [
                kv("promo_code", "LAUNCH20", true),
                kv("ingest_status", "200 OK"),
                kv("backfill", "SQL Re-run"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: PII Leakage in Raw ELT Zones",
              explanation:
                "Because ELT dumps everything into raw storage first, unmasked PulseHealth patient SSNs or FinPay card tokens can leak into analytics buckets unless masked pre-load.",
              keyIdea: "Use hybrid EtLT: strip or tokenize sensitive PII before landing in the raw lake.",
              whatChanged: [
                "Inline tokenizer redacts PII before object storage write",
                "Compliance boundary stays enforced across all lake zones",
              ],
              notice: "Never rely only on downstream views to hide raw PII from data lake IAM roles.",
              code: `# Hybrid EtLT: redact PII before raw lake write
def sanitize_event(ev: dict) -> dict:
    ev["email_hash"] = sha256(ev.pop("email"))
    ev.pop("ssn", None)
    return ev`,
              activeLines: [2, 3, 4],
              packet: "EtLT PII Guard",
              telemetry: [
                tm("PII in Lake", "0 fields", "ok"),
                tm("Compliance", "HIPAA/PCI", "ok"),
                tm("Risk", "Mitigated", "ok"),
              ],
              stages: [
                st("src", "PulseHealth", "Raw Patient Event", "done"),
                st("mask", "PII Tokenizer", "Hash & Strip SSN", "active", "EtLT Guard"),
                st("raw", "Raw Lake", "Safe Pseudonyms", "done"),
              ],
              inspect: [
                kv("ssn_stored", "None (Stripped)", true),
                kv("email", "SHA-256 Hash"),
                kv("audit_pass", "Verified"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-02-medallion-architecture",
          1,
          "Medallion Architecture (Bronze/Silver/Gold)",
          "python",
          `bronze = [
    {"tx": "FP-1", "amt": "100.50", "ts": 1},
    {"tx": "FP-1", "amt": "100.50", "ts": 1},
    {"tx": "FP-2", "amt": "-5.00", "ts": 2},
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
                "FinPay lands every webhook and payment event into Bronze tables exactly as received—duplicates, string numbers, and late payloads included—so you always have an audit trail.",
              keyIdea: "Bronze is your replayable system of record; never mutate it in place.",
              whatChanged: [
                "Raw FinPay webhooks appended with ingest timestamp",
                "Duplicate tx FP-1 preserved for replay auditing",
              ],
              notice: "Partition Bronze by `_ingest_date`, not event date, to avoid tiny scattered files.",
              code: `-- Bronze: append-only raw payment webhooks
INSERT INTO bronze.finpay_webhooks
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
                st("wh", "FinPay API", "Webhook Stream", "done"),
                st("br", "Bronze Table", "Raw Append-Only", "active", "Immutable"),
                st("si", "Silver Table", "Waiting", "idle"),
                st("go", "Gold Mart", "Waiting", "idle"),
              ],
              inspect: [
                kv("bronze_rows", "3 (1 dup)", true),
                kv("schema", "Raw JSON"),
                kv("retention", "365 days"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Silver Layer: Cleaned, Typed & Deduplicated",
              explanation:
                "Silver jobs parse JSON into typed columns, drop invalid negative amounts, and deduplicate by `tx_id` using `MERGE INTO` so every downstream team queries trustworthy entities.",
              keyIdea: "Silver is the single enterprise source of clean, conformed entities.",
              whatChanged: [
                "Duplicate FP-1 collapsed to one canonical row",
                "Negative amount FP-2 routed to quarantine table",
              ],
              notice: "Quarantine bad records instead of silently deleting them so engineers can debug.",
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
                kv("quarantined", "FP-2 (-5.00)"),
                kv("merge_key", "tx_id"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Gold Layer: Business-Ready Aggregations",
              explanation:
                "Gold tables pre-join Silver payments with merchant dimensions to serve sub-second executive dashboards and FinPay settlement reports without repeating complex joins.",
              keyIdea: "Gold optimizes for BI speed and exact business metric definitions.",
              whatChanged: [
                "Daily merchant revenue aggregated into Gold fact table",
                "BI dashboards query pre-computed rollups in <200ms",
              ],
              notice: "Keep Gold lean: every Gold table should have a clear owner and SLA.",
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
                kv("sla", "06:00 UTC"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Over-Hopping & Stale Multi-Layer Latency",
              explanation:
                "Chaining 6 unnecessary intermediate layers between Bronze and Gold multiplies storage writes and delays StreamOps real-time alerts by hours.",
              keyIdea: "Medallion is a logical quality model, not a mandate for 3 separate hourly batch hops.",
              whatChanged: [
                "Streaming micro-batch updates Silver and Gold in one DAG",
                "End-to-end freshness drops from 3 hours to 45 seconds",
              ],
              notice: "For low-latency metrics, stream Bronze -> Silver incrementally using checkpoints.",
              code: `# Incremental micro-batch avoids full table rescans
spark.readStream.table("bronze.finpay_webhooks") \
  .dropDuplicates(["tx_id"]) \
  .writeStream.option("checkpointLocation", "/chk/silver") \
  .toTable("silver.payments")`,
              activeLines: [2, 3, 4],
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
                kv("checkpoint", "/chk/silver"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-03-delta-iceberg-tables",
          1,
          "Open Table Formats (Delta & Iceberg)",
          "python",
          `snapshots = [
    {"v": 0, "files": ["part-001.parquet"], "rows": 1000},
    {"v": 1, "files": ["part-001.parquet", "part-002.parquet"], "rows": 1450},
]
def time_travel(version):
    snap = next(s for s in snapshots if s["v"] == version)
    return snap

print("Latest v1:", time_travel(1))
print("Rollback v0:", time_travel(0))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Raw Parquet Lakes Break Under Concurrent Writes",
              explanation:
                "Plain Parquet folders on S3 have no transaction log. If a ShopFast Spark job crashes halfway through writing 50 files, readers see half-written corrupt totals.",
              keyIdea: "Object storage lacks atomic multi-file commits; open table formats add ACID logs on top.",
              whatChanged: [
                "Partial job crash leaves 23/50 Parquet files exposed",
                "Dashboard queries return inconsistent revenue sums",
              ],
              notice: "Raw S3 listing (`LIST`) also becomes painfully slow once a folder hits millions of files.",
              code: `# Plain Parquet: partial failure corrupts readers!
df.write.mode("overwrite").parquet("s3://shopfast/orders/")
# Crash at file 23/50 -> readers see half a table`,
              activeLines: [2, 3],
              packet: "Partial Write Bug",
              telemetry: [
                tm("ACID Commit", "None", "bad"),
                tm("Dirty Reads", "Possible", "bad"),
                tm("S3 LIST", "Slow", "warn"),
              ],
              stages: [
                st("wr", "Spark Writer", "Crashes at 23/50", "error", "Failed"),
                st("s3", "Raw Parquet", "Corrupt Folder", "error", "Half Data"),
                st("rd", "BI Reader", "Wrong Revenue!", "error"),
              ],
              inspect: [
                kv("files_written", "23 / 50", true),
                kv("atomicity", "Broken"),
                kv("reader_view", "Corrupted"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Metadata Transaction Log (Delta Log & Iceberg Snapshots)",
              explanation:
                "Delta Lake (`_delta_log/*.json`) and Apache Iceberg (`metadata.json` + manifest lists) write new Parquet files first, then atomically commit a single new snapshot pointer.",
              keyIdea: "Readers only see files listed in the latest committed snapshot—never in-flight writes.",
              whatChanged: [
                "New `part-002.parquet` written quietly to storage",
                "Atomic pointer flip publishes Snapshot v1 to all readers",
              ],
              notice: "Iceberg manifests store per-file min/max column stats to skip 95% of files without reading them.",
              code: `-- Atomic commit in Iceberg / Delta Lake
INSERT INTO lake.shopfast_orders VALUES ('SF-801', 99.00);
-- Writes part-002.parquet -> commits snapshot v1 atomically`,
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
                kv("active_files", "part-001, part-002"),
                kv("pruning", "Manifest Stats"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Time Travel & Instant Bad-Deploy Rollback",
              explanation:
                "Because old Parquet files stay untouched until vacuumed, FinPay can query `VERSION AS OF 0` to audit yesterday's numbers or instantly roll back a buggy ETL run.",
              keyIdea: "Immutable data files + versioned manifests give you Git-like time travel on petabytes.",
              whatChanged: [
                "Bad pricing transform accidentally doubled rows in v2",
                "`RESTORE TABLE TO VERSION AS OF 1` recovers in 1 second",
              ],
              notice: "Combine time travel with ML training so models can reproduce exact historical feature sets.",
              code: `-- Audit or recover instantly without restoring backups
SELECT COUNT(*) FROM lake.finpay_ledger VERSION AS OF 1;
RESTORE TABLE lake.finpay_ledger TO VERSION AS OF 1;`,
              activeLines: [2, 3],
              packet: "Time Travel v1",
              telemetry: [
                tm("Recovery Time", "< 2 sec", "ok"),
                tm("Data Restored", "100%", "ok"),
                tm("Snapshot", "v1 Active", "ok"),
              ],
              stages: [
                st("v2", "Buggy v2", "Bad Transform", "error", "Rolled Back"),
                st("log", "Snapshot Ptr", "Flip Back to v1", "active", "Instant"),
                st("v1", "Clean v1", "Restored Live", "done"),
              ],
              inspect: [
                kv("restored_ver", "v1", true),
                kv("rto_seconds", "1.4s"),
                kv("files_copied", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Small Files & Compaction (OPTIMIZE / VACUUM)",
              explanation:
                "Streaming micro-batches every minute create 1,440 tiny 50 KB Parquet files per day, destroying query speed. Schedule compaction (`OPTIMIZE`) and `VACUUM` regularly.",
              keyIdea: "Target 128 MB–512 MB Parquet files via compaction, and keep VACUUM retention >= 7 days.",
              whatChanged: [
                "Compaction merges 1,200 tiny files into 4 crisp 256 MB files",
                "Query scan latency drops from 18s to 0.9s",
              ],
              notice: "Never run VACUUM with 0-hour retention while long-running readers are still active!",
              code: `-- Compact small files & clean expired snapshots
OPTIMIZE lake.streamops_events ZORDER BY (tenant_id, event_ts);
VACUUM lake.streamops_events RETAIN 168 HOURS;`,
              activeLines: [2, 3],
              packet: "File Compaction",
              telemetry: [
                tm("File Count", "1200 -> 4", "ok"),
                tm("Scan Time", "18s -> 0.9s", "ok"),
                tm("Retention", "7 days", "ok"),
              ],
              stages: [
                st("sm", "1,200 Small", "50 KB Each", "error", "Slow Scan"),
                st("opt", "OPTIMIZE Job", "Bin-Pack 256MB", "active", "Z-Order"),
                st("ok", "4 Big Files", "Sub-Sec Reads", "done", "20x Faster"),
              ],
              inspect: [
                kv("target_file_mb", "256 MB", true),
                kv("zorder_cols", "tenant_id, ts"),
                kv("vacuum_hours", "168"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-04-star-schema-scd",
          1,
          "Dimensional Star Schema & SCD Types",
          "python",
          `dim_customer = [
    {"sk": 10, "cust_id": "C-7", "tier": "Free", "current": False, "from": "2025-01-01", "to": "2026-03-01"},
    {"sk": 11, "cust_id": "C-7", "tier": "Pro", "current": True, "from": "2026-03-01", "to": "9999-12-31"},
]
facts = [{"order": "O-1", "cust_sk": 10, "amt": 20}, {"order": "O-2", "cust_sk": 11, "amt": 99}]
for f in facts:
    dim = next(d for d in dim_customer if d["sk"] == f["cust_sk"])
    print(f["order"], "booked under tier:", dim["tier"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Fact Tables vs Dimension Tables (Star Schema)",
              explanation:
                "Instead of 14 normalized OLTP joins, ShopFast analytics uses one central Fact table (`fact_orders` with numeric measures & foreign keys) surrounded by wide Dimension tables (`dim_customer`, `dim_product`, `dim_date`).",
              keyIdea: "Facts store measurable events (who/what/when + numbers); Dimensions store descriptive context.",
              whatChanged: [
                "Central `fact_orders` links to 3 clean dimension tables",
                "Analysts write simple 1-hop joins instead of 10-table webs",
              ],
              notice: "Always declare the grain of a fact table first (e.g. '1 row per order line item').",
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
                st("dc", "dim_customer", "Tier, Region", "done"),
                st("fo", "fact_orders", "Measures + SKs", "active", "Center Fact"),
                st("dp", "dim_product", "SKU, Category", "done"),
                st("dd", "dim_date", "Fiscal Calendar", "done"),
              ],
              inspect: [
                kv("fact_grain", "order_item", true),
                kv("measures", "qty, net_revenue"),
                kv("keys", "Surrogate SKs"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SCD Type 1: Overwrite Without History",
              explanation:
                "When a ShopFast customer fixes a typo in their name, SCD Type 1 simply overwrites the row in `dim_customer`. Old orders automatically show the corrected spelling.",
              keyIdea: "Use SCD Type 1 for typo fixes or attributes where historical values never matter.",
              whatChanged: [
                "`cust_name` overwritten in place on existing surrogate key",
                "Zero extra rows created in dimension table",
              ],
              notice: "Never use SCD Type 1 for attributes like pricing tier or sales territory if finance audits history!",
              code: `-- SCD Type 1: overwrite typo in place
UPDATE dim_customer
SET full_name = 'Aarav Mehta'
WHERE customer_id = 'C-7' AND is_current = TRUE;`,
              activeLines: [2, 3, 4],
              packet: "SCD1 Overwrite",
              telemetry: [
                tm("History Kept", "None", "warn"),
                tm("Row Growth", "0 rows", "ok"),
                tm("Best For", "Typo Fixes", "ok"),
              ],
              stages: [
                st("chg", "Name Fix", "Aarav M -> Mehta", "done"),
                st("scd", "SCD Type 1", "In-Place UPDATE", "active", "Overwrite"),
                st("dim", "dim_customer", "1 Row Total", "done"),
              ],
              inspect: [
                kv("scd_type", "Type 1", true),
                kv("history_preserved", "False"),
                kv("rows_for_C7", "1"),
              ],
            },
            {
              tag: "STATE",
              title: "3. SCD Type 2: Full Point-in-Time History",
              explanation:
                "When customer C-7 upgrades from Free to Pro on March 1, SCD Type 2 closes the old row (`valid_to = 2026-03-01`, `is_current = false`) and inserts a new row with a new surrogate key (`sk = 11`).",
              keyIdea: "Surrogate keys let February orders stay linked to 'Free' while March orders link to 'Pro'.",
              whatChanged: [
                "Old `sk=10` closed with `is_current=false`",
                "New `sk=11` inserted with `tier='Pro'` and open end date",
              ],
              notice: "Join facts to SCD2 dimensions on the surrogate key (`cust_sk`), never the natural ID alone.",
              code: `-- SCD Type 2: close old version & insert new surrogate key
UPDATE dim_customer SET valid_to = '2026-03-01', is_current = FALSE
WHERE customer_id = 'C-7' AND is_current = TRUE;
INSERT INTO dim_customer (sk, customer_id, tier, valid_from, valid_to, is_current)
VALUES (11, 'C-7', 'Pro', '2026-03-01', '9999-12-31', TRUE);`,
              activeLines: [2, 4, 5],
              packet: "SCD2 New Version",
              telemetry: [
                tm("History Kept", "Full Audit", "ok"),
                tm("Surrogate Key", "sk=10 -> 11", "ok"),
                tm("Fan-Out Risk", "None", "ok"),
              ],
              stages: [
                st("old", "sk=10 Free", "Closed Mar 1", "done", "Historical"),
                st("new", "sk=11 Pro", "is_current=true", "active", "Current"),
                st("fct", "fact_orders", "Exact Tier Join", "done"),
              ],
              inspect: [
                kv("feb_order_tier", "Free (sk=10)", true),
                kv("mar_order_tier", "Pro (sk=11)", true),
                kv("scd_type", "Type 2"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Natural-Key Joins on SCD2 Double-Count Revenue",
              explanation:
                "If an analyst joins `fact_orders` to `dim_customer` on `customer_id` instead of `cust_sk` without filtering `is_current = TRUE`, every order multiplies by the number of historical customer versions!",
              keyIdea: "Joining a fact table to multiple SCD2 rows silently inflates revenue totals.",
              whatChanged: [
                "Natural-key join duplicates O-2 across both sk=10 and sk=11",
                "Switching to `f.cust_sk = d.sk` restores exact 1-to-1 totals",
              ],
              notice: "Add a dbt uniqueness test on surrogate keys and row-count assertions after fact joins.",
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
                st("bad", "Natural Join", "2x Inflated Sum!", "error", "Fan-Out Bug"),
                st("fix", "SK Join", "f.cust_sk = d.sk", "active", "1-to-1 Safe"),
                st("ok", "Finance KPI", "Exact Revenue", "done"),
              ],
              inspect: [
                kv("bad_sum", "$238 (2x bug)"),
                kv("exact_sum", "$119 (fixed)", true),
                kv("rule", "Join on SK"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Batch Compute & Orchestration",
      lessons: [
        makeDataLesson(
          "de-05-spark-architecture",
          2,
          "Apache Spark Architecture (Driver & Executors)",
          "python",
          `partitions = [[12, 8, 5], [20, 4], [15, 10, 6]]
# Narrow map: runs locally inside each executor partition
mapped = [[x * 2 for x in part] for part in partitions]
# Wide reduce: aggregate across partitions back to driver
total = sum(sum(part) for part in mapped)
print("Mapped partitions:", mapped)
print("Final total:", total)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Driver Plans the DAG; Executors Do the Work",
              explanation:
                "When StreamOps submits a Spark job, the Driver builds a logical DAG and asks the Cluster Manager for Executors. Executors hold partitions in JVM memory and run tasks in parallel.",
              keyIdea: "The Driver coordinates metadata and schedules tasks; Executors process the actual data.",
              whatChanged: [
                "Driver compiles DataFrame code into Catalyst execution plan",
                "Cluster Manager allocates 4 Executor containers with 4 cores each",
              ],
              notice: "Never call `.collect()` on a billion-row DataFrame—it pulls everything into Driver RAM and OOMs.",
              code: `spark = SparkSession.builder.appName("StreamOpsRollup").getOrCreate()
df = spark.read.parquet("s3://streamops/events/")
# Lazy: nothing runs until an Action triggers the DAG!
summary = df.filter("status = 200").groupBy("region").count()`,
              activeLines: [2, 4],
              packet: "DAG Planning",
              telemetry: [
                tm("Executors", "4 Nodes", "ok"),
                tm("Cores", "16 Slots", "ok"),
                tm("Evaluation", "Lazy DAG", "ok"),
              ],
              stages: [
                st("drv", "Spark Driver", "Catalyst Optimizer", "active", "Plans DAG"),
                st("cm", "Cluster Mgr", "K8s / YARN Alloc", "done"),
                st("ex1", "Executor 1-4", "16 Task Slots", "idle"),
              ],
              inspect: [
                kv("driver_role", "DAG + Scheduler", true),
                kv("executors", "4 x 4 cores"),
                kv("execution", "Lazy"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Narrow Transformations Pipeline Without Network I/O",
              explanation:
                "Operations like `filter()`, `select()`, and `withColumn()` only need data inside the same partition. Spark fuses them into a single pipelined Stage with zero network transfer.",
              keyIdea: "Narrow transformations run at memory speed inside each Executor partition.",
              whatChanged: [
                "Filter + map fused into Stage 0 (Whole-Stage CodeGen)",
                "Zero bytes shuffled across the cluster network",
              ],
              notice: "Push `filter()` as early as possible so Parquet predicate pushdown skips unread row groups.",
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
              title: "3. Wide Transformations Trigger Stage Boundaries",
              explanation:
                "A `groupBy('region')` or `join()` requires rows with the same key to meet on the same Executor. Spark writes shuffle files to local disk, exchanges them over the network, and starts Stage 1.",
              keyIdea: "Every wide transformation cuts the DAG into a new Stage separated by a network shuffle.",
              whatChanged: [
                "Stage 0 writes map-side partial aggregates to shuffle disk",
                "Stage 1 fetches matching region keys across executors",
              ],
              notice: "Spark performs map-side combine before `sum()`/`count()`, shrinking shuffle payload dramatically.",
              code: `# Wide op triggers shuffle boundary into Stage 1
result = stage0.groupBy("region").agg(avg("latency_sec"))
result.write.mode("overwrite").saveAsTable("gold.region_sla")`,
              activeLines: [2, 3],
              packet: "Wide Shuffle",
              telemetry: [
                tm("Stages", "2 Stages", "ok"),
                tm("Map Combine", "Enabled", "ok"),
                tm("Action", "saveAsTable", "ok"),
              ],
              stages: [
                st("s0", "Stage 0 Map", "Partial Combine", "done"),
                st("sh", "Shuffle Net", "Hash by Region", "active", "Stage Cut"),
                st("s1", "Stage 1 Red", "Final Region Avg", "done"),
              ],
              inspect: [
                kv("transform_type", "Wide (Shuffle)", true),
                kv("shuffle_key", "region"),
                kv("action", "write"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Driver OOM & Python UDF Serialization Tax",
              explanation:
                "Calling `.collect()` pulls gigabytes onto the single Driver JVM, while row-by-row Python UDFs serialize every row out of the JVM into Python and back—10x slower than native Spark SQL expressions.",
              keyIdea: "Keep work distributed on Executors and prefer built-in Spark SQL functions or Pandas UDFs.",
              whatChanged: [
                "Replaced Python UDF with native `F.when()` Catalyst expression",
                "Job runtime drops from 24 min to 2.5 min with zero OOMs",
              ],
              notice: "Check the Spark UI SQL tab: `BatchEvalPython` means a slow row-wise Python UDF is running.",
              code: `# FAST: native JVM Catalyst expression (no Python pickle)
from pyspark.sql import functions as F
df = df.withColumn("tier", F.when(F.col("spend") > 500, "VIP").otherwise("Std"))`,
              activeLines: [3],
              packet: "Native Catalyst",
              telemetry: [
                tm("Serialization", "Zero Pickle", "ok"),
                tm("Runtime", "24m -> 2.5m", "ok"),
                tm("Driver RAM", "Safe 18%", "ok"),
              ],
              stages: [
                st("udf", "Python UDF", "Pickle Tax 10x", "error", "Slow"),
                st("cat", "Catalyst JVM", "Vectorized Loop", "active", "10x Faster"),
                st("out", "Gold Table", "Clean Finish", "done"),
              ],
              inspect: [
                kv("engine", "JVM WholeStage", true),
                kv("driver_oom", "Eliminated"),
                kv("speedup", "9.6x"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-06-spark-shuffles-skew",
          2,
          "Spark Shuffles, Partitioning & Skew Tuning",
          "python",
          `import random
events = [("merchant_mega", 1)] * 900 + [(f"m_{i}", 1) for i in range(100)]
salted = [(f"{k}_{i % 4}" if k == "merchant_mega" else k, v) for i, (k, v) in enumerate(events)]
counts = {}
for k, v in salted:
    counts[k] = counts.get(k, 0) + v
mega_buckets = {k: v for k, v in counts.items() if k.startswith("merchant_mega")}
print("Salted mega buckets:", mega_buckets)`,
          [
            {
              tag: "CONCEPT",
              title: "1. The 99% Straggler Task (Data Skew)",
              explanation:
                "At FinPay, 199 of 200 Spark tasks finish in 8 seconds, while Task #142 hangs for 45 minutes because one giant merchant (`merchant_mega`) owns 60% of all transactions.",
              keyIdea: "Hash partitioning sends every row with the same key to one single task slot.",
              whatChanged: [
                "199 partitions hold ~5 MB each and finish fast",
                "Partition #142 receives 18 GB and spills to disk",
              ],
              notice: "In Spark UI, look at Median vs Max task duration: 8s median vs 45m max screams data skew.",
              code: `-- Skewed join: merchant_mega floods 1 single reducer
SELECT t.*, m.country
FROM silver.transactions t
JOIN silver.merchants m ON t.merchant_id = m.merchant_id;`,
              activeLines: [3, 4],
              packet: "Skewed Reducer",
              telemetry: [
                tm("Median Task", "8 sec", "ok"),
                tm("Max Task", "45 min", "bad"),
                tm("Disk Spill", "14 GB", "bad"),
              ],
              stages: [
                st("t1", "Tasks 1..199", "5 MB · Done 8s", "done"),
                st("t2", "Task #142", "18 GB Mega Key!", "error", "Straggler"),
                st("sp", "Disk Spill", "OOM Risk High", "error"),
              ],
              inspect: [
                kv("hot_key", "merchant_mega", true),
                kv("skew_ratio", "3,600x"),
                kv("stage_blocked", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Broadcast Hash Join Eliminates the Shuffle",
              explanation:
                "Since `silver.merchants` is only 25 MB, broadcasting it to every Executor lets Spark join locally with zero shuffle of the billion-row transactions table!",
              keyIdea: "If one side of a join fits in memory (<100 MB), broadcast it to kill the shuffle completely.",
              whatChanged: [
                "Driver broadcasts 25 MB merchant map to all Executors",
                "Transactions stay in place—zero skew, zero network shuffle",
              ],
              notice: "Watch `spark.sql.autoBroadcastJoinThreshold` (default 10 MB) or hint explicitly with `broadcast(dim)`.",
              code: `from pyspark.sql.functions import broadcast
# Zero shuffle on the 1B-row transactions table!
joined = tx_df.join(broadcast(merchants_df), "merchant_id")`,
              activeLines: [2, 3],
              packet: "Broadcast Join",
              telemetry: [
                tm("Tx Shuffle", "0 GB", "ok"),
                tm("Broadcast", "25 MB", "ok"),
                tm("Runtime", "45m -> 22s", "ok"),
              ],
              stages: [
                st("dim", "Merchants 25M", "Broadcast Copy", "done", "In RAM"),
                st("ex", "All Executors", "Local Hash Join", "active", "Zero Shuffle"),
                st("out", "Joined Output", "22 sec Total", "done"),
              ],
              inspect: [
                kv("join_strategy", "BroadcastHash", true),
                kv("shuffle_saved", "180 GB"),
                kv("skew_impact", "Zero"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Adaptive Query Execution (AQE) & Key Salting",
              explanation:
                "When BOTH tables are huge (no broadcast possible), enable Spark AQE (`skewJoin.enabled=true`) or salt hot keys (`merchant_mega_0..3`) to split the giant partition across multiple tasks.",
              keyIdea: "AQE inspects live shuffle sizes at runtime, splits skewed partitions, and coalesces tiny ones.",
              whatChanged: [
                "AQE detects Partition #142 > 256 MB and splits it into 8 sub-tasks",
                "200 empty post-shuffle partitions coalesced down to 32",
              ],
              notice: "AQE is enabled by default in Spark 3.2+, eliminating most manual `spark.sql.shuffle.partitions` guesswork.",
              code: `spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")`,
              activeLines: [1, 2, 3],
              packet: "AQE Auto-Split",
              telemetry: [
                tm("AQE Split", "1 -> 8 Tasks", "ok"),
                tm("Max Task", "1.4 min", "ok"),
                tm("Coalesced", "200 -> 32", "ok"),
              ],
              stages: [
                st("aqe", "AQE Planner", "Reads Shuffle Map", "active", "Runtime"),
                st("spl", "Split Hot Key", "8 Parallel Tasks", "done", "Balanced"),
                st("coa", "Coalesce Tiny", "32 Clean Files", "done"),
              ],
              inspect: [
                kv("aqe_skew_split", "Active", true),
                kv("max_task_min", "1.4"),
                kv("disk_spill", "0 GB"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: repartition() vs coalesce() Before Writing",
              explanation:
                "`repartition(16)` forces a full network shuffle of the whole dataset; `coalesce(16)` merges existing partitions locally with zero shuffle when shrinking file count.",
              keyIdea: "Use `coalesce(n)` to reduce partitions cheaply; use `repartition(n, key)` only when you need even redistribution.",
              whatChanged: [
                "Swapped `repartition(16)` for `coalesce(16)` before S3 write",
                "Eliminated a 120 GB trailing shuffle stage",
              ],
              notice: "Never use `coalesce(1)` on gigabytes of data—it forces all upstream work onto a single core!",
              code: `# Shrink 400 partitions to 32 without a full shuffle
df.coalesce(32).write.mode("overwrite").parquet("s3://finpay/gold/")`,
              activeLines: [2],
              packet: "Local Coalesce",
              telemetry: [
                tm("Extra Shuffle", "0 GB", "ok"),
                tm("Output Files", "32 Files", "ok"),
                tm("Write Speed", "3x Faster", "ok"),
              ],
              stages: [
                st("p400", "400 Partitions", "Post-Filter", "done"),
                st("coal", "coalesce(32)", "Zero Net Shuffle", "active", "Local Merge"),
                st("s3", "32 Parquet", "Clean Layout", "done"),
              ],
              inspect: [
                kv("method", "coalesce(32)", true),
                kv("network_shuffle", "None"),
                kv("avg_file_mb", "190 MB"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-07-airflow-dags-sensors",
          2,
          "Airflow DAGs, Retries & Sensors",
          "python",
          `dag = {"extract": [], "dq_check": ["extract"], "dbt_gold": ["dq_check"]}
completed = set()
order = []
while len(completed) < len(dag):
    ready = [t for t, deps in dag.items() if t not in completed and all(d in completed for d in deps)]
    for task in sorted(ready):
        completed.add(task)
        order.append(task)
print("Topological execution order:", " -> ".join(order))`,
          [
            {
              tag: "CONCEPT",
              title: "1. DAGs Define Dependencies, Not Data Movement",
              explanation:
                "Airflow orchestrates WHEN tasks run (extract -> validate -> dbt transform -> notify) using a Directed Acyclic Graph. The heavy compute runs externally in Spark, Snowflake, or Kubernetes—never inside the Airflow Scheduler.",
              keyIdea: "Airflow is the air-traffic controller, not the cargo plane.",
              whatChanged: [
                "ShopFast nightly pipeline modeled as 4 clear DAG tasks",
                "Downstream tasks wait automatically for upstream success",
              ],
              notice: "Keep top-level DAG Python files lightweight—the Scheduler parses them every 30 seconds!",
              code: `with DAG("shopfast_daily_gmv", schedule="0 2 * * *", catchup=False) as dag:
    wait_s3 = S3KeySensor(task_id="wait_raw", bucket_key="raw/{{ ds }}/_SUCCESS")
    run_dbt = BashOperator(task_id="dbt_build", bash_command="dbt build --select +gmv")
    wait_s3 >> run_dbt`,
              activeLines: [1, 2, 4],
              packet: "DAG Graph",
              telemetry: [
                tm("Schedule", "02:00 UTC", "ok"),
                tm("Cycle Check", "Acyclic", "ok"),
                tm("Catchup", "False", "ok"),
              ],
              stages: [
                st("sen", "S3 Sensor", "Wait _SUCCESS", "done"),
                st("ext", "Spark Ingest", "Bronze -> Silver", "active", "Running"),
                st("dbt", "dbt Build", "Gold Marts", "idle"),
                st("al", "Slack Alert", "SLA Summary", "idle"),
              ],
              inspect: [
                kv("dag_id", "shopfast_daily_gmv", true),
                kv("logical_date", "2026-05-01"),
                kv("orchestrator", "Airflow"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Idempotency & Safe Retries With Logical Date ({{ ds }})",
              explanation:
                "If FinPay's settlement task fails at 02:15 due to a transient API timeout, Airflow retries automatically. Using `{{ ds }}` (logical date) instead of `datetime.now()` ensures re-running May 1 always overwrites ONLY May 1's partition.",
              keyIdea: "Idempotent tasks produce the exact same result whether run once or retried five times.",
              whatChanged: [
                "Retry #1 fires after 5-minute exponential backoff",
                "Partition `dt=2026-05-01` replaced cleanly with zero duplicates",
              ],
              notice: "Never use `INSERT INTO` without deleting or merging the target `{{ ds }}` partition first.",
              code: `default_args = {
    "retries": 3,
    "retry_delay": timedelta(minutes=5),
    "retry_exponential_backoff": True,
}
# SQL uses {{ ds }} partition overwrite -> 100% idempotent!`,
              activeLines: [2, 3, 4],
              packet: "Idempotent Retry",
              telemetry: [
                tm("Retry Attempt", "1 / 3", "warn"),
                tm("Backoff", "Exponential", "ok"),
                tm("Dupes Risk", "Zero", "ok"),
              ],
              stages: [
                st("try1", "Attempt 1", "503 API Timeout", "error", "Failed"),
                st("wait", "Backoff 5m", "Wait & Retry", "done"),
                st("try2", "Attempt 2", "Overwrite {{ds}}", "active", "Idempotent"),
              ],
              inspect: [
                kv("partition", "dt=2026-05-01", true),
                kv("retries_left", "2"),
                kv("idempotent", "Verified"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Deferrable Sensors Free Up Worker Slots",
              explanation:
                "A classic `poke` sensor holds an Airflow worker slot hostage for hours while waiting for an upstream partner file. Deferrable sensors (`deferrable=True`) hand the wait to a lightweight async Triggerer.",
              keyIdea: "Deferrable sensors release worker slots while waiting, preventing worker pool deadlocks.",
              whatChanged: [
                "S3 sensor suspends into async Triggerer using ~1 MB RAM",
                "Worker slot immediately runs other PulseHealth DAG tasks",
              ],
              notice: "Use `mode='reschedule'` or `deferrable=True` for any sensor waiting longer than 2 minutes.",
              code: `wait_partner_file = S3KeySensor(
    task_id="wait_partner",
    bucket_key="partner/{{ ds }}/claims.parquet",
    deferrable=True, # Frees worker slot while waiting!
    timeout=60 * 60 * 4,
)`,
              activeLines: [4, 5],
              packet: "Async Triggerer",
              telemetry: [
                tm("Worker Slots", "Free", "ok"),
                tm("Triggerer", "Async Loop", "ok"),
                tm("Deadlock", "Prevented", "ok"),
              ],
              stages: [
                st("sen", "Sensor Start", "Check S3 Key", "done"),
                st("trg", "Triggerer", "Async Poll 1MB", "active", "Deferred"),
                st("wrk", "Worker Pool", "Runs Other Jobs", "done", "Unblocked"),
              ],
              inspect: [
                kv("deferrable", "True", true),
                kv("worker_held", "0 slots"),
                kv("timeout_hr", "4"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Passing Megabytes Through XComs",
              explanation:
                "Airflow XComs are stored in the Airflow metadata Postgres database. Pushing a 50 MB DataFrame into XCom bloats the metadata DB and stalls every DAG in the company.",
              keyIdea: "Pass only tiny S3/GCS file paths or run IDs in XCom—never raw datasets.",
              whatChanged: [
                "Task writes DataFrame to S3 and returns only the URI string",
                "Airflow Postgres metadata DB stays fast and under 5% CPU",
              ],
              notice: "Set an SLA miss callback so on-call knows before business stakeholders open stale dashboards.",
              code: `@task
def extract_orders(ds: str) -> str:
    uri = f"s3://shopfast-lake/stage/{ds}/orders.parquet"
    write_parquet_to_s3(uri)
    return uri  # Only a 48-byte string goes into XCom!`,
              activeLines: [3, 5],
              packet: "URI-Only XCom",
              telemetry: [
                tm("XCom Size", "48 bytes", "ok"),
                tm("Meta DB CPU", "4%", "ok"),
                tm("Scale", "Unlimited", "ok"),
              ],
              stages: [
                st("bad", "XCom Data", "50MB Bloat DB!", "error", "Anti-Pattern"),
                st("uri", "S3 Pointer", "48-Byte URI", "active", "Clean XCom"),
                st("nxt", "Next Task", "Reads S3 Direct", "done"),
              ],
              inspect: [
                kv("xcom_payload", "s3://.../orders", true),
                kv("payload_bytes", "48"),
                kv("meta_db_health", "Healthy"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-08-dbt-models-contracts",
          2,
          "dbt Models, Tests & Data Contracts",
          "yaml",
          `orders = [
    {"order_id": "O-1", "amount": 50.0, "status": "paid"},
    {"order_id": "O-2", "amount": 75.0, "status": "refunded"},
]
def test_dbt_contract(rows):
    ids = [r["order_id"] for r in rows]
    assert len(ids) == len(set(ids)), "Duplicate order_id!"
    assert all(r["amount"] is not None for r in rows), "Null amount!"
    assert all(r["status"] in {"paid", "refunded", "pending"} for r in rows)
    return "PASS: unique + not_null + accepted_values"

print(test_dbt_contract(orders))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Modular SQL Models & ref() Lineage DAG",
              explanation:
                "Instead of 800-line nested SQL scripts, dbt splits ShopFast transforms into `staging -> intermediate -> marts`. Using `{{ ref('stg_orders') }}` builds the execution order and lineage graph automatically.",
              keyIdea: "dbt brings software engineering—Git PRs, modularity, and CI tests—to SQL analytics.",
              whatChanged: [
                "Raw source referenced via `source()`, models via `ref()`",
                "dbt compiles exact dependency DAG across 120 models",
              ],
              notice: "Never hardcode production table names inside dbt models—always use `ref()` or `source()`.",
              code: `-- models/marts/fct_orders.sql
SELECT o.order_id, o.customer_id, o.amount_usd, c.tier
FROM {{ ref('stg_shopfast_orders') }} o
LEFT JOIN {{ ref('dim_customers') }} c
  ON o.customer_id = c.customer_id`,
              activeLines: [3, 4],
              packet: "dbt Lineage",
              telemetry: [
                tm("Lineage", "Auto DAG", "ok"),
                tm("Versioned", "Git PR", "ok"),
                tm("Env Isolation", "Dev / Prod", "ok"),
              ],
              stages: [
                st("src", "source() Raw", "raw.orders", "done"),
                st("stg", "stg_orders", "Cast & Rename", "done"),
                st("fct", "fct_orders", "ref() Join", "active", "Compiled"),
                st("doc", "Lineage Docs", "Auto Graph", "idle"),
              ],
              inspect: [
                kv("upstream", "stg_orders, dim_cust", true),
                kv("materialization", "table"),
                kv("ci_env", "pr_schema_42"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Incremental Materializations Avoid Full Rebuilds",
              explanation:
                "Rebuilding a 5-billion-row `fct_events` table every hour wastes thousands in warehouse credits. An `incremental` dbt model processes only rows newer than `MAX(event_ts)`.",
              keyIdea: "Incremental models merge only new/changed rows while preserving full-refresh capability.",
              whatChanged: [
                "`is_incremental()` guard filters to last 2 hours of events",
                "Hourly build drops from 18 minutes to 35 seconds",
              ],
              notice: "Add a small lookback window (e.g. `- 2 hours`) in incremental filters to catch late-arriving rows.",
              code: `{{ config(materialized='incremental', unique_key='event_id') }}
SELECT * FROM {{ ref('stg_streamops_events') }}
{% if is_incremental() %}
WHERE event_ts >= (SELECT MAX(event_ts) - INTERVAL '2 hours' FROM {{ this }})
{% endif %}`,
              activeLines: [1, 3, 4],
              packet: "Incremental Merge",
              telemetry: [
                tm("Build Time", "18m -> 35s", "ok"),
                tm("Credits Saved", "92%", "ok"),
                tm("Late Window", "2 hours", "ok"),
              ],
              stages: [
                st("new", "Last 2h Rows", "Delta Slice", "done"),
                st("mrg", "MERGE Key", "event_id Upsert", "active", "Incremental"),
                st("tbl", "fct_events", "5B Rows Updated", "done"),
              ],
              inspect: [
                kv("materialized", "incremental", true),
                kv("unique_key", "event_id"),
                kv("rows_scanned", "0.4%"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Schema Tests & Enforced Data Contracts",
              explanation:
                "dbt contracts enforce column names, data types, and `not_null`/`unique` constraints at build time. If a PR renames `amount_usd` to `amt`, CI fails before FinPay's billing dashboard breaks.",
              keyIdea: "Data contracts turn silent downstream breakage into loud CI failures at PR time.",
              whatChanged: [
                "Contract verifies exact column names and numeric types",
                "`unique` and `accepted_values` tests gate production deploy",
              ],
              notice: "Run `dbt build` (not just `dbt run`) so downstream models stop immediately if an upstream test fails.",
              code: `models:
  - name: fct_orders
    config:
      contract: { enforced: true }
    columns:
      - name: order_id
        data_type: string
        tests: [unique, not_null]`,
              activeLines: [4, 7, 8],
              packet: "Contract Check",
              telemetry: [
                tm("Contract", "Enforced", "ok"),
                tm("Unique Test", "PASS", "ok"),
                tm("Breaking PR", "Blocked", "ok"),
              ],
              stages: [
                st("pr", "SQL PR", "Model Change", "done"),
                st("ctr", "Contract Gate", "Types + Names", "active", "Enforced"),
                st("tst", "dbt test", "Unique/NotNull", "done", "All Pass"),
              ],
              inspect: [
                kv("contract_enforced", "true", true),
                kv("tests_passed", "4 / 4"),
                kv("deploy_gate", "Green"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Testing Only After Publishing Broken Data",
              explanation:
                "If you run `dbt run` straight into `prod` and then `dbt test` afterward, executives already see duplicate revenue for 10 minutes before the alert fires. Use Write-Audit-Publish (WAP).",
              keyIdea: "Write to a staging table/branch, run all dbt tests there, then atomically swap into prod.",
              whatChanged: [
                "CI builds into isolated staging schema and runs tests first",
                "Prod swap executes only after 100% of assertions pass",
              ],
              notice: "Iceberg branches and Snowflake zero-copy clones make Write-Audit-Publish nearly free.",
              code: `# Write-Audit-Publish (WAP) pattern
dbt build --target audit_branch --select fct_orders
# Only swap to prod if all tests exit 0!
warehouse swap-branch audit_branch -> prod`,
              activeLines: [2, 4],
              packet: "WAP Safe Swap",
              telemetry: [
                tm("Bad Data Live", "0 sec", "ok"),
                tm("Audit Branch", "Verified", "ok"),
                tm("Swap Time", "Atomic", "ok"),
              ],
              stages: [
                st("wr", "Write Audit", "Staging Branch", "done"),
                st("au", "Audit Tests", "100% Pass", "active", "WAP Gate"),
                st("pb", "Publish Prod", "Atomic Swap", "done"),
              ],
              inspect: [
                kv("pattern", "Write-Audit-Publish", true),
                kv("prod_exposure", "Zero"),
                kv("swap_atomic", "True"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Real-Time Streaming & Governance",
      lessons: [
        makeDataLesson(
          "de-09-flink-watermarks",
          3,
          "Stream Processing (Flink & Watermarks)",
          "python",
          `events = [
    {"ts": 10, "val": 5},
    {"ts": 14, "val": 7},
    {"ts": 12, "val": 3},  # Out of order by 2s
    {"ts": 22, "val": 9},  # Advances watermark past window [10, 20)
]
allowed_lateness = 2
max_ts = 0
window_10_20 = []
for e in events:
    max_ts = max(max_ts, e["ts"])
    watermark = max_ts - allowed_lateness
    if 10 <= e["ts"] < 20:
        window_10_20.append(e["val"])
    if watermark >= 20:
        print(f"Window [10,20) closed at wm={watermark}, sum={sum(window_10_20)}")
        break`,
          [
            {
              tag: "CONCEPT",
              title: "1. Event Time vs Processing Time",
              explanation:
                "A StreamOps mobile user clicks at 10:00:05 in a subway tunnel, and the packet arrives at 10:03:00. Processing time buckets it into 10:03 (wrong!); Event time uses the payload timestamp (10:00).",
              keyIdea: "Always window analytics by Event Time so network delays never distort metrics.",
              whatChanged: [
                "Flink extracts `event_ts` from each Kafka JSON message",
                "Out-of-order click lands in the right 10:00 minute window",
              ],
              notice: "Processing time is non-deterministic: replaying the same Kafka topic produces different charts.",
              code: `CREATE TABLE clicks (
  user_id STRING,
  event_ts TIMESTAMP(3),
  WATERMARK FOR event_ts AS event_ts - INTERVAL '5' SECOND
) WITH ('connector' = 'kafka', 'topic' = 'streamops.clicks');`,
              activeLines: [3, 4],
              packet: "Event Time Parse",
              telemetry: [
                tm("Time Mode", "Event Time", "ok"),
                tm("Replayable", "Deterministic", "ok"),
                tm("Watermark Lag", "5 sec", "ok"),
              ],
              stages: [
                st("kaf", "Kafka Topic", "Out-of-Order Ev", "done"),
                st("ts", "Extract TS", "event_ts=10:00", "active", "Event Time"),
                st("win", "1-Min Window", "Bucket [10:00]", "idle"),
              ],
              inspect: [
                kv("event_ts", "10:00:05", true),
                kv("ingest_ts", "10:03:00"),
                kv("clock_used", "Event Time"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Watermarks Decide When a Window Can Safely Close",
              explanation:
                "Because events arrive out of order, Flink needs to know when a 1-minute window is 'complete enough' to emit. A Watermark (`max_ts - 5s`) promises no earlier events are expected.",
              keyIdea: "Watermark = max observed event_ts minus bounded out-of-orderness slack.",
              whatChanged: [
                "Event at `t=22` pushes Watermark to `20`",
                "Window `[10, 20)` triggers and emits exact sum `15`",
              ],
              notice: "Smaller watermark slack gives lower latency; larger slack captures more delayed mobile events.",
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
                st("em", "Emit Sum=15", "To ClickHouse", "done"),
              ],
              inspect: [
                kv("max_event_ts", "22", true),
                kv("watermark", "20", true),
                kv("window_sum", "15"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Stateful Checkpoints & Exactly-Once Recovery",
              explanation:
                "Flink stores running window sums in RocksDB state and periodically injects Checkpoint Barriers into the stream to snapshot state to S3. On crash, it rewinds Kafka offsets + RocksDB together.",
              keyIdea: "Aligned checkpoints + transactional sinks deliver true end-to-end exactly-once processing.",
              whatChanged: [
                "Checkpoint #42 snapshots RocksDB state + Kafka offset 98,400",
                "TaskManager restarts and resumes with zero double-counting",
              ],
              notice: "Use incremental RocksDB checkpoints when stream state exceeds tens of gigabytes.",
              code: `env.enable_checkpointing(30_000) # 30s barrier interval
env.get_checkpoint_config().set_checkpointing_mode(EXACTLY_ONCE)
env.get_checkpoint_config().set_checkpoint_storage("s3://streamops/chk")`,
              activeLines: [1, 2, 3],
              packet: "Barrier Snapshot",
              telemetry: [
                tm("Semantics", "Exactly-Once", "ok"),
                tm("State Store", "RocksDB", "ok"),
                tm("Recovery", "< 10 sec", "ok"),
              ],
              stages: [
                st("bar", "Chk Barrier", "Offset 98,400", "done"),
                st("rdb", "RocksDB State", "Window Totals", "active", "Snapshotted"),
                st("s3", "S3 Checkpoint", "Durable Backup", "done"),
              ],
              inspect: [
                kv("checkpoint_id", "#42", true),
                kv("kafka_offset", "98400"),
                kv("duplicates", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Late Data After Watermark & State Bloat",
              explanation:
                "If a device comes online 4 hours late (past the watermark), Flink drops the event by default unless you configure `sideOutputLateData`. Also set State TTL so idle keys don't grow forever!",
              keyIdea: "Route ultra-late events to a side-output DLQ and always bound state with a TTL.",
              whatChanged: [
                "4-hour-late event captured in `late_events` side output",
                "7-day State TTL prevents RocksDB disk exhaustion",
              ],
              notice: "Idle Kafka partitions can freeze global watermarks—always enable `withIdleness()`.",
              code: `// Capture late events safely instead of silent drops
val stream = keyed.window(TumblingEventTimeWindows.of(minutes(1)))
  .allowedLateness(minutes(5))
  .sideOutputLateData(lateTag)
  .sum("amount")`,
              activeLines: [3, 4],
              packet: "Late Side Output",
              telemetry: [
                tm("Silent Drops", "0", "ok"),
                tm("State TTL", "7 days", "ok"),
                tm("Idle Guard", "Enabled", "ok"),
              ],
              stages: [
                st("lt", "4h Late Event", "Past Watermark", "error", "Too Late"),
                st("so", "Side Output", "DLQ Topic", "active", "Captured"),
                st("bt", "Batch Reconcile", "Patches Gold", "done"),
              ],
              inspect: [
                kv("allowed_lateness", "5 min", true),
                kv("late_routed", "side_output_dlq"),
                kv("state_ttl", "7d"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-10-cdc-debezium",
          3,
          "Change Data Capture (CDC with Debezium)",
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
              title: "1. Why Polling OLTP Tables Hurts Production Databases",
              explanation:
                "Running `SELECT * FROM orders WHERE updated_at > ?` every 30 seconds hammers FinPay's primary Postgres CPU AND completely misses hard `DELETE` statements.",
              keyIdea: "Query-based polling adds OLTP load and misses deletes and intermediate state changes.",
              whatChanged: [
                "Polling query scans index every 30s on primary DB",
                "Hard-deleted row vanishes silently without reaching analytics",
              ],
              notice: "Soft deletes (`deleted_at`) help polling, but log-based CDC captures every change natively.",
              code: `-- Polling anti-pattern: misses hard DELETEs & adds DB load
SELECT * FROM finpay.orders
WHERE updated_at > '2026-05-01 10:00:00';`,
              activeLines: [2, 3],
              packet: "OLTP Poll Load",
              telemetry: [
                tm("Primary CPU", "+28%", "bad"),
                tm("Deletes Caught", "Missed!", "bad"),
                tm("Lag", "30-60s", "warn"),
              ],
              stages: [
                st("db", "FinPay Postgres", "High Poll Load", "error", "+28% CPU"),
                st("pl", "Cron Poller", "Misses DELETE", "error", "Gap"),
                st("lk", "Lakehouse", "Stale Rows", "idle"),
              ],
              inspect: [
                kv("method", "Polling", true),
                kv("hard_deletes", "Lost"),
                kv("db_impact", "High"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Log-Based CDC Reads Postgres WAL Directly",
              explanation:
                "Debezium attaches to Postgres logical replication and tails the Write-Ahead Log (WAL) sequentially. Every `INSERT`, `UPDATE`, and `DELETE` streams to Kafka in milliseconds with near-zero DB overhead.",
              keyIdea: "Tailing the WAL captures 100% of row changes—including deletes—in commit order.",
              whatChanged: [
                "Debezium reads WAL slot `debezium_orders` sequentially",
                "Structured `before`/`after` envelope published to Kafka",
              ],
              notice: "Postgres requires `wal_level = logical` and `REPLICA IDENTITY FULL` if you need full `before` payloads.",
              code: `// Debezium CDC event emitted from Postgres WAL
{
  "op": "u",
  "before": { "id": 101, "status": "pending" },
  "after":  { "id": 101, "status": "paid", "amt": 40 },
  "source": { "lsn": 94812032, "table": "orders" }
}`,
              activeLines: [3, 4, 5],
              packet: "WAL Stream",
              telemetry: [
                tm("DB Overhead", "< 2% CPU", "ok"),
                tm("Latency", "120 ms", "ok"),
                tm("Deletes", "Captured", "ok"),
              ],
              stages: [
                st("pg", "FinPay WAL", "Logical Slot", "done"),
                st("dbz", "Debezium", "Parse WAL Log", "active", "120ms"),
                st("kaf", "Kafka Topic", "c / u / d Events", "done"),
                st("lk", "Iceberg Sink", "Upsert/Delete", "idle"),
              ],
              inspect: [
                kv("op_code", "u (update)", true),
                kv("lsn", "94812032"),
                kv("before_after", "Both Present"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Initial Snapshot + Seamless Streaming Handoff",
              explanation:
                "When onboarding an existing 50M-row table, Debezium takes a consistent incremental snapshot first, tracks the exact WAL LSN, then switches seamlessly to live streaming with zero gaps.",
              keyIdea: "Snapshot + WAL LSN bookmark guarantees complete history plus live real-time updates.",
              whatChanged: [
                "Snapshot reads historical rows in chunks (`op: 'r'`)",
                "Stream resumes from exact snapshot LSN without missing a single tx",
              ],
              notice: "Use Debezium's signal-based incremental snapshot so you never hold a long table lock on prod.",
              code: `{
  "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
  "snapshot.mode": "initial",
  "slot.name": "finpay_cdc_slot",
  "table.include.list": "public.orders,public.payments"
}`,
              activeLines: [3, 4, 5],
              packet: "Snapshot Handoff",
              telemetry: [
                tm("Table Lock", "Minimal", "ok"),
                tm("Gap at Cutover", "0 rows", "ok"),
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
                kv("tables", "orders, payments"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Unconsumed Replication Slots Fill Postgres Disk",
              explanation:
                "If the Debezium connector crashes over the weekend, Postgres refuses to delete old WAL segments because the replication slot hasn't acknowledged them—filling 100% of primary DB disk!",
              keyIdea: "Always set `max_slot_wal_keep_size` and alert on replication slot lag.",
              whatChanged: [
                "Configured `max_slot_wal_keep_size = '50GB'` safety cap",
                "Heartbeat table advances LSN even on low-traffic tables",
              ],
              notice: "Add a periodic heartbeat query in Debezium so quiet databases still flush old WAL files.",
              code: `-- Protect primary Postgres disk from stalled CDC consumers
ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';
-- Debezium config:
-- "heartbeat.interval.ms": "10000"`,
              activeLines: [2, 4],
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
                kv("disk_safe", "True"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-11-data-quality-lineage",
          3,
          "Data Quality & Lineage Observability",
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
                "Pipelines can exit with status 0 and STILL publish garbage! PulseHealth monitors 5 pillars automatically: Freshness, Volume, Schema, Distribution, and Lineage.",
              keyIdea: "Green Airflow tasks don't guarantee healthy data—measure the data itself.",
              whatChanged: [
                "Automated monitors check row count, null rate, and freshness SLA",
                "Anomaly detector catches 97% volume drop before doctors see it",
              ],
              notice: "Freshness and Volume alone catch over 70% of real-world production data incidents.",
              code: `# 5 Pillars check on PulseHealth lab results table
checks = {
    "freshness_min": 12,        # SLA <= 30 min
    "volume_vs_7d": -97.6,      # ALERT: >40% drop!
    "null_patient_id_pct": 0.0, # Distribution check
}`,
              activeLines: [3, 4, 5],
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
                kv("actual_rows", "1,200"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Column-Level Lineage Traces Blast Radius Instantly",
              explanation:
                "When an upstream engineer changes `unit_price` from dollars to cents in ShopFast's backend, OpenLineage traces every downstream table, ML feature, and BI chart that reads `unit_price`.",
              keyIdea: "Column-level lineage answers 'who breaks if I change this column?' in 5 seconds.",
              whatChanged: [
                "OpenLineage graph maps `orders.unit_price -> fct_orders -> rev_chart`",
                "Affected 4 dashboard owners auto-tagged on the PR",
              ],
              notice: "Emit OpenLineage events natively from Spark, Airflow, and dbt into a central catalog.",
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
                kv("mttr", "8 min"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Circuit Breakers Stop Bad Data From Reaching Gold",
              explanation:
                "Instead of blindly publishing a broken 1,200-row table over yesterday's clean 50,000-row Gold table, a Circuit Breaker halts the DAG and keeps yesterday's known-good snapshot live.",
              keyIdea: "Stale-but-accurate data is almost always better than fresh-but-corrupted data.",
              whatChanged: [
                "Volume anomaly trips circuit breaker before Gold swap",
                "Stakeholders see a clean freshness banner instead of fake $0 revenue",
              ],
              notice: "Pair circuit breakers with an easy one-click override for legitimate holidays or spikes.",
              code: `if abs(volume_delta_pct) > 0.40:
    alert_oncall("Circuit breaker tripped on fct_orders")
    raise AirflowFailException("Halting Gold publish!")`,
              activeLines: [1, 2, 3],
              packet: "Circuit Breaker",
              telemetry: [
                tm("Gold Protected", "Yes", "ok"),
                tm("Fake $0 Chart", "Prevented", "ok"),
                tm("Status", "Halted Safe", "warn"),
              ],
              stages: [
                st("si", "Silver Stage", "1,200 Rows", "error", "Drop -97%"),
                st("cb", "Circuit Break", "Halt Publish", "active", "Tripped"),
                st("go", "Gold Prod", "Kept Clean v41", "done", "Protected"),
              ],
              inspect: [
                kv("breaker_state", "OPEN (Halted)", true),
                kv("prod_snapshot", "v41 (Safe)"),
                kv("override", "Available"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Alert Fatigue From Noisy Static Thresholds",
              explanation:
                "Setting 500 rigid `row_count > 10000` alerts floods Slack every Sunday morning when B2B traffic dips naturally, training engineers to mute the alerts channel.",
              keyIdea: "Use day-of-week seasonality baselines and tier alerts (P1 page vs P3 digest).",
              whatChanged: [
                "Switched static threshold to 4-week same-weekday seasonality model",
                "False-positive Slack noise drops by 88%",
              ],
              notice: "Only page on-call for Tier-1 customer-facing or financial tables.",
              code: `# Seasonality-aware check compares Sunday to past 4 Sundays
expected = avg_last_4_same_weekdays("fct_orders")
alert = today_count < expected * 0.65`,
              activeLines: [2, 3],
              packet: "Seasonal Baseline",
              telemetry: [
                tm("False Positives", "-88%", "ok"),
                tm("Model", "Day-of-Week", "ok"),
                tm("Alert Trust", "High", "ok"),
              ],
              stages: [
                st("st", "Static Rule", "Pages Sundays!", "error", "Noisy"),
                st("se", "Seasonal Base", "4-Sun Rolling", "active", "Smart"),
                st("sl", "Clean Alerts", "Real Bugs Only", "done"),
              ],
              inspect: [
                kv("baseline", "Same Weekday", true),
                kv("noise_reduction", "88%"),
                kv("tier", "P1 Financial"),
              ],
            },
          ]
        ),
        makeDataLesson(
          "de-12-data-mesh-vs-fabric",
          3,
          "Data Mesh vs Data Fabric",
          "yaml",
          `data_product = {
    "name": "finpay.settlement_ledger_v2",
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
              title: "1. Why Central Data Teams Become an Org Bottleneck",
              explanation:
                "At scale, one central data team cannot understand the business nuances of ShopFast Checkout, FinPay Risk, and PulseHealth Billing simultaneously—creating a 6-month ticket backlog.",
              keyIdea: "Centralized data ownership breaks down as domain count and schema velocity grow.",
              whatChanged: [
                "3 product teams file 40 tickets/month to 1 central data team",
                "Domain knowledge gets lost across handoffs",
              ],
              notice: "A small startup with 15 engineers does NOT need Data Mesh—a central team is faster there!",
              code: `# Central Bottleneck: every domain waits on 1 data team
Checkout Team --ticket--> [ Central Data Team ] <--ticket-- Risk Team
# Result: 6-week lead time for a 2-column metric change`,
              activeLines: [2, 3],
              packet: "Central Backlog",
              telemetry: [
                tm("Lead Time", "6 weeks", "bad"),
                tm("Context Loss", "High", "bad"),
                tm("Backlog", "48 Tickets", "warn"),
              ],
              stages: [
                st("d1", "Checkout Team", "Files Ticket", "done"),
                st("ct", "Central Data", "Overloaded!", "error", "Bottleneck"),
                st("d2", "Risk Team", "Blocked 6 Wks", "error"),
              ],
              inspect: [
                kv("bottleneck", "Central Data Team", true),
                kv("lead_time", "6 weeks"),
                kv("domain_fit", "Poor at Scale"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Data Mesh: Domain-Owned Data Products + Self-Serve Platform",
              explanation:
                "Data Mesh is an organizational architecture built on 4 pillars: Domain Ownership, Data as a Product (with SLAs & contracts), a Self-Serve Data Platform, and Federated Computational Governance.",
              keyIdea: "Domain teams own their curated data products; the platform team builds golden templates.",
              whatChanged: [
                "Payments team publishes `settlement_ledger_v2` with 15m SLA",
                "Self-serve platform automates Iceberg storage, CI, and IAM",
              ],
              notice: "Without a strong self-serve platform, Data Mesh collapses into disconnected data silos.",
              code: `data_product: finpay.settlement_ledger_v2
owner: payments-domain-team
output_ports: [iceberg_table, kafka_topic]
sla: { freshness_min: 15, availability: 99.9% }
governance: federated_pii_policy_v3`,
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
                kv("ports", "Iceberg + Kafka"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Data Fabric: Metadata-Driven Automated Integration",
              explanation:
                "Data Fabric is a technology architecture: an active metadata layer and knowledge graph automatically discovers schemas, recommends joins, enforces masking, and virtualizes access across hybrid clouds.",
              keyIdea: "Data Mesh reorganizes people & ownership; Data Fabric automates integration via active metadata.",
              whatChanged: [
                "Active metadata graph indexes S3, Snowflake, and Postgres schemas",
                "Policy engine auto-masks PII columns across every query engine",
              ],
              notice: "Mesh and Fabric are complementary—many enterprises run Mesh ownership on top of a Fabric metadata layer.",
              code: `# Data Fabric: active metadata automates discovery & policy
catalog.scan_sources(["postgres", "iceberg", "snowflake"])
policy_engine.auto_tag("PII.EMAIL", action="MASK_FOR_NON_PRIV")`,
              activeLines: [2, 3],
              packet: "Active Metadata",
              telemetry: [
                tm("Focus", "Tech + Meta", "ok"),
                tm("Auto-Tagging", "Active", "ok"),
                tm("Multi-Cloud", "Unified", "ok"),
              ],
              stages: [
                st("src", "Multi-Cloud DB", "PG + Iceberg", "done"),
                st("fab", "Metadata Graph", "Auto-Discover", "active", "Data Fabric"),
                st("pol", "Policy Layer", "Unified Masking", "done"),
              ],
              inspect: [
                kv("architecture", "Data Fabric", true),
                kv("core_engine", "Active Metadata"),
                kv("mesh_compat", "Complementary"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Premature Data Mesh Creates Silos",
              explanation:
                "Rolling out Data Mesh before building self-serve tooling and shared ID standards leads to 8 teams inventing 8 incompatible definitions of `customer_id`.",
              keyIdea: "Standardize global entity IDs, schemas, and platform templates before decentralizing ownership.",
              whatChanged: [
                "Federated guild agrees on canonical `customer_uuid` standard",
                "Every domain product registers in one searchable data catalog",
              ],
              notice: "Start with 1–2 high-value pilot domains before scaling Mesh across the entire org.",
              code: `# Federated standards keep Mesh domains interoperable
standards:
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
                kv("pilot_first", "Recommended"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
