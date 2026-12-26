import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../../../domain/security";
import { runDueCronWorkflows } from "../../../../../domain/workflows/engine";

function isAuthorizedCronRequest(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization")?.trim() || "";
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const superKey = process.env.SUPERADMIN_KEY?.trim();
  const hdrKey = request.headers.get("x-superadmin-key")?.trim();
  if (superKey && hdrKey === superKey) {
    return true;
  }
  const session = readVerifiedSessionFromRequest(request);
  if (session && (session.type === "superadmin" || session.type === "institute" || session.planState === "pro")) {
    return true;
  }
  return false;
}

async function handleCronTick(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }
  const result = await runDueCronWorkflows(new Date());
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
