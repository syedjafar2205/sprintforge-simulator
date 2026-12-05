import { NextResponse } from "next/server";
import { closeActiveSprint, getGroupWorkspace } from "../../../repositories/store";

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
    const body = (await request.json()) as { action: "close"; groupId: string };
    if (body.action !== "close" || !body.groupId) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const result = closeActiveSprint(body.groupId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to close sprint" },
      { status: 400 }
    );
  }
}
