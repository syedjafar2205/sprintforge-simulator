import { NextResponse } from "next/server";
import {
  buildWelcomeEmailHtml,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  DEFAULT_SESSION_TTL_MS,
  isHttpsRequest,
  isStrongPassword,
  parseBoundedJson,
  PER_ACCOUNT_AUTH_LIMIT,
  readVerifiedSessionFromRequest,
  signSessionToken,
  timingSafeSecretEquals,
} from "../../../domain/security";
import type { Institution, User } from "../../../domain/types";
import {
  clearPersistedFailedLogins,
  isPersistedAccountLocked,
  issuePersistedPasswordResetOtp,
  recordPersistedFailedLogin,
  verifyAndConsumePersistedOtp,
} from "../../../repositories/auth-state";
import {
  flagPasswordResetRequest,
  flushPendingPgWrites,
  hydrateInstitutionOnlyFromPostgres,
  hydrateStoreFromPostgres,
  hydrateUserByEmailFromPostgres,
  hydrateUserByIdFromPostgres,
  listInstitutions,
  listUsers,
  loginInstitute,
  loginStudent,
  registerStudent,
  resetPasswordByVerifiedEmail,
  submitInstituteApplication,
} from "../../../repositories/store";

function getCookieOptions(request: Request) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(DEFAULT_SESSION_TTL_MS / 1000),
  };
}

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
  const githubOAuthEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
  );
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false, githubOAuthEnabled });
  }

  if (session.type === "student") {
    let user = await hydrateUserByIdFromPostgres(session.id);
    if (!user) {
      await hydrateStoreFromPostgres();
      user = listUsers().find((u) => u.id === session.id) ?? null;
    }
    if (!user) {
      const res = NextResponse.json({ authenticated: false, githubOAuthEnabled });
      res.cookies.delete("sprintforge_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "student",
      githubOAuthEnabled,
      user: stripPassword(user),
    });
  }

  if (session.type === "institute") {
    let institution = await hydrateInstitutionOnlyFromPostgres(session.id);
    if (!institution) {
      await hydrateStoreFromPostgres();
      institution = listInstitutions().find((i) => i.id === session.id) ?? null;
    }
    if (!institution) {
      const res = NextResponse.json({ authenticated: false, githubOAuthEnabled });
      res.cookies.delete("sprintforge_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "institute",
      githubOAuthEnabled,
      institution: stripInstPassword(institution),
    });
  }

  return NextResponse.json({
    authenticated: true,
    type: "superadmin",
    githubOAuthEnabled,
  });
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local-client";

  try {
    const parsedReq = await parseBoundedJson<{
      action:
        | "register_student"
        | "login_student"
        | "login_institute"
        | "apply_institute"
        | "forgot_password_request"
        | "forgot_password_confirm"
        | "demo_login"
        | "login_superadmin"
        | "refresh_session"
        | "logout";
      name?: string;
      email?: string;
      password?: string;
      newPassword?: string;
      otp?: string;
      accountType?: "student" | "institute";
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
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete("sprintforge_session");
      return res;
    }

    if (body.action === "refresh_session") {
      const session = readVerifiedSessionFromRequest(request);
      if (!session) {
        const res = NextResponse.json({ error: "Session expired" }, { status: 401 });
        res.cookies.delete("sprintforge_session");
        return res;
      }
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: session.id, type: session.type }),
        getCookieOptions(request)
      );
      return res;
    }

    // Allow large shared campus Wi-Fi/NAT labs (1,000+ students/min per IP)
    // while enforcing strict per-account brute-force limits individually.
    if (!checkRateLimit(`auth-post:${ip}`, CAMPUS_NAT_AUTH_IP_LIMIT, 60_000)) {
      return NextResponse.json(
        { error: "Too many login attempts from network. Please wait 1 minute." },
        { status: 429 }
      );
    }

    const authTarget = (body.email ?? body.adminEmail ?? body.institutionCode ?? "")
      .trim()
      .toLowerCase();
    if (authTarget && !checkRateLimit(`auth-target:${ip}:${authTarget}`, PER_ACCOUNT_AUTH_LIMIT, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts for this account. Please wait 1 minute." },
        { status: 429 }
      );
    }

    if (body.action === "demo_login") {
      if (process.env.DISABLE_DEMO_LOGIN === "true") {
        return NextResponse.json(
          { error: "Demo mode is disabled in this environment" },
          { status: 403 }
        );
      }
      const targetId = body.userId === "u-real-demo" ? "u-real-demo" : "u-fe-1";
      let demo = await hydrateUserByIdFromPostgres(targetId);
      if (!demo) {
        await hydrateStoreFromPostgres();
        demo = listUsers().find((u) => u.id === targetId) ?? null;
      }
      if (!demo) {
        return NextResponse.json({ error: "Demo account not found" }, { status: 404 });
      }
      const res = NextResponse.json({ user: stripPassword(demo) });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: demo.id, type: "student" }),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "login_superadmin") {
      const lockKey = `superadmin:${ip}`;
      if (await isPersistedAccountLocked(lockKey)) {
        return NextResponse.json(
          { error: "Super-Admin temporarily locked after 5 failed attempts. Wait 5 minutes." },
          { status: 429 }
        );
      }
      const configuredAdmin =
        process.env.SUPERADMIN_KEY ?? process.env.ADMIN_SECRET;
      if (process.env.NODE_ENV === "production" && !configuredAdmin) {
        return NextResponse.json(
          { error: "Super-Admin authentication is not configured" },
          { status: 503 }
        );
      }
      const expected = configuredAdmin ?? "sprintforge-admin-2026";
      if (!body.secret || !timingSafeSecretEquals(body.secret.trim(), expected)) {
        await recordPersistedFailedLogin(lockKey);
        return NextResponse.json({ error: "Invalid Super-Admin key" }, { status: 401 });
      }
      await clearPersistedFailedLogins(lockKey);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: "superadmin", type: "superadmin" }),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "forgot_password_request") {
      await hydrateStoreFromPostgres();
      if (!body.email || !body.email.includes("@")) {
        return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
      }
      const otpEmailKey = `otp-req:${body.email.trim().toLowerCase()}`;
      if (!checkRateLimit(otpEmailKey, 3, 5 * 60_000)) {
        return NextResponse.json(
          { error: "Too many password reset requests for this email. Wait 5 minutes." },
          { status: 429 }
        );
      }
      const accType = body.accountType === "institute" ? "institute" : "student";
      const resendKey = process.env.RESEND_API_KEY;

      if (resendKey) {
        const otp = await issuePersistedPasswordResetOtp(body.email);
        await sendRoleLoopEmail({
          to: body.email,
          subject: "RoleLoop Password Reset Code",
          heading: "Password Reset Verification",
          bodyHtml: `<p>Your RoleLoop 6-digit password reset code is: <strong style="font-size:18px;letter-spacing:2px;">${otp}</strong></p><p>This code expires in 10 minutes.</p>`,
        });

        return NextResponse.json({
          ok: true,
          mode: "email_otp",
          message:
            "If an account matches this email, a 6-digit reset code was sent (valid for 10 minutes).",
        });
      }

      flagPasswordResetRequest(body.email, accType);
      return NextResponse.json({
        ok: true,
        mode: "admin_queue",
        message:
          accType === "student"
            ? "Password reset request sent to your Institution Placement Cell! Your admin can issue a new password from their Institute Portal."
            : "Password reset request logged—contact RoleLoop support to reset your Institute Admin password.",
      });
    }

    if (body.action === "forgot_password_confirm") {
      await hydrateStoreFromPostgres();
      if (!body.email || !body.otp || !body.newPassword) {
        return NextResponse.json(
          { error: "Email, 6-digit code, and new password are required" },
          { status: 400 }
        );
      }
      if (!isStrongPassword(body.newPassword)) {
        return NextResponse.json(
          { error: "New password must be 8+ characters with a letter and a number." },
          { status: 400 }
        );
      }
      const validOtp = await verifyAndConsumePersistedOtp(body.email, body.otp);
      if (!validOtp) {
        return NextResponse.json(
          { error: "Invalid or expired 6-digit reset code." },
          { status: 400 }
        );
      }
      const accType = body.accountType === "institute" ? "institute" : "student";
      resetPasswordByVerifiedEmail(body.email, accType, body.newPassword);
      return NextResponse.json({
        ok: true,
        message: "Password updated! You can now sign in with your new password.",
      });
    }

    if (body.action === "register_student") {
      await hydrateStoreFromPostgres();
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
      await flushPendingPgWrites();
      void sendRoleLoopEmail({
        to: result.user.email,
        subject: "Welcome to RoleLoop!",
        heading: "Your Engineering Workspace Is Ready",
        bodyHtml: buildWelcomeEmailHtml(
          result.user.name,
          result.institution.name,
          result.user.githubUsername
        ),
      });
      const res = NextResponse.json(
        { ...result, user: stripPassword(result.user) },
        { status: 201 }
      );
      res.cookies.set(
        "sprintforge_session",
        signSessionToken({ id: result.user.id, type: "student" }),
        getCookieOptions(request)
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
      if (await isPersistedAccountLocked(body.email)) {
        return NextResponse.json(
          { error: "Account temporarily locked due to repeated failed attempts. Try again in 5 minutes." },
          { status: 429 }
        );
      }
      const foundByEmail = await hydrateUserByEmailFromPostgres(body.email);
      if (!foundByEmail) {
        await hydrateStoreFromPostgres();
      }
      try {
        const user = loginStudent(body.email, body.password);
        await clearPersistedFailedLogins(body.email);
        const res = NextResponse.json({ user: stripPassword(user) });
        res.cookies.set(
          "sprintforge_session",
          signSessionToken({ id: user.id, type: "student" }),
          getCookieOptions(request)
        );
        return res;
      } catch (err) {
        await recordPersistedFailedLogin(body.email);
        throw err;
      }
    }

    if (body.action === "apply_institute") {
      await hydrateStoreFromPostgres();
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
      const instFound = await hydrateInstitutionOnlyFromPostgres(body.institutionCode);
      if (!instFound) {
        await hydrateStoreFromPostgres();
      }
      const lockKey = `inst:${body.institutionCode.toUpperCase()}:${body.adminEmail.toLowerCase()}`;
      if (await isPersistedAccountLocked(lockKey)) {
        return NextResponse.json(
          { error: "Account temporarily locked due to repeated failed attempts. Try again in 5 minutes." },
          { status: 429 }
        );
      }
      try {
        const institution = loginInstitute({
          code: body.institutionCode,
          adminEmail: body.adminEmail,
          password: body.password,
        });
        await clearPersistedFailedLogins(lockKey);
        const res = NextResponse.json({ institution: stripInstPassword(institution) });
        res.cookies.set(
          "sprintforge_session",
          signSessionToken({ id: institution.id, type: "institute" }),
          getCookieOptions(request)
        );
        return res;
      } catch (err) {
        await recordPersistedFailedLogin(lockKey);
        throw err;
      }
    }

    return NextResponse.json({ error: "Invalid auth action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth failed" },
      { status: 400 }
    );
  }
}
