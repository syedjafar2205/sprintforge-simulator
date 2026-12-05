// Playwright E2E smoke test suite (executed in GitHub Actions CI via npx playwright test)
import { test, expect } from "@playwright/test";

test("RoleLoop landing, learning hub & recruiter screens render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("ROLELOOP");

  await page.goto("/recruiter/VIT-2026");
  await expect(page.locator("body")).toContainText("Verified Engineering Shortlist");

  await page.goto("/portfolio/aarav_fe");
  await expect(page.locator("body")).toContainText("Verified Proof-of-Work");
});
