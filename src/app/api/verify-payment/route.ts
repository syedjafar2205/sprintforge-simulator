import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../domain/security";
import {
  NO_STORE_HEADERS,
  handleVerifyPaymentRequest,
} from "../../../lib/razorpay-checkout-handlers";

export async function POST(request: Request) {
  const parsed = await parseBoundedJson<{
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    order_id?: string;
    payment_id?: string;
    signature?: string;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE_HEADERS }
    );
  }
  return handleVerifyPaymentRequest(request, parsed.data);
}
