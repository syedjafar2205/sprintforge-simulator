import { describe, expect, it } from "vitest";
import {
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
  resolveLegacyTrackAndModule,
} from "../../src/domain/visual-syllabus/catalog";

describe("Visual Learning Hub Catalog & Deep-Link Resolver", () => {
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
});
