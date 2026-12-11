import { NextResponse } from "next/server";
import { parseBoundedJson } from "../../../domain/security";
import {
  NO_STORE_HEADERS,
  handleCreateOrderRequest,
} from "../../../lib/razorpay-checkout-handlers";

export async function POST(request: Request) {
  const parsed = await parseBoundedJson<{
    planId?: string;
    amount?: number;
    currency?: string;
    receipt?: string;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE_HEADERS }
    );
  }
  return handleCreateOrderRequest(request, parsed.data);
}
