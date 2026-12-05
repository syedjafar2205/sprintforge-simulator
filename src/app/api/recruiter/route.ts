import { NextResponse } from "next/server";
import {
  buildInterviewRequestEmailHtml,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  checkRateLimit,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import {
  createInterviewRequest,
  hydrateStoreFromPostgres,
  listInterviewRequestsForInstitution,
  updateInterviewRequestStatus,
} from "../../../repositories/store";
import type { InterviewRequest } from "../../../domain/types";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json({ error: "Institute authentication required" }, { status: 401 });
  }
  const targetInst =
    session.type === "superadmin"
      ? new URL(request.url).searchParams.get("institutionId") ?? "inst-vit"
      : session.id;
  return NextResponse.json({
    requests: listInterviewRequestsForInstitution(targetInst),
  });
}

export async function PATCH(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json({ error: "Institute authentication required" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      requestId?: string;
      institutionId?: string;
      status?: InterviewRequest["status"];
    };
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
    const updated = updateInterviewRequestStatus({
      requestId: body.requestId,
      institutionId: targetInstitutionId,
      status: body.status,
    });
    return NextResponse.json({ ok: true, request: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update status" },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "recruiter";
  if (!checkRateLimit(`recruiter:${ip}`, 20, 60_000)) {
    return NextResponse.json(
      { error: "Too many interview requests. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as {
      institutionCode?: string;
      studentUsername?: string;
      recruiterName?: string;
      recruiterEmail?: string;
      companyName?: string;
      message?: string;
    };

    const recruiterName = sanitizeText(body.recruiterName ?? "", 80);
    const recruiterEmail = sanitizeText(body.recruiterEmail ?? "", 120);
    const companyName = sanitizeText(body.companyName ?? "", 100);
    const message = sanitizeText(body.message ?? "", 800);

    if (
      !body.institutionCode ||
      !body.studentUsername ||
      !recruiterName ||
      !recruiterEmail.includes("@") ||
      !companyName
    ) {
      return NextResponse.json(
        { error: "Company name, recruiter name, and valid recruiter email are required." },
        { status: 400 }
      );
    }

    const result = createInterviewRequest({
      institutionCode: body.institutionCode,
      studentUsername: body.studentUsername,
      recruiterName,
      recruiterEmail,
      companyName,
      message: message || `Interested in interviewing @${body.studentUsername} for an engineering role.`,
    });

    void sendRoleLoopEmail({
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
    });

    return NextResponse.json({ ok: true, request: result.request }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not send interview request" },
      { status: 400 }
    );
  }
}
