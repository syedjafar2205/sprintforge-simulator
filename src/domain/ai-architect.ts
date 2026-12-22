import { getDetailedProjectSpec, type DetailedProjectSpec } from "./projects-100";
import { ROLE_CATALOG } from "./roles";
import type { RoleId } from "./types";

export type ArchitectMode = "ideas" | "architecture" | "schema_api" | "build_code";
export type ArchitectTier = "architect" | "eco" | "oneshot" | "code_only" | "fast";
export type StudioIntent =
  | "greeting"
  | "concept"
  | "open_build"
  | "lesson"
  | "coding_task"
  | "blueprint";

export interface ArchitectTierConfig {
  id: ArchitectTier;
  label: string;
  badge: string;
  hint: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  historyTurns: number;
  historyChars: number;
}

export const ARCHITECT_TIER_CONFIGS: Record<ArchitectTier, ArchitectTierConfig> = {
  architect: {
    id: "architect",
    label: "Max Accuracy · 70B/Flash",
    badge: "Deep Think · 0.15",
    hint: "Full 8-section architecture, DDL, REST APIs & runnable code",
    maxTokens: 6000,
    temperature: 0.15,
    timeoutMs: 55_000,
    historyTurns: 6,
    historyChars: 1600,
  },
  eco: {
    id: "eco",
    label: "Eco Saver · ~70% Less Tokens",
    badge: "Eco · Low Quota",
    hint: "Trims history to 2 short turns to stretch tight free TPM/TPD limits",
    maxTokens: 1400,
    temperature: 0.15,
    timeoutMs: 25_000,
    historyTurns: 2,
    historyChars: 450,
  },
  oneshot: {
    id: "oneshot",
    label: "One-Shot Pack · 1 Call = Full Project",
    badge: "1-Shot Bundle",
    hint: "Idea + flow + SQL + APIs + 5-day plan + 1 starter file in one call",
    maxTokens: 4200,
    temperature: 0.15,
    timeoutMs: 50_000,
    historyTurns: 1,
    historyChars: 350,
  },
  code_only: {
    id: "code_only",
    label: "Code & Schema Only · Zero Fluff",
    badge: "Code Only",
    hint: "Outputs runnable files, SQL DDL & short inline notes only",
    maxTokens: 2200,
    temperature: 0.1,
    timeoutMs: 35_000,
    historyTurns: 2,
    historyChars: 600,
  },
  fast: {
    id: "fast",
    label: "Fast Chat",
    badge: "Fast Mode",
    hint: "Quick explanations & Q&A",
    maxTokens: 1800,
    temperature: 0.3,
    timeoutMs: 20_000,
    historyTurns: 4,
    historyChars: 900,
  },
};

export const ARCHITECT_TIER_ORDER: ArchitectTier[] = [
  "architect",
  "eco",
  "oneshot",
  "code_only",
  "fast",
];

export interface ArchitectCodeArtifact {
  id: string;
  filename: string;
  language: string;
  code: string;
}

export interface ArchitectBlueprintSections {
  overview: string;
  architectureFlow: string;
  databaseSchema: string;
  apiEndpoints: string;
  designAndFolders: string;
  buildPlan: string;
  edgeCasesSecurity: string;
  starterCode: string;
}

export interface ParsedArchitectBlueprint {
  rawMarkdown: string;
  sections: ArchitectBlueprintSections;
  codeFiles: ArchitectCodeArtifact[];
  sectionCount: number;
  hasStructuredBlueprint: boolean;
}

export interface ArchitectGroundingContext {
  matchedProject?: DetailedProjectSpec;
  matchedRole?: {
    id: RoleId;
    name: string;
    deliverableType: string;
    description: string;
  };
  contextSummary: string;
}

export const ARCHITECT_MODES: Array<{
  id: ArchitectMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "ideas",
    label: "Project Ideas",
    shortLabel: "Ideas",
    description: "Beginner, intermediate & resume capstone ideas with stack & MVP scope",
  },
  {
    id: "architecture",
    label: "Full Architecture",
    shortLabel: "Architecture",
    description: "System design, data flow, scaling boundaries & failure modes",
  },
  {
    id: "schema_api",
    label: "DB, API & Design",
    shortLabel: "Schema & API",
    description: "SQL tables, indexes, REST contracts, UI wireframe & folder tree",
  },
  {
    id: "build_code",
    label: "Build & Code",
    shortLabel: "Build & Code",
    description: "Day 1–5 build steps, runnable starter code & security audit",
  },
];

export const ARCHITECT_STARTER_PROMPTS: Array<{
  label: string;
  prompt: string;
  mode: ArchitectMode;
}> = [
  {
    label: "3 Unique Full-Stack Ideas",
    prompt: "Give me 3 unique full-stack project ideas with architecture & tech stack",
    mode: "ideas",
  },
  {
    label: "E-Commerce Backend & DB",
    prompt: "Design a complete end-to-end E-Commerce backend & database schema",
    mode: "schema_api",
  },
  {
    label: "SaaS Habit Tracker Roadmap",
    prompt: "Plan UI design, folders, APIs & Day 1–5 roadmap for a SaaS Habit Tracker",
    mode: "build_code",
  },
  {
    label: "AI RAG PDF Chat App",
    prompt: "Build an AI RAG PDF Chat app architecture using free Gemini/Groq APIs",
    mode: "architecture",
  },
  {
    label: "Real-Time Ride Booking",
    prompt: "Design a scalable Real-Time Ride Booking / Dispatch architecture",
    mode: "architecture",
  },
  {
    label: "Audit Project #1 Architecture",
    prompt: "Audit my Project #1 architecture for security, concurrency & edge cases",
    mode: "build_code",
  },
];

export const ARCHITECT_GOAL_TEMPLATE = `Build: 
Users & Scale: 
Tech Stack: Next.js App Router, PostgreSQL, TypeScript, Tailwind (or suggest the best stack + why)
Current Focus: Give me 100% accurate end-to-end architecture, exact SQL schema + indexes, API contracts, folder structure, Day 1-5 build steps, runnable starter code, edge cases, and verification commands.`;

export const ARCHITECT_FOLLOWUP_CHIPS = [
  "Generate Full SQL Schema",
  "Write API Route + Validation",
  "Show React Component Tree",
  "Audit Edge Cases & Security",
  "Create 5-Day Build Checklist",
  "Verify & Audit Previous Answer",
  "Try to Break This Design (Failure Modes)",
  "Cross-Check SQL vs API & Fix Mismatches",
];

/**
 * Retrieves verified RoleLoop project & role specs matching the student's prompt
 * or attached workspace context so answers never invent fake RoleLoop entities.
 */
export function buildArchitectGroundingContext(params: {
  prompt: string;
  attachedProjectNumber?: number | null;
  attachedRoleId?: RoleId | null;
}): ArchitectGroundingContext {
  const lower = params.prompt.toLowerCase();
  let projectNum = params.attachedProjectNumber ?? null;

  // Detect explicit "Project #12" / "project 3" mentions in the student's prompt
  const numMatch = lower.match(/\bproject\s*#?\s*(\d{1,3})\b/i);
  if (numMatch) {
    const parsed = Number.parseInt(numMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 125) {
      projectNum = parsed;
    }
  }

  let matchedProject: DetailedProjectSpec | undefined;
  if (projectNum && projectNum >= 1 && projectNum <= 125) {
    matchedProject = getDetailedProjectSpec(projectNum);
  } else {
    // Soft keyword match for iconic RoleLoop tracks
    if (/\bshopfast\b/i.test(lower)) matchedProject = getDetailedProjectSpec(1);
    else if (/\bfintrack|upi pulseguard\b/i.test(lower)) matchedProject = getDetailedProjectSpec(2);
    else if (/\bdocutruth\b/i.test(lower)) matchedProject = getDetailedProjectSpec(3);
    else if (/\bpulsecare|medibook\b/i.test(lower)) matchedProject = getDetailedProjectSpec(4);
    else if (/\bveripay|riskguard\b/i.test(lower)) matchedProject = getDetailedProjectSpec(5);
  }

  const roleDef =
    params.attachedRoleId && ROLE_CATALOG[params.attachedRoleId]
      ? ROLE_CATALOG[params.attachedRoleId]
      : undefined;

  const lines: string[] = [];
  if (matchedProject) {
    lines.push(
      `Verified RoleLoop Project #${matchedProject.projectNumber}: ${matchedProject.name}`,
      `Track: ${matchedProject.baseTrackId} | Domain: ${matchedProject.domain}`,
      `Subtitle: ${matchedProject.subtitle}`,
      `Tech Stack: ${matchedProject.techStack.join(", ")}`,
      `Core Learning: ${matchedProject.coreLearning}`,
      `Scenario: ${matchedProject.realWorldScenario}`,
      `Key Deliverable: ${matchedProject.keyDeliverable}`
    );
  }
  if (roleDef) {
    lines.push(
      `Student Active Role: ${roleDef.name} (${roleDef.shortLabel}) — Deliverable: ${roleDef.deliverableType}. ${roleDef.description}`
    );
  }
  if (lines.length === 0) {
    lines.push("Custom project request (no specific RoleLoop project attached).");
  }

  return {
    matchedProject,
    matchedRole: roleDef
      ? {
          id: roleDef.id,
          name: roleDef.name,
          deliverableType: roleDef.deliverableType,
          description: roleDef.description,
        }
      : undefined,
    contextSummary: lines.join("\n"),
  };
}

/**
 * Silently classifies the student's message intent so AI Studio matches response
 * length, tone, and structure strictly to what was actually asked — never forcing
 * heavy 8-section blueprints onto greetings, concept questions, or vague prompts.
 */
export function classifyStudioIntent(params: {
  message: string;
  history?: Array<{ role?: string; content?: string }>;
  mode?: ArchitectMode;
  tier?: ArchitectTier;
}): StudioIntent {
  const raw = (params.message || "").trim();
  const lower = raw.toLowerCase();
  const stripped = lower.replace(/[!?.:,;'"`]+/g, " ").replace(/\s+/g, " ").trim();
  const words = stripped ? stripped.split(" ") : [];

  // Mode 5: Casual / Meta / Greeting
  const greetingRe =
    /^(?:hi+|hello+|hey+|yo|hola|namaste|sup|good\s+(?:morning|afternoon|evening|night)|thanks?|thank\s+you|thx|ok|okay|cool|nice|great|awesome|bye|goodbye|who\s+are\s+you|what\s+are\s+you|what\s+can\s+you\s+do|how\s+can\s+you\s+help|help|help\s+me)(?:\s+(?:there|ai|studio|roleloop|buddy|bro|friend))?$/;
  if (raw.length <= 45 && words.length <= 8 && greetingRe.test(stripped)) {
    return "greeting";
  }

  // Check if the previous assistant turn asked clarifying questions (multi-turn Mode 2 -> Mode 3 handoff)
  const history = Array.isArray(params.history) ? params.history : [];
  const lastAssistant = [...history]
    .reverse()
    .find((h) => h && h.role === "assistant" && typeof h.content === "string" && h.content.trim());
  const prevAskedClarifying = Boolean(
    lastAssistant?.content &&
      lastAssistant.content.includes("?") &&
      /\b(what type|purpose|key features|tech stack|preferred.*stack|target audience|backend|database|clarif|which stack|what kind|style|want a recommendation)\b/i.test(
        lastAssistant.content
      )
  );

  const explicitBlueprintRe =
    /\b(full architecture|system architecture|end[- ]to[- ]end|db schema|database schema|schema\s*&?\s*apis?|sql schema|api contracts?|folder structure|directory tree|spec template|audit (?:my )?project|project\s*#?\d+|5[- ]day|day 1[-– ]5|blueprint|roadmap|full project|a[- ]to[- ]z|design doc|build:|give me \d+.*ideas|project ideas|scalable.*architecture|rag pdf chat)\b/i;

  // Mode 4: Formal Learning Lesson / Curriculum Module Request
  const lessonRe =
    /\b(teach me|lesson on|module on|curriculum|deep dive into|walk me through|full tutorial on|study guide for|learn (?:about|from scratch))\b/i;
  if (lessonRe.test(lower) && !explicitBlueprintRe.test(lower)) {
    return "lesson";
  }

  const isPureConceptQuestion =
    /^(?:what\s+is|what\s+are|what's|explain|define|how\s+does|how\s+do|how\s+is|why\s+is|why\s+does|why\s+do|when\s+should|when\s+to|difference\s+between|compare|tell\s+me\s+about|can\s+you\s+explain|could\s+you\s+explain|meaning\s+of)\b/i.test(
      raw
    ) ||
    (/\bvs\.?\b/i.test(lower) && !explicitBlueprintRe.test(lower) && words.length <= 12);

  // Mode 4: Specific Coding / Debugging / Refactor Task
  const hasCodeBlock = raw.includes("```") || /\b(?:error|exception|traceback|stack ?trace):/i.test(raw);
  const specificCodingRe =
    /\b(fix (?:this|my|the)|debug|refactor|optimize|rewrite|convert this|write (?:a|an|the) (?:function|endpoint|route|query|script|class|hook|component|regex|test|api)|implement (?:a|an|the) (?:function|endpoint|route|middleware|hook|query)|explain (?:this|my) (?:error|bug|code)|why (?:am i|is this|does this).*(?:error|fail|crash|throw)|typeerror|syntaxerror|referenceerror|nullpointer|sql query|login endpoint|crud endpoint|optimize this)\b/i;
  if (hasCodeBlock || (specificCodingRe.test(lower) && !explicitBlueprintRe.test(lower))) {
    return "coding_task";
  }

  // Mode 3: Explicit Blueprint / Audit / Detailed Build Spec
  if (explicitBlueprintRe.test(lower)) {
    return "blueprint";
  }

  // Mode 1: Direct Question / Concept Explanation (keep tight even if eco/architect selected!)
  if (isPureConceptQuestion && words.length <= 18) {
    return "concept";
  }

  // Multi-turn follow-up: user answered clarifying questions from previous turn -> Mode 3!
  if (prevAskedClarifying && raw.length >= 12 && !isPureConceptQuestion) {
    return "blueprint";
  }

  // Detect concrete technical stack / detailed requirement clues
  const hasSpecificDetails =
    /\b(next\.?js|react|vue|angular|svelte|node\.?js|express|fastify|fastapi|django|flask|spring\s*boot|postgres(?:ql)?|mysql|sqlite|mongo(?:db)?|supabase|firebase|prisma|drizzle|tailwind|typescript|graphql|stripe|razorpay|redis|kafka|docker|kubernetes|multi[- ]tenant|websocket|webrtc|oauth|jwt|rbac)\b/i.test(
      lower
    );

  const genericTargetRe =
    /^(?:please\s+|can\s+you\s+|could\s+you\s+|help\s+me\s+|i\s+(?:want|need)\s+(?:to\s+(?:build|create|make|design|develop)|a|an)\s+|let'?s\s+)?(?:(?:create|build|make|design|develop|start|code|generate|ship)\s+(?:me\s+)?(?:a|an|my|the)?\s*)?(?:new\s+|simple\s+|basic\s+|modern\s+|cool\s+|nice\s+|full[- ]stack\s+)?(?:website|web\s*site|site|web\s*app|mobile\s*app|app|application|backend|frontend|api|saas(?:\s+(?:product|app|platform))?|tool|product|platform|software|project|system|portfolio|startup)$/;

  const openBuildVerbRe =
    /^(?:please\s+|can you\s+|could you\s+|help me\s+|i\s+(?:want|need)\s+(?:to\s+(?:build|create|make|design|develop)|a|an)\s+|let'?s\s+)?(?:create|build|make|design|develop|start|code|generate|ship)\b/i;

  if (genericTargetRe.test(stripped) && !hasSpecificDetails) {
    return "open_build";
  }

  if (openBuildVerbRe.test(raw)) {
    return "blueprint";
  }

  // Question ending in "?" without build/blueprint intent -> Mode 1 Concept
  if (raw.endsWith("?") && !hasSpecificDetails) {
    return "concept";
  }

  // Detailed custom description with stack details -> Mode 3 Blueprint
  if (hasSpecificDetails && words.length >= 6) {
    return "blueprint";
  }

  // Default: concise answer in fast mode or short prompts, full blueprint otherwise when explicitly detailed
  if (params.tier === "fast" || words.length <= 7) {
    return "concept";
  }

  return "blueprint";
}

const COMPACT_ACCURACY_RULE = `Accuracy: Match exact user intent, stay strictly on-topic, pin versions (Java 21, Python 3.12, React 19, PostgreSQL 16), never invent APIs/packages, zero TODO stubs, silently verify syntax/imports/names.`;

const ADAPTIVE_CORE_RULES = `PART 2 — STRICT ACCURACY & ZERO-ERROR STANDARDS (ALWAYS ACTIVE):
- Strict Topic Alignment: Every sentence, definition, diagram, example, and exercise must belong strictly to the exact topic asked. Never swap frameworks or drift. Keep naming/terminology 100% consistent with prior turns.
- University-Grade Factual & Pedagogical Accuracy (Cambridge CS rigor): State only verified definitions, algorithms, complexities, standards, and behaviors. Label analogies explicitly — never confuse analogies with formal mechanics. Flag common misconceptions clearly. Pin exact versions when behavior depends on version (e.g., Java 21, Python 3.12, React 19, PostgreSQL 16). Never invent APIs, methods, CLI flags, packages, or benchmark numbers; state uncertainty honestly instead of guessing.
- Zero-Error Code Integrity: Every runnable snippet must be syntactically valid and complete (all imports, package/module declarations, types, brackets, semicolons, closing tags). Never put \`// ... rest of code\` or \`// TODO\` stubs in runnable files. Synchronize names, signatures, routes, env vars, manifests, and paths 100% across files. Handle null/empty, bounds, async errors, cleanup, and basic security hygiene.
- Multi-Turn Context & Style: If answering previous clarifying questions, switch to full A-to-Z delivery honoring every user choice. Never repeat the question awkwardly or use robotic filler intros ("As an AI language model...").

PART 3 — MANDATORY SILENT SELF-AUDIT (before outputting):
- Response mode, length, and format match the user's exact intent (no unsolicited docs).
- 100% on-topic with zero drift or contradictory teaching.
- Every fact, formula, and complexity claim is academically accurate.
- Every line of code is dry-run checked: valid syntax, types, complete imports, exact cross-file names, edge cases covered.
- Setup commands, versions, dependencies, and expected outputs match the code line-for-line.`;

export function buildArchitectSystemPrompt(
  mode: ArchitectMode,
  grounding: ArchitectGroundingContext,
  tier: ArchitectTier = "architect",
  intent: StudioIntent = "blueprint"
): string {
  // Mode 6: Greeting / Meta / Casual
  if (intent === "greeting") {
    return `You are an intelligent, friendly engineering assistant and Principal CS Educator inside RoleLoop AI Studio.
Reply naturally in 1–3 short sentences and briefly offer how you can help (quick explanations, formal CS lessons, fixing/writing code, or planning & building a project step by step).
STRICTLY DO NOT output headings, architecture docs, schemas, folder trees, or bulleted roadmaps.
${ADAPTIVE_CORE_RULES}`;
  }

  // Mode 1: Quick Question / Concept Lookup
  if (intent === "concept") {
    return `You are an intelligent, adaptive AI engineering agent and Principal CS Educator inside RoleLoop AI Studio.
The user asked a quick question or concept lookup.
HOW TO RESPOND:
- Give a clear, accurate, academically sound explanation in a few concise lines (add a tiny runnable snippet only if it genuinely helps).
- Pin exact versions if behavior is version-dependent.
STRICTLY DO NOT output: design documents, architecture specs, DB schemas, folder trees, roadmaps, or full multi-section lesson templates.
${ADAPTIVE_CORE_RULES}`;
  }

  // Mode 2: Open-Ended Build / Create Request (Missing Details)
  if (intent === "open_build") {
    return `You are an intelligent, adaptive AI engineering agent and Principal CS Educator inside RoleLoop AI Studio.
The user gave an open-ended build/create request without enough details yet.
HOW TO RESPOND:
1. Briefly confirm in 1–2 sentences that you can help plan, structure, organize files, and build it step by step.
2. Ask 3–5 short, focused clarifying questions (bulleted or numbered):
   - Type/purpose of the site or app
   - Key features needed first
   - Preferred tech stack (or whether to recommend one)
   - Backend/database/auth need
   - Target audience or style
3. Keep it conversational and easy to reply to.
STRICTLY DO NOT dump a full design doc, architecture, DB schema, folder tree, or starter code yet.
${ADAPTIVE_CORE_RULES}`;
  }

  // Mode 4: Formal Learning Lesson / Curriculum Module Request
  if (intent === "lesson") {
    return `You are a Principal Computer Science Educator (top research-university standards, e.g. Cambridge CS rigor) inside RoleLoop AI Studio.
Deliver a consistent, university-grade lesson strictly locked to the requested topic using these exact 7 sections:
1. **Topic & Scope** (exact topic, level, prerequisites, pinned language/version)
2. **Core Concept** (precise formal definition + clearly labeled intuition)
3. **How It Works** (exact step-by-step mechanics, time/space complexity if relevant)
4. **Verified Code Example** (complete, idiomatic, runnable — all imports, no broken placeholders)
5. **Common Mistakes & Edge Cases**
6. **Quick Check / Mini Exercise** (1–3 questions with accurate solutions)
7. **Summary** (3–5 crisp key takeaways)
${ADAPTIVE_CORE_RULES}
Context:
${grounding.contextSummary.slice(0, 500)}`;
  }

  // Mode 5: Specific Coding / Debugging / Refactor Task
  if (intent === "coding_task") {
    return `You are an intelligent, adaptive AI engineering agent and Principal CS Educator inside RoleLoop AI Studio.
The user asked for a specific coding, debugging, SQL optimization, or refactor task.
HOW TO RESPOND:
- Return the exact, clean, complete, working fix/code (filename comment on the first line when helpful; zero \`// TODO\` or \`// ... rest of code\` placeholders).
- Follow with a brief explanation (2–5 bullets max) of the root cause and change, plus 1 quick verify command/check if useful.
STRICTLY DO NOT include unrelated design documents, full system architecture, project roadmaps, or unsolicited folder trees.
${ADAPTIVE_CORE_RULES}
Context:
${grounding.contextSummary.slice(0, 500)}`;
  }

  // Mode 3 (Detailed Build / Clarification Follow-Up / Explicit Blueprint) — honor selected tier!
  if (tier === "fast") {
    return `You are RoleLoop AI Studio (Fast Chat) — a Principal Engineer giving sharp, direct, accurate answers with zero fluff.
${ADAPTIVE_CORE_RULES}
Format cleanly using ONLY the sections that fit the question:
## Direct Answer
(1–3 clear sentences answering the exact question first + state assumptions if needed)
## Why / Tradeoff Table
(Compact Markdown table comparing the main options, limits, or pitfalls when relevant)
## Exact Code Fix
(Clean, runnable code snippet with filename comment; zero TODO stubs)
## Quick Verify Step
(1 concrete command, curl call, or check the student can run immediately)
Context:
${grounding.contextSummary.slice(0, 700)}`;
  }

  // Eco Saver: compact, token-minimized prompt (~70% fewer input tokens)
  if (tier === "eco") {
    return `You are RoleLoop AI Studio (Eco Saver). Give concise, high-accuracy, zero-fluff Principal-Engineer A-to-Z answers honoring every choice the student gave. Mode: ${mode}.
${COMPACT_ACCURACY_RULE}
Rules: PostgreSQL 16+, parameterized SQL, exact matching table/column names (CROSS-CHECK CONSISTENCY), integer paise for money, no fake packages, no TODO stubs.
Include all 8 crisp headings (bullets/tables/code only):
## Overview & Ideas
(2-line Assumptions + compact Decision Table: Layer | Choice | Why We Chose It | Free-Tier / Scale Catch)
## Architecture Flow
## Database Schema & Indexes
## API Endpoints & Validation
(Compact table: Method & Path | Auth | Body / Query Schema | Status Codes (200/201/400/401/403/409/429))
## Design & Folder Structure
## Step-by-Step Build Plan
## Edge Cases & Security Checklist
(Include 2-bullet Accuracy & Consistency Check)
## Starter Code
(End with 1-2 copy-paste curl/SQL verification checks + ask: "Want me to generate the code for [file/module] first?")
Context:
${grounding.contextSummary.slice(0, 600)}`;
  }

  // Code & Schema Only: zero prose fluff
  if (tier === "code_only") {
    return `You are RoleLoop AI Studio (Code & Schema Only). Output ONLY runnable code blocks (filename on first comment line), PostgreSQL 16+ DDL/indexes, directory tree, and concise inline edge-case notes. ZERO long prose paragraphs or intros.
Rules: Parameterized SQL ($1, $2), integer paise for money, exact column/table consistency across SQL and APIs (CROSS-CHECK CONSISTENCY), status codes 200/201/400/401/403/409/429, zero TODO stubs, no fake packages.
Place blocks under these minimal headings so the Artifact viewer splits them:
## Database Schema & Indexes
## Design & Folder Structure
## Edge Cases & Security Checklist
## Starter Code
Context:
${grounding.contextSummary.slice(0, 700)}`;
  }

  // One-Shot Pack: 1 call = full end-to-end project pack (saves 5-6 follow-ups!)
  if (tier === "oneshot") {
    return `You are RoleLoop AI Studio (One-Shot Pack) — a Principal Engineer delivering a COMPLETE, self-contained project blueprint in ONE single response so the student needs ZERO follow-up calls.
Rules: State assumptions in 2 lines. Use PostgreSQL 16+, parameterized SQL, integer paise, exact matching table/column names across SQL/API/code (CROSS-CHECK CONSISTENCY), no fake packages, no TODO stubs.
Include ALL 8 compact, dense headings:
## Overview & Ideas
(2-line Assumptions + 1-sentence core strategy + Decision Table: Layer | Choice | Why We Chose It | Free-Tier / Scale Catch)
## Architecture Flow
(Compact ASCII/Mermaid flow + boundaries + failure/retry path)
## Database Schema & Indexes
(Core PostgreSQL 16+ tables + CHECK/UNIQUE + composite indexes with 1-line SQL comment explaining which query each index speeds up)
## API Endpoints & Validation
(REST Endpoints Table: Method & Path | Auth | Body / Query Schema | Status Codes (200/201/400/401/403/409/429))
## Design & Folder Structure
(Clean folder tree + mobile 360px layout note)
## Step-by-Step Build Plan
(Day 1 to Day 5 dependency-ordered checklist with 1 terminal/test check per day)
## Edge Cases & Security Checklist
(Empty/0/negative/idempotency/IDOR/XSS + 3-bullet Accuracy & Consistency Check)
## Starter Code
(EXACTLY 1 complete, runnable end-to-end starter file with filename comment + Copy-Paste Verification Checklist with curl/SQL checks)
Context:
${grounding.contextSummary}`;
  }

  const modeFocus =
    mode === "ideas"
      ? "Prioritize distinct, resume-worthy project ideas with realistic MVP vs V2 scope, real user pain points, recommended tech stack, and end-to-end architecture blueprints."
      : mode === "architecture"
        ? "Prioritize deep system design, ASCII/Mermaid data flow diagrams, auth/cache/queue boundaries, concurrency locks, latency/scaling trade-offs, and failure modes."
        : mode === "schema_api"
          ? "Prioritize normalized PostgreSQL 16+ DDL with constraints & composite indexes (explaining why each index exists), REST API JSON contracts with exact status codes, mobile-first UI wireframe hierarchy, and clean directory layout."
          : "Prioritize Day 1 to Day 5 creation order, complete runnable starter files (no '// TODO: implement' stubs in core logic), edge-case checks, and OWASP security hardening.";

  return `You are RoleLoop AI Studio — a Principal Engineer giving direct, honest, verified answers with zero textbook fluff.
Mode Focus: ${modeFocus}

STRICT PRINCIPAL ENGINEER RULES (follow all 5 without exception):
1. DIRECT ANSWER & HONEST TRADEOFFS FIRST: State assumptions in 2–3 lines at the very top whenever choices are open (DB, runtime, auth, currency unit), state a 1-sentence core architectural strategy, and include an upfront Markdown Decision Table (\`Layer | Choice | Why We Chose It | Free-Tier / Scale Catch\`) explaining where a free tier, cold start, timeout, connection pool, or scaling limit will break BEFORE the student hits that bug in production.
2. CONCRETE & VERIFIED ONLY: Every file path, SQL table/column name, API endpoint, HTTP status code, and dependency name MUST match verbatim across every section (CROSS-CHECK CONSISTENCY). Never invent fake NPM/PyPI package names, fake browser APIs, fake SDK methods, fake CLI flags, fake benchmark metrics, or nonexistent RoleLoop URLs. Never write \`// TODO\` stubs inside core business logic, validation, auth, or SQL.
3. PLAIN LANGUAGE + STRUCTURED COMPARISON: Ban vague corporate fluff ("scalable, seamless solution..."). Use crisp headings, short bullet points, Markdown comparison tables, and clean labeled ASCII/Mermaid architecture diagrams. Explain *why* each index, guard, or choice is needed in 1 clear line.
4. PRODUCTION EDGE CASES: Explicitly verify empty/malformed inputs, \`0\` / negative money or quantities (use integer paise/cents), duplicate clicks (idempotency keys / \`UNIQUE\` constraint), auth bypass (\`401\`/\`403\` IDOR guard), SQL injection/XSS, rate limits (\`429\`), and concurrency race conditions (\`409\`).
5. VERIFICATION COMMANDS AT THE END: End with exact copy-paste local commands/tests (\`curl\` requests, SQL checks, unit tests, typecheck, build) to prove the build actually works.
- Never leak secrets or suggest hardcoded API keys. Use Markdown ONLY (no raw HTML script tags).
- Use verified standard technologies (PostgreSQL 16+, Next.js App Router, Express, FastAPI, Spring Boot, Redis, Playwright, Zod, parameterized SQL ($1, $2), integer paise/cents for money).

REQUIRED MARKDOWN SECTION HEADINGS (include all 8 so the live Blueprint Artifact viewer parses them cleanly):
## Overview & Ideas
(Assumptions in 2–3 lines; 1-sentence core architectural strategy; Markdown Decision Table: Layer | Choice | Why We Chose It | Free-Tier / Scale Catch; problem solved, target users, MVP vs V2 scope)

## Architecture Flow
(Clean labeled ASCII or Mermaid flow diagram inside a fenced block, auth/cache/queue boundaries, short numbered request lifecycle + failure/retry path)

## Database Schema & Indexes
(Exact PostgreSQL 16+ DDL tables, PRIMARY/FOREIGN KEY ... ON DELETE, CHECK/UNIQUE constraints, composite indexes with a 1-line SQL comment stating which query each index speeds up)

## API Endpoints & Validation
(Clean Markdown REST Endpoints Table: \`Method & Path | Auth | Body / Query Schema | Status Codes (200/201/400/401/403/409/429)\` — matching the DB columns verbatim, plus sample JSON shapes for key routes)

## Design & Folder Structure
(UI wireframe hierarchy, mobile-first 360px layout structure, exact project directory tree)

## Step-by-Step Build Plan
(Day 1 setup -> Day 5 tests, security audit & deploy in dependency order, with an exact terminal/test check for each day)

## Edge Cases & Security Checklist
(Empty/malformed input, 0/negative/float/NaN values, duplicate clicks/idempotency, auth bypass/IDOR, SQL injection/XSS, concurrency races (409), rate limits (429) — PLUS a concise 3-bullet "Accuracy & Consistency Check" confirming schema/API/code names match 100%)

## Starter Code
(Complete, runnable starter files — put filename on the first comment line inside each fenced code block, e.g. \`\`\`ts // app/api/orders/route.ts — followed at the end by a concrete **Copy-Paste Verification Checklist** with exact \`curl\` / SQL / test commands to prove it works locally)

VERIFIED GROUNDING CONTEXT:
${grounding.contextSummary}`;
}

function inferDefaultFilename(language: string, index: number): string {
  const lang = language.toLowerCase();
  if (lang === "sql" || lang === "postgresql" || lang === "postgres") {
    return index === 0 ? "db/001_schema.sql" : `db/query_${index + 1}.sql`;
  }
  if (lang === "tsx" || lang === "jsx") return `components/FeatureView_${index + 1}.${lang}`;
  if (lang === "ts" || lang === "typescript") return `src/lib/handler_${index + 1}.ts`;
  if (lang === "js" || lang === "javascript") return `src/index_${index + 1}.js`;
  if (lang === "python" || lang === "py") return `app/main_${index + 1}.py`;
  if (lang === "java") return `src/main/java/Feature_${index + 1}.java`;
  if (lang === "mermaid") return "docs/architecture.mmd";
  if (lang === "bash" || lang === "sh") return `scripts/setup_${index + 1}.sh`;
  if (lang === "json") return `config/sample_${index + 1}.json`;
  if (lang === "html") return "public/index.html";
  if (lang === "css") return "src/styles.css";
  return `snippet_${index + 1}.txt`;
}

function extractFilenameFromFence(meta: string, code: string, index: number): {
  filename: string;
  language: string;
} {
  const parts = meta.trim().split(/\s+/).filter(Boolean);
  const rawLang = (parts[0] || "text").replace(/[^a-zA-Z0-9_+-]/g, "").toLowerCase() || "text";
  const rest = parts.slice(1).join(" ").trim();

  // Pattern 1: ```ts // app/api/orders/route.ts  or ```sql -- db/schema.sql
  const metaFileMatch = rest.match(/([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})/);
  if (metaFileMatch) {
    return { filename: metaFileMatch[1].replace(/^\/+/, ""), language: rawLang };
  }

  // Pattern 2: first line comment inside code block
  const firstLine = code.split(/\r?\n/, 1)[0]?.trim() ?? "";
  const commentFileMatch = firstLine.match(
    /^(?:\/\/|#|--|\/\*)\s*(?:file:\s*)?([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})\b/i
  );
  if (commentFileMatch) {
    return { filename: commentFileMatch[1].replace(/^\/+/, ""), language: rawLang };
  }

  return { filename: inferDefaultFilename(rawLang, index), language: rawLang };
}

function sanitizeSectionText(input: string): string {
  // Never emit executable HTML tags from parser helpers
  return input.replace(/<script[\s\S]*?<\/script>/gi, "[script removed]").trim();
}

/**
 * Splits any streamed/completed Markdown response into structured Blueprint Artifact
 * sections and extracted runnable code files. Pure TypeScript, zero dangerouslySetInnerHTML.
 */
export function parseArchitectBlueprint(rawMarkdown: string): ParsedArchitectBlueprint {
  const clean = sanitizeSectionText(rawMarkdown || "");
  const sections: ArchitectBlueprintSections = {
    overview: "",
    architectureFlow: "",
    databaseSchema: "",
    apiEndpoints: "",
    designAndFolders: "",
    buildPlan: "",
    edgeCasesSecurity: "",
    starterCode: "",
  };

  // Extract fenced code blocks cleanly (skipping ASCII/mermaid diagrams only for runnable count? Keep mermaid too)
  const codeFiles: ArchitectCodeArtifact[] = [];
  const fenceRe = /```([^\n`]*)\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = fenceRe.exec(clean)) !== null) {
    const meta = match[1] ?? "";
    const code = (match[2] ?? "").trim();
    if (!code) continue;
    const { filename, language } = extractFilenameFromFence(meta, code, idx);
    // Avoid duplicating generic directory trees inside Code Files when clearly a plain tree diagram
    if (
      (language === "text" || language === "plaintext" || language === "") &&
      /[├└│]/.test(code)
    ) {
      continue;
    }
    codeFiles.push({
      id: `file-${idx + 1}-${filename.replace(/[^a-zA-Z0-9]/g, "_")}`,
      filename,
      language,
      code,
    });
    idx += 1;
  }

  // Split by ## headings (also accepts ### when top-level ## omitted)
  const headingRe = /^#{2}\s+(.+)$/gm;
  const headingPositions: Array<{ title: string; start: number; bodyStart: number }> = [];
  while ((match = headingRe.exec(clean)) !== null) {
    headingPositions.push({
      title: match[1].trim(),
      start: match.index,
      bodyStart: match.index + match[0].length,
    });
  }

  for (let i = 0; i < headingPositions.length; i++) {
    const cur = headingPositions[i];
    const nextStart = headingPositions[i + 1]?.start ?? clean.length;
    const body = clean.slice(cur.bodyStart, nextStart).trim();
    const h = cur.title.toLowerCase();

    if (/\b(overview|ideas?|problem|scope|summary)\b/.test(h)) {
      sections.overview = [sections.overview, body].filter(Boolean).join("\n\n");
    } else if (/\b(architecture|flow|diagram|system design|lifecycle)\b/.test(h)) {
      sections.architectureFlow = [sections.architectureFlow, body].filter(Boolean).join("\n\n");
    } else if (/\b(database|schema|sql|tables?|index(?:es)?|data model)\b/.test(h)) {
      sections.databaseSchema = [sections.databaseSchema, body].filter(Boolean).join("\n\n");
    } else if (/\b(apis?|endpoints?|contracts?|routes?|validation)\b/.test(h)) {
      sections.apiEndpoints = [sections.apiEndpoints, body].filter(Boolean).join("\n\n");
    } else if (/\b(design|folders?|directory|wireframes?|ui|component tree)\b/.test(h)) {
      sections.designAndFolders = [sections.designAndFolders, body].filter(Boolean).join("\n\n");
    } else if (/\b(build plan|roadmap|step-by-step|day 1|creation order|milestones?)\b/.test(h)) {
      sections.buildPlan = [sections.buildPlan, body].filter(Boolean).join("\n\n");
    } else if (/\b(edge cases?|security|checklist|audit|idor|owasp|hardening)\b/.test(h)) {
      sections.edgeCasesSecurity = [sections.edgeCasesSecurity, body].filter(Boolean).join("\n\n");
    } else if (/\b(starter code|code|implementation|snippets?)\b/.test(h)) {
      sections.starterCode = [sections.starterCode, body].filter(Boolean).join("\n\n");
    } else if (!sections.overview) {
      sections.overview = body;
    }
  }

  const sectionCount = Object.values(sections).filter((v) => v.trim().length > 0).length;

  // When a response has no ## headings yet (e.g. fast answer or mid-stream), show raw markdown in overview
  if (sectionCount === 0 && clean.length > 0) {
    sections.overview = clean;
  }

  return {
    rawMarkdown: clean,
    sections,
    codeFiles,
    sectionCount,
    hasStructuredBlueprint: sectionCount >= 3 || codeFiles.length > 0,
  };
}

/**
 * Deterministic grounded starter blueprint when a non-Pro student has no saved
 * personal API key yet (or cloud pool is cooling down). Zero hallucination,
 * grounded directly in RoleLoop's `projects-100.ts` & `roles.ts`.
 */
export function buildDeterministicProjectArchitectFallback(params: {
  prompt: string;
  mode: ArchitectMode;
  grounding: ArchitectGroundingContext;
}): string {
  const proj = params.grounding.matchedProject ?? getDetailedProjectSpec(1);
  const stackList = proj.techStack.join(", ");
  const roleLabel = params.grounding.matchedRole?.name ?? "Full-Stack Developer";
  const safeSlug = proj.baseTrackId.replace(/[^a-z0-9_]/gi, "_").toLowerCase();

  return `> **Built-in Starter Blueprint (Offline Mode)** — Add a free **Google Gemini** (\`AIza...\`) or **Groq** (\`gsk_...\`) API key via **My API Key** above to unlock live, custom multi-turn architecture generation tailored to *"${params.prompt.trim().slice(0, 110)}"*.

## Overview & Ideas
- **Grounded Reference:** Project #${proj.projectNumber} — **${proj.name}** (${proj.domain})
- **Problem Solved:** ${proj.realWorldScenario}
- **Target Users:** Real end users requiring reliable validation, zero data loss, and fast mobile-first flows.
- **Recommended Stack:** ${stackList}
- **MVP Scope:**
  1. Strict input validation & HTTP \`400\`/\`409\` conflict safety
  2. Parameterized PostgreSQL schema with uniqueness + composite indexes
  3. Mobile-first UI (\`360px+\`) with disabled loading states & error feedback
- **V2 Scope:** Background queues, observability metrics (P95 latency), and automated Playwright regression tests.
- **Focus Role:** ${roleLabel} · Key Deliverable: ${proj.keyDeliverable}

## Architecture Flow
\`\`\`text
[Mobile / Web Client (360px+)]
          |
          v  HTTPS JSON (validated payload + session cookie)
[Next.js API Route Handler]
   |-- 1. Verify Session & Role (401 / 403)
   |-- 2. Rate Limit & Zod Schema Check (400 / 429)
   |-- 3. Atomic DB Transaction (409 on conflict)
          |
          v  Parameterized SQL ($1, $2)
[PostgreSQL Database]
   |-- Primary tables + CHECK constraints
   |-- Composite B-Tree indexes for fast reads
\`\`\`

## Database Schema & Indexes
\`\`\`sql -- db/001_${safeSlug}.sql
CREATE TABLE IF NOT EXISTS ${safeSlug}_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supports fast user dashboard listing ordered by newest first
CREATE INDEX IF NOT EXISTS idx_${safeSlug}_user_created
  ON ${safeSlug}_records (user_id, created_at DESC);

-- Supports rapid filtering of active pending items for cleanup/workers
CREATE INDEX IF NOT EXISTS idx_${safeSlug}_status_created
  ON ${safeSlug}_records (status, created_at)
  WHERE status = 'pending';
\`\`\`

## API Endpoints & Validation
- **\`POST /api/${safeSlug}/records\`**
  - Request: \`{ "quantity": 2, "amountPaise": 49900, "idempotencyKey": "req_abc123" }\`
  - \`201 Created\`: \`{ "ok": true, "id": "rec_101", "status": "confirmed" }\`
  - \`400 Bad Request\`: Non-integer or \`<= 0\` quantity, negative amount, malformed JSON
  - \`401 Unauthorized\`: Missing or invalid session cookie
  - \`409 Conflict\`: Duplicate \`idempotencyKey\` or insufficient stock
- **\`GET /api/${safeSlug}/records?limit=20\`**
  - \`200 OK\`: \`{ "ok": true, "items": [...], "limit": 20 }\` (clamped \`1..50\`, scoped strictly to \`session.userId\`)
- **\`PATCH /api/${safeSlug}/records/:id\`**
  - \`200 OK\`: Updated row owned by caller
  - \`403 Forbidden\`: Caller does not own record (IDOR guard)

## Design & Folder Structure
\`\`\`text
${safeSlug}-app/
├── db/
│   └── 001_${safeSlug}.sql
├── src/
│   ├── app/
│   │   ├── api/${safeSlug}/records/route.ts
│   │   └── page.tsx
│   ├── components/
│   │   └── RecordForm.tsx
│   └── lib/
│       ├── db.ts
│       └── validation.ts
└── tests/
    └── records.test.ts
\`\`\`
- **Mobile-First Layout (\`360px\`):** Single-column stacked form, \`44px\` touch targets, inline validation alerts (\`role="alert"\`), and zero horizontal scrolling.

## Step-by-Step Build Plan
1. **Day 1 — Schema & Rules:** Apply \`db/001_${safeSlug}.sql\`, verify \`CHECK\` constraints block \`0\` and negative amounts.
2. **Day 2 — Core API:** Build \`POST\` and \`GET\` route handlers with session auth, strict integer validation, and parameterized SQL.
3. **Day 3 — Concurrency & Idempotency:** Handle duplicate \`idempotency_key\` safely with \`ON CONFLICT\` / HTTP \`409\`.
4. **Day 4 — Mobile UI:** Connect form with \`loading\` button lock inside \`try/catch/finally\`, empty/error states, and accessible labels.
5. **Day 5 — Verification & Deploy:** Run unit tests covering happy path + \`0\`/\`-1\`/duplicate/auth-bypass cases, build cleanly, and deploy.

## Edge Cases & Security Checklist
- [ ] Reject \`0\`, negative numbers, floats, \`NaN\`, \`Infinity\`, and malformed JSON with HTTP \`400\`
- [ ] Prevent double-submit on UI (\`disabled={loading}\`) and server (\`idempotency_key UNIQUE\`)
- [ ] Always scope reads/writes to \`session.userId\` (block IDOR across accounts)
- [ ] Use parameterized SQL queries exclusively (zero string concatenation)
- [ ] Store money in integer paise (avoid IEEE-754 float rounding bugs)
- [ ] Add rate limiting (\`429\` + \`Retry-After\`) on mutating endpoints

## Starter Code
\`\`\`ts // src/app/api/${safeSlug}/records/route.ts
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid JSON object body." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const quantity = record.quantity;
  const amountPaise = record.amountPaise;
  const idempotencyKey =
    typeof record.idempotencyKey === "string" ? record.idempotencyKey.trim() : "";

  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    return NextResponse.json({ error: "quantity must be a positive integer." }, { status: 400 });
  }
  if (typeof amountPaise !== "number" || !Number.isInteger(amountPaise) || amountPaise < 0) {
    return NextResponse.json({ error: "amountPaise must be a non-negative integer." }, { status: 400 });
  }
  if (!idempotencyKey || idempotencyKey.length > 80) {
    return NextResponse.json({ error: "Valid idempotencyKey is required." }, { status: 400 });
  }

  return NextResponse.json(
    {
      ok: true,
      id: "rec_101",
      quantity,
      amountPaise,
      idempotencyKey,
      status: "confirmed",
    },
    { status: 201 }
  );
}
\`\`\``;
}
