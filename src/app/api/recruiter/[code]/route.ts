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
  "Cache-Control": "private, no-store, max-age=0",
};
const MAX_CANDIDATES_PAGE = 50;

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

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? MAX_CANDIDATES_PAGE);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_CANDIDATES_PAGE, Math.floor(rawLimit)))
    : MAX_CANDIDATES_PAGE;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

  const cacheKey = `recruiter:${cleanCode.toUpperCase()}`;
  let basePayload = getCachedValue<{
    institutionName: string;
    institutionCode: string;
    city: string;
    liveRoomsSummary: unknown;
    candidatesCount: number;
    totalCompletedTasks: number;
    candidates: unknown[];
  }>(cacheKey);
  if (!basePayload) {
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
    basePayload = {
      institutionName: shortlist.institutionName,
      institutionCode: shortlist.institutionCode,
      city: shortlist.city,
      liveRoomsSummary: shortlist.liveRoomsSummary,
      candidatesCount: shortlist.candidates.length,
      totalCompletedTasks,
      candidates: shortlist.candidates,
    };
    setCachedValue(cacheKey, basePayload, RECRUITER_CACHE_TTL_MS);
  }
  const pagedCandidates = basePayload.candidates.slice(offset, offset + limit);
  return NextResponse.json(
    {
      ...basePayload,
      candidates: pagedCandidates,
      limit,
      offset,
      hasMore: offset + pagedCandidates.length < basePayload.candidatesCount,
    },
    { headers: RECRUITER_CACHE_HEADERS }
  );
}
