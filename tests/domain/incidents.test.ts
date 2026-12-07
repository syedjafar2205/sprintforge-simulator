import { describe, expect, it } from "vitest";
import { getDailyCompanyEvent } from "../../src/domain/incidents";
import { ROLE_CATALOG } from "../../src/domain/roles";
import type { RoleId } from "../../src/domain/types";

describe("Real-time company incidents, bugs, and prod alerts", () => {
  it("provides a real-time incident, bug, or Squad Chat alert for every MNC role", () => {
    for (const roleId of Object.keys(ROLE_CATALOG) as RoleId[]) {
      const evt = getDailyCompanyEvent(1, 1, roleId, 1);
      expect(evt.title.length).toBeGreaterThan(5);
      expect(evt.message.length).toBeGreaterThan(10);
      expect(evt.artifactSnippet.length).toBeGreaterThan(5);
    }
  });
});
