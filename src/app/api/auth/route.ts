import { NextResponse } from "next/server";
import {
  checkRateLimit,
  DEFAULT_SESSION_TTL_MS,
  isStrongPassword,
  readVerifiedSessionFromRequest,
  signSessionToken,
  timingSafeSecretEquals,
} from "../../../domain/security";
import type { Institution, User } from "../../../domain/types";
import {
  hydrateStoreFromPostgres,
  listInstitutions,
  listUsers,
  loginInstitute,
  loginStudent,
  registerStudent,
  submitInstituteApplication,
} from "../../../repositories/store";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: Math.floor(DEFAULT_SESSION_TTL_MS / 1000),
};

function stripPassword(user: User): Omit<User, "passwordHash"> {
  const safe = { ...user };
  delete safe.passwordHash;
  return safe;
}

function stripInstPassword(inst: Institution): Omit<Institution, "adminPasswordHash"> {
  const safe = { ...inst };
  delete safe.adminPasswordHash;
  return safe;
}

/**
 * Returns ONLY the caller's verified session identity (no public user enumeration).
 */
export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }

  if (session.type === "student") {
    const user = listUsers().find((u) => u.id === session.id);
    if (!user) {
      const res = NextResponse.json({ authenticated: false });
      res.cookies.delete("sprintforge_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "student",
      user: stripPassword(user),
    });
  }

  if (session.type === "institute") {
    const institution = listInstitutions().find((i) => i.id === session.id);
    if (!institution) {
      const res = NextResponse.json({ authenticated: false });
      res.cookies.delete("sprintforge_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "institute",
      institution: stripInstPassword(institution),
    });
  }

  return NextResponse.json({
    authenticated: true,
    type: "superadmin",
  });
}

export async function POST(request: Request) {
  await hydrateStoreFromPostgres();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local-client";

  try {
    const body = (await request.json()) as {
      action:
        | "register_student"
        | "login_student"
        | "login_institute"
        | "apply_institute"
        | "demo_login"
        | "login_superadmin"
        | "logout";
      name?: string;
      email?: string;
      password?: string;
      githubUsername?: string;
      institutionCode?: string;
      isIndividualLearner?: boolean;
      department?: string;
      graduationYear?: number;
      adminEmail?: string;
      institutionName?: string;
      contactName?: string;
      contactPhone?: string;
      city?: string;
      requestedSeats?: number;
      userId?: string;
      secret?: string;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete("sprintforge_session");
      return res;
    }

    if (!checkRateLimit(`auth-post:${ip}`, 15, 60_000)) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 1 minute." },
        { status: 429 }
      );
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
        COOKIE_OPTIONS
      );
      return res;
    }

    if (body.action === "login_superadmin") {
      const expected =
        process.env.ADMIN_SECRET ??
        process.env.SESSION_SECRET ??
        "sprintforge-admin-2026";
      if (!body.secret || !timingSafeSecretEquals(body.secret.trim(), expected)) {
        return NextResponse.json({ error: "Invalid Super-Admin key" }, { status: 401 });
      }
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: "superadmin", type: "superadmin" }),
        COOKIE_OPTIONS
      );
      return res;
    }

    if (body.action === "register_student") {
      if (
        !body.name ||
        !body.email ||
        (!body.isIndividualLearner && !body.institutionCode)
      ) {
        return NextResponse.json(
          {
            error:
              "Student name, email, and institution code (or Individual Learner mode) are required",
          },
          { status: 400 }
        );
      }
      if (!body.password || !isStrongPassword(body.password)) {
        return NextResponse.json(
          {
            error:
              "Password must be at least 8 characters and contain at least one letter and one number.",
          },
          { status: 400 }
        );
      }
      const result = registerStudent({
        name: body.name,
        email: body.email,
        institutionCode: body.institutionCode,
        isIndividualLearner: Boolean(body.isIndividualLearner),
        department: body.department,
        graduationYear: body.graduationYear,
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
        COOKIE_OPTIONS
      );
      return res;
    }

    if (body.action === "login_student") {
      if (!body.email || !body.password) {
        return NextResponse.json(
          { error: "Both email and password are required" },
          { status: 400 }
        );
      }
      const user = loginStudent(body.email, body.password);
      const res = NextResponse.json({ user: stripPassword(user) });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: user.id, type: "student" }),
        COOKIE_OPTIONS
      );
      return res;
    }

    if (body.action === "apply_institute") {
      if (!body.institutionName || !body.adminEmail) {
        return NextResponse.json(
          { error: "College name and official admin email are required" },
          { status: 400 }
        );
      }
      if (!body.password || !isStrongPassword(body.password)) {
        return NextResponse.json(
          {
            error:
              "Admin password must be at least 8 characters and include a letter and a number.",
          },
          { status: 400 }
        );
      }
      const application = submitInstituteApplication({
        institutionName: body.institutionName,
        adminEmail: body.adminEmail,
        contactName: body.contactName ?? "Placement Officer",
        contactPhone: body.contactPhone ?? "",
        city: body.city ?? "",
        requestedSeats: body.requestedSeats,
        password: body.password,
      });
      return NextResponse.json({ ok: true, application }, { status: 201 });
    }

    if (body.action === "login_institute") {
      if (!body.institutionCode || !body.adminEmail || !body.password) {
        return NextResponse.json(
          { error: "Institution code, admin email, and admin password are required" },
          { status: 400 }
        );
      }
      const institution = loginInstitute({
        code: body.institutionCode,
        adminEmail: body.adminEmail,
        password: body.password,
      });
      const res = NextResponse.json({ institution: stripInstPassword(institution) });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: institution.id, type: "institute" }),
        COOKIE_OPTIONS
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
