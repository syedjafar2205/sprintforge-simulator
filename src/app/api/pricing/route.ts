import { NextResponse } from "next/server";
import {
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../domain/security";
import {
  flushPendingPgWrites,
  getStudentPlanContext,
  hydrateStoreFromPostgres,
  hydrateUserByIdFromPostgres,
  submitProUpgradeRequest,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (session?.type === "student") {
    const user = await hydrateUserByIdFromPostgres(session.id);
    if (!user) {
      await hydrateStoreFromPostgres();
    }
    return NextResponse.json(getStudentPlanContext(session.id));
  }
  return NextResponse.json(getStudentPlanContext(undefined));
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local-client";
  if (!checkRateLimit(`pricing:${ip}`, CAMPUS_NAT_AUTH_IP_LIMIT, 60_000)) {
    return NextResponse.json(
      { error: "Too many upgrade requests. Please try again in a minute." },
      { status: 429 }
    );
  }

  try {
    await hydrateStoreFromPostgres();
    const session = readVerifiedSessionFromRequest(request);
    const parsedReq = await parseBoundedJson<{
      name?: string;
      email?: string;
      upiReference?: string;
      note?: string;
    }>(request, 16_384);
    if (!parsedReq.ok) {
      return NextResponse.json(
        { error: parsedReq.error },
        { status: parsedReq.status }
      );
    }

    const reqItem = submitProUpgradeRequest({
      userId: session?.type === "student" ? session.id : undefined,
      name: parsedReq.data.name ?? "",
      email: parsedReq.data.email ?? "",
      upiReference: parsedReq.data.upiReference ?? "",
      note: parsedReq.data.note,
    });
    await flushPendingPgWrites();

    return NextResponse.json(
      {
        ok: true,
        request: reqItem,
        message:
          "Pro activation request received (₹199/mo). We verify & unlock full RoleLoop Pro access shortly.",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not submit Pro upgrade request",
      },
      { status: 400 }
    );
  }
}
