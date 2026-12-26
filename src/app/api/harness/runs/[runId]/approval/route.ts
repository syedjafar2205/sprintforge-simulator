import { NextResponse } from "next/server";
import {
  buildDshWorkerHeaders,
  getDshWorkerConfig,
  requireHarnessSession,
} from "../../../../../../lib/dsh-worker-proxy";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ runId: string }> }
) {
  const auth = requireHarnessSession(request);
  if (!auth.ok) return auth.response;
  const cfg = getDshWorkerConfig();
  if (!cfg) return NextResponse.json({ error: "DSH worker not configured" }, { status: 503 });

  const { runId } = await context.params;
  if (!/^[a-zA-Z0-9-]+$/.test(runId)) {
    return NextResponse.json({ error: "Invalid runId" }, { status: 400 });
  }
  const body = await request.text();
  const upstream = await fetch(`${cfg.baseUrl}/v1/runs/${runId}/approval`, {
    method: "POST",
    headers: buildDshWorkerHeaders(cfg.token),
    body,
    signal: AbortSignal.timeout(10_000),
  });
  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
