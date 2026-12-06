// Playwright E2E smoke test suite (executed in GitHub Actions CI via npx playwright test)
import { test, expect } from "@playwright/test";

test("RoleLoop landing, branding icons & recruiter screens render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("RoleLoop");
  await expect(page.locator("body")).toContainText("Real Company Workflow. Zero Toy Clones.");

  const iconRes = await page.request.get("/icon.svg");
  expect(iconRes.status()).toBe(200);
  const appleRes = await page.request.get("/apple-icon");
  expect(appleRes.status()).toBe(200);

  await page.goto("/recruiter/VIT-2026");
  await expect(page.locator("body")).toContainText("Verified Engineering Shortlist");

  await page.goto("/portfolio/aarav_fe");
  await expect(page.locator("body")).toContainText("Verified Proof-of-Work");
  await expect(page.locator("body")).toContainText("ATS Job Description Proof Matcher");

  // Protected /flow route must reject unauthenticated access cleanly
  await page.goto("/flow");
  await expect(page).toHaveURL(/\?login=required/);
});
