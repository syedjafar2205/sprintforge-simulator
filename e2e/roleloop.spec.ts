// Playwright E2E smoke & authenticated regression test suite
import { test, expect } from "@playwright/test";

test("RoleLoop landing, branding icons & recruiter JD ranker render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("RoleLoop");
  await expect(page.locator("body")).toContainText("Real Company Workflow. Zero Toy Clones.");
  await expect(page.locator("body")).toContainText("Simple Student-Friendly Pricing");
  await expect(page.locator("body")).toContainText("₹300");
  await expect(page.locator("body")).toContainText("199");

  await page.goto("/pricing");
  await expect(page.locator("body")).toContainText("5-Day Free Access");
  await expect(page.locator("body")).toContainText("Unlock Everything for ₹199/mo");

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
  await expect(page.locator("body")).toContainText("Verified Work Portfolio");
  await expect(page.locator("body")).toContainText("ATS Job Description Proof Matcher");

  await page.goto("/portfolio/priya_strict");
  await expect(page.locator("body")).not.toContainText("Saturday Off");
  await expect(page.locator("body")).not.toContainText("Sunday Off");

  // Protected /flow route must reject unauthenticated access cleanly
  await page.goto("/flow");
  await expect(page).toHaveURL(/\?login=required/);
});

test("Authenticated demo flow passes across Lobby, Workspace, Flow, Tools, Learn, Playground & Mobile 375px", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByRole("button", { name: /Try Interactive Demo/i }).click();

  // Wrong demo password must be rejected without revealing the real password
  const demoPassInput = page.locator("#demo-access-password");
  await demoPassInput.fill("WrongPass");
  await page.getByRole("button", { name: /Demo 2/i }).click();
  await expect(page.locator("body")).toContainText(/Invalid demo access password/i);
  await expect(page.locator("body")).not.toContainText("Demo1234");

  // Correct Demo1234 password unlocks Interactive Demo and routes to Lobby (/) first
  await demoPassInput.fill("Demo1234");
  await page.getByRole("button", { name: /Demo 2/i }).click();
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await page.getByRole("link", { name: /Open My Role Workspace/i }).first().click();
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("body")).toContainText("Daily Work");
  await expect(page.locator("aside")).toContainText("MY WORK & REPORTS");
  await expect(page.locator("aside")).toContainText("LEARN & BUILD LABS");

  // 14-Day Sprint Calendar: unlocked days selectable & switch view cleanly
  const d1Btn = page.getByRole("button", { name: "D1", exact: true });
  const d2Btn = page.getByRole("button", { name: "D2", exact: true });
  await expect(d1Btn).toBeEnabled();
  if (await d2Btn.isDisabled()) {
    await page.getByRole("button", { name: /Demo: Next Day/i }).click();
  }
  await expect(d2Btn).toBeEnabled();
  await d1Btn.click();
  await expect(page.locator("body")).toContainText("Calendar Day 1 / 14");
  await expect(page.locator("body")).toContainText(/Live Preview · S\d+ · Day 1/i);
  await d2Btn.click();
  await expect(page.locator("body")).toContainText("Calendar Day 2 / 14");
  await expect(page.locator("body")).toContainText(/Live Preview · S\d+ · Day 2/i);

  // Clean workspace task structure: side-by-side preview + 4 bullets next to solution editor
  await expect(page.locator("body")).toContainText("What You Need to Do");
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

  // Evaluation gate: fail without % score + Expected Result Guide popup with Copy button
  await page.getByRole("button", { name: /^Submit Work$/i }).click();
  await expect(page.locator("body")).toContainText("Expected Result Not Matching");
  await expect(page.locator("body")).not.toContainText("Not Matched With Expected Result (");
  await page.getByRole("button", { name: /^See Expected Result$/i }).click();
  const expectedDialog = page.getByRole("dialog", { name: /Expected Result Reference/i });
  await expect(expectedDialog).toBeVisible();
  await expect(page.getByRole("button", { name: /Copy Expected Result/i })).toBeVisible();
  const expectedResultText = await expectedDialog.locator("pre").innerText();
  expect(expectedResultText.trim().length).toBeGreaterThan(25);
  await expectedDialog.getByRole("button", { name: /^Close$/i }).click();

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

  // Quality & Process Gate Tab + Process Tracking (while still on /workspace)
  await page.getByRole("button", { name: /2\. Quality & Process/i }).click();
  await expect(page.locator("body")).toContainText("End-to-End Engineering Lifecycle");
  await expect(page.locator("body")).toContainText("Maintainability");
  await page.getByRole("button", { name: /^1\. Daily Work$/i }).click();
  await expect(page.locator("body")).toContainText(/Code Input & Runner|RoleLoop VS Code Studio/i);

  // Flow visual blueprint
  await page.goto("/flow");
  await expect(page.locator("body")).toContainText("Visual SDLC Architecture Blueprint");

  // Tools + GitHub Git & Merge Lab
  await page.goto("/tools?tool=github");
  await expect(page.locator("body")).toContainText("Files changed");
  await page.getByRole("button", { name: /Git & Merge Lab/i }).click();
  await expect(page.locator("body")).toContainText("Interactive Git Branching");

  // Visual Learning Hub applied tracks render "Select Tech to Learn", animated SVG nodes + beginner explanations cleanly
  await page.goto("/learn?track=backend");
  await expect(page.locator("body")).toContainText("Select Tech to Learn");
  await expect(page.locator("body")).toContainText("Simple Idea");
  await expect(page.locator("body")).toContainText("Beginner Plain-English Words");
  for (const rx of [/^HTML & CSS/i, /^Backend APIs/i, /^JS & React/i, /^Git & GitHub/i, /^QA & Security/i, /^DevOps/i, /^ML\b/i, /^LLMs\b/i]) {
    await page.getByRole("button", { name: rx }).click();
    await expect(page.locator(".pipe-node").first()).toBeVisible();
  }

  // Coding Exam supports Java alongside JS, Py & SQL cleanly
  await page.goto("/playground");
  await page.getByRole("button", { name: /Coding Exam/i }).click();
  await expect(page.getByRole("button", { name: "Java", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Java", exact: true }).click();
  await expect(page.locator("body")).toContainText("Two-Sum Order Pairs (Java)");
  await page.getByRole("button", { name: /Submit Exam Solution/i }).click();
  await expect(page.locator("body")).not.toContainText("Internal Error");

  // VS Code Templates Hub (13 Templates + real mingo MongoDB WASM/JS pipeline execution)
  await page.goto("/templates");
  await expect(page.locator("body")).toContainText("13 Instant Project Templates");
  await page.getByRole("button", { name: /Launch MongoDB NoSQL Sandbox/i }).click();
  await page.getByRole("button", { name: /Run Pipeline/i }).click();
  await expect(page.locator("body")).toContainText("Electronics");
  await expect(page.locator("body")).toContainText("7498");

  // Responsive overflow & Dark/Light check across Tablet (768px) and Mobile (375px)
  for (const vp of [
    { width: 768, height: 1024 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(vp);
    for (const route of ["/workspace", "/workspace?tab=quality", "/templates", "/flow", "/tools?tool=github", "/learn", "/playground"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    }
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

  // Student Login lands in Lobby (/), then opens My Role Workspace
  await expect(page.getByRole("link", { name: /Open My Role Workspace/i }).first()).toBeVisible();
  await page.getByRole("link", { name: /Open My Role Workspace/i }).first().click();
  await page.waitForURL(/\/workspace/);
  await expect(page.locator("body")).toContainText("Daily Work");
  await expect(page.locator("aside")).toContainText("MY WORK & REPORTS");
  await expect(page.locator("aside")).toContainText("LEARN & BUILD LABS");

  // Brand-new student has D1 enabled, D2/D3 strictly locked, and Expected Result submission passes!
  await expect(page.getByRole("button", { name: "D1", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "D2", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "D3", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: /^See Expected Result$/i }).click();
  const freshExpectedDialog = page.getByRole("dialog", { name: /Expected Result Reference/i });
  const freshExpectedText = await freshExpectedDialog.locator("pre").innerText();
  await freshExpectedDialog.getByRole("button", { name: /^Close$/i }).click();
  await page.locator("#daily-notes").fill(freshExpectedText);
  await page.getByRole("button", { name: /^Submit Work$/i }).click();
  await expect(page.locator("body")).toContainText(/COMPLETED TODAY/i);
  await expect(page.locator("body")).toContainText(/1\/10 done/i);

  // Free Starter (5-Day Free Access) gates Visual Learning Hub, Coding Exams & Multi-File Templates Hub to Pro while keeping Browser IDE free!
  await page.goto("/templates");
  await expect(page.locator("body")).toContainText("RoleLoop Pro Feature");
  await page.goto("/learn");
  await expect(page.locator("body")).toContainText("RoleLoop Pro Feature");
  await expect(page.locator("body")).toContainText(/199\/mo/i);

  await page.goto("/playground");
  await page.getByRole("button", { name: /Coding Exam/i }).click();
  await expect(page.locator("body")).toContainText("RoleLoop Pro Feature");
  await page.getByRole("button", { name: /Use Free Browser IDE Consoles/i }).click();
  await expect(page.locator("body")).toContainText(/Run (Python 3\.12|JavaScript \/ TypeScript|Java 17)/i);

  await page.goto("/pricing");
  await expect(page.locator("body")).toContainText(/Free Trial/i);
  await page.getByRole("button", { name: /Unlock Everything for ₹199\/mo/i }).click();
  await page.getByLabel(/UPI Transaction Ref/i).fill("UPI_E2E_199_TEST");
  await page.getByRole("button", { name: /Submit ₹199\/mo Activation Request/i }).click();
  await expect(page.locator("body")).toContainText("Pro Activation Request Submitted!");
  await page.getByRole("button", { name: /^Done$/i }).click();
  await page.getByRole("link", { name: /Open Workspace/i }).click();
  await page.waitForURL(/\/workspace/);

  // Sign out & verify unauthenticated access is rejected cleanly
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\?login=required/);
});
