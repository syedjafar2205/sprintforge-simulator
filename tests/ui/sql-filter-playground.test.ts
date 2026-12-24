import { describe, expect, it } from "vitest";
import {
  SQL_DEMO_PRODUCTS,
  filterSqlProducts,
} from "../../src/components/learn/engines/SqlFilterPlayground";

describe("SqlFilterPlayground evaluator", () => {
  it("keeps NULL order rows on LEFT JOIN and drops them on INNER JOIN", () => {
    const left = filterSqlProducts(SQL_DEMO_PRODUCTS, {
      minPrice: 0,
      inStockOnly: false,
      joinMode: "LEFT",
    });
    const inner = filterSqlProducts(SQL_DEMO_PRODUCTS, {
      minPrice: 0,
      inStockOnly: false,
      joinMode: "INNER",
    });
    expect(left.filter((r) => r.passed).length).toBe(5);
    expect(left.find((r) => r.id === 102)?.reason).toBe("NULL (LEFT)");
    expect(inner.filter((r) => r.passed).length).toBe(3);
    expect(inner.find((r) => r.id === 102)?.passed).toBe(false);
    expect(inner.find((r) => r.id === 105)?.passed).toBe(false);
  });

  it("applies minPrice and inStockOnly accurately", () => {
    const res = filterSqlProducts(SQL_DEMO_PRODUCTS, {
      minPrice: 200,
      inStockOnly: true,
      joinMode: "LEFT",
    });
    expect(res.filter((r) => r.passed).map((r) => r.id)).toEqual([103, 105]);
    expect(res.find((r) => r.id === 102)?.reason).toBe("stock = 0");
    expect(res.find((r) => r.id === 101)?.reason).toBe("< ₹200");
  });
});
