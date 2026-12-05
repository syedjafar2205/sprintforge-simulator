import { describe, expect, it } from "vitest";
import {
  PHASE_THEMES,
  getSprintBlueprint,
  instantiateSprintStories,
} from "../../src/domain/blueprints";

describe("100-sprint blueprint engine", () => {
  it("defines 10 phase themes covering Sprints 1 to 100", () => {
    expect(PHASE_THEMES).toHaveLength(10);
    for (let sprint = 1; sprint <= 100; sprint++) {
      const bp = getSprintBlueprint(sprint);
      const expectedPhase = Math.ceil(sprint / 10);
      expect(bp.sprintNumber).toBe(sprint);
      expect(bp.phaseNumber).toBe(expectedPhase);
      expect(bp.stories.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("rejects out-of-range sprint numbers", () => {
    expect(() => getSprintBlueprint(0)).toThrow();
    expect(() => getSprintBlueprint(101)).toThrow();
  });

  it("instantiates stories and role subtasks across all company roles", () => {
    const bp = getSprintBlueprint(1);
    const { stories, subtasks } = instantiateSprintStories("sp-1", bp);

    expect(stories.length).toBe(bp.stories.length);
    const rolesInSprint = new Set(subtasks.map((s) => s.roleId));
    expect(rolesInSprint.has("po")).toBe(true);
    expect(rolesInSprint.has("designer")).toBe(true);
    expect(rolesInSprint.has("frontend")).toBe(true);
    expect(rolesInSprint.has("backend")).toBe(true);
    expect(rolesInSprint.has("manual_qa")).toBe(true);
    expect(rolesInSprint.has("auto_qa")).toBe(true);
    expect(rolesInSprint.has("test_lead")).toBe(true);
    expect(rolesInSprint.has("prod_ops")).toBe(true);
    expect(rolesInSprint.has("scrum_master")).toBe(true);
  });
});
