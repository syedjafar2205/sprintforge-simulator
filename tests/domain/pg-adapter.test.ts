import { describe, expect, it } from "vitest";
import {
  chunkArray,
  hashPersistedPayload,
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
});
