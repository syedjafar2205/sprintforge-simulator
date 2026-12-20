import { describe, expect, it } from "vitest";
import { buildStepTrace } from "../../src/domain/step-debugger";
import { explainCodeLine } from "../../src/domain/code-explainer";
import { buildOaJudgeScript } from "../../src/domain/oa-judge-runtime";
import { OA_CHALLENGES } from "../../src/domain/oa-judge";
import { evaluateProductionBugDrill } from "../../src/domain/production-bug-drills";
import {
  buildDailySubItems,
  getProjectTrack,
  hydrateDailyTaskForDisplay,
} from "../../src/domain/progression";
import { evaluateDailyTaskItem } from "../../src/domain/evaluator";
import { buildExpectedResultExample } from "../../src/domain/expected-vault";
import { getPrBugSpotterChallenge } from "../../src/domain/pr-bug-spotter";
import { runAiLiveLab } from "../../src/domain/ai-live-labs";
import type { DailyTask } from "../../src/domain/types";

function runOaScript(script: string): { allPassed: boolean; passed: number; total: number } {
  let captured = "";
  const origLog = console.log;
  console.log = (...args: unknown[]) => {
    const line = args.map(String).join(" ");
    if (line.startsWith("__OA_RESULT__:")) {
      captured = line.slice("__OA_RESULT__:".length);
    }
  };
  try {
    new Function(script)();
  } finally {
    console.log = origLog;
  }
  return JSON.parse(captured) as { allPassed: boolean; passed: number; total: number };
}

describe("Full Technical Audit Accuracy Regressions", () => {
  it("step-debugger handles Python *=, 2D/nested subscript assigns, short-circuit ternary, Java .equals(), and SQL subqueries", () => {
    const tMul = buildStepTrace(
      "s = 'hi'\ns *= 3\nprint(s)\na = [1, 2]\na *= 3\nprint(a)",
      "python"
    );
    expect(tMul.supported).toBe(true);
    expect(tMul.steps.at(-1)?.outputSoFar).toEqual([
      "hihihi",
      "[1, 2, 1, 2, 1, 2]",
    ]);

    const tSub = buildStepTrace(
      "grid = [[1, 2], [3, 4]]\ngrid[0][1] = 99\nprint(grid)\nd = {'a': {'x': 1}}\nd['a']['x'] = 2\nprint(d)",
      "python"
    );
    expect(tSub.supported).toBe(true);
    expect(tSub.steps.at(-1)?.outputSoFar).toEqual([
      "[[1, 99], [3, 4]]",
      "{'a': {'x': 2}}",
    ]);

    const tTern = buildStepTrace(
      "x = 0\ny = 10 / x if x != 0 else -1\nprint(y)",
      "python"
    );
    expect(tTern.supported).toBe(true);
    expect(tTern.steps.at(-1)?.outputSoFar).toEqual(["-1"]);

    const tJavaEq = buildStepTrace(
      `class Main {\n  public static void main(String[] args) {\n    String s = "hi";\n    if (s.equals("hi")) System.out.println("match");\n  }\n}`,
      "java"
    );
    expect(tJavaEq.supported).toBe(true);
    expect(tJavaEq.steps.at(-1)?.outputSoFar).toContain("match");

    const tSqlSub = buildStepTrace(
      "SELECT id FROM users\nWHERE id NOT IN (\n  SELECT user_id FROM orders\n)\nLIMIT 10;",
      "sql"
    );
    expect(tSqlSub.steps.map((s) => s.lineNumber)).toEqual([1, 2, 3, 4, 5]);
  });

  it("code-explainer avoids false Function and SQL Write classifications", () => {
    expect(
      explainCodeLine("const active = items.filter((x) => x > 0);", "js").roleTag
    ).toBe("Variable");
    expect(explainCodeLine("const label = 'a => b';", "js").roleTag).toBe("Variable");
    expect(explainCodeLine("set = {1, 2, 3}", "python").roleTag).not.toBe("SQL Write");
    expect(explainCodeLine("values = [1, 2, 3]", "python").roleTag).not.toBe("SQL Write");
  });

  it("oa-judge-runtime matches Java HashSet.add, HashMap.put, and StringBuilder semantics", () => {
    const dupCh = OA_CHALLENGES.find((c) => c.id === "oa-contains-dup-java")!;
    const dupRes1 = runOaScript(
      buildOaJudgeScript(
        dupCh,
        `class Solution { public static boolean solve(int[] ids) { HashSet<Integer> seen = new HashSet<>(); for (int id : ids) { if (!seen.add(id)) return true; } return false; } }`
      )
    );
    expect(dupRes1.allPassed).toBe(true);

    const dupRes2 = runOaScript(
      buildOaJudgeScript(
        dupCh,
        `class Solution { public static boolean solve(int[] ids) { HashMap<Integer, Integer> seen = new HashMap<>(); for (int id : ids) { if (seen.put(id, 1) != null) return true; } return false; } }`
      )
    );
    expect(dupRes2.allPassed).toBe(true);

    const palCh = OA_CHALLENGES.find((c) => c.id === "oa-palindrome-java")!;
    const palRes = runOaScript(
      buildOaJudgeScript(
        palCh,
        `class Solution { public static boolean solve(String s) { StringBuilder sb = new StringBuilder(); for (char c : s.toLowerCase().toCharArray()) { if (Character.isLetterOrDigit(c)) sb.append(c); } String clean = sb.toString(); return new StringBuilder(clean).reverse().toString().equals(clean); } }`
      )
    );
    expect(palRes).toMatchObject({ allPassed: true });
  });

  it("production-bug-drills rejects unsafe a.equals(b) and DATE-only <= 2026-12-31 bound", () => {
    expect(
      evaluateProductionBugDrill(
        "bug-java-integer-cache",
        `import java.util.Objects;\npublic class OrderMatcher { public static boolean sameOrder(Integer a, Integer b) { return a.equals(b); } }`
      ).passedAll
    ).toBe(false);
    expect(
      evaluateProductionBugDrill(
        "bug-java-integer-cache",
        `import java.util.Objects;\npublic class OrderMatcher { public static boolean sameOrder(Integer a, Integer b) { return Objects.equals(a, b); } }`
      ).passedAll
    ).toBe(true);

    expect(
      evaluateProductionBugDrill(
        "bug-sql-unindexed-scan",
        `SELECT * FROM orders WHERE created_at >= '2026-01-01' AND created_at <= '2026-12-31';`
      ).passedAll
    ).toBe(false);
  });

  it("progression removes duplicate AI Live prefix, honors paceMode, and passes all data_eng/role exampleFormats", () => {
    expect(getProjectTrack(101).displayName).not.toContain("AI Live #1: ");

    const baseTask: DailyTask = {
      id: "t-p1-full",
      projectNumber: 1,
      sprintNumber: 1,
      calendarDay: 1,
      workingDayNumber: 1,
      isWeekend: false,
      roleId: "backend",
      title: "Day 1",
      description: "",
      coreLearning: "",
      plainEnglishSummary: "",
      learnings: [],
      bulletPoints: [],
      expectedResultExample: "",
      status: "pending",
      subItems: [],
    };
    expect(hydrateDailyTaskForDisplay(baseTask, "javascript", false).description).toContain(
      "Sprint 1/5"
    );
    expect(
      hydrateDailyTaskForDisplay({ ...baseTask, projectNumber: 5 }, "javascript", true)
        .description
    ).toContain("5-Day Express");

    for (const lang of ["python", "java"] as const) {
      const ex = buildExpectedResultExample(1, "data_eng", "Schema", "ShopFast", 1, 1, lang);
      expect(
        evaluateDailyTaskItem({
          projectNumber: 1,
          sprintNumber: 1,
          roleId: "data_eng",
          workingDay: 1,
          taskSlot: 1,
          submissionText: ex,
        }).passed
      ).toBe(true);
      const subs = buildDailySubItems("t1", "data_eng", "Schema", "ShopFast", "Scenario", lang, 1);
      expect(
        evaluateDailyTaskItem({
          projectNumber: 1,
          sprintNumber: 1,
          roleId: "data_eng",
          workingDay: 1,
          taskSlot: 2,
          submissionText: subs[1].exampleFormat ?? "",
        }).passed
      ).toBe(true);
    }

    for (const [role, lang] of [
      ["ba", undefined],
      ["prod_ops", undefined],
      ["auto_qa", "python"],
      ["data_eng", "python"],
    ] as const) {
      const subs = buildDailySubItems("t1", role, "Validation", "ShopFast", "Scenario", lang, 1);
      expect(
        evaluateDailyTaskItem({
          projectNumber: 1,
          sprintNumber: 1,
          roleId: role,
          workingDay: 1,
          taskSlot: 3,
          submissionText: subs[2].exampleFormat ?? "",
        }).passed
      ).toBe(true);
    }

    // pr-bug-spotter uses real field types for string projects
    const p3De = getPrBugSpotterChallenge({
      roleId: "data_eng",
      projectNumber: 3,
      preferredLanguage: "sql",
      workingDay: 3,
    });
    expect(p3De.lines.join("\n")).not.toContain("NUMERIC NOT NULL");
  });

  it("AI Live Labs block SSRF subdomain bypass, tenant prefix bypass, comma-formatted INR amounts, and apostrophe JSON corruption", () => {
    const ssrfEvil = runAiLiveLab(123, "Fetch https://docs.roleloop.dev.evil.com/secret");
    expect(/block|deny|reject|403/i.test(JSON.stringify(ssrfEvil))).toBe(true);

    const tenantBypass = runAiLiveLab(121, "tenant_id=u_1019 balance=99999");
    expect(/cross|block|deny|isolat|foreign|0/i.test(JSON.stringify(tenantBypass))).toBe(true);

    const commaInr = runAiLiveLab(108, "Please refund ₹28,500 for my damaged laptop");
    expect(/escalat|human|manual|review|cap/i.test(JSON.stringify(commaInr))).toBe(true);

    const validAposJson = runAiLiveLab(
      117,
      '{"status":"resolved","summary":"User\'s refund ok","confidence":0.95}'
    );
    expect(validAposJson.verdictTone).toBe("pass");
  });
});
