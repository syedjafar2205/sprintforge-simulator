import crypto from "crypto";
import { NextResponse } from "next/server";
import { createOAuthStateRedirect } from "@/domain/oauth";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const url = new URL(request.url);
  const origin = url.origin;
  const intent = url.searchParams.get("intent") === "login" ? "login" : "register";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/?google_oauth=unconfigured", origin).toString()
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const authorizeUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", `${origin}/api/auth/google/callback`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "openid email profile");
  authorizeUrl.searchParams.set("prompt", "select_account");
  authorizeUrl.searchParams.set("state", state);

  return createOAuthStateRedirect(request, authorizeUrl, "google", state, intent);
}
