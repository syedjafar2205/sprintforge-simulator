import { beforeEach, describe, expect, it } from "vitest";
import { runHiddenUnitTestsAsync } from "../../src/domain/code-runner";
import {
  appendStudentSqlStatement,
  createInterviewRequest,
  getPortfolioByUsername,
  getPrimaryGroupIdForStudent,
  getStudentToolWorkspace,
  listInterviewRequestsForInstitution,
  listNotifications,
  listSquadMessages,
  postSquadMessage,
  registerStudent,
  resetStoreForTests,
  resetStudentSqlSandbox,
  saveMockInterviewScore,
  saveStudentToolWorkspace,
  updateInterviewRequestStatus,
  upsertGithubOAuthStudent,
} from "../../src/repositories/store";

describe("Persisted workspace, tools, interviews, recruiter & code assertions", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("persists squad chat messages, tool state, and SQL statements per user", () => {
    postSquadMessage({
      channelKey: "u-fe-1:shopfast-s1",
      userId: "u-fe-1",
      senderName: "Aarav (FE)",
      roleBadge: "YOU",
      text: "Added null guard to checkout handler.",
    });

    const msgs = listSquadMessages("u-fe-1:shopfast-s1");
    expect(msgs.length).toBe(1);
    expect(msgs[0].text).toContain("null guard");

    saveStudentToolWorkspace("u-fe-1", {
      jiraCol: "in_review",
      prApproved: true,
    });
    const stmts = appendStudentSqlStatement(
      "u-fe-1",
      "CREATE TABLE coupons (code TEXT PRIMARY KEY, discount INT)"
    );
    expect(stmts).toHaveLength(1);

    const saved = getStudentToolWorkspace("u-fe-1");
    expect(saved.jiraCol).toBe("in_review");
    expect(saved.prApproved).toBe(true);
    expect(saved.sqlStatements).toHaveLength(1);

    resetStudentSqlSandbox("u-fe-1");
    expect(getStudentToolWorkspace("u-fe-1").sqlStatements).toEqual([]);
  });

  it("records mock interview scores and exposes them on the student portfolio", () => {
    const { user } = registerStudent({
      name: "Mock Student",
      email: "mock.student@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "mock_student",
    });
    saveMockInterviewScore({
      userId: user.id,
      projectNumber: 1,
      sprintNumber: 1,
      roleId: "frontend",
      taskTitle: "Checkout Validation",
      score: 100,
      feedback: ["Q1: Strong technical answer."],
    });

    const portfolio = getPortfolioByUsername("mock_student");
    expect(portfolio).not.toBeNull();
    expect(portfolio?.interviewAverageScore).toBe(100);
    expect(portfolio?.interviewScores.length).toBe(1);
  });

  it("records recruiter interview requests and notifies student & institution", () => {
    const { user } = registerStudent({
      name: "Recruit Student",
      email: "recruit.student@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "recruit_student",
    });
    const res = createInterviewRequest({
      institutionCode: "VIT-2026",
      studentUsername: user.githubUsername,
      recruiterName: "Neha HR",
      recruiterEmail: "neha@roleloop.in",
      companyName: "ShopFast Talent",
      message: "Would love to schedule a React/TS round this Friday.",
    });

    expect(res.request.companyName).toBe("ShopFast Talent");
    const instRequests = listInterviewRequestsForInstitution("inst-vit");
    expect(instRequests.length).toBe(1);

    const studentNotifs = listNotifications(user.id);
    expect(studentNotifs.some((n) => n.title.includes("ShopFast Talent"))).toBe(true);

    const updatedReq = updateInterviewRequestStatus({
      requestId: res.request.id,
      institutionId: "inst-vit",
      status: "scheduled",
    });
    expect(updatedReq.status).toBe("scheduled");
  });

  it("shares multiplayer squad chat channels across squad members", () => {
    const lead = registerStudent({
      name: "Lead Peer",
      email: "lead.peer@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "lead_peer",
    });
    const peer = registerStudent({
      name: "Priya Peer",
      email: "priya.peer@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "priya_peer",
    });
    const gFe = getPrimaryGroupIdForStudent(lead.user.id);
    const gBe = getPrimaryGroupIdForStudent(peer.user.id);
    expect(gFe).toBe(gBe);

    const channel = `squad:${gFe}:shopfast-s1`;
    postSquadMessage({
      channelKey: channel,
      userId: peer.user.id,
      senderName: "Priya (@priya_peer)",
      roleBadge: "BE",
      text: "Checkout API PR is ready for QA review!",
    });

    const visibleToTeam = listSquadMessages(channel);
    expect(visibleToTeam.some((m) => m.senderName.includes("Priya"))).toBe(true);
  });

  it("creates verified student account on GitHub OAuth login", () => {
    const user = upsertGithubOAuthStudent({
      githubOAuthId: "gh-998877",
      githubUsername: "octo_dev",
      name: "Octo Dev",
      email: "octo@github.example",
    });

    expect(user.githubVerified).toBe(true);
    expect(user.githubOAuthId).toBe("gh-998877");
    const portfolio = getPortfolioByUsername("octo_dev");
    expect(portfolio?.user.githubVerified).toBe(true);
  });

  it("executes real async POST handler runtime assertions in code-runner", async () => {
    const validHandler = `
      export async function POST(req: Request) {
        const body = await req.json();
        if (!body || !body.id || Number(body.qty) <= 0) {
          return Response.json({ error: "Invalid input" }, { status: 400 });
        }
        return Response.json({ ok: true, id: body.id }, { status: 201 });
      }
    `;
    const passResults = await runHiddenUnitTestsAsync("backend", validHandler);
    expect(passResults.every((r) => r.passed)).toBe(true);

    const brokenHandler = `
      export async function POST(req: Request) {
        const body = await req.json();
        return Response.json({ ok: true, id: body?.id }, { status: 200 });
      }
    `;
    const failResults = await runHiddenUnitTestsAsync("backend", brokenHandler);
    const edgeCheck = failResults.find((r) => r.name.includes("zero/empty"));
    expect(edgeCheck?.passed).toBe(false);
  });
});
