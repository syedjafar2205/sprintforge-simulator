import vm from "vm";
import { describe, expect, it } from "vitest";
import {
  ACADEMY_TRACK_META,
  TOTAL_ACADEMY_TOPICS,
  loadAcademyTrack,
} from "../../src/domain/academy-catalog";
import { ACADEMY_TRACKS } from "../../src/domain/academy";
import { buildPhaseCheckQuestions } from "../../src/domain/academy-types";
import { PR_BUG_REVIEW_CHALLENGES } from "../../src/domain/pr-bug-hunt";
import { executeSandboxSql } from "../../src/domain/sql-sandbox";

describe("15-Phase Zero-to-Hero Academy Syllabus", () => {
  it("covers all 10 tracks including DSA, System Design & DevOps with 15 phases and 60 topics each (600 total)", async () => {
    expect(ACADEMY_TRACKS).toHaveLength(10);
    expect(ACADEMY_TRACK_META).toHaveLength(10);
    expect(TOTAL_ACADEMY_TOPICS).toBe(600);
    const lazyJava = await loadAcademyTrack("java");
    expect(lazyJava.phases).toHaveLength(15);
    let totalTopics = 0;
    const seenIds = new Set<string>();

    for (const track of ACADEMY_TRACKS) {
      expect(track.phases).toHaveLength(15);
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
    expect(totalTopics).toBe(600);
  });

  it("executes all 60 DSA, 60 System Design & 60 DevOps lessons cleanly in isolated JavaScript VM", () => {
    for (const tid of ["dsa", "sysdesign", "devops"] as const) {
      const targetTrack = ACADEMY_TRACKS.find((t) => t.id === tid);
      expect(targetTrack).toBeDefined();
      for (const phase of targetTrack!.phases) {
        for (const topic of phase.topics) {
          const logs: string[] = [];
          vm.runInNewContext(topic.simpleExample.code, {
            console: { log: (...a: unknown[]) => logs.push(a.map(String).join(" ")) },
          });
          expect(
            logs.join(" ").trim().length,
            `No output for ${tid} -> ${topic.title}`
          ).toBeGreaterThan(0);
        }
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

  it("generates 2 distinct valid mastery check questions for all 150 Academy phases", () => {
    let phaseCount = 0;
    for (const track of ACADEMY_TRACKS) {
      for (const phase of track.phases) {
        const qs = buildPhaseCheckQuestions(track.id, phase);
        expect(qs).toHaveLength(2);
        for (const q of qs) {
          expect(q.options).toHaveLength(3);
          expect(q.answerIndex).toBeGreaterThanOrEqual(0);
          expect(q.answerIndex).toBeLessThan(3);
          expect(q.explanation.length).toBeGreaterThan(10);
        }
        phaseCount += 1;
      }
    }
    expect(phaseCount).toBe(150);
  });

  it("provides valid Find-2-Bugs PR Code Review challenges with explanations", () => {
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
