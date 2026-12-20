import type { RoleId } from "./types";

export type ToolTab =
  | "jira"
  | "github"
  | "figma"
  | "contentful"
  | "db"
  | "postman"
  | "sentry";

export const ALL_COMPANY_TOOLS: ToolTab[] = [
  "jira",
  "github",
  "figma",
  "contentful",
  "db",
  "postman",
  "sentry",
];

export const TOOL_OWNER_HINT: Record<ToolTab, string> = {
  jira: "All Roles",
  github: "Frontend / Backend / QA / DevOps / Security / Solution Designer / Ops",
  figma: "UI/UX & Frontend",
  contentful: "BA / PO / Frontend",
  db: "Backend / Data Eng / DevOps / Security / Ops / Solution Designer",
  postman: "Backend / QA / Data Eng / Ops / Security / DevOps / Solution Designer",
  sentry: "Scrum / Test Lead / Security / DevOps / Ops",
};

export const TOOL_GUIDES: Record<
  ToolTab,
  { name: string; whyWeUse: string; howToUse: string[]; demoLabel: string }
> = {
  jira: {
    name: "Sprint Board · Shared Work Queue",
    whyWeUse:
      "In real companies, everyone uses the Sprint Board as a shared whiteboard—showing what to build, the exact rules to check off, and who is blocked.",
    howToUse: [
      "1. Switch between Active Sprint and Backlog cards, or create a new task.",
      "2. Tick off each checklist rule (Acceptance Criteria) as you finish it.",
      "3. Move your card from To Do -> In Progress -> In Review -> Done and leave a short note.",
    ],
    demoLabel: "Try Example: Tick Checklist & Move Card",
  },
  github: {
    name: "PR Gate · Code Review & Checks",
    whyWeUse:
      "Before new code goes live to real users, teammates inspect changes line-by-line in the PR Gate and automatic checks verify nothing broke.",
    howToUse: [
      "1. Click through the changed files and leave a helpful review comment on any buggy line.",
      "2. Check the automated test logs (Typecheck, Unit Tests, Lint) to make sure everything is green.",
      "3. Click Approve PR cleanly to confirm the code is safe to merge.",
    ],
    demoLabel: "Try Example: Read Diff & Approve Code",
  },
  figma: {
    name: "UI Spec · Screen Layouts",
    whyWeUse:
      "Designers build the blueprint screens first (Phone 360px, Tablet 768px, Desktop 1280px, plus Loading & Error views) so developers match exact spacing and colors.",
    howToUse: [
      "1. Switch between Phone 360px, Tablet, and Desktop views—and check how Error or Empty screens look.",
      "2. Click any element on screen to read its spacing, color contrast, and disabled button state.",
      "3. Copy clean Tailwind/CSS styling straight into Frontend code.",
    ],
    demoLabel: "Try Example: Check Phone Screen & Error Alert",
  },
  contentful: {
    name: "Copy Studio · App Headlines & Text",
    whyWeUse:
      "Teams keep headlines, offers, and local translations (English/Hindi) here so Product/BA writers update wording safely without waiting for developers.",
    howToUse: [
      "1. Switch languages (en-IN / en-US / hi-IN) or check the required text fields.",
      "2. Edit the banner title/button text and preview how it looks live on a mobile phone.",
      "3. Click Publish Changes when your copy is clear.",
    ],
    demoLabel: "Try Example: Switch Language & Publish",
  },
  db: {
    name: "SQL Lab · PostgreSQL Tables",
    whyWeUse:
      "All user orders, products, and money records live safely inside database tables—engineers run SQL queries and add Indexes so searches stay fast (<2ms).",
    howToUse: [
      "1. View your tables (products, orders) and how they connect together.",
      "2. Run SQL queries (SELECT, CREATE INDEX, EXPLAIN ANALYZE) inside your browser.",
      "3. Check returned rows and latency to make sure there are zero slow scans.",
    ],
    demoLabel: "Try Example: Run Fast Indexed Query",
  },
  postman: {
    name: "API Sandbox · Send Test Requests",
    whyWeUse:
      "Developers and QA testers use the API Sandbox to test backend URLs directly—checking both normal requests (200 OK) and bad/empty inputs (400 Bad Request).",
    howToUse: [
      "1. Pick a saved URL endpoint or choose GET / POST and type a route.",
      "2. Edit JSON inputs (try { qty: 0 } to test error protection).",
      "3. Click Send and verify whether the server returns the expected status code.",
    ],
    demoLabel: "Try Example: Test Bad Input Protection (400)",
  },
  sentry: {
    name: "Bug Monitor · Live Error Alerts",
    whyWeUse:
      "After an app launches, Bug Monitor watches 24/7 for hidden user crashes—showing the exact broken file, line number, and steps the user clicked right before crashing.",
    howToUse: [
      "1. Click an active alert to read the exact file & line where the app crashed.",
      "2. Check the user context (phone/desktop, slow Wi-Fi breadcrumbs, release version).",
      "3. Verify the fix stops the error and click Resolve Issue cleanly.",
    ],
    demoLabel: "Try Example: Read Crash Line & Resolve Alert",
  },
};

export function getRecommendedToolsForRole(roleId: RoleId): ToolTab[] {
  switch (roleId) {
    case "ba":
    case "po":
      return ["jira", "contentful"];
    case "ui_ux":
      return ["figma", "jira"];
    case "frontend":
      return ["figma", "github", "jira", "contentful"];
    case "designer":
    case "backend":
      return ["postman", "db", "github", "jira"];
    case "data_eng":
      return ["db", "postman", "jira"];
    case "manual_qa":
    case "auto_qa":
      return ["postman", "github", "jira"];
    case "scrum_master":
    case "test_lead":
      return ["jira", "sentry"];
    case "security":
    case "devops":
    case "prod_ops":
      return ["sentry", "github", "postman", "db", "jira"];
  }
}

export function partitionToolsForRole(roleId: RoleId): {
  recommended: ToolTab[];
  explore: ToolTab[];
} {
  const recommended = getRecommendedToolsForRole(roleId);
  const recSet = new Set(recommended);
  const explore = ALL_COMPANY_TOOLS.filter((t) => !recSet.has(t));
  return { recommended, explore };
}

export function getCrossRoleToolBanner(
  tool: ToolTab,
  roleId: RoleId,
  roleName: string
): { isPrimary: boolean; title: string; message: string } {
  const rec = getRecommendedToolsForRole(roleId);
  if (rec.includes(tool)) {
    return {
      isPrimary: true,
      title: `Recommended for ${roleName}`,
      message: `Primary sprint tool for your active ${roleName} ticket.`,
    };
  }
  const ownerHint = TOOL_OWNER_HINT[tool];
  return {
    isPrimary: false,
    title: "Cross-Role Sandbox · Open for Exploration",
    message: `${ownerHint} primary tool — feel free to explore how devs inspect and verify work here.`,
  };
}
