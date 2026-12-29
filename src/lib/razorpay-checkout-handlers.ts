import { NextResponse } from "next/server";
import {
  MIN_RAZORPAY_AMOUNT_PAISE,
  RazorpayGatewayError,
  createRazorpayOrder,
  getRazorpayPublicKeyId,
  getRecordedRazorpayOrderAmount,
  getRecordedRazorpayOrderOwner,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from "../domain/payment-gateway";
import {
  PRICING_PLANS,
  getStudentSessionPlanClaim,
  getUserPlanStatus,
  resolveProDurationDaysFromAmountPaise,
  resolveProPlanOption,
} from "../domain/plans";
import {
  extractClientIpAddress,
  isHttpsRequest,
  readVerifiedSessionFromRequest,
  signSessionToken,
} from "../domain/security";
import { SESSION_COOKIE_TTL_MS } from "../domain/session-idle";
import { invalidateCachePrefix } from "./response-cache";
import type { User } from "../domain/types";
import {
  activateStudentProSubscription,
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  hydrateUserByIdFromPostgres,
  listUsers,
  syncCommittedProSubscription,
} from "../repositories/store";
import { checkDistributedRateLimit } from "../repositories/auth-state";
import {
  claimPaymentAndActivateUserAtomically,
  getRazorpayOrderFromPostgres,
  recordRazorpayOrderInPostgres,
} from "../repositories/pg-adapter";
import { getOrCreateRequestId, logStructuredEvent } from "./logger";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
} as const;

export function stripUserPassword(user: User): Omit<User, "passwordHash"> {
  const safe = { ...user };
  delete safe.passwordHash;
  return safe;
}

export function getBillingCookieOptions(request: Request) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_COOKIE_TTL_MS / 1000),
  };
}

export async function resolveAuthenticatedStudent(request: Request): Promise<
  | { ok: true; student: User; clientIp: string }
  | { ok: false; response: NextResponse }
> {
  const clientIp = extractClientIpAddress(request);
  if (!(await checkDistributedRateLimit(`pricing:${clientIp}`, 40, 60_000))) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Too many payment requests. Please wait a minute." },
        { status: 429, headers: NO_STORE_HEADERS }
      ),
    };
  }

  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sign in or register as a student first to select or pay for a plan." },
        { status: 401, headers: NO_STORE_HEADERS }
      ),
    };
  }

  const userFromPg = await hydrateUserByIdFromPostgres(session.id);
  if (!userFromPg) {
    await ensurePostgresSeededOnce();
  }
  const student = listUsers().find(
    (u) => u.id === session.id && u.userType === "student"
  );
  if (!student) {
    const missingRes = NextResponse.json(
      { error: "Session account not found or reset. Please sign in or register again." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
    missingRes.cookies.delete("roleloop_session");
    return { ok: false, response: missingRes };
  }

  return { ok: true, student, clientIp };
}

export async function handleCreateOrderRequest(
  request: Request,
  body: {
    planId?: string;
    amount?: number;
    currency?: string;
    receipt?: string;
  } = {}
): Promise<NextResponse> {
  const resolved = await resolveAuthenticatedStudent(request);
  if (!resolved.ok) return resolved.response;
  const { student } = resolved;

  const verifyAllowed = await checkDistributedRateLimit(
    `rzp-verify:${student.id}`,
    20,
    60_000
  );
  if (!verifyAllowed) {
    return NextResponse.json(
      { error: "Too many payment verification attempts. Please wait a minute." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Live payment checkout awaits gateway keys in deployment settings (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET).",
        code: "GATEWAY_NOT_CONFIGURED",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const selectedPlan = resolveProPlanOption(body.planId);
  const requiredProPaise = selectedPlan.priceInr * 100;
  const requestedAmount =
    body.amount !== undefined ? Number(body.amount) : requiredProPaise;
  if (
    !Number.isFinite(requestedAmount) ||
    !Number.isInteger(requestedAmount) ||
    requestedAmount !== requiredProPaise
  ) {
    return NextResponse.json(
      {
        error: `Invalid order amount. ${selectedPlan.name} requires exact payment of ₹${selectedPlan.priceInr}.`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  const rawAmount = requiredProPaise;

  const currency = body.currency === "INR" || !body.currency ? "INR" : null;
  if (!currency) {
    return NextResponse.json(
      { error: "Only INR currency is supported." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const receipt =
    typeof body.receipt === "string" && body.receipt.trim()
      ? body.receipt.trim().slice(0, 40)
      : `rl_${student.id.slice(-14)}_${Date.now().toString(36)}`;

  try {
    const order = await createRazorpayOrder({
      amountPaise: rawAmount,
      currency,
      receipt,
      notes: {
        userId: student.id,
        email: student.email,
        plan: selectedPlan.id,
      },
    });
    if (process.env.DATABASE_URL && !process.env.VITEST) {
      let saved = await recordRazorpayOrderInPostgres(order.id, student.id, order.amount);
      if (!saved) {
        saved = await recordRazorpayOrderInPostgres(order.id, student.id, order.amount);
      }
      if (!saved) {
        return NextResponse.json(
          { error: "Unable to persist payment order. Please retry checkout." },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
    }
    return NextResponse.json(
      {
        ok: true,
        order_id: order.id,
        orderId: order.id,
        amount: order.amount,
        amountPaise: order.amount,
        currency: order.currency,
        keyId: getRazorpayPublicKeyId(),
        prefill: {
          name: student.name,
          email: student.email,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof RazorpayGatewayError) {
      return NextResponse.json(
        { error: err.message, ...(err.code ? { code: err.code } : {}) },
        { status: err.statusCode, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create Razorpay order" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function handleVerifyPaymentRequest(
  request: Request,
  body: {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    order_id?: string;
    payment_id?: string;
    signature?: string;
  }
): Promise<NextResponse> {
  const resolved = await resolveAuthenticatedStudent(request);
  if (!resolved.ok) return resolved.response;
  const { student } = resolved;

  const verifyAllowed = await checkDistributedRateLimit(
    `rzp-verify:${student.id}`,
    20,
    60_000
  );
  if (!verifyAllowed) {
    return NextResponse.json(
      { error: "Too many payment verification attempts. Please wait a minute." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const orderId = String(body.razorpay_order_id ?? body.order_id ?? "").trim();
  const paymentId = String(body.razorpay_payment_id ?? body.payment_id ?? "").trim();
  const signature = String(body.razorpay_signature ?? body.signature ?? "").trim();

  if (!orderId || !paymentId || !signature) {
    return NextResponse.json(
      { error: "Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifyRazorpayPaymentSignature({ orderId, paymentId, signature })) {
    return NextResponse.json(
      { error: "Payment signature verification failed. Please retry checkout." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const requiredProPaise = PRICING_PLANS.pro.priceInr * 100;
  const usingRemotePg = Boolean(process.env.DATABASE_URL && !process.env.VITEST);
  let recordedAmount = getRecordedRazorpayOrderAmount(orderId);
  let orderOwnerId = getRecordedRazorpayOrderOwner(orderId);
  if ((recordedAmount === undefined || !orderOwnerId) && usingRemotePg) {
    const remoteOrder = await getRazorpayOrderFromPostgres(orderId);
    if (remoteOrder) {
      recordedAmount = recordedAmount ?? remoteOrder.amountPaise;
      orderOwnerId = orderOwnerId ?? remoteOrder.userId;
    }
  }
  if (usingRemotePg && (recordedAmount === undefined || !orderOwnerId)) {
    return NextResponse.json(
      { error: "Unable to verify order record right now. Please retry shortly." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
  if (recordedAmount !== undefined && recordedAmount < requiredProPaise) {
    return NextResponse.json(
      { error: "Order amount is below the required RoleLoop Pro plan price." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (orderOwnerId && orderOwnerId !== student.id) {
    return NextResponse.json(
      { error: "This Razorpay order belongs to a different student account." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const requestId = getOrCreateRequestId(request);
  const durationDays = resolveProDurationDaysFromAmountPaise(recordedAmount);
  let alreadyProcessedForSameUser = false;
  let committedAtomicUser: User | null = null;
  if (usingRemotePg) {
    const nowMs = Date.now();
    const prevEndMs = student.proExpiresAt ? Date.parse(student.proExpiresAt) : NaN;
    const baseMs = Number.isFinite(prevEndMs) && prevEndMs > nowMs ? prevEndMs : nowMs;
    const candidateUser: User = {
      ...student,
      planTier: "pro",
      planSelectionPending: false,
      proActivatedAt: new Date(nowMs).toISOString(),
      proExpiresAt: new Date(baseMs + durationDays * 86_400_000).toISOString(),
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
    };
    const atomic = await claimPaymentAndActivateUserAtomically({
      paymentId,
      orderId,
      userId: student.id,
      amountPaise: recordedAmount ?? requiredProPaise,
      updatedUser: candidateUser,
    });
    if (!atomic) {
      logStructuredEvent({
        level: "error",
        event: "payment.atomic_claim_unavailable",
        requestId,
        route: "/api/verify-payment",
        status: 503,
        meta: { userId: student.id, durationDays },
      });
      return NextResponse.json(
        { error: "Payment verification storage unavailable. Please retry shortly.", requestId },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    if (atomic.status === "claimed_by_other") {
      logStructuredEvent({
        level: "warn",
        event: "payment.replay_rejected",
        requestId,
        route: "/api/verify-payment",
        status: 409,
        meta: { userId: student.id },
      });
      return NextResponse.json(
        {
          error:
            "Payment replay detected: this Razorpay payment ID has already been claimed by another account.",
          requestId,
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (atomic.status === "already_processed") {
      alreadyProcessedForSameUser = true;
    } else {
      committedAtomicUser = candidateUser;
    }
  }

  let upgraded: User;
  if (alreadyProcessedForSameUser) {
    upgraded = (await hydrateUserByIdFromPostgres(student.id)) ?? student;
  } else if (committedAtomicUser) {
    upgraded = syncCommittedProSubscription({
      user: committedAtomicUser,
      paymentId,
      durationDays,
    });
    await flushPendingPgWrites();
  } else {
    try {
      upgraded = activateStudentProSubscription({
        userId: student.id,
        email: student.email,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        durationDays,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Payment could not be applied.";
      if (/replay|already been claimed/i.test(message)) {
        return NextResponse.json(
          { error: message },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
      throw err;
    }
    await flushPendingPgWrites();
  }
  invalidateCachePrefix(`daily:${upgraded.id}`);
  const planClaim = getStudentSessionPlanClaim(upgraded);
  const res = NextResponse.json(
    {
      ok: true,
      verified: true,
      user: stripUserPassword(upgraded),
      planStatus: getUserPlanStatus(upgraded),
      redirectTo: "/home",
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  res.cookies.set(
    "roleloop_session",
    signSessionToken({ id: upgraded.id, type: "student", ...planClaim }, SESSION_COOKIE_TTL_MS),
    getBillingCookieOptions(request)
  );
  return res;
}
