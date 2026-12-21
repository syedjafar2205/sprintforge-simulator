// Playwright E2E smoke & authenticated regression test suite
import { test, expect } from "@playwright/test";

test("RoleLoop landing, dropdowns, Pricing popup, branding icons & recruiter JD ranker render cleanly", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/");
  await expect(page.locator("body")).toContainText("RoleLoop");
  await expect(page.locator("body")).toContainText("Real Company Workflow.");
  await expect(page.locator("body")).toContainText("Zero Toy Clones.");
  // Login screen hides direct prices until Pricing header button is clicked & removes duplicate Start for free button from header
  await expect(page.locator("header").getByRole("button", { name: /Start for free/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Simple Student-Friendly Pricing");
  await expect(page.locator("body")).not.toContainText("Pricing (₹199/mo)");

  // Sign In popup blurs the background cleanly, prevents dual outer scrollbars & keeps Institute aligned cleanly
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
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
  await expect(page.locator("body")).toContainText("+91 98XXX XXXXX");
  await expect(page.locator("body")).not.toContainText("+91 00000 00000");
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
    expect(hBox!.y).toBeLessThan(vBox!.y);
    expect(hBox!.y).toBeLessThan(vp.height * 0.55);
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
    ["/tracks", "18 Visual Courses"],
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

test("Authenticated Pro flow passes across Admin Grant, Workspace, Flow, Tools, Learn, Playground, Qualifier & Mobile 360px", async ({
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
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await expect(page.getByRole("button", { name: /Evaluator \/ Admin Demo/i })).toHaveCount(0);

  // Register a real student via OTP + Individual Solo onboarding (starts Free Starter)
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await expect(page.locator("#signup-password")).toHaveAttribute("autocomplete", "off");
  await page.getByLabel("Email", { exact: true }).fill(proEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await page.locator("#signup-policy-consent").check();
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
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/learn/);
  await page.goto("/workspace");
  await page.waitForURL(/\/workspace/);

  // Pick Project #1 -> Role (Frontend Developer) -> Workspace strictly in sequence, verify Upgrade modal opens, then unlock Pro via /admin Grant Pro Access by Email!
  await expect(page.locator("body")).toContainText(/Start Project #1 Free for Day 1|Choose a Live Project/i);
  await page.getByRole("button", { name: /Select Project #1 & Start Day 1/i }).click();
  await expect(page.locator("body")).toContainText("Choose Your Team Role");
  await page.getByRole("button", { name: /Frontend Developer/i }).first().click();
  await page.getByRole("button", { name: /Start Day 1 as Frontend Developer/i }).click();
  await expect(page.locator("body")).toContainText("Simple Task");
  await expect(page.locator("body")).toContainText("Task Explanation");

  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /Upgrade to Pro/i }).click();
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
  await expect(adminPage.locator("body")).toContainText(/Registered Customers & Plans/i);
  await expect(adminPage.locator("body")).toContainText(proEmail);
  await adminPage.locator("#admin-grant-pro-email").fill(proEmail);
  await adminPage.locator("#admin-grant-pro-days").selectOption("365");
  await adminPage.getByRole("button", { name: /Grant Full Pro Access/i }).click();
  await expect(adminPage.locator("body")).toContainText(/Granted RoleLoop Pro/i);
  await adminPage.getByRole("tab", { name: /^Pro Active/i }).click();
  await expect(adminPage.locator("table")).toContainText(proEmail);
  const adminOverflow = await adminPage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(adminOverflow).toBe(false);
  await adminCtx.close();

  // Sign out & sign back in so the student session refreshes to Pro
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /^Log Out$/i }).click();
  await expect(page).toHaveURL("/");
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(proEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await expect(page.getByRole("button", { name: /^Show password$/i })).toBeVisible();
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await page.waitForURL(/\/home/);
  await expect(page.locator("aside")).toContainText("Pro");
  await page.goto("/workspace");
  await page.waitForURL(/\/workspace/);

  // Simplified Workspace & clean sidebar without Lobby, Active Project, or view toggle
  await expect(page.locator("body")).toContainText("Simple Task");
  await expect(page.locator("body")).toContainText("Task Explanation");
  await expect(page.locator("aside")).not.toContainText("Active Project");
  await expect(page.locator("aside")).not.toContainText("Lobby");
  await expect(page.locator("aside")).not.toContainText("Full Company View");
  await expect(page.locator("aside")).not.toContainText("Simple View");
  await expect(page.locator("aside")).not.toContainText("YOUR STAGE");
  await expect(page.locator("aside")).toContainText("Home");
  await expect(page.locator("aside")).toContainText("Learn");
  await expect(page.locator("aside")).toContainText("Practice");
  await expect(page.locator("aside")).toContainText("AI Suite");
  await expect(page.locator("aside")).toContainText("Get Hired");
  // Sections start closed by default; expand to verify links inside
  await page.locator("aside").getByRole("button", { name: /Show AI Suite section/i }).click();
  await expect(page.locator("aside")).toContainText("AI Studio");
  await expect(page.locator("aside")).toContainText("AI Workflows");
  await expect(page.locator("aside")).toContainText("Agent Guide");
  await page.locator("aside").getByRole("button", { name: /Show Practice section/i }).click();
  await expect(page.locator("aside")).toContainText("My Projects");
  await expect(page.locator("aside")).toContainText("My Team");
  await expect(page.locator("aside")).toContainText("My Work");
  await expect(page.locator("aside")).toContainText("Work Tools");

  // Pro user checks Verified Portfolio
  await page.locator("aside").getByRole("button", { name: /Show Get Hired section/i }).click();
  await page.locator("aside").getByRole("link", { name: /My Portfolio/i }).click();
  await page.waitForURL(/\/portfolio\//);
  await expect(page.locator("body")).toContainText("Verified Resume Highlights");
  await expect(page.locator("body")).toContainText("RoleLoop Verified ATS Score");
  await expect(page.locator("body")).toContainText("ATS Job Description Proof Matcher");
  await expect(page.locator("body")).not.toContainText("IT MNC roles");
  await expect(page.locator("body")).not.toContainText("browser-executed");

  // Pro user opens My Projects -> picks Project #2 -> routes to My Team (Pick Role) -> enters My Work cleanly
  await page.goto("/workspace");
  await page.locator("aside").getByRole("link", { name: /My Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await expect(page.locator("body")).toContainText("My Projects");
  await page.getByRole("button", { name: /^Open Project #2$/i }).click();
  await page.waitForURL(/\/flow/);
  await expect(page.locator("body")).toContainText("About This Role & How You Work");
  await page.getByRole("button", { name: /Work as /i }).click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("Project 2 · ");

  // Verify Pro user can browse all 25 Zero-Cost AI Live Labs via category pills -> My Team -> My Work
  await page.locator("aside").getByRole("link", { name: /My Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByRole("tablist", { name: "Filter projects by category" }).getByRole("tab", { name: /AI Live Labs/i }).click();
  await expect(page.locator("body")).toContainText("AI Live #1: Hybrid RAG Search");
  await page.getByRole("button", { name: /Show All 25 Projects/i }).click();
  await expect(page.locator("body")).toContainText("AI Live #25: Golden AI Eval");
  await page.getByRole("button", { name: /^Open Project #/i }).first().click();
  await page.waitForURL(/\/flow/);
  await page.getByRole("button", { name: /Work as /i }).click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("Project 101 · AI Live #1");
  await expect(page.locator("body")).toContainText("5-Day Sprint Progress");
  await expect(page.locator("body")).toContainText("Simple Task");
  await expect(page.locator("body")).toContainText("Task Explanation");

  // Sidebar links navigate cleanly between My Projects, My Team and My Work + Switch Project 1 back
  await page.locator("aside").getByRole("link", { name: /My Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByRole("tablist", { name: "Filter projects by category" }).getByRole("tab", { name: /All Projects/i }).click();
  await page.getByRole("button", { name: /^Open Project #1$/i }).click();
  await page.waitForURL(/\/flow/);
  await page.getByRole("button", { name: /Work as /i }).click();
  await page.waitForURL(/\/workspace$/);
  await expect(page.locator("body")).toContainText("Project 1 · ");
  await page.locator("aside").getByRole("link", { name: /My Projects/i }).click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.locator("aside").getByRole("link", { name: /^My Work$/i }).click();
  await expect(page.locator("body")).toContainText("Simple Task");

  // Simplified My Role Workspace: Left input box + Submit Work, Right Simple Task + Task Explanation (zero extra clutter)
  await expect(page.getByRole("button", { name: /Explore Other Roles/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Show Live Preview/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Super Hint/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Mock Interview/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Squad Chat/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Why Real IT Teams Do This");
  await expect(page.locator("body")).not.toContainText("Import Tool Proof");

  await expect(page.locator("aside")).toContainText("Learn");
  await expect(page.locator("aside")).toContainText("Practice");
  await expect(page.locator("aside")).toContainText("AI Suite");
  await expect(page.locator("aside")).toContainText("AI Studio");
  await expect(page.locator("aside")).toContainText("AI Workflows");
  await expect(page.locator("aside")).toContainText("Agent Guide");
  await expect(page.locator("aside")).toContainText("Get Hired");

  await expect(page.locator("body")).toContainText("Simple Task");
  await expect(page.locator("body")).toContainText("Task Explanation");

  const briefBox = await page.getByText("Simple Task", { exact: true }).boundingBox();
  const submitBtn = page.locator('[data-tour="ws-submit"]');
  const submitBox = await submitBtn.boundingBox();
  expect(briefBox).not.toBeNull();
  expect(submitBox).not.toBeNull();
  expect(submitBox!.x).toBeLessThan(briefBox!.x);

  // Active user interaction keeps roleloop_last_active fresh cleanly
  await page.evaluate(() => localStorage.setItem("roleloop_last_active", String(Date.now() - 120_000)));
  await page.mouse.click(submitBox!.x + 10, submitBox!.y - 30);
  const refreshedTs = await page.evaluate(() => Number(localStorage.getItem("roleloop_last_active") || "0"));
  expect(Date.now() - refreshedTs).toBeLessThan(10_000);

  // Strict Run-First Output-Match Gate + Take Senior Help + Draggable Output Up/Down Controls
  await expect(page.getByRole("button", { name: /See Expected Result/i })).toHaveCount(0);
  await expect(submitBtn).toBeDisabled();
  await expect(page.getByRole("button", { name: /Take Senior Help/i })).toBeVisible();
  await page.getByRole("button", { name: /Take Senior Help/i }).click();
  await expect(page.locator("body")).toContainText("1. Expected Output");
  await page.getByRole("button", { name: "3. Reference" }).click();
  await expect(page.getByRole("button", { name: /Copy Reference/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Expand output panel/i })).toBeVisible();
  await page.getByRole("button", { name: /^Run Code$/i }).click();
  await expect(page.locator("body")).toContainText(/Work input is empty|Write your solution/i);
  await expect(submitBtn).toBeDisabled();

  // Help & Plan & Billing live cleanly inside the unified Account menu (zero sidebar/header duplicates)
  await expect(page.locator("aside")).not.toContainText("STAGE 1");
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await expect(page.getByRole("menuitem", { name: /Help & Support/i })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Plan & Billing/i })).toBeVisible();
  await page.keyboard.press("Escape");

  // "What do these words mean?" & Hinglish controls remain removed across the app
  await expect(page.getByRole("button", { name: /What do these words mean\?/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/Hinglish/i);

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
  await expect(page.locator("aside")).toContainText("AI Suite");
  await expect(page.locator("aside")).toContainText("AI Studio");
  await expect(page.locator("aside")).toContainText("AI Workflows");
  await expect(page.locator("aside")).toContainText("Agent Guide");
  await expect(page.locator("aside")).toContainText("Get Hired");
  await expect(page.locator("aside")).not.toContainText("Plan & Billing");
  await expect(page.locator("aside")).not.toContainText("CURRENT PLAN");
  await expect(page.locator("aside")).not.toContainText("Quality & Process Gate");
  await page.getByRole("button", { name: "Hide menu" }).click();
  await page.getByRole("button", { name: "Show menu" }).click();

  // Simplified Team Workflow (/flow): Top Plan / Design / Roles switcher + Project & Role dropdowns below
  await expect(page.locator("aside")).not.toContainText("10 MNC Mocks");
  await expect(page.locator("aside")).not.toContainText("300 Qs");
  await expect(page.getByText("Get the RoleLoop Mobile App")).toHaveCount(0);
  await page.goto("/flow");
  const flowTabs = page.getByRole("tablist", { name: /Switch workflow view/i });
  await expect(flowTabs.getByRole("tab")).toHaveCount(4);
  await expect(page.locator("body")).toContainText("Visual SDLC Architecture Blueprint");
  await flowTabs.getByRole("tab", { name: "Design" }).click();
  await expect(page.locator("body")).toContainText("Design & Data Flow");
  await flowTabs.getByRole("tab", { name: "Roles" }).click();
  await expect(page.locator("body")).toContainText("Frontend Developer");
  await flowTabs.getByRole("tab", { name: "SDLC vs ADLC" }).click();
  await expect(page.locator("body")).toContainText("SDLC vs ADLC — Deterministic Software vs. Autonomous AI Agents");
  await flowTabs.getByRole("tab", { name: "Plan" }).click();

  // Tools + Default Full Screen + PR Gate + Git & Merge Lab (single clean tab bar across all 7 tools)
  await page.goto("/tools?tool=github");
  const toolsTourDialog = page.getByRole("dialog", { name: /Company Tools Walkthrough/i });
  await expect(toolsTourDialog).toBeVisible();
  await toolsTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(toolsTourDialog).toHaveCount(0);
  const toolTablist = page.getByRole("tablist", { name: "Select company tool" });
  await expect(toolTablist.getByRole("tab")).toHaveCount(7);
  await expect(page.locator("body")).toContainText("Files changed");
  await expect(page.getByRole("button", { name: /Exit full screen/i })).toHaveCount(1);
  await page.getByRole("button", { name: /Exit full screen/i }).click();
  await expect(page.getByRole("button", { name: /Enter full screen/i })).toHaveCount(1);
  await page.getByRole("button", { name: /Enter full screen/i }).click();
  await page.getByRole("button", { name: /^split$/i }).click();
  await expect(page.locator("body")).toContainText("Before (Base Branch)");
  await page.getByRole("button", { name: /^unified$/i }).click();
  await page.getByRole("button", { name: /Git & Merge Lab/i }).click();
  await expect(page.locator("body")).toContainText("Live Branch & Commit Graph");
  await toolTablist.getByRole("tab", { name: "Bug Monitor" }).click();
  await expect(toolTablist.getByRole("tab", { name: "Bug Monitor" })).toHaveAttribute("aria-selected", "true");

  // Visual Learning Hub auto-opens first-time Tour, uses top Track Icon Bar + Explore Topics + page-wise Lesson -> Quiz flow
  await page.goto("/learn?track=backend");
  await expect(page.getByRole("button", { name: /Explore Topics/i })).toBeVisible();
  const learnTourDialog = page.getByRole("dialog", { name: /Visual Learning Hub Walkthrough/i });
  await expect(learnTourDialog).toBeVisible();
  await learnTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(learnTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Simple Idea");
  await expect(page.locator("body")).toContainText("Quick Vocabulary");
  await expect(page.locator("body")).not.toContainText("Plain-English");
  const trackTabs = page.getByRole("tablist", { name: "Select tech track" });
  await trackTabs.getByRole("tab", { name: /^SQL \(/i }).click();
  await expect(page.locator("body")).toContainText(/rows →/i);
  await expect(page.locator("body")).not.toContainText("Kid-Friendly");
  await page.locator("tbody tr").first().hover();
  await expect(page.locator("body")).toContainText("4-Way Linked Hover Active");
  // Page-wise Lesson -> Quiz flow
  await page.getByRole("button", { name: /Take Topic Quiz/i }).click();
  await expect(page.locator("body")).toContainText("Real-Time Topic Quiz");
  await page.getByRole("button", { name: /Back to Lesson/i }).click();
  await trackTabs.getByRole("tab", { name: /^Java \(/i }).click();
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
  await trackTabs.getByRole("tab", { name: /^Sys Design \(/i }).click();
  await expect(page.locator("svg[aria-label*='System design architecture diagram']")).toBeVisible();
  await page.locator("svg[aria-label*='System design architecture diagram'] [role='button']").first().click();
  await expect(page.locator("body")).toContainText(/Traffic:|Idle in this step/i);
  await expect(page.getByRole("button", { name: /Play lesson animation/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Replay step/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pause stage/i })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Hover or tap any server");
  for (const trackLabel of [/^HTML\/CSS \(/i, /^Backend \(/i, /^JS\/React \(/i, /^Git \(/i, /^QA & Sec \(/i, /^DevOps \(/i, /^Data Eng \(/i, /^Cloud \(/i, /^CyberSec \(/i, /^PM \(/i, /^SDLC \/ ADLC \(/i]) {
    await trackTabs.getByRole("tab", { name: trackLabel }).click();
    await expect(page.locator(".pipe-node").first()).toBeVisible();
  }

  // Rapidly switching tabs never overlaps two loader overlays at once & deterministic Back returns cleanly
  await page.locator("aside").first().getByRole("link", { name: /^My Projects$/i }).click({ noWaitAfter: true });
  await page.locator("aside").first().getByRole("link", { name: /^My Team$/i }).click();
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

  // Coding Arena (/challenges): first-time Tour auto-opens, clean LanguageIconBar + sticky search + Skill Assessments + Python solve
  await page.goto("/challenges");
  const chTourDialog = page.getByRole("dialog", { name: /Coding Arena Walkthrough/i });
  await expect(chTourDialog).toBeVisible();
  await chTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(chTourDialog).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /^All$/i })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Easy \(/i }).first()).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("body")).not.toContainText("Timed OA Pattern Simulator");
  const paginationNav = page.getByRole("navigation", { name: /Coding problems pagination/i });
  await expect(paginationNav).toBeVisible();
  await expect(paginationNav).toContainText("Showing 1–10");
  await expect(page.locator('[data-tour="ch-list"] > button')).toHaveCount(10);
  // Sticky controls (LanguageIconBar + search) stay pinned when scrolling down problems
  const arenaSearch = page.getByPlaceholder(/Search PYTHON/i);
  await page.evaluate(() => window.scrollTo(0, 700));
  const stickySearchBox = await arenaSearch.boundingBox();
  expect(stickySearchBox).not.toBeNull();
  expect(stickySearchBox!.y).toBeGreaterThanOrEqual(50);
  expect(stickySearchBox!.y).toBeLessThanOrEqual(240);
  await page.evaluate(() => window.scrollTo(0, 0));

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
  await expect(page.locator("body")).toContainText("Browser Code Playground");
  await page.getByRole("button", { name: /Free AI Bug & Speed Check/i }).click();
  await expect(page.locator("body")).toContainText(/Your AI Key|Pro Cloud AI|Browser AI|Guided Breakdown/i);
  await page.getByRole("button", { name: /^Java 17$/i }).click();
  await expect(page.locator("body")).not.toContainText("Internal Error");

  // Qualifier Test: first-time Tour auto-opens, Minimal Mock Dropdown (1..10), weekly auto-drop, live timer, submit scorecard & explanation review
  await page.goto("/qualifier");
  const qfTourDialog = page.getByRole("dialog", { name: /Qualifier Test Walkthrough/i });
  await expect(qfTourDialog).toBeVisible();
  await qfTourDialog.getByRole("button", { name: /^Skip Tour$/i }).click();
  await expect(qfTourDialog).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Qualifier Test");
  await expect(page.locator("body")).toContainText("Timed placement assessments");
  await expect(page.locator("body")).toContainText("Mock #1");
  await expect(page.locator("body")).toContainText("Mock #10");
  await expect(page.locator("body")).toContainText("Weak Spots · Spaced Repetition Queue");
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
  await expect(page.locator("body")).toContainText("Proctor · 0 Switches");
  await expect(page.locator('[aria-label^="Exam countdown timer"]:visible').first()).toBeVisible();
  await page.getByRole("button", { name: /25%/i }).first().click();
  await page.getByRole("button", { name: /Lock & Enter Coding|Coding \(16–30\)/i }).click();
  await expect(page.locator("body")).toContainText(/Section B · Technical & CS|Section B · Coding/i);
  await page.getByRole("button", { name: /^Submit Test$/i }).click();
  await expect(page.locator("body")).toContainText("1/30");
  await expect(page.locator("body")).toContainText("Solution:");

  // VS Code Templates Hub is removed completely (sidebar omits it and /templates redirects to /workspace)
  await expect(page.locator("aside")).not.toContainText("VS Code Templates Hub");
  await page.goto("/templates");
  await page.waitForURL(/\/workspace/);

  // Pro user opens AI Workflows & Agents builder (/workflows) -> runs workflow, toggles fullscreen console, bottom dock config, 3-pane modal & Executions pin debug
  await page.locator("aside").first().getByRole("link", { name: /^AI Workflows/i }).click();
  await page.waitForURL(/\/workflows/);
  await expect(page.getByRole("region", { name: /Workflow Visual Canvas/i })).toBeVisible();
  await expect(page.locator(".react-flow__minimap")).toHaveCount(0);
  await expect(page.locator(".react-flow__attribution")).toHaveCount(0);
  const wfDesktopFit = await page.evaluate(
    () => document.documentElement.scrollHeight <= window.innerHeight + 2
  );
  expect(wfDesktopFit).toBe(true);
  const canvasBox = await page.getByRole("region", { name: /Workflow Visual Canvas/i }).boundingBox();
  const sideConfigBox = await page.getByLabel("Node Config & Execution Logs").boundingBox();
  expect(canvasBox && sideConfigBox).toBeTruthy();
  expect(canvasBox!.width).toBeGreaterThan(sideConfigBox!.width * 1.8);
  expect(Math.abs(canvasBox!.y - sideConfigBox!.y)).toBeLessThan(10);
  await expect(page.locator("body")).toContainText("AI Triage Agent");
  await expect(page.locator("body")).toContainText("Flash Model");
  await page.getByRole("button", { name: /Enter Fullscreen Console/i }).click();
  await expect(page.getByRole("button", { name: /Exit Fullscreen Console/i })).toBeVisible();
  await page.getByRole("button", { name: /Exit Fullscreen Console/i }).click();
  await page.getByRole("button", { name: /Add Sticky Note/i }).click();
  await page.getByRole("button", { name: /Execute Workflow/i }).click();
  await expect(page.locator("body")).toContainText(/Run succeeded/i, { timeout: 20_000 });
  await page.getByRole("button", { name: /^Node Config/i }).click();
  await expect(page.locator("body")).toContainText(/Parameters/i);
  await page.getByRole("button", { name: /Open 3-Pane Node Editor/i }).first().click();
  await expect(page.getByRole("dialog", { name: /Node Editor:/i })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /Node Editor:/i })).toContainText("OUTPUT");
  await page.getByRole("button", { name: /Close node editor/i }).click();
  await page.getByRole("button", { name: /^Executions/i }).click();
  await expect(page.getByRole("button", { name: /Copy to Editor \(Pin Outputs\)/i })).toBeVisible();
  await page.getByRole("button", { name: /^Evaluations$/i }).click();
  await page.getByRole("button", { name: /Run Evaluation Suite/i }).click();
  await expect(page.locator("body")).toContainText(/PASS/i, { timeout: 20_000 });
  await page.getByRole("button", { name: /^Publish$/i }).click();
  await expect(page.getByRole("link", { name: /Open Live Chat/i })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("link", { name: /Open Form/i })).toBeVisible({ timeout: 10_000 });
  const liveChatHref = await page.getByRole("link", { name: /Open Live Chat/i }).getAttribute("href");
  const liveFormHref = await page.getByRole("link", { name: /Open Form/i }).getAttribute("href");
  expect(liveChatHref).toMatch(/^\/chat\//);
  expect(liveFormHref).toMatch(/^\/forms\//);
  await page.getByRole("button", { name: /^Templates$/i }).click();
  const tplDialog = page.getByRole("dialog", { name: /Starter Workflow Templates Gallery/i });
  await expect(tplDialog).toBeVisible();
  await expect(tplDialog).toContainText("20 Templates");
  await expect(tplDialog).toContainText("WhatsApp AI Customer Support Bot");
  await page.getByRole("button", { name: /Public Form -> AI Summary -> Email Alert/i }).click();
  await expect(page.locator("body")).toContainText(/Loaded template/i, { timeout: 15_000 });
  await page.getByRole("button", { name: /^Editor$/i }).click();
  await page.getByRole("button", { name: /Workflow options menu/i }).click();
  await page.getByRole("button", { name: /New Blank Workflow/i }).click();
  await expect(page.getByRole("button", { name: /Add first step/i })).toBeVisible({ timeout: 10_000 });

  // Live Conversational AI Chat (/chat/[pathToken]) — AI Chat + WhatsApp Mode + live turn
  await page.goto(liveChatHref!);
  await expect(page.getByRole("tab", { name: /AI Chat/i })).toBeVisible();
  await expect(page.getByRole("tab", { name: /WhatsApp Mode/i })).toBeVisible();
  await page.getByLabel("Chat message").fill("Urgent onboarding check for order ORD-77");
  await page.getByRole("button", { name: /Send message/i }).click();
  await expect(page.locator("body")).toContainText("Urgent onboarding check for order ORD-77");
  await expect(page.getByText(/Agent is thinking\.\.\./i)).toBeHidden({ timeout: 15_000 });
  await page.getByRole("tab", { name: /WhatsApp Mode/i }).click();
  await expect(page.getByText(/Simulated Phone/i)).toBeVisible();
  await page.getByPlaceholder("Type a WhatsApp message...").fill("Reply in WhatsApp simulator");
  await page.getByRole("button", { name: /Send message/i }).click();
  await expect(page.locator("body")).toContainText("Reply in WhatsApp simulator");
  await expect(page.getByText(/Thinking\.\.\./i)).toBeHidden({ timeout: 15_000 });
  await page.setViewportSize({ width: 360, height: 800 });
  const chatMobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(chatMobileOverflow).toBeLessThanOrEqual(2);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/workflows");

  // Beginner Slide-by-Slide Agent Guide (/agent-guide) under Create
  await page.locator("aside").first().getByRole("link", { name: /^Agent Guide/i }).click();
  await page.waitForURL(/\/agent-guide/);
  await expect(page.getByRole("heading", { name: /AI Agent & Automation Guide/i })).toBeVisible();
  await expect(page.locator("body")).toContainText("Slide 1 of 10");
  await page.getByRole("button", { name: /Next Slide/i }).click();
  await expect(page.locator("body")).toContainText("Slide 2 of 10");
  await page.getByRole("button", { name: /WhatsApp Auto-Reply Agent/i }).click();
  await expect(page.locator("body")).toContainText("Slide 6 of 10");
  await expect(page.locator("body")).toContainText("Messaging Relay Sandbox");

  // Responsive overflow check across Tablet (768px), Mobile Portrait (360x800), and Mobile Landscape (844x390)
  for (const vp of [
    { width: 768, height: 1024 },
    { width: 360, height: 800 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(vp);
    for (const route of ["/", "/workspace", "/workspace?tab=roadmap", "/workspace?tab=quality", "/challenges", "/interviews", "/ai-academy", "/workflows", "/agent-guide", "/flow", "/tools?tool=github", "/learn", "/playground", "/qualifier", "/pricing", "/portfolio/priya_strict", "/help"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const layoutAudit = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const header = document.querySelector("header");
        const headerOverflow = header ? header.scrollWidth > header.clientWidth + 1 : false;
        return { overflow, headerOverflow };
      });
      expect(layoutAudit.overflow, `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`).toBe(false);
      expect(layoutAudit.headerOverflow, `Header button overflow on ${route} at ${vp.width}x${vp.height}`).toBe(false);
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  // Mobile 360px interactive verification for Learning (Zero-Experience Guide & Level Badges), Coding, Exam & Signed-in Workspace
  await page.goto("/learn");
  await expect(page.getByRole("button", { name: /Explore Topics/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Take Topic Quiz/i })).toBeVisible();
  await expect(page.locator("body")).toContainText("Plain Symbol Translator");
  await expect(page.locator("body")).toContainText("Quick 10-Second Check");
  await page.goto("/challenges");
  await page.locator('button:has-text("Easy"):has-text("Solve")').first().click();
  await expect(page.getByRole("button", { name: /Code & Run/i })).toBeVisible();
  await expect(page.getByRole("toolbar", { name: /Mobile quick code symbols/i })).toBeVisible();
  await page.goto("/qualifier");
  await page.getByRole("button", { name: /Start Strict OA Mode|Retake|Start Qualifier Test/i }).first().click();
  await expect(page.getByRole("button", { name: /Question Map/i })).toBeVisible();

  await page.goto("/workspace");
  // 360px Mobile AI Help popup opens cleanly via unified Account menu and fits inside viewport
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /Ask AI Copilot/i }).click();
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
  const mobileNav1 = page.getByRole("navigation", { name: "Main navigation" }).last();
  await expect(
    mobileNav1.getByRole("button", { name: /(Show|Hide) Practice section/i })
  ).toBeVisible();
  const mobileProjectsLink = mobileNav1.getByRole("link", { name: /My Projects/i });
  if (!(await mobileProjectsLink.isVisible())) {
    await mobileNav1.getByRole("button", { name: /Show Practice section/i }).click();
  }
  await expect(mobileProjectsLink).toBeVisible();
  await mobileProjectsLink.click();
  await page.waitForURL(/\/workspace\?tab=roadmap/);
  await page.getByRole("button", { name: /Open navigation/i }).click();
  const mobileNav2 = page.getByRole("navigation", { name: "Main navigation" }).last();
  await expect(
    mobileNav2.getByRole("button", { name: /(Show|Hide) Practice section/i })
  ).toBeVisible();
  const mobileMyWorkLink = mobileNav2.getByRole("link", { name: /^My Work$/i });
  if (!(await mobileMyWorkLink.isVisible())) {
    await mobileNav2.getByRole("button", { name: /Show Practice section/i }).click();
  }
  await expect(mobileMyWorkLink).toBeVisible();
  await mobileMyWorkLink.click();
  await expect(page.locator("body")).toContainText("Simple Task");

  // Drag Ask Help to TOP of desktop viewport -> strictly opens BELOW without overlapping trigger or leaving viewport
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/workspace");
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

  // Signed-out `/` Landing page & auth gate check
  await page.context().clearCookies();
  await page.goto("/");
  await expect(page.locator("body")).toContainText("Real Company Workflow.");
  await page.getByRole("button", { name: /^Sign Up \/ Sign In$/i }).first().click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toBeVisible();
  await expect(page.locator("body")).toContainText(/Student sign in|Sign in to RoleLoop/i);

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
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toBeVisible();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await expect(page.getByRole("button", { name: /Continue with GitHub/i })).toHaveCount(0);
  await page.getByLabel("Email", { exact: true }).fill(testEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");

  // Trigger email verification OTP from Step 1 Continue
  await page.locator("#signup-policy-consent").check();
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

  // Complete 10-second Individual / Solo onboarding -> auto-activates 5-day Free Starter & lands straight on /workspace
  await page.getByRole("button", { name: /Starting from Zero/i }).click();
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Riya Nair");
  await page.getByLabel(/College \/ University Name/i).fill("VIT Vellore");
  await page.getByRole("button", { name: /Customize branch & role/i }).click();
  await page.getByRole("button", { name: /30 Days/i }).click();
  await page.getByRole("button", { name: /Fullstack \/ Backend Track/i }).click();
  await page.getByRole("button", { name: /^2026$/i }).click();
  await page.getByRole("button", { name: /^Start Learning$/i }).click();

  await page.waitForURL(/\/learn/);
  await page.goto("/workspace");
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("header")).toContainText("Step 1 · Select Project");
  await expect(page.locator("header")).not.toContainText("Backend Developer");

  // Moving RoleLoop Help Agent opens on tap, answers simple-English questions, and closes cleanly
  await page.getByRole("button", { name: /Ask RoleLoop Help Guide/i }).click();
  const helpDialog = page.getByRole("dialog", { name: /RoleLoop Help Assistant/i });
  await expect(helpDialog).toBeVisible();
  await helpDialog.getByRole("textbox", { name: /Ask RoleLoop Help Guide/i }).fill("How do I submit Day 1?");
  await helpDialog.getByRole("button", { name: /Send question/i }).click();
  await expect(helpDialog).toContainText("How to Solve & Submit Today's Workspace Task");
  await helpDialog.getByRole("button", { name: /Close Help Guide/i }).click();
  await expect(helpDialog).toHaveCount(0);

  // Select live Project #1 first, then starting role inside simplified Workspace
  await page.getByRole("button", { name: /Select Project #1 & Start Day 1/i }).click();
  await expect(page.locator("body")).toContainText(/Choose Your Team Role/i);
  await page.getByRole("button", { name: /Backend Developer/i }).first().click();
  await expect(page.locator("header")).toContainText("Backend Developer");

  // Track 1 Visual Learning Hub is FREE for Free Starter while Track 2 (Java) is visible with Pro lock
  await page.goto("/learn");
  await expect(page.getByRole("button", { name: /Explore Topics/i })).toBeVisible();
  await expect(page.locator(".pipe-node, svg").first()).toBeVisible();
  // Switching to Track 2 (Java) on Free Starter shows Pro lock + visible syllabus without losing access to Track 1
  await page.getByRole("tablist", { name: "Select tech track" }).getByRole("tab", { name: /^Java \(/i }).click();
  await expect(page.locator("body")).toContainText("Unlock All 18 Tracks for ₹199/mo");
  await expect(page.locator("body")).toContainText(/Course Syllabus Preview/i);
  await page.getByRole("button", { name: /Back to Track 1 \(SQL DB\)/i }).click();
  await expect(page.getByRole("button", { name: /Take Topic Quiz/i })).toBeVisible();

  // Navigate to Workspace & reload without localStorage -> Clean sidebar, simplified Workspace & valid submission pass!
  await page.goto("/workspace");
  await page.evaluate(() => localStorage.removeItem("roleloop_user"));
  await page.reload();
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("aside")).toContainText("Home");
  await expect(page.locator("aside")).toContainText("Learn");
  await expect(page.locator("aside")).toContainText("Practice");
  await expect(page.locator("aside")).toContainText("AI Suite");
  await expect(page.locator("aside")).toContainText("Get Hired");
  // Sections start closed by default; expand to verify links inside
  await page.locator("aside").getByRole("button", { name: /Show AI Suite section/i }).click();
  await expect(page.locator("aside")).toContainText("AI Studio");
  await expect(page.locator("aside")).toContainText("AI Workflows");
  await expect(page.locator("aside")).toContainText("Agent Guide");
  await page.locator("aside").getByRole("button", { name: /Show Practice section/i }).click();
  await expect(page.locator("aside")).toContainText("My Projects");
  await expect(page.locator("aside")).toContainText("My Team");
  await expect(page.locator("aside")).toContainText("My Work");
  await expect(page.locator("aside")).toContainText("Work Tools");
  await expect(page.locator("aside")).toContainText("Starter");
  await expect(page.locator("header")).toContainText(/Account|Riya/i);
  await expect(page.locator("body")).toContainText("Backend Developer");
  await expect(page.locator("body")).toContainText("Simple Task");
  await expect(page.locator("body")).toContainText("Task Explanation");
  await expect(page.getByRole("button", { name: /See Expected Result/i })).toHaveCount(0);

  // Strict Run-First Output-Match Gate: disabled when empty, Run Code on empty shows error, Run Code on matching solution unlocks Submit -> Done for today!
  const freeSubmitBtn = page.locator('[data-tour="ws-submit"]');
  await expect(freeSubmitBtn).toBeDisabled();
  await page.getByRole("button", { name: /^Run Code$/i }).click();
  await expect(page.locator("body")).toContainText(/Work input is empty/i);
  await expect(freeSubmitBtn).toBeDisabled();
  const wsApiPayload = (await (await page.request.get("/api/daily")).json()) as {
    dailyState?: { todayTask?: { expectedResultExample?: string } };
  };
  const freshExpectedText = wsApiPayload.dailyState?.todayTask?.expectedResultExample ?? "";
  expect(freshExpectedText.length).toBeGreaterThan(10);
  await page.locator("#daily-notes").fill(freshExpectedText);
  await page.getByRole("button", { name: /^Run Code$/i }).click();
  await expect(freeSubmitBtn).toBeEnabled({ timeout: 15000 });
  await freeSubmitBtn.click();
  await expect(page.locator("body")).toContainText(/COMPLETED TODAY/i);
  await expect(page.locator("body")).toContainText("Done for today!");
  await expect(page.getByRole("link", { name: /Try Next Visual Lesson/i })).toBeVisible();

  await expect(page.locator("aside")).toContainText(/Starter/i);
  await page.locator("aside").getByRole("button", { name: /Show Get Hired section/i }).click();
  await page.locator("aside").getByRole("link", { name: /My Portfolio/i }).click();
  await expect(page).toHaveURL(/\/portfolio\/priya_strict/);

  await page.goto("/learn");
  await expect(page).toHaveURL(/\/learn/);

  await page.goto("/tools");
  await expect(page).toHaveURL(/\/pricing\?upgrade=pro/);

  await page.goto("/flow");
  await expect(page).toHaveURL(/\/pricing\?upgrade=pro/);

  await page.goto("/playground");
  await expect(page.getByRole("group", { name: /Pick Language/i })).toBeVisible();
  await page.getByRole("button", { name: /^JavaScript \/ TypeScript$/i }).click();
  await page.getByRole("button", { name: /Simple Calculator/i }).click();
  await page.getByRole("button", { name: /^Run Code$/i }).click();
  await expect(page.locator("body")).toContainText("Sum =");
  await expect(page.locator("body")).toContainText("Browser Code Playground");
  await expect(page.getByRole("link", { name: /Coding Arena/i }).first()).toBeVisible();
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

  // Dedicated AI & Agentic AI Academy (/ai-academy): 176 visual lessons across 7 icon categories + Explore Topics, 25 interactive labs, 25 AI projects & mobile check
  await page.goto("/ai-academy");
  await expect(page).toHaveURL(/\/ai-academy/);
  await expect(page.getByRole("heading", { name: /AI & Agentic AI Academy/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Visual Lessons \(176\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Interactive AI Labs \(25\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /^AI Real Projects \(25\)$/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Explore Topics/i })).toBeVisible();
  await expect(page.locator("body")).toContainText("What Is AI vs Normal Code?");
  await expect(page.getByRole("button", { name: /^3D$/i })).toBeVisible();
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
  await page.getByRole("tablist", { name: "AI Academy Categories" }).getByRole("tab", { name: /ML Pipelines/i }).click();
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
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /Upgrade to Pro/i }).click();
  await expect(page.getByRole("dialog", { name: /Upgrade to RoleLoop Pro/i })).toBeVisible();
  await page.getByRole("button", { name: /Close upgrade popup/i }).click();

  // Sign out cleanly, register a 2nd account from the SAME IP -> Free Starter succeeds with zero IP restriction!
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /^Log Out$/i }).click();
  await expect(page).toHaveURL("/");
  const secondEmail = `neha_ip_e2e_${Date.now()}@testmail.in`;
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(secondEmail);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await page.locator("#signup-policy-consent").check();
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
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/learn/);
  await expect(page.locator("body")).not.toContainText(/Shared Wi-Fi Limit Reached on This IP|Free Limit Exceeded/i);
  await expect(page.locator("aside")).toContainText(/Starter|Pro/i);
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /^Log Out$/i }).click();

  // Trying a wrong/different password for first student MUST fail & stay unauthenticated!
  await expect(page).toHaveURL("/");
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(testEmail);
  await page.getByLabel("Password", { exact: true }).fill("Wrong@Different99");
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await expect(page.getByRole("dialog", { name: /RoleLoop Account Access/i })).toContainText(
    /Incorrect password/i
  );

  // Sign back in as first student via exact password-only login -> lands cleanly on interactive Home dashboard (/home)!
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await page.getByRole("button", { name: /Sign in to RoleLoop/i }).click();
  await page.waitForURL(/\/home/);
  await expect(page.getByRole("region", { name: /Quick launch visual shortcuts/i })).toBeVisible();

  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /^Log Out$/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\?login=required/);
});
