import { describe, expect, it } from "vitest";
import {
  filterRoleLoopCatalog,
  getSmartAutocomplete,
  parseSmartQuery,
  removeSmartSpan,
} from "../../src/lib/smart-search";

describe("Smart Search parser & RoleLoop catalog", () => {
  it("detects tracks, tools, intents, levels, plans and negations", () => {
    const parsed = parseSmartQuery("postgres auth api easy -java");
    expect(parsed.chips.map((c) => `${c.type}:${c.value}${c.negated ? ":neg" : ""}`)).toEqual([
      "track:sql",
      "intent:auth",
      "intent:api",
      "level:easy",
      "track:java:neg",
    ]);
  });

  it("removes a highlighted chip span cleanly including negation prefix", () => {
    expect(removeSmartSpan("sql -java auth", 5, 9)).toBe("sql auth");
    expect(removeSmartSpan("postgres api", 0, 8)).toBe("api");
  });

  it("provides autocomplete suggestions for partial words", () => {
    expect(getSmartAutocomplete("postgr")).toBe("es");
    expect(getSmartAutocomplete("sql ")).toBe("");
    expect(getSmartAutocomplete("-ja")).toBe("");
  });

  it("filters catalog honoring negated tokens", () => {
    const { items } = filterRoleLoopCatalog("sql -java");
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((i) => i.id === "tr-sql")).toBe(true);
    expect(items.some((i) => i.id === "tr-java")).toBe(false);
  });
});
