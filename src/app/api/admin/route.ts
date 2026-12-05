import { NextResponse } from "next/server";
import {
  buildCampusApprovalEmailHtml,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  isStrongPassword,
  readVerifiedSessionFromRequest,
} from "../../../domain/security";
import {
  approveInstituteApplication,
  createCommercialInstitution,
  flushPendingPgWrites,
  getSuperAdminOverview,
  hydrateStoreFromPostgres,
  rejectInstituteApplication,
  resetInstitutePasswordByAdmin,
} from "../../../repositories/store";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (session?.type !== "superadmin") {
    return NextResponse.json(
      { error: "Super-Admin authorization required" },
      { status: 401 }
    );
  }
  return NextResponse.json(getSuperAdminOverview());
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (session?.type !== "superadmin") {
    return NextResponse.json(
      { error: "Super-Admin authorization required" },
      { status: 401 }
    );
  }
  try {
    const body = (await request.json()) as {
      action?:
        | "create_institution"
        | "approve_application"
        | "reject_application"
        | "reset_institute_password";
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
    };

    if (body.action === "reset_institute_password") {
      if (!body.institutionId || !body.newPassword || !isStrongPassword(body.newPassword)) {
        return NextResponse.json(
          { error: "Institution ID and strong password (min 8 chars, letter + number) are required" },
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
      void sendRoleLoopEmail({
        to: institution.adminEmail,
        subject: `RoleLoop Campus Approved · Code ${institution.code}`,
        heading: "Your Campus Pilot Is Now Active",
        bodyHtml: buildCampusApprovalEmailHtml(
          institution.name,
          institution.code,
          institution.seatLimit ?? 14
        ),
      });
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

    const institution = createCommercialInstitution({
      name: body.name ?? "",
      code: body.code ?? "",
      adminEmail: body.adminEmail ?? "",
      city: body.city ?? "",
      seatLimit: body.seatLimit,
      planName: body.planName,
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
