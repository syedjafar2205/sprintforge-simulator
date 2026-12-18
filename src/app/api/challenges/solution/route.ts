import { NextResponse } from "next/server";
import { INTERVIEW_BANK_ALL } from "../../../../domain/interview-bank-60";
import {
  canUnlockSolution,
  type InterviewBankLang,
} from "../../../../domain/interview-bank-types";
import { getUserPlanStatus } from "../../../../domain/plans";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getStudentToolWorkspace,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
  saveStudentToolWorkspace,
} from "../../../../repositories/store";

function buildFreeChallengeIdSet(): Set<string> {
  const freeIds = new Set<string>();
  const counts: Record<InterviewBankLang, number> = { python: 0, java: 0, sql: 0 };
  for (const q of INTERVIEW_BANK_ALL) {
    if (q.difficulty === "Easy" && counts[q.lang] < 5) {
      freeIds.add(q.id);
      counts[q.lang] += 1;
    }
  }
  return freeIds;
}

const FREE_CHALLENGE_IDS = buildFreeChallengeIdSet();

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`challenge-sol:${session.id}`, 60, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }

  const parsed = await parseBoundedJson<{ questionId?: string }>(request, 8192);
  if (!parsed.ok || !parsed.data.questionId) {
    return NextResponse.json(
      { error: "Valid questionId is required" },
      { status: parsed.ok ? 400 : parsed.status }
    );
  }

  const qId = parsed.data.questionId.trim();
  const question = INTERVIEW_BANK_ALL.find((q) => q.id === qId);
  if (!question) {
    return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
  }

  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await ensurePostgresSeededOnce();
  }

  const user = listUsers().find((u) => u.id === session.id);
  const plan = getUserPlanStatus(user);
  const canAccessQuestion = plan.canUseExamsAndQuestions || FREE_CHALLENGE_IDS.has(qId);
  if (!canAccessQuestion) {
    return NextResponse.json(
      { error: "RoleLoop Pro required to unlock this challenge solution." },
      { status: 403 }
    );
  }

  const ws = getStudentToolWorkspace(session.id);
  const attempt = ws.interviewBankAttempts?.[qId];
  if (!canUnlockSolution(attempt)) {
    return NextResponse.json(
      { error: "Unlock Hint 1 and Hint 2 first before viewing the reference solution." },
      { status: 403 }
    );
  }

  if (attempt && !attempt.solutionViewed) {
    saveStudentToolWorkspace(session.id, {
      interviewBankAttempts: {
        ...(ws.interviewBankAttempts ?? {}),
        [qId]: { ...attempt, solutionViewed: true },
      },
    });
    await flushPendingPgWrites();
  }

  return NextResponse.json({
    ok: true,
    questionId: question.id,
    referenceSolution: question.referenceSolution,
  });
}
