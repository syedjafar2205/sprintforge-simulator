import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "../../../../domain/payment-gateway";
import { resolveProDurationDaysFromAmountPaise } from "../../../../domain/plans";
import { claimPaymentAndActivateUserAtomically } from "../../../../repositories/pg-adapter";
import { getOrCreateRequestId, logStructuredEvent } from "../../../../lib/logger";
import { invalidateCachePrefix } from "../../../../lib/response-cache";
import {
  activateStudentProSubscription,
  flushPendingPgWrites,
  hydrateUserByEmailFromPostgres,
  hydrateUserByIdFromPostgres,
  listUsers,
  syncCommittedProSubscription,
} from "../../../../repositories/store";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        email?: string;
        notes?: {
          userId?: string;
          email?: string;
        };
      };
    };
    order?: {
      entity?: {
        id?: string;
        notes?: {
          userId?: string;
          email?: string;
        };
      };
    };
  };
}

export async function POST(request: Request) {
  const MAX_WEBHOOK_BYTES = 262_144;
  const lenHeader = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(lenHeader) && lenHeader > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload too large" },
      { status: 413 }
    );
  }

  const sig = request.headers.get("x-razorpay-signature");
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload too large" },
      { status: 413 }
    );
  }

  if (!verifyRazorpayWebhookSignature(rawBody, sig)) {
    return NextResponse.json(
      { error: "Invalid payment webhook signature" },
      { status: 401 }
    );
  }

  try {
    const parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
    const event = parsed.event ?? "";
    if (event !== "payment.captured" && event !== "order.paid") {
      return NextResponse.json({ ok: true, ignored: event });
    }

    const payment = parsed.payload?.payment?.entity;
    const order = parsed.payload?.order?.entity;
    const paymentId = (payment?.id ?? "").trim();
    const orderId = (payment?.order_id ?? order?.id ?? "").trim();
    const userId = payment?.notes?.userId ?? order?.notes?.userId;
    const email = payment?.notes?.email ?? order?.notes?.email ?? payment?.email;

    if (!userId && !email) {
      return NextResponse.json({ ok: true, skipped: "no_customer_ref" });
    }

    if (!paymentId) {
      return NextResponse.json(
        { error: "Webhook payload missing payment id." },
        { status: 400 }
      );
    }

    if (typeof payment?.amount !== "number" || !Number.isFinite(payment.amount) || payment.amount < 19900) {
      return NextResponse.json(
        { error: "Webhook payment amount missing or below required RoleLoop Pro price." },
        { status: 400 }
      );
    }

    const currency = (payment as { currency?: string } | undefined)?.currency;
    if (currency !== undefined && String(currency).toUpperCase() !== "INR") {
      return NextResponse.json(
        { error: "Webhook payment currency must be INR." },
        { status: 400 }
      );
    }

    if (userId) {
      await hydrateUserByIdFromPostgres(userId);
    } else if (email) {
      await hydrateUserByEmailFromPostgres(email);
    }

    const cleanEmail = (email ?? "").trim().toLowerCase();
    const resolvedStudent =
      (userId
        ? listUsers().find((u) => u.id === userId && u.userType === "student")
        : undefined) ??
      (cleanEmail
        ? listUsers().find(
            (u) => u.email.trim().toLowerCase() === cleanEmail && u.userType === "student"
          )
        : undefined);

    const requestId = getOrCreateRequestId(request);
    const durationDays = resolveProDurationDaysFromAmountPaise(payment.amount);
    if (
      resolvedStudent &&
      process.env.DATABASE_URL &&
      !process.env.VITEST
    ) {
      const nowMs = Date.now();
      const prevEndMs = resolvedStudent.proExpiresAt ? Date.parse(resolvedStudent.proExpiresAt) : NaN;
      const baseMs = Number.isFinite(prevEndMs) && prevEndMs > nowMs ? prevEndMs : nowMs;
      const candidateUser = {
        ...resolvedStudent,
        planTier: "pro" as const,
        planSelectionPending: false,
        proActivatedAt: new Date(nowMs).toISOString(),
        proExpiresAt: new Date(baseMs + durationDays * 86_400_000).toISOString(),
        razorpayOrderId: orderId || "webhook-order",
        razorpayPaymentId: paymentId,
      };
      const atomic = await claimPaymentAndActivateUserAtomically({
        paymentId,
        orderId: orderId || "webhook-order",
        userId: resolvedStudent.id,
        amountPaise: payment.amount,
        updatedUser: candidateUser,
      });
      if (!atomic) {
        logStructuredEvent({
          level: "error",
          event: "webhook.razorpay_atomic_claim_unavailable",
          requestId,
          route: "/api/webhooks/razorpay",
          status: 503,
          meta: { userId: resolvedStudent.id, durationDays },
        });
        return NextResponse.json(
          { error: "Payment ledger temporarily unavailable.", requestId },
          { status: 503 }
        );
      }
      if (atomic.status === "already_processed") {
        return NextResponse.json({ ok: true, idempotent: true });
      }
      if (atomic.status === "claimed_by_other") {
        logStructuredEvent({
          level: "warn",
          event: "webhook.razorpay_replay_rejected",
          requestId,
          route: "/api/webhooks/razorpay",
          status: 409,
          meta: { userId: resolvedStudent.id },
        });
        return NextResponse.json(
          { error: "Payment ID already claimed by a different account.", requestId },
          { status: 409 }
        );
      }
      // Atomic Postgres transaction already persisted candidateUser; sync memory & notify without a duplicate user write.
      syncCommittedProSubscription({
        user: candidateUser,
        paymentId,
        durationDays,
      });
      await flushPendingPgWrites();
    } else {
      activateStudentProSubscription({
        userId,
        email,
        razorpayOrderId: orderId || "webhook-order",
        razorpayPaymentId: paymentId,
        durationDays,
      });
      await flushPendingPgWrites();
    }
    invalidateCachePrefix(userId ? `daily:${userId}` : "daily:");
    logStructuredEvent({
      level: "info",
      event: "webhook.razorpay_activated",
      requestId,
      route: "/api/webhooks/razorpay",
      status: 200,
      meta: { durationDays },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const requestId = getOrCreateRequestId(request);
    logStructuredEvent({
      level: "error",
      event: "webhook.razorpay_processing_error",
      requestId,
      route: "/api/webhooks/razorpay",
      status: 400,
      meta: { err },
    });
    return NextResponse.json(
      { error: "Webhook processing error", requestId },
      { status: 400 }
    );
  }
}
