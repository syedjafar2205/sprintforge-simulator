import { NextResponse } from "next/server";
import {
  DEFAULT_SESSION_TTL_MS,
  decryptAtRest,
  isHttpsRequest,
  sanitizeText,
  signSessionToken,
  timingSafeSecretEquals,
} from "../../../../../domain/security";
import {
  flushPendingPgWrites,
  hydrateStoreFromPostgres,
  upsertGithubOAuthStudent,
} from "../../../../../repositories/store";

export async function GET(request: Request) {
  await hydrateStoreFromPostgres();
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret || !code || !stateParam) {
    return NextResponse.redirect(`${origin}/?github_oauth=failed`);
  }

  // Verify encrypted CSRF state cookie
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookieMatch = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("roleloop_gh_oauth="));
  if (!cookieMatch) {
    return NextResponse.redirect(`${origin}/?github_oauth=invalid_state`);
  }

  try {
    const rawCookie = cookieMatch.slice("roleloop_gh_oauth=".length);
    const decoded = decryptAtRest<{ nonce: string; exp: number }>(
      JSON.parse(Buffer.from(rawCookie, "base64url").toString("utf8"))
    );
    if (
      !decoded.nonce ||
      Date.now() > decoded.exp ||
      !timingSafeSecretEquals(stateParam, decoded.nonce)
    ) {
      return NextResponse.redirect(`${origin}/?github_oauth=invalid_state`);
    }
  } catch {
    return NextResponse.redirect(`${origin}/?github_oauth=invalid_state`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${origin}/api/auth/github/callback`,
      }),
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${origin}/?github_oauth=token_error`);
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "RoleLoop-OAuth/1.0",
    };

    const userRes = await fetch("https://api.github.com/user", { headers: ghHeaders });
    const ghUser = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string;
      email?: string | null;
    };
    if (!ghUser.id || !ghUser.login) {
      return NextResponse.redirect(`${origin}/?github_oauth=profile_error`);
    }

    let verifiedEmail = "";
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: ghHeaders,
    });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const primaryVerified =
        emails.find((e) => e.primary && e.verified) ??
        emails.find((e) => e.verified);
      if (primaryVerified?.email) {
        verifiedEmail = primaryVerified.email;
      }
    }

    const emailVerifiedByGithub = Boolean(verifiedEmail);
    const user = upsertGithubOAuthStudent({
      githubOAuthId: String(ghUser.id),
      githubUsername: sanitizeText(ghUser.login, 40),
      name: sanitizeText(ghUser.name || ghUser.login, 80),
      email:
        verifiedEmail || `${ghUser.id}+${ghUser.login}@users.noreply.github.com`,
      emailVerifiedByGithub,
    });
    await flushPendingPgWrites();

    const res = NextResponse.redirect(`${origin}/workspace`);
    res.cookies.delete("roleloop_gh_oauth");
    res.cookies.set("roleloop_session", signSessionToken({ id: user.id, type: "student" }), {
      httpOnly: true,
      secure: isHttpsRequest(request),
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(DEFAULT_SESSION_TTL_MS / 1000),
    });
    return res;
  } catch {
    const res = NextResponse.redirect(`${origin}/?github_oauth=error`);
    res.cookies.delete("roleloop_gh_oauth");
    return res;
  }
}
