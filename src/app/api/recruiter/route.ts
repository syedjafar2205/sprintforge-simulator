import { NextResponse } from "next/server";
import {
  buildInterviewRequestEmailHtml,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  extractClientIpAddress,
  isValidEmailAddress,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { runInWorkerBackground } from "../../../repositories/pg-adapter";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  createInterviewRequest,
  flushPendingPgWrites,
  hydrateInstitutionOnlyFromPostgres,
  hydrateInterviewRequestsForInstitutionFromPostgres,
  hydrateStoreFromPostgres,
  hydrateUserByGithubFromPostgres,
  listInterviewRequestsForInstitution,
  updateInterviewRequestStatus,
} from "../../../repositories/store";
import type { InterviewRequest } from "../../../domain/types";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json({ error: "Institute authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`recruiter-get:${session.id}`, 90, 60_000))) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
  }
  const targetInst =
    session.type === "superadmin"
      ? new URL(request.url).searchParams.get("institutionId") ?? "inst-vit"
      : session.id;
  if (process.env.DATABASE_URL) {
    await hydrateInterviewRequestsForInstitutionFromPostgres(targetInst);
  } else {
    await hydrateStoreFromPostgres();
  }
  const all = listInterviewRequestsForInstitution(targetInst);
  return NextResponse.json({
    requests: all.slice(0, 100),
    total: all.length,
  });
}

export async function PATCH(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json({ error: "Institute authentication required" }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`recruiter-patch:${session.id}`, 45, 60_000))) {
    return NextResponse.json({ error: "Too many updates. Please wait a minute." }, { status: 429 });
  }
  try {
    const parsedReq = await parseBoundedJson<{
      requestId?: string;
      institutionId?: string;
      status?: InterviewRequest["status"];
    }>(request, 16_384);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    if (
      !body.requestId ||
      (body.status !== "pending" && body.status !== "accepted" && body.status !== "scheduled")
    ) {
      return NextResponse.json(
        { error: "Valid requestId and status (pending/accepted/scheduled) required" },
        { status: 400 }
      );
    }
    const targetInstitutionId =
      session.type === "superadmin"
        ? body.institutionId ?? "inst-vit"
        : session.id;
    if (process.env.DATABASE_URL) {
      await hydrateInterviewRequestsForInstitutionFromPostgres(targetInstitutionId);
    } else {
      await hydrateStoreFromPostgres();
    }
    const updated = updateInterviewRequestStatus({
      requestId: sanitizeText(body.requestId, 80),
      institutionId: targetInstitutionId,
      status: body.status,
    });
    await flushPendingPgWrites();
    return NextResponse.json({ ok: true, request: updated });
  } catch {
    return NextResponse.json(
      { error: "Could not update interview request status." },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  const ip = extractClientIpAddress(request) ?? "recruiter";
  if (!(await checkDistributedRateLimit(`recruiter:${ip}`, 20, 60_000))) {
    return NextResponse.json(
      { error: "Too many interview requests. Please wait a minute." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const parsedReq = await parseBoundedJson<{
      institutionCode?: string;
      studentUsername?: string;
      recruiterName?: string;
      recruiterEmail?: string;
      companyName?: string;
      message?: string;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    const recruiterName = sanitizeText(body.recruiterName ?? "", 80);
    const recruiterEmail = sanitizeText(body.recruiterEmail ?? "", 120);
    const companyName = sanitizeText(body.companyName ?? "", 100);
    const message = sanitizeText(body.message ?? "", 800);

    if (
      !body.institutionCode ||
      !body.studentUsername ||
      !recruiterName ||
      !isValidEmailAddress(recruiterEmail) ||
      !companyName
    ) {
      return NextResponse.json(
        { error: "Company name, recruiter name, and valid recruiter email are required." },
        { status: 400 }
      );
    }

    const cleanCode = sanitizeText(body.institutionCode, 32);
    const cleanUsername = sanitizeText(body.studentUsername, 60);
    if (
      !(await checkDistributedRateLimit(
        `recruiter-target:${cleanCode.toLowerCase()}:${cleanUsername.toLowerCase()}`,
        3,
        60 * 60_000
      ))
    ) {
      return NextResponse.json(
        { error: "Too many interview requests for this student recently. Please try again later." },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (process.env.DATABASE_URL) {
      await Promise.all([
        hydrateInstitutionOnlyFromPostgres(cleanCode),
        hydrateUserByGithubFromPostgres(cleanUsername),
      ]);
    } else {
      await hydrateStoreFromPostgres();
    }

    const result = createInterviewRequest({
      institutionCode: cleanCode,
      studentUsername: cleanUsername,
      recruiterName,
      recruiterEmail,
      companyName,
      message: message || `Interested in interviewing @${cleanUsername} for an engineering role.`,
    });
    await flushPendingPgWrites();

    runInWorkerBackground(sendRoleLoopEmail({
      to: result.student.email,
      subject: `RoleLoop Interview Request from ${companyName}`,
      heading: `${companyName} Wants to Interview You!`,
      bodyHtml: buildInterviewRequestEmailHtml({
        studentName: result.student.name,
        companyName,
        recruiterName,
        recruiterEmail,
        message: result.request.message,
      }),
    }));

    return NextResponse.json({ ok: true, request: result.request }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not send interview request. Please verify the campus code and student username." },
      { status: 400 }
    );
  }
}
