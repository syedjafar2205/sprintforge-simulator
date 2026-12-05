import { describe, expect, it } from "vitest";
import { executeSandboxSql } from "../../src/domain/sql-sandbox";

describe("Relational SQL sandbox execution", () => {
  it("executes SELECT queries against seeded products table", () => {
    const res = executeSandboxSql(
      "SELECT id, title, stock FROM products WHERE stock = 0 LIMIT 5;"
    );
    expect(res.ok).toBe(true);
    expect(res.rows.length).toBeGreaterThanOrEqual(2);
    expect(res.rows.every((r) => r.stock === 0)).toBe(true);
  });

  it("supports CREATE INDEX and switches query plan to Index Scan", () => {
    const res = executeSandboxSql(
      "CREATE INDEX idx_prod_stock ON products(stock);\nSELECT id, title FROM products WHERE stock = 0;"
    );
    expect(res.ok).toBe(true);
    expect(res.plan).toMatch(/Index Scan/i);
  });

  it("returns clear SQL errors on unknown tables or invalid syntax", () => {
    const missing = executeSandboxSql("SELECT * FROM nonexistent_table;");
    expect(missing.ok).toBe(false);
    expect(missing.error).toMatch(/does not exist/i);

    const bad = executeSandboxSql("FOOBAR 123;");
    expect(bad.ok).toBe(false);
    expect(bad.error).toMatch(/syntax error/i);
  });

  it("replays persisted CREATE TABLE and INSERT INTO statements across queries", () => {
    const ddl = executeSandboxSql(
      "CREATE TABLE coupons (code TEXT, discount INT); INSERT INTO coupons (code, discount) VALUES ('SAVE20', 20);"
    );
    expect(ddl.ok).toBe(true);
    expect(ddl.mutatedStatements?.length).toBe(2);

    const query = executeSandboxSql(
      "SELECT code, discount FROM coupons WHERE code = 'SAVE20';",
      ddl.mutatedStatements
    );
    expect(query.ok).toBe(true);
    expect(query.rows).toEqual([{ code: "SAVE20", discount: 20 }]);
  });
});
