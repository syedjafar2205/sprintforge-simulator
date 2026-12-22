import { describe, expect, it } from "vitest";
import { prepareJavaForSandbox } from "../../src/domain/browser-runner";
import { PR_BUG_REVIEW_CHALLENGES } from "../../src/domain/pr-bug-hunt";
import {
  TOTAL_VISUAL_LESSONS,
  VISUAL_TRACK_CATALOG,
  loadAllVisualTracks,
  resolveLegacyTrackAndModule,
} from "../../src/domain/visual-syllabus/catalog";

describe("Visual Learning Hub Complete Syllabus & Deep-Link Resolver", () => {
  it("separates Java and Python Zero-to-Hero tracks, removes tools, and keeps all 18 visual tracks intact", () => {
    expect(VISUAL_TRACK_CATALOG).toHaveLength(18);
    expect(VISUAL_TRACK_CATALOG.slice(0, 8).map((t) => t.id)).toEqual([
      "java",
      "python",
      "sql",
      "web",
      "js_react",
      "sysdesign",
      "cloud",
      "data_eng",
    ]);
    expect(resolveLegacyTrackAndModule(null, null).trackId).toBe("java");
    expect(VISUAL_TRACK_CATALOG.some((t) => t.id === ("tools" as string))).toBe(false);
    expect(TOTAL_VISUAL_LESSONS).toBe(582);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "sql")?.lessonCount).toBe(57);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "java")?.lessonCount).toBe(99);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "python")?.lessonCount).toBe(98);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "sysdesign")?.lessonCount).toBe(41);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "web")?.lessonCount).toBe(12);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "git")?.lessonCount).toBe(13);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "qa_security")?.lessonCount).toBe(13);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "core_cs")?.lessonCount).toBe(17);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "backend")?.lessonCount).toBe(39);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "devops")?.lessonCount).toBe(24);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "data_eng")?.lessonCount).toBe(31);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "cloud")?.lessonCount).toBe(27);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "cybersec")?.lessonCount).toBe(24);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "pm")?.lessonCount).toBe(17);
    expect(VISUAL_TRACK_CATALOG.find((t) => t.id === "sdlc_adlc")?.lessonCount).toBe(15);
  });

  it("maps legacy ?track and ?phase deep-links accurately without dead routes", () => {
    const javaAlgo = resolveLegacyTrackAndModule("java", "2");
    expect(javaAlgo.trackId).toBe("java");
    expect(javaAlgo.defaultAlgoLang).toBe("java");
    expect(javaAlgo.moduleIdx).toBe(1);

    const pyAlgo = resolveLegacyTrackAndModule("python", "1");
    expect(pyAlgo.trackId).toBe("python");
    expect(pyAlgo.defaultAlgoLang).toBe("python");

    const legacyTools = resolveLegacyTrackAndModule("tools", "1");
    expect(legacyTools.trackId).toBe("backend");

    const htmlCss = resolveLegacyTrackAndModule("html", "2");
    expect(htmlCss.trackId).toBe("web");
    expect(htmlCss.moduleIdx).toBe(1);

    const gitFlow = resolveLegacyTrackAndModule("github", "1");
    expect(gitFlow.trackId).toBe("git");

    const qaSec = resolveLegacyTrackAndModule("testing", "1");
    expect(qaSec.trackId).toBe("qa_security");

    const sqlPhase15 = resolveLegacyTrackAndModule("sql", "15");
    expect(sqlPhase15.trackId).toBe("sql");
    expect(sqlPhase15.moduleIdx).toBeLessThan(9);

    expect(resolveLegacyTrackAndModule("spark", "2").trackId).toBe("data_eng");
    expect(resolveLegacyTrackAndModule("aws", "1").trackId).toBe("cloud");
    expect(resolveLegacyTrackAndModule("zero-trust", "2").trackId).toBe("cybersec");
  });

  it("loads all 18 lazy tracks and validates every visual lesson", async () => {
    const allTracks = await loadAllVisualTracks();
    expect(allTracks).toHaveLength(18);

    let totalLoaded = 0;
    const seenTrackLessonPairs = new Set<string>();

    for (const track of allTracks) {
      const meta = VISUAL_TRACK_CATALOG.find((m) => m.id === track.id);
      expect(meta).toBeDefined();
      expect(track.modules).toHaveLength(meta!.moduleCount);

      let trackLessons = 0;
      for (const mod of track.modules) {
        expect(mod.lessons.length).toBeGreaterThan(0);
        for (const lesson of mod.lessons) {
          const pairKey = `${track.id}::${lesson.id}`;
          expect(seenTrackLessonPairs.has(pairKey)).toBe(false);
          seenTrackLessonPairs.add(pairKey);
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

    expect(totalLoaded).toBe(582);
  });

  it("prepares Java 17 snippets and detects unbalanced syntax cleanly", () => {
    const valid = prepareJavaForSandbox(`
      public class Main {
        public static void main(String[] args) {
          int[] nums = {1, 2, 3};
          for (int x : nums) {
            System.out.println(x);
          }
        }
      }
    `);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.js).toContain("function main()");
      expect(valid.js).toContain("let nums = [1, 2, 3]");
      expect(valid.js).toContain("for (const x of nums)");
    }

    const broken = prepareJavaForSandbox("if (x > 0) { System.out.println(x);");
    expect(broken.ok).toBe(false);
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
