import { describe, expect, it } from "vitest";
import { ACADEMY_TRACKS } from "../../src/domain/academy";
import {
  getAlgoVisualScenario,
  getSqlVisualScenario,
  getSystemDesignVisualScenario,
} from "../../src/domain/visual-lessons";

describe("Interactive Visual Learning Engines (SQL, Algo Java/Python, System Design)", () => {
  it("generates valid 3-zone SQL cause-and-effect steps for all 60 SQL lessons", () => {
    const sqlTrack = ACADEMY_TRACKS.find((t) => t.id === "sql");
    expect(sqlTrack).toBeDefined();

    let flagshipCount = 0;
    for (const phase of sqlTrack!.phases) {
      for (const topic of phase.topics) {
        const scenario = getSqlVisualScenario(topic);
        expect(scenario.steps.length).toBeGreaterThanOrEqual(3);
        if (scenario.isFlagship) flagshipCount += 1;

        for (const step of scenario.steps) {
          expect(step.leftTable.cols.length).toBeGreaterThan(0);
          expect(step.leftTable.rows.length).toBeGreaterThan(0);
          expect(step.sql.trim().length).toBeGreaterThan(5);
          expect(step.activeClauses.length).toBeGreaterThan(0);
          expect(step.appImpact.badge.length).toBeGreaterThan(2);
          expect(step.appImpact.previewItems.length).toBeGreaterThan(0);
        }
      }
    }
    expect(flagshipCount).toBeGreaterThanOrEqual(3);
  });

  it("generates Java & Python dual-language visual steps for all 180 Java, Python & DSA lessons", () => {
    for (const tid of ["java", "python", "dsa"] as const) {
      const track = ACADEMY_TRACKS.find((t) => t.id === tid);
      expect(track).toBeDefined();
      for (const phase of track!.phases) {
        for (const topic of phase.topics) {
          const scenario = getAlgoVisualScenario(topic, tid);
          expect(scenario.steps.length).toBeGreaterThanOrEqual(2);
          for (const step of scenario.steps) {
            expect(step.javaCode.trim().length).toBeGreaterThan(10);
            expect(step.pythonCode.trim().length).toBeGreaterThan(10);
            expect(step.stepsTaken.length).toBeGreaterThan(2);
            const hasVisualStage =
              (step.bars?.length ?? 0) > 0 ||
              (step.arrayItems?.length ?? 0) > 0 ||
              (step.stackOrMap?.length ?? 0) > 0 ||
              (step.treeNodes?.length ?? 0) > 0;
            expect(hasVisualStage, `Missing visual stage for ${topic.id}`).toBe(true);
          }
        }
      }
    }
  });

  it("generates packet-flow and latency telemetry steps for all 180 System Design, DevOps & Tools lessons", () => {
    for (const tid of ["sysdesign", "devops", "tools"] as const) {
      const track = ACADEMY_TRACKS.find((t) => t.id === tid);
      expect(track).toBeDefined();
      for (const phase of track!.phases) {
        for (const topic of phase.topics) {
          const scenario = getSystemDesignVisualScenario(topic);
          expect(scenario.goals.length).toBeGreaterThanOrEqual(3);
          expect(scenario.steps.length).toBeGreaterThanOrEqual(2);
          for (const step of scenario.steps) {
            expect(step.nodes.length).toBe(4);
            expect(step.latency.totalMs).toBeGreaterThan(0);
            expect(step.serverLoadPct).toBeGreaterThanOrEqual(0);
            expect(step.serverLoadPct).toBeLessThanOrEqual(100);
            expect(step.whatChanged.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
