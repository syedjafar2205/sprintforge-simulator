"use client";

import React, { useMemo, useState } from "react";
import { Filter } from "lucide-react";

export interface SqlDemoProduct {
  id: number;
  title: string;
  price: number;
  stock: number;
  orderQty: number | null;
}

export const SQL_DEMO_PRODUCTS: readonly SqlDemoProduct[] = [
  { id: 101, title: "Lab Notebook", price: 149, stock: 18, orderQty: 3 },
  { id: 102, title: "USB-C Cable", price: 299, stock: 0, orderQty: null },
  { id: 103, title: "Desk Lamp", price: 799, stock: 7, orderQty: 2 },
  { id: 104, title: "Keycap Puller", price: 180, stock: 14, orderQty: 1 },
  { id: 105, title: "HDMI Adapter", price: 450, stock: 9, orderQty: null },
] as const;

export interface SqlPlaygroundFilter {
  minPrice: number;
  inStockOnly: boolean;
  joinMode: "INNER" | "LEFT";
}

/**
 * Pure SQL filter & join evaluator for the interactive playground strip.
 * Demonstrates exact INNER vs LEFT JOIN + WHERE semantics.
 */
export function filterSqlProducts(
  rows: readonly SqlDemoProduct[],
  filter: SqlPlaygroundFilter
): Array<SqlDemoProduct & { passed: boolean; reason: string }> {
  return rows.map((row) => {
    if (filter.joinMode === "INNER" && row.orderQty === null) {
      return { ...row, passed: false, reason: "no order (INNER)" };
    }
    if (filter.inStockOnly && row.stock <= 0) {
      return { ...row, passed: false, reason: "stock = 0" };
    }
    if (row.price < filter.minPrice) {
      return { ...row, passed: false, reason: `< ₹${filter.minPrice}` };
    }
    return {
      ...row,
      passed: true,
      reason: row.orderQty === null ? "NULL (LEFT)" : `qty ${row.orderQty}`,
    };
  });
}

export function SqlFilterPlayground() {
  const [minPrice, setMinPrice] = useState(150);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [joinMode, setJoinMode] = useState<"INNER" | "LEFT">("LEFT");

  const evaluated = useMemo(
    () => filterSqlProducts(SQL_DEMO_PRODUCTS, { minPrice, inStockOnly, joinMode }),
    [minPrice, inStockOnly, joinMode]
  );
  const matched = evaluated.filter((r) => r.passed);

  const whereParts = [`p.price >= ${minPrice}`];
  if (inStockOnly) whereParts.push("p.stock > 0");
  const sqlText = `SELECT p.title, p.price, o.qty FROM products p ${joinMode} JOIN orders o ON o.product_id = p.id WHERE ${whereParts.join(" AND ")};`;

  const toggleCls = (active: boolean) =>
    `rounded-[var(--r-sm)] border px-2 py-1 font-mono text-[10px] font-bold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer whitespace-nowrap ${
      active
        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--accent)]"
    }`;

  return (
    <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="rounded bg-[var(--accent)]/12 border border-[var(--accent)]/30 px-1.5 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-wider text-[var(--accent)] inline-flex items-center gap-1 shrink-0">
            <Filter className="h-2.5 w-2.5" />
            Try It Live
          </span>
          <h4 className="text-xs font-extrabold text-[var(--ink)] truncate">
            WHERE &amp; JOIN Filter Playground
          </h4>
        </div>
        <span className="font-mono text-[10px] font-bold text-[var(--success)] tabular-nums shrink-0">
          {matched.length}/{evaluated.length} rows matched
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <label className="inline-flex items-center gap-2 font-mono text-[var(--ink-2)] min-w-0">
          <span>price &ge;</span>
          <input
            type="range"
            min={0}
            max={800}
            step={50}
            value={minPrice}
            onChange={(e) => setMinPrice(Number(e.target.value))}
            aria-label="Minimum SQL price filter"
            className="w-24 sm:w-28 accent-[var(--accent)]"
          />
          <span className="font-black tabular-nums text-[var(--accent)]">₹{minPrice}</span>
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setJoinMode((m) => (m === "INNER" ? "LEFT" : "INNER"))}
            className={toggleCls(joinMode === "LEFT")}
          >
            {joinMode} JOIN
          </button>
          <button
            type="button"
            onClick={() => setInStockOnly((v) => !v)}
            className={toggleCls(inStockOnly)}
          >
            {inStockOnly ? "In Stock Only: ON" : "In Stock Only"}
          </button>
        </div>
      </div>

      {/* Live Pass/Drop Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {evaluated.map((row) => (
          <div
            key={row.id}
            className={`learn-smooth flex items-center justify-between gap-2 rounded-[var(--r-sm)] border px-2.5 py-1.5 font-mono text-[10.5px] ${
              row.passed
                ? "border-[var(--success)]/45 bg-[var(--success)]/8 text-[var(--ink)]"
                : "border-[var(--danger)]/35 bg-[var(--danger)]/6 text-[var(--ink-3)] opacity-60"
            }`}
          >
            <span className="truncate font-semibold">
              {row.title} · ₹{row.price}
            </span>
            <span
              className={`shrink-0 font-black whitespace-nowrap ${
                row.passed ? "text-[var(--success)]" : "text-[var(--danger)]"
              }`}
            >
              {row.passed ? `✓ ${row.reason}` : `✗ ${row.reason}`}
            </span>
          </div>
        ))}
      </div>

      <pre className="m-0 rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-2 font-mono text-[10px] leading-relaxed text-[var(--ink-2)] overflow-x-auto">
        {sqlText}
      </pre>
    </div>
  );
}
