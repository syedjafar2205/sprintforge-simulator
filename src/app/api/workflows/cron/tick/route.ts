import { NextResponse } from "next/server";
import {
  extractClientIpAddress,
  readVerifiedSessionFromRequest,
  timingSafeSecretEquals,
} from "../../../../../domain/security";
import { runDueCronWorkflows } from "../../../../../domain/workflows/engine";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import { pruneExpiredRateLimits } from "../../../../../repositories/pg-adapter";

type CronAuthOutcome = "authorized" | "forbidden" | "unauthorized";

function checkCronAuthorization(request: Request): CronAuthOutcome {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization")?.trim() || "";
  if (cronSecret && authHeader.startsWith("Bearer ")) {
    const providedBearer = authHeader.slice("Bearer ".length).trim();
    if (providedBearer && timingSafeSecretEquals(providedBearer, cronSecret)) {
      return "authorized";
    }
  }

  const superKey = process.env.SUPERADMIN_KEY?.trim();
  const hdrKey = request.headers.get("x-superadmin-key")?.trim() || "";
  if (superKey && hdrKey && timingSafeSecretEquals(hdrKey, superKey)) {
    return "authorized";
  }

  const session = readVerifiedSessionFromRequest(request);
  if (session) {
    if (session.type === "superadmin") {
      return "authorized";
    }
    return "forbidden";
  }

  return "unauthorized";
}

async function handleCronTick(request: Request) {
  const ip = extractClientIpAddress(request);
  const allowed = await checkDistributedRateLimit(`wf-cron-tick:${ip}`, 30, 60_000);
  if (!allowed) {
    return NextResponse.json({ error: "Cron tick rate limit exceeded." }, { status: 429 });
  }

  const authOutcome = checkCronAuthorization(request);
  if (authOutcome === "forbidden") {
    return NextResponse.json(
      { error: "Forbidden: super-admin or CRON_SECRET required." },
      { status: 403 }
    );
  }
  if (authOutcome !== "authorized") {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }

  const [result] = await Promise.all([
    runDueCronWorkflows(new Date()),
    pruneExpiredRateLimits(),
  ]);
  return NextResponse.json({
    ok: true,
    ...result,
    checkedAt: new Date().toISOString(),
  });
}

export async function GET(request: Request) {
  return handleCronTick(request);
}

export async function POST(request: Request) {
  return handleCronTick(request);
}
