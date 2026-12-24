import { describe, expect, it } from "vitest";
import {
  INITIAL_GIT_DAG,
  computeSoftmax,
  gitDagStep,
} from "../../src/components/learn/engines/DomainMiniVisualizers";
import { buildZeroKnowledgeLessonPack } from "../../src/domain/deep-teaching";

describe("Phase 2 domain mini visualizers", () => {
  it("computes normalized softmax probabilities and sharpens at lower temperature", () => {
    const low = computeSoftmax([2.3, 1.9, 1.1, 0.5], 0.2);
    const high = computeSoftmax([2.3, 1.9, 1.1, 0.5], 1.8);
    expect(low.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(high.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(low[0]).toBeGreaterThan(high[0]);
    expect(computeSoftmax([], 1)).toEqual([]);
  });

  it("handles Git DAG branch, commit, merge, and reset cleanly", () => {
    const branched = gitDagStep(INITIAL_GIT_DAG, "branch_feat");
    expect(branched.activeBranch).toBe("feat");
    expect(branched.hasFeat).toBe(true);

    const committed = gitDagStep(branched, "commit");
    expect(committed.commits.length).toBe(3);
    expect(committed.featHead).toBe(2);

    const merged = gitDagStep(committed, "merge");
    expect(merged.activeBranch).toBe("main");
    expect(merged.hasFeat).toBe(false);
    expect(merged.commits[3].branch).toBe("merge");
    expect(merged.commits[3].parents).toEqual([1, 2]);

    const reset = gitDagStep(merged, "reset");
    expect(reset).toEqual(INITIAL_GIT_DAG);
  });

  it("does not misclassify plain SELECT FROM SQL prose containing 'and' as a WHERE lesson", () => {
    const guide = buildZeroKnowledgeLessonPack(
      "1. Your App Asks the Database Using One Clear Sentence and gets back neat rows for the screen. SELECT id, title, price, stock FROM products;",
      "How apps talk to databases",
      undefined,
      "sql",
      "SELECT id, title, price, stock FROM products;"
    );
    expect(guide.tryCases[0]?.explanation).not.toMatch(/WHERE filters unwanted rows/i);
    expect(guide.tryCases[2]?.sampleInput).not.toMatch(/WHERE branch = CSE/i);
  });
});
