import { test, expect, type Page } from "@playwright/test";

async function assertZeroHorizontalOverflow(page: Page, routeLabel: string) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${routeLabel}: documentElement.scrollWidth (${metrics.scrollWidth}) exceeded innerWidth (${metrics.innerWidth})`
  ).toBeLessThanOrEqual(metrics.innerWidth + 2);
}

test("Mobile Portrait (360x800 Android & 375x812 iPhone) native app shell, bottom tab bar & zero overflow across all routes", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const mobileIp = `198.51.102.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": mobileIp,
  });

  // 1. Android Portrait 360x800 — Public & Auth + Onboarding
  await page.setViewportSize({ width: 360, height: 800 });

  for (const publicRoute of ["/", "/projects", "/ai-projects", "/pricing"]) {
    await page.goto(publicRoute, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(350);
    await assertZeroHorizontalOverflow(page, `360px ${publicRoute}`);
  }

  // Verify Launch screen hero branding appears ABOVE the demo video on mobile portrait
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(350);
  const heroHeadingBox = await page.locator("h1").first().boundingBox();
  const showcaseBox = await page.locator("#showcase").boundingBox();
  expect(heroHeadingBox).not.toBeNull();
  expect(showcaseBox).not.toBeNull();
  expect(heroHeadingBox!.y).toBeLessThan(showcaseBox!.y);

  // Register a student & grant Pro so every authenticated Pro screen is audited at 360x800
  const email = `mobile_pro_${Date.now()}@testmail.in`;
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Mobile@Pass99");
  await page.locator("#signup-policy-consent").check();
  const otpProm = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpJson = (await (await otpProm).json()) as { devPreviewCode?: string };
  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);
  await assertZeroHorizontalOverflow(page, "360px /onboarding");

  await page.getByRole("button", { name: /Starting from Zero/i }).click();
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Meera Nair");
  await page.getByLabel(/College \/ University Name/i).fill("NIT Calicut");
  await page.getByRole("button", { name: /^2026$/i }).click();
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/learn/);

  // Upgrade to Pro via Admin Console so Pro-gated screens render in full
  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await adminPage.goto("/admin");
  await adminPage.getByPlaceholder("Enter Super-Admin secret key...").fill("e2e-superadmin-test-key");
  await adminPage.getByRole("button", { name: /Unlock Super-Admin Console/i }).click();
  await expect(adminPage.locator("#admin-grant-pro-email")).toBeVisible();
  await adminPage.locator("#admin-grant-pro-email").fill(email);
  await adminPage.locator("#admin-grant-pro-days").selectOption("365");
  await adminPage.getByRole("button", { name: /Grant Full Pro Access/i }).click();
  await expect(adminPage.locator("body")).toContainText(/Granted RoleLoop Pro/i);
  await adminCtx.close();

  // Refresh session so student cookie/localStorage reflects Pro
  await page.request.post("/api/auth", { data: { action: "logout" } });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Mobile@Pass99");
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await page.waitForURL(/\/home/);

  // 2. Audit ALL AppShell screens at 360x800 (Android portrait)
  const appRoutes = [
    "/home",
    "/learn",
    "/ai-academy",
    "/challenges",
    "/playground",
    "/workspace",
    "/workspace?tab=roadmap",
    "/flow",
    "/tools",
    "/workflows",
    "/agent-guide",
    "/qualifier",
    "/interviews",
    "/portfolio/priya_strict",
  ];

  for (const route of appRoutes) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);

    // Dismiss any first-visit tour dialog if it appears
    const skipBtn = page.getByRole("button", { name: /Skip Tour|Got it|Close walkthrough/i }).first();
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click().catch(() => {});
      await page.waitForTimeout(150);
    }

    await assertZeroHorizontalOverflow(page, `360px ${route}`);

    // Native mobile bottom tab bar must be visible and pinned at bottom
    const tabBar = page.locator('nav[aria-label="Mobile app navigation"]');
    await expect(tabBar, `${route}: mobile bottom tab bar should be visible`).toBeVisible();
    const box = await tabBar.boundingBox();
    expect(box, `${route}: tab bar boundingBox`).not.toBeNull();
    expect(box!.y + box!.height).toBeGreaterThanOrEqual(790);
    expect(box!.y + box!.height).toBeLessThanOrEqual(804);
  }

  // Verify bottom tab bar has Menu on the far left, opens native drawer, dropdowns default CLOSED, Show/Hide section arrow works & closes cleanly
  const mobileTabBar = page.locator('nav[aria-label="Mobile app navigation"]');
  const firstTabText = await mobileTabBar.locator("a, button").first().innerText();
  expect(firstTabText.trim()).toBe("Menu");
  await mobileTabBar.getByRole("button", { name: /Open navigation/i }).click();
  await expect(page.getByRole("button", { name: /Close navigation/i })).toBeVisible();
  const showLearnBtn = page.getByRole("button", { name: /Show Learn section/i });
  await expect(showLearnBtn).toBeVisible();
  await showLearnBtn.click();
  await expect(page.getByRole("button", { name: /Hide Learn section/i })).toBeVisible();
  await page.getByRole("button", { name: /Hide Learn section/i }).click();
  await expect(page.getByRole("button", { name: /Show Learn section/i })).toBeVisible();
  await page.getByRole("button", { name: /Close navigation/i }).click();

  // Verify top-right header has Install App + AI Help before Notifications bell on mobile
  const installBtn = page.locator("header").getByRole("button", { name: /Install RoleLoop App/i });
  const helpBtn = page.locator("header").getByRole("button", { name: /Ask RoleLoop Help Guide/i });
  const bellBtn = page.locator("header").getByRole("button", { name: /Notifications/i });
  await expect(installBtn).toBeVisible();
  await expect(helpBtn).toBeVisible();
  await expect(bellBtn).toBeVisible();
  const helpBox = await helpBtn.boundingBox();
  const bellBox = await bellBtn.boundingBox();
  expect(helpBox).not.toBeNull();
  expect(bellBox).not.toBeNull();
  expect(helpBox!.x).toBeLessThan(bellBox!.x);

  // Verify active bottom tab has crisp dark pill state
  await page.goto("/learn", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const learnTabPillBg = await mobileTabBar
    .getByRole("link", { name: /^Learn$/i })
    .locator("span")
    .nth(1)
    .evaluate((el) => window.getComputedStyle(el).backgroundColor);
  expect(learnTabPillBg).toBe("rgb(27, 27, 75)");

  // Verify Install button hides immediately when app is already installed
  await page.evaluate(() => {
    window.localStorage.setItem("roleloop_pwa_installed", "1");
    window.dispatchEvent(new Event("roleloop:pwa-installed"));
  });
  await expect(installBtn).toHaveCount(0);
  await page.evaluate(() => window.localStorage.removeItem("roleloop_pwa_installed"));

  // Verify switching tabs via bottom bar resets scroll position to the very top
  await page.goto("/workspace?tab=roadmap", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(350);
  await page.evaluate(() => window.scrollTo(0, 500));
  await mobileTabBar.getByRole("link", { name: /^Learn$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.waitForTimeout(400);
  const scrollAfterNav = await page.evaluate(() => window.scrollY);
  expect(scrollAfterNav).toBe(0);

  // Verify Netflix/Udemy Continue Learning (Recent 5) shelf renders cleanly on mobile /learn
  const continueShelf = page.locator('section[aria-label="Continue Learning — Recent 5"]');
  await expect(continueShelf).toBeVisible();
  await assertZeroHorizontalOverflow(page, "360px /learn with Continue Learning shelf");

  // 3. Verify mobile-native viewport meta contract & code editor soft line-wrapping on iPhone 375x812
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/playground", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(450);

  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewportMeta).toContain("viewport-fit=cover");
  expect(viewportMeta).toContain("interactive-widget=resizes-content");
  expect(viewportMeta).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\b|$)/i);

  // Type a 180-char Line 1 + Line 2 into Playground editor — must soft-wrap with ZERO horizontal scroll, crisp 12.5px font, and genuine synced line numbers
  const codeTa = page.locator("textarea.rl-code-textarea").first();
  await expect(codeTa).toBeVisible();
  const longLine =
    "const mobileWrappedResult = calculateStudentPlacementReadinessScore({ sql: 95, dsa: 92, systemDesign: 88, mockInterviews: 90, projectsCompleted: 12 }); console.log(mobileWrappedResult);\nconst lineTwo = true;";
  await codeTa.fill(longLine);
  await page.waitForTimeout(150);
  const editorMetrics = await codeTa.evaluate((el) => {
    const style = window.getComputedStyle(el);
    return {
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      fontSize: parseFloat(style.fontSize),
      whiteSpace: style.whiteSpace,
      wrapAttr: el.getAttribute("wrap"),
    };
  });
  expect(editorMetrics.wrapAttr).toBe("soft");
  expect(editorMetrics.whiteSpace).toContain("pre-wrap");
  expect(editorMetrics.fontSize).toBeGreaterThanOrEqual(11);
  expect(editorMetrics.fontSize).toBeLessThanOrEqual(14);
  expect(
    editorMetrics.scrollWidth,
    `Mobile code editor should soft-wrap without horizontal scroll (scrollWidth=${editorMetrics.scrollWidth}, clientWidth=${editorMetrics.clientWidth})`
  ).toBeLessThanOrEqual(editorMetrics.clientWidth + 2);

  // Genuine line numbers 1 & 2 must be visible on mobile and Line 2's number must sit cleanly below wrapped Line 1
  const line1Num = page.locator('[data-line-number="1"]').first();
  const line2Num = page.locator('[data-line-number="2"]').first();
  await expect(line1Num).toBeVisible();
  await expect(line2Num).toBeVisible();
  const l1Box = await line1Num.boundingBox();
  const l2Box = await line2Num.boundingBox();
  expect(l1Box && l2Box).toBeTruthy();
  expect(l2Box!.y).toBeGreaterThan(l1Box!.y + 25);

  await assertZeroHorizontalOverflow(page, "375px /playground after long code line");

  // 4. Spot-check iPhone Portrait 375x812 & 390x844 on dense screens + public/institute routes
  for (const route of [
    "/playground?lab=bug_drills",
    "/workspace",
    "/challenges",
    "/workflows",
    "/qualifier",
    "/interviews",
    "/portfolio/priya_strict",
    "/tracks",
    "/help",
    "/reset-password",
    "/institute",
  ]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(350);
    await assertZeroHorizontalOverflow(page, `375px ${route}`);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/learn", "/playground", "/workspace", "/institute"]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    await assertZeroHorizontalOverflow(page, `390px ${route}`);
  }

  expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toHaveLength(0);
});
