import { test, expect, type Page } from "@playwright/test";

async function assertZeroHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label}: scrollWidth (${metrics.scrollWidth}) exceeded innerWidth (${metrics.innerWidth})`
  ).toBeLessThanOrEqual(metrics.innerWidth + 2);
}

test("AI Studio (/ai-studio): sidebar nav, BYOK key modal, blueprint streaming & mobile zero overflow", async ({
  page,
}) => {
  test.setTimeout(120000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const ip = `198.51.104.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });

  // Register a fresh student (Free Starter — verifies deterministic Blueprint Artifact without needing external LLM keys)
  const email = `studio_${Date.now()}@testmail.in`;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Studio@Pass99");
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

  // Navigate to Create -> AI Studio via desktop sidebar
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link", { name: /^AI Studio/i })).toBeVisible();
  await nav.getByRole("link", { name: /^AI Studio/i }).click();
  await page.waitForURL(/\/ai-studio/);

  await expect(page.getByRole("heading", { name: "RoleLoop AI Studio" })).toBeVisible();
  await expect(page.getByLabel("Reasoning tier")).toBeVisible();

  // Open PersonalAiKeyModal from Studio header & verify close
  await page.getByRole("button", { name: /^My API Key$/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // Submit a project architecture prompt via starter card
  await page.getByRole("button", { name: /Audit Project #1 Architecture/i }).click();
  await expect(page.getByText(/Built-in Starter Blueprint/i)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("8/8 sections")).toBeVisible({ timeout: 10000 });

  // Verify Blueprint Artifact tabs populate cleanly
  const artifactPane = page.getByRole("complementary", { name: "Blueprint Artifact Inspector" });
  await artifactPane.getByRole("tab", { name: /Schema & APIs/i }).click();
  await expect(artifactPane.getByRole("heading", { name: "Database Schema & Indexes" })).toBeVisible();
  await artifactPane.getByRole("tab", { name: /Code Files/i }).click();
  await expect(artifactPane.getByRole("button", { name: /Copy File/i })).toBeVisible();

  // Verify 360x800 & 375x812 mobile viewports have zero horizontal overflow
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(300);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio chat");

  await page.getByRole("button", { name: /^Blueprint Artifact/i }).click();
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio artifact");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "375x812 /ai-studio artifact");

  expect(pageErrors).toEqual([]);
});
