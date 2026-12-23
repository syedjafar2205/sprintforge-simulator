import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.roleloop.in";
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/favicon.ico",
          "/favicon-48x48.png",
          "/favicon-96x96.png",
          "/favicon-192x192.png",
          "/icon.svg",
          "/apple-icon",
          "/opengraph-image",
          "/manifest.webmanifest",
          "/tracks",
          "/projects",
          "/ai-projects",
          "/mock-tests",
          "/about",
          "/press",
          "/help",
          "/pricing",
          "/contact",
          "/portfolio/",
          "/recruiter/",
          "/privacy",
          "/terms",
        ],
        disallow: [
          "/api/",
          "/admin",
          "/institute",
          "/workspace",
          "/groups/",
          "/home",
          "/profile",
          "/learn",
          "/ai-academy",
          "/ai-studio",
          "/workflows",
          "/challenges",
          "/playground",
          "/tools",
          "/flow",
          "/qualifier",
          "/interviews",
          "/onboarding",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
