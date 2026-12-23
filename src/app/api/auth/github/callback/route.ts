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

interface GithubTokenResponse {
  access_token?: string;
  error?: string;
}

interface GithubUserResponse {
  id: number;
  login: string;
  name?: string | null;
  email?: string | null;
}

interface GithubEmailEntry {
  email: string;
  primary: boolean;
  verified: boolean;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return buildOAuthErrorRedirect(request, "github", oauthError);
  }
  if (!code) {
    return buildOAuthErrorRedirect(request, "github", "missing_code");
  }
  const stateCheck = verifyOAuthStateWithIntent(request, "github", state);
  if (!stateCheck.valid) {
    return buildOAuthErrorRedirect(request, "github", "invalid_state");
  }

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return buildOAuthErrorRedirect(request, "github", "unconfigured");
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${url.origin}/api/auth/github/callback`,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!tokenRes.ok) {
      return buildOAuthErrorRedirect(request, "github", "token_exchange_failed");
    }
    const tokenData = (await tokenRes.json()) as GithubTokenResponse;
    if (!tokenData.access_token) {
      return buildOAuthErrorRedirect(request, "github", "missing_token");
    }

    const ghHeaders = {
      authorization: `Bearer ${tokenData.access_token}`,
      accept: "application/vnd.github+json",
      "user-agent": "RoleLoop-OAuth",
    };

    const userRes = await fetch("https://api.github.com/user", {
      headers: ghHeaders,
      signal: AbortSignal.timeout(8_000),
    });
    if (!userRes.ok) {
      return buildOAuthErrorRedirect(request, "github", "userinfo_failed");
    }
    const ghUser = (await userRes.json()) as GithubUserResponse;
    if (!ghUser?.id || !ghUser?.login) {
      return buildOAuthErrorRedirect(request, "github", "invalid_profile");
    }

    let chosenEmail = "";
    let emailVerified = false;
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: ghHeaders,
      signal: AbortSignal.timeout(8_000),
    });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as GithubEmailEntry[];
      const verifiedPrimary = emails.find((e) => e.primary && e.verified);
      const anyVerified = emails.find((e) => e.verified);
      const chosen = verifiedPrimary ?? anyVerified ?? emails[0];
      if (chosen?.email) {
        chosenEmail = chosen.email.trim().toLowerCase();
        emailVerified = Boolean(chosen.verified);
      }
    }

    if (!chosenEmail || !emailVerified) {
      return buildOAuthErrorRedirect(request, "github", "unverified_email");
    }

    await ensurePostgresSeededOnce();
    await hydrateUserByEmailFromPostgres(chosenEmail);

    let student;
    if (stateCheck.intent === "login") {
      student = loginExistingOAuthStudent({
        provider: "github",
        oauthId: String(ghUser.id),
        email: chosenEmail,
        githubUsername: ghUser.login,
        emailVerified,
      });
      if (!student) {
        return buildOAuthErrorRedirect(request, "github", "signup_required");
      }
    } else {
      student = upsertOAuthStudent({
        provider: "github",
        oauthId: String(ghUser.id),
        email: chosenEmail,
        name: ghUser.name || ghUser.login,
        githubUsername: ghUser.login,
        emailVerified,
      });
    }
    await flushPendingPgWrites();

    return buildOAuthSuccessRedirect(request, student, "github");
  } catch {
    return buildOAuthErrorRedirect(request, "github", "oauth_failed");
  }
}
