import { NextResponse } from "next/server";
import { z } from "zod";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../../domain/security";
import { appendAuditEvent } from "../../../../lib/audit-log";
import {
  listVideoReports,
  updateVideoReportStatus,
} from "../../../../repositories/camera-store";

const PatchReportSchema = z.object({
  reportId: z.string().trim().min(3).max(80),
  status: z.enum(["reviewed", "dismissed"]),
});

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.type !== "superadmin") {
    return NextResponse.json({ error: "Superadmin access required" }, { status: 403 });
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.floor(rawLimit))) : 50;
  const reports = await listVideoReports(limit);
  return NextResponse.json(
    { ok: true, reports },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function PATCH(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.type !== "superadmin") {
    return NextResponse.json({ error: "Superadmin access required" }, { status: 403 });
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 2_048);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = PatchReportSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid report status payload" }, { status: 400 });
  }

  const updated = await updateVideoReportStatus(parsed.data.reportId, parsed.data.status);
  if (!updated) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  await appendAuditEvent({
    actorId: session.id,
    actorType: "superadmin",
    action: "video_report_resolved",
    target: parsed.data.reportId,
    meta: { status: parsed.data.status },
  });
  return NextResponse.json({ ok: true, reportId: parsed.data.reportId, status: parsed.data.status });
}
