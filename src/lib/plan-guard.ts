import { NextResponse } from "next/server";
import { getStudentAccessGateError } from "../repositories/store";

export function enforceStudentPlanAccess(
  session: { id: string; type: "student" | "institute" | "superadmin" } | null
): NextResponse | null {
  if (!session || session.type !== "student") return null;
  const gateErr = getStudentAccessGateError(session.id);
  if (!gateErr) return null;
  return NextResponse.json(
    {
      ok: false,
      error: gateErr.error,
      code: gateErr.code,
      redirectTo: "/pricing",
    },
    { status: gateErr.status }
  );
}
