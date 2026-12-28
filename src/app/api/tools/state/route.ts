import { NextResponse } from "next/server";
import { evaluateQualifierAnswers } from "../../../../domain/qualifier-types";
import { getQualifierMocksForWeek, getQualifierWeekInfo } from "../../../../domain/qualifier-weekly";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import type { StudentToolWorkspace } from "../../../../domain/types";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import { getCachedValue, invalidateCachePrefix, setCachedValue } from "../../../../lib/response-cache";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  hydrateStudentWorkspaceFromPostgres,
  hydrateUserAndToolWorkspaceFromPostgres,
  saveStudentToolWorkspace,
} from "../../../../repositories/store";

function isSafeObjectKey(key: string): boolean {
  return Boolean(key) && key !== "__proto__" && key !== "constructor" && key !== "prototype";
}

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const cacheKey = `tools-ws:${session.id}`;
  if (!process.env.VITEST) {
    const cached = getCachedValue<{ workspace: ReturnType<typeof getStudentToolWorkspace> }>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }
  }
  const scopedOk = await hydrateUserAndToolWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    const fallbackOk = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!fallbackOk) {
      await ensurePostgresSeededOnce();
    }
  }
  const blockedGet = enforceStudentPlanAccess(session);
  if (blockedGet) return blockedGet;
  const payload = { workspace: getStudentToolWorkspace(session.id) };
  if (!process.env.VITEST) {
    setCachedValue(cacheKey, payload, 20_000);
  }
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const allowed = await checkDistributedRateLimit(`tools-state:${session.id}`, 90, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute." },
      { status: 429 }
    );
  }
  const scopedGateOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedGateOk) {
    await ensurePostgresSeededOnce();
  }
  const blockedPost = enforceStudentPlanAccess(session);
  if (blockedPost) return blockedPost;
  try {
    const parsedReq = await parseBoundedJson<{
      action?: "save_state" | "simulate_api";
      patch?: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>;
      method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      endpoint?: string;
      reqBody?: string;
    }>(request, 524_288);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "simulate_api") {
      const proErr = enforceStudentPlanAccess(session, "pro_tools");
      if (proErr) return proErr;
      const ws = getStudentDailyWorkspace(session.id);
      const endpoint = (body.endpoint ?? "").trim();
      const method = body.method ?? "GET";
      let parsedBody: Record<string, unknown> | null = null;
      if (method !== "GET" && body.reqBody?.trim()) {
        try {
          parsedBody = JSON.parse(body.reqBody) as Record<string, unknown>;
        } catch {
          return NextResponse.json({
            status: 400,
            time: "9 ms",
            size: "128 B",
            body: JSON.stringify(
              {
                error: "MalformedJson",
                message: "Request body is not valid JSON.",
                code: "ERR_INVALID_JSON",
              },
              null,
              2
            ),
          });
        }
      }

      if (
        endpoint.includes("invalid") ||
        endpoint.includes("error") ||
        (parsedBody &&
          (("qty" in parsedBody && Number(parsedBody.qty) <= 0) ||
            ("cartTotalPaise" in parsedBody && Number(parsedBody.cartTotalPaise) <= 0)))
      ) {
        return NextResponse.json({
          status: 400,
          time: "18 ms",
          size: "162 B",
          body: JSON.stringify(
            {
              error: "ValidationError",
              message: "Invalid payload or negative/zero boundary value rejected.",
              code: "ERR_BAD_INPUT",
            },
            null,
            2
          ),
        });
      }

      if (endpoint.includes("missing")) {
        return NextResponse.json({
          status: 404,
          time: "14 ms",
          size: "122 B",
          body: JSON.stringify(
            {
              error: "NotFound",
              message: "Requested resource not found in sandbox DB.",
              code: "ERR_NOT_FOUND",
            },
            null,
            2
          ),
        });
      }

      return NextResponse.json({
        status: method === "POST" ? 201 : method === "DELETE" ? 204 : 200,
        time: method === "DELETE" ? "19 ms" : method === "PATCH" ? "24 ms" : "36 ms",
        size: method === "DELETE" ? "0 B" : "340 B",
        body:
          method === "DELETE"
            ? JSON.stringify(
                {
                  ok: true,
                  deleted: true,
                  endpoint,
                  message: "Resource removed cleanly from sandbox.",
                },
                null,
                2
              )
            : JSON.stringify(
                {
                  ok: true,
                  method,
                  project: ws.projectTrack.name,
                  sprint: ws.progress.sprintNumber,
                  role: ws.roleDef.shortLabel,
                  echo: parsedBody ?? undefined,
                  items: [
                    { id: "item_101", status: method === "PATCH" ? "patched" : "active", stock: 0, badge: "Out of Stock" },
                    { id: "item_102", status: "active", stock: 14, badge: "In Stock" },
                  ],
                },
                null,
                2
              ),
      });
    }

    const patch = (body.patch ?? {}) as Record<string, unknown>;
    const patchKeys = Object.keys(patch).filter((k) => patch[k] !== undefined);
    const hasProOnlyFields = patchKeys.some(
      (k) =>
        k !== "playgroundSnippets" &&
        k !== "masteredTopicIds" &&
        k !== "wrongAnswerQueue" &&
        k !== "bugFixSolvedIds" &&
        k !== "recentLearning" &&
        k !== "dismissedTours" &&
        k !== "studyProgram" &&
        k !== "studyYear" &&
        k !== "roadmapTrackId"
    );
    if (hasProOnlyFields) {
      const proErr = enforceStudentPlanAccess(session, "pro_tools");
      if (proErr) return proErr;
    }
    const sanitizedPatch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">> = {};

    if (
      patch.jiraCol === "todo" ||
      patch.jiraCol === "in_progress" ||
      patch.jiraCol === "in_review" ||
      patch.jiraCol === "done"
    ) {
      sanitizedPatch.jiraCol = patch.jiraCol;
    }
    if (
      patch.jiraPriority === "P0 Critical" ||
      patch.jiraPriority === "P1 High" ||
      patch.jiraPriority === "P2 Medium"
    ) {
      sanitizedPatch.jiraPriority = patch.jiraPriority;
    }
    if (typeof patch.jiraPoints === "number" && Number.isFinite(patch.jiraPoints)) {
      sanitizedPatch.jiraPoints = Math.max(1, Math.min(21, Math.round(patch.jiraPoints)));
    }
    if (Array.isArray(patch.jiraAcChecked)) {
      sanitizedPatch.jiraAcChecked = patch.jiraAcChecked.slice(0, 10).map((b) => Boolean(b));
    }
    if (Array.isArray(patch.jiraComments)) {
      sanitizedPatch.jiraComments = patch.jiraComments
        .slice(-20)
        .map((c) => sanitizeText(String(c ?? ""), 400));
    }
    if (typeof patch.cmsLocale === "string") {
      sanitizedPatch.cmsLocale = sanitizeText(patch.cmsLocale, 20);
    }
    if (typeof patch.cmsHeadline === "string") {
      sanitizedPatch.cmsHeadline = sanitizeText(patch.cmsHeadline, 200);
    }
    if (typeof patch.cmsSubcopy === "string") {
      sanitizedPatch.cmsSubcopy = sanitizeText(patch.cmsSubcopy, 500);
    }
    if (typeof patch.cmsCta === "string") {
      sanitizedPatch.cmsCta = sanitizeText(patch.cmsCta, 80);
    }
    if (patch.cmsStatus === "Draft" || patch.cmsStatus === "Published") {
      sanitizedPatch.cmsStatus = patch.cmsStatus;
    }
    if (typeof patch.prApproved === "boolean") {
      sanitizedPatch.prApproved = patch.prApproved;
    }
    if (typeof patch.prMerged === "boolean") {
      sanitizedPatch.prMerged = patch.prMerged;
    }
    if (Array.isArray(patch.prComments)) {
      sanitizedPatch.prComments = patch.prComments
        .slice(-20)
        .map((c) => sanitizeText(String(c ?? ""), 400));
    }
    if (typeof patch.sentryResolved === "boolean") {
      sanitizedPatch.sentryResolved = patch.sentryResolved;
    }
    if (Array.isArray(patch.sqlStatements)) {
      sanitizedPatch.sqlStatements = patch.sqlStatements
        .slice(-50)
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.slice(0, 2000));
    }
    if (Array.isArray(patch.masteredTopicIds)) {
      sanitizedPatch.masteredTopicIds = Array.from(
        new Set(
          patch.masteredTopicIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 650);
    }
    if (Array.isArray(patch.passedPhaseIds)) {
      sanitizedPatch.passedPhaseIds = Array.from(
        new Set(
          patch.passedPhaseIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 160);
    }
    if (Array.isArray(patch.bugReviewIds)) {
      sanitizedPatch.bugReviewIds = Array.from(
        new Set(
          patch.bugReviewIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 30);
    }
    if (Array.isArray(patch.bugFixSolvedIds)) {
      sanitizedPatch.bugFixSolvedIds = Array.from(
        new Set(
          patch.bugFixSolvedIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 30);
    }
    if (Array.isArray(patch.recentLearning)) {
      const allowedKinds = new Set([
        "visual_track",
        "ai_academy",
        "workspace_project",
        "bug_drill",
        "coding_arena",
        "qualifier",
        "interviews",
      ]);
      const seenIds = new Set<string>();
      const cleanRecent: NonNullable<StudentToolWorkspace["recentLearning"]> = [];
      for (const raw of patch.recentLearning.slice(0, 10)) {
        if (!raw || typeof raw !== "object") continue;
        const r = raw as Record<string, unknown>;
        const id = sanitizeText(String(r.id ?? ""), 80);
        const kind = typeof r.kind === "string" && allowedKinds.has(r.kind) ? r.kind : "";
        const href = typeof r.href === "string" ? r.href.trim().slice(0, 180) : "";
        if (!id || !kind || seenIds.has(id) || !href.startsWith("/") || href.startsWith("//")) {
          continue;
        }
        seenIds.add(id);
        const pct =
          typeof r.percent === "number" && Number.isFinite(r.percent)
            ? Math.max(0, Math.min(100, Math.round(r.percent)))
            : 0;
        const updatedAt =
          typeof r.updatedAt === "number" && Number.isFinite(r.updatedAt)
            ? Math.max(0, Math.floor(r.updatedAt))
            : Date.now();
        cleanRecent.push({
          id,
          kind,
          title: sanitizeText(String(r.title ?? "Learning Item"), 90),
          subtitle: sanitizeText(String(r.subtitle ?? ""), 100),
          href,
          percent: pct,
          progressLabel: sanitizeText(String(r.progressLabel ?? `${pct}%`), 48),
          ...(r.quizAttempted === true ? { quizAttempted: true } : {}),
          updatedAt,
        });
        if (cleanRecent.length >= 5) break;
      }
      sanitizedPatch.recentLearning = cleanRecent;
    }
    if (Array.isArray(patch.dismissedTours)) {
      const existingTours = Array.isArray(getStudentToolWorkspace(session.id).dismissedTours)
        ? getStudentToolWorkspace(session.id).dismissedTours!
        : [];
      const incomingTours = patch.dismissedTours
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 60))
        .filter(Boolean);
      sanitizedPatch.dismissedTours = Array.from(
        new Set([...existingTours, ...incomingTours])
      ).slice(0, 60);
    }
    if (Array.isArray(patch.gitMergeSolvedIds)) {
      sanitizedPatch.gitMergeSolvedIds = Array.from(
        new Set(
          patch.gitMergeSolvedIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 20);
    }
    if (Array.isArray(patch.missedReviewTopicIds)) {
      sanitizedPatch.missedReviewTopicIds = Array.from(
        new Set(
          patch.missedReviewTopicIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 100);
    }
    if (Array.isArray(patch.lessonBookmarks)) {
      sanitizedPatch.lessonBookmarks = Array.from(
        new Set(
          patch.lessonBookmarks
            .filter((id): id is string => typeof id === "string")
            .map((id) => sanitizeText(id, 80))
            .filter(Boolean)
        )
      ).slice(0, 200);
    }
    if (patch.lessonNotes && typeof patch.lessonNotes === "object") {
      const cleanNotes: Record<string, string> = Object.create(null);
      for (const [k, raw] of Object.entries(patch.lessonNotes).slice(0, 150)) {
        const cleanKey = sanitizeText(k, 80);
        if (!isSafeObjectKey(cleanKey) || typeof raw !== "string") continue;
        const val = sanitizeText(raw, 500);
        if (val) cleanNotes[cleanKey] = val;
      }
      sanitizedPatch.lessonNotes = { ...cleanNotes };
    }
    if (patch.studyProgram === "btech" || patch.studyProgram === "degree") {
      sanitizedPatch.studyProgram = patch.studyProgram;
    }
    if (
      patch.studyYear === 1 ||
      patch.studyYear === 2 ||
      patch.studyYear === 3 ||
      patch.studyYear === 4
    ) {
      sanitizedPatch.studyYear = patch.studyYear;
    }
    if (typeof patch.roadmapTrackId === "string") {
      const allowedTracks = new Set([
        "fullstack_java",
        "python_ai",
        "web_frontend",
        "data_eng",
        "cloud_devops",
        "service_oa",
      ]);
      const cleanTrack = patch.roadmapTrackId.trim().toLowerCase();
      if (allowedTracks.has(cleanTrack)) {
        sanitizedPatch.roadmapTrackId = cleanTrack;
      }
    }
    if (Array.isArray(patch.playgroundSnippets)) {
      sanitizedPatch.playgroundSnippets = patch.playgroundSnippets
        .slice(0, 25)
        .filter((s): s is NonNullable<StudentToolWorkspace["playgroundSnippets"]>[number] =>
          Boolean(s && typeof s === "object" && typeof (s as { id?: unknown }).id === "string" && typeof (s as { code?: unknown }).code === "string")
        )
        .map((s) => ({
          id: sanitizeText(s.id, 60),
          title: sanitizeText(String(s.title ?? "Snippet"), 80),
          lang:
            s.lang === "java" ||
            s.lang === "python" ||
            s.lang === "js" ||
            s.lang === "sql" ||
            s.lang === "html"
              ? s.lang
              : ("python" as const),
          code: String(s.code).slice(0, 8000),
          savedAt: sanitizeText(String(s.savedAt ?? ""), 40),
        }));
    }
    if (Array.isArray(patch.oaResults)) {
      sanitizedPatch.oaResults = patch.oaResults
        .slice(0, 40)
        .filter((r): r is NonNullable<StudentToolWorkspace["oaResults"]>[number] =>
          Boolean(r && typeof r === "object" && typeof (r as { challengeId?: unknown }).challengeId === "string")
        )
        .map((r) => {
          const total = Math.max(1, Math.min(20, Math.round(Number(r.total ?? 1))));
          const passed = Math.max(0, Math.min(total, Math.round(Number(r.passed ?? 0))));
          return {
            challengeId: sanitizeText(r.challengeId, 60),
            lang:
              r.lang === "js"
                ? ("js" as const)
                : r.lang === "sql"
                  ? ("sql" as const)
                  : ("python" as const),
            passed,
            total,
            passedAt: sanitizeText(String(r.passedAt ?? ""), 40),
          };
        });
    }

    if (patch.interviewBankAttempts && typeof patch.interviewBankAttempts === "object") {
      const existingAttempts = getStudentToolWorkspace(session.id).interviewBankAttempts ?? {};
      const cleanMap: NonNullable<StudentToolWorkspace["interviewBankAttempts"]> = Object.create(null);
      for (const [k, raw] of Object.entries(patch.interviewBankAttempts).slice(0, 360)) {
        const cleanKey = sanitizeText(k, 40);
        if (!isSafeObjectKey(cleanKey) || !raw || typeof raw !== "object") continue;
        const r = raw as unknown as Record<string, unknown>;
        const prev = existingAttempts[cleanKey];
        const attemptsRun = Math.max(
          prev?.attemptsRun ?? 0,
          Math.max(0, Math.min(500, Math.round(Number(r.attemptsRun ?? 0))))
        );
        const hintsUnlocked = Math.max(
          prev?.hintsUnlocked ?? 0,
          Math.max(0, Math.min(2, Math.round(Number(r.hintsUnlocked ?? 0))))
        );
        const solutionViewed = Boolean(prev?.solutionViewed) || Boolean(r.solutionViewed);
        cleanMap[cleanKey] = {
          questionId: sanitizeText(String(r.questionId ?? cleanKey), 40),
          attemptsRun,
          hintsUnlocked,
          solutionViewed,
          solvedIndependently: Boolean(r.solvedIndependently) && !solutionViewed && attemptsRun > 0,
          lastCode:
            typeof r.lastCode === "string" ? r.lastCode.slice(0, 8000) : undefined,
          updatedAt: sanitizeText(String(r.updatedAt ?? new Date().toISOString()), 40),
        };
      }
      sanitizedPatch.interviewBankAttempts = { ...cleanMap };
    }

    if (patch.qualifierAttempts && typeof patch.qualifierAttempts === "object") {
      const weekInfo = getQualifierWeekInfo();
      const weeklyMocks = getQualifierMocksForWeek(weekInfo.currentWeek);
      const mockById = new Map(weeklyMocks.map((m) => [m.id, m]));
      const existingQual = getStudentToolWorkspace(session.id).qualifierAttempts ?? {};
      const cleanQualifierMap: NonNullable<StudentToolWorkspace["qualifierAttempts"]> = Object.create(null);
      for (const [k, raw] of Object.entries(patch.qualifierAttempts).slice(0, 120)) {
        const cleanKey = sanitizeText(k, 40);
        if (!isSafeObjectKey(cleanKey) || !raw || typeof raw !== "object") continue;
        const r = raw as unknown as Record<string, unknown>;
        const proErr = enforceStudentPlanAccess(session, "pro_tools");
        if (proErr) return proErr;
        const cleanAnswers: Record<string, number> = Object.create(null);
        if (r.answers && typeof r.answers === "object") {
          for (const [qId, optVal] of Object.entries(r.answers as Record<string, unknown>).slice(0, 30)) {
            const cQid = sanitizeText(qId, 40);
            const idx = Number(optVal);
            if (isSafeObjectKey(cQid) && Number.isInteger(idx) && idx >= 0 && idx <= 3) {
              cleanAnswers[cQid] = idx;
            }
          }
        }
        const mockId = sanitizeText(String(r.mockId ?? cleanKey), 40);
        const mockSpec = mockById.get(mockId) ?? mockById.get(cleanKey);
        if (mockSpec) {
          // Always re-grade strictly server-side so clients cannot forge Qualifier scores.
          const graded = evaluateQualifierAnswers(mockSpec, cleanAnswers);
          cleanQualifierMap[cleanKey] = {
            mockId: mockSpec.id,
            mockNumber: mockSpec.mockNumber,
            score: graded.score,
            total: graded.total,
            aptitudeScore: graded.aptitudeScore,
            codingScore: graded.codingScore,
            qualified: graded.qualified,
            answers: { ...cleanAnswers },
            timeSpentSec: Math.max(0, Math.min(3600, Math.round(Number(r.timeSpentSec ?? 0)))),
            completedAt: sanitizeText(String(r.completedAt ?? new Date().toISOString()), 40),
          };
        } else if (existingQual[cleanKey]) {
          // Preserve prior server-graded attempt from an earlier week without accepting forged scores.
          cleanQualifierMap[cleanKey] = existingQual[cleanKey];
        }
      }
      sanitizedPatch.qualifierAttempts = { ...cleanQualifierMap };
    }

    if (Array.isArray(patch.wrongAnswerQueue)) {
      sanitizedPatch.wrongAnswerQueue = patch.wrongAnswerQueue
        .slice(0, 120)
        .filter(
          (item): item is NonNullable<StudentToolWorkspace["wrongAnswerQueue"]>[number] =>
            Boolean(item && typeof item === "object" && typeof item.id === "string")
        )
        .map((item) => ({
          id: sanitizeText(item.id, 60),
          source: item.source === "arena" ? ("arena" as const) : ("qualifier" as const),
          title: sanitizeText(String(item.title ?? "Review Item"), 140),
          topic: sanitizeText(String(item.topic ?? "Core"), 80),
          lang:
            item.lang === "python" ||
            item.lang === "java" ||
            item.lang === "sql" ||
            item.lang === "mcq"
              ? item.lang
              : undefined,
          intervalDays: item.intervalDays === 7 ? (7 as const) : (3 as const),
          addedAt: sanitizeText(String(item.addedAt ?? new Date().toISOString()), 40),
          nextReviewAt: sanitizeText(String(item.nextReviewAt ?? new Date().toISOString()), 40),
          attemptsCount: Math.max(1, Math.min(200, Math.round(Number(item.attemptsCount ?? 1)))),
          resolved: Boolean(item.resolved),
        }));
    }

    const updated = saveStudentToolWorkspace(session.id, sanitizedPatch);
    await flushPendingPgWrites();
    invalidateCachePrefix(`tools-ws:${session.id}`);
    return NextResponse.json({ workspace: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save tool state" },
      { status: 400 }
    );
  }
}
