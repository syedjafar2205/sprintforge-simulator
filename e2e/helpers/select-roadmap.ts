import { expect, type Page } from "@playwright/test";

/**
 * Completes RoleLoop's mandatory roadmap selection right after onboarding on /home
 * and waits for POST /api/tools/state to persist so reloads and gated routes stay unlocked.
 */
export async function selectRoadmapOnHome(page: Page): Promise<void> {
  const gateDialog = page.locator("[data-roadmap-gate-dismissible]");
  const gateVisible = await gateDialog
    .waitFor({ state: "visible", timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  if (!gateVisible) return;

  await gateDialog.getByRole("button", { name: /^Choose Roadmap$/i }).click();
  const picker = page.getByRole("dialog", { name: /Choose your learning roadmap/i });
  await expect(picker).toBeVisible();

  const saveRes = page.waitForResponse(
    (res) => res.url().includes("/api/tools/state") && res.request().method() === "POST"
  );
  await picker.getByRole("button", { name: /^Save Roadmap$/i }).click();
  const res = await saveRes;
  expect(res.ok(), `POST /api/tools/state failed with HTTP ${res.status()}`).toBe(true);
  await expect(picker).toHaveCount(0);
  await expect(gateDialog).toHaveCount(0);
}
