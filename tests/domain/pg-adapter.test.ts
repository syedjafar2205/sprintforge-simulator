import { describe, expect, it } from "vitest";
import {
  checkAndIncrementPgRateLimit,
  checkPostgresHealth,
  chunkArray,
  claimProcessedPaymentInPostgres,
  getDefaultPgPoolMax,
  getRazorpayOrderFromPostgres,
  hashPersistedPayload,
  loadScopedGroupMessagesFromPostgres,
  loadScopedInstitutionFromPostgres,
  loadScopedPortfolioByUsernameFromPostgres,
  loadScopedStudentFromPostgres,
  loadScopedUserByEmailFromPostgres,
  recordRazorpayOrderInPostgres,
  selectDirtyEntries,
} from "../../src/repositories/pg-adapter";

describe("Postgres Adapter Hash-Diff & UNNEST Batching", () => {
  it("detects only modified rows among 1,200 student records cleanly", () => {
    const users = Array.from({ length: 1200 }, (_, i) => ({
      id: `u-${i}`,
      name: `Student ${i}`,
      xp: 100,
    }));

    const hashes = new Map<string, string>();
    for (const u of users) {
      hashes.set(`user:${u.id}`, hashPersistedPayload(u));
    }

    // Mutate strictly 1 student record out of 1,200
    users[742] = { ...users[742], xp: 150 };

    const dirty = selectDirtyEntries(
      users.map((u) => ({ cacheKey: `user:${u.id}`, item: u })),
      hashes
    );

    expect(dirty).toHaveLength(1);
    expect(dirty[0].cacheKey).toBe("user:u-742");
    expect(dirty[0].item.xp).toBe(150);
  });

  it("chunks 1,250 bulk records safely into bounded UNNEST batch sizes", () => {
    const items = Array.from({ length: 1250 }, (_, idx) => idx);
    const chunks = chunkArray(items, 500);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toHaveLength(500);
    expect(chunks[1]).toHaveLength(500);
    expect(chunks[2]).toHaveLength(250);
  });

  it("gracefully returns empty/null from scoped Postgres loaders when DATABASE_URL is absent", async () => {
    const prevUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(await loadScopedStudentFromPostgres("u-fe-1")).toBeNull();
      expect(await loadScopedUserByEmailFromPostgres("fe@demo.edu")).toBeNull();
      expect(await loadScopedInstitutionFromPostgres("inst-vit")).toBeNull();
      expect(await loadScopedPortfolioByUsernameFromPostgres("aarav_fe")).toBeNull();
      expect(await loadScopedGroupMessagesFromPostgres("g-demo")).toEqual([]);
      expect(
        await recordRazorpayOrderInPostgres("order_x", "u-1", 19900)
      ).toBe(false);
      expect(await getRazorpayOrderFromPostgres("order_x")).toBeNull();
      expect(
        await claimProcessedPaymentInPostgres({
          paymentId: "pay_x",
          orderId: "order_x",
          userId: "u-1",
          amountPaise: 19900,
        })
      ).toBeNull();
      expect(await checkAndIncrementPgRateLimit("k-1", 10, 60_000)).toBeNull();
      expect(await checkPostgresHealth()).toEqual({
        configured: false,
        reachable: false,
      });
    } finally {
      if (prevUrl) process.env.DATABASE_URL = prevUrl;
    }
  });

  it("caps production Postgres pool size cleanly while allowing PG_POOL_MAX overrides", () => {
    expect(getDefaultPgPoolMax({ NODE_ENV: "production" })).toBe(3);
    expect(getDefaultPgPoolMax({})).toBe(5);
    expect(getDefaultPgPoolMax({ NODE_ENV: "production", PG_POOL_MAX: "9" })).toBe(9);
  });

  it("matches portfolio handles case-insensitively and trimmed", async () => {
    const { getPortfolioByUsername } = await import("../../src/repositories/store");
    expect(getPortfolioByUsername("  PRIYA_STRICT  ")?.user.githubUsername).toBeTruthy();
    expect(getPortfolioByUsername("nonexistent_user_xyz_999")).toBeNull();
  });
});
