"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Download,
  FileCode2,
  FolderArchive,
  GitBranch,
  KeyRound,
  Layers,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  ARCHITECT_FOLLOWUP_CHIPS,
  ARCHITECT_GOAL_TEMPLATE,
  ARCHITECT_MODES,
  ARCHITECT_STARTER_PROMPTS,
  ARCHITECT_TIER_CONFIGS,
  ARCHITECT_TIER_ORDER,
  parseArchitectBlueprint,
  type ArchitectCodeArtifact,
  type ArchitectMode,
  type ArchitectTier,
} from "../../domain/ai-architect";
import type { ClientAiSource } from "../roleloop/AiSourceBadge";
import {
  AI_KEY_UPDATED_EVENT,
  dispatchOpenAiKeyModal,
  type PersonalAiKeyMetaClient,
  type PersonalAiKeyQuotaClient,
} from "../roleloop/PersonalAiKeyModal";
import { AiStudioKeyGate } from "./AiStudioKeyGate";
import { GlassIrisOrb } from "./GlassIrisOrb";
import { RoleLoopHarnessPanel } from "../harness/RoleLoopHarnessPanel";
import { SmartSearchInput } from "../roleloop/SmartSearchInput";
import { getSmartAutocomplete, parseSmartQuery, removeSmartSpan, SMART_CHIP_KINDS } from "../../lib/smart-search";
import "./glass-iris.css";

const THREADS_STORAGE_KEY = "roleloop_ai_studio_threads_v1";
const MAX_THREADS = 25;

type ArtifactTabId = "overview" | "flow_design" | "schema_api" | "build_plan" | "code_files";

interface StudioMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  aiSource?: ClientAiSource;
  provider?: string | null;
  model?: string | null;
  failoverFrom?: string | null;
  failoverFromLabel?: string | null;
  keyLabel?: string | null;
  personalKeyError?: { code: string; message: string } | null;
  matchedProjectName?: string | null;
  matchedProjectNumber?: number | null;
}

interface StudioThread {
  id: string;
  title: string;
  mode: ArchitectMode;
  attachActiveProject: boolean;
  updatedAt: string;
  messages: StudioMessage[];
}

type PlaygroundLang = "java" | "python" | "js" | "sql" | "html";

function mapLanguageToPlayground(lang: string): PlaygroundLang | null {
  const l = lang.toLowerCase();
  if (l === "python" || l === "py") return "python";
  if (l === "java") return "java";
  if (l === "sql" || l === "postgresql" || l === "postgres" || l === "mysql") return "sql";
  if (l === "html" || l === "htm") return "html";
  if (
    l === "js" ||
    l === "javascript" ||
    l === "jsx" ||
    l === "ts" ||
    l === "typescript" ||
    l === "tsx"
  ) {
    return "js";
  }
  return null;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyThread(mode: ArchitectMode = "architecture"): StudioThread {
  return {
    id: makeId("studio"),
    title: "New Project Blueprint",
    mode,
    attachActiveProject: false,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function loadSavedThreads(): StudioThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && typeof t.id === "string" && Array.isArray(t.messages))
      .slice(0, MAX_THREADS) as StudioThread[];
  } catch {
    return [];
  }
}

function saveThreadsToStorage(threads: StudioThread[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      THREADS_STORAGE_KEY,
      JSON.stringify(threads.slice(0, MAX_THREADS))
    );
  } catch {
    // Storage full or unavailable
  }
}

function getProviderDisplayName(provider: string | null | undefined): string {
  if (provider === "gemini") return "Gemini";
  if (provider === "nvidia") return "NVIDIA NIM";
  if (provider === "groq") return "Groq";
  if (provider === "openrouter") return "OpenRouter";
  if (provider === "openai") return "OpenAI";
  return "AI Key";
}

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function readFirstNameFromCache(): string {
  if (typeof window === "undefined") return "Builder";
  try {
    const raw = window.localStorage.getItem("roleloop_user");
    if (!raw) return "Builder";
    const parsed = JSON.parse(raw) as { name?: string };
    const first = (parsed.name || "").trim().split(/\s+/)[0];
    return first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : "Builder";
  } catch {
    return "Builder";
  }
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const HTTP_METHOD_CLASSES: Record<string, string> = {
  GET: "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300",
  POST: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  PUT: "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  PATCH: "border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-300",
  DELETE: "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300",
};

function getHttpStatusClass(code: string): string | null {
  if (code === "200" || code === "201" || code === "204") {
    return "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
  }
  if (code === "400" || code === "409" || code === "429") {
    return "border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300";
  }
  if (code === "401" || code === "403" || code === "404" || code === "500") {
    return "border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300";
  }
  return null;
}

function isSafeMarkdownHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return null;
}

function renderInlineCodeToken(codeText: string, key: string): React.ReactNode {
  const methodMatch = codeText.match(/^(GET|POST|PUT|PATCH|DELETE)(\s+\S.*)?$/);
  if (methodMatch) {
    const method = methodMatch[1];
    const rest = methodMatch[2] ?? "";
    return (
      <span key={key} className="inline-flex max-w-full flex-wrap items-center gap-1 align-middle">
        <span
          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold leading-none ${
            HTTP_METHOD_CLASSES[method] || ""
          }`}
        >
          {method}
        </span>
        {rest.trim() && (
          <code className="rounded border border-[var(--line-soft)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink)] break-words">
            {rest.trim()}
          </code>
        )}
      </span>
    );
  }
  const statusClass = getHttpStatusClass(codeText.trim());
  if (statusClass) {
    return (
      <span
        key={key}
        className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${statusClass}`}
      >
        {codeText.trim()}
      </span>
    );
  }
  return (
    <code
      key={key}
      className="rounded border border-[var(--line-soft)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink)] break-words"
    >
      {codeText}
    </code>
  );
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  // Strictly safe React element rendering — ZERO dangerouslySetInnerHTML
  const tokens: React.ReactNode[] = [];
  const pattern = /(\[[^\]]+\]\(([^)\s]+)\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\b(?:GET|POST|PUT|PATCH|DELETE)\s+(?=\/[a-zA-Z0-9_/:.-]+)|\b(?:200|201|400|401|403|409|429)\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("[") && match[2] !== undefined) {
      const linkLabelMatch = raw.match(/^\[([^\]]+)\]/);
      const safeHref = isSafeMarkdownHref(match[2]);
      const linkLabel = linkLabelMatch?.[1] ?? safeHref ?? raw;
      if (safeHref) {
        const isExternal = /^https?:\/\//i.test(safeHref);
        tokens.push(
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={safeHref}
            {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="font-semibold text-[var(--accent)] underline decoration-[var(--accent)]/50 underline-offset-2 hover:decoration-[var(--accent)] break-words"
          >
            {linkLabel}
            {isExternal ? " ↗" : ""}
          </a>
        );
      } else {
        // Reject unsafe schemes (javascript:, data:, vbscript:) — render plain text only
        tokens.push(linkLabel);
      }
    } else if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-[var(--ink)]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(renderInlineCodeToken(raw.slice(1, -1), `${keyPrefix}-c-${idx}`));
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {raw.slice(1, -1)}
        </em>
      );
    } else if (/^(GET|POST|PUT|PATCH|DELETE)\s+$/.test(raw)) {
      const method = raw.trim();
      tokens.push(
        <span
          key={`${keyPrefix}-m-${idx}`}
          className={`mr-1 inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold leading-none ${
            HTTP_METHOD_CLASSES[method] || ""
          }`}
        >
          {method}
        </span>
      );
    } else {
      const statusClass = getHttpStatusClass(raw.trim());
      if (statusClass) {
        tokens.push(
          <span
            key={`${keyPrefix}-s-${idx}`}
            className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${statusClass}`}
          >
            {raw.trim()}
          </span>
        );
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = pattern.lastIndex;
    idx += 1;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function StudioCodeBlock({
  filename,
  language,
  code,
  onOpenInPlayground,
}: {
  filename?: string;
  language: string;
  code: string;
  onOpenInPlayground: (lang: string, code: string, title: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const pgLang = mapLanguageToPlayground(language);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="my-2.5 w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-[#262a42] bg-[#121626] text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#181d33] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-[#6366f1] to-[#38bdf8]" />
          <span className="truncate font-mono text-[11px] font-semibold text-slate-100">
            {filename || language || "code"}
          </span>
          {filename && language && (
            <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-300">
              {language}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {pgLang && (
            <button
              type="button"
              onClick={() => onOpenInPlayground(language, code, filename || `${language} snippet`)}
              className="gi-press inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/35 cursor-pointer"
            >
              <Code2 className="h-3 w-3" />
              Open in Playground
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="gi-press inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-white/20 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-indigo-300" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy Code"}
          </button>
        </div>
      </div>
      <pre className="gi-scroll w-full max-w-full overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function SafeMarkdownView({
  markdown,
  onOpenInPlayground,
}: {
  markdown: string;
  onOpenInPlayground: (lang: string, code: string, title: string) => void;
}) {
  const blocks = useMemo(() => {
    const out: Array<
      | { type: "code"; lang: string; filename?: string; content: string }
      | { type: "text"; content: string }
    > = [];
    const fenceRe = /```([^\n`]*)\r?\n([\s\S]*?)```/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = fenceRe.exec(markdown)) !== null) {
      if (m.index > last) {
        out.push({ type: "text", content: markdown.slice(last, m.index) });
      }
      const meta = (m[1] ?? "").trim();
      const code = (m[2] ?? "").replace(/\r?\n$/, "");
      const metaParts = meta.split(/\s+/).filter(Boolean);
      const lang = (metaParts[0] || "text").replace(/[^a-zA-Z0-9_+-]/g, "").toLowerCase();
      const rest = metaParts.slice(1).join(" ");
      const fileMatch = rest.match(/([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})/);
      out.push({
        type: "code",
        lang,
        filename: fileMatch?.[1]?.replace(/^\/+/, ""),
        content: code,
      });
      last = fenceRe.lastIndex;
    }
    if (last < markdown.length) {
      out.push({ type: "text", content: markdown.slice(last) });
    }
    return out;
  }, [markdown]);

  return (
    <div className="min-w-0 max-w-full space-y-2 text-[13px] leading-relaxed text-[var(--ink-2)]">
      {blocks.map((block, bi) => {
        if (block.type === "code") {
          return (
            <StudioCodeBlock
              key={`blk-c-${bi}`}
              language={block.lang}
              filename={block.filename}
              code={block.content}
              onOpenInPlayground={onOpenInPlayground}
            />
          );
        }

        const lines = block.content.split(/\r?\n/);
        const rendered: React.ReactNode[] = [];
        let li = 0;

        while (li < lines.length) {
          const line = lines[li];
          const trimmed = line.trim();
          if (!trimmed) {
            li += 1;
            continue;
          }

          if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
            const tableLines: string[] = [];
            while (li < lines.length && lines[li].trim().startsWith("|")) {
              tableLines.push(lines[li].trim());
              li += 1;
            }
            const parsedRows = tableLines
              .filter((row) => !/^\|[\s:|-]+\|$/.test(row))
              .map((row) =>
                row
                  .slice(1, -1)
                  .split("|")
                  .map((cell) => cell.trim())
              );
            if (parsedRows.length > 0) {
              const [header, ...bodyRows] = parsedRows;
              rendered.push(
                <div
                  key={`tbl-${bi}-${li}`}
                  className="gi-scroll my-2 w-full max-w-full overflow-x-auto rounded-xl border border-[var(--line-soft)] bg-[var(--surface)]"
                >
                  <table className="min-w-full border-collapse text-left text-[12px]">
                    <thead className="bg-[var(--paper-2)] text-[var(--ink)]">
                      <tr>
                        {header.map((cell, ci) => (
                          <th
                            key={ci}
                            className="border-b border-[var(--line-soft)] px-3 py-2 font-bold"
                          >
                            {renderInlineMarkdown(cell, `th-${bi}-${li}-${ci}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bodyRows.map((row, ri) => (
                        <tr
                          key={ri}
                          className="border-b border-[var(--line-soft)] last:border-b-0 even:bg-[var(--paper)]/45 hover:bg-[var(--hover)] transition-colors"
                        >
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-3 py-2 align-top">
                              {renderInlineMarkdown(cell, `td-${bi}-${li}-${ri}-${ci}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            continue;
          }

          const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
          if (hMatch) {
            const lvl = hMatch[1].length;
            const title = hMatch[2];
            if (lvl <= 2) {
              rendered.push(
                <h3
                  key={`h-${bi}-${li}`}
                  className="mt-3.5 mb-1 border-b border-[var(--line-soft)] pb-1 text-[14.5px] font-extrabold tracking-tight text-[var(--ink)]"
                >
                  {renderInlineMarkdown(title, `h-${bi}-${li}`)}
                </h3>
              );
            } else {
              rendered.push(
                <h4
                  key={`h-${bi}-${li}`}
                  className="mt-2.5 mb-0.5 text-[13px] font-bold text-[var(--ink)]"
                >
                  {renderInlineMarkdown(title, `h-${bi}-${li}`)}
                </h4>
              );
            }
            li += 1;
            continue;
          }

          if (trimmed.startsWith(">")) {
            const qText = trimmed.replace(/^>\s?/, "");
            rendered.push(
              <div
                key={`q-${bi}-${li}`}
                className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/8 px-3 py-2 text-[12px] text-[var(--ink-2)]"
              >
                {renderInlineMarkdown(qText, `q-${bi}-${li}`)}
              </div>
            );
            li += 1;
            continue;
          }

          const cbMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
          if (cbMatch) {
            const checked = cbMatch[1].toLowerCase() === "x";
            rendered.push(
              <div key={`cb-${bi}-${li}`} className="flex items-start gap-2 pl-1">
                <CheckSquare
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    checked ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                  }`}
                />
                <span className="min-w-0 flex-1 break-words">
                  {renderInlineMarkdown(cbMatch[2], `cb-${bi}-${li}`)}
                </span>
              </div>
            );
            li += 1;
            continue;
          }

          const bulletMatch = trimmed.match(/^([-*]|\d+\.)\s+(.+)$/);
          if (bulletMatch) {
            const marker = bulletMatch[1];
            const isNumbered = /^\d+\.$/.test(marker);
            rendered.push(
              <div key={`li-${bi}-${li}`} className="flex items-start gap-2 pl-1.5">
                <span
                  className={`shrink-0 font-mono text-[11px] font-bold ${
                    isNumbered
                      ? "mt-0.5 text-[var(--accent)]"
                      : "mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                  }`}
                >
                  {isNumbered ? marker : ""}
                </span>
                <span className="min-w-0 flex-1 break-words">
                  {renderInlineMarkdown(bulletMatch[2], `li-${bi}-${li}`)}
                </span>
              </div>
            );
            li += 1;
            continue;
          }

          rendered.push(
            <p key={`p-${bi}-${li}`} className="break-words">
              {renderInlineMarkdown(trimmed, `p-${bi}-${li}`)}
            </p>
          );
          li += 1;
        }

        return (
          <div key={`blk-t-${bi}`} className="min-w-0 space-y-1.5">
            {rendered}
          </div>
        );
      })}
    </div>
  );
}

const HERO_QUICK_CARDS: Array<{
  title: string;
  subtitle: string;
  mode: ArchitectMode;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
}> = [
  {
    title: "Full Architecture",
    subtitle: "Design system flow & boundaries",
    mode: "architecture",
    prompt: "Build an AI RAG PDF Chat app architecture using free Gemini/Groq APIs",
    icon: GitBranch,
    iconClass: "text-[#4f46e5] dark:text-indigo-300 bg-[#4f46e5]/10 border-[#4f46e5]/25",
  },
  {
    title: "DB Schema & APIs",
    subtitle: "PostgreSQL DDL & REST contracts",
    mode: "schema_api",
    prompt: "Design a complete end-to-end E-Commerce backend & database schema",
    icon: Database,
    iconClass: "text-[#7c48f0] dark:text-violet-300 bg-[#7c48f0]/10 border-[#7c48f0]/25",
  },
  {
    title: "Project Ideas & Code",
    subtitle: "Unique capstones + starter code",
    mode: "ideas",
    prompt: "Give me 3 unique full-stack project ideas with architecture & tech stack",
    icon: Sparkles,
    iconClass: "text-[#2f6bff] dark:text-sky-300 bg-[#2f6bff]/10 border-[#2f6bff]/25",
  },
];

export function AiArchitectConsole() {
  const router = useRouter();

  const [threads, setThreads] = useState<StudioThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [artifactOpen, setArtifactOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"chat" | "artifact">("chat");
  const [artifactTab, setArtifactTab] = useState<ArtifactTabId>("overview");
  const [artifactExpanded, setArtifactExpanded] = useState(false);
  const [harnessOpen, setHarnessOpen] = useState(false);
  const [selectedCodeId, setSelectedCodeId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const [tier, setTier] = useState<ArchitectTier>("eco");
  const [useLocalOllama, setUseLocalOllama] = useState(false);
  const [ollamaModel, setOllamaModel] = useState("qwen2.5-coder:7b");
  const [promptInput, setPromptInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [copiedFileId, setCopiedFileId] = useState<string | null>(null);
  const [copiedBlueprint, setCopiedBlueprint] = useState(false);
  const [lowQuotaDismissed, setLowQuotaDismissed] = useState(false);
  const [firstName, setFirstName] = useState("Builder");

  const [checkingKey, setCheckingKey] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [keyMeta, setKeyMeta] = useState<PersonalAiKeyMetaClient>({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
    keys: [],
  });

  const abortRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFirstName(readFirstNameFromCache());
    const saved = loadSavedThreads();
    if (saved.length > 0) {
      setThreads(saved);
      setActiveThreadId(saved[0].id);
    } else {
      const initial = createEmptyThread("architecture");
      setThreads([initial]);
      setActiveThreadId(initial.id);
    }
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    try {
      const prefill = window.sessionStorage.getItem("roleloop_ai_studio_prefill");
      if (prefill && prefill.trim()) {
        window.sessionStorage.removeItem("roleloop_ai_studio_prefill");
        setPromptInput(prefill.trim());
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (threads.length > 0) {
      saveThreadsToStorage(threads);
    }
  }, [threads]);

  const refreshKeyMeta = useCallback(async () => {
    try {
      const res = await fetch("/api/ai-key", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PersonalAiKeyMetaClient;
        setKeyMeta(data);
        if (data.configured) setGateError(null);
      } else {
        setKeyMeta({
          configured: false,
          provider: null,
          maskedHint: null,
          updatedAt: null,
          keys: [],
        });
      }
    } catch {
      // keep locked cleanly on network error
    } finally {
      setCheckingKey(false);
    }
  }, []);

  useEffect(() => {
    void refreshKeyMeta();
    const onKeyUpdated = (event: Event) => {
      const custom = event as CustomEvent<PersonalAiKeyMetaClient>;
      if (custom.detail) {
        setKeyMeta(custom.detail);
        if (custom.detail.configured) {
          setGateError(null);
        } else {
          abortRef.current?.abort();
          setStreaming(false);
        }
      } else {
        void refreshKeyMeta();
      }
    };
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);
    return () => {
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdated);
    };
  }, [refreshKeyMeta]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null,
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, searchQuery]);

  const recentNonEmptyThreads = useMemo(
    () => threads.filter((t) => t.messages.length > 0).slice(0, 4),
    [threads]
  );

  const latestAssistantMessage = useMemo(() => {
    if (!activeThread) return null;
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      if (activeThread.messages[i].role === "assistant") {
        return activeThread.messages[i];
      }
    }
    return null;
  }, [activeThread]);

  const parsedBlueprint = useMemo(
    () => parseArchitectBlueprint(latestAssistantMessage?.content ?? ""),
    [latestAssistantMessage?.content]
  );

  const selectedCodeFile: ArchitectCodeArtifact | null = useMemo(() => {
    if (parsedBlueprint.codeFiles.length === 0) return null;
    return (
      parsedBlueprint.codeFiles.find((f) => f.id === selectedCodeId) ??
      parsedBlueprint.codeFiles[0]
    );
  }, [parsedBlueprint.codeFiles, selectedCodeId]);

  const isEmptyWelcome = !activeThread || activeThread.messages.length === 0;

  useEffect(() => {
    if (streaming && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [latestAssistantMessage?.content, streaming]);

  const updateActiveThread = useCallback(
    (updater: (thread: StudioThread) => StudioThread) => {
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThreadId ? updater(t) : t))
      );
    },
    [activeThreadId]
  );

  const handleNewThread = useCallback(
    (mode?: ArchitectMode) => {
      abortRef.current?.abort();
      setStreaming(false);
      const fresh = createEmptyThread(mode ?? activeThread?.mode ?? "architecture");
      setThreads((prev) => [fresh, ...prev].slice(0, MAX_THREADS));
      setActiveThreadId(fresh.id);
      setSelectedCodeId(null);
      setArtifactTab("overview");
      setArtifactExpanded(false);
      setMobileSidebarOpen(false);
      setMobilePane("chat");
    },
    [activeThread?.mode]
  );

  const handleDeleteThread = useCallback(
    (id: string) => {
      setThreads((prev) => {
        const next = prev.filter((t) => t.id !== id);
        if (next.length === 0) {
          const replacement = createEmptyThread("architecture");
          setActiveThreadId(replacement.id);
          return [replacement];
        }
        if (id === activeThreadId) {
          setActiveThreadId(next[0].id);
        }
        return next;
      });
    },
    [activeThreadId]
  );

  const handleRenameSubmit = useCallback(
    (id: string) => {
      const cleaned = renameDraft.trim().slice(0, 64);
      if (cleaned) {
        setThreads((prev) =>
          prev.map((t) => (t.id === id ? { ...t, title: cleaned } : t))
        );
      }
      setRenamingId(null);
      setRenameDraft("");
    },
    [renameDraft]
  );

  const handleOpenInPlayground = useCallback(
    (lang: string, code: string, title: string) => {
      const mapped = mapLanguageToPlayground(lang);
      if (!mapped) return;
      try {
        window.sessionStorage.setItem(
          "roleloop_pg_handoff",
          JSON.stringify({ lang: mapped, code, title })
        );
      } catch {
        // ignore storage error
      }
      router.push(`/playground?from=learn&lang=${mapped}`);
    },
    [router]
  );

  const handleCopyBlueprint = useCallback(() => {
    if (!parsedBlueprint.rawMarkdown) return;
    void navigator.clipboard?.writeText(parsedBlueprint.rawMarkdown).then(() => {
      setCopiedBlueprint(true);
      window.setTimeout(() => setCopiedBlueprint(false), 1600);
    });
  }, [parsedBlueprint.rawMarkdown]);

  const handlePrintBlueprint = useCallback(() => {
    if (typeof window !== "undefined") {
      window.print();
    }
  }, []);

  const handleDownloadBlueprint = useCallback(() => {
    if (!parsedBlueprint.rawMarkdown) return;
    const blob = new Blob([parsedBlueprint.rawMarkdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeTitle = (activeThread?.title || "roleloop-blueprint")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${safeTitle || "roleloop-blueprint"}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [parsedBlueprint.rawMarkdown, activeThread?.title]);

  const handleDownloadStarterZip = useCallback(async () => {
    if (parsedBlueprint.codeFiles.length === 0) return;
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    const usedNames = new Set<string>();
    for (let i = 0; i < parsedBlueprint.codeFiles.length; i++) {
      const f = parsedBlueprint.codeFiles[i];
      let rel = (f.filename || `file-${i + 1}.txt`)
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .split("/")
        .filter((seg) => seg && seg !== "." && seg !== "..")
        .join("/");
      if (!rel) rel = `file-${i + 1}.txt`;
      if (usedNames.has(rel)) rel = `file-${i + 1}-${rel.split("/").pop()}`;
      usedNames.add(rel);
      zip.file(rel, f.code);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeTitle = (activeThread?.title || "roleloop-starter")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${safeTitle || "roleloop-starter"}-starter.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [parsedBlueprint.codeFiles, activeThread?.title]);

  const handleCopyArtifactFile = useCallback((file: ArchitectCodeArtifact) => {
    void navigator.clipboard?.writeText(file.code).then(() => {
      setCopiedFileId(file.id);
      window.setTimeout(() => setCopiedFileId(null), 1600);
    });
  }, []);

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  }, []);

  const sendPrompt = useCallback(
    async (
      rawText: string,
      options?: { modeOverride?: ArchitectMode; replaceLastAssistant?: boolean }
    ) => {
      const text = rawText.trim();
      if (!text || streaming || !activeThread) return;

      const effectiveMode = options?.modeOverride ?? activeThread.mode;
      const targetThreadId = activeThread.id;
      const assistantId = makeId("asst");
      const nowIso = new Date().toISOString();

      const priorMessages = options?.replaceLastAssistant
        ? activeThread.messages.slice(0, -1)
        : activeThread.messages;

      const historyPayload = priorMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 1600),
      }));

      const nextMessages: StudioMessage[] = options?.replaceLastAssistant
        ? [
            ...priorMessages,
            { id: assistantId, role: "assistant", content: "", createdAt: nowIso },
          ]
        : [
            ...priorMessages,
            { id: makeId("usr"), role: "user", content: text, createdAt: nowIso },
            { id: assistantId, role: "assistant", content: "", createdAt: nowIso },
          ];

      const shouldRename =
        activeThread.title === "New Project Blueprint" && !options?.replaceLastAssistant;
      const nextTitle = shouldRename ? text.slice(0, 44) : activeThread.title;

      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                title: nextTitle,
                mode: effectiveMode,
                updatedAt: nowIso,
                messages: nextMessages,
              }
            : t
        )
      );
      setPromptInput("");
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const patchAssistant = (patch: Partial<StudioMessage> & { append?: string }) => {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== targetThreadId) return t;
            return {
              ...t,
              updatedAt: new Date().toISOString(),
              messages: t.messages.map((m) => {
                if (m.id !== assistantId) return m;
                const { append, ...rest } = patch;
                return {
                  ...m,
                  ...rest,
                  content: append !== undefined ? m.content + append : rest.content ?? m.content,
                };
              }),
            };
          })
        );
      };

      try {
        // Optional browser-direct Local Ollama mode (strictly client-side; zero server SSRF impact)
        if (useLocalOllama) {
          patchAssistant({ aiSource: "personal_key", provider: "ollama", model: ollamaModel });
          const ollamaRes = await fetch("http://localhost:11434/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              model: ollamaModel.trim() || "qwen2.5-coder:7b",
              temperature: ARCHITECT_TIER_CONFIGS[tier].temperature,
              messages: [
                {
                  role: "system",
                  content:
                    "You are RoleLoop AI Studio (Local Ollama). Output structured Markdown blueprints with ## Overview & Ideas, ## Architecture Flow, ## Database Schema & Indexes, ## API Endpoints & Validation, ## Design & Folder Structure, ## Step-by-Step Build Plan, ## Edge Cases & Security Checklist, and ## Starter Code.",
                },
                ...historyPayload.slice(-ARCHITECT_TIER_CONFIGS[tier].historyTurns).map((h) => ({
                  role: h.role,
                  content: h.content.slice(0, ARCHITECT_TIER_CONFIGS[tier].historyChars),
                })),
                { role: "user", content: text },
              ],
            }),
          });
          if (!ollamaRes.ok) {
            patchAssistant({
              content: `Local Ollama returned HTTP ${ollamaRes.status}. Ensure Ollama is running on http://localhost:11434 with model "${ollamaModel}" pulled.`,
              aiSource: "personal_key",
            });
            return;
          }
          const ollamaJson = (await ollamaRes.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const out = ollamaJson.choices?.[0]?.message?.content?.trim() ?? "";
          patchAssistant({
            content:
              out ||
              "Local Ollama returned an empty response. Switch back to your Key Ring or check the model.",
            aiSource: "personal_key",
            provider: "ollama",
            model: ollamaModel,
          });
          return;
        }

        const response = await fetch("/api/ai-architect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            mode: effectiveMode,
            tier,
            attachActiveProject: activeThread.attachActiveProject,
            history: historyPayload,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errJson = (await response.json().catch(() => ({}))) as {
            error?: string;
            code?: string;
          };
          if (response.status === 403 && errJson.code === "api_key_required") {
            setGateError(
              errJson.error ||
                "Connect a valid personal API key to unlock RoleLoop AI Studio."
            );
            setKeyMeta({
              configured: false,
              provider: null,
              maskedHint: null,
              updatedAt: null,
              keys: [],
            });
            return;
          }
          patchAssistant({
            content: `${errJson.error || `Request failed (HTTP ${response.status}). Please verify your personal API key and try again.`}`,
            aiSource: "personal_key",
          });
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          patchAssistant({
            content: "Streaming response unavailable. Please retry.",
            aiSource: "personal_key",
          });
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const line = rawEvent
              .split("\n")
              .find((l) => l.startsWith("data:"));
            if (!line) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;

            try {
              const payload = JSON.parse(jsonText) as {
                type?: "meta" | "delta" | "done" | "error";
                text?: string;
                message?: string;
                aiSource?: ClientAiSource;
                provider?: string | null;
                credentialId?: string | null;
                keyLabel?: string | null;
                model?: string | null;
                failoverFrom?: string | null;
                failoverFromLabel?: string | null;
                quota?: PersonalAiKeyQuotaClient | null;
                personalKeyError?: { code: string; message: string } | null;
                matchedProjectName?: string | null;
                matchedProjectNumber?: number | null;
              };

              const syncQuotaMeta = (
                credId?: string | null,
                prov?: string | null,
                nextQuota?: PersonalAiKeyQuotaClient | null
              ) => {
                if (!nextQuota) return;
                setKeyMeta((prev) => {
                  const updatedKeys = (prev.keys ?? []).map((k) => {
                    const matched = credId ? k.id === credId : prov ? k.provider === prov && k.isPrimary : false;
                    return matched ? { ...k, quota: nextQuota } : k;
                  });
                  const nextMeta: PersonalAiKeyMetaClient = { ...prev, keys: updatedKeys };
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent(AI_KEY_UPDATED_EVENT, { detail: nextMeta }));
                  }
                  return nextMeta;
                });
                if (nextQuota.status === "low" || nextQuota.status === "cooldown") {
                  setLowQuotaDismissed(false);
                }
              };

              if (payload.type === "meta") {
                patchAssistant({
                  aiSource: payload.aiSource,
                  provider: payload.provider ?? null,
                  ...(payload.keyLabel ? { keyLabel: payload.keyLabel } : {}),
                  ...(payload.failoverFrom ? { failoverFrom: payload.failoverFrom } : {}),
                  ...(payload.failoverFromLabel ? { failoverFromLabel: payload.failoverFromLabel } : {}),
                  personalKeyError: payload.personalKeyError ?? null,
                  matchedProjectName: payload.matchedProjectName ?? null,
                  matchedProjectNumber: payload.matchedProjectNumber ?? null,
                });
                syncQuotaMeta(payload.credentialId, payload.provider, payload.quota);
              } else if (payload.type === "delta" && payload.text) {
                patchAssistant({ append: payload.text });
              } else if (payload.type === "done") {
                patchAssistant({
                  aiSource: payload.aiSource,
                  provider: payload.provider ?? null,
                  ...(payload.keyLabel ? { keyLabel: payload.keyLabel } : {}),
                  model: payload.model ?? null,
                  ...(payload.failoverFrom ? { failoverFrom: payload.failoverFrom } : {}),
                  ...(payload.failoverFromLabel ? { failoverFromLabel: payload.failoverFromLabel } : {}),
                  personalKeyError: payload.personalKeyError ?? null,
                  matchedProjectName: payload.matchedProjectName ?? null,
                  matchedProjectNumber: payload.matchedProjectNumber ?? null,
                });
                syncQuotaMeta(payload.credentialId, payload.provider, payload.quota);
              } else if (payload.type === "error") {
                patchAssistant({
                  personalKeyError: payload.personalKeyError ?? {
                    code: "error",
                    message: payload.message || "Your API key returned an error.",
                  },
                  append: `\n\n${payload.message || "Stream interrupted. Check or replace your personal API key."}`,
                });
                syncQuotaMeta(payload.credentialId, payload.provider, payload.quota);
              }
            } catch {
              // ignore malformed chunk
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          patchAssistant({ append: "\n\n*(Generation stopped)*" });
        } else {
          patchAssistant({
            content:
              "Could not reach RoleLoop AI Studio right now. Check your connection and retry.",
            aiSource: "personal_key",
          });
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [activeThread, streaming, tier, useLocalOllama, ollamaModel]
  );

  const handleRegenerate = useCallback(() => {
    if (!activeThread || streaming) return;
    let lastUserText = "";
    for (let i = activeThread.messages.length - 1; i >= 0; i--) {
      if (activeThread.messages[i].role === "user") {
        lastUserText = activeThread.messages[i].content;
        break;
      }
    }
    if (lastUserText) {
      void sendPrompt(lastUserText, { replaceLastAssistant: true });
    }
  }, [activeThread, streaming, sendPrompt]);

  const artifactTabs: Array<{
    id: ArtifactTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    hasData: boolean;
  }> = [
    {
      id: "overview",
      label: "Overview",
      icon: Sparkles,
      hasData: Boolean(parsedBlueprint.sections.overview),
    },
    {
      id: "flow_design",
      label: "Flow & Design",
      icon: GitBranch,
      hasData: Boolean(
        parsedBlueprint.sections.architectureFlow || parsedBlueprint.sections.designAndFolders
      ),
    },
    {
      id: "schema_api",
      label: "Schema & APIs",
      icon: Database,
      hasData: Boolean(
        parsedBlueprint.sections.databaseSchema || parsedBlueprint.sections.apiEndpoints
      ),
    },
    {
      id: "build_plan",
      label: "Build Plan",
      icon: ListChecks,
      hasData: Boolean(
        parsedBlueprint.sections.buildPlan || parsedBlueprint.sections.edgeCasesSecurity
      ),
    },
    {
      id: "code_files",
      label: `Code Files (${parsedBlueprint.codeFiles.length})`,
      icon: FileCode2,
      hasData: parsedBlueprint.codeFiles.length > 0,
    },
  ];

  // Mandatory 1st-screen loading & API Key Gate
  if (checkingKey) {
    return (
      <div
        className="gi-studio flex min-h-[calc(100dvh-var(--header-height))] w-full items-center justify-center p-6"
        aria-busy="true"
      >
        <div className="gi-top-glow" />
        <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] px-5 py-3.5 text-xs font-bold text-[var(--ink)] shadow-[var(--sh)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
          Checking your personal API key...
        </div>
      </div>
    );
  }

  if (!keyMeta.configured) {
    return (
      <AiStudioKeyGate
        initialError={gateError}
        onUnlocked={(meta) => {
          setGateError(null);
          setKeyMeta(meta);
        }}
      />
    );
  }

  const primaryKeyEntry = keyMeta.keys?.[0] ?? null;
  const primaryQuota = primaryKeyEntry?.quota ?? null;
  const backupKeyCount = Math.max(0, (keyMeta.keys?.length ?? 0) - 1);
  const showLowQuotaBanner =
    !useLocalOllama &&
    !lowQuotaDismissed &&
    Boolean(primaryQuota && (primaryQuota.status === "low" || primaryQuota.status === "cooldown"));

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-extrabold tracking-tight text-[var(--ink)]">
            Projects
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close projects drawer"
          className="gi-press inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] lg:hidden cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-2 border-b border-[var(--line-soft)] p-2.5">
        <button
          type="button"
          onClick={() => handleNewThread()}
          className="btn-gloss flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs"
          data-tone="indigo"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>

        <div className="flex h-11 lg:h-9 items-center gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 focus-within:border-[var(--accent)]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" />
          <SmartSearchInput
            value={searchQuery}
            onValueChange={setSearchQuery}
            ghost={getSmartAutocomplete(searchQuery)}
            placeholder="Smart search chats..."
            aria-label="Search project chats"
            explain={false}
            className="h-full flex-1"
            inputClassName="h-full text-xs font-medium"
          />
        </div>
      </div>

      <div className="border-b border-[var(--line-soft)] p-2.5">
        <p className="mb-1.5 px-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
          Focus Mode
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {ARCHITECT_MODES.map((m) => {
            const active = activeThread?.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateActiveThread((t) => ({ ...t, mode: m.id }))}
                title={m.description}
                className={`gi-press rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold leading-tight cursor-pointer ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]"
                    : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)]"
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            updateActiveThread((t) => ({
              ...t,
              attachActiveProject: !t.attachActiveProject,
            }))
          }
          className={`gi-press mt-2 flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
            activeThread?.attachActiveProject
              ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-[var(--accent)]"
              : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
          }`}
        >
          <span className="truncate">
            {activeThread?.attachActiveProject
              ? "Project Context Attached"
              : "Custom New Project"}
          </span>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
              activeThread?.attachActiveProject
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--paper-2)] text-[var(--ink-3)]"
            }`}
          >
            {activeThread?.attachActiveProject ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      <div className="gi-scroll min-h-0 flex-1 overflow-y-auto p-2 space-y-1">
        <p className="px-1.5 pb-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
          Saved Chats ({filteredThreads.length})
        </p>
        {filteredThreads.length === 0 && (
          <p className="px-2 py-4 text-center text-[11px] text-[var(--ink-3)]">
            No matching project threads.
          </p>
        )}
        {filteredThreads.map((t) => {
          const isCurrent = t.id === activeThreadId;
          return (
            <div
              key={t.id}
              className={`group flex items-center gap-1 rounded-xl border px-2.5 py-2 transition-colors ${
                isCurrent
                  ? "border-[var(--accent)]/50 bg-[var(--accent)]/8"
                  : "border-transparent hover:border-[var(--line-soft)] hover:bg-[var(--hover)]"
              }`}
            >
              {renamingId === t.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRenameSubmit(t.id);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1"
                >
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => handleRenameSubmit(t.id)}
                    aria-label="Rename project thread"
                    className="min-w-0 flex-1 rounded border border-[var(--accent)] bg-[var(--surface)] px-1.5 py-0.5 text-xs text-[var(--ink)] focus:outline-none"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId(t.id);
                    setSelectedCodeId(null);
                    setMobileSidebarOpen(false);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="truncate text-xs font-semibold text-[var(--ink)]">
                    {t.title}
                  </div>
                  <div className="truncate font-mono text-[9.5px] text-[var(--ink-3)]">
                    {t.messages.length} msgs · {t.mode.replace("_", " ")}
                  </div>
                </button>
              )}
              <button
                type="button"
                aria-label={`Rename ${t.title}`}
                onClick={() => {
                  setRenamingId(t.id);
                  setRenameDraft(t.title);
                }}
                className="gi-press inline-flex h-8 w-8 lg:h-6 lg:w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-3)] opacity-70 hover:bg-[var(--paper-2)] hover:text-[var(--ink)] lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${t.title}`}
                onClick={() => handleDeleteThread(t.id)}
                className="gi-press inline-flex h-8 w-8 lg:h-6 lg:w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-3)] opacity-70 hover:bg-red-500/15 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Compact Key Ring · % Left Footer Card (keeps sub-header decluttered!) */}
      <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--paper)]/70 p-2.5">
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <KeyRound
                className={`h-3.5 w-3.5 shrink-0 ${
                  primaryQuota?.status === "cooldown"
                    ? "text-rose-500"
                    : primaryQuota?.status === "low"
                      ? "text-amber-500"
                      : "text-[var(--success)]"
                }`}
              />
              <span className="truncate text-[11px] font-extrabold text-[var(--ink)]">
                {primaryKeyEntry?.label || getProviderDisplayName(keyMeta.provider)}
              </span>
            </div>
            {backupKeyCount > 0 && (
              <span className="shrink-0 rounded-full bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--ink-3)]">
                +{backupKeyCount} backup{backupKeyCount > 1 ? "s" : ""}
              </span>
            )}
          </div>

          {primaryQuota && (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ${
                    primaryQuota.status === "cooldown"
                      ? "bg-rose-500"
                      : primaryQuota.status === "low"
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, primaryQuota.remainingPct))}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-1 text-[9.5px] text-[var(--ink-3)]">
                <span className="truncate">
                  {primaryQuota.status === "cooldown"
                    ? "Cooldown · 0%"
                    : primaryQuota.trackingMode === "live_headers"
                      ? `${primaryQuota.remainingPct}% left`
                      : `~Est. ${primaryQuota.remainingPct}% left`}
                </span>
                {primaryQuota.resetLabel && (
                  <span className="shrink-0 font-mono">{primaryQuota.resetLabel}</span>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={dispatchOpenAiKeyModal}
            className="gi-press w-full rounded-lg border border-[var(--line-mid)] bg-[var(--paper)] py-1.5 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
          >
            Manage Keys
          </button>
        </div>
      </div>
    </div>
  );

  const renderLowQuotaBanner = () =>
    showLowQuotaBanner && primaryQuota ? (
      <div
        role="status"
        className={`mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
          primaryQuota.status === "cooldown"
            ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200"
            : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {primaryKeyEntry?.label || getProviderDisplayName(keyMeta.provider)}{" "}
            {primaryQuota.status === "cooldown"
              ? "hit HTTP 429 cooldown — backup keys will auto-rotate."
              : `is low (${primaryQuota.remainingPct}% left).`}
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={dispatchOpenAiKeyModal}
            className="gi-press rounded-md border border-current/30 bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink)] cursor-pointer"
          >
            Add Backup Key
          </button>
          <button
            type="button"
            onClick={() => setLowQuotaDismissed(true)}
            aria-label="Dismiss low quota alert"
            className="rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    ) : null;

  const renderComposer = (variant: "hero" | "docked") => (
    <div className="w-full min-w-0">
      {renderLowQuotaBanner()}
      <form
      onSubmit={(e) => {
        e.preventDefault();
        void sendPrompt(promptInput);
      }}
      className={`gi-composer-border w-full ${variant === "hero" ? "p-3.5" : "p-2.5"}`}
    >
      <textarea
        rows={variant === "hero" ? 2 : 1}
        value={promptInput}
        onChange={(e) => setPromptInput(e.target.value)}
        onKeyDown={(e) => {
          const ghost = getSmartAutocomplete(promptInput);
          const atEnd = e.currentTarget.selectionStart === promptInput.length;
          if (e.key === "Tab" && ghost && atEnd) {
            e.preventDefault();
            setPromptInput(promptInput + ghost + " ");
            return;
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void sendPrompt(promptInput);
          }
        }}
        placeholder="Ask Anything... (smart search: postgres auth api -java)"
        aria-label="AI Studio prompt"
        className={`w-full min-w-0 resize-none bg-transparent text-[13.5px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none ${
          variant === "hero" ? "min-h-[54px]" : "max-h-28 min-h-[36px]"
        }`}
      />
      {(() => {
        const ghost = getSmartAutocomplete(promptInput);
        const chips = parseSmartQuery(promptInput).chips;
        if (!ghost && chips.length === 0) return null;
        return (
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
            {chips.slice(0, 6).map((c, i) => (
              <button
                key={`${c.value}-${c.start}-${i}`}
                type="button"
                onClick={() => setPromptInput(removeSmartSpan(promptInput, c.start, c.end))}
                title={`Remove ${c.label}`}
                aria-label={`Remove smart token ${c.label}`}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--line-soft)] bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--line-mid)] cursor-pointer transition-colors"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: c.negated
                      ? "#e11d48"
                      : SMART_CHIP_KINDS[c.type].lightTone,
                  }}
                />
                <span>
                  {c.negated ? "not " : ""}
                  {c.label}
                </span>
                <X className="h-2.5 w-2.5 opacity-60" />
              </button>
            ))}
            {ghost && (
              <button
                type="button"
                onClick={() => setPromptInput(promptInput + ghost + " ")}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--accent)]/40 bg-[var(--accent)]/8 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)] cursor-pointer hover:bg-[var(--accent)]/14"
              >
                <span>{promptInput.split(/\s+/).pop() || ""}{ghost}</span>
                <span className="font-mono text-[9.5px] opacity-80">Tab</span>
              </button>
            )}
          </div>
        );
      })()}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNewThread()}
            title="New Project Chat"
            aria-label="New Project Chat"
            className="gi-press inline-flex h-10 w-10 lg:h-7 lg:w-7 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <label className="relative inline-flex items-center">
            <span className="sr-only">Reasoning tier</span>
            <select
              aria-label="Reasoning tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as ArchitectTier)}
              className="min-h-[38px] lg:h-7 max-w-[215px] appearance-none rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] pl-2.5 pr-6 text-[11px] font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none cursor-pointer sm:max-w-none"
            >
              {ARCHITECT_TIER_ORDER.map((tid) => (
                <option key={tid} value={tid}>
                  {ARCHITECT_TIER_CONFIGS[tid].label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[var(--ink-3)]" />
          </label>

          <span className="hidden items-center rounded-lg border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-2 py-1 text-[10.5px] font-semibold text-[var(--accent)] sm:inline-flex">
            {ARCHITECT_TIER_CONFIGS[tier].badge}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {streaming ? (
            <button
              type="button"
              onClick={handleStopStreaming}
              aria-label="Stop Generating"
              className="gi-press inline-flex h-10 lg:h-8 items-center gap-1.5 rounded-xl border border-red-500/45 bg-red-500/15 px-3 text-[11px] font-bold text-red-700 dark:text-red-200 hover:bg-red-500/25 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!promptInput.trim()}
              aria-label="Send prompt"
              className="btn-gloss inline-flex h-10 w-10 lg:h-8 lg:w-8 items-center justify-center !rounded-xl !p-0 disabled:opacity-35"
              data-tone="indigo"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Minimal hint line + optional laptop Local Ollama toggle */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--ink-3)]">
        <span className="truncate">
          {useLocalOllama
            ? "Browser-direct Ollama (localhost:11434) · Unlimited ₹0 on laptops"
            : ARCHITECT_TIER_CONFIGS[tier].hint}
        </span>
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={() => setPromptInput(ARCHITECT_GOAL_TEMPLATE)}
            title="Insert Principal Engineer project goal template"
            className="text-[10px] font-semibold text-[var(--accent)] underline-offset-2 hover:underline cursor-pointer"
          >
            Spec Template
          </button>
          <span className="text-[var(--line-mid)]" aria-hidden="true">
            ·
          </span>
          {useLocalOllama && (
            <input
              type="text"
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              aria-label="Local Ollama model"
              placeholder="qwen2.5-coder:7b"
              className="w-32 rounded border border-[var(--line-mid)] bg-[var(--paper)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
          )}
          <button
            type="button"
            onClick={() => setUseLocalOllama((o) => !o)}
            title="Works on laptops with Ollama installed; mobile students use Free Key Ring."
            className={`text-[10px] font-semibold underline-offset-2 hover:underline cursor-pointer ${
              useLocalOllama ? "text-[var(--accent)]" : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            {useLocalOllama ? "Switch to Key Ring" : "Use Local Ollama"}
          </button>
        </div>
      </div>
    </form>
    </div>
  );

  return (
    <div className="gi-studio flex h-[calc(100dvh-var(--header-height)-env(safe-area-inset-top,0px))] lg:h-[calc(100dvh-var(--header-height))] w-full min-w-0 max-w-full flex-col overflow-hidden pb-[calc(62px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <div className="gi-top-glow" />

      {/* Minimal Integrated Sub-Header (NO duplicate Key pill, NO Hide Menus, NO breadcrumb clutter) */}
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface)]/85 px-2.5 py-2 backdrop-blur-md sm:px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 1024) {
                setMobileSidebarOpen(true);
              } else {
                setSidebarOpen((s) => !s);
              }
            }}
            aria-label={sidebarOpen ? "Hide projects sidebar" : "Show projects sidebar"}
            title={sidebarOpen ? "Hide projects sidebar" : "Show projects sidebar"}
            className={`gi-press inline-flex h-10 lg:h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold cursor-pointer ${
              sidebarOpen
                ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)]"
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Projects</span>
          </button>
          <h1 className="truncate text-[13.5px] font-extrabold text-[var(--ink)]">
            RoleLoop AI Studio
          </h1>
        </div>

        {/* Center Segmented View Toggle (desktop) */}
        <div className="hidden items-center gap-0.5 rounded-full border border-[var(--line-soft)] bg-[var(--paper-2)] p-0.5 lg:flex">
          <button
            type="button"
            onClick={() => {
              setHarnessOpen(false);
              setArtifactExpanded(false);
              setArtifactOpen(false);
            }}
            className={`gi-press rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
              !artifactExpanded && !harnessOpen
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => {
              setHarnessOpen(false);
              setArtifactOpen(true);
              setArtifactExpanded(true);
            }}
            className={`gi-press rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
              artifactExpanded && !harnessOpen
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            Full Blueprint
            {parsedBlueprint.sectionCount > 0 ? ` · ${parsedBlueprint.sectionCount}/8` : ""}
          </button>
          <button
            type="button"
            onClick={() => {
              setHarnessOpen(true);
              setArtifactExpanded(false);
            }}
            className={`gi-press rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
              harnessOpen
                ? "bg-[var(--surface)] text-[var(--accent)] shadow-[var(--sh-sm)]"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            Harness Lab
          </button>
        </div>

        {/* Right: Single clean Blueprint panel toggle */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (artifactExpanded) {
                setArtifactExpanded(false);
                setArtifactOpen(false);
              } else {
                setArtifactOpen((o) => !o);
              }
            }}
            aria-label={
              artifactOpen || artifactExpanded ? "Hide Blueprint panel" : "Show Blueprint panel"
            }
            title={
              artifactOpen || artifactExpanded
                ? "Hide Blueprint Artifact panel"
                : "Show Blueprint Artifact panel"
            }
            className={`gi-press hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold lg:inline-flex cursor-pointer ${
              artifactOpen || artifactExpanded
                ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]"
                : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)]/45 hover:text-[var(--accent)]"
            }`}
          >
            <span className="hidden sm:inline">Split Panel</span>
            {parsedBlueprint.sectionCount > 0 && (
              <span className="rounded bg-[var(--accent)]/12 px-1 py-0.5 font-mono text-[9.5px] font-extrabold text-[var(--accent)]">
                {parsedBlueprint.sectionCount}/8
              </span>
            )}
            <PanelRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>

        {/* Mobile Segmented Switcher */}
        <div className="flex w-full items-center gap-1 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={`gi-press flex-1 rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
              mobilePane === "chat"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                : "text-[var(--ink-3)]"
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("artifact")}
            className={`gi-press flex-1 rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
              mobilePane === "artifact"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]"
                : "text-[var(--ink-3)]"
            }`}
          >
            Blueprint Artifact
            {parsedBlueprint.codeFiles.length > 0 && ` (${parsedBlueprint.codeFiles.length})`}
          </button>
        </div>
      </header>

      {/* Main Edge-to-Edge Split Workspace */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Collapsible Left Projects Sidebar */}
        {sidebarOpen && (
          <aside className="hidden h-full w-60 shrink-0 border-r border-[var(--line-soft)] lg:block">
            {sidebarContent}
          </aside>
        )}

        {/* Mobile Slide-Over Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-[115] flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Center Glass Iris Chat Stream (or Harness Lab when active) */}
        {harnessOpen && (
          <RoleLoopHarnessPanel context="ai_studio" />
        )}
        <section
          aria-label="AI Studio conversation"
          className={`min-h-0 min-w-0 flex-1 flex-col bg-transparent ${
            harnessOpen || artifactExpanded
              ? "hidden"
              : mobilePane === "chat"
                ? "flex"
                : "hidden lg:flex"
          }`}
        >
          <div
            ref={chatScrollRef}
            className="gi-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-5"
          >
            {isEmptyWelcome ? (
              <div className="mx-auto flex w-full max-w-[708px] flex-col items-center py-4 text-center sm:py-8">
                <GlassIrisOrb size={132} className="-my-5" />

                <p className="mt-2 text-[15px] font-medium text-[var(--ink-2)] sm:text-[17px] gi-enter-up">
                  {getGreetingPrefix()}, {firstName}
                </p>
                <h2
                  style={{ animationDelay: "50ms" }}
                  className="mt-1 text-[22px] font-extrabold uppercase tracking-[0.02em] text-[var(--ink)] sm:text-[30px] gi-enter-up"
                >
                  What&rsquo;s on your mind?
                </h2>
                <p
                  style={{ animationDelay: "90ms" }}
                  className="mt-1.5 max-w-md text-xs text-[var(--ink-3)] sm:text-[13px] gi-enter-up"
                >
                  Ask anything about architecture, databases, APIs, or code — expand Projects or
                  Blueprint anytime from the top bar.
                </p>

                <div
                  style={{ animationDelay: "130ms" }}
                  className="mt-5 w-full text-left gi-enter-up"
                >
                  {renderComposer("hero")}
                </div>

                {/* 3 Quick-Action Cards */}
                <div
                  style={{ animationDelay: "170ms" }}
                  className="mt-3.5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3 gi-enter-up"
                >
                  {HERO_QUICK_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() =>
                          void sendPrompt(card.prompt, { modeOverride: card.mode })
                        }
                        className="gi-press gi-card-hover flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)]/95 p-3 text-left shadow-[var(--sh-sm)] cursor-pointer"
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${card.iconClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[var(--ink)]">
                            {card.title}
                          </div>
                          <div className="mt-0.5 text-[10.5px] leading-snug text-[var(--ink-3)]">
                            {card.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Secondary Starter Chips */}
                <div
                  style={{ animationDelay: "210ms" }}
                  className="mt-3 flex flex-wrap items-center justify-center gap-1.5 gi-enter-up"
                >
                  {ARCHITECT_STARTER_PROMPTS.filter(
                    (p) => !HERO_QUICK_CARDS.some((c) => c.prompt === p.prompt)
                  ).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        void sendPrompt(item.prompt, { modeOverride: item.mode })
                      }
                      className="gi-press rounded-full border border-[var(--line-soft)] bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Recent Conversations Tree */}
                {recentNonEmptyThreads.length > 0 && (
                  <div
                    style={{ animationDelay: "250ms" }}
                    className="mt-6 w-full text-left gi-enter-up"
                  >
                    <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                      Recent Conversations
                    </p>
                    <div className="relative ml-2 border-l border-[var(--line-mid)] pl-4 space-y-2">
                      {recentNonEmptyThreads.map((t, idx) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setActiveThreadId(t.id);
                            setSelectedCodeId(null);
                          }}
                          style={{ opacity: Math.max(0.45, 1 - idx * 0.16) }}
                          className="gi-press flex w-full flex-col items-start justify-between gap-0.5 rounded-lg px-2 py-1 text-left hover:bg-[var(--hover)] sm:flex-row sm:items-center cursor-pointer"
                        >
                          <span className="min-w-0 max-w-full truncate text-xs font-medium text-[var(--ink)]">
                            {t.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[var(--ink-3)]">
                            {formatRelativeTime(t.updatedAt)}
                          </span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        typeof window !== "undefined" && window.innerWidth < 1024
                          ? setMobileSidebarOpen(true)
                          : setSidebarOpen(true)
                      }
                      className="mt-2 inline-flex items-center gap-1 pl-2 text-[11px] font-bold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      See More
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`mx-auto space-y-4 ${
                  !artifactOpen && !sidebarOpen
                    ? "max-w-6xl"
                    : !artifactOpen || !sidebarOpen
                      ? "max-w-5xl"
                      : "max-w-3xl"
                }`}
              >
                {activeThread.messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const isLastAssistant = !isUser && idx === activeThread.messages.length - 1;

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-[var(--accent)] px-4 py-2.5 text-[13px] font-medium text-white shadow-[var(--sh-sm)] sm:max-w-[82%]">
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="min-w-0 rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 shadow-[var(--sh-sm)] sm:p-5"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#4f46e5] to-[#2f6bff] text-white">
                            <Sparkles className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-xs font-extrabold text-[var(--ink)]">
                            AI Architect
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--accent)]">
                            {msg.provider === "ollama"
                              ? "Local Ollama"
                              : msg.keyLabel
                                ? msg.keyLabel
                                : msg.provider
                                  ? getProviderDisplayName(msg.provider)
                                  : "Your AI Key"}
                          </span>
                          {(msg.failoverFromLabel || msg.failoverFrom) && (msg.keyLabel || msg.provider) && (
                            <span className="rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 font-mono text-[9px] font-bold text-violet-700 dark:text-violet-300">
                              Auto-switched:{" "}
                              {msg.failoverFromLabel || getProviderDisplayName(msg.failoverFrom)} →{" "}
                              {msg.keyLabel || getProviderDisplayName(msg.provider)}
                            </span>
                          )}
                          {msg.model && (
                            <span className="hidden rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--ink-3)] sm:inline">
                              {msg.model}
                            </span>
                          )}
                          {msg.matchedProjectNumber && (
                            <span className="rounded-full border border-[var(--line-soft)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--ink-2)]">
                              Project #{msg.matchedProjectNumber}
                            </span>
                          )}
                        </div>

                        {isLastAssistant && !streaming && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            className="gi-press inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink-2)] hover:border-[var(--line-mid)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Regenerate
                          </button>
                        )}
                      </div>

                      {msg.personalKeyError && (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-[11.5px] text-red-700 dark:text-red-300">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span className="break-words">{msg.personalKeyError.message}</span>
                          </span>
                          <button
                            type="button"
                            onClick={dispatchOpenAiKeyModal}
                            className="gi-press shrink-0 rounded-md border border-red-500/40 bg-[var(--surface)] px-2 py-1 text-[10px] font-bold cursor-pointer"
                          >
                            Update AI Key
                          </button>
                        </div>
                      )}

                      {msg.content ? (
                        <SafeMarkdownView
                          markdown={msg.content}
                          onOpenInPlayground={handleOpenInPlayground}
                        />
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-xs text-[var(--ink-3)]">
                          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
                          Designing verified blueprint...
                        </div>
                      )}

                      {isLastAssistant && streaming && msg.content && (
                        <span
                          aria-hidden="true"
                          className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-[var(--accent)] align-middle"
                        />
                      )}

                      {isLastAssistant && !streaming && msg.content && (
                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--line-soft)] pt-3">
                          {ARCHITECT_FOLLOWUP_CHIPS.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => void sendPrompt(chip)}
                              className="gi-press rounded-full border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!isEmptyWelcome && (
            <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface)]/90 p-2.5 backdrop-blur-md sm:p-3">
              <div
                className={`mx-auto ${
                  !artifactOpen && !sidebarOpen
                    ? "max-w-6xl"
                    : !artifactOpen || !sidebarOpen
                      ? "max-w-5xl"
                      : "max-w-3xl"
                }`}
              >
                {renderComposer("docked")}
              </div>
            </div>
          )}
        </section>

        {/* Right Integrated Blueprint Artifact Inspector */}
        <aside
          aria-label="Blueprint Artifact Inspector"
          className={`min-h-0 min-w-0 flex-col border-l border-[var(--line-soft)] bg-[var(--surface)]/95 ${
            harnessOpen
              ? "hidden"
              : artifactExpanded
              ? "flex w-full"
              : mobilePane === "artifact"
                ? artifactOpen
                  ? "flex w-full lg:w-[44%] xl:w-[42%]"
                  : "flex w-full lg:hidden"
                : artifactOpen
                  ? "hidden lg:flex lg:w-[44%] xl:w-[42%]"
                  : "hidden"
          }`}
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <span className="truncate text-xs font-extrabold text-[var(--ink)]">
                Blueprint Artifact
              </span>
              {parsedBlueprint.sectionCount > 0 && (
                <span className="shrink-0 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--accent)]">
                  {parsedBlueprint.sectionCount}/8 sections
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={!parsedBlueprint.rawMarkdown}
                onClick={handleCopyBlueprint}
                title="Copy Clean Blueprint"
                className="gi-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--line-mid)] disabled:opacity-40 cursor-pointer"
              >
                {copiedBlueprint ? (
                  <Check className="h-3 w-3 text-[var(--success)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span className="hidden xl:inline">
                  {copiedBlueprint ? "Copied" : "Copy Blueprint"}
                </span>
              </button>
              <button
                type="button"
                disabled={!parsedBlueprint.rawMarkdown}
                onClick={handlePrintBlueprint}
                title="Print / Save PDF"
                aria-label="Print or Save Blueprint PDF"
                className="gi-press hidden h-7 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--line-mid)] disabled:opacity-40 sm:inline-flex cursor-pointer"
              >
                <Printer className="h-3 w-3" />
                <span className="hidden xl:inline">PDF</span>
              </button>
              <button
                type="button"
                disabled={!parsedBlueprint.rawMarkdown}
                onClick={handleDownloadBlueprint}
                title="Download Blueprint (.md)"
                className="gi-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--line-mid)] disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Download .md</span>
              </button>
              {parsedBlueprint.codeFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleDownloadStarterZip()}
                  title={`Download ${parsedBlueprint.codeFiles.length} starter files as .zip`}
                  aria-label="Download starter project zip"
                  className="gi-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 text-[10.5px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/15 cursor-pointer"
                >
                  <FolderArchive className="h-3 w-3" />
                  <span className="hidden sm:inline">.zip</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setArtifactExpanded((e) => !e)}
                aria-label={artifactExpanded ? "Exit Full Pane" : "Expand Full Pane"}
                title={artifactExpanded ? "Split view" : "Expand Full Pane"}
                className="gi-press hidden h-7 w-7 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)] lg:inline-flex cursor-pointer"
              >
                {artifactExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Blueprint sections"
            className="gi-scroll flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--line-soft)] bg-[var(--paper)]/70 px-2 py-1.5"
          >
            {artifactTabs.map((tab) => {
              const Icon = tab.icon;
              const active = artifactTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setArtifactTab(tab.id)}
                  className={`gi-press inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-transparent text-[var(--ink-2)] hover:border-[var(--line-soft)] hover:bg-[var(--surface)]"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {tab.label}
                  {tab.hasData && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="gi-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4">
            {!parsedBlueprint.rawMarkdown ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <GlassIrisOrb size={80} className="mb-1 opacity-75" />
                <p className="text-xs font-bold text-[var(--ink)]">
                  Your live blueprint appears here
                </p>
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[var(--ink-3)]">
                  Send any prompt or click a quick-action card. Overview, Flow, SQL schema, API
                  contracts, Build Plan, and Code Files split automatically.
                </p>
              </div>
            ) : artifactTab === "overview" ? (
              parsedBlueprint.sections.overview ? (
                <SafeMarkdownView
                  markdown={parsedBlueprint.sections.overview}
                  onOpenInPlayground={handleOpenInPlayground}
                />
              ) : (
                <p className="text-xs text-[var(--ink-3)]">
                  Overview section not generated yet.
                </p>
              )
            ) : artifactTab === "flow_design" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.architectureFlow && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      Architecture Flow
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.architectureFlow}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {parsedBlueprint.sections.designAndFolders && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      Design &amp; Folder Structure
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.designAndFolders}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.architectureFlow &&
                  !parsedBlueprint.sections.designAndFolders && (
                    <p className="text-xs text-[var(--ink-3)]">
                      Ask for architecture flow diagrams or UI folder structure to populate this
                      tab.
                    </p>
                  )}
              </div>
            ) : artifactTab === "schema_api" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.databaseSchema && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      Database Schema &amp; Indexes
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.databaseSchema}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {parsedBlueprint.sections.apiEndpoints && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      API Endpoints &amp; Validation
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.apiEndpoints}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.databaseSchema &&
                  !parsedBlueprint.sections.apiEndpoints && (
                    <p className="text-xs text-[var(--ink-3)]">
                      Click &ldquo;+ Generate Full SQL Schema&rdquo; or &ldquo;+ Write API Route
                      + Validation&rdquo; in chat.
                    </p>
                  )}
              </div>
            ) : artifactTab === "build_plan" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.buildPlan && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      Step-by-Step Build Plan
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.buildPlan}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {parsedBlueprint.sections.edgeCasesSecurity && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[var(--accent)]">
                      Edge Cases &amp; Security Checklist
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.edgeCasesSecurity}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.buildPlan &&
                  !parsedBlueprint.sections.edgeCasesSecurity && (
                    <p className="text-xs text-[var(--ink-3)]">
                      Click &ldquo;+ Create 5-Day Build Checklist&rdquo; or &ldquo;+ Audit Edge
                      Cases &amp; Security&rdquo; in chat.
                    </p>
                  )}
              </div>
            ) : (
              <div className="space-y-3">
                {parsedBlueprint.codeFiles.length === 0 ? (
                  <p className="text-xs text-[var(--ink-3)]">
                    No runnable code files extracted yet. Ask the AI to write starter code or
                    SQL schema.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {parsedBlueprint.codeFiles.map((file) => {
                        const active = selectedCodeFile?.id === file.id;
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => setSelectedCodeId(file.id)}
                            className={`gi-press max-w-full truncate rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold cursor-pointer ${
                              active
                                ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]"
                                : "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:border-[var(--line-mid)]"
                            }`}
                          >
                            {file.filename}
                          </button>
                        );
                      })}
                    </div>

                    {selectedCodeFile && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="truncate font-mono text-xs font-bold text-[var(--ink)]">
                            {selectedCodeFile.filename}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyArtifactFile(selectedCodeFile)}
                            className="gi-press inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
                          >
                            {copiedFileId === selectedCodeFile.id ? (
                              <Check className="h-3 w-3 text-[var(--accent)]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedFileId === selectedCodeFile.id ? "Copied" : "Copy File"}
                          </button>
                        </div>

                        <StudioCodeBlock
                          filename={selectedCodeFile.filename}
                          language={selectedCodeFile.language}
                          code={selectedCodeFile.code}
                          onOpenInPlayground={handleOpenInPlayground}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
