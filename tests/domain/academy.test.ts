import vm from "vm";
import { describe, expect, it } from "vitest";
import { ACADEMY_TRACKS } from "../../src/domain/academy";
import { executeSandboxSql } from "../../src/domain/sql-sandbox";

describe("10-Phase Zero-to-Hero Academy Syllabus", () => {
  it("covers all 8 tracks including DSA with 10 phases and 40 topics each (320 total)", () => {
    expect(ACADEMY_TRACKS).toHaveLength(8);
    let totalTopics = 0;
    const seenIds = new Set<string>();

    for (const track of ACADEMY_TRACKS) {
      expect(track.phases).toHaveLength(10);
      for (const phase of track.phases) {
        expect(phase.topics).toHaveLength(4);
        for (const topic of phase.topics) {
          expect(seenIds.has(topic.id)).toBe(false);
          seenIds.add(topic.id);

          // No generic placeholder copy or code
          expect(topic.kidAnalogy).not.toContain("is a Phase ");
          expect(topic.simpleExample.code).not.toMatch(/\brun[1-4]_[a-z0-9_]+\(/);
          expect(topic.studyNotes.length).toBeGreaterThanOrEqual(4);
          expect(topic.blueprintLayers).toHaveLength(4);
          expect(topic.visualSteps).toHaveLength(3);

          // Python/ML/LLM code must not contain JS syntax leaks
          if (track.id === "python" || track.id === "ml" || track.id === "llm") {
            expect(topic.simpleExample.code).not.toMatch(/\bconsole\.log\b/);
            expect(topic.simpleExample.code).not.toMatch(/^\s*const\s+/m);
          }

          // Bug hunt & interview flashcard quality gates
          expect(topic.bugHunt.options).toHaveLength(3);
          expect(topic.bugHunt.answerIndex).toBeGreaterThanOrEqual(0);
          expect(topic.bugHunt.answerIndex).toBeLessThan(3);
          expect(topic.bugHunt.explanation.length).toBeGreaterThan(10);
          expect(topic.flashcard.question.length).toBeGreaterThan(10);
          expect(topic.flashcard.answer.length).toBeGreaterThan(10);
        }
        totalTopics += phase.topics.length;
      }
    }
    expect(totalTopics).toBe(320);
  });

  it("executes all 40 DSA lessons cleanly in isolated JavaScript VM", () => {
    const dsaTrack = ACADEMY_TRACKS.find((t) => t.id === "dsa");
    expect(dsaTrack).toBeDefined();
    for (const phase of dsaTrack!.phases) {
      for (const topic of phase.topics) {
        const logs: string[] = [];
        vm.runInNewContext(topic.simpleExample.code, {
          console: { log: (...a: unknown[]) => logs.push(a.map(String).join(" ")) },
        });
        expect(logs.join(" ").trim().length, `No output for ${topic.title}`).toBeGreaterThan(0);
      }
    }
  });

  it("executes every single SQL track lesson query cleanly in SQL Sandbox", () => {
    const sqlTrack = ACADEMY_TRACKS.find((t) => t.id === "sql");
    expect(sqlTrack).toBeDefined();
    for (const phase of sqlTrack!.phases) {
      for (const topic of phase.topics) {
        const result = executeSandboxSql(topic.simpleExample.code, []);
        expect(result.ok, `SQL failed for "${topic.title}": ${result.error}`).toBe(true);
        const prodResult = executeSandboxSql(topic.realWorldExample.code, []);
        expect(prodResult.ok, `SQL Prod example failed for "${topic.title}": ${prodResult.error}`).toBe(true);
      }
    }
  });
});
