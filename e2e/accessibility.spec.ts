import { expect, test } from "@playwright/test";

test("Keyboard accessibility, screen-reader labels & X-Request-Id health check", async ({
  page,
  request,
}) => {
  // 1. Health endpoint exposes X-Request-Id correlation header & clean JSON status
  const healthRes = await request.get("/api/health");
  expect(healthRes.status()).toBe(200);
  expect(healthRes.headers()["x-request-id"]).toMatch(/^[a-zA-Z0-9._-]{6,64}$/);
  const healthJson = (await healthRes.json()) as { ok?: boolean; service?: string };
  expect(healthJson.ok).toBe(true);
  expect(healthJson.service).toBe("roleloop");

  // 2. Landing page keyboard-only auth modal open & Escape close
  const testRunIp = `203.0.113.${(Date.now() % 180) + 40}`;
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": testRunIp,
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const signInBtn = page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i });
  await expect(signInBtn).toBeVisible();
  await signInBtn.focus();
  await page.keyboard.press("Enter");

  const authDialog = page.getByRole("dialog", { name: /RoleLoop Account Access/i });
  await expect(authDialog).toBeVisible();

  // Tab through controls inside the dialog to confirm keyboard focus moves smoothly
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? "");
  expect(["BUTTON", "INPUT", "A", "SELECT", "TEXTAREA"]).toContain(activeTag);

  // Escape closes dialog cleanly
  await page.keyboard.press("Escape");
  await expect(authDialog).toBeHidden();

  // 3. Complete signup & verify /onboarding Option A accessible labels & keyboard controls
  const email = `a11y_${Date.now()}@testmail.in`;
  await signInBtn.click();
  await expect(authDialog).toBeVisible();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Verify@Pass99");
  await page.locator("#signup-policy-consent").check();

  const otpResponsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpRes = await otpResponsePromise;
  expect(otpRes.status()).toBe(200);
  const otpJson = (await otpRes.json()) as { devPreviewCode?: string };
  expect(otpJson.devPreviewCode).toMatch(/^\d{6}$/);

  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);

  // Optional college code link starts collapsed so solo students are never confused
  const collegeCodeBtn = page.getByRole("button", { name: /Have a college code\?/i });
  await expect(collegeCodeBtn).toHaveAttribute("aria-expanded", "false");
  await collegeCodeBtn.click();
  await expect(page.getByLabel(/College Code \(optional\)/i)).toBeVisible();
  await page.getByRole("button", { name: /No college code\?/i }).click();
  await expect(collegeCodeBtn).toHaveAttribute("aria-expanded", "false");

  const customizeBtn = page.getByRole("button", {
    name: /Customize branch & role/i,
  });
  await expect(customizeBtn).toHaveAttribute("aria-expanded", "false");
  await customizeBtn.focus();
  await page.keyboard.press("Enter");
  await expect(customizeBtn).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Enter");
  await expect(customizeBtn).toHaveAttribute("aria-expanded", "false");

  // Complete onboarding using keyboard Enter on Start Learning
  await page.getByLabel("Full Name").fill("Ananya A11y");
  const startBtn = page.getByRole("button", { name: /^Start Learning$/i });
  await startBtn.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/home/);
});
