import { NextResponse } from "next/server";
import {
  getRazorpayPublicKeyId,
  isRazorpayConfigured,
} from "../../../domain/payment-gateway";
import {
  getStudentSessionPlanClaim,
  getUserPlanStatus,
} from "../../../domain/plans";
import {
  extractClientIpAddress,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  signSessionToken,
} from "../../../domain/security";
import {
  NO_STORE_HEADERS,
  getBillingCookieOptions,
  handleCreateOrderRequest,
  handleVerifyPaymentRequest,
  resolveAuthenticatedStudent,
  stripUserPassword,
} from "../../../lib/razorpay-checkout-handlers";
import { getCachedValue, setCachedValue } from "../../../lib/response-cache";
import {
  activateStudentFreeTrial,
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getStudentPlanContext,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  const clientIp = extractClientIpAddress(request);
  let studentId: string | undefined;
  let hydratedStudent: ReturnType<typeof listUsers>[number] | undefined;
  let staleCookie = false;
  if (session?.type === "student") {
    let user: ReturnType<typeof listUsers>[number] | null = null;
    let dbUnavailable = false;
    try {
      user = await hydrateUserByIdFromPostgres(session.id, { throwOnDbError: true });
    } catch (err) {
      dbUnavailable = true;
      console.warn("GET /api/pricing transient DB error:", err instanceof Error ? err.message : String(err));
    }
    if (!user && !dbUnavailable) {
      await ensurePostgresSeededOnce();
    }
    const found =
      user && user.userType === "student"
        ? user
        : listUsers().find((u) => u.id === session.id && u.userType === "student");
    if (found) {
      studentId = session.id;
      hydratedStudent = found;
    } else if (!dbUnavailable) {
      staleCookie = true;
    }
  }
  if (!studentId && !staleCookie) {
    const publicCacheKey = "pricing:public";
    const cachedPublic = getCachedValue<Record<string, unknown>>(publicCacheKey);
    if (cachedPublic) {
      return NextResponse.json(cachedPublic, {
        headers: {
          "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
          Vary: "Cookie",
        },
      });
    }
    const payload = {
      ...getStudentPlanContext(undefined, clientIp),
      razorpayConfigured: isRazorpayConfigured(),
      razorpayKeyId: getRazorpayPublicKeyId(),
    };
    setCachedValue(publicCacheKey, payload, 45_000);
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
        Vary: "Cookie",
      },
    });
  }
  const res = NextResponse.json(
    {
      ...getStudentPlanContext(hydratedStudent ? studentId : undefined, clientIp),
      razorpayConfigured: isRazorpayConfigured(),
      razorpayKeyId: getRazorpayPublicKeyId(),
    },
    { headers: NO_STORE_HEADERS }
  );
  if (staleCookie) {
    res.cookies.delete("roleloop_session");
  }
  return res;
}

export async function POST(request: Request) {
  const parsed = await parseBoundedJson<{
    action?: "activate_free_trial" | "create_razorpay_order" | "verify_razorpay_payment";
    planId?: string;
    campusEventCode?: string;
    amount?: number;
    currency?: string;
    receipt?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE_HEADERS }
    );
  }
  const body = parsed.data;

  try {
    if (body.action === "create_razorpay_order") {
      return await handleCreateOrderRequest(request, {
        planId: body.planId,
        amount: body.amount,
        currency: body.currency,
        receipt: body.receipt,
      });
    }

    if (body.action === "verify_razorpay_payment") {
      return await handleVerifyPaymentRequest(request, body);
    }

    if (body.action === "activate_free_trial") {
      const resolved = await resolveAuthenticatedStudent(request);
      if (!resolved.ok) return resolved.response;

      const updatedUser = activateStudentFreeTrial(
        resolved.student.id,
        resolved.clientIp,
        body.campusEventCode
      );
      await flushPendingPgWrites();
      const planClaim = getStudentSessionPlanClaim(updatedUser);
      const targetRedirect = "/home";
      const res = NextResponse.json(
        {
          ok: true,
          user: stripUserPassword(updatedUser),
          planStatus: getUserPlanStatus(updatedUser),
          redirectTo: targetRedirect,
        },
        { headers: NO_STORE_HEADERS }
      );
      res.cookies.set(
        "roleloop_session",
        signSessionToken({ id: updatedUser.id, type: "student", ...planClaim }),
        getBillingCookieOptions(request)
      );
      return res;
    }

    return NextResponse.json(
      { error: "Invalid pricing action" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Pricing request failed";
    const status = /not eligible|already used|already has|limit exceeded|ip address/i.test(
      msg
    )
      ? 403
      : 400;
    const code = /limit exceeded|ip address/i.test(msg)
      ? "IP_TRIAL_EXCEEDED"
      : undefined;
    return NextResponse.json(
      { error: msg, ...(code ? { code } : {}) },
      { status, headers: NO_STORE_HEADERS }
    );
  }
}
