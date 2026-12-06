import crypto from "crypto";
import { NextResponse } from "next/server";
import { encryptAtRest, isHttpsRequest } from "../../../../domain/security";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const origin = new URL(request.url).origin;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?github_oauth=unconfigured`);
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const encryptedState = Buffer.from(
    JSON.stringify(encryptAtRest({ nonce, exp: Date.now() + 5 * 60_000 }))
  ).toString("base64url");

  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", `${origin}/api/auth/github/callback`);
  authorizeUrl.searchParams.set("scope", "read:user user:email");
  authorizeUrl.searchParams.set("state", nonce);

  const res = NextResponse.redirect(authorizeUrl.toString());
  res.cookies.set("roleloop_gh_oauth", encryptedState, {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
  return res;
}
