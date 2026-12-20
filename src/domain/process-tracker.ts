import { AI_LIVE_LAB_SPECS, isAiLiveLabProject } from "./ai-live-labs";
import { buildExpectedResultExample, getDomainEntity } from "./expected-vault";
import type {
  PreferredProjectLanguage,
  ProcessAuditEntry,
  ProcessStageId,
  ProcessStageState,
  ProjectRepoFile,
  QualityGateReport,
  RoleId,
} from "./types";

function pascalCase(slug: string): string {
  return slug
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join("");
}

export function getProjectWorkspaceFiles(params: {
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  projectSlug: string;
  projectName: string;
  preferredLanguage?: PreferredProjectLanguage;
  savedFiles?: ProjectRepoFile[];
}): ProjectRepoFile[] {
  const {
    projectNumber,
    sprintNumber,
    roleId,
    projectSlug,
    projectName,
    preferredLanguage,
    savedFiles,
  } = params;
  const safeSlug = projectSlug.replace(/[^a-zA-Z0-9_-]/g, "_") || "sprint_app";
  const compName = pascalCase(safeSlug) || "SprintFeature";
  const entity = getDomainEntity(projectNumber, projectName);

  const aiSpec = isAiLiveLabProject(projectNumber)
    ? AI_LIVE_LAB_SPECS[projectNumber]
    : undefined;

  const starter: ProjectRepoFile[] = [
    {
      path: "README.md",
      folder: "root",
      language: "md",
      content: `# Project #${projectNumber} · ${projectName}\n\n- **Active Sprint:** Sprint ${sprintNumber} / 5\n- **Current Role:** \`${roleId}\`\n- **SDLC Workflow:** Ticket -> Coding -> Quality Gate -> Unit Tests & PR -> Verified Delivery\n\n## Quality Gate Standards\n- **Security:** 0 Open Issues (no SQL string concatenation, no hardcoded secrets, parameterized queries)\n- **Reliability:** 0 Critical Bugs (handle JSON.parse & async fetch failures cleanly)\n- **Coverage:** Run unit tests inside the editor terminal to verify happy path and edge cases.\n`,
    },
    {
      path: `frontend/${compName}Card.tsx`,
      folder: "frontend",
      language: "tsx",
      content: `import React, { useState } from "react";\n\nexport interface ${compName}Props {\n  title: string;\n  stock: number;\n  priceInr?: number;\n}\n\nexport function ${compName}Card({ title, stock, priceInr = 2499 }: ${compName}Props) {\n  const [added, setAdded] = useState(false);\n\n  if (stock <= 0) {\n    return (\n      <div role="status" className="badge-error">\n        Out of Stock — Restocking Soon\n      </div>\n    );\n  }\n\n  return (\n    <div className="card">\n      <h3>{title}</h3>\n      <p>₹{priceInr} · {stock} available</p>\n      <button type="button" onClick={() => setAdded(true)}>\n        {added ? "Saved ✓" : "Save Deliverable"}\n      </button>\n    </div>\n  );\n}\n`,
    },
    {
      path: `frontend/${safeSlug}_preview.html`,
      folder: "frontend",
      language: "html",
      content: `<div class="card">\n  <span class="badge-ok">Project #${projectNumber} · Sprint ${sprintNumber}</span>\n  <h3 style="margin:10px 0 6px">${projectName}</h3>\n  <p style="font-size:13px;margin:0 0 12px">Edit HTML/CSS or React components and watch Simple Browser update live.</p>\n  <button type="button" onclick="this.textContent='Verified in Browser ✓'">Verify UI Flow</button>\n</div>\n`,
    },
    {
      path: `backend/${safeSlug}_route.ts`,
      folder: "backend",
      language: "ts",
      content: aiSpec
        ? aiSpec.starterTypeScript
        : `export async function POST(req: Request) {\n  const body = await req.json().catch(() => null);\n  const itemId = body ? (body.itemId ?? body.id) : null;\n  if (!body || !itemId || Number(body.qty) <= 0) {\n    return Response.json(\n      { error: "Invalid itemId or quantity must be > 0" },\n      { status: 400 }\n    );\n  }\n\n  return Response.json(\n    {\n      ok: true,\n      project: ${projectNumber},\n      sprint: ${sprintNumber},\n      itemId: String(itemId),\n      qty: Number(body.qty),\n    },\n    { status: 201 }\n  );\n}\n`,
    },
    ...(preferredLanguage === "python"
      ? [
          {
            path: `backend/${safeSlug}_router.py`,
            folder: "backend",
            language: "python" as const,
            content: `# Project #${projectNumber} · ${entity.shortName} (Python FastAPI Handler)\nfrom fastapi import APIRouter, HTTPException\nfrom pydantic import BaseModel\n\nrouter = APIRouter()\n\nclass Payload(BaseModel):\n    ${entity.field}: int\n\n@router.post("${entity.endpoint}", status_code=201)\ndef create_record(payload: Payload):\n    if payload.${entity.field} <= 0:\n        raise HTTPException(status_code=400, detail="Invalid ${entity.field}: blocked ${entity.shortBad}")\n    return {"ok": True, "table": "${entity.table}", "sprint": ${sprintNumber}}\n`,
          },
        ]
      : []),
    ...(preferredLanguage === "java"
      ? [
          {
            path: `backend/${compName}Controller.java`,
            folder: "backend",
            language: "java" as const,
            content: `// Project #${projectNumber} · ${entity.shortName} (Java Spring Boot Controller)\n@RestController\n@RequestMapping("${entity.endpoint}")\npublic class ${compName}Controller {\n  @PostMapping\n  public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {\n    int val = body != null && body.get("${entity.field}") instanceof Number n ? n.intValue() : 0;\n    if (val <= 0) {\n      return ResponseEntity.status(400).body(Map.of("error", "Invalid ${entity.field} (blocked ${entity.shortBad})"));\n    }\n    return ResponseEntity.status(201).body(Map.of("ok", true, "table", "${entity.table}", "sprint", ${sprintNumber}));\n  }\n}\n`,
          },
        ]
      : []),
    {
      path: `devops/${safeSlug}_ci.ts`,
      folder: "devops",
      language: "ts",
      content: `// Deployment & Healthcheck Pipeline for Project #${projectNumber} (${projectName})\nconst pipelineConfig = [\n  "jobs:",\n  "steps: build, test, run: npm test",\n  "healthcheck: GET /api/health -> 200 OK",\n  "rollback: auto-revert if 5xx error spike > 1%",\n].join("\\n");\n\nfunction verifyDeployReady(statusCode: number) {\n  if (statusCode !== 200) {\n    return { ok: false, action: "rollback triggered", status: statusCode };\n  }\n  return { ok: true, action: "traffic shifted 100%", health: "200 OK" };\n}\n\nconsole.log("Pipeline Ready:", pipelineConfig.includes("jobs:") && pipelineConfig.includes("healthcheck:"));\nconsole.log("Health Probe ->", verifyDeployReady(200));\nconsole.log("Failure Rollback ->", verifyDeployReady(503));\n`,
    },
    ...(aiSpec
      ? [
          {
            path: `ai_lab/${safeSlug}_${aiSpec.code.toLowerCase()}.py`,
            folder: "backend",
            language: "python" as const,
            content: aiSpec.starterPython,
          },
        ]
      : []),
    {
      path: `db/001_${safeSlug}.sql`,
      folder: "db",
      language: "sql",
      content: `-- Sprint ${sprintNumber} Schema for Project #${projectNumber}\nCREATE TABLE IF NOT EXISTS ${entity.table} (\n  id TEXT PRIMARY KEY,\n  title TEXT NOT NULL,\n  ${entity.field} INT NOT NULL CHECK (${entity.field} >= 0),\n  price_paise INT NOT NULL CHECK (price_paise >= 0)\n);\n\nCREATE INDEX IF NOT EXISTS idx_${entity.table}_${entity.field} ON ${entity.table}(${entity.field});\n\nSELECT id, title, ${entity.field}, price_paise FROM ${entity.table} WHERE ${entity.field} >= 0 LIMIT 10;\n`,
    },
    ...(preferredLanguage === "python"
      ? [
          {
            path: `db/${safeSlug}_pipeline.py`,
            folder: "db",
            language: "python" as const,
            content: `# Project #${projectNumber} · Python Pipeline for ${entity.table}\ndef ingest_row(row_id: str, val: int):\n    if val <= 0:\n        raise ValueError("Blocked ${entity.shortBad} before SQL insert")\n    return {"ok": True, "table": "${entity.table}", "id": row_id}\n`,
          },
        ]
      : []),
    ...(preferredLanguage === "java"
      ? [
          {
            path: `db/${compName}Pipeline.java`,
            folder: "db",
            language: "java" as const,
            content: `// Project #${projectNumber} · Java JDBC Pipeline for ${entity.table}\npublic class ${compName}Pipeline {\n  public static boolean isValid(int val) { return val > 0; }\n}\n`,
          },
        ]
      : []),
    ...(preferredLanguage === "python"
      ? [
          {
            path: `tests/${safeSlug}_playwright_test.py`,
            folder: "tests",
            language: "python" as const,
            content: `# Project #${projectNumber} · ${entity.shortName} (Python + Playwright + pytest)\nimport pytest\nfrom playwright.sync_api import expect\n\n@pytest.mark.e2e\ndef test_${entity.table}_rejects_invalid_and_shows_alert(page):\n    page.goto("http://localhost:3000")\n    page.get_by_role("button", name="${entity.uiItem}").click()\n    expect(page.get_by_role("alert")).to_be_visible()\n`,
          },
        ]
      : []),
    ...(preferredLanguage === "java"
      ? [
          {
            path: `tests/${compName}SeleniumTest.java`,
            folder: "tests",
            language: "java" as const,
            content: `// Project #${projectNumber} · ${entity.shortName} (Java + Selenium + TestNG)\nimport java.time.Duration;\nimport org.openqa.selenium.By;\nimport org.openqa.selenium.WebDriver;\nimport org.openqa.selenium.WebElement;\nimport org.openqa.selenium.support.ui.ExpectedConditions;\nimport org.openqa.selenium.support.ui.WebDriverWait;\nimport org.testng.Assert;\nimport org.testng.annotations.Test;\n\npublic class ${compName}SeleniumTest {\n  private WebDriver driver;\n\n  @Test\n  public void testShowsAlertOnInvalidInput() {\n    driver.get("http://localhost:3000");\n    WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(5));\n    WebElement alert = wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector("[role='alert']")));\n    Assert.assertTrue(alert.isDisplayed(), "Expected visible [role='alert'] for ${entity.uiItem}");\n  }\n}\n`,
          },
        ]
      : []),
    {
      path: `tests/${safeSlug}.test.ts`,
      folder: "tests",
      language: "ts",
      content: `const test = (name: string, fn: () => void) => {\n  fn();\n  console.log("PASS:", name);\n};\nconst expect = (actual: unknown) => ({\n  toBe: (expected: unknown) => {\n    if (actual !== expected) throw new Error(\`Expected \${expected} but got \${actual}\`);\n  },\n});\n\nconst validateOrder = (qty: number, isAuthenticated: boolean) => {\n  if (!isAuthenticated) return 401;\n  if (qty <= 0) return 400;\n  return 201;\n};\n\ntest("Happy path creates resource with 201", () => {\n  expect(validateOrder(2, true)).toBe(201);\n});\ntest("Negative / zero guard rejects with 400 error", () => {\n  expect(validateOrder(0, true)).toBe(400);\n});\n`,
    },
    {
      path: "package.json",
      folder: "root",
      language: "json",
      content: JSON.stringify(
        {
          name: `roleloop-project-${projectNumber}-${safeSlug}`,
          version: `1.${sprintNumber}.0`,
          private: true,
          scripts: {
            dev: "next dev",
            test: "vitest run",
            lint: "eslint src",
          },
          devDependencies: {
            eslint: "^9.0.0",
            vitest: "^3.0.0",
          },
        },
        null,
        2
      ),
    },
    {
      path: ".devcontainer/devcontainer.json",
      folder: ".devcontainer",
      language: "json",
      content: JSON.stringify(
        {
          name: `RoleLoop Project #${projectNumber} (${projectName})`,
          image: "mcr.microsoft.com/devcontainers/typescript-node:20",
          customizations: {
            vscode: {
              extensions: [
                "dbaeumer.vscode-eslint",
                "SonarSource.sonarlint-vscode",
              ],
            },
          },
          forwardPorts: [3000],
          postCreateCommand: "npm install",
        },
        null,
        2
      ),
    },
  ];

  if (!savedFiles || savedFiles.length === 0) {
    return starter;
  }

  const savedByPath = new Map(savedFiles.map((f) => [f.path, f]));
  const merged = starter.map((file) => savedByPath.get(file.path) ?? file);
  const starterPaths = new Set(starter.map((f) => f.path));
  for (const extra of savedFiles) {
    if (!starterPaths.has(extra.path)) {
      merged.push(extra);
    }
  }
  return merged;
}

export function isCodingRoleId(roleId: RoleId): boolean {
  return (
    roleId === "frontend" ||
    roleId === "backend" ||
    roleId === "data_eng" ||
    roleId === "auto_qa" ||
    roleId === "devops"
  );
}

export function getDefaultRoleRepoFileIndex(
  files: ProjectRepoFile[],
  roleId: RoleId,
  preferredLanguage?: PreferredProjectLanguage
): number {
  if (preferredLanguage === "python") {
    const pyIdx = files.findIndex((f) => {
      if (roleId === "data_eng") return f.path.startsWith("db/") && f.language === "python";
      if (roleId === "auto_qa" || roleId === "manual_qa") {
        return f.path.startsWith("tests/") && f.language === "python";
      }
      if (roleId === "backend") {
        return (
          (f.path.startsWith("backend/") ||
            f.path.startsWith("services/") ||
            f.path.startsWith("ai_lab/")) &&
          f.language === "python"
        );
      }
      return false;
    });
    if (pyIdx >= 0) return pyIdx;
  }

  if (preferredLanguage === "java") {
    const javaIdx = files.findIndex((f) => {
      if (roleId === "data_eng") return f.path.startsWith("db/") && f.language === "java";
      if (roleId === "auto_qa" || roleId === "manual_qa") {
        return f.path.startsWith("tests/") && f.language === "java";
      }
      if (roleId === "backend") {
        return f.path.startsWith("backend/") && f.language === "java";
      }
      return false;
    });
    if (javaIdx >= 0) return javaIdx;
  }

  const preferredIdx = files.findIndex((f) => {
    if (roleId === "data_eng") return f.path.startsWith("db/") && f.language === "sql";
    if (roleId === "frontend" || roleId === "ui_ux") {
      return f.path.startsWith("frontend/") && f.language === "tsx";
    }
    if (roleId === "auto_qa" || roleId === "manual_qa") {
      return f.path.startsWith("tests/") && f.language === "ts";
    }
    if (roleId === "devops") {
      return f.path.startsWith("devops/");
    }
    return (
      (f.path.startsWith("backend/") && f.language === "ts") ||
      f.path.startsWith("src/") ||
      (f.path.startsWith("ai_lab/") && f.language === "ts")
    );
  });
  if (preferredIdx >= 0) return preferredIdx;
  const fallbackIdx = files.findIndex((f) =>
    roleId === "data_eng"
      ? f.path.startsWith("db/")
      : roleId === "auto_qa" || roleId === "manual_qa"
        ? f.path.startsWith("tests/")
        : f.path.startsWith("backend/") || f.path.startsWith("src/") || f.path.startsWith("ai_lab/")
  );
  return fallbackIdx >= 0 ? fallbackIdx : 0;
}

export interface RoleTaskReferenceInfo {
  filePath: string;
  language: string;
  referenceCode: string;
  expectedOutput: string;
}

export function getProjectRoleReference(params: {
  projectNumber: number;
  sprintNumber: number;
  roleId: RoleId;
  projectSlug: string;
  projectName: string;
  taskTitle: string;
  roleName: string;
  isCodingRole: boolean;
  preferredLanguage?: PreferredProjectLanguage;
  workingDay?: number;
}): RoleTaskReferenceInfo {
  const {
    projectNumber,
    sprintNumber,
    roleId,
    projectSlug,
    projectName,
    taskTitle,
    roleName,
    isCodingRole,
    preferredLanguage,
    workingDay = 1,
  } = params;

  const safeSlug = projectSlug.replace(/[^a-zA-Z0-9_-]/g, "_") || "sprint_app";
  const compName = pascalCase(safeSlug) || "SprintFeature";
  const e = getDomainEntity(projectNumber, projectName);
  const cleanFocus = taskTitle.replace(/^Day \d+:\s*/i, "").trim() || taskTitle;
  const referenceCode = buildExpectedResultExample(
    projectNumber,
    roleId,
    cleanFocus,
    projectName,
    sprintNumber,
    workingDay,
    preferredLanguage
  );

  if (!isCodingRole) {
    return {
      filePath: `${safeSlug}_${roleId}_deliverable.md`,
      language: "md",
      referenceCode,
      expectedOutput: `[${roleName} Deliverable Check — ${e.shortName}]\n• Covers ${e.uiItem} & ${e.endpoint}\n• Includes happy path + edge guard (${e.badValue}) + verification steps\n\n✓ Click Run & Verify Output (>= 25 chars, 5+ words) -> Submit Work unlocks!`,
    };
  }

  let filePath = `backend/${safeSlug}_route.ts`;
  let language = "ts";
  let expectedOutput = `Click Run Code — all automated runtime & edge-case checks for ${e.shortName} must pass to unlock Submit Work.`;

  if (roleId === "frontend") {
    filePath = `frontend/${compName}Card.tsx`;
    language = "tsx";
    expectedOutput = `[React TSX Preview Runtime — ${e.shortName}]\nRendered <${compName}Card /> (${e.uiItem}):\n• Valid click -> calls ${e.endpoint} cleanly\n• Loading / ${e.shortBad} -> button disabled + role="alert" error shown\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
  } else if (roleId === "data_eng") {
    if (preferredLanguage === "python") {
      filePath = `db/${safeSlug}_pipeline.py`;
      language = "python";
      expectedOutput = `[Python psycopg + PostgreSQL — ${e.shortName}]\nCREATE TABLE / INDEX on ${e.table} executed cleanly\n✓ Quarantined ${e.shortBad} rows before parameterized insert\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "java") {
      filePath = `db/${compName}Pipeline.java`;
      language = "java";
      expectedOutput = `[Java JDBC + PostgreSQL — ${e.shortName}]\nPreparedStatement + CHECK (${e.field} > 0) on ${e.table} verified\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    } else {
      filePath = `db/001_${safeSlug}.sql`;
      language = "sql";
      expectedOutput = `[PostgreSQL Sandbox — ${e.shortName}]\nCREATE TABLE / INDEX / SELECT on ${e.table} executed cleanly\n✓ CHECK & NOT NULL constraints on ${e.field} verified\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    }
  } else if (roleId === "auto_qa") {
    if (preferredLanguage === "python") {
      filePath = `tests/${safeSlug}_playwright_test.py`;
      language = "python";
      expectedOutput = `[Python + Playwright + pytest — ${e.shortName}]\npytest -v tests/${safeSlug}_playwright_test.py\nPASSED test_${e.table}_rejects_invalid_and_shows_alert\n• POST ${e.endpoint} (${e.shortBad}) -> 400\n• ${e.uiItem} -> expect(page.get_by_role("alert")).to_be_visible()\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "java") {
      filePath = `tests/${compName}SeleniumTest.java`;
      language = "java";
      expectedOutput = `[Java + Selenium + TestNG — ${e.shortName}]\nmvn test -Dtest=${compName}SeleniumTest\nTests run: 2, Failures: 0\n• WebDriverWait + By.cssSelector("[role='alert']") verified for ${e.uiItem}\n• Assert.assertEquals error guard verified for ${e.shortBad}\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "sql") {
      filePath = `tests/${safeSlug}_integrity.sql`;
      language = "sql";
      expectedOutput = `[SQL QA Integrity Check — ${e.shortName}]\nSELECT COUNT(*) AS invalid_rows FROM ${e.table} -> 0\n\n✓ Expected output matched — Submit Work unlocked!`;
    } else {
      filePath = `tests/${safeSlug}.spec.ts`;
      language = "ts";
      expectedOutput = `[JS/TS + Playwright — ${e.shortName}]\nnpx playwright test tests/${safeSlug}.spec.ts\nPASS: ${e.uiItem} flow on ${e.endpoint}\nPASS: ${e.shortBad} triggers visible [role="alert"]\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    }
  } else if (roleId === "devops") {
    if (preferredLanguage === "python") {
      filePath = `.github/workflows/${safeSlug}-python.yml`;
      language = "yaml";
      expectedOutput = `[Python CI Gate — ${e.shortName}]\nruff check . && pytest -q -> PASS\nGET /api/health & ${e.endpoint} -> 200 OK\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "java") {
      filePath = `.github/workflows/${safeSlug}-java.yml`;
      language = "yaml";
      expectedOutput = `[Java Maven CI Gate — ${e.shortName}]\nmvn test && mvn package -> PASS\nGET /api/health -> 200 OK\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    } else {
      filePath = `devops/${safeSlug}_ci.yml`;
      language = "yaml";
      expectedOutput = `[Cloud & DevOps CI Gate — ${e.shortName}]\nnpm run lint && npm test && npm run build -> PASS\nGET /api/health & ${e.endpoint} -> 200 OK (rollback ready)\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
    }
  } else if (roleId === "backend") {
    if (preferredLanguage === "python") {
      filePath = `backend/${safeSlug}_router.py`;
      language = "python";
      expectedOutput = `[Python FastAPI + pytest — ${e.shortName}]\nPOST ${e.endpoint} valid -> 201 { ok: true, table: "${e.table}" }\nPOST ${e.endpoint} (${e.shortBad}) -> 400 HTTPException\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "java") {
      filePath = `backend/${compName}Controller.java`;
      language = "java";
      expectedOutput = `[Java Spring Boot + JUnit 5 — ${e.shortName}]\nPOST ${e.endpoint} valid -> 201 Created (${e.table})\nPOST ${e.endpoint} (${e.shortBad}) -> 400 ResponseEntity\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    } else if (preferredLanguage === "sql") {
      filePath = `backend/${safeSlug}_tx.ts`;
      language = "ts";
      expectedOutput = `[Transactional Backend + PostgreSQL — ${e.shortName}]\nINSERT INTO ${e.table} valid -> 201 Created\n${e.shortBad} -> 400 Rollback Guard\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    } else {
      filePath = `backend/${safeSlug}_route.ts`;
      language = "ts";
      expectedOutput = `[JS/TS Web Worker — ${e.shortName}]\nPOST ${e.endpoint} valid -> 201 { ok: true, table: "${e.table}" }\nPOST ${e.endpoint} (${e.shortBad}) -> 400 Bad Request\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
    }
  }

  return {
    filePath,
    language,
    referenceCode,
    expectedOutput,
  };
}

export function computeProcessStages(params: {
  hasStartedNotes: boolean;
  hasEditedIde: boolean;
  qualityReport?: QualityGateReport | null;
  allTestsPassed: boolean;
  hasPrOrCommit: boolean;
  isDayCompleted: boolean;
  isCodingRole?: boolean;
}): ProcessStageState[] {
  const {
    hasStartedNotes,
    hasEditedIde,
    qualityReport,
    allTestsPassed,
    hasPrOrCommit,
    isDayCompleted,
    isCodingRole = true,
  } = params;

  const isCoding = isCodingRole !== false;
  const planDone = hasStartedNotes || hasEditedIde || isDayCompleted;
  const codingDone = isCoding
    ? hasEditedIde || isDayCompleted
    : hasStartedNotes || hasEditedIde || isDayCompleted;
  const gateBlocked = qualityReport?.status === "Failed";
  const gatePassed =
    qualityReport?.status === "Passed" && (codingDone || isDayCompleted);
  const testsVerified = isCoding
    ? allTestsPassed && !gateBlocked
    : (allTestsPassed || qualityReport?.status === "Passed") && !gateBlocked;
  const testsDone = isCoding
    ? testsVerified && codingDone
    : testsVerified && (codingDone || isDayCompleted);
  const deliverDone = isDayCompleted && gatePassed && testsDone;

  return [
    {
      id: "plan",
      label: "Ticket & Spec",
      description: "Read task requirements and acceptance rules",
      status: planDone ? "done" : "active",
      detail: planDone ? "Requirements reviewed" : "Read today's brief",
    },
    {
      id: "implement",
      label: isCoding ? "Write Solution" : "Draft Deliverable",
      description: isCoding
        ? "Implement and save your fix in the workspace editor"
        : "Prepare your role deliverable and acceptance notes",
      status: codingDone ? "done" : planDone ? "active" : "pending",
      detail: codingDone
        ? isCoding
          ? "Code edited & saved"
          : "Deliverable drafted"
        : isCoding
          ? "Edit solution files"
          : "Draft role notes",
    },
    {
      id: "test_review",
      label: isCoding ? "Run Unit Tests" : "Validate Deliverable",
      description: isCoding
        ? "Verify happy path and edge-case checks pass"
        : "Verify deliverable meets sprint acceptance rules",
      status: testsDone
        ? "done"
        : gateBlocked && codingDone
          ? "blocked"
          : codingDone
            ? "active"
            : "pending",
      detail: testsVerified
        ? isCoding
          ? "All tests passed"
          : "Deliverable verified"
        : gateBlocked
          ? `Needs fix (${qualityReport?.coveragePct ?? 0}% passed)`
          : hasPrOrCommit
            ? "Ready for review"
            : codingDone
              ? isCoding
                ? "Click Run Unit Tests"
                : "Click Run Code to verify"
              : isCoding
                ? "Write code first"
                : "Draft deliverable first",
    },
    {
      id: "quality_gate",
      label: "Quality Gate",
      description: "Automated security, bug, duplication & coverage check",
      status: gatePassed
        ? "done"
        : gateBlocked
          ? "blocked"
          : codingDone && testsDone
            ? "active"
            : "pending",
      detail: !codingDone
        ? isCoding
          ? "Waiting for code changes"
          : "Waiting for deliverable"
        : qualityReport
          ? `${qualityReport.status} (${qualityReport.coveragePct}% passed)`
          : "Click Run Code to scan",
    },
    {
      id: "deliver",
      label: "Submit Delivery",
      description: "Submit verified work to update your portfolio",
      status: deliverDone ? "done" : testsDone && gatePassed ? "active" : "pending",
      detail: deliverDone
        ? "Verified in portfolio ✓"
        : gatePassed && testsDone
          ? "Click Submit Work"
          : "Complete steps 1-4 first",
    },
  ];
}

export function createProcessAuditEntry(
  stage: ProcessStageId,
  action: string,
  actor: string,
  summary: string,
  badge?: string
): ProcessAuditEntry {
  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    stage,
    action,
    actor,
    summary,
    badge,
  };
}

export function buildGitHubCodespacesUrl(templateIdOrSlug: string): string {
  const safeSlug = encodeURIComponent(templateIdOrSlug);
  return `https://github.com/codespaces/new?quickstart=1&ref=main&devcontainer_path=.devcontainer/devcontainer.json&repo=${safeSlug}`;
}
