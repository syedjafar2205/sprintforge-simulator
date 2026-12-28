import { NextResponse } from "next/server";
import {
  isStrongPassword,
  PASSWORD_POLICY_ERROR,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { invalidateCachePrefix } from "../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  addInstituteMentorNote,
  bulkRegisterStudentsFromCsv,
  flushPendingPgWrites,
  getInstituteDashboard,
  hydrateInstitutionFromPostgres,
  nudgeAtRiskStudentsByInstitute,
  resetStudentPasswordByInstitute,
  setInstituteWeeklyTarget,
  toggleInstituteExamHoliday,
  updateInstituteProfile,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json(
      { error: "Institute authentication required" },
      { status: 401 }
    );
  }
  const allowedGet = await checkDistributedRateLimit(`inst-get:${session.id}`, 60, 60_000);
  if (!allowedGet) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const { searchParams } = new URL(request.url);
  const institutionId =
    session.type === "institute"
      ? session.id
      : searchParams.get("institutionId") ?? "inst-vit";
  await hydrateInstitutionFromPostgres(institutionId);
  const search = searchParams.get("search") ?? undefined;
  const roleFilter = searchParams.get("roleFilter") ?? undefined;
  const statusFilter =
    (searchParams.get("statusFilter") as
      | "all"
      | "active"
      | "at_risk"
      | "specialized"
      | null) ?? "all";
  const page = Number(searchParams.get("page") ?? "1") || 1;
  const limit = Number(searchParams.get("limit") ?? "12") || 12;

  try {
    return NextResponse.json(
      getInstituteDashboard(institutionId, {
        search,
        roleFilter,
        statusFilter,
        page,
        limit,
      })
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Institution not found" },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || (session.type !== "institute" && session.type !== "superadmin")) {
    return NextResponse.json(
      { error: "Institute authentication required" },
      { status: 401 }
    );
  }
  const allowedPost = await checkDistributedRateLimit(`inst-post:${session.id}`, 60, 60_000);
  if (!allowedPost) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  try {
    const parsedReq = await parseBoundedJson<{
      action:
        | "bulk_import"
        | "mentor_note"
        | "reset_student_password"
        | "toggle_exam_holiday"
        | "set_weekly_target"
        | "nudge_at_risk"
        | "update_profile";
      institutionId?: string;
      csvText?: string;
      studentId?: string;
      note?: string;
      newPassword?: string;
      paused?: boolean;
      reason?: string;
      title?: string;
      description?: string;
      dueDate?: string;
      minTasksGoal?: number;
      clearTarget?: boolean;
      message?: string;
      studentIds?: string[];
      programType?: "btech" | "degree" | "both";
      offeredCourses?: string[];
      contactName?: string;
      contactPhone?: string;
      designation?: string;
      affiliation?: string;
      city?: string;
    }>(request, 262_144);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;
    const institutionId =
      session.type === "institute"
        ? session.id
        : body.institutionId ?? "inst-vit";
    await hydrateInstitutionFromPostgres(institutionId);

    if (body.action === "reset_student_password") {
      if (!body.studentId || !body.newPassword || !isStrongPassword(body.newPassword)) {
        return NextResponse.json(
          { error: `Student ID and a valid password required. ${PASSWORD_POLICY_ERROR}` },
          { status: 400 }
        );
      }
      resetStudentPasswordByInstitute(institutionId, body.studentId, body.newPassword);
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "bulk_import") {
      const allowedBulk = await checkDistributedRateLimit(
        `inst-bulk:${institutionId}`,
        10,
        3_600_000
      );
      if (!allowedBulk) {
        return NextResponse.json(
          { error: "Bulk CSV import limit exceeded (max 10 per hour). Please wait." },
          { status: 429 }
        );
      }
      if (!body.csvText?.trim()) {
        return NextResponse.json(
          { error: "CSV text is required" },
          { status: 400 }
        );
      }
      const result = bulkRegisterStudentsFromCsv(institutionId, body.csvText);
      await flushPendingPgWrites();
      invalidateCachePrefix("recruiter:");
      return NextResponse.json({
        ...result,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "mentor_note") {
      const cleanNote = sanitizeText(body.note ?? "", 500);
      if (!body.studentId || !cleanNote) {
        return NextResponse.json(
          { error: "studentId and note are required" },
          { status: 400 }
        );
      }
      addInstituteMentorNote(institutionId, body.studentId, cleanNote);
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "toggle_exam_holiday") {
      const cleanReason = sanitizeText(body.reason ?? "University Semester Exams", 140);
      toggleInstituteExamHoliday(institutionId, Boolean(body.paused), cleanReason);
      await flushPendingPgWrites();
      invalidateCachePrefix("recruiter:");
      return NextResponse.json({
        ok: true,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "set_weekly_target") {
      if (body.clearTarget) {
        setInstituteWeeklyTarget(institutionId, null);
      } else {
        const cleanTitle = sanitizeText(body.title ?? "", 140);
        const cleanDesc = sanitizeText(body.description ?? "", 320);
        const cleanDue = sanitizeText(body.dueDate ?? "This Friday, 6:00 PM", 60);
        if (!cleanTitle) {
          return NextResponse.json(
            { error: "Weekly target title is required" },
            { status: 400 }
          );
        }
        setInstituteWeeklyTarget(institutionId, {
          title: cleanTitle,
          description: cleanDesc,
          dueDate: cleanDue,
          minTasksGoal: Number(body.minTasksGoal ?? 3) || 3,
        });
      }
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "nudge_at_risk") {
      const allowedNudge = await checkDistributedRateLimit(
        `inst-nudge:${institutionId}`,
        3,
        3_600_000
      );
      if (!allowedNudge) {
        return NextResponse.json(
          { error: "Nudge rate limit exceeded (max 3 per hour). Please wait before nudging again." },
          { status: 429 }
        );
      }
      const cleanMsg = sanitizeText(
        body.message ??
          "Please complete your pending RoleLoop sprint task and Qualifier mock this week to stay eligible for upcoming campus placement drives.",
        400
      );
      const result = nudgeAtRiskStudentsByInstitute(
        institutionId,
        cleanMsg,
        Array.isArray(body.studentIds) ? body.studentIds.slice(0, 500) : undefined
      );
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        nudgedCount: result.nudgedCount,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    if (body.action === "update_profile") {
      updateInstituteProfile(institutionId, {
        programType: body.programType,
        offeredCourses: body.offeredCourses,
        contactName: body.contactName,
        contactPhone: body.contactPhone,
        designation: body.designation,
        affiliation: body.affiliation,
        city: body.city,
      });
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        dashboard: getInstituteDashboard(institutionId),
      });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
