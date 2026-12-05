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
  saveStudentToolWorkspace,
} from "../../../../repositories/store";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  return NextResponse.json({ workspace: getStudentToolWorkspace(session.id) });
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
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

    const patch = body.patch ?? {};
    const sanitizedPatch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">> = {
      ...patch,
      jiraComments: patch.jiraComments
        ?.slice(-20)
        .map((c) => sanitizeText(String(c), 400)),
      prComments: patch.prComments
        ?.slice(-20)
        .map((c) => sanitizeText(String(c), 400)),
      cmsHeadline:
        patch.cmsHeadline !== undefined ? sanitizeText(patch.cmsHeadline, 200) : undefined,
      cmsSubcopy:
        patch.cmsSubcopy !== undefined ? sanitizeText(patch.cmsSubcopy, 500) : undefined,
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
