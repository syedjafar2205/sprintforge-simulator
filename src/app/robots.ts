import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://roleloop.in";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/portfolio/", "/recruiter/", "/privacy", "/terms"],
        disallow: ["/api/", "/admin", "/institute", "/workspace", "/groups/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
