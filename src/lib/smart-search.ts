import type { AppIconName } from "../components/roleloop/AppIconTile";

export type SmartChipType = "track" | "tool" | "intent" | "level" | "plan";

export interface SmartChip {
  type: SmartChipType;
  value: string;
  label: string;
  start: number;
  end: number;
  negated?: boolean;
}

export interface ParsedSmartQuery {
  chips: SmartChip[];
  terms: string[];
}

export const SMART_CHIP_KINDS: Record<
  SmartChipType,
  { name: string; lightTone: string; darkTone: string }
> = {
  track: { name: "Track", lightTone: "#0284c7", darkTone: "#51a2ff" },
  tool: { name: "Tool", lightTone: "#6d28d9", darkTone: "#a684ff" },
  intent: { name: "Topic", lightTone: "#e11d48", darkTone: "#fb7185" },
  level: { name: "Level", lightTone: "#059669", darkTone: "#34d399" },
  plan: { name: "Access", lightTone: "#d97706", darkTone: "#fbbf24" },
};

interface EntityDef {
  token: string;
  type: SmartChipType;
  value: string;
  label: string;
}

const ENTITY_LIST: EntityDef[] = [
  // Tracks & Languages
  { token: "sql", type: "track", value: "sql", label: "SQL" },
  { token: "postgres", type: "track", value: "sql", label: "PostgreSQL" },
  { token: "postgresql", type: "track", value: "sql", label: "PostgreSQL" },
  { token: "database", type: "track", value: "sql", label: "Database" },
  { token: "db", type: "track", value: "sql", label: "Database" },
  { token: "java", type: "track", value: "java", label: "Java" },
  { token: "dsa", type: "track", value: "java", label: "DSA" },
  { token: "python", type: "track", value: "python", label: "Python" },
  { token: "react", type: "track", value: "js_react", label: "React" },
  { token: "nextjs", type: "track", value: "js_react", label: "Next.js" },
  { token: "javascript", type: "track", value: "js_react", label: "JavaScript" },
  { token: "js", type: "track", value: "js_react", label: "JavaScript" },
  { token: "typescript", type: "track", value: "js_react", label: "TypeScript" },
  { token: "ts", type: "track", value: "js_react", label: "TypeScript" },
  { token: "html", type: "track", value: "web", label: "HTML/CSS" },
  { token: "css", type: "track", value: "web", label: "HTML/CSS" },
  { token: "backend", type: "track", value: "backend", label: "Backend" },
  { token: "git", type: "track", value: "git", label: "Git" },
  { token: "devops", type: "track", value: "devops", label: "DevOps" },
  { token: "docker", type: "track", value: "devops", label: "Docker" },
  { token: "cloud", type: "track", value: "cloud", label: "Cloud" },
  { token: "aws", type: "track", value: "cloud", label: "Cloud" },
  { token: "cybersec", type: "track", value: "cybersec", label: "CyberSec" },
  { token: "sysdesign", type: "track", value: "sysdesign", label: "System Design" },
  { token: "llm", type: "track", value: "llm", label: "LLMs" },
  { token: "llms", type: "track", value: "llm", label: "LLMs" },
  { token: "rag", type: "track", value: "rag", label: "RAG" },
  { token: "mcp", type: "track", value: "mcp", label: "MCP" },
  { token: "agent", type: "track", value: "agents", label: "Agents" },
  { token: "agents", type: "track", value: "agents", label: "Agents" },
  { token: "agentic", type: "track", value: "agents", label: "Agentic AI" },
  { token: "ml", type: "track", value: "ml", label: "ML" },
  { token: "ai", type: "track", value: "ai", label: "AI" },
  { token: "pm", type: "track", value: "pm", label: "PM" },
  { token: "qa", type: "track", value: "qa_security", label: "QA" },

  // Tools & Pages
  { token: "studio", type: "tool", value: "ai-studio", label: "AI Studio" },
  { token: "workflows", type: "tool", value: "workflows", label: "AI Workflows" },
  { token: "workflow", type: "tool", value: "workflows", label: "AI Workflows" },
  { token: "playground", type: "tool", value: "playground", label: "Playground" },
  { token: "ide", type: "tool", value: "playground", label: "Browser IDE" },
  { token: "arena", type: "tool", value: "challenges", label: "Coding Arena" },
  { token: "challenges", type: "tool", value: "challenges", label: "Coding Arena" },
  { token: "projects", type: "tool", value: "projects", label: "My Projects" },
  { token: "project", type: "tool", value: "projects", label: "Projects" },
  { token: "workspace", type: "tool", value: "workspace", label: "My Work" },
  { token: "sprint", type: "tool", value: "workspace", label: "Sprint" },
  { token: "team", type: "tool", value: "flow", label: "My Team" },
  { token: "tools", type: "tool", value: "tools", label: "Work Tools" },
  { token: "qualifier", type: "tool", value: "qualifier", label: "Qualifier" },
  { token: "mock", type: "tool", value: "qualifier", label: "Mock Tests" },
  { token: "interview", type: "tool", value: "interviews", label: "Live Interview" },
  { token: "interviews", type: "tool", value: "interviews", label: "Live Interview" },
  { token: "portfolio", type: "tool", value: "portfolio", label: "Portfolio" },
  { token: "resume", type: "tool", value: "portfolio", label: "ATS Resume" },
  { token: "pricing", type: "tool", value: "pricing", label: "Plan & Billing" },
  { token: "byok", type: "tool", value: "ai-key", label: "BYOK Key" },

  // AI / Engineering Intent
  { token: "schema", type: "intent", value: "schema", label: "SQL Schema" },
  { token: "ddl", type: "intent", value: "ddl", label: "DDL" },
  { token: "api", type: "intent", value: "api", label: "API" },
  { token: "apis", type: "intent", value: "api", label: "APIs" },
  { token: "rest", type: "intent", value: "rest", label: "REST" },
  { token: "auth", type: "intent", value: "auth", label: "Auth" },
  { token: "security", type: "intent", value: "security", label: "Security" },
  { token: "architecture", type: "intent", value: "architecture", label: "Architecture" },
  { token: "design", type: "intent", value: "design", label: "Design" },
  { token: "redis", type: "intent", value: "redis", label: "Redis" },
  { token: "cache", type: "intent", value: "cache", label: "Caching" },
  { token: "queue", type: "intent", value: "queue", label: "Queues" },
  { token: "joins", type: "intent", value: "joins", label: "SQL Joins" },
  { token: "index", type: "intent", value: "index", label: "Indexes" },
  { token: "indexes", type: "intent", value: "index", label: "Indexes" },
  { token: "bug", type: "intent", value: "bug", label: "Bug Drill" },
  { token: "bugs", type: "intent", value: "bug", label: "Bug Drills" },
  { token: "test", type: "intent", value: "test", label: "Testing" },
  { token: "tests", type: "intent", value: "test", label: "Testing" },
  { token: "deploy", type: "intent", value: "deploy", label: "Deploy" },

  // Level / Plan
  { token: "beginner", type: "level", value: "beginner", label: "Beginner" },
  { token: "easy", type: "level", value: "easy", label: "Easy" },
  { token: "medium", type: "level", value: "medium", label: "Medium" },
  { token: "hard", type: "level", value: "hard", label: "Hard" },
  { token: "free", type: "plan", value: "free", label: "Free" },
  { token: "pro", type: "plan", value: "pro", label: "Pro" },
];

const ENTITY_MAP = new Map<string, EntityDef>(ENTITY_LIST.map((e) => [e.token, e]));

const AUTOCOMPLETE_WORDS = Array.from(
  new Set([
    ...ENTITY_LIST.map((e) => e.token),
    "ecommerce",
    "habit-tracker",
    "ride-booking",
    "food-delivery",
    "transactions",
    "microservices",
    "pagination",
    "idempotency",
  ])
);

export function parseSmartQuery(input: string): ParsedSmartQuery {
  const chips: SmartChip[] = [];
  const terms: string[] = [];
  const re = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = re.exec(input)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;
    const negated = raw.startsWith("-") && raw.length > 1;
    const core = (negated ? raw.slice(1) : raw).replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
    const def = ENTITY_MAP.get(core);
    if (def) {
      chips.push({
        type: def.type,
        value: def.value,
        label: def.label,
        start: negated ? start + 1 : start,
        end,
        negated,
      });
    } else if (core.length > 0) {
      terms.push(core);
    }
  }

  return { chips, terms };
}

export function removeSmartSpan(value: string, start: number, end: number): string {
  const cutStart = start > 0 && value[start - 1] === "-" ? start - 1 : start;
  const left = value.slice(0, cutStart).replace(/\s+$/, "");
  const right = value.slice(end).replace(/^\s+/, "");
  if (!left) return right;
  if (!right) return left;
  return `${left} ${right}`;
}

export function getSmartAutocomplete(value: string): string {
  if (!value || /\s$/.test(value)) return "";
  const last = value.split(/\s+/).pop() ?? "";
  if (last.length < 2 || last.startsWith("-")) return "";
  const lower = last.toLowerCase();
  const hit = AUTOCOMPLETE_WORDS.find((w) => w.startsWith(lower) && w.length > lower.length);
  return hit ? hit.slice(lower.length) : "";
}

export interface SearchCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  group: "Pages & Tools" | "Visual Tracks" | "AI Academy" | "Work Tools";
  icon: AppIconName;
  keywords: string[];
  badge?: string;
}

export const ROLELOOP_SEARCH_CATALOG: SearchCatalogItem[] = [
  // Pages & Tools
  { id: "home", title: "Home", subtitle: "Continue learning & shortcuts hub", href: "/home", group: "Pages & Tools", icon: "home", keywords: ["home", "dashboard", "shortcuts", "start"] },
  { id: "learn", title: "Visual Learning Hub", subtitle: "18 animated tracks · 582 lessons", href: "/learn", group: "Pages & Tools", icon: "visual_hub", keywords: ["learn", "visual", "tracks", "lessons", "free", "sql"], badge: "SQL Free" },
  { id: "ai-academy", title: "AI & Agentic AI Academy", subtitle: "176 lessons & 25 live browser labs", href: "/ai-academy", group: "Pages & Tools", icon: "ai_academy", keywords: ["ai", "agentic", "llm", "ml", "rag", "mcp", "labs", "free"] },
  { id: "playground", title: "Coding Playground", subtitle: "Java, Python, SQL, JS/TS & HTML/CSS IDE", href: "/playground", group: "Pages & Tools", icon: "playground", keywords: ["playground", "ide", "code", "run", "java", "python", "sql", "js", "html", "bug", "drills", "free"] },
  { id: "ai-studio", title: "AI Studio", subtitle: "Architecture blueprints, SQL DDL & starter code", href: "/ai-studio", group: "Pages & Tools", icon: "ai_studio", keywords: ["studio", "ai", "architect", "architecture", "schema", "ddl", "api", "byok", "code", "auth"] },
  { id: "workflows", title: "AI Workflows", subtitle: "Drag-and-drop triggers, LLM nodes & evals", href: "/workflows", group: "Pages & Tools", icon: "workflows", keywords: ["workflows", "nodes", "automation", "agents", "evals", "pro"], badge: "Pro" },
  { id: "agent-guide", title: "Agent Guide", subtitle: "Blueprints for RAG, MCP & tool-calling agents", href: "/agent-guide", group: "Pages & Tools", icon: "agent_guide", keywords: ["agent", "guide", "rag", "mcp", "tools", "ai"] },
  { id: "arena", title: "Coding Arena", subtitle: "360 Python, Java & SQL interview problems", href: "/challenges", group: "Pages & Tools", icon: "coding_arena", keywords: ["arena", "challenges", "dsa", "easy", "medium", "hard", "python", "java", "sql", "interview", "free"] },
  { id: "workspace", title: "My Work", subtitle: "Daily company sprint tickets & code checks", href: "/workspace", group: "Pages & Tools", icon: "my_work", keywords: ["work", "workspace", "sprint", "day", "tickets", "roles", "free"] },
  { id: "projects", title: "My Projects", subtitle: "125 real-time projects & 25 AI capstones", href: "/workspace?tab=roadmap", group: "Pages & Tools", icon: "projects", keywords: ["projects", "roadmap", "capstones", "beginner", "build"] },
  { id: "team", title: "My Team", subtitle: "14-role engineering handoff flow", href: "/flow", group: "Pages & Tools", icon: "team", keywords: ["team", "flow", "handoff", "ba", "qa", "devops", "pro"], badge: "Pro" },
  { id: "tools", title: "Work Tools", subtitle: "7 simulated engineering tools", href: "/tools", group: "Pages & Tools", icon: "work_tools", keywords: ["tools", "jira", "github", "postman", "sentry", "figma", "db", "pro"], badge: "Pro" },
  { id: "qualifier", title: "Qualifier Test", subtitle: "10 timed aptitude & coding mocks", href: "/qualifier", group: "Pages & Tools", icon: "qualifier", keywords: ["qualifier", "mock", "tests", "aptitude", "placement", "exam", "pro"], badge: "Pro" },
  { id: "interviews", title: "Live Interview", subtitle: "10-minute live AI Technical & HR rounds", href: "/interviews", group: "Pages & Tools", icon: "interviews", keywords: ["interview", "interviews", "hr", "technical", "live", "ai"] },
  { id: "portfolio", title: "My Portfolio", subtitle: "Verified profile & 1-page ATS resume", href: "/portfolio/priya_strict", group: "Pages & Tools", icon: "portfolio", keywords: ["portfolio", "resume", "ats", "share", "proof"] },
  { id: "pricing", title: "Plan & Billing", subtitle: "Starter ₹0 · Pro ₹199/mo", href: "/pricing", group: "Pages & Tools", icon: "security", keywords: ["pricing", "plan", "billing", "pro", "upgrade", "free"] },

  // Visual Tracks
  { id: "tr-sql", title: "SQL Visual Track", subtitle: "Tables, JOINs, indexes & transactions", href: "/learn?track=sql", group: "Visual Tracks", icon: "db_studio", keywords: ["sql", "postgres", "database", "joins", "index", "free", "beginner"], badge: "Free" },
  { id: "tr-java", title: "Java DSA Track", subtitle: "Arrays, trees, graphs, DP & recursion", href: "/learn?track=java", group: "Visual Tracks", icon: "playground", keywords: ["java", "dsa", "algorithms", "trees", "graphs", "dp", "pro"], badge: "Pro" },
  { id: "tr-python", title: "Python Track", subtitle: "Syntax, OOP, generators & data structures", href: "/learn?track=python", group: "Visual Tracks", icon: "playground", keywords: ["python", "oop", "beginner", "easy", "pro"], badge: "Pro" },
  { id: "tr-web", title: "HTML & CSS Track", subtitle: "Flexbox, Grid, forms & responsive UI", href: "/learn?track=web", group: "Visual Tracks", icon: "ui_spec", keywords: ["html", "css", "web", "ui", "frontend", "design", "pro"], badge: "Pro" },
  { id: "tr-js", title: "JS & React Track", subtitle: "Async/await, TypeScript, hooks & state", href: "/learn?track=js_react", group: "Visual Tracks", icon: "my_work", keywords: ["js", "javascript", "ts", "typescript", "react", "nextjs", "frontend", "pro"], badge: "Pro" },
  { id: "tr-backend", title: "Backend Track", subtitle: "REST APIs, auth, queues, caching & OWASP", href: "/learn?track=backend", group: "Visual Tracks", icon: "api_sandbox", keywords: ["backend", "api", "rest", "auth", "security", "redis", "cache", "pro"], badge: "Pro" },
  { id: "tr-git", title: "Git & Workflows Track", subtitle: "Branches, rebasing, conflicts & PRs", href: "/learn?track=git", group: "Visual Tracks", icon: "pr_gate", keywords: ["git", "github", "branch", "pr", "merge", "pro"], badge: "Pro" },
  { id: "tr-sysdesign", title: "System Design Track", subtitle: "Load balancers, sharding, queues & scale", href: "/learn?track=sysdesign", group: "Visual Tracks", icon: "workflows", keywords: ["sysdesign", "system design", "architecture", "redis", "cache", "queue", "scale", "pro"], badge: "Pro" },
  { id: "tr-corecs", title: "Core CS Track", subtitle: "OS, DBMS, Computer Networks & OOPs", href: "/learn?track=core_cs", group: "Visual Tracks", icon: "visual_hub", keywords: ["core cs", "os", "dbms", "networks", "oops", "interview", "pro"], badge: "Pro" },
  { id: "tr-devops", title: "DevOps & Docker Track", subtitle: "Containers, CI/CD, Kubernetes & deploys", href: "/learn?track=devops", group: "Visual Tracks", icon: "deploy", keywords: ["devops", "docker", "ci", "deploy", "pro"], badge: "Pro" },
  { id: "tr-cloud", title: "Cloud Track", subtitle: "Compute, IAM, VPCs, storage & serverless", href: "/learn?track=cloud", group: "Visual Tracks", icon: "deploy", keywords: ["cloud", "aws", "iam", "serverless", "pro"], badge: "Pro" },
  { id: "tr-cyber", title: "CyberSec & QA Track", subtitle: "OWASP, XSS, SSRF, SQLi & testing", href: "/learn?track=cybersec", group: "Visual Tracks", icon: "security", keywords: ["cybersec", "security", "qa", "test", "xss", "auth", "pro"], badge: "Pro" },

  // Work Tools
  { id: "wt-jira", title: "Sprint Board (Jira Sim)", subtitle: "Tickets, sprints & backlog", href: "/tools?tool=jira", group: "Work Tools", icon: "sprint_board", keywords: ["jira", "sprint", "board", "tickets", "tools"] },
  { id: "wt-github", title: "PR Gate (GitHub Sim)", subtitle: "Diffs, reviews & merge checks", href: "/tools?tool=github", group: "Work Tools", icon: "pr_gate", keywords: ["github", "pr", "git", "review", "tools"] },
  { id: "wt-postman", title: "API Sandbox (Postman Sim)", subtitle: "Send HTTP requests & inspect JSON", href: "/tools?tool=postman", group: "Work Tools", icon: "api_sandbox", keywords: ["postman", "api", "rest", "json", "tools"] },
  { id: "wt-db", title: "DB Studio", subtitle: "Run live PostgreSQL queries in browser", href: "/tools?tool=db", group: "Work Tools", icon: "db_studio", keywords: ["db", "database", "sql", "postgres", "tools"] },
  { id: "wt-sentry", title: "Bug Monitor (Sentry Sim)", subtitle: "Triage stack traces & incidents", href: "/tools?tool=sentry", group: "Work Tools", icon: "bug_monitor", keywords: ["sentry", "bug", "bugs", "errors", "logs", "tools"] },
];

const INDEXED_ROLELOOP_CATALOG = ROLELOOP_SEARCH_CATALOG.map((item) => ({
  item,
  titleLower: item.title.toLowerCase(),
  subtitleLower: item.subtitle.toLowerCase(),
  haystack: `${item.title} ${item.subtitle} ${item.group} ${item.keywords.join(" ")} ${item.badge ?? ""}`.toLowerCase(),
}));

export function filterRoleLoopCatalog(query: string): {
  items: SearchCatalogItem[];
  parsed: ParsedSmartQuery;
} {
  const parsed = parseSmartQuery(query);
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return { items: ROLELOOP_SEARCH_CATALOG.slice(0, 12), parsed };
  }

  const positiveChips: Array<{ value: string; labelLower: string }> = [];
  const negatedChips: Array<{ value: string; labelLower: string }> = [];
  for (let i = 0; i < parsed.chips.length; i++) {
    const c = parsed.chips[i];
    const entry = { value: c.value, labelLower: c.label.toLowerCase() };
    if (c.negated) negatedChips.push(entry);
    else positiveChips.push(entry);
  }

  const scored: Array<{ item: SearchCatalogItem; score: number }> = [];
  for (let i = 0; i < INDEXED_ROLELOOP_CATALOG.length; i++) {
    const { item, titleLower, subtitleLower, haystack } = INDEXED_ROLELOOP_CATALOG[i];

    // Respect negated tokens (e.g. -java, -pro)
    let excluded = false;
    for (let j = 0; j < negatedChips.length; j++) {
      const c = negatedChips[j];
      if (haystack.includes(c.value) || haystack.includes(c.labelLower)) {
        excluded = true;
        break;
      }
    }
    if (excluded) continue;

    let score = 0;
    if (titleLower.includes(trimmed)) score += 10;
    if (subtitleLower.includes(trimmed)) score += 5;

    for (let j = 0; j < positiveChips.length; j++) {
      const c = positiveChips[j];
      if (titleLower.includes(c.value) || titleLower.includes(c.labelLower)) {
        score += 8;
        continue;
      }
      let hitKey = false;
      const keywords = item.keywords;
      for (let k = 0; k < keywords.length; k++) {
        const kw = keywords[k];
        if (kw === c.value || kw.includes(c.value)) {
          hitKey = true;
          break;
        }
      }
      if (hitKey) score += 6;
      else if (haystack.includes(c.value) || haystack.includes(c.labelLower)) score += 3;
    }

    for (let j = 0; j < parsed.terms.length; j++) {
      const t = parsed.terms[j];
      if (titleLower.includes(t)) score += 6;
      else if (haystack.includes(t)) score += 3;
    }

    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return { items: scored.map((s) => s.item), parsed };
}
