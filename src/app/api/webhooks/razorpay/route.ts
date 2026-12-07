import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "../../../../domain/payment-gateway";
import {
  activateStudentProSubscription,
  flushPendingPgWrites,
  hydrateStoreFromPostgres,
  hydrateUserByEmailFromPostgres,
  hydrateUserByIdFromPostgres,
} from "../../../../repositories/store";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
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
  const sig = request.headers.get("x-razorpay-signature");
  const rawBody = await request.text();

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
    const paymentId = payment?.id ?? "";
    const orderId = payment?.order_id ?? order?.id ?? "";
    const userId = payment?.notes?.userId ?? order?.notes?.userId;
    const email = payment?.notes?.email ?? order?.notes?.email ?? payment?.email;

    if (userId) {
      await hydrateUserByIdFromPostgres(userId);
    } else if (email) {
      await hydrateUserByEmailFromPostgres(email);
    } else {
      await hydrateStoreFromPostgres();
    }

    if (!userId && !email) {
      return NextResponse.json({ ok: true, skipped: "no_customer_ref" });
    }

    activateStudentProSubscription({
      userId,
      email,
      razorpayOrderId: orderId || "webhook-order",
      razorpayPaymentId: paymentId || `wh-${Date.now()}`,
    });
    await flushPendingPgWrites();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing error" },
      { status: 400 }
    );
  }
}
