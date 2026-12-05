import { NextResponse } from "next/server";
import type { UserType } from "../../../domain/types";
import { listUsers, loginOrRegisterUser } from "../../../repositories/store";

export async function GET() {
  return NextResponse.json({ users: listUsers() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name: string;
      email: string;
      githubUsername: string;
      userType?: UserType;
      college?: string;
    };

    if (!body.email || !body.name || !body.githubUsername) {
      return NextResponse.json(
        { error: "name, email, and githubUsername are required" },
        { status: 400 }
      );
    }

    const user = loginOrRegisterUser({
      name: body.name.trim(),
      email: body.email.trim(),
      githubUsername: body.githubUsername.trim().replace(/^@/, ""),
      userType: body.userType ?? "student",
      college: body.college?.trim(),
    });

    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth failed" },
      { status: 400 }
    );
  }
}
