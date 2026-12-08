import { describe, expect, it } from "vitest";
import {
  ALL_COMPANY_TOOLS,
  getCrossRoleToolBanner,
  getRecommendedToolsForRole,
  partitionToolsForRole,
} from "../../src/domain/tools-catalog";

describe("Company Tools Cross-Role Sandbox Catalog (Recommended vs Explore All 7)", () => {
  it("recommends role-primary tools first while keeping all 7 company tools unlocked for exploration", () => {
    expect(ALL_COMPANY_TOOLS).toHaveLength(7);

    const { recommended, explore } = partitionToolsForRole("po");
    expect(recommended).toEqual(["jira", "contentful"]);
    expect(explore).toEqual(["github", "figma", "db", "postman", "sentry"]);
    expect([...recommended, ...explore]).toHaveLength(7);
  });

  it("explains non-primary cross-role tools cleanly with a helpful explore banner instead of locking them", () => {
    const recList = getRecommendedToolsForRole("po");
    expect(recList).toEqual(["jira", "contentful"]);

    const ownBanner = getCrossRoleToolBanner("jira", "po", "Product Owner");
    expect(ownBanner.isPrimary).toBe(true);

    const exploreBanner = getCrossRoleToolBanner("postman", "po", "Product Owner");
    expect(exploreBanner.isPrimary).toBe(false);
    expect(exploreBanner.title).toContain("Cross-Role Sandbox");
    expect(exploreBanner.message).toMatch(/Backend \/ QA \/ Data Eng \/ Ops/i);
    expect(exploreBanner.message).toMatch(/feel free to explore/i);
  });
});
