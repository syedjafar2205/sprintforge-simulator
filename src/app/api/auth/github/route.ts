import crypto from "crypto";
import { NextResponse } from "next/server";
import { createOAuthStateRedirect } from "@/domain/oauth";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  const url = new URL(request.url);
  const origin = url.origin;
  const intent = url.searchParams.get("intent") === "login" ? "login" : "register";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/?github_oauth=unconfigured", origin).toString()
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", `${origin}/api/auth/github/callback`);
  authorizeUrl.searchParams.set("scope", "read:user user:email");
  authorizeUrl.searchParams.set("state", state);

  return createOAuthStateRedirect(request, authorizeUrl, "github", state, intent);
}
