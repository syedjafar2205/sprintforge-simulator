import { NextResponse } from "next/server";
import {
  buildVerificationCodeEmailHtml,
  buildWelcomeEmailHtml,
  detectCommonEmailDomainTypo,
  isEmailDeliveryConfigured,
  sendRoleLoopEmail,
} from "../../../domain/email";
import {
  CAMPUS_NAT_AUTH_IP_LIMIT,
  extractClientIpAddress,
  isHttpsRequest,
  isStrongPassword,
  isValidEmailAddress,
  PASSWORD_POLICY_ERROR,
  parseBoundedJson,
  PER_ACCOUNT_AUTH_LIMIT,
  readVerifiedSessionFromRequest,
  signSessionToken,
  timingSafeSecretEquals,
} from "../../../domain/security";
import { SESSION_COOKIE_TTL_MS } from "../../../domain/session-idle";
import { getStudentSessionPlanClaim } from "../../../domain/plans";
import type { CareerTrackId, Institution, User } from "../../../domain/types";
import { appendAuditEvent } from "../../../lib/audit-log";
import {
  getOrLoadCachedValue,
  invalidateCachePrefix,
} from "../../../lib/response-cache";
import {
  checkDistributedRateLimit,
  clearPersistedFailedLogins,
  isPersistedAccountLocked,
  issuePersistedOtp,
  recordPersistedFailedLogin,
  verifyAndConsumePersistedOtp,
} from "../../../repositories/auth-state";
import {
  completeStudentOnboarding,
  dismissStudentTour,
  ensurePostgresSeededOnce,
  flagPasswordResetRequest,
  flushPendingPgWrites,
  hydrateInstituteApplicationsFromPostgres,
  hydrateInstitutionOnlyFromPostgres,
  hydrateInstitutionsListFromPostgres,
  hydrateStoreFromPostgres,
  hydrateStudentWorkspaceFromPostgres,
  hydrateUserByEmailFromPostgres,
  hydrateUserByIdFromPostgres,
  isRegisteredEmail,
  listInstitutions,
  listUsers,
  loginInstitute,
  loginStudent,
  prepareRegistrationContextFromPostgres,
  registerStudent,
  resetPasswordByVerifiedEmail,
  submitInstituteApplication,
  validateStudentRegistrationEligibility,
} from "../../../repositories/store";
import { countStudentsByInstitutionFromPostgres, runInWorkerBackground } from "../../../repositories/pg-adapter";

function isLocalhostRequest(request: Request): boolean {
  try {
    const host = new URL(request.url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

function getCookieOptions(request: Request) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_COOKIE_TTL_MS / 1000),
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
  const googleOAuthEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      githubOAuthEnabled,
      googleOAuthEnabled,
    });
  }

  if (session.type === "student") {
    let user: User | null = null;
    try {
      const loadUser = async () => {
        let u = await hydrateUserByIdFromPostgres(session.id, { throwOnDbError: true });
        if (!u && !process.env.DATABASE_URL) {
          await hydrateStoreFromPostgres();
          u = listUsers().find((x) => x.id === session.id) ?? null;
        }
        return u;
      };
      user = process.env.VITEST
        ? await loadUser()
        : await getOrLoadCachedValue(`auth-me:${session.id}`, 10_000, loadUser);
    } catch (err) {
      console.warn("GET /api/auth transient DB error:", err instanceof Error ? err.message : String(err));
      return NextResponse.json(
        { error: "Temporary database error. Please retry.", transient: true },
        { status: 503 }
      );
    }
    if (!user) {
      invalidateCachePrefix(`auth-me:${session.id}`);
      const res = NextResponse.json({
        authenticated: false,
        githubOAuthEnabled,
        googleOAuthEnabled,
      });
      res.cookies.delete("roleloop_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "student",
      githubOAuthEnabled,
      googleOAuthEnabled,
      hasPassword: Boolean(user.passwordHash),
      user: stripPassword(user),
    });
  }

  if (session.type === "institute") {
    let institution: Institution | null = null;
    try {
      institution = await hydrateInstitutionOnlyFromPostgres(session.id, { throwOnDbError: true });
    } catch (err) {
      console.warn("GET /api/auth transient DB error:", err instanceof Error ? err.message : String(err));
      return NextResponse.json(
        { error: "Temporary database error. Please retry.", transient: true },
        { status: 503 }
      );
    }
    if (!institution && !process.env.DATABASE_URL) {
      await hydrateStoreFromPostgres();
      institution = listInstitutions().find((i) => i.id === session.id) ?? null;
    }
    if (!institution) {
      const res = NextResponse.json({
        authenticated: false,
        githubOAuthEnabled,
        googleOAuthEnabled,
      });
      res.cookies.delete("roleloop_session");
      return res;
    }
    return NextResponse.json({
      authenticated: true,
      type: "institute",
      githubOAuthEnabled,
      googleOAuthEnabled,
      institution: stripInstPassword(institution),
    });
  }

  return NextResponse.json({
    authenticated: true,
    type: "superadmin",
    githubOAuthEnabled,
    googleOAuthEnabled,
  });
}

export async function POST(request: Request) {
  const ip = extractClientIpAddress(request);

  try {
    const parsedReq = await parseBoundedJson<{
      action:
        | "send_register_otp"
        | "register_student"
        | "complete_onboarding"
        | "login_student"
        | "login_institute"
        | "apply_institute"
        | "forgot_password_request"
        | "forgot_password_confirm"
        | "login_superadmin"
        | "refresh_session"
        | "dismiss_tour"
        | "logout";
      tour?: "lobby" | "workspace";
      name?: string;
      email?: string;
      password?: string;
      newPassword?: string;
      otp?: string;
      accountType?: "student" | "institute";
      githubUsername?: string;
      institutionCode?: string;
      isIndividualLearner?: boolean;
      requireOnboarding?: boolean;
      joiningMode?: "campus" | "solo";
      college?: string;
      department?: string;
      graduationYear?: number;
      careerTrack?: CareerTrackId;
      skillLevel?: "zero" | "basics";
      placementTimeline?: "30d" | "90d" | "6m";
      adminEmail?: string;
      institutionName?: string;
      contactName?: string;
      contactPhone?: string;
      designation?: string;
      affiliation?: string;
      programType?: "btech" | "degree" | "both";
      offeredCourses?: string[];
      city?: string;
      requestedSeats?: number;
      userId?: string;
      secret?: string;
    }>(request, 32_768);
    if (!parsedReq.ok) {
      return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
    }
    const body = parsedReq.data;

    if (body.action === "dismiss_tour") {
      const session = readVerifiedSessionFromRequest(request);
      if (!session || session.type !== "student") {
        return NextResponse.json({ error: "Student sign-in required" }, { status: 401 });
      }
      const tour = body.tour === "workspace" ? "workspace" : "lobby";
      await hydrateUserByIdFromPostgres(session.id);
      const updated = dismissStudentTour(session.id, tour);
      await flushPendingPgWrites();
      invalidateCachePrefix(`auth-me:${session.id}`);
      invalidateCachePrefix(`auth-refresh:${session.id}`);
      return NextResponse.json({ ok: true, user: updated });
    }

    if (body.action === "logout") {
      const current = readVerifiedSessionFromRequest(request);
      if (current) {
        invalidateCachePrefix(`auth-me:${current.id}`);
        invalidateCachePrefix(`auth-refresh:${current.id}`);
      }
      const res = NextResponse.json({ ok: true });
      res.cookies.delete("roleloop_session");
      return res;
    }

    if (body.action === "refresh_session") {
      const session = readVerifiedSessionFromRequest(request);
      if (!session) {
        const res = NextResponse.json({ error: "Session expired" }, { status: 401 });
        res.cookies.delete("roleloop_session");
        return res;
      }
      let studentPlanClaim: ReturnType<typeof getStudentSessionPlanClaim> | undefined;
      if (session.type === "student") {
        let user: User | null = null;
        try {
          const loadUser = async () => {
            let u = await hydrateUserByIdFromPostgres(session.id, { throwOnDbError: true });
            if (!u) {
              await ensurePostgresSeededOnce();
              u = listUsers().find((x) => x.id === session.id) ?? null;
            }
            return u;
          };
          user = process.env.VITEST
            ? await loadUser()
            : await getOrLoadCachedValue(`auth-refresh:${session.id}`, 45_000, loadUser);
        } catch (err) {
          console.warn("refresh_session transient DB error:", err instanceof Error ? err.message : String(err));
          return NextResponse.json(
            { error: "Temporary database error. Please retry.", transient: true },
            { status: 503 }
          );
        }
        if (!user) {
          invalidateCachePrefix(`auth-refresh:${session.id}`);
          const res = NextResponse.json({ error: "Account not found" }, { status: 401 });
          res.cookies.delete("roleloop_session");
          return res;
        }
        studentPlanClaim = getStudentSessionPlanClaim(user);
      } else if (session.type === "institute") {
        try {
          await hydrateInstitutionOnlyFromPostgres(session.id, { throwOnDbError: true });
        } catch (err) {
          console.warn("refresh_session transient DB error:", err instanceof Error ? err.message : String(err));
          return NextResponse.json(
            { error: "Temporary database error. Please retry.", transient: true },
            { status: 503 }
          );
        }
        const inst = listInstitutions().find((i) => i.id === session.id);
        if (!inst) {
          await ensurePostgresSeededOnce();
          if (!listInstitutions().some((i) => i.id === session.id)) {
            const res = NextResponse.json({ error: "Institution not found" }, { status: 401 });
            res.cookies.delete("roleloop_session");
            return res;
          }
        }
      }
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "roleloop_session",
        signSessionToken(
          {
            id: session.id,
            type: session.type,
            ...(studentPlanClaim ?? {}),
          },
          SESSION_COOKIE_TTL_MS
        ),
        getCookieOptions(request)
      );
      return res;
    }

    // Allow large shared campus Wi-Fi/NAT labs (1,000+ students/min per IP)
    // while enforcing strict per-account brute-force limits individually.
    if (
      !(await checkDistributedRateLimit(
        `auth-post:${ip}`,
        CAMPUS_NAT_AUTH_IP_LIMIT,
        60_000
      ))
    ) {
      return NextResponse.json(
        { error: "Too many login attempts from network. Please wait 1 minute." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const authTarget = (
      typeof body.email === "string"
        ? body.email
        : typeof body.adminEmail === "string"
          ? body.adminEmail
          : typeof body.institutionCode === "string"
            ? body.institutionCode
            : ""
    )
      .trim()
      .toLowerCase();
    if (
      authTarget &&
      !(await checkDistributedRateLimit(
        `auth-target:${ip}:${authTarget}`,
        PER_ACCOUNT_AUTH_LIMIT,
        60_000
      ))
    ) {
      return NextResponse.json(
        { error: "Too many attempts for this account. Please wait 1 minute." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    if (body.action === "login_superadmin") {
      const lockKey = `superadmin:${ip}`;
      const globalRateAllowed = await checkDistributedRateLimit(
        "superadmin:global",
        20,
        5 * 60_000
      );
      if (!globalRateAllowed || (await isPersistedAccountLocked(lockKey))) {
        const lockRes = NextResponse.json(
          { error: "Super-Admin temporarily locked after repeated failed attempts. Wait 5 minutes." },
          { status: 429, headers: { "Retry-After": "300" } }
        );
        lockRes.cookies.delete("roleloop_session");
        return lockRes;
      }
      const configuredAdmin =
        process.env.SUPERADMIN_KEY?.trim() || process.env.ADMIN_SECRET?.trim();
      if (process.env.NODE_ENV === "production" && !configuredAdmin) {
        return NextResponse.json(
          { error: "Super-Admin authentication is not configured" },
          { status: 503 }
        );
      }
      const expected = configuredAdmin || "roleloop-admin-2026";
      if (
        typeof body.secret !== "string" ||
        !body.secret.trim() ||
        !timingSafeSecretEquals(body.secret.trim(), expected)
      ) {
        await recordPersistedFailedLogin(lockKey);
        const badRes = NextResponse.json({ error: "Invalid Super-Admin key" }, { status: 401 });
        badRes.cookies.delete("roleloop_session");
        return badRes;
      }
      await clearPersistedFailedLogins(lockKey);
      await appendAuditEvent({
        actorId: "superadmin",
        actorType: "superadmin",
        action: "login_superadmin",
        target: "admin_console",
      });
      const res = NextResponse.json({ ok: true });
      res.cookies.set(
        "roleloop_session",
        signSessionToken({ id: "superadmin", type: "superadmin" }, SESSION_COOKIE_TTL_MS),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "forgot_password_request") {
      if (!body.email || !isValidEmailAddress(body.email)) {
        return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
      }
      const cleanEmail = body.email.trim().toLowerCase();
      const otpEmailKey = `otp-req:${cleanEmail}`;
      if (!(await checkDistributedRateLimit(otpEmailKey, 3, 5 * 60_000))) {
        return NextResponse.json(
          { error: "Too many password reset requests for this email. Wait 5 minutes." },
          { status: 429, headers: { "Retry-After": "300" } }
        );
      }
      const accType = body.accountType === "institute" ? "institute" : "student";
      await ensurePostgresSeededOnce();
      if (accType === "student") {
        await hydrateUserByEmailFromPostgres(cleanEmail);
      } else {
        await hydrateInstitutionsListFromPostgres();
      }

      if (isEmailDeliveryConfigured()) {
        const resetOtpPurpose =
          accType === "institute"
            ? "password_reset_institute"
            : "password_reset_student";
        const otp = await issuePersistedOtp(cleanEmail, resetOtpPurpose);
        const sent = await sendRoleLoopEmail({
          to: cleanEmail,
          subject: "RoleLoop Password Reset Code",
          heading: "Password Reset Verification",
          bodyHtml: buildVerificationCodeEmailHtml(
            otp,
            "Enter this 6-digit password reset code to set a new password."
          ),
        });
        if (!sent.sent) {
          return NextResponse.json(
            {
              error:
                "Could not deliver password reset email right now. Please try again or contact support@roleloop.in.",
            },
            { status: 502 }
          );
        }

        return NextResponse.json({
          ok: true,
          mode: "email_otp",
          message:
            "If an account matches this email, a 6-digit reset code was sent (valid for 10 minutes).",
        });
      }

      flagPasswordResetRequest(cleanEmail, accType);
      await flushPendingPgWrites();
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
      if (
        typeof body.email !== "string" ||
        !isValidEmailAddress(body.email) ||
        typeof body.otp !== "string" ||
        typeof body.newPassword !== "string"
      ) {
        return NextResponse.json(
          { error: "Valid email, 6-digit code, and new password are required" },
          { status: 400 }
        );
      }
      const cleanResetEmail = body.email.trim().toLowerCase();
      if (
        !(await checkDistributedRateLimit(
          `forgot-confirm:${cleanResetEmail}`,
          8,
          5 * 60_000
        ))
      ) {
        return NextResponse.json(
          { error: "Too many reset verification attempts. Wait 5 minutes." },
          { status: 429, headers: { "Retry-After": "300" } }
        );
      }
      if (!isStrongPassword(body.newPassword)) {
        return NextResponse.json(
          { error: PASSWORD_POLICY_ERROR },
          { status: 400 }
        );
      }
      const accType = body.accountType === "institute" ? "institute" : "student";
      await ensurePostgresSeededOnce();
      if (accType === "student") {
        await hydrateUserByEmailFromPostgres(cleanResetEmail);
      } else {
        await hydrateInstitutionsListFromPostgres();
      }
      const resetOtpPurpose =
        accType === "institute"
          ? "password_reset_institute"
          : "password_reset_student";
      const validOtp = await verifyAndConsumePersistedOtp(
        cleanResetEmail,
        body.otp,
        resetOtpPurpose
      );
      if (!validOtp) {
        return NextResponse.json(
          { error: "Invalid or expired 6-digit reset code." },
          { status: 400 }
        );
      }
      resetPasswordByVerifiedEmail(cleanResetEmail, accType, body.newPassword);
      if (accType === "institute") {
        const inst = listInstitutions().find(
          (i) => i.adminEmail.trim().toLowerCase() === cleanResetEmail
        );
        await Promise.all([
          clearPersistedFailedLogins(`inst:${cleanResetEmail}`),
          ...(inst?.code
            ? [clearPersistedFailedLogins(`inst:${inst.code.toUpperCase()}:${cleanResetEmail}`)]
            : []),
        ]);
      } else {
        await clearPersistedFailedLogins(cleanResetEmail);
      }
      await flushPendingPgWrites();
      return NextResponse.json({
        ok: true,
        message: "Password updated! You can now sign in with your new password.",
      });
    }

    if (body.action === "send_register_otp") {
      if (!body.email || !isValidEmailAddress(body.email)) {
        return NextResponse.json(
          { error: "Please enter a valid email address before clicking Verify." },
          { status: 400 }
        );
      }
      const cleanEmail = body.email.trim().toLowerCase();
      const suggestedDomain = detectCommonEmailDomainTypo(cleanEmail);
      if (suggestedDomain) {
        return NextResponse.json(
          {
            error: `Did you mean @${suggestedDomain}? Please fix the typo in "${cleanEmail}" before requesting a verification code.`,
          },
          { status: 400 }
        );
      }
      if (!(await checkDistributedRateLimit(`reg-otp-ip:${ip}`, 300, 10 * 60_000))) {
        return NextResponse.json(
          { error: "Too many verification requests from this network. Try again shortly." },
          { status: 429 }
        );
      }
      if (!(await checkDistributedRateLimit(`reg-otp-email:${cleanEmail}`, 3, 5 * 60_000))) {
        return NextResponse.json(
          { error: "Verification code already sent recently. Wait a moment or check your inbox." },
          { status: 429 }
        );
      }
      await prepareRegistrationContextFromPostgres({
        email: cleanEmail,
        institutionCode: body.institutionCode,
        isIndividualLearner: body.isIndividualLearner,
      });
      if (isRegisteredEmail(cleanEmail)) {
        return NextResponse.json(
          {
            error:
              "This email is already registered. Please switch to Student Login to sign in.",
          },
          { status: 409 }
        );
      }

      const otp = await issuePersistedOtp(cleanEmail, "register_verify", 10 * 60_000);

      if (isEmailDeliveryConfigured()) {
        const sent = await sendRoleLoopEmail({
          to: cleanEmail,
          subject: "RoleLoop Student Email Verification Code",
          heading: "Verify Your Student Email",
          bodyHtml: buildVerificationCodeEmailHtml(
            otp,
            "Enter this 6-digit verification code together with your chosen password to finish registering your RoleLoop student account."
          ),
        });
        if (!sent.sent) {
          return NextResponse.json(
            {
              error:
                "Could not send verification email right now. Check the email address or contact support@roleloop.in.",
            },
            { status: 502 }
          );
        }
        return NextResponse.json({
          ok: true,
          mode: "email_otp",
          message: `Verification code sent to ${cleanEmail}. Enter the 6-digit code and choose your password below.`,
        });
      }

      const allowLocalPreview =
        process.env.NODE_ENV !== "production" ||
        (process.env.ROLELOOP_E2E_LOCAL_MAILBOX === "1" &&
          isLocalhostRequest(request));

      if (!allowLocalPreview) {
        return NextResponse.json(
          {
            error:
              "Email verification service is temporarily unavailable. Contact support@roleloop.in.",
          },
          { status: 503 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: "local_dev_preview",
        devPreviewCode: otp,
        message: `Local preview (email provider not configured here): use code ${otp} below and choose your password to register.`,
      });
    }

    if (body.action === "register_student") {
      const requireOnboarding = Boolean(body.requireOnboarding);
      const isIndividual = requireOnboarding ? true : Boolean(body.isIndividualLearner);
      if (
        !body.email ||
        !isValidEmailAddress(body.email) ||
        (!requireOnboarding &&
          (!body.name?.trim() || (!isIndividual && !body.institutionCode?.trim())))
      ) {
        return NextResponse.json(
          {
            error:
              "Student name, valid email, and institution code (or Individual Learner mode) are required",
          },
          { status: 400 }
        );
      }
      if (!body.otp || !/^\d{6}$/.test(body.otp.trim())) {
        return NextResponse.json(
          {
            error:
              "Please click Verify Email and enter your 6-digit email verification code.",
          },
          { status: 400 }
        );
      }
      if (!body.password || !isStrongPassword(body.password)) {
        return NextResponse.json(
          {
            error: PASSWORD_POLICY_ERROR,
          },
          { status: 400 }
        );
      }

      const cleanEmail = body.email.trim().toLowerCase();
      const regContext = await prepareRegistrationContextFromPostgres({
        email: cleanEmail,
        githubUsername: body.githubUsername,
        institutionCode: requireOnboarding ? undefined : body.institutionCode,
        isIndividualLearner: isIndividual,
      });

      // Check registration eligibility & duplicate email BEFORE consuming the OTP
      validateStudentRegistrationEligibility({
        email: cleanEmail,
        institutionCode: requireOnboarding ? undefined : body.institutionCode,
        isIndividualLearner: isIndividual,
        precomputedUsedSeats: regContext?.usedSeats,
      });

      const validOtp = await verifyAndConsumePersistedOtp(
        cleanEmail,
        body.otp.trim(),
        "register_verify"
      );
      if (!validOtp) {
        return NextResponse.json(
          {
            error:
              "Invalid or expired 6-digit verification code. Click Verify Email to request a fresh code.",
          },
          { status: 400 }
        );
      }

      const result = registerStudent({
        name: body.name,
        email: cleanEmail,
        institutionCode: requireOnboarding ? undefined : body.institutionCode,
        isIndividualLearner: isIndividual,
        department: body.department,
        graduationYear: body.graduationYear,
        githubUsername: body.githubUsername,
        password: body.password,
        emailVerified: true,
        requirePlanSelection: requireOnboarding ? true : isIndividual,
        requireOnboarding,
        skipAutoAssignRole: true,
        precomputedUsedSeats: regContext?.usedSeats,
      });
      await clearPersistedFailedLogins(cleanEmail);
      await flushPendingPgWrites();
      runInWorkerBackground(sendRoleLoopEmail({
        to: result.user.email,
        subject: "Welcome to RoleLoop!",
        heading: "Your Verified Engineering Workspace Is Ready",
        bodyHtml: buildWelcomeEmailHtml(
          result.user.name,
          result.institution.name,
          result.user.githubUsername
        ),
      }));
      const res = NextResponse.json(
        {
          ok: true,
          registered: true,
          emailVerified: true,
          user: stripPassword(result.user),
          institution: stripInstPassword(result.institution),
          assignedGroup: result.assignedGroup,
          assignedRole: result.assignedRole,
          requirePlanSelection: Boolean(result.user.planSelectionPending),
          requireOnboarding: result.user.profileCompleted === false,
          redirectTo:
            result.user.profileCompleted === false
              ? "/onboarding"
              : result.user.planSelectionPending
                ? "/pricing?onboarding=1"
                : "/home",
          message:
            "Email verified and registration complete! Choose your plan to unlock your workspace.",
        },
        { status: 201 }
      );
      res.cookies.set(
        "roleloop_session",
        signSessionToken(
          {
            id: result.user.id,
            type: "student",
            ...getStudentSessionPlanClaim(result.user),
          },
          SESSION_COOKIE_TTL_MS
        ),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "complete_onboarding") {
      const session = readVerifiedSessionFromRequest(request);
      if (!session || session.type !== "student") {
        return NextResponse.json(
          { error: "Please sign in as a student to complete onboarding." },
          { status: 401 }
        );
      }
      if (
        !body.name?.trim() ||
        (body.joiningMode !== "campus" && body.joiningMode !== "solo")
      ) {
        return NextResponse.json(
          { error: "Full name and joining mode (campus or solo) are required." },
          { status: 400 }
        );
      }

      if (
        body.password !== undefined &&
        (typeof body.password !== "string" ||
          (body.password.trim() && !isStrongPassword(body.password)))
      ) {
        return NextResponse.json(
          {
            error: PASSWORD_POLICY_ERROR,
          },
          { status: 400 }
        );
      }

      await ensurePostgresSeededOnce();
      await hydrateStudentWorkspaceFromPostgres(session.id);
      let precomputedUsedSeats: number | undefined;
      if (body.joiningMode === "campus" && body.institutionCode?.trim()) {
        const code = body.institutionCode.trim();
        await hydrateInstitutionOnlyFromPostgres(code);
        const matchedInst = listInstitutions().find(
          (inst) =>
            inst.code.toUpperCase() === code.toUpperCase() &&
            inst.code !== "OPEN-COHORT"
        );
        if (matchedInst && process.env.DATABASE_URL && !process.env.VITEST) {
          const remoteCount = await countStudentsByInstitutionFromPostgres(
            matchedInst.id,
            matchedInst.name
          );
          if (typeof remoteCount === "number") {
            precomputedUsedSeats = remoteCount;
          }
        }
      }

      let onboardingResult: ReturnType<typeof completeStudentOnboarding>;
      try {
        onboardingResult = completeStudentOnboarding(session.id, {
          name: body.name,
          joiningMode: body.joiningMode,
          institutionCode: body.institutionCode,
          college: body.college,
          department: body.department,
          graduationYear: Number(body.graduationYear) || 2027,
          githubUsername: body.githubUsername,
          careerTrack: body.careerTrack,
          skillLevel: body.skillLevel,
          placementTimeline: body.placementTimeline,
          password: body.password,
          precomputedUsedSeats,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Onboarding failed.";
        return NextResponse.json(
          { error: msg },
          { status: /already been completed/i.test(msg) ? 409 : 400 }
        );
      }
      await flushPendingPgWrites();

      const res = NextResponse.json({
        ok: true,
        user: stripPassword(onboardingResult.user),
        redirectTo: onboardingResult.redirectTo,
      });
      res.cookies.set(
        "roleloop_session",
        signSessionToken(
          {
            id: onboardingResult.user.id,
            type: "student",
            ...getStudentSessionPlanClaim(onboardingResult.user),
          },
          SESSION_COOKIE_TTL_MS
        ),
        getCookieOptions(request)
      );
      return res;
    }

    if (body.action === "login_student") {
      if (
        typeof body.email !== "string" ||
        !body.email.trim() ||
        typeof body.password !== "string" ||
        body.password.length === 0
      ) {
        const badRes = NextResponse.json(
          { error: "Both email and password are required" },
          { status: 400 }
        );
        badRes.cookies.delete("roleloop_session");
        return badRes;
      }
      const cleanLoginEmail = body.email.trim().toLowerCase();
      if (await isPersistedAccountLocked(cleanLoginEmail)) {
        const lockRes = NextResponse.json(
          { error: "Account temporarily locked due to repeated failed attempts. Try again in 5 minutes." },
          { status: 429 }
        );
        lockRes.cookies.delete("roleloop_session");
        return lockRes;
      }
      await ensurePostgresSeededOnce();
      await hydrateUserByEmailFromPostgres(cleanLoginEmail);
      try {
        const user = loginStudent(cleanLoginEmail, body.password);
        await clearPersistedFailedLogins(cleanLoginEmail);
        const res = NextResponse.json({ user: stripPassword(user) });
        res.cookies.set(
          "roleloop_session",
          signSessionToken(
            {
              id: user.id,
              type: "student",
              ...getStudentSessionPlanClaim(user),
            },
            SESSION_COOKIE_TTL_MS
          ),
          getCookieOptions(request)
        );
        return res;
      } catch (err) {
        await recordPersistedFailedLogin(cleanLoginEmail, { alreadyRecordedLocally: true });
        const failRes = NextResponse.json(
          { error: err instanceof Error ? err.message : "Auth failed" },
          { status: 400 }
        );
        failRes.cookies.delete("roleloop_session");
        return failRes;
      }
    }

    if (body.action === "apply_institute") {
      if (!(await checkDistributedRateLimit(`inst-apply:${ip}`, 5, 3_600_000))) {
        return NextResponse.json(
          { error: "Too many institute applications from this network. Please try again in an hour." },
          { status: 429 }
        );
      }
      await hydrateInstituteApplicationsFromPostgres();
      if (!body.institutionName || !body.adminEmail) {
        return NextResponse.json(
          { error: "College name and official admin email are required" },
          { status: 400 }
        );
      }
      if (!body.password || !isStrongPassword(body.password)) {
        return NextResponse.json(
          {
            error: PASSWORD_POLICY_ERROR,
          },
          { status: 400 }
        );
      }
      const application = submitInstituteApplication({
        institutionName: body.institutionName,
        adminEmail: body.adminEmail,
        contactName: body.contactName ?? "Placement Officer",
        contactPhone: body.contactPhone ?? "",
        designation: body.designation,
        affiliation: body.affiliation,
        programType: body.programType,
        offeredCourses: Array.isArray(body.offeredCourses) ? body.offeredCourses : undefined,
        city: body.city ?? "",
        requestedSeats: body.requestedSeats,
        password: body.password,
      });
      await flushPendingPgWrites();
      if (isEmailDeliveryConfigured()) {
        const supportInbox = (process.env.SUPPORT_INBOX_EMAIL ?? "support@roleloop.in").trim();
        await sendRoleLoopEmail({
          to: supportInbox,
          replyTo: body.adminEmail,
          subject: `[Campus Pilot Request] ${body.institutionName} (${body.requestedSeats ?? 50} seats)`,
          heading: "New University & Placement Pilot Application",
          text: `Institution: ${body.institutionName}\nAdmin Email: ${body.adminEmail}\nContact: ${body.contactName ?? "Placement Officer"}\nPhone: ${body.contactPhone ?? "N/A"}\nCity: ${body.city ?? "N/A"}\nRequested Seats: ${body.requestedSeats ?? 50}`,
        }).catch(() => {});
      }
      return NextResponse.json({ ok: true, application }, { status: 201 });
    }

    if (body.action === "login_institute") {
      if (
        typeof body.institutionCode !== "string" ||
        !body.institutionCode.trim() ||
        typeof body.adminEmail !== "string" ||
        !body.adminEmail.trim() ||
        typeof body.password !== "string" ||
        body.password.length === 0
      ) {
        const badRes = NextResponse.json(
          { error: "Institution code, admin email, and admin password are required" },
          { status: 400 }
        );
        badRes.cookies.delete("roleloop_session");
        return badRes;
      }
      await hydrateInstitutionOnlyFromPostgres(body.institutionCode);
      const lockKey = `inst:${body.institutionCode.trim().toUpperCase()}:${body.adminEmail.trim().toLowerCase()}`;
      if (await isPersistedAccountLocked(lockKey)) {
        const lockRes = NextResponse.json(
          { error: "Account temporarily locked due to repeated failed attempts. Try again in 5 minutes." },
          { status: 429 }
        );
        lockRes.cookies.delete("roleloop_session");
        return lockRes;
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
          "roleloop_session",
          signSessionToken({ id: institution.id, type: "institute" }, SESSION_COOKIE_TTL_MS),
          getCookieOptions(request)
        );
        return res;
      } catch (err) {
        await recordPersistedFailedLogin(lockKey, { alreadyRecordedLocally: true });
        await recordPersistedFailedLogin(`inst:${body.adminEmail.trim().toLowerCase()}`, {
          alreadyRecordedLocally: true,
        });
        const failRes = NextResponse.json(
          { error: err instanceof Error ? err.message : "Auth failed" },
          { status: 400 }
        );
        failRes.cookies.delete("roleloop_session");
        return failRes;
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
