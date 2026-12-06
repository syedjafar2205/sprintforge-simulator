import { describe, expect, it } from "vitest";
import {
  evaluateDailyTaskItem,
  evaluateSubmission,
} from "../../src/domain/evaluator";
import type { RoleId, Story, Subtask } from "../../src/domain/types";

function makeStory(storyKey = "SHOP-101"): Story {
  return {
    id: "story-1",
    sprintId: "sp-1",
    storyKey,
    title: "Product Catalog Grid & Stock Badge",
    description: "Customers need a responsive product grid with stock badges.",
    acceptanceCriteria: ["Renders product cards", "Disables Add when stock === 0"],
    status: "in_sprint",
    priority: "P0",
  };
}

function makeSubtask(roleId: RoleId): Subtask {
  return {
    id: `sub-${roleId}`,
    storyId: "story-1",
    roleId,
    title: `Task for ${roleId}`,
    assigneeId: "u-1",
    status: "in_progress",
    isFallbackSimulated: false,
    reworkCount: 0,
    ciStatus: roleId === "frontend" || roleId === "backend" || roleId === "auto_qa" ? "pending" : "not_required",
  };
}

describe("Hidden expected-result evaluation engine", () => {
  it("rejects vague PO submission with specific errors and suggestions", () => {
    const res = evaluateSubmission(
      makeSubtask("po"),
      makeStory(),
      "shopfast",
      1,
      { notes: "looks good" }
    );
    expect(res.passed).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
    expect(res.suggestions.length).toBeGreaterThan(0);
    // Never leaks raw expected spec object
    expect((res as unknown as Record<string, unknown>).expectedSpec).toBeUndefined();
  });

  it("accepts complete submissions across all 14 MNC roles", () => {
    const validPayloads: Record<RoleId, Record<string, unknown>> = {
      ba: {
        notes:
          "Stakeholder BRD defines business rule for discount scope and actor permissions.",
      },
      po: {
        notes:
          "Given stock === 0, when user views card, then show Out of Stock badge and handle empty/error state.",
      },
      ui_ux: {
        notes:
          "Mobile 360px wireframe includes loading skeleton, empty state, and error contrast.",
      },
      designer: {
        notes:
          "GET /api/products returns 200 OK with { id, price, stock } and 400 on invalid query params.",
      },
      scrum_master: {
        notes:
          "Sprint 1 daily standup completed, blocker on API schema resolved, zero carryover risk.",
      },
      frontend: {
        prUrl: "https://github.com/roleloop-templates/shopfast/pull/12",
        notes:
          "Built ProductGrid with loading skeleton, disabled button on 0 stock, and error fallback.",
      },
      backend: {
        prUrl: "https://github.com/roleloop-templates/shopfast/pull/13",
        notes:
          "Implemented GET /api/products with input validation (400), indexed query, and DB stock check.",
      },
      data_eng: {
        notes:
          "SQL migration adds products table with foreign key and index for category query.",
      },
      security: {
        notes:
          "OWASP audit verified RBAC auth checks, XSS sanitization, PII masking, and rate limits.",
      },
      manual_qa: {
        notes:
          "Executed boundary test with stock=0, slow 3G throttling, and invalid filter: expected error shown, actual matched.",
      },
      auto_qa: {
        prUrl: "https://github.com/roleloop-templates/shopfast/pull/14",
        notes:
          "Added Playwright spec with expect assertions for catalog grid and 0-stock negative case.",
      },
      test_lead: {
        notes:
          "Verified manual + automation regression suite passed with zero P0/P1 bugs; QA sign-off approved.",
      },
      devops: {
        notes:
          "CI/CD pipeline build green, staging env deployed, and rollback script verified.",
      },
      prod_ops: {
        notes:
          "Build green, healthcheck 200 OK on staging, post-prod logs show zero 5xx errors.",
      },
    };

    const story = makeStory();
    for (const roleId of Object.keys(validPayloads) as RoleId[]) {
      const isPrRole =
        roleId === "frontend" || roleId === "backend" || roleId === "auto_qa";
      const res = evaluateSubmission(
        makeSubtask(roleId),
        story,
        "fintrack",
        42,
        validPayloads[roleId],
        isPrRole ? "passed" : "not_required"
      );
      expect(res.passed).toBe(true);
      expect(res.errors).toHaveLength(0);
    }
  });

  it("rejects Dev PR submission when PR URL is invalid or CI failed", () => {
    const res = evaluateSubmission(
      makeSubtask("frontend"),
      makeStory(),
      "shopfast",
      1,
      { prUrl: "not-a-github-pr", notes: "done" },
      "failed"
    );
    expect(res.passed).toBe(false);
    expect(res.errors.some((e) => /pull request/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /ci/i.test(e))).toBe(true);
  });

  it("evaluates code, SQL query, test cases, and STAR notes against hidden expected vault", () => {
    // Weak SQL fails with explanation + hint
    const badSql = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "data_eng",
      workingDay: 1,
      taskSlot: 1,
      submissionText: "done table",
    });
    expect(badSql.passed).toBe(false);
    expect(badSql.suggestions.some((s) => /sql/i.test(s))).toBe(true);

    // Valid SQL passes
    const goodSql = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "data_eng",
      workingDay: 1,
      taskSlot: 1,
      submissionText:
        "CREATE TABLE products (id UUID PRIMARY KEY, category TEXT NOT NULL);\nCREATE INDEX idx_cat ON products(category);",
    });
    expect(goodSql.passed).toBe(true);

    // Valid Backend code passes
    const goodCode = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "backend",
      workingDay: 1,
      taskSlot: 1,
      submissionText:
        "export async function GET(req: Request) { if (!req) return Response.json({ error: 'bad' }, { status: 400 }); return Response.json({ ok: true }); }",
    });
    expect(goodCode.passed).toBe(true);

    // Valid STAR note passes
    const goodStar = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "backend",
      workingDay: 1,
      taskSlot: 4,
      submissionText:
        "Situation: Checkout failed on 0 stock. Action: Added validation guard. Result: Zero double-charges.",
    });
    expect(goodStar.passed).toBe(true);
  });

  it("rejects repeated-character nonsense and accepts semantic natural-English paraphrases", () => {
    const junk = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "po",
      workingDay: 1,
      taskSlot: 1,
      submissionText: "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
    });
    expect(junk.passed).toBe(false);
    expect(junk.errors.some((e) => /meaningful|repeated/i.test(e))).toBe(true);

    // Different words conveying the same PO goal + user scenario + expected verification
    const semanticParaphrase = evaluateDailyTaskItem({
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "po",
      workingDay: 1,
      taskSlot: 1,
      submissionText:
        "A shopper needs clear filter rules so empty search criteria shows a clean validation state, and matching catalog products appear with confirmation.",
    });
    expect(semanticParaphrase.passed).toBe(true);
  });
});
