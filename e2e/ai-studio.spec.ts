import { test, expect, type Page } from "@playwright/test";
import { selectRoadmapOnHome } from "./helpers/select-roadmap";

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

const SAMPLE_BLUEPRINT_MD = `## Overview & Ideas
Assumptions: PostgreSQL 16+, Next.js App Router, integer paise currency.
- Problem: Reliable order checkout without double charges.
- Docs: [Postgres Docs](https://www.postgresql.org/docs/) and [Blocked XSS](javascript:alert(1)).

| Layer | Choice | Why We Chose It | Free-Tier Catch |
| --- | --- | --- | --- |
| DB | PostgreSQL 16+ | ACID transactions | Pool max 3 on free tier |

## Architecture Flow
\`\`\`text
[Client] -> [API Route] -> [PostgreSQL]
\`\`\`

## Database Schema & Indexes
\`\`\`sql -- db/001_orders.sql
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  idempotency_key TEXT UNIQUE NOT NULL
);
CREATE INDEX idx_orders_user ON orders (user_id);
\`\`\`

## API Endpoints & Validation
- \`POST /api/orders\` -> \`201\` Created / \`400\` / \`401\` / \`409\`

## Design & Folder Structure
\`\`\`text
app/
├── db/001_orders.sql
└── src/app/api/orders/route.ts
\`\`\`

## Step-by-Step Build Plan
1. Day 1: Apply SQL schema and constraints.

## Edge Cases & Security Checklist
- [ ] Reject duplicate idempotency_key with HTTP 409.
- [ ] Accuracy & Consistency Check: orders table columns match API contract.

## Starter Code
\`\`\`ts // src/app/api/orders/route.ts
export async function POST() {
  return new Response(JSON.stringify({ ok: true }), { status: 201 });
}
\`\`\``;

test("AI Studio (/ai-studio): mandatory key gate blocks invalid keys, unlocks on valid key, streams 8/8 blueprints & mobile zero overflow", async ({
  page,
}) => {
  test.setTimeout(120000);
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const ip = `198.51.105.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });

  // Register a fresh student
  const email = `studio_gate_${Date.now()}@testmail.in`;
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

  await page.getByLabel("Full Name").fill("Aarav Mehta");
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/home/);
  await selectRoadmapOnHome(page);

  // Navigate to AI Suite -> AI Studio via desktop sidebar (Prefr-style always-open sections)
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: /^AI Studio/i }).click();
  await page.waitForURL(/\/ai-studio/);

  // 1. Verify mandatory 1st-screen API Key Gate renders (including NVIDIA NIM card & setup guide; workspace hidden!)
  await expect(page.getByRole("heading", { name: "Unlock RoleLoop AI Studio" })).toBeVisible();
  await expect(page.getByRole("button", { name: /NVIDIA NIM/i })).toBeVisible();
  await expect(page.getByText(/How to get your Google Gemini key/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Open Google Gemini Key Page/i })).toBeVisible();
  await expect(page.getByRole("region", { name: "AI Studio conversation" })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Blueprint Artifact Inspector" })).toHaveCount(0);

  // Verify Gate Screen mobile fit before unlocking
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio key gate");
  await page.setViewportSize({ width: 1280, height: 800 });

  // 2. Submitting an INVALID key keeps AI Studio strictly locked
  await page.route("**/api/ai-key", async (route) => {
    const req = route.request();
    if (req.method() === "PUT") {
      const body = req.postDataJSON() as { apiKey?: string; testKey?: boolean };
      expect(body.testKey).toBe(true);
      if (body.apiKey?.includes("INVALID")) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            ok: false,
            code: "invalid_key",
            error: "Google Gemini rejected this API key (HTTP 400).",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          configured: true,
          provider: "gemini",
          maskedHint: "AIza••••9988",
          updatedAt: new Date().toISOString(),
          keys: [
            {
              id: "cred_demo_1",
              label: "Gemini #1",
              provider: "gemini",
              maskedHint: "AIza••••9988",
              updatedAt: new Date().toISOString(),
              isPrimary: true,
              quota: {
                remainingPct: 14,
                trackingMode: "live_headers",
                status: "low",
                requestsUsedToday: 86,
                tokensUsedToday: 12000,
                resetLabel: "Resets in 12m",
                detailLabel: "Live: 14/100 req left",
              },
            },
            {
              id: "cred_demo_2",
              label: "Gemini #2 Backup",
              provider: "gemini",
              maskedHint: "AIza••••4455",
              updatedAt: new Date().toISOString(),
              isPrimary: false,
              quota: {
                remainingPct: 98,
                trackingMode: "observed_daily",
                status: "healthy",
                requestsUsedToday: 5,
                tokensUsedToday: 1800,
                detailLabel: "~Est. 98% left today (250 req/day ref)",
              },
            },
          ],
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.locator("#ai-studio-gate-key").fill("AIzaINVALID_TEST_KEY_0000");
  await page.getByRole("button", { name: /Verify & Unlock AI Studio/i }).click();
  await expect(
    page.getByRole("region", { name: "Connect personal API key" }).getByRole("alert")
  ).toContainText(/rejected this API key/i);
  await expect(page.getByRole("region", { name: "AI Studio conversation" })).toHaveCount(0);

  // 3. Mock SSE stream on /api/ai-architect once unlocked with a VALID key
  await page.route("**/api/ai-architect", async (route) => {
    const sseBody = [
      `data: ${JSON.stringify({ type: "meta", aiSource: "personal_key", provider: "gemini", hasPersonalKey: true, canUseSharedHybrid: false })}\n\n`,
      `data: ${JSON.stringify({ type: "delta", text: SAMPLE_BLUEPRINT_MD })}\n\n`,
      `data: ${JSON.stringify({ type: "done", aiSource: "personal_key", provider: "gemini", model: "gemini-2.5-flash", hasPersonalKey: true, canUseSharedHybrid: false })}\n\n`,
    ].join("");
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream; charset=utf-8",
      body: sseBody,
    });
  });

  // 4. Submitting a VALID key immediately unlocks full AI Studio workspace
  await page.locator("#ai-studio-gate-key").fill("AIzaVALID_DEMO_KEY_12349988");
  await page.getByRole("button", { name: /Verify & Unlock AI Studio/i }).click();
  await expect(page.getByRole("heading", { name: "RoleLoop AI Studio" })).toBeVisible();
  await expect(page.getByText("Eco · Low Quota")).toBeVisible();
  // Low-quota banner appears cleanly at <= 20%
  await expect(page.getByRole("status").filter({ hasText: /is low \(14% left\)/i })).toBeVisible();
  // Sub-header stays decluttered (no duplicate Manage Key pill inside studio header)
  await expect(page.locator("header").filter({ hasText: "RoleLoop AI Studio" }).getByRole("button", { name: /Manage Keys/i })).toHaveCount(0);

  // Verify all 5 token-saver / reasoning tiers switch cleanly
  const tierSelect = page.getByLabel("Reasoning tier");
  await tierSelect.selectOption("eco");
  await expect(page.getByText("Eco · Low Quota")).toBeVisible();
  await tierSelect.selectOption("oneshot");
  await expect(page.getByText("1-Shot Bundle")).toBeVisible();
  await tierSelect.selectOption("code_only");
  await expect(page.getByText("Code Only")).toBeVisible();
  await tierSelect.selectOption("fast");
  await expect(page.getByText("Fast Mode")).toBeVisible();
  await tierSelect.selectOption("architect");
  await expect(page.getByText("Deep Think · 0.15")).toBeVisible();

  // Verify dedicated side-panel toggles start collapsed (full middle canvas by default)
  await expect(page.getByRole("button", { name: /^Hide side menus$/i })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Blueprint Artifact Inspector" })).toBeHidden();
  await page.getByRole("button", { name: /^Show Blueprint panel$/i }).click();
  await expect(page.getByRole("complementary", { name: "Blueprint Artifact Inspector" })).toBeVisible();
  await page.getByRole("button", { name: /^Hide Blueprint panel$/i }).click();
  await expect(page.getByRole("complementary", { name: "Blueprint Artifact Inspector" })).toBeHidden();
  await page.getByRole("button", { name: /^Show Blueprint panel$/i }).click();
  await expect(page.getByRole("complementary", { name: "Blueprint Artifact Inspector" })).toBeVisible();

  // 5. Pick Architecture category -> click suggestion -> send -> verify Blueprint Artifact tabs, safe links & blocked XSS link
  await page.getByRole("group", { name: "Category" }).getByRole("button", { name: /^Architecture$/i }).click();
  await page.getByRole("button", { name: /Design system architecture/i }).click();
  await page.getByRole("button", { name: /Send message/i }).click();
  const artifactPane = page.getByRole("complementary", { name: "Blueprint Artifact Inspector" });
  await expect(artifactPane.getByText("8/8 sections")).toBeVisible({ timeout: 15000 });
  const chatRegion = page.getByRole("region", { name: "AI Studio conversation" });
  await expect(chatRegion.getByRole("link", { name: /Postgres Docs/i })).toHaveAttribute(
    "href",
    "https://www.postgresql.org/docs/"
  );
  await expect(chatRegion.getByRole("link", { name: /Blocked XSS/i })).toHaveCount(0);
  await expect(chatRegion.getByText("Blocked XSS")).toBeVisible();

  await artifactPane.getByRole("tab", { name: /Schema & APIs/i }).click();
  await expect(artifactPane.getByRole("heading", { name: "Database Schema & Indexes" })).toBeVisible();
  await artifactPane.getByRole("tab", { name: /Code Files/i }).click();
  await expect(artifactPane.getByRole("button", { name: /Copy File/i })).toBeVisible();

  // 6. Verify 360x800 & 375x812 mobile viewports (including Key Ring modal) have zero horizontal overflow
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio chat");

  // Open Key Ring modal on mobile via unified Account menu
  await page.locator("header").getByRole("button", { name: /Account menu/i }).click();
  await page.getByRole("menuitem", { name: /My AI Key/i }).click();
  await expect(page.getByRole("dialog", { name: "My Personal AI API Key" })).toBeVisible();
  await page.waitForTimeout(200);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio key ring modal");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "My Personal AI API Key" })).toHaveCount(0);

  await page.locator("header").filter({ hasText: "RoleLoop AI Studio" }).getByRole("button", { name: /^Blueprint Artifact/i }).click();
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "360x800 /ai-studio artifact");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(250);
  await assertZeroHorizontalOverflow(page, "375x812 /ai-studio artifact");

  expect(pageErrors).toEqual([]);
});
