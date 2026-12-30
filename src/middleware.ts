import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  CAMPUS_NAT_API_IP_LIMIT,
  CAMPUS_NAT_AUTH_IP_LIMIT,
  checkRateLimit,
  isValidSameOriginRequest,
  verifyEdgeSessionToken,
} from "./domain/edge-security";

function getEdgeSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  const isWorkersRuntime =
    typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
  if (
    isWorkersRuntime ||
    (process.env.NODE_ENV === "production" &&
      process.env.ROLELOOP_E2E_LOCAL_MAILBOX !== "1")
  ) {
    return "";
  }
  return "roleloop-local-session-secret";
}

function isShareableAssetPath(pathname: string): boolean {
  return (
    pathname === "/favicon.ico" ||
    pathname.startsWith("/favicon-") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/offline.html" ||
    pathname === "/demo-walkthrough.mp4" ||
    pathname === "/demo-poster.jpg" ||
    pathname === "/opengraph-image" ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon") ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname.endsWith("/opengraph-image") ||
    pathname.startsWith("/api/workflows/widget/")
  );
}

function resolveRequestId(request: NextRequest): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  if (incoming && /^[a-zA-Z0-9._-]{6,64}$/.test(incoming)) {
    return incoming;
  }
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `rl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function applySecurityHeaders(
  response: NextResponse,
  pathname = "/",
  requestId?: string
): NextResponse {
  if (requestId) {
    response.headers.set("X-Request-Id", requestId);
  }
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Permitted-Cross-Domain-Policies", "none");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  response.headers.set(
    "Cross-Origin-Resource-Policy",
    isShareableAssetPath(pathname) ? "cross-origin" : "same-origin"
  );
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()"
  );
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://fastly.jsdelivr.net https://unpkg.com https://checkout.razorpay.com https://*.razorpay.com https://static.cloudflareinsights.com blob:; worker-src 'self' blob:; frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com data: blob:; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://*.razorpay.com; img-src 'self' data: https:; media-src 'self' blob: https://*.r2.cloudflarestorage.com https://*.r2.dev; connect-src 'self' http://localhost:11434 http://127.0.0.1:11434 https://cdn.jsdelivr.net https://fastly.jsdelivr.net https://unpkg.com https://api.razorpay.com https://lumberjack.razorpay.com https://*.razorpay.com https://*.r2.cloudflarestorage.com https://*.r2.dev https://generativelanguage.googleapis.com https://cloudflareinsights.com; font-src 'self' data: https://cdn.jsdelivr.net https://*.razorpay.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
  );
  const routeManagesCache =
    pathname === "/api/pricing" || pathname === "/api/leaderboard";
  if ((pathname.startsWith("/api/") && !routeManagesCache) || !isPublicPage(pathname)) {
    if (!response.headers.has("Cache-Control")) {
      response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      response.headers.set("Pragma", "no-cache");
    }
  }
  return response;
}

function isPublicPage(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/pricing" ||
    pathname === "/about" ||
    pathname === "/tracks" ||
    pathname.startsWith("/tracks/") ||
    pathname === "/projects" ||
    pathname === "/ai-projects" ||
    pathname === "/mock-tests" ||
    pathname === "/contact" ||
    pathname === "/security" ||
    pathname === "/press" ||
    pathname === "/help" ||
    pathname === "/institution" ||
    pathname === "/reset-password" ||
    pathname === "/terms" ||
    pathname === "/terms-of-service" ||
    pathname === "/privacy" ||
    pathname === "/privacy-policy" ||
    pathname === "/refund" ||
    pathname === "/refund-policy" ||
    pathname === "/cookies" ||
    pathname === "/cookie-policy" ||
    pathname === "/admin" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/favicon-") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/offline.html" ||
    pathname === "/demo-walkthrough.mp4" ||
    pathname === "/demo-poster.jpg" ||
    pathname === "/opengraph-image" ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon") ||
    pathname.startsWith("/apple-touch-icon") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/recruiter/") ||
    pathname.startsWith("/forms/") ||
    pathname.startsWith("/chat/")
  );
}

function isPublicApi(pathname: string, method: string): boolean {
  return (
    pathname.startsWith("/api/auth") ||
    pathname === "/api/pricing" ||
    pathname === "/api/contact" ||
    (pathname === "/api/health" && method === "GET") ||
    pathname === "/api/webhooks/github" ||
    pathname === "/api/webhooks/razorpay" ||
    pathname.startsWith("/api/webhooks/workflows/") ||
    (pathname.startsWith("/api/workflows/widget/") && method === "GET") ||
    pathname === "/api/workflows/cron/tick" ||
    (pathname === "/api/recruiter" && method === "POST") ||
    (pathname.startsWith("/api/recruiter/") && method === "GET") ||
    (/^\/api\/portfolio\/[^/]+\/videos$/.test(pathname) && method === "GET")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = resolveRequestId(request);
  const ip =
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-client";

  if (pathname.startsWith("/api/")) {
    if (
      pathname !== "/api/webhooks/github" &&
      pathname !== "/api/webhooks/razorpay" &&
      !pathname.startsWith("/api/webhooks/workflows/") &&
      pathname !== "/api/workflows/cron/tick" &&
      !isValidSameOriginRequest(request)
    ) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Cross-site state-changing request blocked (CSRF protection).", requestId },
          { status: 403 }
        ),
        pathname,
        requestId
      );
    }
    const limit =
      pathname === "/api/auth" && request.method === "POST"
        ? CAMPUS_NAT_AUTH_IP_LIMIT
        : CAMPUS_NAT_API_IP_LIMIT;
    if (!checkRateLimit(`api:${pathname === "/api/auth" ? "auth" : "gen"}:${ip}`, limit, 60_000)) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Too many requests. Please wait a minute and try again.", requestId },
          { status: 429, headers: { "Retry-After": "60" } }
        ),
        pathname,
        requestId
      );
    }

    if (!isPublicApi(pathname, request.method.toUpperCase())) {
      const rawCookie = request.cookies.get("roleloop_session")?.value;
      const session = await verifyEdgeSessionToken(rawCookie, getEdgeSessionSecret());
      if (!session) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "Authentication required. Please log in.", requestId },
            { status: 401 }
          ),
          pathname,
          requestId
        );
      }
      if (pathname.startsWith("/api/admin") && session.type !== "superadmin") {
        return applySecurityHeaders(
          NextResponse.json({ error: "Super-Admin access required", requestId }, { status: 403 }),
          pathname,
          requestId
        );
      }
      if (
        (pathname.startsWith("/api/institute") ||
          (pathname.startsWith("/api/recruiter") && request.method !== "POST")) &&
        session.type !== "institute" &&
        session.type !== "superadmin"
      ) {
        return applySecurityHeaders(
          NextResponse.json({ error: "Institute access required", requestId }, { status: 403 }),
          pathname,
          requestId
        );
      }
    }

    const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  return applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    pathname,
    requestId
  );
  }

  // Page routes: enforce mandatory login on all non-public URLs
  if (!isPublicPage(pathname)) {
    const rawCookie = request.cookies.get("roleloop_session")?.value;
    const session = await verifyEdgeSessionToken(rawCookie, getEdgeSessionSecret());

    if (!session) {
      const loginUrl = new URL("/?login=required", request.url);
      const res = NextResponse.redirect(loginUrl);
      res.cookies.delete("roleloop_session");
      return applySecurityHeaders(res, pathname, requestId);
    }

    // Strict role-based page boundaries
    if (pathname.startsWith("/institute") && session.type === "student") {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/workspace", request.url)),
        pathname,
        requestId
      );
    }
    if (
      (pathname.startsWith("/home") ||
        pathname.startsWith("/profile") ||
        pathname.startsWith("/workspace") ||
        pathname.startsWith("/onboarding") ||
        pathname.startsWith("/flow") ||
        pathname.startsWith("/tools") ||
        pathname.startsWith("/learn") ||
        pathname.startsWith("/playground") ||
        pathname.startsWith("/challenges") ||
        pathname.startsWith("/ai-academy") ||
        pathname.startsWith("/ai-studio") ||
        pathname.startsWith("/workflows") ||
        pathname.startsWith("/agent-guide") ||
        pathname.startsWith("/interviews") ||
        pathname.startsWith("/qualifier")) &&
      session.type === "institute"
    ) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL("/institute", request.url)),
        pathname,
        requestId
      );
    }

    // Strict student billing & Free Starter edge isolation (skip /onboarding so new profiles finish setup first)
    if (session.type === "student" && !pathname.startsWith("/onboarding")) {
      const trialExpiredClaim =
        session.planState === "free" &&
        typeof session.trialEndsMs === "number" &&
        Date.now() > session.trialEndsMs;
      const proExpiredClaim =
        session.planState === "pro" &&
        typeof session.proExpiresMs === "number" &&
        Date.now() > session.proExpiresMs;
      if (proExpiredClaim) {
        return applySecurityHeaders(
          NextResponse.redirect(new URL("/pricing?upgrade=pro", request.url)),
          pathname,
          requestId
        );
      }
      if (session.planState === "pending" || trialExpiredClaim) {
        return applySecurityHeaders(
          NextResponse.redirect(new URL("/pricing?onboarding=1", request.url)),
          pathname,
          requestId
        );
      }
      if (
        session.planState === "free" &&
        (pathname.startsWith("/tools") ||
          pathname.startsWith("/interviews") ||
          pathname.startsWith("/workflows") ||
          pathname.startsWith("/qualifier"))
      ) {
        return applySecurityHeaders(
          NextResponse.redirect(new URL("/pricing?upgrade=pro", request.url)),
          pathname,
          requestId
        );
      }
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  return applySecurityHeaders(
    NextResponse.next({ request: { headers: requestHeaders } }),
    pathname,
    requestId
  );
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|favicon-.*\\.png|apple-touch-icon.*\\.png|manifest\\.webmanifest|sw\\.js|offline\\.html|demo-walkthrough\\.mp4|demo-poster\\.jpg|icon\\.svg|apple-icon).*)",
  ],
};
