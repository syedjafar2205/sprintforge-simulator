import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "../../src/middleware";
import sitemap from "../../src/app/sitemap";
import robots from "../../src/app/robots";
import { VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";

describe("Public SEO Curriculum & Showcase Pages", () => {
  it("exposes /tracks, all 12 /tracks/[id], /projects, /ai-projects & /mock-tests in sitemap and robots", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith("/tracks"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/projects"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/ai-projects"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/mock-tests"))).toBe(true);

    for (const track of VISUAL_TRACK_CATALOG) {
      expect(urls.some((u) => u.endsWith(`/tracks/${track.id}`))).toBe(true);
    }

    const r = robots();
    const firstRule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    const allow = Array.isArray(firstRule.allow) ? firstRule.allow : [firstRule.allow];
    expect(allow).toContain("/tracks");
    expect(allow).toContain("/projects");
    expect(allow).toContain("/ai-projects");
    expect(allow).toContain("/mock-tests");
  });

  it("allows Googlebot/unauthenticated traffic onto read-only SEO routes while keeping app routes locked", async () => {
    for (const path of [
      "/tracks",
      "/tracks/sql",
      "/tracks/sysdesign",
      "/projects",
      "/ai-projects",
      "/mock-tests",
    ]) {
      const res = await middleware(new NextRequest(`http://localhost${path}`));
      expect(res.status).toBe(200);
    }

    for (const lockedPath of ["/workspace", "/learn", "/playground", "/qualifier"]) {
      const res = await middleware(new NextRequest(`http://localhost${lockedPath}`));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("login=required");
    }
  });
});
