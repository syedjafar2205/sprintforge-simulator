import { NextResponse } from "next/server";
import { getUserPlanStatus } from "../../../../domain/plans";
import { QUALIFIER_ALL_QUESTIONS } from "../../../../domain/qualifier-tests";
import { evaluateQualifierAnswers } from "../../../../domain/qualifier-types";
import {
  getQualifierMocksForWeek,
  getQualifierWeekInfo,
  redactQualifierMock,
} from "../../../../domain/qualifier-weekly";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { dispatchRoleLoopWorkflowEvent } from "../../../../domain/workflows/engine";
import { resolveWorkflowTenantId } from "../../../../domain/workflows/types";
import { runInWorkerBackground } from "../../../../repositories/pg-adapter";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  getStudentToolWorkspace,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`qual-get:${session.id}`, 120, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const { searchParams } = new URL(request.url);
  const info = getQualifierWeekInfo();
  const reqWeek = Number(searchParams.get("week") ?? info.currentWeek);
  const safeWeek =
    Number.isFinite(reqWeek) && reqWeek >= 1 && reqWeek <= Math.max(1, info.currentWeek)
      ? Math.floor(reqWeek)
      : info.currentWeek;

  const mocks = getQualifierMocksForWeek(safeWeek).map(redactQualifierMock);
  return NextResponse.json({ ok: true, week: safeWeek, mocks });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`qual-post:${session.id}`, 60, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsed = await parseBoundedJson<{
    action?: "submit" | "review" | "check_weak";
    week?: number;
    mockId?: string;
    answers?: Record<string, number>;
    questionId?: string;
    chosenIndex?: number;
  }>(request, 65_536);

  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }
  const user = listUsers().find((u) => u.id === session.id);
  const plan = getUserPlanStatus(user);
  if (!plan.hasProAccess) {
    return NextResponse.json(
      { error: "RoleLoop Pro is required to submit or review Qualifier tests." },
      { status: 403 }
    );
  }

  const { action = "submit", week, mockId, answers, questionId, chosenIndex } = parsed.data;
  const info = getQualifierWeekInfo();
  const safeWeek =
    typeof week === "number" && Number.isFinite(week) && week >= 1 && week <= Math.max(1, info.currentWeek)
      ? Math.floor(week)
      : info.currentWeek;

  if (action === "check_weak") {
    if (!questionId || typeof chosenIndex !== "number" || chosenIndex < 0 || chosenIndex > 3) {
      return NextResponse.json(
        { error: "Valid questionId and chosenIndex (0..3) are required" },
        { status: 400 }
      );
    }
    const ws = getStudentToolWorkspace(session.id);
    const inWeakQueue = (ws.wrongAnswerQueue ?? []).some(
      (item) => item.id === questionId && item.source === "qualifier"
    );
    if (!inWeakQueue) {
      return NextResponse.json(
        { error: "Question is not in your Weak Spots review queue." },
        { status: 403 }
      );
    }
    const q = QUALIFIER_ALL_QUESTIONS.find((item) => item.id === questionId);
    if (!q) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      questionId: q.id,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      passed: chosenIndex === q.answerIndex,
    });
  }

  const weeklyMocks = getQualifierMocksForWeek(safeWeek);
  const mock = weeklyMocks.find((m) => m.id === mockId);
  if (!mock) {
    return NextResponse.json({ error: "Qualifier mock not found" }, { status: 404 });
  }

  if (action === "review") {
    const ws = getStudentToolWorkspace(session.id);
    if (!ws.qualifierAttempts?.[mock.id]) {
      return NextResponse.json(
        { error: "Submit this mock test first to review answers and explanations." },
        { status: 403 }
      );
    }
  }

  const safeAnswers = answers && typeof answers === "object" ? answers : {};
  const evalSummary = evaluateQualifierAnswers(mock, safeAnswers);
  const solutions: Record<string, { answerIndex: 0 | 1 | 2 | 3; explanation: string }> = {};
  for (const q of mock.questions) {
    solutions[q.id] = {
      answerIndex: q.answerIndex,
      explanation: q.explanation,
    };
  }

  if (action === "submit") {
    const actor = listUsers().find((u) => u.id === session.id);
    const tenantId = resolveWorkflowTenantId({
      id: session.id,
      institutionId: actor?.institutionId,
      userType: actor?.userType ?? "student",
    });
    runInWorkerBackground(dispatchRoleLoopWorkflowEvent(tenantId, "qualifier_completed", {
      mockId: mock.id,
      week: safeWeek,
      score: evalSummary.score,
      total: evalSummary.total,
      passed: evalSummary.score >= mock.passingScore,
    }));
  }

  return NextResponse.json({
    ok: true,
    evalSummary,
    solutions,
  });
}
