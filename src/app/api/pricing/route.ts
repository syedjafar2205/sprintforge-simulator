import { NextResponse } from "next/server";
import {
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
} from "../../../domain/security";
import type { User } from "../../../domain/types";
import {
  activateStudentFreeTrial,
  flushPendingPgWrites,
  getStudentPlanContext,
  hydrateStoreFromPostgres,
  hydrateUserByIdFromPostgres,
  listUsers,
  submitProUpgradeRequest,
} from "../../../repositories/store";

function stripSafeUser(user: User): Omit<User, "passwordHash"> {
  const copy = { ...user };
  delete copy.passwordHash;
  return copy;
}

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
    const session = readVerifiedSessionFromRequest(request);
    if (session?.type === "student") {
      const hydrated = await hydrateUserByIdFromPostgres(session.id);
      if (!hydrated) await hydrateStoreFromPostgres();
    } else {
      await hydrateStoreFromPostgres();
    }

    const parsedReq = await parseBoundedJson<{
      action?: "activate_free_trial" | "request_pro";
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

    if (parsedReq.data.action === "activate_free_trial") {
      if (!session || session.type !== "student") {
        return NextResponse.json(
          { error: "Please sign in as a student to start your 5-day free trial." },
          { status: 401 }
        );
      }
      try {
        const updatedUser = activateStudentFreeTrial(session.id);
        await flushPendingPgWrites();
        return NextResponse.json({
          ok: true,
          user: stripSafeUser(updatedUser),
          ...getStudentPlanContext(updatedUser.id),
        });
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? err.message
                : "Not eligible for 5-day free trial.",
          },
          { status: 403 }
        );
      }
    }

    const sessionUser =
      session?.type === "student"
        ? listUsers().find((u) => u.id === session.id)
        : undefined;
    const enforcedEmail = sessionUser?.email ?? (parsedReq.data.email ?? "");
    const enforcedName = sessionUser?.name || (parsedReq.data.name ?? "");

    const reqItem = submitProUpgradeRequest({
      userId: session?.type === "student" ? session.id : undefined,
      name: enforcedName,
      email: enforcedEmail,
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
