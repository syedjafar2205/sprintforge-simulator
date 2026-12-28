import { NextResponse } from "next/server";
import { z } from "zod";
import { CAMERA_LIMITS } from "../../../../domain/camera-types";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import {
  getCameraNonceById,
  upsertInterviewTurn,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../../repositories/store";

const LiveTurnsSchema = z.object({
  nonceId: z.string().trim().min(1).max(120),
  turns: z
    .array(
      z.object({
        turnNumber: z.number().int().min(1).max(CAMERA_LIMITS.MAX_TURNS),
        questionText: z.string().trim().min(1).max(1200),
        answerText: z.string().max(4000).default(""),
        timestampSec: z.number().min(0).max(3600).default(0),
        durationSec: z.number().min(0).max(600).default(0),
        score: z.number().min(0).max(100).optional(),
        mistake: z.string().max(500).optional(),
        correctAnswer: z.string().max(600).optional(),
      })
    )
    .min(1)
    .max(CAMERA_LIMITS.MAX_TURNS),
});

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`cam-live-turns:${session.id}`, 30, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded. Please wait a moment." }, { status: 429 });
  }
  if (!listUsers().some((u) => u.id === session.id)) {
    const u = await hydrateUserByIdFromPostgres(session.id);
    if (!u) await ensurePostgresSeededOnce();
  }
  const proGate = enforceStudentPlanAccess(session, "pro_interview");
  if (proGate) return proGate;

  const parsedReq = await parseBoundedJson<unknown>(request, 65_536);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = LiveTurnsSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid live transcript payload" }, { status: 400 });
  }
  const { nonceId, turns } = parsed.data;

  const nonce = await getCameraNonceById(nonceId);
  if (!nonce || nonce.userId !== session.id) {
    return NextResponse.json({ error: "Interview session not found" }, { status: 404 });
  }
  if (nonce.consumedAt) {
    return NextResponse.json({ error: "Interview session already finalized" }, { status: 409 });
  }
  if (Date.parse(nonce.expiresAt) <= Date.now()) {
    return NextResponse.json({ error: "Interview session expired" }, { status: 410 });
  }

  const safeTurns = turns
    .filter((t) => t.turnNumber <= nonce.maxTurns)
    .sort((a, b) => a.turnNumber - b.turnNumber);

  await Promise.all(
    safeTurns.map((t) => {
      const hasLiveEval = typeof t.score === "number";
      const safeScore = hasLiveEval ? Math.max(0, Math.min(100, Math.round(t.score!))) : 0;
      const safeMistake = t.mistake ? sanitizeText(t.mistake, 400) : "";
      const safeCorrect = t.correctAnswer ? sanitizeText(t.correctAnswer, 480) : "";
      return upsertInterviewTurn({
        submissionId: null,
        nonceId,
        turnNumber: t.turnNumber,
        promptId: t.turnNumber === 1 ? (nonce.mode === "hr_interview" ? "hr-intro-01" : "self-intro") : undefined,
        questionText: sanitizeText(t.questionText, 1200),
        answerText: sanitizeText(t.answerText, 3500),
        evaluation: hasLiveEval
          ? {
              coveredConcepts: safeScore >= 70 ? ["answered core point"] : [],
              missingConcepts: safeScore < 75 && safeMistake ? [safeMistake.slice(0, 80)] : [],
              needsHint: safeScore < 65,
              strengthNote:
                safeScore >= 70
                  ? "Clear, confident answer during the live round."
                  : "Good attempt — review the quick note below.",
              gentleNote: safeMistake || "Add one short real-world example next time.",
              scoreEstimate: safeScore,
              ...(safeCorrect ? { modelAnswer30s: safeCorrect } : {}),
            }
          : null,
        durationSec: Math.round(t.durationSec),
        timestampSec: Math.round(t.timestampSec),
      });
    })
  );

  return NextResponse.json({ ok: true, savedTurns: safeTurns.length });
}
