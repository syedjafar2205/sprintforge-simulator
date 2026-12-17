import { describe, expect, it } from "vitest";
import { executeSandboxSql, sqlLikeMatch } from "../../src/domain/sql-sandbox";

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

  it("supports INNER JOIN, GROUP BY, aggregates (COUNT/SUM), ORDER BY, UPDATE, and DELETE", () => {
    const joined = executeSandboxSql(
      "SELECT o.id, p.title, o.total_paise FROM orders o INNER JOIN products p ON o.product_id = p.id WHERE o.status = 'paid' ORDER BY o.total_paise DESC;"
    );
    expect(joined.ok).toBe(true);
    expect(joined.rows.length).toBe(2);
    expect(joined.rows[0].title).toBe("27-inch IPS Monitor");

    const grouped = executeSandboxSql(
      "SELECT status, COUNT(*) AS total_orders, SUM(total_paise) AS revenue FROM orders GROUP BY status ORDER BY revenue DESC;"
    );
    expect(grouped.ok).toBe(true);
    expect(grouped.rows[0].status).toBe("paid");
    expect(grouped.rows[0].total_orders).toBe(2);

    const mutated = executeSandboxSql(
      "UPDATE orders SET status = 'paid' WHERE id = 'ord_502'; DELETE FROM orders WHERE id = 'ord_501';"
    );
    expect(mutated.ok).toBe(true);
    expect(mutated.mutatedStatements).toHaveLength(2);

    const afterMutation = executeSandboxSql(
      "SELECT id, status FROM orders ORDER BY id ASC;",
      mutated.mutatedStatements
    );
    expect(afterMutation.ok).toBe(true);
    expect(afterMutation.rows.map((r) => r.id)).toEqual(["ord_502", "ord_503"]);
    expect(afterMutation.rows[0].status).toBe("paid");
  });

  it("evaluates LIKE wildcards in linear time without regex backtracking", () => {
    expect(sqlLikeMatch("Mechanical Keyboard", "%keyboard%")).toBe(true);
    expect(sqlLikeMatch("USB-C Hub 7-in-1", "usb-c _ub%")).toBe(true);
    expect(sqlLikeMatch("Wireless Mouse", "wireless_mouse")).toBe(true);
    expect(sqlLikeMatch("Wireless Mouse", "wired%")).toBe(false);

    // Pathological backtracking pattern finishes instantly in linear time
    const start = Date.now();
    const adversarial = sqlLikeMatch(
      "a".repeat(200) + "X",
      "%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%a%b"
    );
    expect(adversarial).toBe(false);
    expect(Date.now() - start).toBeLessThan(100);

    const res = executeSandboxSql(
      "SELECT title FROM products WHERE title LIKE '%keyboard%';"
    );
    expect(res.ok).toBe(true);
    expect(res.rows).toEqual([{ title: "Mechanical Keyboard" }]);
  });
});
