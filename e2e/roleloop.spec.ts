// Playwright E2E smoke & authenticated regression test suite
import { test, expect } from "@playwright/test";

test("RoleLoop landing, dropdowns, Pricing popup, branding icons & recruiter JD ranker render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("RoleLoop");
  await expect(page.locator("body")).toContainText("Real Company Workflow.");
  await expect(page.locator("body")).toContainText("Zero Toy Clones.");
  // Login screen hides direct prices until Pricing header button is clicked & removes duplicate Start for free button from header
  await expect(page.locator("header").getByRole("button", { name: /Start for free/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Simple Student-Friendly Pricing");
  await expect(page.locator("body")).not.toContainText("Pricing (₹199/mo)");

  // Sign In popup blurs the background cleanly, prevents dual outer scrollbars & keeps Institute aligned cleanly
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  const authDialog = page.getByRole("dialog", { name: /RoleLoop Account Access/i });
  await expect(authDialog).toBeVisible();
  await expect(authDialog).toHaveClass(/backdrop-blur/);
  const bodyOverflowWhenOpen = await page.evaluate(
    () => document.documentElement.style.overflow
  );
  expect(bodyOverflowWhenOpen).toBe("hidden");
  await authDialog.getByRole("button", { name: /^Institute$/i }).click();
  await expect(authDialog.getByRole("button", { name: /Apply for Campus Pilot/i })).toHaveCount(0);
  await expect(authDialog.getByRole("button", { name: /^Apply Pilot$/i })).toBeVisible();
  await expect(authDialog.getByRole("button", { name: /^Log in$/i })).toBeVisible();
  await authDialog.getByRole("button", { name: /^Student$/i }).click();
  await page.getByRole("button", { name: /Close sign in dialog/i }).click();
  await expect(authDialog).toHaveCount(0);

  // Interactive Launch Nav Dropdowns (Platform & Resources) + Showcase Tabs work cleanly
  await page.getByRole("button", { name: /^Platform$/i }).click();
  await expect(page.locator("body")).toContainText("14-Role Engineering Simulator");
  await page.getByRole("button", { name: /^Resources$/i }).click();
  await expect(page.locator("body")).toContainText("Sample Student Portfolio");
  await page.keyboard.press("Escape");

  await expect(page.getByRole("tab", { name: /0\. Learn Basics Visually/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/50s Live Tour|Watch 50s Demo/i);
  await expect(page.locator("body")).toContainText("Zero coding experience needed for Day 1");
  await expect(page.locator("body")).toContainText("+91 00000 00000");
  await expect(page.locator("body")).not.toContainText("+91 98765 43210");
  await expect(page.locator("body")).toContainText("Inside RoleLoop");
  await expect(page.locator("body")).not.toContainText(/Anti-Paste Guard|Anti-paste verified/i);
  const heroVideo = page.locator('#showcase video[src="/demo-walkthrough.mp4"]');
  await expect(heroVideo).toBeVisible();
  await expect(heroVideo).not.toHaveAttribute("controls", "");
  const heroVideoControls = page.getByRole("group", { name: /Hero walkthrough video controls/i });
  await expect(heroVideoControls).toHaveCount(0);
  await heroVideo.click();
  await expect(heroVideoControls).toBeVisible();
  const hvBox = await heroVideo.boundingBox();
  const hcBox = await heroVideoControls.boundingBox();
  expect(hvBox).not.toBeNull();
  expect(hcBox).not.toBeNull();
  // Custom controls stay strictly in bottom-left corner (never centered over video)
  expect(hcBox!.x).toBeLessThan(hvBox!.x + hvBox!.width * 0.35);
  expect(hcBox!.y + hcBox!.height).toBeGreaterThan(hvBox!.y + hvBox!.height * 0.65);
  await heroVideoControls.getByRole("button", { name: /Pause walkthrough video/i }).click();
  await expect(heroVideoControls.getByRole("button", { name: /Play walkthrough video/i })).toBeVisible();
  await heroVideoControls.getByRole("button", { name: /Play walkthrough video/i }).click();
  await expect(heroVideoControls.getByRole("button", { name: /Pause walkthrough video/i })).toBeVisible();
  const fullViewBtn = page.getByRole("button", { name: /Open full-screen walkthrough video/i });
  await fullViewBtn.focus();
  await page.keyboard.press("Enter");
  const demoDialog = page.getByRole("dialog", { name: /Inside RoleLoop Full-Screen Product Tour/i });
  await expect(demoDialog).toBeVisible();
  await expect(demoDialog.locator("video")).toHaveAttribute("controls", "");
  // Accessibility check: focus moves into walkthrough dialog on open and stays inside across Tab presses
  const focusInsideInitial = await demoDialog.evaluate((dlg) =>
    dlg.contains(document.activeElement)
  );
  expect(focusInsideInitial).toBe(true);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const stillInside = await demoDialog.evaluate((dlg) =>
      dlg.contains(document.activeElement)
    );
    expect(stillInside).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(demoDialog).toHaveCount(0);
  await expect(fullViewBtn).toBeFocused();
  const demoVidRes = await page.request.get("/demo-walkthrough.mp4");
  expect(demoVidRes.status()).toBe(200);
  const demoPosterRes = await page.request.get("/demo-poster.jpg");
  expect(demoPosterRes.status()).toBe(200);
  const swRes = await page.request.get("/sw.js", { maxRedirects: 0 });
  expect(swRes.status()).toBe(200);

  await page.locator("header").getByRole("button", { name: /^Pricing$/i }).click();
  const pricingDialog = page.getByRole("dialog", { name: /RoleLoop Pricing Plans/i });
  await expect(pricingDialog).toBeVisible();
  await expect(pricingDialog).toContainText("Simple Student-Friendly Pricing");
  await expect(pricingDialog).toContainText("₹300");
  await expect(pricingDialog).toContainText("199");
  // Ensure "Plan & Billing" badge renders only once inside the popup (no duplicate header pill)
  await expect(pricingDialog.getByText(/^Plans? & Billing$/i)).toHaveCount(1);
  await page.getByRole("button", { name: /Close pricing popup/i }).click();
  await expect(pricingDialog).toHaveCount(0);

  // Mobile Portrait (360x800, 375x812), Mobile Landscape (844x390), & Tablet (768x1024): clean hero video on top with zero overflow
  const heroHeading = page.locator("h1");
  for (const vp of [
    { width: 360, height: 800 },
    { width: 375, height: 812 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(vp);
    const landingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(landingOverflow).toBe(false);
    const hBox = await heroHeading.boundingBox();
    const vBox = await heroVideo.boundingBox();
    expect(hBox).not.toBeNull();
    expect(vBox).not.toBeNull();
    expect(vBox!.y).toBeLessThan(hBox!.y);
    expect(vBox!.y).toBeLessThan(vp.height * 0.55);
    expect(vBox!.width).toBeGreaterThan(260);
    expect(vBox!.width).toBeLessThanOrEqual(vp.width);
    expect(vBox!.height).toBeLessThanOrEqual(vp.height * 0.72);
    if (vp.width === 360) {
      const mHcBox = await heroVideoControls.boundingBox();
      expect(mHcBox).not.toBeNull();
      expect(mHcBox!.x).toBeLessThan(vBox!.x + vBox!.width * 0.4);
      expect(mHcBox!.y + mHcBox!.height).toBeGreaterThan(vBox!.y + vBox!.height * 0.65);
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/pricing");
  await expect(page.locator("body")).toContainText(/5[- ]Days? Free (Trial|Access)/i);
  await expect(page.locator("body")).toContainText("Unlock Everything for ₹199/mo");

  const iconRes = await page.request.get("/icon.svg");
  expect(iconRes.status()).toBe(200);
  const appleRes = await page.request.get("/apple-icon");
  expect(appleRes.status()).toBe(200);

  await page.goto("/recruiter/VIT-2026");
  await expect(page.locator("body")).toContainText("Verified Engineering Shortlist");
  await page.getByRole("button", { name: "Rank by JD" }).click();
  await page.getByRole("button", { name: "Load Sample SDE JD" }).click();
  await expect(page.locator("body")).toContainText(/Full-Stack|PostgreSQL SQL queries/i);

  await page.goto("/portfolio/priya_strict");
  const pfTourDialog = page.getByRole("dialog", { name: /Verified Portfolio Walkthrough/i });
  await expect(pfTourDialog).toBeVisible();
  await pfTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(pfTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Priya Sharma");
  await expect(page.locator("body")).toContainText("PROOF-PRIYA98VIT");
  await expect(page.locator("body")).not.toContainText("404");
  await expect(page.locator("body")).not.toContainText("Saturday Off");
  await expect(page.locator("body")).not.toContainText("Sunday Off");
  await expect(page.getByRole("button", { name: /GitHub Bundle/i })).toHaveCount(0);
  const atsBtn = page.getByRole("button", { name: /ATS Resume Studio/i });
  await atsBtn.focus();
  await page.keyboard.press("Enter");
  const atsDialog = page.getByRole("dialog", { name: /1-Page ATS Resume Preview/i });
  await expect(atsDialog).toBeVisible();
  expect(await atsDialog.evaluate((dlg) => dlg.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  expect(await atsDialog.evaluate((dlg) => dlg.contains(document.activeElement))).toBe(true);
  await expect(atsDialog).toContainText("WORK EXPERIENCE");
  await expect(atsDialog).toContainText("PROJECT");
  await atsDialog.getByRole("button", { name: /Select resume color Classic Navy/i }).click();
  await atsDialog.getByLabel("Resume Icon Style").selectOption("plain_ats");
  await atsDialog.getByLabel("Apply 1-click ATS role preset").selectOption("backend");
  await expect(atsDialog).toContainText("ATS READY");
  await page.keyboard.press("Escape");
  await expect(atsDialog).toHaveCount(0);
  await expect(atsBtn).toBeFocused();

  // Public legal & company pages render cleanly in RoleLoop theme
  for (const [route, expectedHeading] of [
    ["/terms", "Terms of Service"],
    ["/privacy", "Privacy Policy"],
    ["/about", "engineering squad"],
    ["/security", "Security Architecture"],
    ["/press", "Press"],
    ["/help", "Help Center"],
    ["/contact", "Get in touch with the RoleLoop team"],
    ["/tracks", "12 Visual Courses"],
    ["/tracks/sql", "SQL & Databases — Interactive Visual Syllabus"],
    ["/projects", "100 Core Projects + 25 AI Live Labs"],
    ["/ai-projects", "25 Real-World AI Engineering Labs"],
    ["/mock-tests", "Practice Real MNC Placement Aptitude & Coding Tests"],
  ] as const) {
    await page.goto(route);
    await expect(page.locator("body")).toContainText(expectedHeading);
    await expect(page.locator("body")).not.toContainText(/relaticle/i);
  }
  // Support contact channels normalize cleanly to support@roleloop.in & Press Inquiry preselects topic
  await page.goto("/press");
  await page.getByRole("link", { name: /Press Inquiry/i }).click();
  await page.waitForURL(/\/contact\?topic=/);
  await expect(page.locator("body")).not.toContainText("campus@roleloop.in");
  await expect(page.locator("body")).toContainText("support@roleloop.in");
  await expect(page.locator("select")).toHaveValue("Press & General Inquiry");

  // Signed-out visitor browsing Launch Page even with stale roleloop_last_active never sees Session Expired
  await page.evaluate(() => {
    localStorage.setItem("roleloop_last_active", String(Date.now() - 600_000));
  });
  await page.goto("/");
  await page.waitForTimeout(300);
  await expect(page.locator("body")).not.toContainText(/Session Expired/i);

  // Visiting /?session=expired cleans URL back to / so browser refresh lands on clean root URL
  await page.goto("/?session=expired");
  await expect(page.locator("body")).toContainText(/Session Expired/i);
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("body")).not.toContainText(/Session Expired/i);

  // Protected /flow route must reject unauthenticated access cleanly
  await page.goto("/flow");
  await expect(page).toHaveURL(/\?login=required/);
});

test("Authenticated Pro flow passes across Admin Grant, Lobby, Workspace, Flow, Tools, Learn, Playground, Qualifier & Mobile 360px", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const proRunIp = `198.51.101.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": proRunIp,
  });
  const proEmail = `aarav_pro_${Date.now()}@testmail.in`;
  await page.goto("/");

  // Interactive Demo and Demo Password must stay completely absent from Landing & Sign In
  await expect(page.getByRole("button", { name: /Try Interactive Demo/i })).toHaveCount(0);
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  await expect(page.getByRole("button", { name: /Evaluator \/ Admin Demo/i })).toHaveCount(0);

  // Register a real student via OTP + Individual Solo onboarding (starts Free Starter)
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await expect(page.locator("#signup-password")).toHaveAttribute("autocomplete", "off");
  await page.getByLabel("Email", { exact: true }).fill(proEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  const otpProm = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpJson = (await (await otpProm).json()) as { devPreviewCode?: string };
  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);
  await page.getByRole("button", { name: /Starting from Zero/i }).click();
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Aarav Mehta");
  await page.getByLabel(/College \/ University Name/i).fill("VIT Vellore");
  await page.getByRole("button", { name: /^2026$/i }).click();
  await page.getByRole("button", { name: /Save Profile & Choose Plan/i }).click();
  await page.waitForURL(/\/$/);

  // First-time interactive Lobby walkthrough auto-opens, steps through Next, and dismisses cleanly via Skip Tour
  const tourDialog = page.getByRole("dialog", { name: /RoleLoop Lobby Walkthrough/i });
  await expect(tourDialog).toBeVisible();
  await expect(tourDialog).toContainText("Step 1 of 7");
  await tourDialog.getByRole("button", { name: /^Next$/i }).click();
  await expect(tourDialog).toContainText("Step 2 of 7");
  await tourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(tourDialog).toHaveCount(0);

  // Pick Project #1 -> Role (Frontend Developer) -> Workspace strictly in sequence, verify Upgrade modal opens, then unlock Pro via /admin Grant Pro Access by Email!
  await expect(page.locator("body")).toContainText("Enroll in a Project First");
  await page.getByRole("button", { name: /Project 1/i }).click();
  await expect(page.locator("body")).toContainText("Enroll in Your Engineering Role");
  await page.getByRole("button", { name: /^Frontend Developer$/i }).click();
  await expect(page.getByRole("link", { name: /Continue Day 1 in Workspace|Open My Role Workspace/i }).first()).toBeVisible();

  await page.getByRole("button", { name: /Switch to Pro Paid Plan/i }).click();
  const freeUpgradeDialog = page.getByRole("dialog", { name: /Upgrade to RoleLoop Pro/i });
  await expect(freeUpgradeDialog).toBeVisible();
  await expect(freeUpgradeDialog.getByRole("button", { name: /Pay ₹199\/mo & Unlock Pro/i })).toBeVisible();
  await page.getByRole("button", { name: /Close upgrade popup/i }).click();
  await expect(freeUpgradeDialog).toHaveCount(0);

  // SuperAdmin grants Pro access directly by email inside /admin without payment
  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await adminPage.goto("/admin");
  await adminPage.getByPlaceholder("Enter Super-Admin secret key...").fill("e2e-superadmin-test-key");
  await adminPage.getByRole("button", { name: /Unlock Super-Admin Console/i }).click();
  await expect(adminPage.locator("#admin-grant-pro-email")).toBeVisible();
  await adminPage.locator("#admin-grant-pro-email").fill(proEmail);
  await adminPage.locator("#admin-grant-pro-days").selectOption("365");
  await adminPage.getByRole("button", { name: /Grant Full Pro Access/i }).click();
  await expect(adminPage.locator("body")).toContainText(/Granted RoleLoop Pro/i);
  const adminOverflow = await adminPage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(adminOverflow).toBe(false);
  await adminCtx.close();

  // Sign out & sign back in so the student session refreshes to Pro
  await page.getByRole("button", { name: /Sign Out/i }).first().click();
  await expect(page).toHaveURL("/");
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(proEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await expect(page.getByRole("button", { name: /^Show password$/i })).toBeVisible();
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await expect(page.locator("header")).toContainText(/Pro Active/i);

  // Beginner Lobby shows Today's 3-Step Checklist (15 Mins) + Peer Invite Link, clean sidebar without view toggle, and More Company Tools stays expanded across clicks
  await expect(page.locator("body")).toContainText("Today's 3-Step Checklist (15 Mins)");
  await expect(page.locator("body")).toContainText("Copy Friend Invite Link");
  await expect(page.locator("aside")).toContainText("Project 1 · Week 1");
  await expect(page.locator("aside")).not.toContainText("Full Company View");
  await expect(page.locator("aside")).not.toContainText("Simple View");
  const moreToolsToggle = page.locator("aside").getByRole("button", { name: /More Company Tools/i });
  await moreToolsToggle.click();
  await expect(moreToolsToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("aside")).toContainText("125 Real Projects");
  await expect(page.locator("aside")).toContainText("Team Workflow");

  // Pro user checks Verified Portfolio & More Company Tools stays expanded
  await page.locator("aside").getByRole("link", { name: /Verified Portfolio/i }).click();
  await page.waitForURL(/\/portfolio\//);
  await expect(page.locator("body")).toContainText("Verified Resume Highlights");
  await expect(page.locator("body")).toContainText("RoleLoop Verified ATS Score");
  await expect(page.locator("body")).toContainText("ATS Job Description Proof Matcher");
  await expect(page.locator("body")).not.toContainText("IT MNC roles");
  await expect(page.locator("body")).not.toContainText("browser-executed");
  await expect(moreToolsToggle).toHaveAttribute("aria-expanded", "true");
  await page.goto("/");

  // Pro user opens Roadmap from sidebar & returns to My Role Workspace cleanly
  await page.goto("/");
  await expect(moreToolsToggle).toHaveAttribute("aria-expanded", "true");
  await page.locator("aside").getByRole("link", { name: /125 Real Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await expect(moreToolsToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("body")).toContainText("125 Real Projects");
  await page.getByRole("button", { name: /^Open Project #2$/i }).click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("Project 2 of 4");

  // Verify Pro user can browse all 25 Zero-Cost AI Live Labs via category dropdown & run live interactive RAG test
  await page.locator("aside").getByRole("link", { name: /125 Real Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByLabel("Filter projects by tier").selectOption("AI Live");
  await expect(page.locator("body")).toContainText("AI Live #1: Hybrid RAG Search");
  await page.getByRole("button", { name: /Show All 25 Projects/i }).click();
  await expect(page.locator("body")).toContainText("AI Live #25: Golden AI Eval");
  await page.getByRole("button", { name: /^Open Project #/i }).first().click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("AI-101 · Live AI Lab");
  await expect(page.locator("body")).toContainText("Real-Time · ₹0 Local Engine");
  await page.getByRole("button", { name: /Unknown Policy \(Must Refuse\)/i }).click();
  await expect(page.locator("body")).toContainText("ABSTAINED");

  // Sidebar links navigate cleanly between 125 Real Projects and My Role Workspace + Switch Project 1 back
  await page.locator("aside").getByRole("link", { name: /125 Real Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByLabel("Filter projects by tier").selectOption("all");
  await page.getByRole("button", { name: /^Open Project #1$/i }).click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("Project 1 of 4");
  await page.locator("aside").getByRole("link", { name: /125 Real Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.locator("aside").getByRole("link", { name: /^My Role Workspace$/i }).click();
  await expect(page.locator("body")).toContainText("Daily Work");

  // Dismiss 5-step Workspace Walkthrough when auto-shown on first visit
  const wsTourDialog = page.getByRole("dialog", { name: /Workspace Walkthrough/i });
  await expect(wsTourDialog).toBeVisible();
  await wsTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(wsTourDialog).toHaveCount(0);

  // Minimal Top-Bar Role Switcher Dropdown, Role Loader, Fixed Top-Bar Alignment & Multi-Role Day 1
  const switchRoleBtn = page.getByRole("button", { name: /Explore Other Roles/i });
  const wsTourBtn = page.getByRole("button", { name: /Start Workspace Walkthrough/i });
  await page.evaluate(() => window.scrollTo(0, 0));
  const baseSwitchBox = await switchRoleBtn.boundingBox();
  const baseTourBox = await wsTourBtn.boundingBox();
  expect(baseSwitchBox).not.toBeNull();
  expect(baseTourBox).not.toBeNull();

  // Delay /api/daily switch request briefly to verify visible role loader status card renders until loaded
  await switchRoleBtn.click();
  const roleListbox = page.getByRole("listbox", { name: /All 14 IT Company Roles/i });
  await expect(roleListbox).toContainText(/Cross-Functional|QA \+ PO/i);
  const dataEngOption = roleListbox.getByRole("option", { name: /Database \/ Data Engineer/i });
  if ((await dataEngOption.getAttribute("aria-selected")) === "true") {
    await roleListbox.getByRole("option", { name: /UI\/UX Designer/i }).click();
    await expect(page.locator("header")).toContainText("UI/UX Designer");
    await switchRoleBtn.click();
  }

  await page.route("**/api/daily", async (route) => {
    const req = route.request();
    if (req.method() === "POST" && req.postData()?.includes("switch_sandbox_role")) {
      await new Promise((r) => setTimeout(r, 320));
    }
    await route.continue();
  });

  await dataEngOption.click();
  await expect(
    page.getByRole("status", { name: /Loading Database \/ Data Engineer workspace/i })
  ).toBeVisible();
  await expect(page.locator("body")).toContainText("Database / Data Engineer");
  await expect(
    page.getByRole("status", { name: /Loading Database \/ Data Engineer workspace/i })
  ).toHaveCount(0);
  await page.unroute("**/api/daily");

  // Top bar controls stay pinned across short & long role names (<= 2px horizontal/vertical drift)
  await page.evaluate(() => window.scrollTo(0, 0));
  const afterLongSwitchBox = await switchRoleBtn.boundingBox();
  const afterLongTourBox = await wsTourBtn.boundingBox();
  expect(afterLongSwitchBox).not.toBeNull();
  expect(afterLongTourBox).not.toBeNull();
  expect(Math.abs(afterLongSwitchBox!.y - baseSwitchBox!.y)).toBeLessThanOrEqual(2);
  expect(
    Math.abs(
      afterLongSwitchBox!.x +
        afterLongSwitchBox!.width -
        (baseSwitchBox!.x + baseSwitchBox!.width)
    )
  ).toBeLessThanOrEqual(2);
  expect(Math.abs(afterLongTourBox!.x - baseTourBox!.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(afterLongTourBox!.y - baseTourBox!.y)).toBeLessThanOrEqual(2);

  await switchRoleBtn.click();
  await roleListbox.getByRole("option", { name: /Product Owner/i }).click();
  await expect(page.locator("header")).toContainText("Product Owner");
  await expect(
    page.getByRole("status", { name: /Loading Product Owner workspace/i })
  ).toHaveCount(0);
  await switchRoleBtn.click();
  await roleListbox.getByRole("option", { name: /Business Analyst/i }).click();
  await expect(page.locator("header")).toContainText("Business Analyst");
  await expect(
    page.getByRole("status", { name: /Loading Business Analyst workspace/i })
  ).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  const afterShortSwitchBox = await switchRoleBtn.boundingBox();
  expect(afterShortSwitchBox).not.toBeNull();
  expect(Math.abs(afterShortSwitchBox!.y - baseSwitchBox!.y)).toBeLessThanOrEqual(2);
  expect(
    Math.abs(
      afterShortSwitchBox!.x +
        afterShortSwitchBox!.width -
        (baseSwitchBox!.x + baseSwitchBox!.width)
    )
  ).toBeLessThanOrEqual(2);

  // Clicking Lobby from Workspace transitions cleanly without bare signed-out hero flash
  await page.locator("aside").getByRole("link", { name: /^Lobby$/i }).click();
  await page.waitForURL("/");
  await expect(page.locator("body")).not.toContainText("Zero Toy Clones.");
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await page.getByRole("link", { name: /Open My Role Workspace/i }).first().click();
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("body")).toContainText("Daily Work");

  await expect(page.locator("aside")).toContainText("ESSENTIAL STEPS");
  await expect(page.locator("aside")).toContainText("More Company Tools");

  // Expected outcome preview stays hidden until explicitly clicked
  await expect(page.getByRole("button", { name: /Show Live Preview/i })).toBeVisible();
  await page.getByRole("button", { name: /Show Live Preview/i }).click();
  await expect(page.getByRole("button", { name: /Hide Live Preview/i })).toBeVisible();

  // Rolling SquadPulseBar works cleanly
  await expect(page.getByRole("button", { name: /⚡ Quick Match Room/i }).or(page.getByRole("button", { name: /14 Seats/i }))).toBeVisible();

  // Clean workspace task structure: side-by-side brief + 4 bullets + real IT task guidance next to solution editor
  await expect(page.locator("body")).toContainText("What You Need to Do");
  await expect(page.locator("body")).toContainText("Why Real IT Teams Do This");
  await expect(page.getByRole("button", { name: /Ask Senior Teammate \(AI Guide\)/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Hide Live Preview/i })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Import Tool Proof");
  await expect(page.locator("body")).not.toContainText("From: Manual QA Kavya");

  const briefBox = await page.getByText("What You Need to Do").boundingBox();
  const submitBox = await page.getByRole("button", { name: /^Submit Work$/i }).boundingBox();
  expect(briefBox).not.toBeNull();
  expect(submitBox).not.toBeNull();
  expect(submitBox!.x).toBeGreaterThan(briefBox!.x + briefBox!.width * 0.5);

  // Active user interaction keeps roleloop_last_active fresh cleanly
  await page.evaluate(() => localStorage.setItem("roleloop_last_active", String(Date.now() - 120_000)));
  await page.mouse.click(submitBox!.x + 10, submitBox!.y - 30);
  const refreshedTs = await page.evaluate(() => Number(localStorage.getItem("roleloop_last_active") || "0"));
  expect(Date.now() - refreshedTs).toBeLessThan(10_000);

  // Evaluation gate: friendly failure message + Super Hint (See Expected Result removed)
  await expect(page.getByRole("button", { name: /See Expected Result/i })).toHaveCount(0);
  await page.getByRole("button", { name: /^Submit Work$/i }).click();
  await expect(page.locator("body")).toContainText("Almost there! Check these 1–2 points");
  await expect(page.locator("body")).not.toContainText("Not Matched With Expected Result (");

  // "What do these words mean?" & Hinglish controls remain removed across the app
  await expect(page.getByRole("button", { name: /What do these words mean\?/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/Hinglish/i);

  await page.getByRole("button", { name: /Super Hint/i }).click();
  await expect(page.locator("body")).toContainText("Expected Result Example");
  await expect(page.getByRole("button", { name: /Copy Example/i })).toBeVisible();
  await page.getByRole("button", { name: /Close Super Hint/i }).click();

  // Paste is ENABLED cleanly (no copy/paste restrictions)
  const editor = page.locator("#daily-notes");
  await editor.focus();
  await editor.fill("");
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "copied solution");
    const evt = new ClipboardEvent("paste", {
      clipboardData: dt,
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(evt);
  });
  await expect(page.locator("body")).not.toContainText(/Copy & paste is disabled/i);

  // Desktop topbar has no project clutter & sidebar consolidates Plan & Billing cleanly (no duplicate Current Plan or Quality & Process Gate nav)
  const header = page.locator("header");
  await expect(header).not.toContainText("Project 1/100");
  await expect(page.locator("aside")).toContainText("More Company Tools");
  await expect(page.locator("aside")).toContainText("Plan & Billing");
  await expect(page.locator("aside")).not.toContainText("CURRENT PLAN");
  await expect(page.locator("aside")).not.toContainText("Quality & Process Gate");
  await page.getByRole("button", { name: "Hide menu" }).click();
  await page.getByRole("button", { name: "Show menu" }).click();

  // Mock Interview non-repeating switch + HR & Behavioral (STAR) tab with zero score bleed
  await page.getByRole("button", { name: "Mock Interview" }).click();
  await expect(page.locator("body")).toContainText("Why Interviewers Ask This");
  await page.getByRole("button", { name: /New Questions/i }).click();
  await expect(page.locator("body")).toContainText("Round #2");
  await page.getByRole("button", { name: /HR & Behavioral \(STAR\)/i }).click();
  await expect(page.locator("body")).toContainText("HR Round Grading Rubric (STAR Method)");
  await expect(page.locator("body")).not.toContainText("HR Round Readiness Score");
  const hrInputs = page.locator("textarea[placeholder*='Situation']");
  await expect(hrInputs).toHaveCount(3);
  await hrInputs.nth(0).fill("Situation: API conflict blocked deadline so I listened and resolved timeline trade-offs cleanly.");
  await hrInputs.nth(1).fill("Task & Action: I owned fixing the root cause regression and added postmortem unit tests.");
  await hrInputs.nth(2).fill("Result: shipped on time with 40% faster latency and zero defects; ready to ship Day 1.");
  await page.getByRole("button", { name: /Grade STAR & Save Proof/i }).click();
  await expect(page.locator("body")).toContainText("HR Round Readiness Score: 100%");

  // AI Team Standup + Squad Chat + Peer Review cards
  await page.getByRole("button", { name: /Standup/i }).click();
  await expect(page.locator("body")).toContainText("AI Room Seat");
  await page.getByRole("button", { name: "Squad Chat" }).click();
  await expect(page.locator("body")).toContainText("Teammate Code & Task Reviews");

  // Code Audit & CI Gate Tab + Process Tracking (honest Pending before deliverable submission -> Passed 5/5 after!)
  await page.getByRole("button", { name: /2\. Code Audit & CI Gate/i }).click();
  await expect(page.locator("body")).toContainText("End-to-End Engineering Lifecycle");
  await expect(page.locator("body")).toContainText("Maintainability");
  await expect(page.locator("body")).not.toContainText("5 / 5 Complete");
  await page.getByRole("link", { name: /Back to Daily Work|Back to Code Editor/i }).click();
  await expect(page.locator("body")).toContainText(/What You Need to Do|Write Your .* Work/i);
  await page.getByRole("button", { name: /Super Hint/i }).click();
  const demoExample = await page.locator('[role="dialog"] pre').innerText();
  await page.getByRole("button", { name: /Close Super Hint/i }).click();
  await page.locator("#daily-notes").fill(demoExample);
  await page.getByRole("button", { name: /^Submit Work$/i }).click();
  await expect(page.locator("body")).toContainText(/COMPLETED TODAY/i);
  await page.getByRole("button", { name: /2\. Code Audit & CI Gate/i }).click();
  await expect(page.locator("body")).toContainText("Code Quality Gate");
  await expect(page.locator("body")).toContainText(/Passed/i);
  await expect(page.locator("body")).toContainText("5 / 5 Complete");
  await page.getByRole("button", { name: /^1\. Daily Work$/i }).click();
  await expect(page.locator("body")).toContainText(/What You Need to Do|Write Your .* Work|COMPLETED TODAY/i);

  // Smart Fast-Track: verify Done ✓ badge & completing Day 1 allows unlocking Day 2 on the same day cleanly
  await page.getByRole("button", { name: /Explore Other Roles/i }).click();
  const doneDropdown = page.getByRole("listbox", { name: /All 14 IT Company Roles/i });
  await expect(doneDropdown).toContainText("Done ✓");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /Unlock Day 2 Now/i }).first().click();
  const d1Btn = page.getByRole("button", { name: "D1", exact: true });
  const d2Btn = page.getByRole("button", { name: "D2", exact: true });
  await expect(d2Btn).toBeEnabled();
  await d1Btn.click();
  await expect(page.locator("body")).toContainText(/Day 1 \/ (5|10)/);
  await d2Btn.click();
  await expect(page.locator("body")).toContainText(/Day 2 \/ (5|10)/);

  // Multi-role same-day completion: switching to another role opens today's task cleanly
  await page.getByRole("button", { name: /Explore Other Roles/i }).click();
  const afterDoneListbox = page.getByRole("listbox", { name: /All 14 IT Company Roles/i });
  await afterDoneListbox.getByRole("option", { name: /Backend Developer/i }).click();
  await expect(page.locator("body")).toContainText("Backend Developer");
  await expect(page.getByRole("button", { name: /^Submit Work$/i })).toBeVisible();

  // Flow stage-wise blueprint (1 to 5 only, no "All 5 Stages") & rich All-14-Roles dropdown navigation
  await expect(page.locator("aside")).not.toContainText("10 MNC Mocks");
  await expect(page.locator("aside")).not.toContainText("300 Qs");
  await expect(page.getByText("Get the RoleLoop Mobile App")).toHaveCount(0);
  await page.goto("/flow");
  const flowTourDialog = page.getByRole("dialog", { name: /Team Workflow Walkthrough/i });
  await expect(flowTourDialog).toBeVisible();
  await flowTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(flowTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Visual SDLC Architecture Blueprint");
  await expect(page.getByRole("button", { name: /All 5 Stages/i })).toHaveCount(0);
  const stageTabs = page.getByRole("tablist", { name: /Delivery stages 1 to 5/i }).getByRole("tab");
  await expect(stageTabs).toHaveCount(5);
  await stageTabs.nth(1).click();
  await expect(page.locator("body")).toContainText("Stage 2 · Screen Design, API & Data");
  await expect(page.locator("body")).not.toContainText("Stage 1 · Plan");
  const roleComboBtn = page.getByRole("button", { name: /Jump to any of the 14 company roles/i });
  await expect(roleComboBtn).toBeVisible();
  await roleComboBtn.click();
  const roleOptions = page.getByRole("listbox", { name: /All 14 Company Roles/i }).getByRole("option");
  await expect(roleOptions).toHaveCount(14);
  await page.keyboard.press("Escape");

  // Tools + GitHub Git & Merge Lab + Cross-Role Sandbox (single clean dropdown across all 7 tools)
  await page.goto("/tools?tool=github");
  const toolsTourDialog = page.getByRole("dialog", { name: /Company Tools Walkthrough/i });
  await expect(toolsTourDialog).toBeVisible();
  await toolsTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(toolsTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Cross-Role Sandbox");
  const disabledToolOpts = await page.getByLabel("Select company tool").locator("option[disabled]").count();
  expect(disabledToolOpts).toBe(0);
  await expect(page.locator("body")).toContainText("Files changed");
  await expect(page.getByRole("button", { name: /Full Screen/i })).toHaveCount(1);
  await page.getByRole("button", { name: /^split$/i }).click();
  await expect(page.locator("body")).toContainText("Before (Base Branch)");
  await page.getByRole("button", { name: /^unified$/i }).click();
  await page.getByRole("button", { name: /Git & Merge Lab/i }).click();
  await expect(page.locator("body")).toContainText("Interactive Git Branching");
  await page.getByLabel("Select company tool").selectOption("sentry");
  await expect(page.locator("body")).toContainText("Cross-Role Sandbox · Open for Exploration");

  // Visual Learning Hub auto-opens first-time Tour, supports sticky left visual stage (no left gap on scroll) & renders animated SVG nodes cleanly
  await page.goto("/learn?track=backend");
  await expect(page.getByRole("button", { name: /Browse Topics/i })).toBeVisible();
  const learnTourDialog = page.getByRole("dialog", { name: /Visual Learning Hub Walkthrough/i });
  await expect(learnTourDialog).toBeVisible();
  await learnTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(learnTourDialog).toHaveCount(0);
  // Can replay anytime from Tour button
  await page.getByRole("button", { name: /Start Visual Learning Tour/i }).click();
  await expect(learnTourDialog).toBeVisible();
  await learnTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(learnTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Simple Idea");
  await expect(page.locator("body")).toContainText("Key Terms & Concepts");
  await expect(page.locator("body")).not.toContainText("Plain-English");
  const trackSelect = page.getByLabel("Select tech to learn");
  await trackSelect.selectOption("sql");
  await expect(page.locator("body")).toContainText(/rows →/i);
  await expect(page.locator("body")).not.toContainText("Kid-Friendly");
  await page.locator("tbody tr").first().hover();
  await expect(page.locator("body")).toContainText("4-Way Linked Hover Active");
  await trackSelect.selectOption("java");
  await expect(page.locator("body")).toContainText("Algo Lab Stage");
  await expect(page.locator("body")).toContainText(/In this lesson/i);
  await expect(page.locator("body")).not.toContainText("CTE / Window Function");
  const algoDiagram = page.locator("svg[aria-label*='Algorithm visual diagram']");
  const firstAlgoBtn = algoDiagram.locator("[role='button']").first();
  await firstAlgoBtn.hover();
  await expect(page.locator("body")).toContainText("4-Way Algo Hover Active");
  const svgBoxBefore = await algoDiagram.boundingBox();
  if (svgBoxBefore) {
    // Move to dead center between elements & wait cleanly — stage Y must never dance/jump!
    await page.mouse.move(svgBoxBefore.x + svgBoxBefore.width / 2, svgBoxBefore.y + svgBoxBefore.height / 2);
    await page.waitForTimeout(250);
    const svgBoxAfter = await algoDiagram.boundingBox();
    expect(Math.abs((svgBoxAfter?.y ?? 0) - svgBoxBefore.y)).toBeLessThanOrEqual(1);
  }
  await trackSelect.selectOption("sysdesign");
  await expect(page.locator("svg[aria-label*='System design architecture diagram']")).toBeVisible();
  await page.locator("svg[aria-label*='System design architecture diagram'] [role='button']").first().click();
  await expect(page.locator("body")).toContainText(/Traffic:|Idle in this step/i);
  await expect(page.getByRole("button", { name: /Play lesson animation/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Replay step/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pause stage/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Hover or tap any server");
  for (const trackValue of ["web", "backend", "js_react", "git", "qa_security", "devops", "ml", "llm"]) {
    await trackSelect.selectOption(trackValue);
    await expect(page.locator(".pipe-node").first()).toBeVisible();
  }

  // Rapidly switching tabs never overlaps two loader overlays at once & deterministic Back returns cleanly
  await page.locator("aside").first().getByRole("link", { name: /^Company Tools$/i }).click({ noWaitAfter: true });
  await page.locator("aside").first().getByRole("link", { name: /^Team Workflow$/i }).click();
  const visibleLoaders = await page.locator('[role="status"]').filter({ hasText: /Loading/i }).count();
  expect(visibleLoaders).toBeLessThanOrEqual(1);
  await page.waitForURL(/\/flow/);
  // Practice Coding from Visual Hub carries the active lesson code directly into Coding Playground
  await page.goto("/learn");
  await page.waitForURL(/\/learn/);
  await page.getByRole("link", { name: /Practice Coding/i }).click();
  await page.waitForURL(/\/playground/);
  await expect(page.locator("body")).toContainText(/Loaded practice code from Visual Lesson/i);
  await page.getByRole("button", { name: /^Back$/i }).first().click();
  await page.waitForURL(/\/learn/);

  // Coding Arena (/challenges): first-time Tour auto-opens, interview pattern dropdown + timed OA simulator + Python solve
  await page.goto("/challenges");
  const chTourDialog = page.getByRole("dialog", { name: /Coding Arena Walkthrough/i });
  await expect(chTourDialog).toBeVisible();
  await chTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(chTourDialog).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /^All$/i })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Easy \(/i })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("body")).toContainText("Independent educational practice pattern");
  const patternSelect = page.getByLabel("Filter by interview pattern category");
  await patternSelect.selectOption("top_product");
  await expect(page.locator("body")).toContainText("Top Product Pattern");
  await patternSelect.selectOption("all");
  // Sticky controls (language tabs + search + pattern dropdown + difficulty tabs) stay pinned when scrolling down problems
  await page.evaluate(() => window.scrollTo(0, 700));
  const stickyPatternBox = await patternSelect.boundingBox();
  expect(stickyPatternBox).not.toBeNull();
  expect(stickyPatternBox!.y).toBeGreaterThanOrEqual(50);
  expect(stickyPatternBox!.y).toBeLessThanOrEqual(240);
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.getByRole("button", { name: /SDE-1 OA Pattern \(Amazon Style\)/i }).click();
  await expect(page.locator("body")).toContainText("Q1/8 (PYTHON)");
  await expect(page.getByRole("group", { name: /OA questions navigator/i }).getByRole("button")).toHaveCount(8);
  await page.getByRole("button", { name: /Exit OA/i }).click();
  await expect(page.locator("body")).toContainText("OA Assessment Report");
  await page.getByRole("button", { name: /^Dismiss$/i }).click();

  await page.getByRole("button", { name: /1\. Two Sum Order Pair/i }).click();
  await expect(page.locator("body")).toContainText("Target Speed: O(n)");
  await page.getByRole("button", { name: /^Explanation$/i }).click();
  await expect(page.locator("body")).toContainText("Everyday Example (Simple Guide)");
  await expect(page.locator("body")).toContainText("3 Worked Examples");
  await expect(page.locator("body")).not.toContainText("Kid-Friendly");
  await page.getByRole("button", { name: /Explain Even Simpler \(AI Tutor\)/i }).click();
  await expect(page.locator("body")).toContainText(/AI Tutor|Guided Breakdown/i);
  await page.getByRole("button", { name: /^Problem$/i }).click();
  await page.locator("#arena-code-editor").fill(
    "def solve(nums, target):\n    seen = {}\n    print('checking target =', target)\n    for i, x in enumerate(nums):\n        need = target - x\n        if need in seen:\n            return [seen[need], i]\n        seen[x] = i\n    return []"
  );
  await page.getByRole("button", { name: /Run & Check/i }).click();
  await expect(page.locator("body")).toContainText("Console Output", { timeout: 45_000 });
  await expect(page.locator("body")).toContainText("checking target =");
  await expect(page.getByRole("button", { name: /AI Complexity & Clean Code Review/i })).toBeVisible();

  await page.goto("/ai-academy");
  const aiTourDialog = page.getByRole("dialog", { name: /AI & Agentic AI Walkthrough/i });
  await expect(aiTourDialog).toBeVisible();
  await aiTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(aiTourDialog).toHaveCount(0);
  await page.getByRole("button", { name: /Interactive AI Labs \(25\)/i }).click();
  await page.getByLabel("Choose Interactive AI Lab").selectOption("125");
  await expect(page.locator("body")).toContainText("AI-125");

  await page.goto("/playground");
  const pgTourDialog = page.getByRole("dialog", { name: /Coding Playground Walkthrough/i });
  await expect(pgTourDialog).toBeVisible();
  await pgTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(pgTourDialog).toHaveCount(0);
  await expect(page.getByLabel("Practice Workspace").locator('option[value="bank"]')).toHaveCount(0);
  await page.getByRole("button", { name: /Free AI Bug & Speed Check/i }).click();
  await expect(page.locator("body")).toContainText(/AI Tutor \(Free\)|Guided Feedback/i);
  await page.getByLabel("Practice Workspace").selectOption("exam");
  await page.getByLabel("Exam Language Filter").selectOption("java");
  await expect(page.locator("body")).toContainText("Two-Sum Order Pairs (Java)");
  await page.getByRole("button", { name: /Submit Exam Solution/i }).click();
  await expect(page.locator("body")).not.toContainText("Internal Error");

  // Qualifier Test: first-time Tour auto-opens, Minimal Mock Dropdown (1..10), weekly auto-drop, live timer, submit scorecard & explanation review
  await page.goto("/qualifier");
  const qfTourDialog = page.getByRole("dialog", { name: /Qualifier Test Walkthrough/i });
  await expect(qfTourDialog).toBeVisible();
  await qfTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(qfTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Qualifier Test — Campus & Industry Placement Mocks");
  await expect(page.locator("body")).toContainText("Weekly Auto-Drop");
  const qualSelect = page.getByLabel("Select Qualifier Mock");
  await expect(qualSelect).toContainText("Qualifier Mock #1");
  await expect(qualSelect).toContainText("Qualifier Mock #10");
  await expect(page.locator("body")).toContainText("Spaced Repetition · Weak-Spots Notebook");
  await expect(page.getByRole("button", { name: /Demo: Preview Week #/i })).toHaveCount(0);
  const weekSel = page.getByLabel("Select qualifier week");
  if ((await weekSel.inputValue()) !== "1") {
    const wk1Prom = page.waitForResponse(
      (r) => r.url().includes("/api/qualifier/mocks?week=1") && r.status() === 200
    );
    await weekSel.selectOption("1");
    await wk1Prom;
  }
  await page.getByRole("button", { name: /^Start Strict OA Mode$|^Start Qualifier Test$/i }).first().click();
  await expect(page.locator("body")).toContainText("Section A · Aptitude");
  await expect(page.locator("body")).toContainText("Proctor Guard");
  await expect(page.getByLabel("Exam countdown timer")).toBeVisible();
  await page.getByRole("button", { name: /25%/i }).first().click();
  await page.getByRole("button", { name: /Coding \(16–30\)/i }).click();
  await expect(page.locator("body")).toContainText("Section B · Coding & CS");
  await page.getByRole("button", { name: /^Submit Test$/i }).click();
  await expect(page.locator("body")).toContainText("Score: 1 / 30");
  await expect(page.locator("body")).toContainText("Solution:");

  // VS Code Templates Hub is removed completely (sidebar omits it and /templates redirects to /workspace)
  await expect(page.locator("aside")).not.toContainText("VS Code Templates Hub");
  await page.goto("/templates");
  await page.waitForURL(/\/workspace/);

  // Responsive overflow check across Tablet (768px), Mobile Portrait (360x800), and Mobile Landscape (844x390)
  for (const vp of [
    { width: 768, height: 1024 },
    { width: 360, height: 800 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(vp);
    for (const route of ["/", "/workspace", "/workspace?tab=roadmap", "/workspace?tab=quality", "/challenges", "/ai-academy", "/flow", "/tools?tool=github", "/learn", "/playground", "/qualifier"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  // Mobile 360px interactive verification for Lobby Showcase, Learning (Zero-Experience Guide & Level Badges), Coding & Exam
  await page.goto("/");
  await expect(page.locator("body")).toContainText("See How Learning, Coding & Work Connect");
  const showcaseTabs = page.getByRole("tablist", { name: /Preview RoleLoop platform pillars/i });
  await showcaseTabs.getByRole("tab", { name: /Arena/i }).click();
  await expect(page.locator("body")).toContainText("ALL TESTS PASS");
  await showcaseTabs.getByRole("tab", { name: /ATS/i }).click();
  await expect(page.locator("body")).toContainText("ATS READY");
  await page.goto("/learn");
  await expect(page.locator("body")).toContainText(/Start Here · Zero to Hero/i);
  await expect(page.locator("body")).toContainText(/New to Coding\? Start Here|Zero-Experience Guide/i);
  await expect(page.locator("body")).toContainText("Plain Symbol Translator");
  await expect(page.locator("body")).toContainText("Quick 10-Second Check");
  await page.goto("/challenges");
  await page.locator('button:has-text("Easy"):has-text("Solve")').first().click();
  await expect(page.getByRole("button", { name: /Code & Run/i })).toBeVisible();
  await expect(page.getByRole("toolbar", { name: /Mobile quick code symbols/i })).toBeVisible();
  await page.goto("/qualifier");
  await page.getByRole("button", { name: /^Start Strict OA Mode$|^Retake in Strict OA Mode$|^Start Qualifier Test$|^Retake Test$/i }).first().click();
  await expect(page.getByRole("button", { name: /Question Map/i })).toBeVisible();

  await page.goto("/");
  // 360px Mobile AI Help popup fits strictly inside viewport without overlapping or overflowing
  const mobileAskBtn = page.getByRole("button", { name: /Ask RoleLoop Help Guide/i });
  await mobileAskBtn.click();
  const helpDialogMobile = page.getByRole("dialog", { name: /RoleLoop Help Assistant/i });
  await expect(helpDialogMobile).toBeVisible();
  const mobileHelpBox = await helpDialogMobile.boundingBox();
  expect(mobileHelpBox).not.toBeNull();
  expect(mobileHelpBox!.x).toBeGreaterThanOrEqual(4);
  expect(mobileHelpBox!.x + mobileHelpBox!.width).toBeLessThanOrEqual(356);
  expect(mobileHelpBox!.y).toBeGreaterThanOrEqual(4);
  expect(mobileHelpBox!.y + mobileHelpBox!.height).toBeLessThanOrEqual(796);
  await helpDialogMobile.getByRole("button", { name: /Close Help Guide/i }).click();

  await page.getByRole("button", { name: /Open navigation/i }).click();
  await page.locator("aside").last().getByRole("link", { name: /125 Real Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByRole("button", { name: /Open navigation/i }).click();
  await page.locator("aside").last().getByRole("link", { name: /^My Role Workspace$/i }).click();
  await expect(page.locator("body")).toContainText("Daily Work");

  // Drag Ask Help to TOP of desktop viewport -> strictly opens BELOW without overlapping trigger or leaving viewport
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const askTrigger = page.getByRole("button", { name: /Ask RoleLoop Help Guide/i });
  const startTriggerBox = await askTrigger.boundingBox();
  expect(startTriggerBox).not.toBeNull();
  await page.mouse.move(
    startTriggerBox!.x + startTriggerBox!.width / 2,
    startTriggerBox!.y + startTriggerBox!.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(startTriggerBox!.x + startTriggerBox!.width / 2, 40, { steps: 10 });
  await page.mouse.up();
  await askTrigger.click();
  const helpDialogTop = page.getByRole("dialog", { name: /RoleLoop Help Assistant/i });
  await expect(helpDialogTop).toBeVisible();
  await expect(helpDialogTop).toHaveAttribute("data-open-direction", "below");
  const movedTriggerBox = await askTrigger.boundingBox();
  const topDialogBox = await helpDialogTop.boundingBox();
  expect(movedTriggerBox).not.toBeNull();
  expect(topDialogBox).not.toBeNull();
  expect(topDialogBox!.y).toBeGreaterThanOrEqual(movedTriggerBox!.y + movedTriggerBox!.height);
  expect(topDialogBox!.y + topDialogBox!.height).toBeLessThanOrEqual(796);
  await helpDialogTop.getByRole("button", { name: /Close Help Guide/i }).click();
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await page.context().clearCookies();
  await page.getByRole("link", { name: /Open My Role Workspace/i }).first().click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toBeVisible();
  await expect(page.locator("body")).toContainText(/Create your free student account/i);

  // Logged-out /pricing & /help mobile 390px checks (no phantom 5d Left badge & zero overflow)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pricing");
  await expect(page.locator("body")).toContainText("5-Day Free Access");
  await expect(page.locator("body")).not.toContainText("5d Left");
  await page.goto("/help");
  const helpOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(helpOverflow).toBe(false);
});

test("Student email OTP verification registration and password-only login work end-to-end", async ({
  page,
}) => {
  test.setTimeout(150000);
  const testRunIp = `198.51.100.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": testRunIp,
  });
  const testEmail = `riya_e2e_${Date.now()}@testmail.in`;
  await page.goto("/");
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toBeVisible();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await expect(page.getByRole("button", { name: /Continue with GitHub/i })).toHaveCount(0);
  await page.getByLabel("Email", { exact: true }).fill(testEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");

  // Trigger email verification OTP from Step 1 Continue
  const otpResponsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpRes = await otpResponsePromise;
  expect(otpRes.status()).toBe(200);
  const otpJson = (await otpRes.json()) as { devPreviewCode?: string };
  expect(otpJson.devPreviewCode).toMatch(/^\d{6}$/);

  // Enter 6-digit verification code on Step 2 -> routes to 10-second /onboarding
  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);

  // Complete 10-second Individual / Solo onboarding -> auto-activates 5-day Free Starter & lands straight on Lobby (no pricing popup blocker!)
  await page.getByRole("button", { name: /Starting from Zero/i }).click();
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Riya Nair");
  await page.getByLabel(/College \/ University Name/i).fill("VIT Vellore");
  await page.getByRole("button", { name: /30 Days/i }).click();
  await page.getByRole("button", { name: /Fullstack \/ Backend Track/i }).click();
  await page.getByRole("button", { name: /^2026$/i }).click();
  await page.getByRole("button", { name: /Save Profile & Choose Plan/i }).click();

  await page.waitForURL(/\/$/);
  await expect(page.locator("body")).toContainText("Enroll in a Project First");
  await expect(page.locator("body")).toContainText("See How Learning, Coding & Work Connect");
  const studentTour = page.getByRole("dialog", { name: /RoleLoop Lobby Walkthrough/i });
  await expect(studentTour).toBeVisible();
  await studentTour.getByRole("button", { name: /^Skip Tour$/i }).click();

  // Moving RoleLoop Help Agent opens on tap, answers simple-English questions, and closes cleanly
  await page.getByRole("button", { name: /Ask RoleLoop Help Guide/i }).click();
  const helpDialog = page.getByRole("dialog", { name: /RoleLoop Help Assistant/i });
  await expect(helpDialog).toBeVisible();
  await helpDialog.getByRole("textbox", { name: /Ask RoleLoop Help Guide/i }).fill("How do I submit Day 1?");
  await helpDialog.getByRole("button", { name: /Send question/i }).click();
  await expect(helpDialog).toContainText("How to Solve & Submit Today's Workspace Task");
  await helpDialog.getByRole("button", { name: /Close Help Guide/i }).click();
  await expect(helpDialog).toHaveCount(0);

  // Before selecting Project/Role, /workspace must show Step 1 · Select Project (never Backend Developer)
  await page.goto("/workspace");
  await expect(page.locator("header")).toContainText("Step 1 · Select Project");
  await expect(page.locator("header")).not.toContainText("Backend Developer");
  await page.goto("/");

  // Select live Project #1 first, then starting role inside Lobby after walkthrough
  await page.getByRole("button", { name: /Project 1/i }).click();
  await expect(page.locator("body")).toContainText(/Enroll in Your Engineering Role/i);
  await page.getByRole("button", { name: /^Backend Developer$/i }).click();
  await expect(page.getByRole("link", { name: /Continue Day 1 in Workspace/i })).toBeVisible();

  // Track 1 Visual Learning Hub is FREE for Free Starter while Track 2 (Java) is visible with Pro lock
  await page.goto("/learn");
  await expect(page.locator("body")).toContainText(/Track 1 Free|SQL & Databases/i);
  await expect(page.locator(".pipe-node, svg").first()).toBeVisible();
  // Switching to Track 2 (Java) on Free Starter shows Pro lock + visible syllabus without losing access to Track 1
  await page.getByLabel("Select tech to learn").selectOption("java");
  await expect(page.locator("body")).toContainText("Unlock All 13 Tracks for ₹199/mo");
  await expect(page.locator("body")).toContainText(/Course Syllabus Preview/i);
  await page.getByRole("button", { name: /Back to Track 1 \(SQL DB\)/i }).click();
  await expect(page.locator("body")).toContainText("Track 1 Free");

  // Navigate to Workspace & reload without localStorage -> Clean sidebar + Pro locks render from frame 1!
  await page.goto("/workspace");
  await page.evaluate(() => localStorage.removeItem("roleloop_user"));
  await page.reload();
  await page.waitForURL(/\/workspace/);
  const freshWsTour = page.getByRole("dialog", { name: /Workspace Walkthrough/i });
  await expect(freshWsTour).toBeVisible();
  await freshWsTour.getByRole("button", { name: /^Next$/i }).click();
  await expect(freshWsTour).toContainText("Step 2 of 5");
  await freshWsTour.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(page.locator("aside")).toContainText("ESSENTIAL STEPS");
  await page.locator("aside").getByRole("button", { name: /More Company Tools/i }).click();
  await expect(page.locator("aside")).toContainText("14-Role Workflow Locked");
  await expect(page.locator("aside")).toContainText(/Project 1 Free.*2–125/i);
  await expect(page.locator("aside")).toContainText("Track 1 Free");
  await expect(page.locator("aside")).toContainText("Tools Lab Locked");
  await expect(page.locator("header")).toContainText(/5d Trial|Switch to Pro/i);
  await expect(page.locator("body")).toContainText("Backend Developer");
  await page.getByRole("button", { name: /Explore Other Roles/i }).click();
  await expect(page.getByRole("listbox", { name: /All 14 IT Company Roles/i })).toContainText(
    "Finish Sprint 1 or Pro to switch roles"
  );
  await page.getByRole("button", { name: /Explore Other Roles/i }).click();
  await expect(page.locator("body")).toContainText("Daily Work");
  await expect(page.getByRole("button", { name: /See Expected Result/i })).toHaveCount(0);

  // Brand-new student has D1 enabled, D2/D3 strictly locked, D8+ restricted to Pro, and Super Hint example submission passes!
  await expect(page.getByRole("button", { name: "D1", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "D2", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "D3", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "D5", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: /Super Hint/i }).click();
  const freshExpectedText = await page.locator('[role="dialog"] pre').innerText();
  await page.getByRole("button", { name: /Close Super Hint/i }).click();
  await page.locator("#daily-notes").fill(freshExpectedText);
  await page.getByRole("button", { name: /^Submit Work$/i }).click();
  await expect(page.locator("body")).toContainText(/COMPLETED TODAY/i);
  await expect(page.locator("body")).toContainText("Done for today!");
  await expect(page.getByRole("link", { name: /Try Next Visual Lesson/i })).toBeVisible();
  await expect(page.locator("body")).toContainText(/1\/5 done/i);

  // Free Starter allows Sample Portfolio & Track 1 /learn while keeping Company Tools & Flow gated to Pro
  await expect(page.locator("aside")).toContainText(/Pro/i);
  await page.locator("aside").getByRole("link", { name: /Verified Portfolio/i }).click();
  await expect(page).toHaveURL(/\/portfolio\/priya_strict/);

  await page.goto("/learn");
  await expect(page).toHaveURL(/\/learn/);

  await page.goto("/tools");
  await expect(page).toHaveURL(/\/pricing\?upgrade=pro/);

  await page.goto("/flow");
  await expect(page).toHaveURL(/\/pricing\?upgrade=pro/);

  await page.goto("/playground");
  await expect(page.getByLabel("Pick Language")).toBeVisible();
  await page.getByLabel("Pick Language").selectOption("js");
  await page.getByRole("button", { name: /Simple Calculator/i }).click();
  await page.getByRole("button", { name: /^Run Code$/i }).click();
  await expect(page.locator("body")).toContainText("Sum =");
  const modeSelect = page.getByLabel("Practice Workspace");
  await expect(modeSelect.locator('option[value="exam"]')).toContainText(/🔒 Pro/);
  await expect(modeSelect.locator('option[value="bank"]')).toHaveCount(0);
  await modeSelect.selectOption("exam");
  await expect(page.locator("body")).toContainText("RoleLoop Pro Feature");
  await expect(page.getByRole("link", { name: /Unlock Everything for ₹199\/mo/i })).toHaveAttribute(
    "href",
    "/pricing?upgrade=pro"
  );
  await page.getByRole("button", { name: /Use Free Browser IDE Consoles/i }).click();
  await expect(page.locator("body")).toContainText(/Python 3\.12|JavaScript \/ TypeScript|Java 17/i);

  // Dedicated Coding Arena (/challenges): 120 Qs per language, real SQL run + explanation + zero mobile overflow
  await page.goto("/challenges");
  await expect(page).toHaveURL(/\/challenges/);
  await expect(page.getByRole("button", { name: /^Python \(0\/120\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Java \(0\/120\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^SQL \(0\/120\)$/i })).toBeVisible();
  await page.getByRole("button", { name: /^SQL \(0\/120\)$/i }).click();
  await page.getByRole("button", { name: /1\. Out-of-Stock Catalog Audit/i }).click();
  await page.locator("#arena-code-editor").fill(
    "SELECT id, title, stock FROM products WHERE stock = 0 ORDER BY id ASC;"
  );
  await page.getByRole("button", { name: /Run & Check/i }).click();
  await expect(page.locator("body")).toContainText(/Passed all SQL assertions/i);
  await expect(page.locator("body")).toContainText("prod_101");
  await page.getByRole("button", { name: /^Explanation$/i }).click();
  await expect(page.locator("body")).toContainText("Why This Works");
  for (const vp of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(vp);
    const arenaOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(arenaOverflow).toBe(false);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: /All SQL \(120\)/i }).click();
  await page.getByRole("tab", { name: /Medium \(/i }).click();
  await page.getByRole("button", { name: /2\. Repeat Buyers Detection/i }).click();
  await expect(page.locator("body")).toContainText(/RoleLoop Pro/i);

  // Dedicated AI & Agentic AI Academy (/ai-academy): 40 visual lessons, 25 interactive labs, 25 AI projects & mobile check
  await page.goto("/ai-academy");
  await expect(page).toHaveURL(/\/ai-academy/);
  await expect(page.getByRole("heading", { name: /AI & Agentic AI Academy/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Visual Lessons \(40\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Interactive AI Labs \(25\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^AI Real Projects \(25\)$/i })).toBeVisible();
  await expect(page.locator("body")).toContainText("What Is AI vs Normal Code?");
  for (const vp of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(vp);
    const aiOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(aiOverflow).toBe(false);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByLabel(/1\. Choose AI Level/i).selectOption("1");
  await expect(page.locator("body")).toContainText(/Unlock Full AI & Agentic Track/i);
  await page.getByRole("button", { name: /^Interactive AI Labs \(25\)$/i }).click();
  await expect(page.locator("body")).toContainText("Hybrid RAG & Grounded Citations");
  await page.getByLabel("Choose Interactive AI Lab").selectOption("102");
  await expect(page.locator("body")).toContainText(/Pro Only · AI-102/i);

  // Once Free Trial is claimed once, ₹0 Free Trial option is permanently blocked server-side & checkout CTA uses Pay button
  await page.goto("/pricing");
  await expect(page.getByRole("button", { name: /Continue Project 1 Trial/i })).toBeVisible();
  const repeatTrialApiRes = await page.request.post("/api/pricing", {
    data: { action: "activate_free_trial" },
  });
  expect(repeatTrialApiRes.status()).toBe(403);
  await expect(page.getByRole("button", { name: /Pay ₹199\/mo & Unlock Pro/i })).toBeVisible();
  await page.goto("/workspace");
  await page.waitForURL(/\/workspace/);
  await page.getByRole("button", { name: /Switch to Pro Paid Plan/i }).click();
  await expect(page.getByRole("dialog", { name: /Upgrade to RoleLoop Pro/i })).toBeVisible();
  await page.getByRole("button", { name: /Close upgrade popup/i }).click();

  // Sign out cleanly, register a 2nd account from the SAME IP -> Free Starter succeeds with zero IP restriction!
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await expect(page).toHaveURL("/");
  const secondEmail = `neha_ip_e2e_${Date.now()}@testmail.in`;
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(secondEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  const otp2Prom = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otp2Json = (await (await otp2Prom).json()) as { devPreviewCode?: string };
  await page.getByLabel("6-digit verification code").fill(otp2Json.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Neha Sharma");
  await page.getByLabel(/College \/ University Name/i).fill("SRM Institute");
  await page.getByRole("button", { name: /Save Profile & Choose Plan/i }).click();
  await page.waitForURL(/\/($|learn|workspace)/);
  await expect(page.locator("body")).not.toContainText(/Shared Wi-Fi Limit Reached on This IP|Free Limit Exceeded/i);
  await expect(page.locator("body")).toContainText(/Free Trial · 5d Left/i);
  const nehaTour = page.getByRole("dialog", { name: /RoleLoop Lobby Walkthrough/i });
  if (await nehaTour.isVisible()) {
    await nehaTour.getByRole("button", { name: /^Skip Tour$/i }).click();
  }
  await page.getByRole("button", { name: /Sign Out/i }).first().click();

  // Trying a wrong/different password for first student MUST fail & stay unauthenticated!
  await expect(page).toHaveURL("/");
  await page.locator("header").getByRole("button", { name: /^Sign In$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(testEmail);
  await page.getByLabel("Password", { exact: true }).fill("Wrong@Different99");
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toContainText(
    /Incorrect password/i
  );

  // Sign back in as first student via exact password-only login -> lands cleanly in Lobby!
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await expect(page.locator("body")).toContainText(/Welcome back|Your Squad & Projects/i);

  await page.getByRole("button", { name: /Sign Out/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\?login=required/);
});
