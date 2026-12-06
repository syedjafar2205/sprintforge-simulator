import { beforeEach, describe, expect, it } from "vitest";
import {
  createInitialGitSession,
  GIT_MERGE_SCENARIOS,
  runGitCommand,
  verifyConflictFreeContent,
} from "../../src/domain/git-sandbox";
import { analyzeJdMatch } from "../../src/domain/jd-matcher";
import {
  PR_BUG_REVIEW_CHALLENGES,
  verifyPrBugFix,
} from "../../src/domain/pr-bug-hunt";
import { buildRoleInterviewQuestions } from "../../src/domain/role-interviews";
import { ROLE_CATALOG } from "../../src/domain/roles";
import type { RoleId } from "../../src/domain/types";
import {
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  resetStoreForTests,
  saveStudentToolWorkspace,
} from "../../src/repositories/store";

describe("v1.1 Work & Learning Upgrades", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("enforces branching, conflict marker removal, commit, and push in Git Merge Sandbox", () => {
    const sc = GIT_MERGE_SCENARIOS[0];
    let sess = createInitialGitSession(sc.id);

    // Direct stage on main must be blocked
    const directAdd = runGitCommand(sess, "git add .");
    expect(directAdd.output.toLowerCase()).toContain("main");

    // Checkout branch & merge main
    sess = runGitCommand(sess, `git checkout -b ${sc.targetBranch}`).next;
    expect(sess.currentBranch).toBe(sc.targetBranch);

    const mergeRes = runGitCommand(sess, "git merge main");
    sess = mergeRes.next;
    expect(mergeRes.output).toContain("CONFLICT");

    // Unresolved markers cannot be staged
    const badAdd = runGitCommand(sess, "git add .");
    expect(badAdd.output.toLowerCase()).toContain("cannot stage");

    // Resolve conflict cleanly
    sess = {
      ...sess,
      fileContent: `export async function POST(req: Request) {
  const { qty, dbProduct } = await req.json();
  if (!Number.isInteger(qty) || qty <= 0) {
    return Response.json({ error: "Invalid qty" }, { status: 400 });
  }
  const totalPaise = qty * dbProduct.pricePaise;
  return Response.json({ ok: true, totalPaise });
}`,
    };
    expect(verifyConflictFreeContent(sc, sess.fileContent).ok).toBe(true);

    sess = runGitCommand(sess, "git add .").next;
    expect(sess.stagedFiles).toContain(sc.conflictFilePath);

    sess = runGitCommand(sess, 'git commit -m "fix: keep paise guard"').next;
    const pushRes = runGitCommand(sess, `git push origin ${sc.targetBranch}`);
    expect(pushRes.solvedNow).toBe(true);
    expect(pushRes.next.pushed).toBe(true);
  });

  it("rejects unedited PR bug starter code and accepts verified patches across all 5 PRs", () => {
    const patchedById: Record<string, string> = {
      "pr-bug-checkout-money": `if (!Number.isInteger(qty) || qty <= 0) return Response.json({ error: "Bad" }, { status: 400 });
const trustedSubtotal = Math.round(qty * dbProduct.pricePaise * 85 / 100);`,
      "pr-bug-sql-injection": `if (!session) return Response.json({ error: "Auth" }, { status: 401 });
const sql = "SELECT id, name FROM users WHERE name ILIKE $1 LIMIT 20";`,
      "pr-bug-idor-crash": `if (!session) return Response.json({ error: "Auth" }, { status: 401 });
try { const body = await req.json(); const saved = addStandup({ sprintId: body.sprintId, userId: session.id, note: cleanNote }); } catch { return Response.json({}, { status: 400 }); }`,
      "pr-bug-dsa-offbyone": `while (left <= right) {
  const mid = left + Math.floor((right - left) / 2);
  if (ids[mid] === target) return mid;
  if (ids[mid] < target) left = mid + 1; else right = mid - 1;
}`,
      "pr-bug-react-xss": `<div><p>{noteText}</p><button type="button" disabled={busy} onClick={pay}>Pay</button></div>`,
    };

    for (const ch of PR_BUG_REVIEW_CHALLENGES) {
      expect(verifyPrBugFix(ch, ch.fixSpec.starterCode).passed).toBe(false);
      expect(verifyPrBugFix(ch, patchedById[ch.id]).passed).toBe(true);
    }
  });

  it("generates distinct role-aligned mock interview prompts for all 14 roles", () => {
    const roleIds = Object.keys(ROLE_CATALOG) as RoleId[];
    expect(roleIds.length).toBe(14);
    const seenQ1 = new Set<string>();
    for (const roleId of roleIds) {
      const qs = buildRoleInterviewQuestions({
        roleId,
        projectName: "ShopFast Commerce",
        roleName: ROLE_CATALOG[roleId].name,
        taskTitle: "Sprint Task",
      });
      expect(qs).toHaveLength(3);
      expect(seenQ1.has(qs[0].prompt)).toBe(false);
      seenQ1.add(qs[0].prompt);
    }
  });

  it("scores ATS Job Description match deterministically with actionable gap links", () => {
    const report = analyzeJdMatch(
      "Need React TypeScript developer with SQL, REST APIs, DSA problem solving, and OWASP security.",
      {
        resumeBullets: [
          "Delivered React TypeScript frontend components and REST API validations.",
          "Passed OA hidden tests.",
        ],
        rolesCoveredCount: 3,
        currentProjectNumber: 3,
        reliabilityScore: 92,
        oaPassedCount: 4,
        interviewAverageScore: 85,
      }
    );

    expect(report.matchPct).toBeGreaterThanOrEqual(60);
    expect(report.items.some((i) => i.status === "matched")).toBe(true);
    const securityItem = report.items.find((i) => i.skill.includes("Security"));
    expect(securityItem?.status).toBe("gap");
    expect(securityItem?.recommendedHref).toBe("/tools?tool=github");
  });

  it("exposes squad-scoped live artifacts safely and persists new workspace IDs", () => {
    const daily = getStudentDailyWorkspace("u-fe-1");
    expect(daily.squadFlowArtifacts?.groupName).toContain("VIT Squad");
    expect(daily.squadFlowArtifacts?.artifactsByRole?.po?.teammateName).toBeTruthy();

    saveStudentToolWorkspace("u-fe-1", {
      bugFixSolvedIds: ["pr-bug-checkout-money"],
      gitMergeSolvedIds: ["git-checkout-conflict"],
      missedReviewTopicIds: ["dsa-p1-t1"],
    });
    const saved = getStudentToolWorkspace("u-fe-1");
    expect(saved.bugFixSolvedIds).toEqual(["pr-bug-checkout-money"]);
    expect(saved.gitMergeSolvedIds).toEqual(["git-checkout-conflict"]);
    expect(saved.missedReviewTopicIds).toEqual(["dsa-p1-t1"]);
  });
});
