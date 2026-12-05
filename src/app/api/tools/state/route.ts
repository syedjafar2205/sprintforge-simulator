import { NextResponse } from "next/server";
import {
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../domain/security";
import type { StudentToolWorkspace } from "../../../../domain/types";
import {
  getStudentDailyWorkspace,
  getStudentToolWorkspace,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  saveStudentToolWorkspace,
} from "../../../../repositories/store";

export async function GET(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
  if (!scopedOk) {
    await hydrateStoreFromPostgres();
  }
  return NextResponse.json({ workspace: getStudentToolWorkspace(session.id) });
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      action?: "save_state" | "simulate_api";
      patch?: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>;
      method?: "GET" | "POST" | "PUT";
      endpoint?: string;
      reqBody?: string;
    };

    if (body.action === "simulate_api") {
      await hydrateStoreFromPostgres();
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
        status: method === "POST" ? 201 : 200,
        time: "36 ms",
        size: "340 B",
        body: JSON.stringify(
          {
            ok: true,
            project: ws.projectTrack.name,
            sprint: ws.progress.sprintNumber,
            role: ws.roleDef.shortLabel,
            echo: parsedBody ?? undefined,
            items: [
              { id: "item_101", status: "active", stock: 0, badge: "Out of Stock" },
              { id: "item_102", status: "active", stock: 14, badge: "In Stock" },
            ],
          },
          null,
          2
        ),
      });
    }

    const scopedOk = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!scopedOk) {
      await hydrateStoreFromPostgres();
    }
    const patch = body.patch ?? {};
    const sanitizedPatch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">> = {
      ...patch,
      ...(patch.jiraComments !== undefined
        ? { jiraComments: patch.jiraComments.slice(-20).map((c) => sanitizeText(String(c), 400)) }
        : {}),
      ...(patch.prComments !== undefined
        ? { prComments: patch.prComments.slice(-20).map((c) => sanitizeText(String(c), 400)) }
        : {}),
      ...(patch.cmsHeadline !== undefined
        ? { cmsHeadline: sanitizeText(patch.cmsHeadline, 200) }
        : {}),
      ...(patch.cmsSubcopy !== undefined
        ? { cmsSubcopy: sanitizeText(patch.cmsSubcopy, 500) }
        : {}),
      ...(Array.isArray(patch.masteredTopicIds)
        ? {
            masteredTopicIds: Array.from(
              new Set(
                patch.masteredTopicIds
                  .filter((id): id is string => typeof id === "string")
                  .map((id) => sanitizeText(id, 80))
                  .filter(Boolean)
              )
            ).slice(0, 300),
          }
        : {}),
      ...(Array.isArray(patch.playgroundSnippets)
        ? {
            playgroundSnippets: patch.playgroundSnippets
              .slice(0, 25)
              .filter((s) => s && typeof s.id === "string" && typeof s.code === "string")
              .map((s) => ({
                id: sanitizeText(s.id, 60),
                title: sanitizeText(String(s.title ?? "Snippet"), 80),
                lang:
                  s.lang === "python" || s.lang === "js" || s.lang === "sql" || s.lang === "html"
                    ? s.lang
                    : ("python" as const),
                code: String(s.code).slice(0, 8000),
                savedAt: sanitizeText(String(s.savedAt ?? ""), 40),
              })),
          }
        : {}),
      ...(Array.isArray(patch.oaResults)
        ? {
            oaResults: patch.oaResults
              .slice(0, 20)
              .filter((r) => r && typeof r.challengeId === "string")
              .map((r) => ({
                challengeId: sanitizeText(r.challengeId, 60),
                lang: r.lang === "js" ? ("js" as const) : ("python" as const),
                passed: Math.max(0, Math.min(20, Math.round(Number(r.passed ?? 0)))),
                total: Math.max(1, Math.min(20, Math.round(Number(r.total ?? 1)))),
                passedAt: sanitizeText(String(r.passedAt ?? ""), 40),
              })),
          }
        : {}),
    };

    const updated = saveStudentToolWorkspace(session.id, sanitizedPatch);
    return NextResponse.json({ workspace: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save tool state" },
      { status: 400 }
    );
  }
}
