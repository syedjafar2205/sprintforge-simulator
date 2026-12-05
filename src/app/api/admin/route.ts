import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import {
  approveInstituteApplication,
  createCommercialInstitution,
  getSuperAdminOverview,
  hydrateStoreFromPostgres,
  rejectInstituteApplication,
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
      action?: "create_institution" | "approve_application" | "reject_application";
      applicationId?: string;
      name?: string;
      code?: string;
      adminEmail?: string;
      city?: string;
      seatLimit?: number;
      planName?: string;
      adminPassword?: string;
    };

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
      const safe = { ...institution };
      delete safe.adminPasswordHash;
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
