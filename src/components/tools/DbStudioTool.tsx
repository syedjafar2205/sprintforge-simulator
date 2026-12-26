"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Database, Download, Play, Plus, RotateCcw, Search, Sparkles, Table2, X } from "lucide-react";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";

export interface DbStudioToolProps {
  sqlQuery: string;
  setSqlQuery: (q: string) => void;
  sqlStatementsHistory: string[];
  sqlResult: {
    ok?: boolean;
    error?: string;
    plan?: string;
    latency: string;
    columns?: string[];
    rows: Array<Record<string, string | number>>;
  } | null;
  onRunSql: (override?: string) => void;
  onResetSql: () => void;
}

const SCHEMA_TABLES = [
  {
    name: "products",
    cols: ["id TEXT PK", "title TEXT", "category TEXT", "stock INT", "price_paise INT"],
    indexNote: "PK(id) + idx_products_stock",
    sampleInsert:
      "INSERT INTO products (id, title, category, stock, price_paise) VALUES ('p_999', 'USB-C Hub', 'Accessories', 18, 199900);",
  },
  {
    name: "orders",
    cols: ["id TEXT PK", "user_id TEXT FK→users.id", "product_id TEXT FK→products.id", "total_paise INT", "status TEXT"],
    indexNote: "PK(id) + idx_orders_user_id",
    sampleInsert:
      "INSERT INTO orders (id, user_id, product_id, total_paise, status) VALUES ('ord_901', 'u_101', 'p_101', 149900, 'PAID');",
  },
  {
    name: "users",
    cols: ["id TEXT PK", "name TEXT", "tier TEXT", "created_at TIMESTAMP"],
    indexNote: "PK(id) · Unique email",
    sampleInsert:
      "INSERT INTO users (id, name, tier) VALUES ('u_901', 'Aarav Rao', 'pro');",
  },
  {
    name: "coupons",
    cols: ["code TEXT PK", "discount_pct INT", "expires_at TIMESTAMP", "max_uses INT"],
    indexNote: "PK(code) · CHECK(discount_pct <= 70)",
    sampleInsert:
      "INSERT INTO coupons (code, discount_pct, max_uses) VALUES ('FLASH15', 15, 500);",
  },
];

export interface SqlExecLogEntry {
  sql: string;
  time: string;
  duration: string;
  summary: string;
}

export const INITIAL_SQL_EXEC_HISTORY: SqlExecLogEntry[] = [
  {
    sql: "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, product_id TEXT NOT NULL, total_paise INT CHECK (total_paise > 0), status TEXT NOT NULL, created_at TIMESTAMP DEFAULT NOW());",
    time: "Sprint 2 · 09:15 AM",
    duration: "4.2 ms",
    summary: "Migration 001 · Orders schema & positive paise check",
  },
  {
    sql: "CREATE INDEX CONCURRENTLY idx_orders_user_created ON orders(user_id, created_at DESC);",
    time: "Sprint 5 · 11:04 AM",
    duration: "12.8 ms",
    summary: "Migration 002 · Composite index without table lock",
  },
  {
    sql: "EXPLAIN ANALYZE SELECT id, total_paise, status FROM orders WHERE user_id = 'u_101' ORDER BY created_at DESC;",
    time: "Sprint 5 · 11:08 AM",
    duration: "1.4 ms",
    summary: "Index Scan verified (0 Seq Scans)",
  },
  {
    sql: "INSERT INTO coupons (code, discount_pct, max_uses) VALUES ('BAD90', 90, 10);",
    time: "Sprint 4 · 02:20 PM",
    duration: "0.9 ms",
    summary: "Constraint check test: blocked by CHECK (discount_pct <= 70)",
  },
  {
    sql: "SELECT status, COUNT(*) AS order_count, SUM(total_paise) AS gross_paise FROM orders GROUP BY status;",
    time: "Sprint 8 · 04:45 PM",
    duration: "2.1 ms",
    summary: "Analytics GROUP BY settlement totals",
  },
  {
    sql: "SELECT o.id, p.title, o.total_paise, o.status FROM orders o INNER JOIN products p ON o.product_id = p.id LIMIT 20;",
    time: "Sprint 8 · 05:12 PM",
    duration: "1.8 ms",
    summary: "Order + product projection join",
  },
  {
    sql: "SELECT id, title, stock, price_paise FROM products WHERE stock = 0 ORDER BY id ASC;",
    time: "Today · 09:40 AM",
    duration: "1.1 ms",
    summary: "Zero-stock catalog audit",
  },
];

export const SAVED_SQL_QUERY_TABS: Array<{ id: string; title: string; sql: string }> = [
  {
    id: "q-mig-index",
    title: "002_index.sql",
    sql: "CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders(user_id);\nEXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 'u_101';",
  },
  {
    id: "q-analytics",
    title: "revenue_group.sql",
    sql: "SELECT status, COUNT(*) AS order_count, SUM(total_paise) AS gross_paise FROM orders GROUP BY status;",
  },
  {
    id: "q-constraint",
    title: "check_guard.sql",
    sql: "SELECT code, discount_pct, max_uses FROM coupons WHERE discount_pct <= 70;",
  },
];

export function DbStudioTool({
  sqlQuery,
  setSqlQuery,
  sqlStatementsHistory,
  sqlResult,
  onRunSql,
  onResetSql,
}: DbStudioToolProps) {
  const [sidebarTab, setSidebarTab] = useState<"schema" | "erd" | "history">("schema");
  const [schemaSearch, setSchemaSearch] = useState("");
  const [rowSearch, setRowSearch] = useState("");
  const [copiedJson, setCopiedJson] = useState(false);
  const [queryTabs, setQueryTabs] = useState<Array<{ id: string; title: string; sql: string }>>([
    { id: "q-1", title: "Query 1", sql: sqlQuery },
    ...SAVED_SQL_QUERY_TABS,
  ]);
  const [activeTabId, setActiveTabId] = useState("q-1");
  const [execHistory, setExecHistory] = useState<SqlExecLogEntry[]>(INITIAL_SQL_EXEC_HISTORY);

  const visibleTables = useMemo(() => {
    const q = schemaSearch.trim().toLowerCase();
    if (!q) return SCHEMA_TABLES;
    return SCHEMA_TABLES.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.cols.some((c) => c.toLowerCase().includes(q))
    );
  }, [schemaSearch]);

  const filteredRows = useMemo(() => {
    if (!sqlResult?.rows) return [];
    const q = rowSearch.trim().toLowerCase();
    if (!q) return sqlResult.rows;
    return sqlResult.rows.filter((r) =>
      Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [sqlResult, rowSearch]);

  function runWithTracking(overrideSql?: string) {
    const activeSql = (overrideSql ?? sqlQuery).trim();
    if (activeSql) {
      setExecHistory((prev) => [
        {
          sql: activeSql,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          duration: "1.6 ms",
          summary: "Live sandbox execution",
        },
        ...prev.slice(0, 14),
      ]);
    }
    onRunSql(overrideSql);
  }

  function updateActiveSql(nextSql: string) {
    setSqlQuery(nextSql);
    setQueryTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, sql: nextSql } : t)));
  }

  function handleFormatSql() {
    const formatted = sqlQuery
      .replace(/\s+/g, " ")
      .replace(/\b(SELECT|FROM|WHERE|INNER JOIN|LEFT JOIN|GROUP BY|ORDER BY|LIMIT|INSERT INTO|VALUES|CREATE INDEX|EXPLAIN ANALYZE)\b/gi, "\n$1")
      .trim();
    updateActiveSql(formatted);
  }

  function handleExportCsv() {
    if (!filteredRows.length) return;
    const cols = Object.keys(filteredRows[0]);
    const lines = [
      cols.join(","),
      ...filteredRows.map((row) =>
        cols.map((c) => `"${String(row[c] ?? "").replace(/"/g, '""')}"`).join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "roleloop-sql-export.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyJson() {
    if (!filteredRows.length) return;
    try {
      await navigator.clipboard?.writeText(JSON.stringify(filteredRows, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  }

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#2D333B] bg-[#161B22] text-[#E6EDF3] text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top DB Studio Toolbar */}
      <div className="bg-[#0D1117] border-b border-[#30363D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Database className="h-4 w-4 text-[#3FB950]" />
          <span className="font-bold text-sm">SQL Lab · RoleLoop DB Studio</span>
          <span className="rounded bg-[#238636]/20 text-[#3FB950] px-2 py-0.5 text-[10px] font-mono font-bold">
            PostgreSQL Engine (Read/Write Sandbox)
          </span>
        </div>
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 max-w-full">
          {[
            {
              label: "Zero-Stock Rows",
              sql: "SELECT id, title, stock, price_paise FROM products WHERE stock = 0 LIMIT 10;",
            },
            {
              label: "JOIN Revenue",
              sql: "SELECT o.id, p.title, o.total_paise, o.status FROM orders o INNER JOIN products p ON o.product_id = p.id;",
            },
            {
              label: "Aggregate Totals",
              sql: "SELECT status, COUNT(*) AS order_count, SUM(total_paise) AS gross_paise FROM orders GROUP BY status;",
            },
            {
              label: "Create B-Tree Index",
              sql: "CREATE INDEX idx_orders_user_id ON orders(user_id);\nEXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 'u_101';",
            },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                updateActiveSql(preset.sql);
                runWithTracking(preset.sql);
              }}
              className="rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] min-h-[34px] sm:min-h-0 px-2 py-1 text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0">
        {/* Left Sidebar: Tables / Data Browser / ERD / History */}
        <div className="lg:col-span-3 max-h-60 lg:max-h-none border-b lg:border-b-0 lg:border-r border-[#30363D] bg-[#0D1117] p-3 space-y-3 overflow-y-auto shrink-0 lg:shrink">
          <div className="grid grid-cols-3 gap-1">
            {(["schema", "erd", "history"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSidebarTab(t)}
                className={`rounded min-h-[34px] sm:min-h-0 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                  sidebarTab === t ? "bg-[#238636] text-white" : "bg-[#21262D] text-[#8B949E]"
                }`}
              >
                {t === "history" ? `History (${execHistory.length})` : t}
              </button>
            ))}
          </div>

          {sidebarTab === "schema" && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#8B949E] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  value={schemaSearch}
                  onChange={(e) => setSchemaSearch(e.target.value)}
                  placeholder="Filter tables & columns..."
                  className="w-full rounded border border-[#30363D] bg-[#161B22] pl-7 pr-2 py-1 text-[11px]"
                />
              </div>
              {visibleTables.map((tbl) => (
                <div key={tbl.name} className="rounded border border-[#21262D] bg-[#161B22] p-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const q = `SELECT * FROM ${tbl.name} LIMIT 25;`;
                        updateActiveSql(q);
                        runWithTracking(q);
                      }}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#58A6FF] hover:underline cursor-pointer"
                    >
                      <Table2 className="h-3 w-3 shrink-0" />
                      {tbl.name}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const q = tbl.sampleInsert;
                          updateActiveSql(q);
                          runWithTracking(q);
                        }}
                        title="Insert Sample Row"
                        className="text-[9px] rounded bg-[#238636]/30 text-[#3FB950] min-h-[34px] sm:min-h-0 px-1.5 py-0.5 font-bold cursor-pointer"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const q = `EXPLAIN ANALYZE SELECT * FROM ${tbl.name};`;
                          updateActiveSql(q);
                          runWithTracking(q);
                        }}
                        className="text-[9px] rounded bg-[#21262D] min-h-[34px] sm:min-h-0 px-1.5 py-0.5 text-[#D29922] cursor-pointer"
                      >
                        EXPLAIN
                      </button>
                    </div>
                  </div>
                  <p className="text-[9.5px] font-mono text-[#3FB950]">{tbl.indexNote}</p>
                  <ul className="space-y-0.5 font-mono text-[10px] text-[#8B949E]">
                    {tbl.cols.map((c) => (
                      <li key={c}>└ {c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {sidebarTab === "erd" && (
            <div className="space-y-2 text-[11px] font-mono">
              <p className="font-sans font-bold text-[#8B949E]">Entity Relations</p>
              <div className="rounded border border-[#30363D] bg-[#161B22] p-2.5 space-y-2">
                <p><strong className="text-[#58A6FF]">users</strong> (1) ──&lt; (N) <strong className="text-[#3FB950]">orders.user_id</strong></p>
                <p><strong className="text-[#58A6FF]">products</strong> (1) ──&lt; (N) <strong className="text-[#3FB950]">orders.product_id</strong></p>
                <p><strong className="text-[#58A6FF]">coupons.code</strong> ── validated before <strong className="text-[#3FB950]">orders.total_paise</strong></p>
              </div>
              <p className="font-sans text-[10.5px] text-[#8B949E]">
                Tip: Always index foreign key columns (`orders.user_id`) so joins don&apos;t degrade into full-table Seq Scans.
              </p>
            </div>
          )}

          {sidebarTab === "history" && (
            <div className="space-y-2 text-[10.5px] font-mono">
              <p className="font-sans font-bold text-[#8B949E]">
                Query Log ({execHistory.length}) &amp; Mutations ({sqlStatementsHistory.length})
              </p>
              {execHistory.length === 0 && sqlStatementsHistory.length === 0 ? (
                <p className="text-[#8B949E] font-sans">Run any query to populate execution history.</p>
              ) : (
                <>
                  {execHistory.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        updateActiveSql(item.sql);
                        runWithTracking(item.sql);
                      }}
                      className="w-full text-left rounded border border-[#30363D] bg-[#161B22] hover:border-[#58A6FF] p-2 space-y-0.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 text-[9px] text-[#8B949E]">
                        <span>{item.time}</span>
                        <span className="text-[#3FB950]">{item.duration}</span>
                      </div>
                      <span className="block text-[9.5px] font-sans text-[#C9D1D9] truncate">{item.summary}</span>
                      <span className="text-[#58A6FF] line-clamp-2 break-all">{item.sql}</span>
                    </button>
                  ))}
                  {sqlStatementsHistory.map((st, idx) => (
                    <div
                      key={`mut-${idx}`}
                      className="rounded border border-[#238636]/40 bg-[#161B22] p-2 text-[#3FB950] break-all"
                    >
                      {st}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Query Editor Tabs + Results Grid */}
        <div className="lg:col-span-9 p-3 sm:p-4 flex flex-col gap-3 min-w-0">
          {/* Multi-Tab SQL Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1">
              {queryTabs.map((tab) => (
                <div
                  key={tab.id}
                  className={`inline-flex items-center gap-1.5 rounded-t border border-b-0 px-2.5 py-1 text-[11px] font-bold ${
                    activeTabId === tab.id
                      ? "border-[#30363D] bg-[#0D1117] text-[#58A6FF]"
                      : "border-transparent bg-[#21262D] text-[#8B949E]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setSqlQuery(tab.sql);
                    }}
                    className="cursor-pointer"
                  >
                    {tab.title}
                  </button>
                  {queryTabs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Close ${tab.title}`}
                      onClick={() => {
                        const remaining = queryTabs.filter((t) => t.id !== tab.id);
                        setQueryTabs(remaining);
                        if (activeTabId === tab.id && remaining[0]) {
                          setActiveTabId(remaining[0].id);
                          setSqlQuery(remaining[0].sql);
                        }
                      }}
                      className="hover:text-[#F87171] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const id = `q-${queryTabs.length + 1}-${Date.now()}`;
                  const next = { id, title: `Query ${queryTabs.length + 1}`, sql: "SELECT * FROM products LIMIT 10;" };
                  setQueryTabs((p) => [...p, next]);
                  setActiveTabId(id);
                  setSqlQuery(next.sql);
                }}
                className="inline-flex items-center gap-1 rounded bg-[#21262D] hover:bg-[#30363D] min-h-[34px] sm:min-h-0 px-2 py-1 text-[10.5px] font-bold text-[#CCC] cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Tab
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFormatSql}
                className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2.5 py-1.5 text-[11px] font-bold text-[#D29922] cursor-pointer"
              >
                <Sparkles className="h-3 w-3" /> Format SQL
              </button>
              <button
                type="button"
                onClick={onResetSql}
                className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2.5 py-1.5 text-[11px] font-bold text-[#C9D1D9] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset DB
              </button>
              <button
                type="button"
                onClick={() => runWithTracking()}
                className="inline-flex items-center gap-1.5 rounded bg-[#238636] hover:bg-[#2EA043] px-3.5 py-1.5 text-white font-bold cursor-pointer"
              >
                <Play className="h-3 w-3" /> Execute SQL
              </button>
            </div>
          </div>

          <div className="rounded border border-[#30363D] overflow-hidden shrink-0">
            <CodeEditorBox
              rows={6}
              language="sql"
              showWindowChrome={false}
              value={sqlQuery}
              onChange={updateActiveSql}
              onRun={() => runWithTracking()}
              ariaLabel="SQL console editor"
            />
          </div>

          {/* Full-Height Results & Execution Plan */}
          {sqlResult && (
            <div className="flex-1 min-h-[240px] flex flex-col rounded border border-[#30363D] bg-[#0D1117] overflow-hidden">
              <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={sqlResult.error ? "text-[#FFA198]" : "text-[#3FB950]"}>
                    {sqlResult.error ? sqlResult.error : sqlResult.plan ?? "Executed cleanly"}
                  </span>
                  {sqlResult.plan && /index scan/i.test(sqlResult.plan) && (
                    <span className="rounded bg-[#238636]/25 text-[#3FB950] px-1.5 py-0.5 text-[9px] font-bold">
                      FAST INDEX PATH
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#D29922]">
                    {filteredRows.length} row(s) · {sqlResult.latency}
                  </span>
                  {sqlResult.rows.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleCopyJson}
                        className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] min-h-[34px] sm:min-h-0 px-2 py-0.5 text-[10px] font-sans font-bold text-[#E6EDF3] cursor-pointer"
                      >
                        {copiedJson ? <Check className="h-3 w-3 text-[#3FB950]" /> : <Copy className="h-3 w-3" />}
                        {copiedJson ? "Copied!" : "Copy JSON"}
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] min-h-[34px] sm:min-h-0 px-2 py-0.5 text-[10px] font-sans font-bold text-[#58A6FF] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        Export CSV
                      </button>
                    </>
                  )}
                </div>
              </div>
              {sqlResult.rows.length > 0 && (
                <>
                  <div className="px-3 py-2 bg-[#0D1117] border-b border-[#21262D] flex items-center justify-between gap-2 shrink-0">
                    <div className="relative w-full sm:max-w-xs">
                      <Search className="h-3.5 w-3.5 text-[#8B949E] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={rowSearch}
                        onChange={(e) => setRowSearch(e.target.value)}
                        placeholder="Search result rows..."
                        className="w-full rounded border border-[#30363D] bg-[#161B22] pl-8 pr-2.5 py-1 text-xs font-sans text-[#E6EDF3]"
                      />
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 rl-code-scroll overflow-auto">
                    <table className="w-full text-left border-collapse font-mono text-[11px]">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-[#21262D] text-[#8B949E]">
                          {Object.keys(sqlResult.rows[0]).map((col) => (
                            <th key={col} className="px-3 py-1.5 border-b border-[#30363D] whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRows.map((r, idx) => (
                          <tr key={idx} className="border-b border-[#21262D] hover:bg-[#161B22]">
                            {Object.keys(sqlResult.rows[0]).map((col) => (
                              <td key={col} className="px-3 py-1.5 whitespace-nowrap">
                                {String(r[col] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
