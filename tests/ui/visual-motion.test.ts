import { describe, expect, it } from "vitest";
import {
  VISUAL_COLOR_GRAMMAR,
  extractSqlExecutionOrder,
  getOverlapDelayMs,
} from "../../src/components/learn/engines/motion";

describe("visual learning motion helpers", () => {
  it("extracts SQL clauses in true database execution order", () => {
    const sql = `
      -- SELECT inside comment must be ignored
      SELECT DISTINCT u.name, COUNT(*) AS orders_cnt
      FROM users u
      INNER JOIN orders o ON o.user_id = u.id
      WHERE o.status = 'ORDER BY fake LIMIT 9'
      GROUP BY u.name
      HAVING COUNT(*) > 2
      ORDER BY orders_cnt DESC
      LIMIT 10;
    `;
    expect(extractSqlExecutionOrder(sql)).toEqual([
      "FROM",
      "JOIN",
      "WHERE",
      "GROUP BY",
      "HAVING",
      "SELECT",
      "DISTINCT",
      "ORDER BY",
      "LIMIT",
    ]);
  });

  it("handles CTE, window functions, DML, DDL, and empty input", () => {
    expect(extractSqlExecutionOrder("")).toEqual([]);
    expect(extractSqlExecutionOrder("CREATE TABLE users (id INT);")).toEqual(["DDL"]);
    expect(
      extractSqlExecutionOrder(
        "WITH cte AS (SELECT id FROM t) SELECT ROW_NUMBER() OVER (ORDER BY id) FROM cte;"
      )
    ).toEqual(["WITH", "FROM", "WINDOW", "SELECT", "ORDER BY"]);
    expect(
      extractSqlExecutionOrder("UPDATE products SET price = 10 WHERE id = 1;")
    ).toEqual(["UPDATE", "WHERE"]);
  });

  it("returns non-uniform shrinking stagger delays capped for long lists", () => {
    const d0 = getOverlapDelayMs(0);
    const d1 = getOverlapDelayMs(1);
    const d2 = getOverlapDelayMs(2);
    const d3 = getOverlapDelayMs(3);
    expect(d0).toBe(0);
    expect(d1 - d0).toBeGreaterThan(d2 - d1);
    expect(d2 - d1).toBeGreaterThan(d3 - d2);
    expect(getOverlapDelayMs(20)).toBe(getOverlapDelayMs(5));
    expect(getOverlapDelayMs(-3)).toBe(0);
  });

  it("exports semantic color grammar backed strictly by CSS theme tokens", () => {
    expect(VISUAL_COLOR_GRAMMAR.length).toBe(5);
    for (const token of VISUAL_COLOR_GRAMMAR) {
      expect(token.colorVar).toMatch(/^var\(--[a-z-]+\)$/);
    }
  });
});
