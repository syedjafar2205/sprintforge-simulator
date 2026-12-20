import { NextResponse } from "next/server";
import { extractClientIpAddress } from "../../../../domain/security";
import { NO_STORE_HEADERS } from "../../../../lib/razorpay-checkout-handlers";
import { getCachedValue, setCachedValue } from "../../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  getRecruiterShortlistByCode,
  hydrateInstitutionFromPostgres,
} from "../../../../repositories/store";

const RECRUITER_CACHE_TTL_MS = 45_000;
const RECRUITER_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
};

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

  const cacheKey = `recruiter:${cleanCode.toUpperCase()}`;
  const cached = getCachedValue<Record<string, unknown>>(cacheKey);
  if (cached) {
    return NextResponse.json(cached, { headers: RECRUITER_CACHE_HEADERS });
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
  const payload = {
    institutionName: shortlist.institutionName,
    institutionCode: shortlist.institutionCode,
    city: shortlist.city,
    liveRoomsSummary: shortlist.liveRoomsSummary,
    candidatesCount: shortlist.candidates.length,
    totalCompletedTasks,
    candidates: shortlist.candidates,
  };
  setCachedValue(cacheKey, payload, RECRUITER_CACHE_TTL_MS);
  return NextResponse.json(payload, { headers: RECRUITER_CACHE_HEADERS });
}
