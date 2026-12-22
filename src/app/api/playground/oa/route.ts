import { NextResponse } from "next/server";
import { INTERVIEW_BANK_ALL } from "../../../../domain/interview-bank-60";
import { OA_CHALLENGES } from "../../../../domain/oa-judge";
import {
  extractClientIpAddress,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  const ip = extractClientIpAddress(request) || "local-client";
  const rateKey = session ? `pg-oa:${session.id}` : `pg-oa:anon:${ip}`;
  if (!(await checkDistributedRateLimit(rateKey, 180, 60_000))) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const publicOaChallenges = OA_CHALLENGES.map(
    ({ referenceSolution: _omit, cases, ...rest }) => ({
      ...rest,
      cases: cases.filter((c) => !c.hidden),
      hiddenCaseCount: cases.filter((c) => c.hidden).length,
    })
  );
  return NextResponse.json(
    {
      ok: true,
      challenges: publicOaChallenges,
      totalArenaCount: INTERVIEW_BANK_ALL.length,
    },
    { headers: { "Cache-Control": "private, max-age=30" } }
  );
}
