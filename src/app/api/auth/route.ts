import { NextResponse } from "next/server";
import {
  listInstitutions,
  listUsers,
  loginInstitute,
  loginStudent,
  registerStudent,
} from "../../../repositories/store";

export async function GET() {
  return NextResponse.json({
    users: listUsers(),
    institutions: listInstitutions(),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "register_student" | "login_student" | "login_institute";
      name?: string;
      email?: string;
      githubUsername?: string;
      institutionCode?: string;
      adminEmail?: string;
    };

    if (body.action === "register_student") {
      if (!body.name || !body.email || !body.institutionCode) {
        return NextResponse.json(
          { error: "Student name, email, and institution code are required" },
          { status: 400 }
        );
      }
      const result = registerStudent({
        name: body.name,
        email: body.email,
        institutionCode: body.institutionCode,
        githubUsername: body.githubUsername,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (body.action === "login_student") {
      if (!body.email) {
        return NextResponse.json({ error: "Email is required" }, { status: 400 });
      }
      const user = loginStudent(body.email);
      return NextResponse.json({ user });
    }

    if (body.action === "login_institute") {
      if (!body.institutionCode || !body.adminEmail) {
        return NextResponse.json(
          { error: "Institution code and admin email are required" },
          { status: 400 }
        );
      }
      const institution = loginInstitute({
        code: body.institutionCode,
        adminEmail: body.adminEmail,
      });
      return NextResponse.json({ institution });
    }

    return NextResponse.json({ error: "Invalid auth action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth failed" },
      { status: 400 }
    );
  }
}
