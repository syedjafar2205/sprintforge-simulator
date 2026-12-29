import { NextResponse } from "next/server";
import {
  buildCampusApprovalEmailHtml,
  getEmailDeliveryProviders,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  isStrongPassword,
  PASSWORD_POLICY_ERROR,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import { appendAuditEvent } from "../../../lib/audit-log";
import { invalidateCachePrefix } from "../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import { checkPostgresHealth, runInWorkerBackground } from "../../../repositories/pg-adapter";
import {
  approveInstituteApplication,
  createCommercialInstitution,
  flushPendingPgWrites,
  getSuperAdminOverview,
  grantProAccessByEmail,
  hydrateStoreFromPostgres,
  rejectInstituteApplication,
  removeInstitutionByAdmin,
  resetAllCustomersToFreshDay1,
  resetInstitutePasswordByAdmin,
  resetUsersProgressToDay1,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (session?.type !== "superadmin") {
    return NextResponse.json(
      { error: "Super-Admin authorization required" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  await hydrateStoreFromPostgres();
  const db = await checkPostgresHealth();
  const emailProviders = getEmailDeliveryProviders();
  const warnings: string[] = [];
  if (process.env.NODE_ENV === "production" && !db.configured) {
    warnings.push(
      "DATABASE_URL is not configured in production; using local encrypted JSON fallback."
    );
  }
  if (db.configured && !db.reachable) {
    warnings.push("PostgreSQL is configured but unreachable.");
  }
  if (!emailProviders.resend && !emailProviders.brevo && !emailProviders.smtp) {
    warnings.push(
      "No email provider configured (Resend / Brevo / SMTP); OTP delivery is disabled."
    );
  }
  return NextResponse.json(
    {
      ...getSuperAdminOverview(),
      readiness: {
        storage: db.configured ? "postgres" : "local-encrypted-json",
        postgresReachable: db.reachable,
        emailProviders,
        warnings,
      },
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (session?.type !== "superadmin") {
    return NextResponse.json(
      { error: "Super-Admin authorization required" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  await hydrateStoreFromPostgres();
  if (!(await checkDistributedRateLimit(`admin:${session.id}`, 60, 60_000))) {
    return NextResponse.json(
      { error: "Too many admin actions. Please wait a minute." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const parsedReq = await parseBoundedJson<{
      action?:
        | "create_institution"
        | "approve_application"
        | "reject_application"
        | "reset_institute_password"
        | "remove_institution"
        | "reset_all_customers_day1"
        | "reset_users_progress_day1"
        | "grant_pro_access";
      email?: string;
      durationDays?: number;
      applicationId?: string;
      institutionId?: string;
      newPassword?: string;
      name?: string;
      code?: string;
      adminEmail?: string;
      city?: string;
      seatLimit?: number;
      planName?: string;
      adminPassword?: string;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "grant_pro_access") {
      const granted = await grantProAccessByEmail({
        email: body.email ?? "",
        durationDays: body.durationDays,
      });
      invalidateCachePrefix(`daily:${granted.userId}`);
      await flushPendingPgWrites();
      await appendAuditEvent({
        actorId: session.id,
        actorType: "superadmin",
        action: "grant_pro_access",
        target: (body.email ?? "").trim().toLowerCase(),
        meta: { durationDays: body.durationDays },
      });
      return NextResponse.json({
        ok: true,
        granted,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "reset_all_customers_day1") {
      const result = await resetAllCustomersToFreshDay1();
      invalidateCachePrefix("daily:");
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        ...result,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "reset_users_progress_day1") {
      const result = await resetUsersProgressToDay1(
        typeof body.email === "string" && body.email.trim() ? body.email.trim() : undefined
      );
      invalidateCachePrefix("daily:");
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        ...result,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "reset_institute_password") {
      if (!body.institutionId || !body.newPassword || !isStrongPassword(body.newPassword)) {
        return NextResponse.json(
          { error: PASSWORD_POLICY_ERROR },
          { status: 400 }
        );
      }
      resetInstitutePasswordByAdmin(body.institutionId, body.newPassword);
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "remove_institution") {
      if (!body.institutionId) {
        return NextResponse.json(
          { error: "institutionId is required" },
          { status: 400 }
        );
      }
      const removed = removeInstitutionByAdmin(body.institutionId);
      await flushPendingPgWrites();
      await appendAuditEvent({
        actorId: session.id,
        actorType: "superadmin",
        action: "remove_institution",
        target: body.institutionId,
      });
      return NextResponse.json({
        ok: true,
        ...removed,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "approve_application") {
      if (!body.applicationId || !body.code) {
        return NextResponse.json(
          { error: "applicationId and code are required" },
          { status: 400 }
        );
      }
      const institution = approveInstituteApplication({
        applicationId: body.applicationId,
        code: body.code,
        seatLimit: body.seatLimit,
        planName: body.planName,
      });
      runInWorkerBackground(sendRoleLoopEmail({
        to: institution.adminEmail,
        subject: `RoleLoop Campus Approved · Code ${institution.code}`,
        heading: "Your Campus Pilot Is Now Active",
        bodyHtml: buildCampusApprovalEmailHtml(
          institution.name,
          institution.code,
          institution.seatLimit ?? 14
        ),
      }));
      const safe = { ...institution };
      delete safe.adminPasswordHash;
      await flushPendingPgWrites();
      return NextResponse.json({
        institution: safe,
        overview: getSuperAdminOverview(),
      });
    }

    if (body.action === "reject_application") {
      if (!body.applicationId) {
        return NextResponse.json(
          { error: "applicationId is required" },
          { status: 400 }
        );
      }
      rejectInstituteApplication(body.applicationId);
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        overview: getSuperAdminOverview(),
      });
    }

    if (
      body.adminPassword !== undefined &&
      body.adminPassword.trim().length > 0 &&
      !isStrongPassword(body.adminPassword)
    ) {
      return NextResponse.json({ error: PASSWORD_POLICY_ERROR }, { status: 400 });
    }
    const institution = createCommercialInstitution({
      name: sanitizeText(body.name ?? "", 120),
      code: sanitizeText(body.code ?? "", 32),
      adminEmail: sanitizeText(body.adminEmail ?? "", 120),
      city: sanitizeText(body.city ?? "", 80),
      seatLimit: body.seatLimit,
      planName: body.planName ? sanitizeText(body.planName, 60) : undefined,
      adminPassword: body.adminPassword,
    });
    const safe = { ...institution };
    delete safe.adminPasswordHash;
    await flushPendingPgWrites();
    return NextResponse.json(
      { institution: safe, overview: getSuperAdminOverview() },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 400 }
    );
  }
}
