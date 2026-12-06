"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { AcademyTopic, AcademyTrackId } from "../../domain/academy-types";

interface VisualStepperProps {
  topic: AcademyTopic;
  trackId: AcademyTrackId;
  phaseNumber: number;
}

type VisualMode = "binary_search" | "bfs_graph" | "cache_flow" | "rate_limit" | "blueprint";

function detectVisualMode(topic: AcademyTopic, trackId: AcademyTrackId): VisualMode {
  const hay = `${topic.id} ${topic.title} ${topic.kidAnalogy}`.toLowerCase();
  if (hay.includes("binary search") || hay.includes("lower bound") || hay.includes("search in rotated")) {
    return "binary_search";
  }
  if (hay.includes("bfs") || hay.includes("dfs") || hay.includes("graph") || hay.includes("shortest")) {
    return "bfs_graph";
  }
  if (hay.includes("cache") || hay.includes("redis") || hay.includes("cdn") || hay.includes("ttl")) {
    return "cache_flow";
  }
  if (hay.includes("rate limit") || hay.includes("token bucket") || hay.includes("queue") || hay.includes("circuit breaker")) {
    return "rate_limit";
  }
  if (trackId === "dsa" && topic.phaseNumber === 4) return "binary_search";
  if (trackId === "sysdesign" && topic.phaseNumber === 3) return "cache_flow";
  return "blueprint";
}

const BINARY_STEPS = [
  {
    l: 0,
    m: 3,
    r: 7,
    found: false,
    caption: "Step 1: Search [0..7] for target 42. mid=3 (value 21 < 42) -> discard left half, set L = mid + 1 = 4.",
  },
  {
    l: 4,
    m: 5,
    r: 7,
    found: true,
    caption: "Step 2: Search [4..7]. mid=5 (value 42 === 42) -> Target FOUND in just 2 steps (O(log n))!",
  },
];

const BINARY_ARRAY = [3, 9, 14, 21, 35, 42, 58, 71];

const BFS_STEPS = [
  { active: "A", visited: ["A"], queue: ["B", "C"], caption: "Step 1: Pop A, mark Visited {A}, enqueue neighbors [B, C]." },
  { active: "B", visited: ["A", "B"], queue: ["C", "D", "E"], caption: "Step 2: Pop B (FIFO), enqueue children [D, E] -> Queue [C, D, E]." },
  { active: "C", visited: ["A", "B", "C"], queue: ["D", "E", "F"], caption: "Step 3: Pop C, enqueue [F] -> all Level-1 nodes scanned before Level-2!" },
  { active: "D", visited: ["A", "B", "C", "D", "E", "F"], queue: [], caption: "Step 4: Finish Level-2 [D, E, F]. Shortest hop distance confirmed cleanly!" },
];

const CACHE_STEPS = [
  { activeNode: 0, badge: "REQ GET /items", caption: "Step 1: Client sends GET /items request to API gateway." },
  { activeNode: 1, badge: "MISS (0ms)", caption: "Step 2: Redis key miss -> cache does not have items:p1 yet." },
  { activeNode: 2, badge: "DB QUERY 28ms", caption: "Step 3: Fetch clean rows from PostgreSQL & write SETEX TTL=60s into Redis." },
  { activeNode: 1, badge: "CACHE HIT 1.8ms ✓", caption: "Step 4: Next 1,000 students hit Redis in <2ms with zero DB load!" },
];

const RATE_STEPS = [
  { tokens: 3, lastStatus: "200 OK", req: 1, caption: "Step 1: Bucket full [3/3 tokens]. Request #1 allowed (2 remaining)." },
  { tokens: 2, lastStatus: "200 OK", req: 2, caption: "Step 2: Request #2 consumes token -> 200 OK (1 token left)." },
  { tokens: 1, lastStatus: "200 OK", req: 3, caption: "Step 3: Request #3 uses last token -> 200 OK (0 tokens left)." },
  { tokens: 0, lastStatus: "429 BLOCKED", req: 4, caption: "Step 4: Request #4 bursts with 0 tokens -> rejected cleanly with HTTP 429!" },
];

export function VisualStepper({ topic, trackId, phaseNumber }: VisualStepperProps) {
  const mode = detectVisualMode(topic, trackId);
  const maxSteps =
    mode === "binary_search"
      ? BINARY_STEPS.length
      : mode === "bfs_graph"
        ? BFS_STEPS.length
        : mode === "cache_flow"
          ? CACHE_STEPS.length
          : mode === "rate_limit"
            ? RATE_STEPS.length
            : Math.max(1, topic.blueprintLayers.length);

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [topic.id, trackId, phaseNumber]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 1 >= maxSteps ? 0 : s + 1));
    }, 1400);
    return () => window.clearInterval(id);
  }, [playing, maxSteps]);

  const clampedStep = Math.min(step, maxSteps - 1);

  return (
    <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label text-[11px]">
          Interactive Step Animation ·{" "}
          {mode === "binary_search"
            ? "Binary Search Pointers (L / Mid / R)"
            : mode === "bfs_graph"
              ? "BFS Level-Order Queue Animation"
              : mode === "cache_flow"
                ? "Redis Read-Through Cache Flow"
                : mode === "rate_limit"
                  ? "Token Bucket Rate Limiter"
                  : "Live Request & Data Flow Animator"}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={clampedStep === 0}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Previous animation step"
          >
            <SkipBack className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="btn press btn-primary !h-7 !px-2.5 text-[11px]"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? "Pause" : "Animate"}
          </button>
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1 >= maxSteps ? 0 : s + 1))}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Next animation step"
          >
            <SkipForward className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
            className="btn press !h-7 !px-2 text-[11px]"
            aria-label="Reset animation"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Mode-Specific Live Animated Visual Canvas */}
      {mode === "binary_search" && (() => {
        const cur = BINARY_STEPS[clampedStep];
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {BINARY_ARRAY.map((val, idx) => {
                const inRange = idx >= cur.l && idx <= cur.r;
                const isMid = idx === cur.m;
                return (
                  <div
                    key={val}
                    className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] p-2 text-center transition-all ${
                      isMid
                        ? cur.found
                          ? "bg-[var(--acid)] text-[#111] scale-[1.03]"
                          : "bg-[var(--yellow)] text-[#111] scale-[1.03]"
                        : inRange
                          ? "bg-[var(--surface)]"
                          : "bg-[var(--paper-2)] opacity-45"
                    }`}
                  >
                    <div className="text-[9px] font-mono text-[var(--ink-3)]">idx {idx}</div>
                    <div className="text-sm font-black font-mono">{val}</div>
                    <div className="text-[9px] font-extrabold min-h-[14px]">
                      {[idx === cur.l ? "L" : "", isMid ? "M" : "", idx === cur.r ? "R" : ""]
                        .filter(Boolean)
                        .join("/")}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs font-bold text-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 rounded border border-[var(--line-mid)]">
              {cur.caption}
            </p>
          </div>
        );
      })()}

      {mode === "bfs_graph" && (() => {
        const cur = BFS_STEPS[clampedStep];
        const nodes = ["A", "B", "C", "D", "E", "F"];
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {nodes.map((node) => {
                const isActive = cur.active === node;
                const isVisited = cur.visited.includes(node);
                const inQueue = cur.queue.includes(node);
                return (
                  <div
                    key={node}
                    className={`rounded-[var(--r-sm)] border-2 border-[var(--ink)] p-2 text-center transition-all ${
                      isActive
                        ? "bg-[var(--yellow)] text-[#111] scale-[1.04]"
                        : isVisited
                          ? "bg-[var(--acid)] text-[#111]"
                          : inQueue
                            ? "bg-[var(--cyan)] text-[#111]"
                            : "bg-[var(--surface)] opacity-60"
                    }`}
                  >
                    <div className="text-sm font-black font-mono">{node}</div>
                    <div className="text-[9px] font-bold">
                      {isActive ? "Scanning" : isVisited ? "Visited" : inQueue ? "Queued" : "Waiting"}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs font-bold text-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 rounded border border-[var(--line-mid)]">
              {cur.caption}
            </p>
          </div>
        );
      })()}

      {mode === "cache_flow" && (() => {
        const cur = CACHE_STEPS[clampedStep];
        const tiers = ["Client Browser", "Redis Cache (<2ms)", "PostgreSQL DB (28ms)"];
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {tiers.map((tier, idx) => (
                <div
                  key={tier}
                  className={`min-w-0 overflow-hidden rounded-[var(--r-sm)] border-2 border-[var(--ink)] p-2.5 text-center transition-all ${
                    cur.activeNode === idx
                      ? idx === 1 && cur.badge.includes("HIT")
                        ? "bg-[var(--acid)] text-[#111] scale-[1.02]"
                        : "bg-[var(--yellow)] text-[#111] scale-[1.02]"
                      : "bg-[var(--surface)] opacity-75"
                  }`}
                >
                  <p className="text-xs font-extrabold">{tier}</p>
                  {cur.activeNode === idx && (
                    <span className="inline-block mt-1 rounded bg-[#181816] text-white px-2 py-0.5 text-[10px] font-mono font-bold">
                      {cur.badge}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs font-bold text-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 rounded border border-[var(--line-mid)]">
              {cur.caption}
            </p>
          </div>
        );
      })()}

      {mode === "rate_limit" && (() => {
        const cur = RATE_STEPS[clampedStep];
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold">Bucket Tokens:</span>
                {[0, 1, 2].map((slot) => (
                  <span
                    key={slot}
                    className={`h-5 w-5 rounded-full border-2 border-[var(--ink)] inline-block transition-colors ${
                      slot < cur.tokens ? "bg-[var(--acid)]" : "bg-[var(--paper-2)] opacity-40"
                    }`}
                  />
                ))}
              </div>
              <span
                className={`rounded border-2 border-[var(--ink)] px-2.5 py-0.5 text-xs font-mono font-black ${
                  cur.lastStatus.startsWith("429")
                    ? "bg-[var(--coral)] text-[#111]"
                    : "bg-[var(--mint)] text-[#111]"
                }`}
              >
                Req #{cur.req}: {cur.lastStatus}
              </span>
            </div>
            <p className="text-xs font-bold text-[var(--ink)] bg-[var(--paper-2)] px-3 py-1.5 rounded border border-[var(--line-mid)]">
              {cur.caption}
            </p>
          </div>
        );
      })()}

      {mode === "blueprint" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch">
          {topic.blueprintLayers.map((bl, idx) => {
            const fills = ["bg-[#fadd7c]", "bg-[#c9bcf5]", "bg-[#8196f5]", "bg-[#c9f07a]"];
            const isActive = clampedStep === idx;
            return (
              <button
                key={bl.layer}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStep(idx);
                }}
                className={`min-w-0 overflow-hidden text-left rounded-[var(--r-sm)] border-2 border-[var(--ink)] p-3 flex flex-col justify-between gap-1.5 text-[#111] transition-all ${
                  fills[idx % fills.length]
                } ${isActive ? "ring-4 ring-[var(--accent)] -translate-y-0.5" : "opacity-85 hover:opacity-100"}`}
              >
                <div className="space-y-1 min-w-0">
                  <span className="inline-block max-w-full rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-black break-words">
                    {bl.layer}
                  </span>
                  <p className="text-xs font-black leading-snug break-words [overflow-wrap:anywhere]">
                    {bl.component}
                  </p>
                  <p className="text-[11px] font-semibold leading-snug text-[#232321] break-words [overflow-wrap:anywhere]">
                    {bl.detail}
                  </p>
                </div>
                <span className="text-[10px] font-mono font-extrabold pt-1 border-t border-[#232321]/20">
                  {idx < topic.blueprintLayers.length - 1
                    ? `Data flows → Step ${idx + 2}`
                    : "Verified Output ✓"}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Step Slider */}
      <div className="flex items-center gap-3 pt-1">
        <span className="text-[10px] font-mono font-bold text-[var(--ink-2)] shrink-0">
          Step {clampedStep + 1} / {maxSteps}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(0, maxSteps - 1)}
          value={clampedStep}
          onChange={(e) => {
            setPlaying(false);
            setStep(Number(e.target.value));
          }}
          aria-label="Step through visual animation"
          className="w-full accent-[#2645e8] cursor-pointer"
        />
      </div>
    </div>
  );
}
