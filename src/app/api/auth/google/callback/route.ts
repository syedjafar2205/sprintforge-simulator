import {
  buildOAuthErrorRedirect,
  buildOAuthSuccessRedirect,
  verifyOAuthStateWithIntent,
} from "@/domain/oauth";
import {
  ensurePostgresSeededOnce,
  flushPendingPgWrites,
  hydrateUserByEmailFromPostgres,
  loginExistingOAuthStudent,
  upsertOAuthStudent,
} from "@/repositories/store";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return buildOAuthErrorRedirect(request, "google", oauthError);
  }
  if (!code) {
    return buildOAuthErrorRedirect(request, "google", "missing_code");
  }
  const stateCheck = verifyOAuthStateWithIntent(request, "google", state);
  if (!stateCheck.valid) {
    return buildOAuthErrorRedirect(request, "google", "invalid_state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return buildOAuthErrorRedirect(request, "google", "unconfigured");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!tokenRes.ok) {
      return buildOAuthErrorRedirect(request, "google", "token_exchange_failed");
    }
    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return buildOAuthErrorRedirect(request, "google", "missing_token");
    }

    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!userRes.ok) {
      return buildOAuthErrorRedirect(request, "google", "userinfo_failed");
    }
    const userInfo = (await userRes.json()) as GoogleUserInfo;
    if (!userInfo.sub || !userInfo.email || userInfo.email_verified !== true) {
      return buildOAuthErrorRedirect(request, "google", "unverified_email");
    }

    const cleanEmail = userInfo.email.trim().toLowerCase();
    await ensurePostgresSeededOnce();
    await hydrateUserByEmailFromPostgres(cleanEmail);

    let student;
    if (stateCheck.intent === "login") {
      student = loginExistingOAuthStudent({
        provider: "google",
        oauthId: String(userInfo.sub),
        email: cleanEmail,
        emailVerified: true,
      });
      if (!student) {
        return buildOAuthErrorRedirect(request, "google", "signup_required");
      }
    } else {
      student = upsertOAuthStudent({
        provider: "google",
        oauthId: String(userInfo.sub),
        email: cleanEmail,
        name:
          userInfo.name ||
          userInfo.given_name ||
          cleanEmail.split("@")[0] ||
          "Student",
        emailVerified: true,
      });
    }
    await flushPendingPgWrites();

    return buildOAuthSuccessRedirect(request, student, "google");
  } catch {
    return buildOAuthErrorRedirect(request, "google", "oauth_failed");
  }
}
