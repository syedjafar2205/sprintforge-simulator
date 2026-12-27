"use client";

import React, { useMemo, useState } from "react";
import { GitBranch, GitCommitHorizontal, GitMerge, RotateCcw, Play, AlertTriangle } from "lucide-react";
import { VISUAL_COLOR_GRAMMAR } from "./motion";
import type { AppliedVisualLesson } from "../../../domain/visual-syllabus/types";

// --- Pure helpers (unit-tested in tests/ui/domain-mini-visualizers.test.ts) ---

export function computeSoftmax(logits: readonly number[], temperature: number): number[] {
  const safeTemp = Math.max(0.1, Number.isFinite(temperature) ? temperature : 1);
  if (logits.length === 0) return [];
  const scaled = logits.map((z) => z / safeTemp);
  const maxScaled = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - maxScaled));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export interface GitDagCommit {
  id: number;
  label: string;
  branch: "main" | "feat" | "merge";
  x: number;
  y: number;
  parents: number[];
}

export interface GitDagState {
  commits: GitDagCommit[];
  activeBranch: "main" | "feat";
  hasFeat: boolean;
  mainHead: number;
  featHead: number;
  caption: string;
}

export const INITIAL_GIT_DAG: GitDagState = {
  commits: [
    { id: 0, label: "c1", branch: "main", x: 64, y: 66, parents: [] },
    { id: 1, label: "c2", branch: "main", x: 152, y: 66, parents: [0] },
  ],
  activeBranch: "main",
  hasFeat: false,
  mainHead: 1,
  featHead: -1,
  caption: "Create a feature branch, commit on it, then merge back into main.",
};

export function gitDagStep(
  state: GitDagState,
  action: "commit" | "branch_feat" | "merge" | "reset"
): GitDagState {
  if (action === "reset") return INITIAL_GIT_DAG;
  if (action === "branch_feat") {
    return {
      ...state,
      hasFeat: true,
      featHead: state.hasFeat ? state.featHead : state.mainHead,
      activeBranch: "feat",
      caption: "HEAD moved to branch feat — next commit splits onto the blue rail below.",
    };
  }
  if (action === "commit") {
    if (state.commits.length >= 7) {
      return { ...state, caption: "Rail full (7 commits) — click Reset to replay." };
    }
    const id = state.commits.length;
    const parentId = state.activeBranch === "feat" ? state.featHead : state.mainHead;
    const x = 64 + id * 86;
    const y = state.activeBranch === "feat" ? 136 : 66;
    const nextCommit: GitDagCommit = {
      id,
      label: `c${id + 1}`,
      branch: state.activeBranch,
      x,
      y,
      parents: [parentId],
    };
    return {
      ...state,
      commits: [...state.commits, nextCommit],
      mainHead: state.activeBranch === "main" ? id : state.mainHead,
      featHead: state.activeBranch === "feat" ? id : state.featHead,
      caption: `Committed ${nextCommit.label} on ${state.activeBranch} — HEAD slid forward.`,
    };
  }
  // merge
  if (!state.hasFeat || state.featHead === state.mainHead) {
    return {
      ...state,
      caption: "Switch to feat and add at least one commit before merging.",
    };
  }
  const id = state.commits.length;
  const x = Math.min(606, 64 + id * 86);
  const mergeCommit: GitDagCommit = {
    id,
    label: "M",
    branch: "merge",
    x,
    y: 66,
    parents: [state.mainHead, state.featHead],
  };
  return {
    commits: [...state.commits, mergeCommit],
    activeBranch: "main",
    hasFeat: false,
    mainHead: id,
    featHead: -1,
    caption: "Merged feat into main — both rails converge into the green merge commit.",
  };
}

// --- Shared compact lab chrome ---

function LabHeader({ badge, title, subtitle }: { badge: string; title: string; subtitle: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line-soft)] pb-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-[var(--accent)]/12 border border-[var(--accent)]/30 px-1.5 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-wider text-[var(--accent)]">
            {badge}
          </span>
          <h4 className="text-xs sm:text-[13px] font-extrabold text-[var(--ink)]">{title}</h4>
        </div>
        <p className="text-[11px] text-[var(--ink-3)] leading-snug">{subtitle}</p>
      </div>
      <div className="hidden sm:flex flex-wrap items-center gap-2 text-[9.5px] font-mono font-bold text-[var(--ink-3)]">
        {VISUAL_COLOR_GRAMMAR.slice(0, 3).map((t) => (
          <span key={t.role} className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.colorVar }} />
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// --- 1. HTML / CSS Live Flex & Grid Lab ---

function WebFlexGridLab() {
  const [layout, setLayout] = useState<"flex" | "grid">("flex");
  const [direction, setDirection] = useState<"row" | "column">("row");
  const [justify, setJustify] = useState<"flex-start" | "center" | "space-between">("space-between");
  const [gap, setGap] = useState<8 | 14 | 20>(8);

  const cssSnippet =
    layout === "flex"
      ? `display: flex;\nflex-direction: ${direction};\njustify-content: ${justify};\ngap: ${gap}px;`
      : `display: grid;\ngrid-template-columns: repeat(3, minmax(0, 1fr));\ngap: ${gap}px;`;

  const containerStyle: React.CSSProperties =
    layout === "flex"
      ? { display: "flex", flexDirection: direction, justifyContent: justify, gap: `${gap}px`, flexWrap: "wrap" }
      : { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: `${gap}px` };

  const btnCls = (active: boolean) =>
    `rounded-[var(--r-sm)] border px-2 py-1 font-mono text-[10.5px] font-bold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer whitespace-nowrap ${
      active
        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--accent)]"
    }`;

  return (
    <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-3 shadow-[var(--sh-sm)]">
      <LabHeader
        badge="Try It Live"
        title="Flexbox vs CSS Grid Sandbox"
        subtitle="Toggle rules below to see items reflow immediately with zero guesswork."
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setLayout("flex")} className={btnCls(layout === "flex")}>Flex</button>
        <button type="button" onClick={() => setLayout("grid")} className={btnCls(layout === "grid")}>Grid</button>
        {layout === "flex" && (
          <>
            <button type="button" onClick={() => setDirection((d) => (d === "row" ? "column" : "row"))} className={btnCls(direction === "column")}>
              {direction === "row" ? "row" : "column"}
            </button>
            <button type="button" onClick={() => setJustify("flex-start")} className={btnCls(justify === "flex-start")}>start</button>
            <button type="button" onClick={() => setJustify("center")} className={btnCls(justify === "center")}>center</button>
            <button type="button" onClick={() => setJustify("space-between")} className={btnCls(justify === "space-between")}>between</button>
          </>
        )}
        <button type="button" onClick={() => setGap((g) => (g === 8 ? 14 : g === 14 ? 20 : 8))} className={btnCls(false)}>
          gap: {gap}px
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr] gap-2.5 items-stretch">
        <div
          className="rounded-[var(--r-sm)] border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 min-h-[108px]"
          style={containerStyle}
        >
          {["Header", "Card", "Action"].map((label, idx) => (
            <div
              key={`${layout}-${direction}-${justify}-${gap}-${label}`}
              className="learn-row-enter flex items-center justify-center rounded-[var(--r-sm)] border border-[var(--accent)]/35 bg-[var(--accent)]/15 px-3 py-2 font-mono text-[11px] font-black text-[var(--ink)] min-w-0 truncate"
              style={{ animationDelay: `${idx * 35}ms` }}
            >
              {label}
            </div>
          ))}
        </div>
        <pre className="m-0 rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper)] p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--ink-2)] overflow-x-auto">
          {cssSnippet}
        </pre>
      </div>
    </div>
  );
}

// --- 2. Git Commit DAG Lab ---

function GitDagLab() {
  const [dag, setDag] = useState<GitDagState>(INITIAL_GIT_DAG);

  const btnCls =
    "inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-[var(--ink)] transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap";

  return (
    <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
      <LabHeader
        badge="Try It Live"
        title="Interactive Git Commit Graph"
        subtitle="Watch curved branch rails and HEAD move as you commit, branch, and merge."
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDag((s) => gitDagStep(s, "commit"))}
          className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent)] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-white transition-[opacity,transform] duration-150 ease-out active:scale-[0.97] hover:opacity-90 cursor-pointer whitespace-nowrap"
        >
          <GitCommitHorizontal className="h-3.5 w-3.5" />
          Commit on {dag.activeBranch}
        </button>
        <button type="button" onClick={() => setDag((s) => gitDagStep(s, "branch_feat"))} className={btnCls}>
          <GitBranch className="h-3.5 w-3.5" />
          Branch feat
        </button>
        <button
          type="button"
          onClick={() => setDag((s) => gitDagStep(s, "merge"))}
          className={`${btnCls} border-[var(--success)]/50 text-[var(--success)]`}
        >
          <GitMerge className="h-3.5 w-3.5" />
          Merge
        </button>
        <button type="button" onClick={() => setDag((s) => gitDagStep(s, "reset"))} className={btnCls} aria-label="Reset git graph">
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper)] p-2 overflow-x-auto">
        <svg viewBox="0 0 650 176" className="w-full min-w-[420px] h-[146px] block" role="img" aria-label="Interactive Git commit DAG">
          {dag.commits.flatMap((c) =>
            c.parents.map((pid) => {
              const p = dag.commits.find((k) => k.id === pid);
              if (!p) return null;
              const color = c.branch === "feat" || p.branch === "feat" ? "var(--blue)" : c.branch === "merge" ? "var(--success)" : "var(--accent)";
              const d =
                p.y === c.y
                  ? `M ${p.x} ${p.y} L ${c.x} ${c.y}`
                  : `M ${p.x} ${p.y} C ${(p.x + c.x) / 2} ${p.y}, ${(p.x + c.x) / 2} ${c.y}, ${c.x} ${c.y}`;
              return (
                <path
                  key={`${pid}-${c.id}`}
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  pathLength={100}
                  className="hairline-path-draw"
                />
              );
            })
          )}
          {dag.commits.map((c) => {
            const isHead =
              (dag.activeBranch === "main" && c.id === dag.mainHead) ||
              (dag.activeBranch === "feat" && c.id === dag.featHead);
            const fill =
              c.branch === "merge" ? "var(--success)" : c.branch === "feat" ? "var(--blue)" : "var(--accent)";
            return (
              <g key={c.id} transform={`translate(${c.x}, ${c.y})`} className="learn-pop-in">
                <circle
                  r="16"
                  fill={fill}
                  stroke={isHead ? "var(--ink)" : "var(--surface)"}
                  strokeWidth={isHead ? 3 : 2}
                />
                <text textAnchor="middle" y="4" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="800" fill="#ffffff">
                  {c.label}
                </text>
                {isHead && (
                  <g transform="translate(0, -34)">
                    <rect x="-22" y="-10" width="44" height="19" rx="5" fill="var(--ink)" />
                    <text textAnchor="middle" y="3" fontSize="10" fontFamily="ui-monospace, monospace" fontWeight="800" fill="var(--surface)">
                      HEAD
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="text-[11px] font-mono text-[var(--ink-2)]">{dag.caption}</p>
    </div>
  );
}

// --- 3. LLM Attention + Temperature Lab ---

const ATTN_TOKENS = ["The", "cat", "sat", "on", "the", "mat"] as const;
const ATTN_MATRIX: readonly (readonly number[])[] = [
  [0.45, 0.25, 0.1, 0.05, 0.1, 0.05],
  [0.12, 0.35, 0.33, 0.05, 0.03, 0.12],
  [0.05, 0.42, 0.22, 0.12, 0.04, 0.15],
  [0.04, 0.1, 0.28, 0.18, 0.12, 0.28],
  [0.08, 0.08, 0.05, 0.14, 0.25, 0.4],
  [0.04, 0.28, 0.22, 0.18, 0.12, 0.16],
];
const NEXT_TOKEN_LOGITS = [
  { token: "quietly", logit: 2.3 },
  { token: "down", logit: 1.9 },
  { token: "softly", logit: 1.1 },
  { token: "dreaming", logit: 0.5 },
] as const;

function LlmAttentionLab() {
  const [activeTok, setActiveTok] = useState(2);
  const [temp, setTemp] = useState(0.7);
  const probs = useMemo(
    () => computeSoftmax(NEXT_TOKEN_LOGITS.map((x) => x.logit), temp),
    [temp]
  );

  const weights = ATTN_MATRIX[activeTok] ?? ATTN_MATRIX[0];
  const xOf = (i: number) => 56 + i * 105;
  const sx = xOf(activeTok);

  return (
    <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
      <LabHeader
        badge="Try It Live"
        title="Self-Attention Arcs & Temperature Softmax"
        subtitle="Tap any word to trace attention weights, or slide temperature to reshape next-token probabilities."
      />
      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper)] p-2.5 space-y-1.5 overflow-x-auto">
        <svg viewBox="0 0 640 78" className="w-full min-w-[360px] h-[68px] block" aria-hidden="true">
          {weights.map((w, i) => {
            if (i === activeTok) return null;
            const tx = xOf(i);
            const h = Math.min(68, 20 + Math.abs(i - activeTok) * 11);
            return (
              <path
                key={`${activeTok}-${i}`}
                d={`M ${sx} 74 Q ${(sx + tx) / 2} ${74 - h} ${tx} 74`}
                fill="none"
                stroke="var(--accent)"
                strokeOpacity={Number((0.2 + w * 1.35).toFixed(2))}
                strokeWidth={Number((1.2 + w * 7.5).toFixed(1))}
                strokeLinecap="round"
                pathLength={100}
                className="hairline-path-draw"
                style={{ animationDelay: `${Math.abs(i - activeTok) * 35}ms` }}
              />
            );
          })}
        </svg>
        <div className="flex justify-between gap-1.5 min-w-[360px] px-1">
          {ATTN_TOKENS.map((tok, i) => {
            const on = i === activeTok;
            return (
              <button
                key={`${tok}-${i}`}
                type="button"
                onClick={() => setActiveTok(i)}
                className={`flex-1 rounded-[var(--r-sm)] border px-2 py-1.5 font-mono text-[11px] font-bold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer ${
                  on
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]"
                }`}
              >
                {tok}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper-2)] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[var(--ink)]">Next-token Probability</span>
          <label className="inline-flex items-center gap-2 font-mono text-[var(--ink-2)]">
            Temp
            <input
              type="range"
              min="0.1"
              max="1.8"
              step="0.1"
              value={temp}
              onChange={(e) => setTemp(Number(e.target.value))}
              className="w-24 accent-[var(--accent)]"
              aria-label="LLM temperature"
            />
            <span className="font-black tabular-nums text-[var(--accent)] w-6 text-right">{temp.toFixed(1)}</span>
          </label>
        </div>
        <div className="space-y-1.5">
          {NEXT_TOKEN_LOGITS.map((item, i) => {
            const pct = (probs[i] ?? 0) * 100;
            return (
              <div key={item.token} className="grid grid-cols-[68px_1fr_44px] items-center gap-2 font-mono text-[10.5px]">
                <span className="font-bold text-[var(--ink)] truncate">{item.token}</span>
                <div className="h-2.5 rounded-full border border-[var(--line-soft)] bg-[var(--surface)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-transform duration-200 ease-out origin-left"
                    style={{
                      transform: `scaleX(${Math.max(0.01, probs[i] ?? 0)})`,
                      backgroundColor: i === 0 ? "var(--success)" : "var(--accent)",
                    }}
                  />
                </div>
                <span className="text-right tabular-nums text-[var(--ink-2)]">{pct.toFixed(1)}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// --- 4. Core CS TCP 3-Way Handshake Lab ---

const TCP_STEPS = [
  { label: "SYN", dir: "right", desc: "Client sends SYN (seq=100) asking to open a connection." },
  { label: "SYN-ACK", dir: "left", desc: "Server replies SYN-ACK (ack=101, seq=300) confirming readiness." },
  { label: "ACK", dir: "right", desc: "Client sends ACK (ack=301) — TCP connection is ESTABLISHED." },
  { label: "DATA", dir: "right", desc: "Safe bidirectional data transfer begins over the open socket." },
] as const;

function CoreCsTcpLab() {
  const [step, setStep] = useState(0);
  const [dropSim, setDropSim] = useState(false);

  const cur = TCP_STEPS[step];
  const isRight = cur.dir === "right";

  return (
    <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5 shadow-[var(--sh-sm)]">
      <LabHeader
        badge="Try It Live"
        title="TCP 3-Way Handshake Simulator"
        subtitle="Step packets between Client and Server, or simulate a dropped packet to see retry handling."
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setStep((s) => (s + 1) % TCP_STEPS.length)}
          className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent)] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-white active:scale-[0.97] transition-[opacity,transform] duration-150 ease-out hover:opacity-90 cursor-pointer whitespace-nowrap"
        >
          <Play className="h-3 w-3" />
          Next Packet ({step + 1}/{TCP_STEPS.length})
        </button>
        <button
          type="button"
          onClick={() => setDropSim((d) => !d)}
          className={`inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-2.5 py-1.5 font-mono text-[10.5px] font-bold active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ease-out cursor-pointer whitespace-nowrap ${
            dropSim
              ? "border-[var(--danger)] bg-[var(--danger)]/12 text-[var(--danger)]"
              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)]"
          }`}
        >
          <AlertTriangle className="h-3 w-3" />
          {dropSim ? "Drop ON (Retry)" : "Simulate Drop"}
        </button>
      </div>
      <div className="rounded-[var(--r-sm)] border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-3 space-y-2">
        <div className="flex justify-center">
          <div
            key={`${step}-${dropSim}`}
            className="learn-row-enter max-w-full rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-black text-center break-words"
            style={{
              borderColor: dropSim ? "var(--danger)" : isRight ? "var(--accent)" : "var(--success)",
              backgroundColor: dropSim
                ? "color-mix(in srgb, var(--danger) 14%, var(--surface))"
                : isRight
                  ? "color-mix(in srgb, var(--accent) 14%, var(--surface))"
                  : "color-mix(in srgb, var(--success) 14%, var(--surface))",
              color: dropSim ? "var(--danger)" : isRight ? "var(--accent)" : "var(--success)",
            }}
          >
            {dropSim ? `${cur.label} × lost → retry` : isRight ? `${cur.label} →` : `← ${cur.label}`}
          </div>
        </div>
        <div className="grid grid-cols-[64px_1fr_64px] items-center gap-2">
          <div className="rounded-[var(--r-sm)] border border-[var(--blue)]/50 bg-[var(--blue)]/15 py-2 text-center font-mono text-[11px] font-black text-[var(--ink)]">
            Client
          </div>
          <div className="relative flex items-center justify-center">
            <div className="w-full h-[2px] bg-[var(--line-mid)]" />
            <span
              aria-hidden="true"
              className="absolute text-xs font-black leading-none"
              style={{
                color: dropSim ? "var(--danger)" : isRight ? "var(--accent)" : "var(--success)",
              }}
            >
              {dropSim ? "↻" : isRight ? "→" : "←"}
            </span>
          </div>
          <div className="rounded-[var(--r-sm)] border border-[var(--success)]/50 bg-[var(--success)]/15 py-2 text-center font-mono text-[11px] font-black text-[var(--ink)]">
            Server
          </div>
        </div>
      </div>
      <p className="text-[11px] font-mono text-[var(--ink-2)]">
        {dropSim ? "Timeout expired — sender automatically retransmits the missing packet until ACK arrives." : cur.desc}
      </p>
    </div>
  );
}

export function DomainMiniVisualizer({ domainKind }: { domainKind: AppliedVisualLesson["domainKind"] }) {
  if (domainKind === "web") return <WebFlexGridLab />;
  if (domainKind === "git") return <GitDagLab />;
  if (domainKind === "llm") return <LlmAttentionLab />;
  if (domainKind === "core_cs") return <CoreCsTcpLab />;
  return null;
}
