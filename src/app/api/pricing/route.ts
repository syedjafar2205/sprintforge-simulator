import { NextResponse } from "next/server";
import {
  createRazorpayOrder,
  getRazorpayPublicKeyId,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from "../../../domain/payment-gateway";
import {
  PRICING_PLANS,
  getStudentSessionPlanClaim,
  getUserPlanStatus,
} from "../../../domain/plans";
import {
  DEFAULT_SESSION_TTL_MS,
  checkRateLimit,
  extractClientIpAddress,
  isHttpsRequest,
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  signSessionToken,
} from "../../../domain/security";
import type { User } from "../../../domain/types";
import {
  activateStudentFreeTrial,
  activateStudentProSubscription,
  flushPendingPgWrites,
  getStudentPlanContext,
  hydrateStoreFromPostgres,
  hydrateTrialIpsFromPostgres,
  hydrateUserByIdFromPostgres,
  listUsers,
} from "../../../repositories/store";

function stripPassword(user: User): Omit<User, "passwordHash"> {
  const safe = { ...user };
  delete safe.passwordHash;
  return safe;
}

function getCookieOptions(request: Request) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(DEFAULT_SESSION_TTL_MS / 1000),
  };
}

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  const clientIp = extractClientIpAddress(request);
  await hydrateTrialIpsFromPostgres();
  let studentId: string | undefined;
  let staleCookie = false;
  if (session?.type === "student") {
    const user = await hydrateUserByIdFromPostgres(session.id);
    if (!user) {
      await hydrateStoreFromPostgres();
    }
    const found = listUsers().find(
      (u) => u.id === session.id && u.userType === "student"
    );
    if (found) {
      studentId = session.id;
    } else {
      staleCookie = true;
    }
  }
  const res = NextResponse.json(
    {
      ...getStudentPlanContext(studentId, clientIp),
      razorpayConfigured: isRazorpayConfigured(),
      razorpayKeyId: getRazorpayPublicKeyId(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
  if (staleCookie) {
    res.cookies.delete("roleloop_session");
  }
  return res;
}

export async function POST(request: Request) {
  const clientIp = extractClientIpAddress(request);
  if (!checkRateLimit(`pricing:${clientIp}`, 40, 60_000)) {
    return NextResponse.json(
      { error: "Too many pricing requests. Please wait a minute." },
      { status: 429 }
    );
  }

  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json(
      { error: "Sign in or register as a student first to select or pay for a plan." },
      { status: 401 }
    );
  }

  const parsed = await parseBoundedJson<{
    action?: "activate_free_trial" | "create_razorpay_order" | "verify_razorpay_payment";
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.data;

  await hydrateTrialIpsFromPostgres();
  const userFromPg = await hydrateUserByIdFromPostgres(session.id);
  if (!userFromPg) {
    await hydrateStoreFromPostgres();
  }
  const student = listUsers().find(
    (u) => u.id === session.id && u.userType === "student"
  );
  if (!student) {
    const missingRes = NextResponse.json(
      { error: "Session account not found or reset. Please sign in or register again." },
      { status: 401 }
    );
    missingRes.cookies.delete("roleloop_session");
    return missingRes;
  }

  try {
    if (body.action === "activate_free_trial") {
      const updatedUser = activateStudentFreeTrial(session.id, clientIp);
      await flushPendingPgWrites();
      const planClaim = getStudentSessionPlanClaim(updatedUser);
      const res = NextResponse.json({
        ok: true,
        user: stripPassword(updatedUser),
        planStatus: getUserPlanStatus(updatedUser),
        redirectTo: "/workspace",
      });
      res.cookies.set(
        "roleloop_session",
        signSessionToken({ id: updatedUser.id, type: "student", ...planClaim }),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "create_razorpay_order") {
      if (!isRazorpayConfigured()) {
        return NextResponse.json(
          {
            error:
              "Live payment checkout awaits gateway keys in deployment settings (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET).",
            code: "GATEWAY_NOT_CONFIGURED",
          },
          { status: 503 }
        );
      }
      const amountPaise = PRICING_PLANS.pro.priceInr * 100;
      const order = await createRazorpayOrder({
        amountPaise,
        currency: "INR",
        receipt: `rl_${student.id.slice(-14)}_${Date.now().toString(36)}`,
        notes: {
          userId: student.id,
          email: student.email,
          plan: "pro_monthly",
        },
      });
      return NextResponse.json({
        ok: true,
        orderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
        keyId: getRazorpayPublicKeyId(),
        prefill: {
          name: student.name,
          email: student.email,
        },
      });
    }

    if (body.action === "verify_razorpay_payment") {
      const orderId = String(body.razorpay_order_id ?? "");
      const paymentId = String(body.razorpay_payment_id ?? "");
      const signature = String(body.razorpay_signature ?? "");
      if (!verifyRazorpayPaymentSignature({ orderId, paymentId, signature })) {
        return NextResponse.json(
          { error: "Payment signature verification failed. Please retry checkout." },
          { status: 400 }
        );
      }

      const isDemoStudent = Boolean(student.isSandboxTester || student.isDemoAdvanceEnabled);
      const upgraded = activateStudentProSubscription({
        userId: student.id,
        email: student.email,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
      });
      await flushPendingPgWrites();
      const planClaim = getStudentSessionPlanClaim(upgraded);
      const res = NextResponse.json(
        {
          ok: true,
          demoPaymentPreview: isDemoStudent,
          user: stripPassword(upgraded),
          planStatus: getUserPlanStatus(upgraded),
          redirectTo: "/workspace",
        },
        {
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
      res.cookies.set(
        "roleloop_session",
        signSessionToken({ id: upgraded.id, type: "student", ...planClaim }),
        getCookieOptions(request)
      );
      return res;
    }

    return NextResponse.json({ error: "Invalid pricing action" }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Pricing request failed";
    const status = /not eligible|already used|already has|limit exceeded|ip address/i.test(msg)
      ? 403
      : 400;
    const code = /limit exceeded|ip address/i.test(msg) ? "IP_TRIAL_EXCEEDED" : undefined;
    return NextResponse.json({ error: msg, ...(code ? { code } : {}) }, { status });
  }
}
