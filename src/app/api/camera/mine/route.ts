import { NextResponse } from "next/server";
import { getUserPlanStatus } from "../../../../domain/plans";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import { createR2PlaybackUrl } from "../../../../lib/r2-storage";
import {
  getCameraQuotaInfo,
  getCameraTierForUser,
  listTurnsBySubmission,
  listUserVideoSubmissions,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!ok) await ensurePostgresSeededOnce();

  const user = listUsers().find((u) => u.id === session.id);
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const plan = getUserPlanStatus(user);
  const tier = getCameraTierForUser({
    hasProAccess: plan.hasProAccess,
    hasInstitutionLicense: plan.hasProAccess && plan.badgeLabel === "Campus License",
  });
  const [quota, items] = await Promise.all([
    getCameraQuotaInfo(session.id, tier),
    listUserVideoSubmissions(session.id, { includeUnready: false }),
  ]);

  const enriched = await Promise.all(
    items.map(async (sub) => {
      const [turns, playbackUrl] = await Promise.all([
        listTurnsBySubmission(sub.id),
        createR2PlaybackUrl(sub.r2Key, { isPublic: false, expiresInSec: 1800 }),
      ]);
      return { submission: sub, turns, playbackUrl };
    })
  );

  return NextResponse.json({ ok: true, quota, items: enriched });
}
