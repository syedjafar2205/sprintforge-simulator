import type { RoleId } from "./types";

export type WorkInputMode = "code" | "sql" | "test_cases" | "notes";

export interface HiddenExpectedSpec {
  inputMode: WorkInputMode;
  requiredPatterns: Array<{
    keywords: string[];
    explanation: string;
    hint: string;
  }>;
  minLength: number;
}

/**
 * Server-only vault of pre-saved Expected Results for every Project (1..100),
 * Sprint (1..5), Role (1..14), Working Day (1..10), and Task (1..4).
 * NEVER imported or serialized to client components.
 */
export function getHiddenExpectedSpec(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId,
  workingDay: number,
  taskSlot: 1 | 2 | 3 | 4
): HiddenExpectedSpec {
  // Task 4 across all roles is always the Interview STAR Note
  if (taskSlot === 4) {
    return {
      inputMode: "notes",
      minLength: 30,
      requiredPatterns: [
        {
          keywords: ["situation", "task", "action", "result", "built", "fixed", "verified", "because", "impact"],
          explanation: "Your interview summary should explain what you did, why, and the result/impact.",
          hint: "Use STAR format: describe the problem, the action you took, and the measurable result.",
        },
      ],
    };
  }

  // Task 2 across all roles is Edge-Case & Failure Handling
  if (taskSlot === 2) {
    return {
      inputMode: roleId === "data_eng" ? "sql" : roleId === "manual_qa" ? "test_cases" : "notes",
      minLength: 25,
      requiredPatterns: [
        {
          keywords: ["0", "zero", "null", "empty", "invalid", "error", "timeout", "400", "404", "409", "fail", "rollback", "edge"],
          explanation: "Missing concrete negative or failure-mode handling for this edge case.",
          hint: "Explicitly handle or test at least one failure case: null/empty input, 0/negative value, 400/404 error, or timeout.",
        },
      ],
    };
  }

  // Task 3 across all roles is Verification & Evidence
  if (taskSlot === 3) {
    return {
      inputMode: roleId === "manual_qa" || roleId === "auto_qa" ? "test_cases" : "notes",
      minLength: 20,
      requiredPatterns: [
        {
          keywords: ["expected", "actual", "pass", "200", "400", "assert", "expect", "verified", "green", "status"],
          explanation: "Verification evidence must state the expected outcome vs. actual observed result.",
          hint: "Include expected vs actual output, HTTP status codes (200/400), or test assertion results.",
        },
      ],
    };
  }

  // Task 1: Role-specific Core Deliverable (Code / SQL / Test Cases / Specs)
  switch (roleId) {
    case "backend":
      return {
        inputMode: "code",
        minLength: 30,
        requiredPatterns: [
          {
            keywords: ["async", "function", "export", "const", "return", "try", "catch", "res", "json", "status"],
            explanation: `Project ${projectNumber} Sprint ${sprintNumber} Day ${workingDay} expects valid backend handler code.`,
            hint: "Write the actual handler/function (e.g., export async function ... with input validation and return status/json).",
          },
          {
            keywords: ["400", "404", "throw", "error", "validate", "if ("],
            explanation: "Backend code must include boundary validation or error handling.",
            hint: "Add an if-check or validation guard that returns 400/404 or throws on invalid input.",
          },
        ],
      };
    case "frontend":
      return {
        inputMode: "code",
        minLength: 30,
        requiredPatterns: [
          {
            keywords: ["return", "<", "usestate", "useeffect", "function", "export", "onclick", "disabled"],
            explanation: `Project ${projectNumber} Sprint ${sprintNumber} Day ${workingDay} expects React/UI component code.`,
            hint: "Write the JSX/TSX component code including state handling (loading, disabled, or error UI).",
          },
        ],
      };
    case "data_eng":
      return {
        inputMode: "sql",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["create table", "alter table", "create index", "select ", "insert ", "references", "primary key"],
            explanation: `Project ${projectNumber} Sprint ${sprintNumber} Day ${workingDay} expects valid SQL DDL/DML.`,
            hint: "Write a SQL statement using CREATE TABLE, CREATE INDEX, ALTER TABLE, or SELECT with proper keys.",
          },
        ],
      };
    case "auto_qa":
      return {
        inputMode: "code",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["test(", "it(", "expect(", "page.", "assert", "await "],
            explanation: "Automation test code must include test blocks and assertions.",
            hint: "Write a Playwright/Vitest test using test(...) and expect(...).",
          },
        ],
      };
    case "manual_qa":
      return {
        inputMode: "test_cases",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["step", "expected", "actual", "given", "when", "then", "pass", "fail"],
            explanation: "Test cases must include reproduction steps and expected vs. actual results.",
            hint: "Format as Steps -> Expected Result -> Actual Result (include at least one negative case).",
          },
        ],
      };
    case "designer":
      return {
        inputMode: "notes",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["get ", "post ", "put ", "delete ", "/api/", "200", "400", "schema"],
            explanation: "Solution design must specify the API endpoint, HTTP method, and status codes.",
            hint: "Include the route (e.g. POST /api/orders), request/response fields, and 200/400 status codes.",
          },
        ],
      };
    case "security":
      return {
        inputMode: "notes",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["owasp", "auth", "rbac", "xss", "csrf", "pii", "rate", "hmac", "sanitize"],
            explanation: "Security deliverable must address a concrete vulnerability or control.",
            hint: "Specify auth/RBAC checks, XSS/SQLi sanitization, PII masking, or HMAC/rate-limiting.",
          },
        ],
      };
    case "devops":
      return {
        inputMode: "code",
        minLength: 20,
        requiredPatterns: [
          {
            keywords: ["jobs:", "steps:", "run:", "docker", "build", "test", "health", "rollback", "env"],
            explanation: "DevOps deliverable must include CI/CD pipeline, build, or rollback configuration.",
            hint: "Include CI steps (lint/test/build), healthcheck, or rollback command.",
          },
        ],
      };
    default:
      return {
        inputMode: "notes",
        minLength: 25,
        requiredPatterns: [
          {
            keywords: ["rule", "given", "when", "then", "must", "should", "sprint", "blocker", "sign-off", "log", "200", "wireframe"],
            explanation: `Deliverable does not yet cover the expected ${roleId.toUpperCase()} criteria.`,
            hint: "Provide specific, verifiable details (rules, criteria, layout states, or release checks).",
          },
        ],
      };
  }
}
