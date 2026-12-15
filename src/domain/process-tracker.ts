import { AI_LIVE_LAB_SPECS, isAiLiveLabProject } from "./ai-live-labs";
import type {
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
  savedFiles?: ProjectRepoFile[];
}): ProjectRepoFile[] {
  const {
    projectNumber,
    sprintNumber,
    roleId,
    projectSlug,
    projectName,
    savedFiles,
  } = params;
  const safeSlug = projectSlug.replace(/[^a-zA-Z0-9_-]/g, "_") || "sprint_app";
  const compName = pascalCase(safeSlug) || "SprintFeature";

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
      content: `-- Sprint ${sprintNumber} Schema for Project #${projectNumber}\nCREATE TABLE IF NOT EXISTS items (\n  id TEXT PRIMARY KEY,\n  title TEXT NOT NULL,\n  stock INT NOT NULL CHECK (stock >= 0),\n  price_paise INT NOT NULL CHECK (price_paise >= 0)\n);\n\nCREATE INDEX IF NOT EXISTS idx_items_stock ON items(stock);\n\nSELECT id, title, stock, price_paise FROM items WHERE stock >= 0 LIMIT 10;\n`,
    },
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
          image: "devcontainer/typescript-node:20",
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
  roleId: RoleId
): number {
  const preferredIdx = files.findIndex((f) => {
    if (roleId === "data_eng") return f.path.startsWith("db/");
    if (roleId === "frontend" || roleId === "ui_ux") {
      return f.path.startsWith("frontend/") && f.language === "tsx";
    }
    if (roleId === "auto_qa" || roleId === "manual_qa") {
      return f.path.startsWith("tests/");
    }
    if (roleId === "devops") {
      return f.path.startsWith("devops/");
    }
    return (
      f.path.startsWith("backend/") ||
      f.path.startsWith("src/") ||
      f.path.startsWith("ai_lab/")
    );
  });
  return preferredIdx >= 0 ? preferredIdx : 0;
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
  } = params;

  if (!isCodingRole) {
    const template = `Deliverable: ${roleName} — ${taskTitle}\nProject: #${projectNumber} ${projectName} (Sprint ${sprintNumber})\n\n1. Happy Path Acceptance Rules:\n- Core user flow completes cleanly with valid inputs and clear status feedback.\n\n2. Edge Cases & Error Guards:\n- Reject empty, invalid, or zero values clearly without silent failures or UI overlap on 360px mobile.\n\n3. Expected vs Actual Verification:\n- Expected: All functional, edge-case, and mobile responsiveness criteria pass before ship.\n- Actual: Verified cleanly against today's sprint acceptance checks.`;
    return {
      filePath: `${roleId}_deliverable.md`,
      language: "md",
      referenceCode: template,
      expectedOutput: `Verified ${roleName} deliverable (5+ structured words, happy path + edge cases + verification steps covered) -> Submit Work unlocks.`,
    };
  }

  const repoFiles = getProjectWorkspaceFiles({
    projectNumber,
    sprintNumber,
    roleId,
    projectSlug,
    projectName,
  });
  const defIdx = getDefaultRoleRepoFileIndex(repoFiles, roleId);
  const targetFile = repoFiles[defIdx] ?? repoFiles[0];
  const compMatch = targetFile?.content.match(/(?:export\s+)?function\s+([A-Z]\w*)\s*\(/);
  const compLabel = compMatch?.[1] ?? projectName;

  let expectedOutput = `Click Run Code — all automated runtime & edge-case checks must pass to unlock Submit Work.`;
  if (targetFile?.language === "tsx") {
    expectedOutput = `[React TSX Preview Runtime]\nRendered <${compLabel} /> cleanly:\n• Stock / normal state -> Interactive UI & accessible semantics verified\n• Stock <= 0 / loading / error state -> Safe fallback guard active\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
  } else if (targetFile?.language === "sql" || roleId === "data_eng") {
    expectedOutput = `[PostgreSQL Sandbox]\nCREATE TABLE / INDEX / SELECT executed cleanly\n✓ SQL parser & execution check passed\n✓ Table constraints & index verified\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
  } else if (roleId === "auto_qa") {
    expectedOutput = `[JS/TS Web Worker]\nPASS: Happy path creates resource with 201\nPASS: Negative / zero guard rejects with 400 error\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
  } else if (roleId === "devops") {
    expectedOutput = `[JS/TS Web Worker]\nPipeline Ready: true\nHealth Probe -> { ok: true, health: "200 OK" }\nFailure Rollback -> { ok: false, action: "rollback triggered", status: 503 }\n\n✓ Expected output matched (2/2 checks passed) — Submit Work unlocked!`;
  } else if (isAiLiveLabProject(projectNumber)) {
    expectedOutput = `[JS/TS Web Worker]\nAI pipeline function executed cleanly with valid & safety-guarded outputs\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
  } else {
    expectedOutput = `[JS/TS Web Worker]\nPOST happy -> { status: 201, body: { ok: true, itemId: "item_101", qty: 2 } }\nPOST qty=0 -> { status: 400, body: { error: "Invalid itemId or quantity must be > 0" } }\n\n✓ Expected output matched (3/3 checks passed) — Submit Work unlocked!`;
  }

  return {
    filePath: targetFile?.path ?? "solution.ts",
    language: targetFile?.language ?? "ts",
    referenceCode: targetFile?.content ?? "",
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
  const testsVerified = allTestsPassed || qualityReport?.status === "Passed";
  const testsDone = isCoding
    ? (testsVerified && codingDone) || hasPrOrCommit
    : testsVerified && (codingDone || isDayCompleted);
  const gatePassed =
    qualityReport?.status === "Passed" && (codingDone || isDayCompleted);
  const deliverDone = isDayCompleted && gatePassed;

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
          ? `Needs fix (${qualityReport?.coveragePct ?? 0}% verified)`
          : hasPrOrCommit
            ? "Ready for review"
            : codingDone
              ? isCoding
                ? "Click Run Unit Tests"
                : "Click Re-Scan Repo to verify"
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
          ? `${qualityReport.status} (${qualityReport.coveragePct}% tested)`
          : "Click Re-Scan Repo",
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
  return `https://github.com/codespaces/new?quickstart=1&ref=main&devcontainer_path=.devcontainer/devcontainer.json&template=${safeSlug}`;
}
