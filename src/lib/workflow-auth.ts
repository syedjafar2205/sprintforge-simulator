import { NextResponse } from "next/server";
import { readVerifiedSessionFromRequest } from "../domain/security";
import { resolveWorkflowTenantId } from "../domain/workflows/types";
import { enforceStudentPlanAccess } from "./plan-guard";
import {
  ensurePostgresSeededOnce,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../repositories/store";

export type WorkflowAuthResult =
  | {
      ok: true;
      tenantId: string;
      actorId: string;
      sessionType: "student" | "institute" | "superadmin";
    }
  | { ok: false; response: NextResponse };

export async function authorizeWorkflowTenant(
  request: Request
): Promise<WorkflowAuthResult> {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  if (session.type === "student") {
    const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!scopedOk) {
      await ensurePostgresSeededOnce();
    }
    const blocked = enforceStudentPlanAccess(session, "pro_tools");
    if (blocked) {
      return { ok: false, response: blocked };
    }
    const user = listUsers().find((u) => u.id === session.id);
    const tenantId = resolveWorkflowTenantId({
      id: session.id,
      institutionId: user?.institutionId,
      userType: user?.userType ?? "student",
    });
    return { ok: true, tenantId, actorId: session.id, sessionType: "student" };
  }

  if (session.type === "institute") {
    return {
      ok: true,
      tenantId: `org:${session.id}`,
      actorId: session.id,
      sessionType: "institute",
    };
  }

  return {
    ok: true,
    tenantId: `admin:${session.id}`,
    actorId: session.id,
    sessionType: "superadmin",
  };
}
