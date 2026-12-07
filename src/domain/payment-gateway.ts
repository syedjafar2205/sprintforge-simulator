import crypto from "crypto";
import { timingSafeSecretEquals } from "./security";

export interface RazorpayOrderResponse {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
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
  return env.RAZORPAY_KEY_ID!.trim();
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
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Payment gateway is not configured in this environment.");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: params.currency ?? "INR",
      receipt: params.receipt.slice(0, 40),
      notes: params.notes ?? {},
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `Razorpay order creation failed (${response.status})${errText ? `: ${errText.slice(0, 140)}` : ""}`
    );
  }
  return (await response.json()) as RazorpayOrderResponse;
}
