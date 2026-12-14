"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Database, Download, Play, RotateCcw, Search } from "lucide-react";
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
  },
  {
    name: "orders",
    cols: ["id TEXT PK", "user_id TEXT FK→users.id", "product_id TEXT FK→products.id", "total_paise INT", "status TEXT"],
    indexNote: "PK(id) + idx_orders_user_id",
  },
  {
    name: "users",
    cols: ["id TEXT PK", "name TEXT", "tier TEXT", "created_at TIMESTAMP"],
    indexNote: "PK(id) · Unique email",
  },
  {
    name: "coupons",
    cols: ["code TEXT PK", "discount_pct INT", "expires_at TIMESTAMP", "max_uses INT"],
    indexNote: "PK(code) · CHECK(discount_pct <= 70)",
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
      className="rounded-lg overflow-hidden border border-[#2D333B] bg-[#161B22] text-[#E6EDF3] text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top DB Studio Toolbar */}
      <div className="bg-[#0D1117] border-b border-[#30363D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[#3FB950]" />
          <span className="font-bold text-sm">PostgreSQL / pgAdmin Studio</span>
          <span className="rounded bg-[#238636]/20 text-[#3FB950] px-2 py-0.5 text-[10px] font-mono font-bold">
            prod-replica (Read/Write Sandbox)
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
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
              label: "Create B-Tree Index",
              sql: "CREATE INDEX idx_orders_user_id ON orders(user_id);\nEXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 'u_101';",
            },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSqlQuery(preset.sql);
                onRunSql(preset.sql);
              }}
              className="rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2 py-1 text-[10px] font-bold"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
        {/* Left Sidebar: Tables / ERD / Migrations History */}
        <div className="lg:col-span-4 border-r border-[#30363D] bg-[#0D1117] p-3 space-y-3">
          <div className="grid grid-cols-3 gap-1">
            {(["schema", "erd", "history"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSidebarTab(t)}
                className={`rounded py-1 text-[10px] font-bold uppercase ${
                  sidebarTab === t ? "bg-[#238636] text-white" : "bg-[#21262D] text-[#8B949E]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {sidebarTab === "schema" && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="h-3 w-3 text-[#8B949E] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  value={schemaSearch}
                  onChange={(e) => setSchemaSearch(e.target.value)}
                  placeholder="Filter tables & columns..."
                  className="w-full rounded border border-[#30363D] bg-[#161B22] pl-6 pr-2 py-1 text-[11px] text-[#E6EDF3]"
                />
              </div>
              {visibleTables.map((tbl) => (
                <div key={tbl.name} className="rounded border border-[#30363D] bg-[#161B22] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#58A6FF]">{tbl.name}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const q = `EXPLAIN ANALYZE SELECT * FROM ${tbl.name} LIMIT 10;`;
                          setSqlQuery(q);
                          onRunSql(q);
                        }}
                        className="text-[10px] font-bold text-[#D29922] underline"
                      >
                        EXPLAIN
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const q = `SELECT * FROM ${tbl.name} LIMIT 10;`;
                          setSqlQuery(q);
                          onRunSql(q);
                        }}
                        className="text-[10px] font-bold text-[#3FB950] underline"
                      >
                        SELECT *
                      </button>
                    </div>
                  </div>
                  <ul className="mt-1 space-y-0.5 font-mono text-[10px] text-[#8B949E]">
                    {tbl.cols.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[9px] font-mono text-[#D29922]">⚡ {tbl.indexNote}</p>
                </div>
              ))}
            </div>
          )}

          {sidebarTab === "erd" && (
            <div className="rounded border border-[#30363D] bg-[#161B22] p-3 space-y-2 font-mono text-[11px]">
              <p className="font-sans font-bold text-[#8B949E] uppercase text-[10px]">
                Foreign Key Relationships
              </p>
              <div className="rounded bg-[#0D1117] p-2 border border-[#30363D]">
                <span className="text-[#58A6FF] font-bold">users.id</span> (1) ──&lt;{" "}
                <span className="text-[#3FB950] font-bold">orders.user_id</span> (N)
              </div>
              <div className="rounded bg-[#0D1117] p-2 border border-[#30363D]">
                <span className="text-[#58A6FF] font-bold">products.id</span> (1) ──&lt;{" "}
                <span className="text-[#3FB950] font-bold">orders.product_id</span> (N)
              </div>
              <p className="font-sans text-[11px] text-[#8B949E]">
                Tip: Always index foreign key columns (`orders.user_id`) so joins don&apos;t degrade into full-table Seq Scans.
              </p>
            </div>
          )}

          {sidebarTab === "history" && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase text-[#8B949E]">
                Saved Schema Migrations ({sqlStatementsHistory.length})
              </p>
              {sqlStatementsHistory.length === 0 ? (
                <p className="text-[11px] text-[#8B949E]">
                  No custom CREATE TABLE / INSERT / INDEX mutations saved yet.
                </p>
              ) : (
                sqlStatementsHistory.map((st, idx) => (
                  <div
                    key={idx}
                    className="rounded border border-[#30363D] bg-[#161B22] p-2 font-mono text-[10px] text-[#AFF5B4] break-all"
                  >
                    {st}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Query Editor + Results Table */}
        <div className="lg:col-span-8 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#8B949E] uppercase text-[10px]">
              SQL Console (Persistent Per-Student Sandbox)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onResetSql}
                className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] px-2.5 py-1 text-[11px] font-bold"
              >
                <RotateCcw className="h-3 w-3" /> Reset DB
              </button>
              <button
                type="button"
                onClick={() => onRunSql()}
                className="inline-flex items-center gap-1 rounded bg-[#238636] text-white px-3 py-1 text-[11px] font-bold"
              >
                <Play className="h-3 w-3" /> Execute SQL
              </button>
            </div>
          </div>

          <div className="rounded border border-[#30363D] overflow-hidden">
            <CodeEditorBox
              rows={5}
              language="sql"
              showWindowChrome={false}
              value={sqlQuery}
              onChange={setSqlQuery}
              onRun={() => onRunSql()}
              ariaLabel="SQL console editor"
            />
          </div>

          {sqlResult && (
            <div className="rounded border border-[#30363D] bg-[#0D1117] overflow-hidden">
              <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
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
                        className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2 py-0.5 text-[10px] font-sans font-bold text-[#E6EDF3]"
                      >
                        {copiedJson ? <Check className="h-3 w-3 text-[#3FB950]" /> : <Copy className="h-3 w-3" />}
                        {copiedJson ? "Copied!" : "Copy JSON"}
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2 py-0.5 text-[10px] font-sans font-bold text-[#58A6FF]"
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
                  <div className="px-3 py-2 bg-[#0D1117] border-b border-[#21262D] flex items-center justify-between gap-2">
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
                  <div className="rl-code-scroll overflow-x-auto max-h-56">
                    <table className="w-full text-left border-collapse font-mono text-[11px]">
                      <thead>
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
