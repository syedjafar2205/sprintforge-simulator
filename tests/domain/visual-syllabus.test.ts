import { describe, expect, it } from "vitest";
import { PR_BUG_REVIEW_CHALLENGES } from "../../src/domain/pr-bug-hunt";
import {
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
  loadAllVisualTracks,
  resolveLegacyTrackAndModule,
} from "../../src/domain/visual-syllabus/catalog";

describe("Visual Learning Hub Complete Syllabus & Deep-Link Resolver", () => {
  it("defines all 9 visual tracks totaling 259 lessons", () => {
    expect(VISUAL_TRACK_CATALOG).toHaveLength(9);
    expect(TOTAL_VISUAL_LESSONS).toBe(259);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "sql")?.lessonCount).toBe(57);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "algo")?.lessonCount).toBe(86);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "sysdesign")?.lessonCount).toBe(40);
  });

  it("maps legacy ?track and ?phase deep-links accurately without dead routes", () => {
    const javaAlgo = resolveLegacyTrackAndModule("java", "2");
    expect(javaAlgo.trackId).toBe("algo");
    expect(javaAlgo.defaultAlgoLang).toBe("java");
    expect(javaAlgo.moduleIdx).toBe(1);

    const pyAlgo = resolveLegacyTrackAndModule("python", "1");
    expect(pyAlgo.trackId).toBe("algo");
    expect(pyAlgo.defaultAlgoLang).toBe("python");

    const legacyBackendPy = resolveLegacyTrackAndModule("python", "6");
    expect(legacyBackendPy.trackId).toBe("backend");

    const sqlPhase15 = resolveLegacyTrackAndModule("sql", "15");
    expect(sqlPhase15.trackId).toBe("sql");
    expect(sqlPhase15.moduleIdx).toBeLessThan(9);
  });

  it("loads all 9 lazy tracks and validates every single one of the 259 visual lessons", async () => {
    const allTracks = await loadAllVisualTracks();
    expect(allTracks).toHaveLength(9);

    let totalLoaded = 0;
    const seenIds = new Set<string>();

    for (const track of allTracks) {
      const meta = VISUAL_TRACK_CATALOG.find((m) => m.id === track.id);
      expect(meta).toBeDefined();
      expect(track.modules).toHaveLength(meta!.moduleCount);

      let trackLessons = 0;
      for (const mod of track.modules) {
        expect(mod.lessons.length).toBeGreaterThan(0);
        for (const lesson of mod.lessons) {
          expect(seenIds.has(lesson.id)).toBe(false);
          seenIds.add(lesson.id);
          expect(lesson.steps.length).toBeGreaterThanOrEqual(3);

          if (lesson.kind === "sql") {
            expect(lesson.sandboxSql.trim().length).toBeGreaterThan(8);
            for (const step of lesson.steps) {
              expect(step.sql.trim().length).toBeGreaterThan(5);
              expect(step.runsAs.length).toBeGreaterThan(0);
              expect(step.tables.length).toBeGreaterThan(0);
            }
          } else if (lesson.kind === "algo") {
            expect(lesson.pythonRunnable.trim().length).toBeGreaterThan(8);
            for (const step of lesson.steps) {
              expect(step.javaCode.trim().length).toBeGreaterThan(8);
              expect(step.pythonCode.trim().length).toBeGreaterThan(8);
              expect(step.readoutValue.trim().length).toBeGreaterThan(0);
            }
          } else if (lesson.kind === "sysdesign") {
            expect(lesson.goals.length).toBeGreaterThanOrEqual(3);
            expect(lesson.packetLegend.length).toBeGreaterThan(0);
            for (const step of lesson.steps) {
              expect(step.nodes.length).toBeGreaterThanOrEqual(2);
              expect(step.telemetry.length).toBeGreaterThanOrEqual(4);
              expect(step.whatChanged.length).toBeGreaterThan(0);
            }
          } else if (lesson.kind === "applied") {
            for (const step of lesson.steps) {
              expect(step.stages.length).toBeGreaterThanOrEqual(3);
              expect(step.telemetry.length).toBeGreaterThanOrEqual(3);
              expect(step.code.trim().length).toBeGreaterThan(8);
            }
          }
          trackLessons += 1;
        }
      }

      expect(trackLessons).toBe(meta!.lessonCount);
      totalLoaded += trackLessons;
    }

    expect(totalLoaded).toBe(259);
  });

  it("provides valid Find-2-Bugs PR Code Review challenges linked cleanly into /learn", () => {
    expect(PR_BUG_REVIEW_CHALLENGES.length).toBeGreaterThanOrEqual(5);
    for (const pr of PR_BUG_REVIEW_CHALLENGES) {
      expect(pr.bugLineNumbers).toHaveLength(2);
      for (const lineNum of pr.bugLineNumbers) {
        const found = pr.lines.find((l) => l.lineNumber === lineNum);
        expect(found, `Missing bug line ${lineNum} in ${pr.id}`).toBeDefined();
        expect(found?.explanation?.length ?? 0).toBeGreaterThan(15);
      }
      expect(pr.learnHref.startsWith("/learn?track=")).toBe(true);
    }
  });
});
