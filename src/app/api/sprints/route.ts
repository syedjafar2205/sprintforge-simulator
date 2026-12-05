import { NextResponse } from "next/server";
import {
  closeActiveSprint,
  getGroupWorkspace,
  submitSprintDemo,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId") ?? "group-alpha";
  try {
    return NextResponse.json(getGroupWorkspace(groupId));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Not found" },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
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
      const sprint = submitSprintDemo(body.groupId, {
        demoUrl: body.demoUrl ?? "",
        summary: body.summary ?? "",
        retroWentWell: body.retroWentWell ?? "",
        retroImprove: body.retroImprove ?? "",
        submittedBy: body.submittedBy ?? "u-sm",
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
