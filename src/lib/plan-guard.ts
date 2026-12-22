import { NextResponse } from "next/server";
import { getUserPlanStatus } from "../domain/plans";
import { getStudentAccessGateError, listUsers } from "../repositories/store";

export type RequiredPlanFeature =
  | "pro_visual"
  | "pro_tools"
  | "pro_exams"
  | "pro_interview"
  | "pro_projects";

export function enforceStudentPlanAccess(
  session: { id: string; type: "student" | "institute" | "superadmin" } | null,
  requiredFeature?: RequiredPlanFeature
): NextResponse | null {
  if (!session || session.type !== "student") return null;
  const gateErr = getStudentAccessGateError(session.id);
  if (gateErr) {
    return NextResponse.json(
      {
        ok: false,
        error: gateErr.error,
        code: gateErr.code,
        redirectTo: "/pricing?onboarding=1",
      },
      { status: gateErr.status }
    );
  }
  if (requiredFeature) {
    const user = listUsers().find((u) => u.id === session.id);
    if (!user) {
      return NextResponse.json(
        {
          ok: false,
          error: "Session account not found. Please log in again.",
          code: "ACCOUNT_NOT_FOUND",
          redirectTo: "/?login=required",
        },
        { status: 401 }
      );
    }
    const plan = getUserPlanStatus(user);
    if (!plan.hasProAccess) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "RoleLoop Pro (₹199/mo) is required for this feature. Free Starter includes Project 1 & Basic Browser IDE only.",
          code: "PRO_REQUIRED",
          redirectTo: "/pricing?upgrade=pro",
        },
        { status: 403 }
      );
    }
  }
  return null;
}
