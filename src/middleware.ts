import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  CAMPUS_NAT_API_IP_LIMIT,
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  isValidSameOriginRequest,
  verifyEdgeSessionToken,
} from "./domain/edge-security";

const SESSION_SECRET =
  process.env.SESSION_SECRET ?? "sprintforge-local-session-secret";

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net blob:; worker-src 'self' blob:; frame-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://cdn.jsdelivr.net; font-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self';"
  );
  return response;
}

function isPublicPage(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/admin" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/recruiter/")
  );
}

function isPublicApi(pathname: string, method: string): boolean {
  return (
    pathname.startsWith("/api/auth") ||
    (pathname === "/api/health" && method === "GET") ||
    pathname === "/api/webhooks/github" ||
    (pathname === "/api/recruiter" && method === "POST")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local-client";

  if (pathname.startsWith("/api/")) {
    if (
      pathname !== "/api/webhooks/github" &&
      !isValidSameOriginRequest(request)
    ) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Cross-site state-changing request blocked (CSRF protection)." },
          { status: 403 }
        )
      );
    }
    const limit =
      pathname === "/api/auth" && request.method === "POST"
        ? CAMPUS_NAT_AUTH_IP_LIMIT
        : CAMPUS_NAT_API_IP_LIMIT;
    if (!checkRateLimit(`api:${pathname === "/api/auth" ? "auth" : "gen"}:${ip}`, limit, 60_000)) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Too many requests. Please wait a minute and try again." },
          { status: 429 }
        )
      );
    }

    if (!isPublicApi(pathname, request.method.toUpperCase())) {
      const rawCookie = request.cookies.get("sprintforge_session")?.value;
      const session = await verifyEdgeSessionToken(rawCookie, SESSION_SECRET);
      if (!session) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "Authentication required. Please log in." },
            { status: 401 }
          )
        );
      }
      if (pathname.startsWith("/api/admin") && session.type !== "superadmin") {
        return applySecurityHeaders(
          NextResponse.json({ error: "Super-Admin access required" }, { status: 403 })
        );
      }
      if (
        (pathname.startsWith("/api/institute") ||
          (pathname.startsWith("/api/recruiter") && request.method !== "POST")) &&
        session.type !== "institute" &&
        session.type !== "superadmin"
      ) {
        return applySecurityHeaders(
          NextResponse.json({ error: "Institute access required" }, { status: 403 })
        );
      }
    }

    return applySecurityHeaders(NextResponse.next());
  }

  // Page routes: enforce mandatory login on all non-public URLs
  if (!isPublicPage(pathname)) {
    const rawCookie = request.cookies.get("sprintforge_session")?.value;
    const session = await verifyEdgeSessionToken(rawCookie, SESSION_SECRET);

    if (!session) {
      const loginUrl = new URL("/?login=required", request.url);
      const res = NextResponse.redirect(loginUrl);
      res.cookies.delete("sprintforge_session");
      return applySecurityHeaders(res);
    }

    // Strict role-based page boundaries
    if (pathname.startsWith("/institute") && session.type === "student") {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/workspace", request.url))
      );
    }
    if (
      (pathname.startsWith("/workspace") ||
        pathname.startsWith("/tools") ||
        pathname.startsWith("/learn") ||
        pathname.startsWith("/playground")) &&
      session.type === "institute"
    ) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/institute", request.url))
      );
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon\\.svg|apple-icon).*)",
  ],
};
