// Playwright E2E smoke & authenticated regression test suite
import { test, expect } from "@playwright/test";

test("RoleLoop landing, branding icons & recruiter JD ranker render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("RoleLoop");
  await expect(page.locator("body")).toContainText("Real Company Workflow. Zero Toy Clones.");

  const iconRes = await page.request.get("/icon.svg");
  expect(iconRes.status()).toBe(200);
  const appleRes = await page.request.get("/apple-icon");
  expect(appleRes.status()).toBe(200);

  await page.goto("/recruiter/VIT-2026");
  await expect(page.locator("body")).toContainText("Verified Engineering Shortlist");
  await page.getByRole("button", { name: "Rank by JD" }).click();
  await page.getByRole("button", { name: "Load Sample SDE JD" }).click();
  await expect(page.locator("body")).toContainText("JD Fit");

  await page.goto("/portfolio/aarav_fe");
  await expect(page.locator("body")).toContainText("Verified Student Work Portfolio");
  await expect(page.locator("body")).toContainText("ATS Job Description Proof Matcher");

  await page.goto("/portfolio/priya_strict");
  await expect(page.locator("body")).not.toContainText("Saturday Off");
  await expect(page.locator("body")).not.toContainText("Sunday Off");

  // Protected /flow route must reject unauthenticated access cleanly
  await page.goto("/flow");
  await expect(page).toHaveURL(/\?login=required/);
});

test("Authenticated demo flow passes across Workspace, Flow, Tools, Learn, Playground & Mobile 375px", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByRole("button", { name: /Try Interactive Demo/i }).click();
  await page.getByRole("button", { name: /Demo 2/i }).click();
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("body")).toContainText("Daily Work");

  // 14-Day Sprint Calendar: present/past days selectable, future days locked
  const d1Btn = page.getByRole("button", { name: "D1", exact: true });
  const d2Btn = page.getByRole("button", { name: "D2", exact: true });
  const d3Btn = page.getByRole("button", { name: "D3", exact: true });
  await expect(d1Btn).toBeEnabled();
  await expect(d3Btn).toBeDisabled();
  if (await d2Btn.isDisabled()) {
    await page.getByRole("button", { name: /Demo: Next Day/i }).click();
  }
  await expect(d2Btn).toBeEnabled();
  await d1Btn.click();
  await expect(page.locator("body")).toContainText("Calendar Day 1 / 14");
  await d2Btn.click();
  await expect(page.locator("body")).toContainText("Calendar Day 2 / 14");

  // Desktop topbar has no project clutter & sidebar header toggle works
  const header = page.locator("header");
  await expect(header).not.toContainText("Project 1/100");
  await page.getByRole("button", { name: "Hide menu" }).click();
  await page.getByRole("button", { name: "Show menu" }).click();

  // Mock Interview non-repeating switch
  await page.getByRole("button", { name: "Mock Interview" }).click();
  await expect(page.locator("body")).toContainText("Why Interviewers Ask This");
  await page.getByRole("button", { name: /New Questions/i }).click();
  await expect(page.locator("body")).toContainText("Round #2");

  // Squad Chat + Peer Review cards
  await page.getByRole("button", { name: "Squad Chat" }).click();
  await expect(page.locator("body")).toContainText("Teammate Code & Task Reviews");

  // Flow visual blueprint
  await page.goto("/flow");
  await expect(page.locator("body")).toContainText("Visual SDLC Architecture Blueprint");

  // Tools + GitHub Git & Merge Lab
  await page.goto("/tools?tool=github");
  await expect(page.locator("body")).toContainText("Files changed");
  await page.getByRole("button", { name: /Git & Merge Lab/i }).click();
  await expect(page.locator("body")).toContainText("Interactive Git Branching");

  // Mobile 375x812 overflow check
  await page.setViewportSize({ width: 375, height: 812 });
  for (const route of ["/workspace", "/flow", "/tools?tool=github", "/learn", "/playground"]) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  }
});

test("Student email OTP verification registration and password-only login work end-to-end", async ({
  page,
}) => {
  test.setTimeout(90000);
  const testEmail = `riya_e2e_${Date.now()}@testmail.in`;
  await page.goto("/");

  await page.getByRole("button", { name: "Register", exact: true }).click();
  await page.getByRole("button", { name: /Individual \/ Self-Taught/i }).click();
  await page.getByLabel("Student Name").fill("Riya Nair");
  await page.getByLabel("Email", { exact: true }).fill(testEmail);

  // Trigger email verification OTP
  const otpResponsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Verify$/i }).click();
  const otpRes = await otpResponsePromise;
  expect(otpRes.status()).toBe(200);
  const otpJson = (await otpRes.json()) as { devPreviewCode?: string };
  expect(otpJson.devPreviewCode).toMatch(/^\d{6}$/);

  // Enter BOTH verification code and password during registration
  await page.getByLabel("Verification Code").fill(otpJson.devPreviewCode!);
  await page.getByLabel("Password", { exact: true }).fill("VerifyPass99");
  await page.getByRole("button", { name: /Verify & Register Account/i }).click();

  // Switches to Student Login where only email + password is required
  await expect(page.locator("body")).toContainText(/Email verified & account registered/i);
  await expect(page.getByLabel("Verification Code")).toHaveCount(0);
  await page.getByLabel("Password", { exact: true }).fill("VerifyPass99");
  await page.getByRole("button", { name: /Login as Student/i }).click();

  await page.waitForURL(/\/workspace/);
  await expect(page.locator("body")).toContainText("Daily Work");

  // Sign out & verify unauthenticated access is rejected cleanly
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\?login=required/);
});
