import { NextResponse } from "next/server";
import { getStudentSessionPlanClaim, getUserPlanStatus } from "@/domain/plans";
import {
  decryptAtRest,
  encryptAtRest,
  isHttpsRequest,
  signSessionToken,
  timingSafeSecretEquals,
} from "@/domain/security";
import { SESSION_COOKIE_TTL_MS } from "@/domain/session-idle";
import type { User } from "@/domain/types";

export type OAuthProvider = "google" | "github";

interface OAuthStatePayload {
  state: string;
  provider: OAuthProvider;
  createdAt: number;
  intent?: "login" | "register";
}

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export function getOAuthStateCookieName(provider: OAuthProvider): string {
  return provider === "google"
    ? "roleloop_google_oauth"
    : "roleloop_github_oauth";
}

function readCookieFromRequest(request: Request, cookieName: string): string | null {
  const rawCookie = request.headers.get("cookie") ?? "";
  for (const part of rawCookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    if (name === cookieName) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function createOAuthStateRedirect(
  request: Request,
  authorizeUrl: URL,
  provider: OAuthProvider,
  state: string,
  intent: "login" | "register" = "register"
): NextResponse {
  const cookieName = getOAuthStateCookieName(provider);
  const envelope = encryptAtRest({
    state,
    provider,
    createdAt: Date.now(),
    intent,
  } satisfies OAuthStatePayload);
  const encoded = Buffer.from(JSON.stringify(envelope), "utf8").toString(
    "base64url"
  );

  const response = NextResponse.redirect(authorizeUrl.toString());
  response.cookies.set(cookieName, encoded, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: OAUTH_STATE_TTL_MS / 1000,
  });
  return response;
}

export function verifyOAuthStateWithIntent(
  request: Request,
  provider: OAuthProvider,
  incomingState: string | null
): { valid: boolean; intent: "login" | "register" } {
  if (!incomingState) return { valid: false, intent: "register" };
  const cookieName = getOAuthStateCookieName(provider);
  const raw = readCookieFromRequest(request, cookieName);
  if (!raw) return { valid: false, intent: "register" };
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8")
    ) as unknown;
    const payload = decryptAtRest<OAuthStatePayload>(parsed);
    if (
      !payload ||
      payload.provider !== provider ||
      typeof payload.state !== "string" ||
      typeof payload.createdAt !== "number"
    ) {
      return { valid: false, intent: "register" };
    }
    if (Date.now() - payload.createdAt > OAUTH_STATE_TTL_MS) {
      return { valid: false, intent: "register" };
    }
    const valid = timingSafeSecretEquals(incomingState, payload.state);
    return {
      valid,
      intent: payload.intent === "login" ? "login" : "register",
    };
  } catch {
    return { valid: false, intent: "register" };
  }
}

export function verifyOAuthStateCookie(
  request: Request,
  provider: OAuthProvider,
  incomingState: string | null
): boolean {
  return verifyOAuthStateWithIntent(request, provider, incomingState).valid;
}

export function resolvePostOAuthRedirectPath(user: User): string {
  if (user.profileCompleted === false) {
    return "/onboarding";
  }
  const plan = getUserPlanStatus(user);
  if (plan.proExpired) {
    return "/pricing?upgrade=pro";
  }
  if (plan.planSelectionPending || plan.trialExpired) {
    return "/pricing?onboarding=1";
  }
  return "/home";
}

export function buildOAuthErrorRedirect(
  request: Request,
  provider: OAuthProvider,
  errorCode: string
): NextResponse {
  const origin = new URL(request.url).origin;
  const target = new URL(`/?${provider}_oauth=${encodeURIComponent(errorCode)}`, origin);
  const response = NextResponse.redirect(target.toString());
  response.cookies.set(getOAuthStateCookieName(provider), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function buildOAuthSuccessRedirect(
  request: Request,
  user: User,
  provider: OAuthProvider
): NextResponse {
  const origin = new URL(request.url).origin;
  const redirectPath = resolvePostOAuthRedirectPath(user);
  const target = new URL(redirectPath, origin);
  const token = signSessionToken(
    { id: user.id, type: "student", ...getStudentSessionPlanClaim(user) },
    SESSION_COOKIE_TTL_MS
  );
  const secure = isHttpsRequest(request);

  const response = NextResponse.redirect(target.toString());
  response.cookies.set("roleloop_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(SESSION_COOKIE_TTL_MS / 1000),
  });
  response.cookies.set(getOAuthStateCookieName(provider), "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  return response;
}
