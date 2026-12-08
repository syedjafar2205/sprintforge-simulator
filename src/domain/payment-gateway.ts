import crypto from "crypto";
import Razorpay from "razorpay";
import { timingSafeSecretEquals } from "./security";

export const MIN_RAZORPAY_AMOUNT_PAISE = 100;

export class RazorpayGatewayError extends Error {
  statusCode: number;
  code?: string;

  constructor(message: string, statusCode = 500, code?: string) {
    super(message);
    this.name = "RazorpayGatewayError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface RazorpayOrderResponse {
  id: string;
  entity: "order";
  amount: number;
  amount_paid?: number;
  amount_due?: number;
  currency: string;
  receipt?: string;
  status: string;
  created_at?: number;
}

type RecordedOrderMeta = {
  amountPaise: number;
  userId?: string;
};

const recentOrders = new Map<string, RecordedOrderMeta>();

export function recordRazorpayOrderAmount(
  orderId: string,
  amountPaise: number,
  userId?: string
): void {
  if (!orderId) return;
  if (recentOrders.size >= 2000) {
    const firstKey = recentOrders.keys().next().value;
    if (firstKey) recentOrders.delete(firstKey);
  }
  recentOrders.set(orderId, { amountPaise, userId });
}

export function getRecordedRazorpayOrderAmount(orderId: string): number | undefined {
  return recentOrders.get(orderId)?.amountPaise;
}

export function getRecordedRazorpayOrderOwner(orderId: string): string | undefined {
  return recentOrders.get(orderId)?.userId;
}

export function isRazorpayConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim());
}

export function getRazorpayPublicKeyId(
  env: Record<string, string | undefined> = process.env
): string | null {
  if (!isRazorpayConfigured(env)) return null;
  return (
    env.RAZORPAY_KEY_ID?.trim() ||
    env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
    null
  );
}

export function createRazorpayClient(keyId: string, keySecret: string): Razorpay {
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export function computeRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpayPaymentSignature(
  params: {
    orderId: string;
    paymentId: string;
    signature: string;
  },
  secret = process.env.RAZORPAY_KEY_SECRET
): boolean {
  const cleanOrderId = params.orderId.trim();
  const cleanPaymentId = params.paymentId.trim();
  const cleanSig = params.signature.trim().toLowerCase();
  if (!cleanOrderId || !cleanPaymentId || !/^[0-9a-f]{64}$/.test(cleanSig)) {
    return false;
  }
  if (!secret?.trim()) return false;
  const expected = computeRazorpayPaymentSignature(
    cleanOrderId,
    cleanPaymentId,
    secret.trim()
  );
  return timingSafeSecretEquals(cleanSig, expected);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  headerSignature: string | null | undefined,
  webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
): boolean {
  const cleanSig = (headerSignature ?? "").trim().toLowerCase();
  if (!rawBody || !/^[0-9a-f]{64}$/.test(cleanSig)) return false;
  const secret = webhookSecret?.trim();
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  return timingSafeSecretEquals(cleanSig, expected);
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency?: "INR";
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  if (
    !Number.isFinite(params.amountPaise) ||
    !Number.isInteger(params.amountPaise) ||
    params.amountPaise < MIN_RAZORPAY_AMOUNT_PAISE
  ) {
    throw new RazorpayGatewayError(
      `Amount must be an integer >= ${MIN_RAZORPAY_AMOUNT_PAISE} paise.`,
      400,
      "INVALID_AMOUNT"
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new RazorpayGatewayError(
      "Live payment checkout awaits gateway keys in deployment settings (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET).",
      503,
      "GATEWAY_NOT_CONFIGURED"
    );
  }

  try {
    const client = createRazorpayClient(keyId, keySecret);
    const created = await client.orders.create({
      amount: params.amountPaise,
      currency: params.currency ?? "INR",
      receipt: params.receipt.slice(0, 40),
      notes: params.notes ?? {},
    });
    const order: RazorpayOrderResponse = {
      id: String(created.id),
      entity: "order",
      amount: Number(created.amount),
      amount_paid:
        typeof created.amount_paid === "number" ? created.amount_paid : undefined,
      amount_due:
        typeof created.amount_due === "number" ? created.amount_due : undefined,
      currency: String(created.currency ?? params.currency ?? "INR"),
      receipt: created.receipt ? String(created.receipt) : undefined,
      status: String(created.status ?? "created"),
      created_at:
        typeof created.created_at === "number" ? created.created_at : undefined,
    };
    recordRazorpayOrderAmount(order.id, order.amount, params.notes?.userId);
    return order;
  } catch (err) {
    if (err instanceof RazorpayGatewayError) throw err;
    const sdkErr = err as {
      statusCode?: number;
      error?: { description?: string; code?: string };
      message?: string;
    };
    const upstreamStatus = sdkErr?.statusCode;
    const desc =
      sdkErr?.error?.description ||
      sdkErr?.message ||
      "Razorpay order creation failed.";
    if (upstreamStatus === 401 || upstreamStatus === 403) {
      throw new RazorpayGatewayError(
        `Razorpay authentication failed (${upstreamStatus}): ${desc}`,
        401,
        "RAZORPAY_AUTH_FAILED"
      );
    }
    throw new RazorpayGatewayError(
      `Razorpay API error${upstreamStatus ? ` (${upstreamStatus})` : ""}: ${desc}`,
      500,
      "RAZORPAY_API_ERROR"
    );
  }
}
