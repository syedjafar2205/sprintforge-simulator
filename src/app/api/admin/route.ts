import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../../../domain/security";
import {
  createCommercialInstitution,
  getSuperAdminOverview,
  hydrateStoreFromPostgres,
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
      name: string;
      code: string;
      adminEmail: string;
      city: string;
      seatLimit?: number;
      planName?: string;
    };
    const institution = createCommercialInstitution(body);
    return NextResponse.json(
      { institution, overview: getSuperAdminOverview() },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create institution" },
      { status: 400 }
    );
  }
}
