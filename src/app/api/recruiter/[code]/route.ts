import { NextResponse } from "next/server";
import { extractClientIpAddress } from "../../../../domain/security";
import { NO_STORE_HEADERS } from "../../../../lib/razorpay-checkout-handlers";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  getRecruiterShortlistByCode,
  hydrateInstitutionFromPostgres,
} from "../../../../repositories/store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const ip = extractClientIpAddress(request) || "local-client";
  const allowed = await checkDistributedRateLimit(`recruiter-shortlist:${ip}`, 45, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many shortlist lookups. Please wait a minute." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }
  const { code } = await params;
  const cleanCode = decodeURIComponent(code ?? "").trim();
  if (!/^[A-Za-z0-9_-]{2,40}$/.test(cleanCode)) {
    return NextResponse.json(
      { error: "Invalid campus code format" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  await hydrateInstitutionFromPostgres(cleanCode);
  const shortlist = getRecruiterShortlistByCode(cleanCode);
  if (!shortlist) {
    return NextResponse.json(
      { error: "Campus code not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }
  const totalCompletedTasks = shortlist.candidates.reduce(
    (sum, c) => sum + c.completedTasksCount,
    0
  );
  return NextResponse.json(
    {
      institutionName: shortlist.institutionName,
      institutionCode: shortlist.institutionCode,
      city: shortlist.city,
      liveRoomsSummary: shortlist.liveRoomsSummary,
      candidatesCount: shortlist.candidates.length,
      totalCompletedTasks,
      candidates: shortlist.candidates,
    },
    { headers: NO_STORE_HEADERS }
  );
}
