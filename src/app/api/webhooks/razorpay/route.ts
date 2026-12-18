import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "../../../../domain/payment-gateway";
import { resolveProDurationDaysFromAmountPaise } from "../../../../domain/plans";
import { claimProcessedPaymentInPostgres } from "../../../../repositories/pg-adapter";
import {
  activateStudentProSubscription,
  flushPendingPgWrites,
  hydrateUserByEmailFromPostgres,
  hydrateUserByIdFromPostgres,
  listUsers,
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

    if (
      resolvedStudent &&
      process.env.DATABASE_URL &&
      !process.env.VITEST
    ) {
      const pgClaim = await claimProcessedPaymentInPostgres({
        paymentId,
        orderId: orderId || "webhook-order",
        userId: resolvedStudent.id,
        amountPaise: payment.amount,
      });
      if (!pgClaim) {
        return NextResponse.json(
          { error: "Payment ledger temporarily unavailable." },
          { status: 503 }
        );
      }
      if (!pgClaim.claimed) {
        if (pgClaim.alreadyProcessed && pgClaim.existingUserId === resolvedStudent.id) {
          return NextResponse.json({ ok: true, idempotent: true });
        }
        return NextResponse.json(
          { error: "Payment ID already claimed by a different account." },
          { status: 409 }
        );
      }
    }

    activateStudentProSubscription({
      userId,
      email,
      razorpayOrderId: orderId || "webhook-order",
      razorpayPaymentId: paymentId,
      durationDays: resolveProDurationDaysFromAmountPaise(payment.amount),
    });
    await flushPendingPgWrites();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Webhook processing error" },
      { status: 400 }
    );
  }
}
