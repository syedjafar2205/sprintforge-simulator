import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TARGET_ROLE_PACKS,
  buildDailyStudyPlan,
  buildEverydaySimpleExplanation,
  buildLessonAudioScript,
  normalizeForSpeech,
  pickBestClearVoice,
  pickLocalFallbackVoice,
  removeLessonBookmark,
  splitSpeechSentences,
  translateExecutionError,
  upsertLessonBookmark,
  type LessonBookmarkNote,
} from "../../src/domain/student-cockpit";
import { buildLessonMultiExamples } from "../../src/domain/deep-teaching";

const ROOT = process.cwd();

describe("Batch A Zero-Cost Student Cockpit (Daily Plan, Audio, Notes, Flashcards & Error Translator)", () => {
  it("builds a focused 45-minute daily checklist across all 5 target role packs", () => {
    expect(TARGET_ROLE_PACKS).toHaveLength(5);

    const planNoDue = buildDailyStudyPlan({ packId: "product_sde", dueReviewCount: 0 });
    expect(planNoDue.totalMinutes).toBe(45);
    expect(planNoDue.tasks).toHaveLength(4);
    expect(planNoDue.pack.id).toBe("product_sde");
    expect(planNoDue.tasks[1]?.href).toBe("/challenges?tab=notebook");

    const planWithDue = buildDailyStudyPlan({ packId: "data_ai", dueReviewCount: 4 });
    expect(planWithDue.tasks[1]?.label).toContain("4 Due Flashcards");
    expect(planWithDue.tasks[2]?.label).toContain("PYTHON");
  });

  it("manages lesson bookmark cheat notes cleanly with dedupe and deletion", () => {
    let items: LessonBookmarkNote[] = [];
    items = upsertLessonBookmark(items, {
      id: "lesson_sql_where",
      trackId: "sql",
      title: "WHERE Filtering",
      note: "Filter before GROUP BY",
      everydayTip: "Filter rows in SQL first.",
    });
    expect(items).toHaveLength(1);

    items = upsertLessonBookmark(items, {
      id: "lesson_sql_where",
      trackId: "sql",
      title: "WHERE Filtering",
      note: "Use WHERE before LIMIT",
      everydayTip: "Filter rows in SQL first.",
    });
    expect(items).toHaveLength(1);
    expect(items[0]?.note).toBe("Use WHERE before LIMIT");

    items = removeLessonBookmark(items, "lesson_sql_where");
    expect(items).toHaveLength(0);
  });

  it("builds jargon-free everyday analogies & clean speech narration scripts at $0 cost", () => {
    const sqlEveryday = buildEverydaySimpleExplanation({
      title: "Filtering Rows with WHERE",
      trackId: "sql",
      whatIsIt: "Filters table rows matching a condition.",
      whyTeamsUseIt: "Reduces network payload.",
    });
    expect(sqlEveryday.headline).toContain("Hostel");
    expect(sqlEveryday.dailyRule.length).toBeGreaterThan(10);

    const apiEveryday = buildEverydaySimpleExplanation({
      title: "Idempotent Checkout Route",
      trackId: "backend",
      whatIsIt: "Prevents duplicate charges on retry.",
      whyTeamsUseIt: "Keeps billing safe.",
    });
    expect(apiEveryday.headline).toContain("Ticket Counter");

    const script = buildLessonAudioScript({
      title: "Binary Search",
      whatIsIt: "`Halves` sorted range every step.",
      whyTeamsUseIt: "Finds items in `O(log n)`.",
      realLifePicture: "Opening a dictionary at the middle page.",
      commonMistake: "Applying binary search on an unsorted array.",
    });
    expect(script).not.toContain("`");
    expect(script).toContain("Binary Search");
    expect(script).toContain("common mistake");
  });

  it("translates cryptic Python, Java, JS, and SQL execution errors into Socratic line hints", () => {
    const pyIndent = translateExecutionError({
      lang: "python",
      errorText: "IndentationError: expected an indented block on line 4",
    });
    expect(pyIndent.errorType).toContain("Indentation");
    expect(pyIndent.lineHint).toBe(4);

    const pyIdx = translateExecutionError({
      lang: "python",
      errorText: "IndexError: list index out of range at line 7",
    });
    expect(pyIdx.errorType).toContain("Out of Bounds");
    expect(pyIdx.socraticHint).toContain("len");

    const javaNull = translateExecutionError({
      lang: "java",
      errorText: "Exception in Main.java:12 NullPointerException",
    });
    expect(javaNull.errorType).toContain("Null");
    expect(javaNull.lineHint).toBe(12);

    const sqlErr = translateExecutionError({
      lang: "sql",
      errorText: "Error: no such column: user_email",
    });
    expect(sqlErr.errorType).toContain("SQL");
  });

  it("keeps sidebar nav uncluttered and wires Batch A cleanly across Learn, Coding Arena & My Work IDE", () => {
    const explainSrc = fs.readFileSync(
      path.join(ROOT, "src/components/learn/engines/BeginnerExplainCard.tsx"),
      "utf8"
    );
    const learnShellSrc = fs.readFileSync(
      path.join(ROOT, "src/components/learn/VisualStudioShell.tsx"),
      "utf8"
    );
    const arenaSrc = fs.readFileSync(
      path.join(ROOT, "src/components/challenges/CodingArena.tsx"),
      "utf8"
    );
    const ideSrc = fs.readFileSync(
      path.join(ROOT, "src/components/workspace/MiniIdePanel.tsx"),
      "utf8"
    );

    expect(explainSrc).toContain("Everyday Mode");
    expect(explainSrc).toContain("speechSynthesis");
    expect(explainSrc).toContain("voiceschanged");
    expect(explainSrc).toContain("activeUtterancesRef");
    expect(explainSrc).toContain("pickBestClearVoice");
    expect(explainSrc).toContain("spokenMistake");
    expect(explainSrc).toContain("Personal Cheat Note");
    expect(learnShellSrc).toContain("RoadmapPickerModal");
    expect(learnShellSrc).toContain("STUDY_PROFILE_UPDATED_EVENT");
    expect(arenaSrc).toContain("Mistake Notebook");
    expect(arenaSrc).toContain("translateExecutionError");
    expect(ideSrc).toContain("translateExecutionError");
  });

  it("prioritizes clear Indian English voices over laggy remote US/UK Chrome voices and compact robots", () => {
    const winChromeVoices = [
      { name: "Google US English", lang: "en-US", localService: false },
      { name: "Google UK English Female", lang: "en-GB", localService: false },
      { name: "Microsoft David Desktop - English (United States)", lang: "en-US", localService: true },
      { name: "Microsoft Heera - English (India)", lang: "en-IN", localService: true },
      { name: "Google हिन्दी", lang: "hi-IN", localService: false },
    ];
    expect(pickBestClearVoice(winChromeVoices)?.name).toBe("Microsoft Heera - English (India)");

    const edgeVoices = [
      ...winChromeVoices,
      { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN", localService: false },
    ];
    expect(pickBestClearVoice(edgeVoices)?.name).toBe(
      "Microsoft Neerja Online (Natural) - English (India)"
    );
    expect(pickLocalFallbackVoice(edgeVoices)?.name).toBe("Microsoft Heera - English (India)");

    const androidVoices = [
      { name: "English India network", lang: "en_IN", localService: false },
      { name: "en-in-x-enc-local", lang: "en_IN", localService: true },
    ];
    expect(pickBestClearVoice(androidVoices)?.name).toBe("en-in-x-enc-local");

    const appleVoices = [
      { name: "Rishi (Compact)", lang: "en-IN", localService: true },
      { name: "Rishi (Enhanced)", lang: "en-IN", localService: true },
      { name: "Samantha", lang: "en-US", localService: true },
    ];
    expect(pickBestClearVoice(appleVoices)?.name).toBe("Rishi (Enhanced)");
  });

  it("normalizes routes, acronyms, SQL tokens, and splits smooth non-hanging chunks", () => {
    const spoken = normalizeForSpeech(
      "Deploy /api/health with CI/CD & SQL `O(1)` (~1ms, Rs. 199) where user_id = NULL."
    );
    expect(spoken).not.toContain("or api or health");
    expect(spoken).not.toContain(", .");
    expect(spoken).toContain("A P I health");
    expect(spoken).toContain("C I C D");
    expect(spoken).toContain("S Q L");
    expect(spoken).toContain("constant time");
    expect(spoken).toContain("around 1 millisecond");
    expect(spoken).toContain("199 rupees");
    expect(spoken).toContain("user id equals NULL");

    const examples = buildLessonMultiExamples(
      "setTimeout(() => log('A'), 0); Promise.resolve().then(() => log('B'));",
      undefined,
      "JS Event Loop & Microtasks",
      "js_react"
    );
    expect(examples.spokenMistake).not.toContain("setTimeout(");
    expect(examples.spokenMistake.length).toBeGreaterThan(20);

    const script = buildLessonAudioScript({
      title: "Two Sum Order Pair",
      whatIsIt: examples.whatIsIt,
      whyTeamsUseIt: examples.whyTeamsUseIt,
      realLifePicture: examples.analogy,
      commonMistake: examples.spokenMistake,
    });
    const chunks = splitSpeechSentences(script, 155);
    expect(chunks.length).toBeGreaterThanOrEqual(4);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(155);
      expect(chunk).not.toBe("What is this?");
      expect(chunk).not.toBe("Real life picture.");
    }
  });
});
