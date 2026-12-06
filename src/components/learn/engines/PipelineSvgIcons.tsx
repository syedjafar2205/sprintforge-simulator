"use client";

import React from "react";
import type { AppliedDomainKind } from "../../../domain/visual-syllabus/types";

export type PipelineIconId =
  | "client"
  | "router"
  | "bind"
  | "filter"
  | "database"
  | "json"
  | "shield"
  | "bucket"
  | "cache"
  | "event"
  | "queue"
  | "tree"
  | "diff"
  | "paint"
  | "loop"
  | "git"
  | "test"
  | "docker"
  | "k8s"
  | "balancer"
  | "health"
  | "ingest"
  | "matrix"
  | "neural"
  | "metrics"
  | "tokenizer"
  | "vector"
  | "attention"
  | "stream"
  | "agent";

/**
 * Resolves the most semantically accurate animated SVG icon from our 30-icon
 * engineering library for any lesson node across Backend APIs, JS & React,
 * DevOps, ML, and LLMs.
 */
export function resolvePipelineIconId(
  stageId: string,
  label: string,
  sub: string,
  domainKind: AppliedDomainKind
): PipelineIconId {
  const txt = `${stageId} ${label} ${sub}`.toLowerCase();

  // LLMs
  if (/(prompt|ask|goal|raw prompt|user msg)/.test(txt)) return "client";
  if (/(token|bpe|embed query|embedding vec)/.test(txt)) return "tokenizer";
  if (/(vector|hnsw|cosine|rag|ann|pinecone|pgvector)/.test(txt)) return "vector";
  if (/(attention|qk|multi-head|kv\$|context window)/.test(txt)) return "attention";
  if (/(stream|sse|next token|flight|tok\/s|auto-regress|tool result)/.test(txt)) return "stream";
  if (/(agent|planner|react|reason|tool call)/.test(txt)) return "agent";

  // ML
  if (/(ingest|parquet|dataset|load|raw data|live traffic|stream log)/.test(txt)) return "ingest";
  if (/(neural|train|grad|epoch|onnx|gpu|inference|lstm|transformer|backprop|fine-tune)/.test(txt)) return "neural";
  if (/(matrix|feature eng|tensor|scale|encode|norm|pca|distribution|psi)/.test(txt)) return "matrix";
  if (/(metric|eval|f1|auc|roc|ks |alert|logits|top-p|temp|slo|precision|recall)/.test(txt)) return "metrics";

  // Git & GitHub / QA & Web
  if (domainKind === "git" && /(commit|stage|add|push|pull|rebase|stash|tag|init)/.test(txt)) return "git";
  if (domainKind === "qa_security" && /(test|bug|assert|spec|playwright|e2e|matrix|verify)/.test(txt)) return "test";
  if (/(owasp|idor|secret|xss|sql inj|cookie|session|hash|csrf|cors)/.test(txt)) return "shield";
  if (/(flex|grid|box|margin|padding|semantic|html|css|theme|cls|layout|a11y)/.test(txt)) return "paint";

  // DevOps
  if (/(git|push|commit|branch|pr |pull request|repo|merge|rebase|conflict)/.test(txt)) return "git";
  if (/(lint|unit|test|smoke|e2e|assert|jest|vitest|playwright)/.test(txt)) return "test";
  if (/(docker|container|image|buildkit|multi-stage)/.test(txt)) return "docker";
  if (/(k8s|helm|pod|kubernetes|deploy|green provision|replica|cluster)/.test(txt)) return "k8s";
  if (/(balancer|canary|traffic|promote|proxy|gateway|nginx)/.test(txt)) return "balancer";
  if (/(health|probe|drain|watchdog|uptime|telemetry|sentry|monitor)/.test(txt)) return "health";

  // JS & React
  if (/(event trigger|onclick|click|tti|interactive|hover|input)/.test(txt)) return "event";
  if (/(queue|batch|macrotask|backlog|sqs|kafka)/.test(txt)) return "queue";
  if (/(fiber|tree|hydrate|ast|dom tree|component)/.test(txt)) return "tree";
  if (/(reconcile|diff|vdom|compare|merge)/.test(txt)) return "diff";
  if (/(paint|frame|60fps|raf|css|layout|ui)/.test(txt)) return "paint";
  if (/(event loop|tick|retry|cycle|cron|while)/.test(txt)) return "loop";

  // Backend & Security
  if (/(jwt|auth|shield|guard|tls|csrf|xss|verify|sig|policy|firewall|api execute)/.test(txt)) return "shield";
  if (/(rate limit|bucket|throttle|quota|registry|upload|s3)/.test(txt)) return "bucket";
  if (/(cache|redis|feast|feature store|microtask|mem)/.test(txt)) return "cache";
  if (/(database|postgres|sql|db|repo|store|etcd|auto-label|tx|acid|server fetch)/.test(txt)) return "database";
  if (/(router|route|http path|gateway|load balancer|js bundle|tool select)/.test(txt)) return "router";
  if (/(bind|param|parse|dom commit|prompt aug|schema)/.test(txt)) return "bind";
  if (/(filter|query parse|rbac|acl|clean|rerank|post-process|validate)/.test(txt)) return "filter";
  if (/(json|response|200|201|ssr html|audit|predict|observe|result)/.test(txt)) return "json";
  if (/(client|browser|fetch|request|mobile)/.test(txt)) return "client";

  // Domain fallbacks so every node stays on-theme
  switch (domainKind) {
    case "backend":
      return "router";
    case "js_react":
      return "tree";
    case "devops":
      return "k8s";
    case "ml":
      return "neural";
    case "llm":
      return "stream";
    default:
      return "client";
  }
}

export function PipelineNodeSvgIcon({
  iconId,
  cardTone = "idle",
}: {
  iconId: PipelineIconId;
  cardTone?: "idle" | "active" | "done" | "error";
}) {
  // Active / Done / Error cards use bright warm/lime/coral surfaces, so crisp dark stroke ensures max contrast in both light & dark modes
  const strokeInk = cardTone === "idle" ? "var(--ink)" : "#1E1E1E";
  const fillPaper = cardTone === "idle" ? "var(--surface)" : "#FAF7F0";

  const common = {
    viewBox: "0 0 48 44",
    width: 44,
    height: 40,
    fill: "none",
    stroke: strokeInk,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "shrink-0 overflow-visible",
    "aria-hidden": true as const,
  };

  switch (iconId) {
    case "client":
      return (
        <svg {...common}>
          <rect x="4" y="8" width="28" height="24" rx="4" fill={fillPaper} />
          <line x1="4" y1="15" x2="32" y2="15" />
          <circle cx="9" cy="11.5" r="1" fill={strokeInk} />
          <circle cx="13" cy="11.5" r="1" fill={strokeInk} />
          <path className="anim-client-arc1" d="M36 16a7 7 0 0 1 0 10" />
          <path className="anim-client-arc2" d="M40 12a12 12 0 0 1 0 18" />
          <circle className="anim-client-dot" cx="18" cy="23" r="2.8" fill={strokeInk} />
        </svg>
      );
    case "router":
      return (
        <svg {...common}>
          <circle cx="9" cy="22" r="3.5" fill={fillPaper} />
          <path d="M12.5 22H22L30 11H36" opacity="0.45" />
          <path d="M12.5 22H22L30 33H36" opacity="0.45" />
          <path className="anim-router-path" d="M12.5 22H35.5" strokeWidth="2.5" />
          <circle cx="39" cy="11" r="2.5" fill={fillPaper} />
          <circle className="anim-router-target" cx="39" cy="22" r="3.5" fill={strokeInk} />
          <circle cx="39" cy="33" r="2.5" fill={fillPaper} />
        </svg>
      );
    case "bind":
      return (
        <svg {...common} strokeWidth={2.2}>
          <path className="anim-bind-l" d="M13 10c-3 0-4 2-4 5v4c0 2-1.5 3-3 3 1.5 0 3 1 3 3v4c0 3 1 5 4 5" />
          <path className="anim-bind-r" d="M35 10c3 0 4 2 4 5v4c0 2 1.5 3 3 3-1.5 0-3 1-3 3v4c0 3-1 5-4 5" />
          <rect className="anim-bind-chip" x="16" y="15" width="16" height="14" rx="4" fill={fillPaper} />
          <circle cx="21" cy="22" r="1.4" fill={strokeInk} />
          <line x1="25" y1="22" x2="29" y2="22" />
        </svg>
      );
    case "filter":
      return (
        <svg {...common} strokeWidth={2.2}>
          <line x1="8" y1="12" x2="40" y2="12" />
          <line x1="8" y1="22" x2="40" y2="22" />
          <line x1="8" y1="32" x2="40" y2="32" />
          <circle className="anim-filter-k1" cx="16" cy="12" r="3.5" fill={fillPaper} />
          <circle className="anim-filter-k2" cx="31" cy="22" r="3.5" fill={fillPaper} />
          <circle className="anim-filter-k3" cx="19" cy="32" r="3.5" fill={fillPaper} />
        </svg>
      );
    case "database":
      return (
        <svg {...common}>
          <ellipse cx="24" cy="11" rx="14" ry="4.5" fill={fillPaper} />
          <path d="M10 11v21c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5V11" fill={fillPaper} />
          <path d="M10 18c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5" />
          <path d="M10 25c0 2.5 6.3 4.5 14 4.5s14-2 14-4.5" />
          <line className="anim-db-scan" x1="7" y1="13" x2="41" y2="13" stroke={strokeInk} strokeWidth="2.6" />
        </svg>
      );
    case "json":
      return (
        <svg {...common}>
          <rect x="8" y="6" width="24" height="30" rx="4" fill={fillPaper} />
          <line className="anim-json-line" x1="13" y1="14" x2="27" y2="14" />
          <line className="anim-json-line" x1="13" y1="20" x2="24" y2="20" />
          <line className="anim-json-line" x1="13" y1="26" x2="21" y2="26" />
          <g className="anim-json-check">
            <circle cx="34" cy="30" r="8" fill="#BFEA7C" stroke="#1E1E1E" />
            <path d="M30.5 30l2.3 2.3 4.7-4.7" stroke="#1E1E1E" strokeWidth="2.2" />
          </g>
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M24 5l13 5v11c0 8.5-5.5 14.5-13 17.5C16.5 35.5 11 29.5 11 21V10l13-5z" fill={fillPaper} />
          <path d="M18.5 21.5l3.5 3.5 7.5-7.5" strokeWidth="2.4" />
          <line className="anim-shield-glint" x1="18" y1="10" x2="26" y2="32" stroke={strokeInk} strokeWidth="2" opacity="0.5" />
        </svg>
      );
    case "bucket":
      return (
        <svg {...common}>
          <circle className="anim-bucket-drop" cx="24" cy="9" r="3" fill={strokeInk} />
          <path d="M12 16h24l-3 21H15l-3-21z" fill={fillPaper} />
          <rect className="anim-bucket-fill" x="15.5" y="25" width="17" height="10" rx="2" fill="#7CE3F6" stroke="none" />
          <path d="M12 16h24l-3 21H15l-3-21z" />
        </svg>
      );
    case "cache":
      return (
        <svg {...common}>
          <rect x="7" y="7" width="34" height="30" rx="5" fill={fillPaper} />
          <path className="anim-cache-bolt" d="M26 11L17 23h7l-2 10 9-12h-7l2-10z" fill="#F5D779" stroke="#1E1E1E" />
        </svg>
      );
    case "event":
      return (
        <svg {...common}>
          <circle className="anim-event-ring" cx="18" cy="16" r="9" strokeDasharray="3 3" />
          <path d="M18 16l5 18 3.5-6.5L33 24 18 16z" fill={fillPaper} />
        </svg>
      );
    case "queue":
      return (
        <svg {...common}>
          <path d="M8 12h32M8 32h32" />
          <g className="anim-queue-item">
            <rect x="10" y="16" width="8" height="12" rx="2" fill={fillPaper} />
            <rect x="21" y="16" width="8" height="12" rx="2" fill="#7CE3F6" stroke="#1E1E1E" />
            <rect x="32" y="16" width="8" height="12" rx="2" fill={fillPaper} />
          </g>
        </svg>
      );
    case "tree":
      return (
        <svg {...common}>
          <path d="M24 13v6M24 19H13v7M24 19h11v7" />
          <circle className="anim-tree-n1" cx="24" cy="10" r="4" fill={fillPaper} />
          <circle className="anim-tree-n2" cx="13" cy="30" r="4" fill={fillPaper} />
          <circle className="anim-tree-n3" cx="35" cy="30" r="4" fill={fillPaper} />
        </svg>
      );
    case "diff":
      return (
        <svg {...common}>
          <rect className="anim-diff-l" x="6" y="10" width="15" height="24" rx="3" fill={fillPaper} />
          <rect className="anim-diff-r" x="27" y="10" width="15" height="24" rx="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <line x1="10" y1="17" x2="17" y2="17" />
          <line x1="31" y1="22" x2="38" y2="22" stroke="#1E1E1E" />
          <line x1="31" y1="27" x2="36" y2="27" stroke="#1E1E1E" />
        </svg>
      );
    case "paint":
      return (
        <svg {...common}>
          <rect x="7" y="8" width="34" height="26" rx="4" fill={fillPaper} />
          <line className="anim-paint-bar" x1="10" y1="12" x2="38" y2="12" strokeWidth="3" />
          <line x1="18" y1="38" x2="30" y2="38" />
        </svg>
      );
    case "loop":
      return (
        <svg {...common} strokeWidth={2.2}>
          <g className="anim-loop-spin">
            <path d="M35 22a11 11 0 1 1-3.2-7.8" />
            <polyline points="35 9 35 15 29 15" />
          </g>
        </svg>
      );
    case "git":
      return (
        <svg {...common} strokeWidth={2.2}>
          <line x1="12" y1="10" x2="12" y2="34" />
          <path d="M12 28c0-6 12-6 12-12" />
          <circle cx="12" cy="11" r="3.2" fill={fillPaper} />
          <circle cx="12" cy="32" r="3.2" fill={fillPaper} />
          <circle className="anim-git-commit" cx="24" cy="18" r="3.5" fill={strokeInk} />
        </svg>
      );
    case "test":
      return (
        <svg {...common}>
          <rect x="9" y="6" width="30" height="32" rx="4" fill={fillPaper} />
          <path className="anim-test-c1" d="M14 14l2 2 4-4" />
          <line x1="24" y1="14" x2="34" y2="14" />
          <path className="anim-test-c2" d="M14 22l2 2 4-4" />
          <line x1="24" y1="22" x2="34" y2="22" />
          <path className="anim-test-c3" d="M14 30l2 2 4-4" />
          <line x1="24" y1="30" x2="32" y2="30" />
        </svg>
      );
    case "docker":
      return (
        <svg {...common}>
          <rect x="7" y="25" width="34" height="11" rx="3" fill={fillPaper} />
          <rect x="11" y="17" width="8" height="8" rx="1.5" fill="#7CE3F6" stroke="#1E1E1E" />
          <rect x="20" y="17" width="8" height="8" rx="1.5" fill="#7CE3F6" stroke="#1E1E1E" />
          <rect className="anim-docker-box" x="29" y="12" width="8" height="8" rx="1.5" fill="#F5D779" stroke="#1E1E1E" />
        </svg>
      );
    case "k8s":
      return (
        <svg {...common}>
          <polygon className="anim-k8s-hex" points="24 6 38 14 38 30 24 38 10 30 10 14" fill={fillPaper} />
          <circle cx="24" cy="22" r="4" fill={strokeInk} />
          <line x1="24" y1="6" x2="24" y2="18" />
          <line x1="38" y1="30" x2="27.5" y2="24" />
          <line x1="10" y1="30" x2="20.5" y2="24" />
        </svg>
      );
    case "balancer":
      return (
        <svg {...common} strokeWidth={2.2}>
          <path className="anim-bal-flow" d="M6 22h12l10-11h12" />
          <path className="anim-bal-flow" d="M6 22h34" />
          <path className="anim-bal-flow" d="M6 22h12l10 11h12" />
          <circle cx="40" cy="11" r="2.5" fill={fillPaper} />
          <circle cx="40" cy="22" r="2.5" fill={fillPaper} />
          <circle cx="40" cy="33" r="2.5" fill={fillPaper} />
        </svg>
      );
    case "health":
      return (
        <svg {...common} strokeWidth={2.2}>
          <rect x="6" y="8" width="36" height="28" rx="5" fill={fillPaper} />
          <polyline className="anim-health-ecg" points="10 23 16 23 19 14 24 31 28 19 31 23 38 23" />
        </svg>
      );
    case "ingest":
      return (
        <svg {...common}>
          <circle className="anim-ingest-p1" cx="19" cy="9" r="2.4" fill={strokeInk} />
          <circle className="anim-ingest-p2" cx="29" cy="9" r="2.4" fill={strokeInk} />
          <path d="M10 15h28l-10 12v9h-8v-9L10 15z" fill={fillPaper} />
        </svg>
      );
    case "matrix":
      return (
        <svg {...common}>
          <line x1="8" y1="35" x2="40" y2="35" />
          <rect className="anim-mat-b1" x="11" y="18" width="6" height="17" rx="1.5" fill="#7CE3F6" stroke="#1E1E1E" />
          <rect className="anim-mat-b2" x="21" y="12" width="6" height="23" rx="1.5" fill={fillPaper} />
          <rect className="anim-mat-b3" x="31" y="21" width="6" height="14" rx="1.5" fill="#BFEA7C" stroke="#1E1E1E" />
        </svg>
      );
    case "neural":
      return (
        <svg {...common} strokeWidth={1.8}>
          <path className="anim-nn-sig" d="M11 13L24 10M11 13L24 22M11 31L24 22M11 31L24 34M24 10L37 22M24 22L37 22M24 34L37 22" />
          <circle cx="11" cy="13" r="3" fill={fillPaper} />
          <circle cx="11" cy="31" r="3" fill={fillPaper} />
          <circle cx="24" cy="10" r="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <circle cx="24" cy="22" r="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <circle cx="24" cy="34" r="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <circle cx="37" cy="22" r="3.5" fill={strokeInk} />
        </svg>
      );
    case "metrics":
      return (
        <svg {...common} strokeWidth={2.2}>
          <path d="M9 32a15 15 0 0 1 30 0" fill={fillPaper} />
          <line className="anim-met-needle" x1="24" y1="32" x2="24" y2="14" />
          <circle cx="24" cy="32" r="3" fill={strokeInk} />
        </svg>
      );
    case "tokenizer":
      return (
        <svg {...common}>
          <rect x="6" y="15" width="10" height="14" rx="3" fill={fillPaper} />
          <rect className="anim-tok-slice" x="19" y="15" width="10" height="14" rx="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <rect x="32" y="15" width="10" height="14" rx="3" fill="#BFEA7C" stroke="#1E1E1E" />
        </svg>
      );
    case "vector":
      return (
        <svg {...common}>
          <circle className="anim-vec-radar" cx="24" cy="22" r="13" strokeDasharray="3 3" />
          <circle cx="24" cy="22" r="3" fill={strokeInk} />
          <circle cx="13" cy="14" r="2.2" fill={fillPaper} />
          <circle cx="35" cy="15" r="2.2" fill={fillPaper} />
          <circle cx="33" cy="31" r="2.2" fill={fillPaper} />
          <circle cx="15" cy="30" r="2.2" fill={fillPaper} />
        </svg>
      );
    case "attention":
      return (
        <svg {...common}>
          <path className="anim-att-arc" d="M10 31C10 13 38 13 38 31" />
          <path className="anim-att-arc" d="M10 31C14 19 24 19 24 31" />
          <circle cx="10" cy="31" r="3" fill={strokeInk} />
          <circle cx="24" cy="31" r="3" fill="#7CE3F6" stroke="#1E1E1E" />
          <circle cx="38" cy="31" r="3" fill={fillPaper} />
        </svg>
      );
    case "stream":
      return (
        <svg {...common}>
          <rect x="6" y="8" width="36" height="28" rx="4" fill={fillPaper} />
          <line x1="11" y1="16" x2="29" y2="16" />
          <line x1="11" y1="22" x2="25" y2="22" />
          <line x1="11" y1="28" x2="21" y2="28" />
          <rect className="anim-stream-cur" x="24" y="25" width="4" height="6" fill={strokeInk} stroke="none" />
        </svg>
      );
    case "agent":
      return (
        <svg {...common}>
          <circle cx="24" cy="22" r="7" fill={fillPaper} />
          <g className="anim-agent-orb">
            <circle cx="24" cy="22" r="14" strokeDasharray="4 4" />
            <circle cx="24" cy="8" r="3" fill={strokeInk} />
          </g>
        </svg>
      );
  }
}
