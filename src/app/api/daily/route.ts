import { NextResponse } from "next/server";
import type { CiStatus } from "../../../domain/types";
import {
  advanceStudentDemoDay,
  getStudentDailyWorkspace,
  submitStudentDailyTask,
} from "../../../repositories/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId") ?? "u-fe-1";
  try {
    return NextResponse.json(getStudentDailyWorkspace(userId));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "User not found" },
      { status: 404 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "submit" | "advance_demo_day";
      userId: string;
      taskId?: string;
      payload?: Record<string, unknown>;
      ciStatus?: CiStatus;
    };

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    if (body.action === "advance_demo_day") {
      const workspace = advanceStudentDemoDay(body.userId);
      return NextResponse.json({ workspace });
    }

    if (body.action === "submit") {
      if (!body.taskId) {
        return NextResponse.json({ error: "taskId is required" }, { status: 400 });
      }
      const res = submitStudentDailyTask(
        body.userId,
        body.taskId,
        body.payload ?? {},
        body.ciStatus ?? "not_required"
      );
      return NextResponse.json(res, {
        status: res.evaluation.passed ? 200 : 422,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 400 }
    );
  }
}
