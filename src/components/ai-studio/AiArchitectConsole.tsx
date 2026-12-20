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
  ChevronRight,
  Code2,
  Copy,
  Database,
  Download,
  FileCode2,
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
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  ARCHITECT_FOLLOWUP_CHIPS,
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
} from "../roleloop/PersonalAiKeyModal";
import {
  SET_SIDEBAR_HIDDEN_EVENT,
  SIDEBAR_STATE_EVENT,
} from "../roleloop/AppShell";
import { AiStudioKeyGate } from "./AiStudioKeyGate";
import { GlassIrisOrb } from "./GlassIrisOrb";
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

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  // Strictly safe React element rendering — ZERO dangerouslySetInnerHTML
  const tokens: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-white">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded border border-white/10 bg-[#1c1f2b] px-1.5 py-0.5 font-mono text-[11px] text-[#bfd0ff] break-words"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-[#b7bdd0]">
          {raw.slice(1, -1)}
        </em>
      );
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
    <div className="my-2.5 w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-white/[0.09] bg-[#0b0d14] text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#121520] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-[#2f6bff] to-[#7c48f0]" />
          <span className="truncate font-mono text-[11px] font-semibold text-[#e2e7f7]">
            {filename || language || "code"}
          </span>
          {filename && language && (
            <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#9ba3bd]">
              {language}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {pgLang && (
            <button
              type="button"
              onClick={() => onOpenInPlayground(language, code, filename || `${language} snippet`)}
              className="gi-press inline-flex items-center gap-1 rounded-md border border-[#2f6bff]/45 bg-[#2f6bff]/18 px-2 py-0.5 text-[10px] font-semibold text-[#bfd0ff] hover:bg-[#2f6bff]/30 cursor-pointer"
            >
              <Code2 className="h-3 w-3" />
              Open in Playground
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="gi-press inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#d3d9ec] hover:bg-white/[0.12] cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-[#7ca4ff]" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy Code"}
          </button>
        </div>
      </div>
      <pre className="gi-scroll w-full max-w-full overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed text-[#e6ebfa]">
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
    <div className="min-w-0 max-w-full space-y-2 text-[13px] leading-relaxed text-[#b8bdd0]">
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

          // Pipe table support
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
                  className="gi-scroll my-2 w-full max-w-full overflow-x-auto rounded-xl border border-white/[0.09] bg-[#10121a]"
                >
                  <table className="min-w-full border-collapse text-left text-[12px]">
                    <thead className="bg-[#171a26] text-white">
                      <tr>
                        {header.map((cell, ci) => (
                          <th
                            key={ci}
                            className="border-b border-white/[0.08] px-3 py-2 font-semibold"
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
                          className="border-b border-white/[0.05] last:border-b-0"
                        >
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-3 py-1.5 align-top text-[#b8bdd0]">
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

          // Headings
          const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
          if (hMatch) {
            const lvl = hMatch[1].length;
            const title = hMatch[2];
            if (lvl <= 2) {
              rendered.push(
                <h3
                  key={`h-${bi}-${li}`}
                  className="mt-3.5 mb-1 border-b border-white/[0.08] pb-1 text-[14.5px] font-semibold tracking-tight text-white"
                >
                  {renderInlineMarkdown(title, `h-${bi}-${li}`)}
                </h3>
              );
            } else {
              rendered.push(
                <h4
                  key={`h-${bi}-${li}`}
                  className="mt-2.5 mb-0.5 text-[13px] font-semibold text-[#e6eaf8]"
                >
                  {renderInlineMarkdown(title, `h-${bi}-${li}`)}
                </h4>
              );
            }
            li += 1;
            continue;
          }

          // Blockquote / Callout
          if (trimmed.startsWith(">")) {
            const qText = trimmed.replace(/^>\s?/, "");
            rendered.push(
              <div
                key={`q-${bi}-${li}`}
                className="rounded-xl border border-[#5a4cf5]/35 bg-[#2f6bff]/10 px-3 py-2 text-[12px] text-[#cdd7f7]"
              >
                {renderInlineMarkdown(qText, `q-${bi}-${li}`)}
              </div>
            );
            li += 1;
            continue;
          }

          // Checkbox list item
          const cbMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
          if (cbMatch) {
            const checked = cbMatch[1].toLowerCase() === "x";
            rendered.push(
              <div key={`cb-${bi}-${li}`} className="flex items-start gap-2 pl-1">
                <CheckSquare
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    checked ? "text-[#6094ff]" : "text-[#6e7386]"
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

          // Bullet or numbered list item
          const bulletMatch = trimmed.match(/^([-*]|\d+\.)\s+(.+)$/);
          if (bulletMatch) {
            const marker = bulletMatch[1];
            const isNumbered = /^\d+\.$/.test(marker);
            rendered.push(
              <div key={`li-${bi}-${li}`} className="flex items-start gap-2 pl-1.5">
                <span
                  className={`shrink-0 font-mono text-[11px] font-semibold ${
                    isNumbered
                      ? "mt-0.5 text-[#7ca4ff]"
                      : "mt-1.5 h-1.5 w-1.5 rounded-full bg-[#5a4cf5]"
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

          // Regular paragraph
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
    iconClass: "text-[#6094ff] bg-[#2f6bff]/15 border-[#2f6bff]/35",
  },
  {
    title: "DB Schema & APIs",
    subtitle: "PostgreSQL DDL & REST contracts",
    mode: "schema_api",
    prompt: "Design a complete end-to-end E-Commerce backend & database schema",
    icon: Database,
    iconClass: "text-[#9f7aea] bg-[#7c48f0]/15 border-[#7c48f0]/35",
  },
  {
    title: "Project Ideas & Code",
    subtitle: "Unique capstones + starter code",
    mode: "ideas",
    prompt: "Give me 3 unique full-stack project ideas with architecture & tech stack",
    icon: Sparkles,
    iconClass: "text-[#818cf8] bg-[#5a4cf5]/15 border-[#5a4cf5]/35",
  },
];

export function AiArchitectConsole() {
  const router = useRouter();

  const [threads, setThreads] = useState<StudioThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [artifactOpen, setArtifactOpen] = useState(true);
  const [outerSidebarHidden, setOuterSidebarHidden] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"chat" | "artifact">("chat");
  const [artifactTab, setArtifactTab] = useState<ArtifactTabId>("overview");
  const [artifactExpanded, setArtifactExpanded] = useState(false);
  const [selectedCodeId, setSelectedCodeId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const [tier, setTier] = useState<ArchitectTier>("architect");
  const [useLocalOllama, setUseLocalOllama] = useState(false);
  const [ollamaModel, setOllamaModel] = useState("qwen2.5-coder:7b");
  const [promptInput, setPromptInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [copiedFileId, setCopiedFileId] = useState<string | null>(null);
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

  // Hydrate saved threads & user first name from localStorage on mount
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
    if (typeof window !== "undefined") {
      setOuterSidebarHidden(window.localStorage.getItem("roleloop_sidebar_hidden") === "1");
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
    }
  }, []);

  useEffect(() => {
    const onSidebarState = (event: Event) => {
      const custom = event as CustomEvent<{ hidden?: boolean }>;
      if (typeof custom.detail?.hidden === "boolean") {
        setOuterSidebarHidden(custom.detail.hidden);
      }
    };
    window.addEventListener(SIDEBAR_STATE_EVENT, onSidebarState);
    return () => window.removeEventListener(SIDEBAR_STATE_EVENT, onSidebarState);
  }, []);

  const isFocusMode = outerSidebarHidden && !sidebarOpen && !artifactOpen && !artifactExpanded;

  const toggleFocusMode = useCallback(() => {
    if (isFocusMode) {
      window.dispatchEvent(
        new CustomEvent(SET_SIDEBAR_HIDDEN_EVENT, { detail: { hidden: false } })
      );
      setSidebarOpen(true);
      setArtifactOpen(true);
      setArtifactExpanded(false);
    } else {
      window.dispatchEvent(
        new CustomEvent(SET_SIDEBAR_HIDDEN_EVENT, { detail: { hidden: true } })
      );
      setSidebarOpen(false);
      setArtifactOpen(false);
      setArtifactExpanded(false);
    }
  }, [isFocusMode]);

  useEffect(() => {
    if (threads.length > 0) {
      saveThreadsToStorage(threads);
    }
  }, [threads]);

  // Fetch personal API key status strictly from server & lock Studio until verified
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
        });
      }
    } catch {
      // Keep locked cleanly on network error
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

  const activeModeMeta = useMemo(
    () =>
      ARCHITECT_MODES.find((m) => m.id === (activeThread?.mode ?? "architecture")) ??
      ARCHITECT_MODES[1],
    [activeThread?.mode]
  );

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
        // Optional browser-direct Local Ollama mode (strictly client-side; never touches server SSRF rules)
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
              content: `⚠️ Local Ollama returned HTTP ${ollamaRes.status}. Ensure Ollama is running on http://localhost:11434 with model "${ollamaModel}" pulled.`,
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
              "⚠️ Local Ollama returned an empty response. Switch back to Cloud Key Ring or check the selected model.",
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
            });
            return;
          }
          patchAssistant({
            content: `⚠️ ${errJson.error || `Request failed (HTTP ${response.status}). Please verify your personal API key and try again.`}`,
            aiSource: "personal_key",
          });
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          patchAssistant({
            content: "⚠️ Streaming response unavailable. Please retry.",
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
                model?: string | null;
                failoverFrom?: string | null;
                personalKeyError?: { code: string; message: string } | null;
                matchedProjectName?: string | null;
                matchedProjectNumber?: number | null;
              };

              if (payload.type === "meta") {
                patchAssistant({
                  aiSource: payload.aiSource,
                  provider: payload.provider ?? null,
                  ...(payload.failoverFrom ? { failoverFrom: payload.failoverFrom } : {}),
                  personalKeyError: payload.personalKeyError ?? null,
                  matchedProjectName: payload.matchedProjectName ?? null,
                  matchedProjectNumber: payload.matchedProjectNumber ?? null,
                });
              } else if (payload.type === "delta" && payload.text) {
                patchAssistant({ append: payload.text });
              } else if (payload.type === "done") {
                patchAssistant({
                  aiSource: payload.aiSource,
                  provider: payload.provider ?? null,
                  model: payload.model ?? null,
                  ...(payload.failoverFrom ? { failoverFrom: payload.failoverFrom } : {}),
                  personalKeyError: payload.personalKeyError ?? null,
                  matchedProjectName: payload.matchedProjectName ?? null,
                  matchedProjectNumber: payload.matchedProjectNumber ?? null,
                });
              } else if (payload.type === "error") {
                patchAssistant({
                  personalKeyError: payload.personalKeyError ?? {
                    code: "error",
                    message: payload.message || "Your API key returned an error.",
                  },
                  append: `\n\n⚠️ ${payload.message || "Stream interrupted. Check or replace your personal API key."}`,
                });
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
              "⚠️ Could not reach RoleLoop AI Studio right now. Check your connection and retry.",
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
        className="gi-studio flex min-h-[calc(100dvh-64px)] w-full items-center justify-center p-6"
        aria-busy="true"
      >
        <div className="gi-top-glow" />
        <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-white/12 bg-[#15151a]/90 px-5 py-3.5 text-xs font-semibold text-white backdrop-blur-xl">
          <Loader2 className="h-4 w-4 animate-spin text-[#6094ff]" />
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

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-[#111115]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2f6bff] to-[#7c48f0] text-white">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-semibold tracking-tight text-white">
            Projects
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close projects drawer"
          className="gi-press inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1a1a20] text-[#9ba0b2] lg:hidden cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-2 border-b border-white/[0.07] p-2.5">
        <button
          type="button"
          onClick={() => handleNewThread()}
          className="gi-press flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2f6bff] to-[#5a4cf5] px-3 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_-10px_rgba(47,107,255,0.75)] hover:opacity-95 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#70758a]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Anything..."
            aria-label="Search project chats"
            className="w-full rounded-xl border border-white/[0.08] bg-[#18181d] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-[#7a84a8] focus:border-[#5a4cf5]/70 focus:outline-none"
          />
        </div>
      </div>

      {/* 4 Focus Mode Selectors */}
      <div className="border-b border-white/[0.07] p-2.5">
        <p className="mb-1.5 px-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#70758a]">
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
                className={`gi-press rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium leading-tight cursor-pointer ${
                  active
                    ? "border-[#5a4cf5]/75 bg-gradient-to-br from-[#2f6bff]/20 to-[#5a4cf5]/12 text-white"
                    : "border-white/[0.07] bg-[#17171c] text-[#9ba0b2] hover:border-white/15 hover:text-white"
                }`}
              >
                {m.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Context Pill Toggle */}
        <button
          type="button"
          onClick={() =>
            updateActiveThread((t) => ({
              ...t,
              attachActiveProject: !t.attachActiveProject,
            }))
          }
          className={`gi-press mt-2 flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
            activeThread?.attachActiveProject
              ? "border-[#2f6bff]/55 bg-[#2f6bff]/15 text-[#c2d2ff]"
              : "border-white/[0.07] bg-[#17171c] text-[#9ba0b2] hover:border-white/15"
          }`}
        >
          <span className="truncate">
            {activeThread?.attachActiveProject
              ? "RoleLoop Project Attached"
              : "Custom New Project"}
          </span>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
              activeThread?.attachActiveProject
                ? "bg-[#2f6bff] text-white"
                : "bg-white/[0.08] text-[#8c91a4]"
            }`}
          >
            {activeThread?.attachActiveProject ? "ON" : "OFF"}
          </span>
        </button>
      </div>

      {/* Saved Project Chats List */}
      <div className="gi-scroll min-h-0 flex-1 overflow-y-auto p-2 space-y-1">
        <p className="px-1.5 pb-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#70758a]">
          Saved Chats ({filteredThreads.length})
        </p>
        {filteredThreads.length === 0 && (
          <p className="px-2 py-4 text-center text-[11px] text-[#70758a]">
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
                  ? "border-[#5a4cf5]/60 bg-[#1a1c27]"
                  : "border-transparent hover:border-white/[0.08] hover:bg-[#17171c]"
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
                    className="min-w-0 flex-1 rounded border border-[#5a4cf5] bg-[#0e0e12] px-1.5 py-0.5 text-xs text-white focus:outline-none"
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
                  <div className="truncate text-xs font-medium text-white">{t.title}</div>
                  <div className="truncate font-mono text-[9.5px] text-[#70758a]">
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
                className="gi-press inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#70758a] opacity-70 hover:bg-white/10 hover:text-white lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${t.title}`}
                onClick={() => handleDeleteThread(t.id)}
                className="gi-press inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#70758a] opacity-70 hover:bg-rose-500/20 hover:text-rose-300 lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderComposer = (variant: "hero" | "docked") => (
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
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void sendPrompt(promptInput);
          }
        }}
        placeholder="Ask Anything..."
        aria-label="AI Studio prompt"
        className={`w-full min-w-0 resize-none bg-transparent text-[13.5px] leading-relaxed text-white placeholder:text-[#6e7386] focus:outline-none ${
          variant === "hero" ? "min-h-[54px]" : "max-h-28 min-h-[36px]"
        }`}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNewThread()}
            title="New Project Chat"
            aria-label="New Project Chat"
            className="gi-press inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1d1d24] text-[#b4bad0] hover:border-white/20 hover:text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <label className="relative inline-flex items-center">
            <span className="sr-only">Reasoning tier</span>
            <select
              aria-label="Reasoning tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as ArchitectTier)}
              className="h-7 max-w-[210px] appearance-none rounded-lg border border-white/10 bg-[#1d1d24] pl-2.5 pr-6 text-[11px] font-medium text-[#d5daeb] focus:border-[#5a4cf5] focus:outline-none cursor-pointer sm:max-w-none"
            >
              {ARCHITECT_TIER_ORDER.map((tid) => (
                <option key={tid} value={tid}>
                  {ARCHITECT_TIER_CONFIGS[tid].label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#8c91a4]" />
          </label>

          <span className="hidden items-center gap-1 rounded-lg border border-[#2f6bff]/30 bg-[#2f6bff]/10 px-2 py-1 text-[10.5px] font-medium text-[#a9c0ff] sm:inline-flex">
            <ShieldCheck className="h-3 w-3" />
            {ARCHITECT_TIER_CONFIGS[tier].badge}
          </span>

          <button
            type="button"
            onClick={() => setUseLocalOllama((o) => !o)}
            title="Works on laptops with Ollama installed; mobile students use Free Key Ring above."
            className={`gi-press hidden h-7 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-semibold cursor-pointer md:inline-flex ${
              useLocalOllama
                ? "border-[#7c48f0] bg-[#7c48f0]/25 text-white"
                : "border-white/10 bg-[#1d1d24] text-[#9ba0b2] hover:text-white"
            }`}
          >
            {useLocalOllama ? "Local Ollama: ON" : "Local Ollama"}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {streaming ? (
            <button
              type="button"
              onClick={handleStopStreaming}
              aria-label="Stop Generating"
              className="gi-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/20 px-3 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!promptInput.trim()}
              aria-label="Send prompt"
              className="gi-press inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2f6bff] to-[#5a4cf5] text-white shadow-[0_6px_18px_-6px_rgba(47,107,255,0.8)] disabled:opacity-35 cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Compact quota/trimmer hint or optional Ollama model bar */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#7c8299]">
        <span className="truncate">
          {useLocalOllama
            ? "Browser-direct Ollama (http://localhost:11434) · Unlimited ₹0 on laptops"
            : ARCHITECT_TIER_CONFIGS[tier].hint}
        </span>
        {useLocalOllama && (
          <input
            type="text"
            value={ollamaModel}
            onChange={(e) => setOllamaModel(e.target.value)}
            aria-label="Local Ollama model"
            placeholder="qwen2.5-coder:7b"
            className="w-36 rounded border border-white/15 bg-[#12131a] px-1.5 py-0.5 font-mono text-[10px] text-white focus:border-[#7c48f0] focus:outline-none"
          />
        )}
      </div>
    </form>
  );

  return (
    <div className="gi-studio flex h-[calc(100dvh-64px)] w-full min-w-0 max-w-full flex-col overflow-hidden pb-[68px] lg:pb-0">
      <div className="gi-top-glow" />

      {/* Glass Iris Top Bar */}
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111115]/80 px-2.5 py-2 backdrop-blur-xl sm:px-3.5">
        {/* Left: Rail toggle + Breadcrumbs */}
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
            aria-label="Toggle AI Studio projects sidebar"
            className="gi-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#18181d] text-[#c7cde0] hover:border-white/20 hover:text-white cursor-pointer"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="hidden text-[#70758a] sm:inline">Home</span>
            <ChevronRight className="hidden h-3 w-3 text-[#555a6e] sm:inline" />
            <h1 className="truncate text-[13px] font-semibold text-white">
              RoleLoop AI Studio
            </h1>
            <span className="hidden rounded-full border border-[#5a4cf5]/35 bg-[#5a4cf5]/15 px-2 py-0.5 text-[9.5px] font-semibold text-[#bfd0ff] xl:inline-flex">
              {activeModeMeta.shortLabel}
            </span>
          </div>
        </div>

        {/* Center: Segmented Toggle (Chat Mode | Overview) */}
        <div className="hidden items-center gap-0.5 rounded-full border border-white/[0.09] bg-[#17171c] p-0.5 lg:flex">
          <button
            type="button"
            onClick={() => {
              setArtifactExpanded(false);
              setArtifactOpen(true);
            }}
            className={`gi-press rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
              !artifactExpanded && artifactOpen
                ? "bg-white text-[#0e0e12]"
                : "text-[#9ba0b2] hover:text-white"
            }`}
          >
            Chat Mode
          </button>
          <button
            type="button"
            onClick={() => {
              setArtifactOpen(true);
              setArtifactExpanded(true);
            }}
            className={`gi-press rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
              artifactExpanded
                ? "bg-white text-[#0e0e12]"
                : "text-[#9ba0b2] hover:text-white"
            }`}
          >
            Overview
            {parsedBlueprint.sectionCount > 0 ? ` · ${parsedBlueprint.sectionCount}/8` : ""}
          </button>
        </div>

        {/* Right: Focus Mode + Right Panel Toggle + Precision Pill + Key Status */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleFocusMode}
            title={
              isFocusMode
                ? "Restore side menus and Blueprint panel"
                : "Hide all side menus and expand main console"
            }
            aria-label={isFocusMode ? "Show side menus" : "Hide side menus"}
            className={`gi-press hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold lg:inline-flex cursor-pointer ${
              isFocusMode
                ? "border-[#5a4cf5] bg-gradient-to-r from-[#2f6bff]/25 to-[#5a4cf5]/25 text-white"
                : "border-white/10 bg-[#18181d] text-[#c7cde0] hover:border-white/25 hover:text-white"
            }`}
          >
            {isFocusMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 text-[#7ca4ff]" />
                <span>Show Menus</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-[#7ca4ff]" />
                <span>Hide Menus</span>
              </>
            )}
          </button>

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
              artifactOpen || artifactExpanded
                ? "Hide Blueprint panel"
                : "Show Blueprint panel"
            }
            title={
              artifactOpen || artifactExpanded
                ? "Hide Blueprint Artifact panel"
                : "Show Blueprint Artifact panel"
            }
            className={`gi-press hidden h-8 w-8 items-center justify-center rounded-lg border lg:inline-flex cursor-pointer ${
              artifactOpen || artifactExpanded
                ? "border-[#5a4cf5]/55 bg-[#2f6bff]/18 text-[#bfd0ff]"
                : "border-white/10 bg-[#18181d] text-[#9ba0b2] hover:border-white/25 hover:text-white"
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>

          {tier === "architect" && (
            <span className="hidden h-8 items-center gap-1 rounded-full border border-white/[0.09] bg-[#17171c] px-2.5 text-[10.5px] font-medium text-[#b8c4e8] xl:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6094ff]" />
              Strict Accuracy · Temp 0.15
            </span>
          )}

          <button
            type="button"
            onClick={dispatchOpenAiKeyModal}
            className="gi-press inline-flex h-8 items-center gap-2 rounded-full border border-white/12 bg-[#171822]/90 px-3 text-[11px] font-semibold text-white hover:border-[#5a4cf5]/65 cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-[#2f6bff] shadow-[0_0_8px_#2f6bff]" />
            <span>
              {(keyMeta.keys?.length ?? 0) > 1
                ? `Key Ring · ${getProviderDisplayName(keyMeta.provider)} (+${(keyMeta.keys?.length ?? 1) - 1})`
                : `Key: ${getProviderDisplayName(keyMeta.provider)}`}
            </span>
            <KeyRound className="h-3 w-3 text-[#9ba0b2]" />
          </button>
        </div>

        {/* Mobile Segmented Switcher */}
        <div className="flex w-full items-center gap-1 rounded-xl border border-white/[0.08] bg-[#17171c] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={`gi-press flex-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${
              mobilePane === "chat" ? "bg-white text-[#0e0e12]" : "text-[#8c91a4]"
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("artifact")}
            className={`gi-press flex-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${
              mobilePane === "artifact" ? "bg-white text-[#0e0e12]" : "text-[#8c91a4]"
            }`}
          >
            Blueprint Artifact
            {parsedBlueprint.codeFiles.length > 0 && ` (${parsedBlueprint.codeFiles.length})`}
          </button>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Collapsible Left Sidebar */}
        {sidebarOpen && (
          <aside className="hidden h-full w-60 shrink-0 border-r border-white/[0.07] lg:block">
            {sidebarContent}
          </aside>
        )}

        {/* Mobile Slide-Over Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
              onClick={() => setMobileSidebarOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-white/12 bg-[#111115] shadow-2xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Center Glass Iris Chat Stream */}
        <section
          aria-label="AI Studio conversation"
          className={`min-h-0 min-w-0 flex-1 flex-col bg-transparent ${
            artifactExpanded ? "hidden" : mobilePane === "chat" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div
            ref={chatScrollRef}
            className="gi-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-5"
          >
            {isEmptyWelcome ? (
              /* Glass Iris Centered Hero */
              <div className="mx-auto flex w-full max-w-[708px] flex-col items-center py-4 text-center sm:py-8">
                <GlassIrisOrb size={140} className="-my-6" />

                <p className="mt-2 text-[15px] font-normal text-[#9ba0b2] sm:text-[17px] gi-enter-up">
                  {getGreetingPrefix()}, {firstName}
                </p>
                <h2
                  style={{ animationDelay: "55ms" }}
                  className="mt-1 text-[22px] font-medium uppercase tracking-[0.04em] text-white sm:text-[30px] gi-enter-up"
                >
                  What&rsquo;s on your mind?
                </h2>
                <p
                  style={{ animationDelay: "95ms" }}
                  className="mt-1.5 max-w-md text-xs text-[#8c91a4] sm:text-[13px] gi-enter-up"
                >
                  Get production-grade architectures, PostgreSQL schemas, API contracts, and
                  runnable starter code.
                </p>

                {/* Signature Gradient-Hairline Hero Composer */}
                <div
                  style={{ animationDelay: "135ms" }}
                  className="mt-5 w-full text-left gi-enter-up"
                >
                  {renderComposer("hero")}
                </div>

                {/* 3 Quick-Action Glass Cards */}
                <div
                  style={{ animationDelay: "175ms" }}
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
                        className="gi-press gi-card-hover flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#15151a]/90 p-3 text-left cursor-pointer"
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${card.iconClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {card.title}
                          </div>
                          <div className="mt-0.5 text-[10.5px] leading-snug text-[#8c91a4]">
                            {card.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Secondary Starter Prompt Chips (keeps Audit Project #1 one click away) */}
                <div
                  style={{ animationDelay: "215ms" }}
                  className="mt-3 flex flex-wrap items-center justify-center gap-1.5 gi-enter-up"
                >
                  {ARCHITECT_STARTER_PROMPTS.filter(
                    (p) =>
                      !HERO_QUICK_CARDS.some((c) => c.prompt === p.prompt)
                  ).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        void sendPrompt(item.prompt, { modeOverride: item.mode })
                      }
                      className="gi-press rounded-full border border-white/[0.09] bg-[#16161c] px-3 py-1 text-[11px] font-medium text-[#b8bdd0] hover:border-[#5a4cf5]/55 hover:text-white cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Recent Conversations Tree */}
                {recentNonEmptyThreads.length > 0 && (
                  <div
                    style={{ animationDelay: "255ms" }}
                    className="mt-6 w-full text-left gi-enter-up"
                  >
                    <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#70758a]">
                      Recent Conversations
                    </p>
                    <div className="relative ml-2 border-l border-white/[0.1] pl-4 space-y-2">
                      {recentNonEmptyThreads.map((t, idx) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setActiveThreadId(t.id);
                            setSelectedCodeId(null);
                          }}
                          style={{ opacity: Math.max(0.45, 1 - idx * 0.16) }}
                          className="gi-press flex w-full flex-col items-start justify-between gap-0.5 rounded-lg px-2 py-1 text-left hover:bg-white/[0.05] sm:flex-row sm:items-center cursor-pointer"
                        >
                          <span className="truncate text-xs text-[#d7dbeb]">{t.title}</span>
                          <span className="shrink-0 font-mono text-[10px] text-[#70758a]">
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
                      className="mt-2 inline-flex items-center gap-1 pl-2 text-[11px] font-medium text-[#7ca4ff] hover:text-white cursor-pointer"
                    >
                      See More
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Active Multi-Turn Conversation (expands smoothly when side menus are hidden) */
              <div
                className={`mx-auto space-y-4 ${
                  isFocusMode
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
                        <div className="max-w-[90%] rounded-2xl rounded-tr-sm border border-[#5a4cf5]/40 bg-gradient-to-br from-[#1d2238] to-[#1a1830] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_10px_28px_-18px_rgba(47,107,255,0.6)] sm:max-w-[82%]">
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="min-w-0 rounded-2xl border border-white/[0.09] bg-[#131318]/92 p-3.5 backdrop-blur-md sm:p-5"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#2f6bff] to-[#7c48f0] text-white shadow-[0_0_12px_rgba(47,107,255,0.5)]">
                            <Sparkles className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-xs font-semibold text-white">AI Architect</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#2f6bff]/35 bg-[#2f6bff]/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#a9c0ff]">
                            {msg.provider === "ollama" ? "Local Ollama" : "Your AI Key"}
                          </span>
                          {msg.failoverFrom && msg.provider && (
                            <span className="rounded-full border border-[#7c48f0]/40 bg-[#7c48f0]/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#d2c8ff]">
                              Auto-switched: {getProviderDisplayName(msg.failoverFrom)} → {getProviderDisplayName(msg.provider)}
                            </span>
                          )}
                          {msg.model && (
                            <span className="hidden rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-[#8c91a4] sm:inline">
                              {msg.model}
                            </span>
                          )}
                          {msg.matchedProjectNumber && (
                            <span className="rounded-full border border-[#5a4cf5]/35 bg-[#5a4cf5]/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#c6bcff]">
                              Project #{msg.matchedProjectNumber}
                            </span>
                          )}
                        </div>

                        {isLastAssistant && !streaming && (
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            className="gi-press inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1a1a22] px-2.5 py-1 text-[10.5px] font-medium text-[#b8bdd0] hover:border-white/20 hover:text-white cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Regenerate
                          </button>
                        )}
                      </div>

                      {msg.personalKeyError && (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-[11.5px] text-rose-200">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                            <span className="break-words">{msg.personalKeyError.message}</span>
                          </span>
                          <button
                            type="button"
                            onClick={dispatchOpenAiKeyModal}
                            className="gi-press shrink-0 rounded-md border border-rose-400/40 bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-100 cursor-pointer"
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
                        <div className="flex items-center gap-2 py-2 text-xs text-[#8c91a4]">
                          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#2f6bff]" />
                          Designing verified blueprint...
                        </div>
                      )}

                      {isLastAssistant && streaming && msg.content && (
                        <span
                          aria-hidden="true"
                          className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-[#6094ff] align-middle"
                        />
                      )}

                      {isLastAssistant && !streaming && msg.content && (
                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-3">
                          {ARCHITECT_FOLLOWUP_CHIPS.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => void sendPrompt(chip)}
                              className="gi-press rounded-full border border-white/10 bg-[#1a1a22] px-2.5 py-1 text-[10.5px] font-medium text-[#b8bdd0] hover:border-[#5a4cf5]/65 hover:text-white cursor-pointer"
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

          {/* Docked Bottom Composer (only when conversation has started) */}
          {!isEmptyWelcome && (
            <div className="shrink-0 border-t border-white/[0.07] bg-[#0f0f13]/92 p-2.5 backdrop-blur-xl sm:p-3">
              <div
                className={`mx-auto ${
                  isFocusMode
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

        {/* Right Dark Glass Blueprint Artifact Inspector */}
        <aside
          aria-label="Blueprint Artifact Inspector"
          className={`min-h-0 min-w-0 flex-col border-l border-white/[0.08] bg-[#101014]/95 backdrop-blur-xl ${
            artifactExpanded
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
          {/* Artifact Header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#131318] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-[#6094ff]" />
              <span className="truncate text-xs font-semibold text-white">
                Blueprint Artifact
              </span>
              {parsedBlueprint.sectionCount > 0 && (
                <span className="shrink-0 rounded-full border border-[#5a4cf5]/35 bg-[#5a4cf5]/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#bfd0ff]">
                  {parsedBlueprint.sectionCount}/8 sections
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={!parsedBlueprint.rawMarkdown}
                onClick={handleDownloadBlueprint}
                title="Download Blueprint (.md)"
                className="gi-press inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-[#1b1b22] px-2.5 text-[10.5px] font-semibold text-[#e2e7f7] hover:border-white/20 disabled:opacity-35 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Download .md</span>
              </button>
              <button
                type="button"
                onClick={() => setArtifactExpanded((e) => !e)}
                aria-label={artifactExpanded ? "Exit Full Pane" : "Expand Full Pane"}
                title={artifactExpanded ? "Split view" : "Expand Full Pane"}
                className="gi-press hidden h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#1b1b22] text-[#b8bdd0] hover:border-white/20 hover:text-white lg:inline-flex cursor-pointer"
              >
                {artifactExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* 5 Blueprint Tabs */}
          <div
            role="tablist"
            aria-label="Blueprint sections"
            className="gi-scroll flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#131318] px-2 py-1.5"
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
                  className={`gi-press inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? "border-white bg-white text-[#0e0e12]"
                      : "border-transparent text-[#9ba0b2] hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {tab.label}
                  {tab.hasData && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2f6bff] shadow-[0_0_6px_#2f6bff]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Artifact Body */}
          <div className="gi-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4">
            {!parsedBlueprint.rawMarkdown ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <GlassIrisOrb size={86} className="mb-1 opacity-75" />
                <p className="text-xs font-semibold text-white">
                  Your live blueprint appears here
                </p>
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#70758a]">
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
                <p className="text-xs text-[#70758a]">Overview section not generated yet.</p>
              )
            ) : artifactTab === "flow_design" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.architectureFlow && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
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
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
                      Design & Folder Structure
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.designAndFolders}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.architectureFlow &&
                  !parsedBlueprint.sections.designAndFolders && (
                    <p className="text-xs text-[#70758a]">
                      Ask for architecture flow diagrams or UI folder structure to populate this
                      tab.
                    </p>
                  )}
              </div>
            ) : artifactTab === "schema_api" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.databaseSchema && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
                      Database Schema & Indexes
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.databaseSchema}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {parsedBlueprint.sections.apiEndpoints && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
                      API Endpoints & Validation
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.apiEndpoints}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.databaseSchema &&
                  !parsedBlueprint.sections.apiEndpoints && (
                    <p className="text-xs text-[#70758a]">
                      Click &ldquo;+ Generate Full SQL Schema&rdquo; or &ldquo;+ Write API Route
                      + Validation&rdquo; in chat.
                    </p>
                  )}
              </div>
            ) : artifactTab === "build_plan" ? (
              <div className="space-y-4">
                {parsedBlueprint.sections.buildPlan && (
                  <div>
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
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
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7ca4ff]">
                      Edge Cases & Security Checklist
                    </h3>
                    <SafeMarkdownView
                      markdown={parsedBlueprint.sections.edgeCasesSecurity}
                      onOpenInPlayground={handleOpenInPlayground}
                    />
                  </div>
                )}
                {!parsedBlueprint.sections.buildPlan &&
                  !parsedBlueprint.sections.edgeCasesSecurity && (
                    <p className="text-xs text-[#70758a]">
                      Click &ldquo;+ Create 5-Day Build Checklist&rdquo; or &ldquo;+ Audit Edge
                      Cases & Security&rdquo; in chat.
                    </p>
                  )}
              </div>
            ) : (
              <div className="space-y-3">
                {parsedBlueprint.codeFiles.length === 0 ? (
                  <p className="text-xs text-[#70758a]">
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
                                ? "border-[#5a4cf5] bg-gradient-to-r from-[#2f6bff]/20 to-[#5a4cf5]/20 text-white"
                                : "border-white/[0.08] bg-[#18181f] text-[#9ba0b2] hover:border-white/15 hover:text-white"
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
                          <span className="truncate font-mono text-xs font-semibold text-white">
                            {selectedCodeFile.filename}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyArtifactFile(selectedCodeFile)}
                            className="gi-press inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#1a1a22] px-2.5 py-1 text-[10.5px] font-semibold text-white hover:border-[#5a4cf5]/60 cursor-pointer"
                          >
                            {copiedFileId === selectedCodeFile.id ? (
                              <Check className="h-3 w-3 text-[#6094ff]" />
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
