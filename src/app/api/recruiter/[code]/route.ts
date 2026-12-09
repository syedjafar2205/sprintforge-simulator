import { NextResponse } from "next/server";
import { NO_STORE_HEADERS } from "../../../../lib/razorpay-checkout-handlers";
import {
  getRecruiterShortlistByCode,
  hydrateInstitutionFromPostgres,
} from "../../../../repositories/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  await hydrateInstitutionFromPostgres(code);
  const shortlist = getRecruiterShortlistByCode(code);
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
