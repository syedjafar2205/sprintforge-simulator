import { NextResponse } from "next/server";
import {
  isSafeHttpsUrl,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../domain/security";
import {
  closeActiveSprint,
  getGroupWorkspace,
  hydrateStoreFromPostgres,
  submitSprintDemo,
} from "../../../repositories/store";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  try {
    const ws = getGroupWorkspace(groupId);
    return NextResponse.json({
      ...ws,
      users: ws.users.map((u) => ({
        id: u.id,
        name: u.name,
        userType: u.userType,
        githubUsername: u.githubUsername,
        college: u.college,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Not found" },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      action: "close" | "submit_demo";
      groupId: string;
      demoUrl?: string;
      summary?: string;
      retroWentWell?: string;
      retroImprove?: string;
      submittedBy?: string;
    };
    if (!body.groupId) {
      return NextResponse.json({ error: "groupId required" }, { status: 400 });
    }
    if (body.action === "submit_demo") {
      if (body.demoUrl && !isSafeHttpsUrl(body.demoUrl)) {
        return NextResponse.json(
          { error: "Invalid demo URL scheme; must be http(s)://" },
          { status: 400 }
        );
      }
      const sprint = submitSprintDemo(body.groupId, {
        demoUrl: body.demoUrl?.trim() ?? "",
        summary: sanitizeText(body.summary ?? "", 2000),
        retroWentWell: sanitizeText(body.retroWentWell ?? "", 1000),
        retroImprove: sanitizeText(body.retroImprove ?? "", 1000),
        submittedBy: session.id,
      });
      return NextResponse.json({ sprint });
    }
    if (body.action !== "close") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
    const result = closeActiveSprint(body.groupId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update sprint" },
      { status: 400 }
    );
  }
}
