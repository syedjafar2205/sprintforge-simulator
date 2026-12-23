import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = path.resolve(__dirname, "../..");
const globalsCssPath = path.join(rootDir, "src/app/globals.css");
const uiPrimitivesPath = path.join(rootDir, "src/components/roleloop/ui.tsx");

function normalizeCss(css: string): string {
  return css.replace(/\s*:\s*/g, ":").replace(/\s+/g, " ");
}

describe("RoleLoop design system tokens", () => {
  it("defines exact light and dark mode CSS custom properties in globals.css", () => {
    const rawCss = fs.readFileSync(globalsCssPath, "utf8");
    const css = normalizeCss(rawCss);

    expect(css).toContain("--paper:#f7f8fc");
    expect(css).toContain("--surface:#ffffff");
    expect(css).toContain("--ink:#16182e");
    expect(css).toContain("--accent:#4f46e5");
    expect(css).toContain("--sidebar-bg:#1b1b4b");
    expect(css).toContain("--bw:1px");
    expect(css).toContain("--sh:0 4px 12px var(--shadow-color)");

    const paletteTokens = [
      "--blue:#8196f5",
      "--coral:#fa9387",
      "--acid:#c9f07a",
      "--yellow:#fadd7c",
      "--lavender:#c9bcf5",
      "--pink:#faaccf",
      "--mint:#8be4b6",
      "--orange:#fab775",
      "--cyan:#7cdbe4",
    ];
    for (const token of paletteTokens) {
      expect(css).toContain(token);
    }

    expect(rawCss).toMatch(/html\[data-theme=["']?dark["']?\]/);
    expect(css).toContain("--paper:#0f1020");
    expect(css).toContain("--surface:#1a1c33");
    expect(css).toContain("--ink:#f1f3fa");
    expect(css).toContain("--accent:#6366f1");
  });

  it("defines RoleLoop tactile utility classes in globals.css", () => {
    const rawCss = fs.readFileSync(globalsCssPath, "utf8");

    const requiredClasses = [
      ".card",
      ".card-flat",
      ".card-accent",
      ".card-ink",
      ".press",
      ".btn",
      ".btn-lg",
      ".btn-primary",
      ".label",
      ".headline",
      ".display",
      ".mark",
    ];
    for (const cls of requiredClasses) {
      expect(rawCss).toContain(cls);
    }
  });

  it("exports Button, Card, Mark, Label, Input, and ThemeToggle primitives", async () => {
    expect(fs.existsSync(uiPrimitivesPath)).toBe(true);
    const ui = await import("@/components/roleloop/ui");
    expect(ui.Button).toBeDefined();
    expect(ui.Card).toBeDefined();
    expect(ui.Mark).toBeDefined();
    expect(ui.Label).toBeDefined();
    expect(ui.Input).toBeDefined();
    expect(ui.ThemeToggle).toBeDefined();
  });

  it("provides valid RoleLoop SVG favicon, Apple touch icon, and public middleware access", async () => {
    const iconSvgPath = path.resolve(process.cwd(), "src/app/icon.svg");
    const appleIconPath = path.resolve(process.cwd(), "src/app/apple-icon.tsx");
    const middlewarePath = path.resolve(process.cwd(), "src/middleware.ts");

    expect(fs.existsSync(iconSvgPath)).toBe(true);
    const svg = fs.readFileSync(iconSvgPath, "utf8");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg).toContain("<title>RoleLoop</title>");
    expect(svg).toContain("#fadd7c");
    expect(svg).toContain("#2b2a27");
    expect(svg).toContain("#3554f5");

    expect(fs.existsSync(appleIconPath)).toBe(true);
    const appleRaw = fs.readFileSync(appleIconPath, "utf8");
    expect(appleRaw).toContain("<svg");
    expect(appleRaw).toContain("#3554f5");
    expect(appleRaw).toContain("#fadd7c");

    const logoMod = await import("@/components/roleloop/RoleLoopLogo");
    expect(logoMod.RoleLoopLogo).toBeDefined();
    expect(logoMod.RoleLoopWordmark).toBeDefined();
    expect(logoMod.RoleLoopBrand).toBeDefined();

    const cssRaw = fs.readFileSync(globalsCssPath, "utf8");
    expect(cssRaw).not.toContain("text-transform: uppercase");

    const appleIconMod = await import("@/app/apple-icon");
    const appleRes = await appleIconMod.default();
    expect(appleRes.status).toBe(200);
    expect(appleRes.headers.get("content-type")).toContain("image/png");

    const mwRaw = fs.readFileSync(middlewarePath, "utf8");
    expect(mwRaw).toContain('pathname.startsWith("/icon")');
    expect(mwRaw).toContain('pathname.startsWith("/apple-icon")');
    expect(mwRaw).toMatch(/icon\\+\.svg/);
    expect(mwRaw).toContain("apple-icon");
    expect(mwRaw).toContain('pathname.startsWith("/favicon-")');
    expect(mwRaw).toContain("/manifest.webmanifest");
    expect(mwRaw).toContain("/opengraph-image");

    // Search Engine 48px/96px/192px favicon + aligned www canonical + WebSite schema checks
    expect(fs.existsSync(path.join(rootDir, "src/app/favicon.ico"))).toBe(true);
    expect(fs.statSync(path.join(rootDir, "src/app/favicon.ico")).size).toBeGreaterThan(1000);
    expect(fs.existsSync(path.join(rootDir, "public/favicon-48x48.png"))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "public/favicon-96x96.png"))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "public/favicon-192x192.png"))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "public/favicon-512x512.png"))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "public/manifest.webmanifest"))).toBe(true);
    expect(svg).toContain('<rect width="256" height="256" fill="#fadd7c"/>');
    const manifestRaw = fs.readFileSync(path.join(rootDir, "public/manifest.webmanifest"), "utf8");
    expect(manifestRaw).toContain('"purpose": "any"');
    expect(manifestRaw).toContain('"purpose": "maskable"');

    const layoutRaw = fs.readFileSync(path.join(rootDir, "src/app/layout.tsx"), "utf8");
    expect(layoutRaw).toContain("https://www.roleloop.in");
    expect(layoutRaw).toContain("RoleLoop — Learn in a Real Work Environment");
    expect(layoutRaw).toContain("/favicon-96x96.png");
    expect(layoutRaw).toContain("/favicon-48x48.png");

    const shellRaw = fs.readFileSync(path.join(rootDir, "src/components/roleloop/AppShell.tsx"), "utf8");
    expect(shellRaw).toContain("support@roleloop.in");

    const flowMod = await import("@/domain/sprint-flow");
    expect(flowMod.PRODUCT_CATALOG_GUIDES).toHaveLength(10);

    const pageRaw = fs.readFileSync(path.join(rootDir, "src/app/page.tsx"), "utf8");
    expect(pageRaw).toContain("application/ld+json");
    expect(pageRaw).toContain('"@type": "WebSite"');
    expect(pageRaw).toContain('name: "RoleLoop"');
    expect(pageRaw).toContain("support@roleloop.in");
  });

  it("allows unauthenticated /reset-password publicly while keeping /onboarding protected", async () => {
    const { NextRequest } = await import("next/server");
    const { middleware } = await import("@/middleware");
    const { signSessionToken } = await import("@/domain/security");

    const resetRes = await middleware(
      new NextRequest("https://www.roleloop.in/reset-password")
    );
    expect(resetRes.status).toBe(200);

    const onboardingUnauthRes = await middleware(
      new NextRequest("https://www.roleloop.in/onboarding")
    );
    expect(onboardingUnauthRes.status).toBe(307);
    expect(onboardingUnauthRes.headers.get("location")).toContain("login=required");

    const token = signSessionToken({
      id: "u-fe-1",
      type: "student",
      planState: "pending",
    });
    const onboardingAuthRes = await middleware(
      new NextRequest("https://www.roleloop.in/onboarding", {
        headers: { cookie: `roleloop_session=${token}` },
      })
    );
    expect(onboardingAuthRes.status).toBe(200);

    const sessionGuardRaw = fs.readFileSync(
      path.join(rootDir, "src/components/roleloop/SessionGuard.tsx"),
      "utf8"
    );
    expect(sessionGuardRaw).toContain("isPublicUnauthenticatedPath");
    const sessionIdleRaw = fs.readFileSync(
      path.join(rootDir, "src/domain/session-idle.ts"),
      "utf8"
    );
    expect(sessionIdleRaw).toContain('"/reset-password"');
  });

  it("enlarges navigation/sidebar chrome, adds launch animations, and strips external brand names", () => {
    const css = normalizeCss(fs.readFileSync(globalsCssPath, "utf8"));
    expect(css).toContain("--sidebar-width:264px");
    expect(css).toContain("--header-height:56px");
    expect(css).toContain(".rl-marquee-track");
    expect(css).toContain(".rl-nav-flip");
    expect(css).toContain(".rl-wave-bar");

    const launchRaw = fs.readFileSync(
      path.join(rootDir, "src/components/landing/LaunchExperience.tsx"),
      "utf8"
    );
    expect(launchRaw).toContain("max-w-[1440px]");
    for (const forbidden of [
      "Jira",
      "Figma",
      "Sentry",
      "Postman",
      "GitHub",
      "Wispr",
      "Cursor",
      "Notion",
    ]) {
      expect(launchRaw).not.toContain(forbidden);
    }
  });
});
