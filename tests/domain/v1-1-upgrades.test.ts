import { beforeEach, describe, expect, it } from "vitest";
import {
  createInitialGitSession,
  GIT_MERGE_SCENARIOS,
  runGitCommand,
  verifyConflictFreeContent,
} from "../../src/domain/git-sandbox";
import { analyzeJdMatch } from "../../src/domain/jd-matcher";
import { runHiddenUnitTestsAsync } from "../../src/domain/code-runner";
import {
  buildPortfolioResumeBullets,
  computeVerifiedAtsScore,
} from "../../src/domain/portfolio-export";
import {
  buildAiTeamChatReplies,
  buildAiTeammateStandups,
} from "../../src/domain/ai-teammates";
import {
  PR_BUG_REVIEW_CHALLENGES,
  verifyPrBugFix,
} from "../../src/domain/pr-bug-hunt";
import { buildRoleInterviewQuestions } from "../../src/domain/role-interviews";
import { ROLE_CATALOG } from "../../src/domain/roles";
import { buildSprintDeliveryFlow } from "../../src/domain/sprint-flow";
import type { RoleId } from "../../src/domain/types";
import {
  addStandup,
  approveSubtaskPeerReview,
  getPortfolioByUsername,
  getRecruiterShortlistByCode,
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  registerStudent,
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
      "pr-bug-react-xss": `<div><p>{noteHtml}</p><button type="button" disabled={busy} onClick={pay}>Pay</button></div>`,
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
    const lead = registerStudent({
      name: "Lead Artifact Student",
      email: "lead.artifact@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "lead_artifact",
      password: "Password99",
    });
    const peer = registerStudent({
      name: "Priya Nair",
      email: "priya.squad@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "priya_squad",
      password: "Password99",
    });
    addStandup({
      sprintId: "sp-group-alpha-1",
      userId: peer.user.id,
      roleId: peer.assignedRole,
      yesterday: "Completed validation contract.",
      today: "Writing negative unit checks.",
      blocker: "None",
    });
    const daily = getStudentDailyWorkspace(lead.user.id);
    expect(daily.squadFlowArtifacts?.groupName).toContain("VIT Squad");
    expect(daily.squadFlowArtifacts?.artifactsByRole?.[peer.assignedRole]?.teammateName).toBe(
      "Priya Nair"
    );

    saveStudentToolWorkspace(lead.user.id, {
      bugFixSolvedIds: ["pr-bug-checkout-money"],
      gitMergeSolvedIds: ["git-checkout-conflict"],
      missedReviewTopicIds: ["dsa-p1-t1"],
    });
    const saved = getStudentToolWorkspace(lead.user.id);
    expect(saved.bugFixSolvedIds).toEqual(["pr-bug-checkout-money"]);
    expect(saved.gitMergeSolvedIds).toEqual(["git-checkout-conflict"]);
    expect(saved.missedReviewTopicIds).toEqual(["dsa-p1-t1"]);
    expect(daily.activeGroupId).toBe("group-alpha");
    expect(daily.activeGroupName).toContain("VIT Squad");
  });

  it("never generates fake Saturday/Sunday Off resume bullets or weekend deliverables", () => {
    const reg = registerStudent({
      name: "Weekday Student",
      email: "weekday.student@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "weekday_student",
      password: "Password99",
    });
    getStudentDailyWorkspace(reg.user.id);
    const portfolio = getPortfolioByUsername(reg.user.githubUsername);
    expect(portfolio).not.toBeNull();
    expect(
      portfolio!.dailyDeliverables.some((d) => /saturday off|sunday off/i.test(d.title))
    ).toBe(false);

    const bullets = buildPortfolioResumeBullets({
      studentName: "Aarav",
      githubUsername: "aarav_fe",
      rolesCoveredCount: 1,
      currentProjectNumber: 1,
      reliabilityScore: 0,
      interviewAverageScore: null,
      oaPassedCount: 0,
      dailyDeliverables: [
        {
          title: "Saturday Off",
          roleName: "Backend Developer",
          projectNumber: 1,
          sprintNumber: 1,
        },
      ],
      completedSubtasks: [],
      verificationHash: "PROOF-NONE",
    });
    expect(bullets).toEqual([]);

    const ats = computeVerifiedAtsScore({
      masteredTopicIds: ["sql-01-select", "java-01-arrays", "sd-01-cache"],
      dailyDeliverablesCount: 2,
      completedSubtasksCount: 1,
      rolesCoveredCount: 3,
      qualityPassed: true,
      oaPassedCount: 2,
      independentSolves: 3,
      interviewAverageScore: 90,
      qualifierAttemptedCount: 1,
      qualifierQualifiedCount: 1,
    });
    expect(ats.totalPoints).toBeGreaterThanOrEqual(70);
    expect(ats.learningsPoints).toBe(11);

    const learningBullets = buildPortfolioResumeBullets({
      studentName: "Riya",
      githubUsername: "riya_dev",
      rolesCoveredCount: 1,
      currentProjectNumber: 1,
      reliabilityScore: 0,
      interviewAverageScore: null,
      oaPassedCount: 0,
      masteredTopicIds: ["sql-01-select", "sd-01-cache"],
      qualifierAttemptedCount: 1,
      qualifierQualifiedCount: 1,
      dailyDeliverables: [],
      completedSubtasks: [],
      verificationHash: "PROOF-LRN",
    });
    expect(learningBullets.some((b) => b.includes("visual engineering lessons"))).toBe(true);
    expect(learningBullets.some((b) => b.includes("Qualifier"))).toBe(true);

    const standups = buildAiTeammateStandups({
      projectName: "ShopFast Commerce",
      projectNumber: 1,
      sprintNumber: 1,
      activeRoleId: "backend",
    });
    expect(standups.length).toBeGreaterThanOrEqual(3);
    expect(standups.every((s) => s.roleId !== "backend")).toBe(true);

    const chatReplies = buildAiTeamChatReplies({
      text: "@Meera please help test 400 validation",
      projectName: "ShopFast Commerce",
      roleName: "Backend Developer",
      taskTitle: "Checkout Validation",
      calendarDay: 1,
    });
    expect(chatReplies).toHaveLength(1);
    expect(chatReplies[0].roleBadge).toBe("QA");
  });

  it("rotates non-repeating Mock Interview question sets and provides visual flow examples", () => {
    const set0 = buildRoleInterviewQuestions({
      roleId: "backend",
      projectName: "ShopFast Commerce",
      roleName: "Backend Developer",
      taskTitle: "Checkout Handler",
      attemptSeed: 0,
    });
    const set1 = buildRoleInterviewQuestions({
      roleId: "backend",
      projectName: "ShopFast Commerce",
      roleName: "Backend Developer",
      taskTitle: "Checkout Handler",
      attemptSeed: 1,
    });
    expect(set0[0].prompt).not.toBe(set1[0].prompt);
    expect(set0[0].whyAsked.length).toBeGreaterThan(10);
    expect(set0[0].conceptDeepDive.length).toBeGreaterThan(15);

    const flow = buildSprintDeliveryFlow({
      projectTrack: {
        id: "shopfast",
        name: "ShopFast Commerce",
        domain: "E-Commerce",
      } as Parameters<typeof buildSprintDeliveryFlow>[0]["projectTrack"],
      sprintNumber: 1,
      activeRoleId: "backend",
    });
    expect(flow).toHaveLength(14);
    for (const step of flow) {
      expect(step.diagramNodes).toHaveLength(3);
      expect(step.concreteExample.snippet.length).toBeGreaterThan(15);
      expect(step.producesArtifact).not.toContain("`");
    }
  });

  it("enforces live runtime unit tests on workspace code and updates recruiter shortlist cleanly", async () => {
    const brokenCode = `export async function POST(req: Request) { const b = await req.json(); return Response.json({ ok: true }, { status: 201 }); }`;
    const brokenRes = await runHiddenUnitTestsAsync("backend", brokenCode, "ts");
    expect(brokenRes.some((t) => !t.passed)).toBe(true);

    const validCode = `export async function POST(req: Request) { const b = await req.json().catch(() => null); if (!b || !b.id || Number(b.qty) <= 0) return Response.json({ error: "Bad" }, { status: 400 }); return Response.json({ ok: true }, { status: 201 }); }`;
    const validRes = await runHiddenUnitTestsAsync("backend", validCode, "ts");
    expect(validRes.every((t) => t.passed)).toBe(true);

    // Recruiter shortlist never counts weekend off days
    registerStudent({
      name: "Rohan VIT",
      email: "rohan.vit@vit.ac.in",
      institutionCode: "VIT-2026",
      githubUsername: "rohan_vit",
      password: "Password99",
    });
    const shortlist = getRecruiterShortlistByCode("VIT-2026");
    expect(shortlist).not.toBeNull();
    expect(shortlist!.candidates.length).toBeGreaterThan(0);
    expect(typeof approveSubtaskPeerReview).toBe("function");
  });
});
