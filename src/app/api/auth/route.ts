import { NextResponse } from "next/server";
import { signSessionToken } from "../../../domain/security";
import type { User } from "../../../domain/types";
import {
  hydrateStoreFromPostgres,
  listInstitutions,
  listUsers,
  loginInstitute,
  loginStudent,
  registerStudent,
} from "../../../repositories/store";

function stripPassword(user: User): Omit<User, "passwordHash"> {
  const safe = { ...user };
  delete safe.passwordHash;
  return safe;
}

export async function GET() {
  await hydrateStoreFromPostgres();
  return NextResponse.json({
    users: listUsers().map(stripPassword),
    institutions: listInstitutions(),
  });
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  try {
    const body = (await request.json()) as {
      action:
        | "register_student"
        | "login_student"
        | "login_institute"
        | "demo_login"
        | "login_superadmin"
        | "logout";
      name?: string;
      email?: string;
      password?: string;
      githubUsername?: string;
      institutionCode?: string;
      adminEmail?: string;
      userId?: string;
      secret?: string;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete("sprintforge_session");
      return res;
    }

    if (body.action === "demo_login") {
      const targetId = body.userId === "u-real-demo" ? "u-real-demo" : "u-fe-1";
      const demo = listUsers().find((u) => u.id === targetId);
      if (!demo) {
        return NextResponse.json({ error: "Demo account not found" }, { status: 404 });
      }
      const res = NextResponse.json({ user: stripPassword(demo) });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: demo.id, type: "student" }),
        { httpOnly: true, sameSite: "lax", path: "/" }
      );
      return res;
    }

    if (body.action === "login_superadmin") {
      const expected =
        process.env.ADMIN_SECRET ??
        process.env.SESSION_SECRET ??
        "sprintforge-admin-2026";
      if (!body.secret || body.secret.trim() !== expected) {
        return NextResponse.json({ error: "Invalid Super-Admin key" }, { status: 401 });
      }
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: "superadmin", type: "superadmin" }),
        { httpOnly: true, sameSite: "lax", path: "/" }
      );
      return res;
    }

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
        password: body.password,
      });
      const res = NextResponse.json(
        { ...result, user: stripPassword(result.user) },
        { status: 201 }
      );
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: result.user.id, type: "student" }),
        { httpOnly: true, sameSite: "lax", path: "/" }
      );
      return res;
    }

    if (body.action === "login_student") {
      if (!body.email) {
        return NextResponse.json({ error: "Email is required" }, { status: 400 });
      }
      const user = loginStudent(body.email, body.password);
      const res = NextResponse.json({ user: stripPassword(user) });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: user.id, type: "student" }),
        { httpOnly: true, sameSite: "lax", path: "/" }
      );
      return res;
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
      const res = NextResponse.json({ institution });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: institution.id, type: "institute" }),
        { httpOnly: true, sameSite: "lax", path: "/" }
      );
      return res;
    }

    return NextResponse.json({ error: "Invalid auth action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth failed" },
      { status: 400 }
    );
  }
}
