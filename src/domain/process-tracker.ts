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
      content: `export async function POST(req: Request) {\n  const body = await req.json().catch(() => null);\n  if (!body || !body.itemId || Number(body.qty) <= 0) {\n    return Response.json(\n      { error: "Invalid itemId or quantity must be > 0" },\n      { status: 400 }\n    );\n  }\n\n  return Response.json(\n    {\n      ok: true,\n      project: ${projectNumber},\n      sprint: ${sprintNumber},\n      itemId: String(body.itemId),\n      qty: Number(body.qty),\n    },\n    { status: 201 }\n  );\n}\n`,
    },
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
      content: `const validateOrder = (qty: number, isAuthenticated: boolean) => {\n  if (!isAuthenticated) return 401;\n  if (qty <= 0) return 400;\n  return 201;\n};\n\nconsole.log("Happy path ->", validateOrder(2, true));\nconsole.log("Zero qty guard ->", validateOrder(0, true));\nconsole.log("Auth guard ->", validateOrder(2, false));\n`,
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
          image: "mcr.microsoft.com/devcontainers/typescript-node:1-20-bullseye",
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

export function computeProcessStages(params: {
  hasStartedNotes: boolean;
  hasEditedIde: boolean;
  qualityReport?: QualityGateReport | null;
  allTestsPassed: boolean;
  hasPrOrCommit: boolean;
  isDayCompleted: boolean;
}): ProcessStageState[] {
  const {
    hasStartedNotes,
    hasEditedIde,
    qualityReport,
    allTestsPassed,
    hasPrOrCommit,
    isDayCompleted,
  } = params;

  const planDone = hasStartedNotes || hasEditedIde || isDayCompleted;
  const codingDone = hasEditedIde || isDayCompleted;
  const gatePassed = qualityReport?.status === "Passed" || isDayCompleted;
  const gateBlocked = qualityReport?.status === "Failed";
  const testsDone = allTestsPassed || hasPrOrCommit || isDayCompleted;

  return [
    {
      id: "plan",
      label: "Ticket & Spec",
      description: "Read ticket acceptance criteria and architecture guide",
      status: planDone ? "done" : "active",
      detail: planDone ? "Requirements reviewed" : "Read today's brief",
    },
    {
      id: "implement",
      label: "Local Coding",
      description: "Write multi-file solution in VS Code IDE (IndexedDB synced)",
      status: codingDone ? "done" : planDone ? "active" : "pending",
      detail: codingDone ? "Saved offline + synced" : "Edit solution files",
    },
    {
      id: "quality_gate",
      label: "Code Quality Gate",
      description: "Security, reliability, maintainability & duplication scan",
      status: gatePassed
        ? "done"
        : gateBlocked
          ? "blocked"
          : codingDone
            ? "active"
            : "pending",
      detail: qualityReport
        ? `${qualityReport.status} (${qualityReport.securityGrade}/${qualityReport.reliabilityGrade} · ${qualityReport.coveragePct}%)`
        : "Run tests or Save to scan",
    },
    {
      id: "test_review",
      label: "Tests & Peer PR",
      description: "Verify happy path, 0/empty boundary, and PR commit",
      status: testsDone ? "done" : gatePassed ? "active" : "pending",
      detail: allTestsPassed
        ? "Unit tests passed"
        : hasPrOrCommit
          ? "Committed & ready"
          : "Run unit tests",
    },
    {
      id: "deliver",
      label: "Verified Delivery",
      description: "Submit daily work & stamp Verified Portfolio proof",
      status: isDayCompleted ? "done" : testsDone ? "active" : "pending",
      detail: isDayCompleted ? "Portfolio updated ✓" : "Click Submit Work",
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
