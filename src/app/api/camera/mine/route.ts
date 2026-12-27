import { NextResponse } from "next/server";
import { getUserPlanStatus } from "../../../../domain/plans";
import { readVerifiedSessionFromRequest } from "../../../../domain/security";
import { createR2PlaybackUrl } from "../../../../lib/r2-storage";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  getCameraQuotaInfo,
  getCameraTierForUser,
  listTurnsBySubmissionIds,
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

  if (!(await checkDistributedRateLimit(`cam-mine:${session.id}`, 60, 60_000))) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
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

  // Batch fetch turns in ONE query (eliminates N+1 up to 50 DB queries per /interviews load!)
  const turnsBySub = await listTurnsBySubmissionIds(items.map((sub) => sub.id));

  const enriched = await Promise.all(
    items.map(async (sub) => {
      const playbackUrl =
        sub.confidenceLevel === "camera_verified"
          ? await createR2PlaybackUrl(sub.r2Key, { isPublic: false, expiresInSec: 1800 })
          : null;
      return { submission: sub, turns: turnsBySub.get(sub.id) ?? [], playbackUrl };
    })
  );

  return NextResponse.json({
    ok: true,
    studentName: user.name || null,
    quota,
    items: enriched,
  });
}
