import { test, expect } from "@playwright/test";
import { selectRoadmapOnHome } from "./helpers/select-roadmap";

test("Learning Hub stays clean without Listen/Everyday Mode and shows persistent Loop Guru AI teacher", async ({
  page,
}) => {
  test.setTimeout(90000);

  const ip = `198.51.105.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });

  const email = `loop_guru_learn_${Date.now()}@testmail.in`;
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Audio@Pass99");
  await page.locator("#signup-policy-consent").check();
  const otpProm = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpJson = (await (await otpProm).json()) as { devPreviewCode?: string };
  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);

  await page.getByLabel("Full Name").fill("Aarav Sharma");
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/home/);
  await selectRoadmapOnHome(page);
  await page.goto("/learn?track=sql");
  await page.waitForURL(/\/learn\?track=sql/);

  const tour = page.getByRole("dialog", { name: /Visual Learning Hub Walkthrough/i });
  const tourAppeared = await tour
    .waitFor({ state: "visible", timeout: 2500 })
    .then(() => true)
    .catch(() => false);
  if (tourAppeared) {
    await tour.getByRole("button", { name: /^Skip Tour$/i }).click();
  }

  // Legacy Listen & Everyday Mode buttons are removed from learning cards
  await expect(page.getByRole("button", { name: /^Listen$/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Everyday Mode$/i })).toHaveCount(0);

  // Clean personal note + AI Simpler controls stay available alongside persistent Loop Guru AI
  await expect(page.getByRole("button", { name: /^Note$/i }).first()).toBeVisible();
  const loopGuru = page.locator('[data-voice-teacher-orb="true"]');
  await expect(loopGuru).toBeVisible();
  await expect(loopGuru).toContainText("Loop Guru");

  // Mobile 360px layout must have zero horizontal overflow
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  expect(overflow).toBe(false);
});
