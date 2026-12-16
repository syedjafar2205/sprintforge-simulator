import { getDomainEntity } from "./expected-vault";
import type { PreferredProjectLanguage, RoleId } from "./types";

export interface GuidedBlankItem {
  id: string;
  label: string;
  hint: string;
  answerSnippet: string;
}

export interface GuidedBlankTemplateResult {
  templateCode: string;
  blanks: GuidedBlankItem[];
}

function toSnake(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function toPascal(input: string): string {
  const clean = input
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join("");
  return clean || "SprintFeature";
}

/**
 * Builds an optional beginner-friendly fill-in-the-blank starter template
 * with 1-2 explicit `____` placeholders and clickable clues tailored to the
 * active project, role, working day, and selected stack.
 */
export function buildGuidedBlankTemplate(params: {
  projectNumber: number;
  roleId: RoleId;
  trackName: string;
  workingDay: number;
  preferredLanguage?: PreferredProjectLanguage;
}): GuidedBlankTemplateResult {
  const {
    projectNumber,
    roleId,
    trackName,
    workingDay,
    preferredLanguage,
  } = params;

  const e = getDomainEntity(projectNumber, trackName);
  const colName = toSnake(e.field) || "qty";
  const safeFn = toSnake(e.table) || "records";
  const classPrefix = toPascal(e.shortName);
  const tag = `Project ${projectNumber} · Day ${workingDay} (${e.shortName})`;

  if (roleId === "auto_qa") {
    if (preferredLanguage === "python") {
      return {
        templateCode: [
          `# ${tag} · Python + Playwright QA`,
          `from playwright.sync_api import sync_playwright, expect`,
          ``,
          `def test_${safeFn}_error_alert():`,
          `    with sync_playwright() as p:`,
          `        browser = p.chromium.launch()`,
          `        page = browser.new_page()`,
          `        page.goto("https://staging.roleloop.in")`,
          `        # BLANK 1: Click the "${e.uiItem}" button`,
          `        page.get_by_role("button", name=____).click()`,
          `        # BLANK 2: Assert accessible alert banner for ${e.shortBad}`,
          `        expect(page.get_by_role(____)).to_be_visible()`,
          `        browser.close()`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Target Button Name",
            hint: `Pass the exact UI button label "${e.uiItem}".`,
            answerSnippet: `"${e.uiItem}"`,
          },
          {
            id: "blank-2",
            label: "Error Banner Role",
            hint: `Use ARIA role "alert" so Playwright verifies the error message is visible.`,
            answerSnippet: `"alert"`,
          },
        ],
      };
    }

    if (preferredLanguage === "java") {
      return {
        templateCode: [
          `// ${tag} · Java + Selenium QA`,
          `import org.openqa.selenium.By;`,
          `import org.openqa.selenium.WebDriver;`,
          `import org.testng.Assert;`,
          `import org.testng.annotations.Test;`,
          ``,
          `public class ${classPrefix}SeleniumTest {`,
          `  @Test`,
          `  public void testInvalidInputShowsAlert(WebDriver driver) {`,
          `    driver.get("https://staging.roleloop.in");`,
          `    driver.findElement(By.cssSelector("button")).click();`,
          `    String alertText = driver.findElement(By.cssSelector(/* BLANK 1: Selector for error alert */ ____)).getText();`,
          `    Assert.assertEquals(alertText.isEmpty(), /* BLANK 2: Expected isEmpty() when alert is visible */ ____);`,
          `  }`,
          `}`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Alert CSS Selector",
            hint: `Select the accessible error banner using "[role='alert']".`,
            answerSnippet: `"[role='alert']"`,
          },
          {
            id: "blank-2",
            label: "Expected Boolean",
            hint: `When an error alert is visible, alertText.isEmpty() must be false.`,
            answerSnippet: "false",
          },
        ],
      };
    }

    return {
      templateCode: [
        `// ${tag} · JS/TS + Playwright QA`,
        `async function runQaSpec() {`,
        `  const targetButton = /* BLANK 1: Click "${e.uiItem}" button label */ ____;`,
        `  const alertRole = /* BLANK 2: Assert visible ARIA role ("alert") */ ____;`,
        `  if (!targetButton || alertRole !== "alert") {`,
        `    throw new Error("Expected button label and [role='alert'] check");`,
        `  }`,
        `  console.log("PASS:", targetButton, "checked on ${e.endpoint} -> [role='" + alertRole + "'] visible");`,
        `}`,
        `// Playwright spec: test("${e.shortName}", async ({ page }) => { await expect(page.getByRole("alert")).toBeVisible(); });`,
        `void runQaSpec();`,
      ].join("\n"),
      blanks: [
        {
          id: "blank-1",
          label: "Target Button Name",
          hint: `Use the button label string "${e.uiItem}".`,
          answerSnippet: `"${e.uiItem}"`,
        },
        {
          id: "blank-2",
          label: "Error Alert Role",
          hint: `Use "alert" so the test verifies [role="alert"] is visible on ${e.shortBad}.`,
          answerSnippet: `"alert"`,
        },
      ],
    };
  }

  if (roleId === "backend") {
    if (preferredLanguage === "python") {
      return {
        templateCode: [
          `# ${tag} · Python FastAPI Backend`,
          `def validate_${safeFn}(${colName}: int) -> dict:`,
          `    # BLANK 1: Block 0 or negative ${colName} (${e.shortBad})`,
          `    if ____:`,
          `        return {"status": 400, "error": "Invalid ${colName}: blocked ${e.shortBad}"}`,
          `    # BLANK 2: Return HTTP 201 Created for ${e.table}`,
          `    return {"status": ____, "ok": True, "table": "${e.table}"}`,
          ``,
          `print("Valid:", validate_${safeFn}(2))`,
          `print("Invalid:", validate_${safeFn}(0))`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Input Guard Condition",
            hint: `Reject zero or negative input with ${colName} <= 0.`,
            answerSnippet: `${colName} <= 0`,
          },
          {
            id: "blank-2",
            label: "Success HTTP Status",
            hint: `Use HTTP 201 when a new record is created in ${e.table}.`,
            answerSnippet: "201",
          },
        ],
      };
    }

    if (preferredLanguage === "java") {
      return {
        templateCode: [
          `// ${tag} · Java Spring Boot Backend`,
          `@RestController`,
          `@RequestMapping("${e.endpoint}")`,
          `public class ${classPrefix}Controller {`,
          `  @PostMapping`,
          `  public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {`,
          `    int val = body != null && body.get("${e.field}") instanceof Number n ? n.intValue() : 0;`,
          `    if (/* BLANK 1: Reject 0 or negative input */ ____) {`,
          `      return ResponseEntity.status(400).body(Map.of("error", "Blocked ${e.shortBad}"));`,
          `    }`,
          `    return ResponseEntity.status(/* BLANK 2: Success HTTP 201 status */ ____).body(Map.of("ok", true, "table", "${e.table}"));`,
          `  }`,
          `}`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Input Guard Condition",
            hint: `Check val <= 0 before saving to ${e.table}.`,
            answerSnippet: "val <= 0",
          },
          {
            id: "blank-2",
            label: "Success HTTP Status",
            hint: `Return HTTP 201 when creation succeeds.`,
            answerSnippet: "201",
          },
        ],
      };
    }

    if (preferredLanguage === "sql") {
      return {
        templateCode: [
          `// ${tag} · Transactional Backend + SQL`,
          `export async function handleTransaction(input: { ${e.field}: number }) {`,
          `  if (/* BLANK 1: Reject missing or <= 0 input */ ____) {`,
          `    return { status: 400, error: "Blocked ${e.shortBad} before SQL insert" };`,
          `  }`,
          `  return { status: /* BLANK 2: Success status 201 */ ____, ok: true, table: "${e.table}" };`,
          `}`,
          `console.log(handleTransaction({ ${e.field}: 2 }));`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Transaction Input Guard",
            hint: `Check !input || input.${e.field} <= 0 before starting SQL.`,
            answerSnippet: `!input || input.${e.field} <= 0`,
          },
          {
            id: "blank-2",
            label: "Success Status Code",
            hint: `Return 201 when the transaction succeeds.`,
            answerSnippet: "201",
          },
        ],
      };
    }

    if (workingDay % 3 === 2) {
      return {
        templateCode: [
          `// ${tag} · JS/TS GET Handler`,
          `export async function GET(req: Request) {`,
          `  const url = new URL(req.url);`,
          `  const rawLimit = Number(url.searchParams.get("limit") ?? 10);`,
          `  const limit = /* BLANK 1: Clamp limit safely between 1 and 50 */ ____;`,
          `  return Response.json({ ok: true, limit, endpoint: "${e.endpoint}" }, { status: /* BLANK 2: HTTP 200 status */ ____ });`,
          `}`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Safe Limit Clamp",
            hint: `Use Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 10)).`,
            answerSnippet: "Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 10))",
          },
          {
            id: "blank-2",
            label: "HTTP OK Status",
            hint: `Use 200 for successful GET responses.`,
            answerSnippet: "200",
          },
        ],
      };
    }

    if (workingDay % 3 === 0) {
      return {
        templateCode: [
          `// ${tag} · JS/TS PATCH Handler`,
          `export async function PATCH(req: Request) {`,
          `  const { id } = await req.json();`,
          `  if (/* BLANK 1: Reject missing record id */ ____) {`,
          `    return Response.json({ error: "Missing record id" }, { status: 400 });`,
          `  }`,
          `  return Response.json({ ok: true, id, updated: true }, { status: /* BLANK 2: HTTP 200 status */ ____ });`,
          `}`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Missing ID Guard",
            hint: `Return 400 when !id is true.`,
            answerSnippet: "!id",
          },
          {
            id: "blank-2",
            label: "HTTP OK Status",
            hint: `Use 200 when the record updates cleanly.`,
            answerSnippet: "200",
          },
        ],
      };
    }

    return {
      templateCode: [
        `// ${tag} · JS/TS POST Handler`,
        `export async function POST(req: Request) {`,
        `  const body = await req.json();`,
        `  const val = Number(body?.${e.field} ?? body?.qty);`,
        `  if (/* BLANK 1: Reject missing body or val <= 0 */ ____) {`,
        `    return Response.json({ error: "Invalid ${e.field} (${e.shortBad})" }, { status: 400 });`,
        `  }`,
        `  return Response.json(`,
        `    { ok: true, table: "${e.table}" },`,
        `    { status: /* BLANK 2: HTTP 201 Created status */ ____ }`,
        `  );`,
        `}`,
      ].join("\n"),
      blanks: [
        {
          id: "blank-1",
          label: "Validation Guard",
          hint: `Check !body || !Number.isFinite(val) || val <= 0 before saving.`,
          answerSnippet: "!body || !Number.isFinite(val) || val <= 0",
        },
        {
          id: "blank-2",
          label: "Created HTTP Status",
          hint: `Use 201 when creating a new record in ${e.table}.`,
          answerSnippet: "201",
        },
      ],
    };
  }

  if (roleId === "frontend") {
    return {
      templateCode: [
        `// ${tag} · React TSX UI Component`,
        `export function ${classPrefix}Card({ loading, error }: { loading: boolean; error: string | null }) {`,
        `  return (`,
        `    <div>`,
        `      {error && <p /* BLANK 1: Accessible ARIA alert role */ ____>{error}</p>}`,
        `      <button type="button" /* BLANK 2: Disable button while loading */ ____>`,
        `        {loading ? "Saving..." : "${e.uiItem}"}`,
        `      </button>`,
        `    </div>`,
        `  );`,
        `}`,
      ].join("\n"),
      blanks: [
        {
          id: "blank-1",
          label: "Error Alert Role",
          hint: `Add role="alert" so screen readers and QA tests detect errors.`,
          answerSnippet: `role="alert"`,
        },
        {
          id: "blank-2",
          label: "Double-Click Guard",
          hint: `Add disabled={loading} to prevent accidental duplicate submits.`,
          answerSnippet: "disabled={loading}",
        },
      ],
    };
  }

  if (roleId === "data_eng") {
    if (preferredLanguage === "python") {
      return {
        templateCode: [
          `# ${tag} · Python + SQL Data Pipeline`,
          `SQL_TABLE = "CREATE TABLE IF NOT EXISTS ${e.table} (id TEXT PRIMARY KEY, ${colName} INT NOT NULL CHECK (${colName} > 0));"`,
          ``,
          `def validate_row(val: int) -> dict:`,
          `    # BLANK 1: Block 0 or negative ${colName} (${e.shortBad})`,
          `    if ____:`,
          `        return {"status": 400, "error": "Blocked ${e.shortBad}"}`,
          `    # BLANK 2: Return 201 when row is valid`,
          `    return {"status": ____, "ok": True, "${colName}": val}`,
          ``,
          `print(validate_row(2))`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Row Guard Condition",
            hint: `Reject invalid values with val <= 0 before inserting into ${e.table}.`,
            answerSnippet: "val <= 0",
          },
          {
            id: "blank-2",
            label: "Valid Status Code",
            hint: `Return 201 for accepted rows.`,
            answerSnippet: "201",
          },
        ],
      };
    }

    if (preferredLanguage === "java") {
      return {
        templateCode: [
          `// ${tag} · Java JDBC + PostgreSQL`,
          `String sql = "SELECT id, ${colName} FROM " + /* BLANK 1: Target table name */ ____ + " WHERE " + /* BLANK 2: Positive filter */ ____ + " LIMIT 25";`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Table Name",
            hint: `Query the "${e.table}" table.`,
            answerSnippet: `"${e.table}"`,
          },
          {
            id: "blank-2",
            label: "Positive Row Filter",
            hint: `Filter only positive values with "${colName} > 0".`,
            answerSnippet: `"${colName} > 0"`,
          },
        ],
      };
    }

    return {
      templateCode: [
        `-- ${tag} · PostgreSQL Schema & Query`,
        `CREATE TABLE IF NOT EXISTS ${e.table} (`,
        `  id TEXT PRIMARY KEY,`,
        `  user_id TEXT NOT NULL,`,
        `  -- BLANK 1: Enforce positive ${colName} with a CHECK constraint`,
        `  ${colName} INTEGER NOT NULL ____`,
        `);`,
        ``,
        `SELECT id, user_id, ${colName}`,
        `FROM ${e.table}`,
        `-- BLANK 2: Filter valid positive rows`,
        `WHERE ____`,
        `LIMIT 20;`,
      ].join("\n"),
      blanks: [
        {
          id: "blank-1",
          label: "CHECK Constraint",
          hint: `Add CHECK (${colName} > 0) so bad rows can never enter the table.`,
          answerSnippet: `CHECK (${colName} > 0)`,
        },
        {
          id: "blank-2",
          label: "WHERE Filter",
          hint: `Filter valid rows using ${colName} > 0.`,
          answerSnippet: `${colName} > 0`,
        },
      ],
    };
  }

  if (roleId === "devops") {
    const testCmd =
      preferredLanguage === "python"
        ? "ruff check . && pytest -q"
        : preferredLanguage === "java"
          ? "mvn test && mvn package"
          : "npm run lint && npm test && npm run build";
    return {
      templateCode: [
        `# ${tag} · CI/CD Verification Pipeline`,
        `jobs:`,
        `  verify_release:`,
        `    steps:`,
        `      # BLANK 1: Run lint, tests, and build gate`,
        `      - run: ____`,
        `      # BLANK 2: Probe staging healthcheck (200 OK)`,
        `      - run: ____`,
      ].join("\n"),
      blanks: [
        {
          id: "blank-1",
          label: "Build & Test Gate",
          hint: `Run "${testCmd}" before deploying.`,
          answerSnippet: testCmd,
        },
        {
          id: "blank-2",
          label: "Healthcheck Probe",
          hint: `Check staging health with "curl -f https://staging.roleloop.in/api/health".`,
          answerSnippet: "curl -f https://staging.roleloop.in/api/health",
        },
      ],
    };
  }

  // Non-coding / design / planning / manual QA roles
  switch (roleId) {
    case "ba":
      return {
        templateCode: [
          `Business Rules (${tag}):`,
          `- Normal Path: When user clicks [BLANK 1: Target UI trigger] ____, save once into ${e.table} and confirm on screen.`,
          `- Mistake Path: When user enters [BLANK 2: Invalid input case] ____, block calmly and explain how to fix it.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "UI Action Trigger",
            hint: `Name the main control: ${e.uiItem}.`,
            answerSnippet: e.uiItem,
          },
          {
            id: "blank-2",
            label: "Edge / Error Case",
            hint: `Call out the mistake condition: ${e.badValue}.`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "po":
      return {
        templateCode: [
          `User Story & Acceptance Criteria (${tag}):`,
          `- Given a signed-in user, When they click [BLANK 1: Primary button] ____ with valid data, Then ${e.endpoint} saves cleanly.`,
          `- Given [BLANK 2: Bad input case] ____, When they submit, Then show a friendly error and keep user data.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Primary Action",
            hint: `Reference "${e.uiItem}".`,
            answerSnippet: e.uiItem,
          },
          {
            id: "blank-2",
            label: "Negative Scenario",
            hint: `Cover "${e.badValue}".`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "manual_qa":
      return {
        templateCode: [
          `Manual QA Test Plan (${tag}):`,
          `1. Happy Path: Click [BLANK 1: Button under test] ____ -> Expected: ${e.endpoint} returns 200/201 and confirmation shows.`,
          `2. Negative Check: Enter [BLANK 2: Bad input] ____ -> Expected: Friendly alert shows, zero 500 crash, and 360px mobile fits cleanly.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Button Under Test",
            hint: `Test "${e.uiItem}".`,
            answerSnippet: e.uiItem,
          },
          {
            id: "blank-2",
            label: "Boundary / Bad Input",
            hint: `Try "${e.badValue}" and double-taps.`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "ui_ux":
      return {
        templateCode: [
          `UI/UX Mobile & Edge States (${tag}):`,
          `- Layout: Fit [BLANK 1: Primary button] ____ cleanly inside a 360px phone width with zero horizontal scroll.`,
          `- Edge States: Show Loading ("Saving..."), Empty state guidance, and a clear Error alert for [BLANK 2: Error case] ____.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Primary Control",
            hint: `Place "${e.uiItem}" cleanly inside a 360px card.`,
            answerSnippet: e.uiItem,
          },
          {
            id: "blank-2",
            label: "Error State Case",
            hint: `Explain how to recover from "${e.badValue}".`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "designer":
      return {
        templateCode: [
          `API Contract Spec (${tag}):`,
          `- Endpoint: POST [BLANK 1: API route path] ____`,
          `- Request JSON: { "${e.field}": 2 } -> Success 201 | Reject [BLANK 2: Invalid case] ____ with HTTP 400.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "API Route",
            hint: `Use the endpoint path "${e.endpoint}".`,
            answerSnippet: e.endpoint,
          },
          {
            id: "blank-2",
            label: "Rejected Input",
            hint: `Document rejection for "${e.badValue}".`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "security":
      return {
        templateCode: [
          `Security Review (${tag}):`,
          `1. Session Auth: Verify userId from signed HTTP-only cookie at [BLANK 1: Protected route] ____ (never trust URL params).`,
          `2. Data Guard: Use parameterized SQL on [BLANK 2: Database table] ____ and block ${e.badValue} with HTTP 400/429.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Protected Endpoint",
            hint: `Audit "${e.endpoint}".`,
            answerSnippet: e.endpoint,
          },
          {
            id: "blank-2",
            label: "Protected Table",
            hint: `Parameterize queries for "${e.table}".`,
            answerSnippet: e.table,
          },
        ],
      };
    case "scrum_master":
      return {
        templateCode: [
          `Daily Team Sync (${tag}):`,
          `- Unblock Plan: Share agreed JSON contract for [BLANK 1: Endpoint] ____ so Frontend & QA stay unblocked.`,
          `- Day ${workingDay} Goal: Verify [BLANK 2: Error edge case] ____ handling and close all blockers.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Shared Endpoint",
            hint: `Align on "${e.endpoint}".`,
            answerSnippet: e.endpoint,
          },
          {
            id: "blank-2",
            label: "Edge Guard Focus",
            hint: `Verify "${e.badValue}" handling.`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "test_lead":
      return {
        templateCode: [
          `QA Release Sign-Off (${tag}):`,
          `1. Verified happy path on [BLANK 1: API route] ____ and 360px mobile layout.`,
          `2. Verified automated regression blocks [BLANK 2: Bad input] ____ cleanly -> Approved for release.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Verified Endpoint",
            hint: `Confirm "${e.endpoint}" passed all checks.`,
            answerSnippet: e.endpoint,
          },
          {
            id: "blank-2",
            label: "Blocked Edge Case",
            hint: `Confirm "${e.badValue}" triggers safe alert.`,
            answerSnippet: e.badValue,
          },
        ],
      };
    case "prod_ops":
    default:
      return {
        templateCode: [
          `Production Ops Checklist (${tag}):`,
          `1. Healthcheck: Confirm GET /api/health returns 200 OK and [BLANK 1: Primary endpoint] ____ stays fast.`,
          `2. Incident Guard: Watch 5xx alerts for [BLANK 2: Bad input spikes] ____ and trigger instant rollback if errors rise.`,
        ].join("\n"),
        blanks: [
          {
            id: "blank-1",
            label: "Monitored Endpoint",
            hint: `Monitor "${e.endpoint}" latency and 200 OK rate.`,
            answerSnippet: e.endpoint,
          },
          {
            id: "blank-2",
            label: "Error Spike Trigger",
            hint: `Watch for failures from "${e.badValue}".`,
            answerSnippet: e.badValue,
          },
        ],
      };
  }
}
