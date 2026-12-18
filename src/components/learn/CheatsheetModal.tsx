"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen, FileCode2, X } from "lucide-react";
import { Button, Label, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export type CheatsheetTab = "sql" | "algo" | "sysdesign" | "http" | "git";

export interface CheatsheetModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: CheatsheetTab;
}

const TABS: Array<{ id: CheatsheetTab; label: string }> = [
  { id: "sql", label: "SQL Order & Joins" },
  { id: "algo", label: "Algo Patterns & Big-O" },
  { id: "sysdesign", label: "System Design Numbers" },
  { id: "http", label: "HTTP & Auth" },
  { id: "git", label: "Git & CI" },
];

/**
 * Quick-reference engineering cheatsheet modal styled in RoleLoop Neo-Brutalist cards.
 */
export function CheatsheetModal({
  open,
  onClose,
  initialTab = "sql",
}: CheatsheetModalProps) {
  const [activeTab, setActiveTab] = useState<CheatsheetTab>(initialTab);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[115] flex items-center justify-center p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Engineering cheatsheets modal"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[88dvh] w-full max-w-4xl flex-col rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] bg-[var(--paper-2)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Mark color="yellow" className="!text-[11px]">
              <BookOpen className="h-3.5 w-3.5" />
              MNC Quick Reference
            </Mark>
            <h2 className="headline text-sm sm:text-base truncate">
              Visual Engineering Cheatsheets
            </h2>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            aria-label="Close cheatsheets"
            className="!h-8 !w-8 !p-0 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tab Strip */}
        <div className="flex flex-wrap gap-1.5 border-b-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-2.5">
          {TABS.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant={activeTab === t.id ? "primary" : "default"}
              onClick={() => setActiveTab(t.id)}
              className="!text-[11px]"
            >
              {t.label}
            </Button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {activeTab === "sql" && (
            <div className="space-y-3 text-xs">
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1.5">
                <Label>True SQL Logical Execution Order</Label>
                <p className="font-mono text-[11px] font-bold text-[var(--ink)] leading-relaxed">
                  1. FROM / JOIN &rarr; 2. WHERE &rarr; 3. GROUP BY &rarr; 4. HAVING &rarr; 5. WINDOW (OVER) &rarr; 6. SELECT &rarr; 7. DISTINCT &rarr; 8. ORDER BY &rarr; 9. LIMIT / OFFSET
                </p>
                <p className="text-[var(--ink-2)]">
                  Aliases created in <code>SELECT</code> cannot be filtered in <code>WHERE</code>. Filters on the nullable side of a <code>LEFT JOIN</code> belong in <code>ON</code>, not <code>WHERE</code>.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1.5">
                  <Label className="flex items-center gap-1">
                    <FileCode2 className="h-3.5 w-3.5" />
                    Join &amp; Window Cheat Rules
                  </Label>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--ink-2)]">
                    <li><strong>INNER JOIN:</strong> Only matching keys from both tables.</li>
                    <li><strong>LEFT JOIN:</strong> All left rows + NULLs when right misses.</li>
                    <li><strong>ROW_NUMBER() vs RANK() vs DENSE_RANK():</strong> 1,2,3 vs 1,1,3 vs 1,1,2 on ties.</li>
                    <li><strong>CTE (WITH):</strong> Readable staged queries; pair with <code>COALESCE</code> for NULL-safe aggregates.</li>
                  </ul>
                </div>
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1.5">
                  <Label>Indexes, Money &amp; ACID Safety</Label>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--ink-2)]">
                    <li>Store currency as <strong>INTEGER paise/cents</strong> (never FLOAT).</li>
                    <li>Composite index <code>(a, b)</code> accelerates <code>a=?</code> &amp; <code>a=? AND b=?</code>, not <code>b=?</code> alone.</li>
                    <li>Wrap multi-row transfers in <code>BEGIN ... COMMIT</code> with <code>SELECT ... FOR UPDATE</code>.</li>
                    <li>Verify <code>EXPLAIN ANALYZE</code> shows Index Scan instead of Seq Scan on 1M+ rows.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === "algo" && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  ["O(1) · Hash / Array", "Instant lookup, Push/Pop", "n = any"],
                  ["O(log n) · Binary Search", "~20 steps for 1M items", "n <= 10^9"],
                  ["O(n) · Linear / 2-Ptr", "Sliding window, Prefix sum", "n <= 10^6"],
                  ["O(n log n) · Sort / Heap", "Merge sort, Priority Queue", "n <= 10^5"],
                  ["O(n^2) · Nested Loops", "Avoid when n > 5,000", "n <= 3,000"],
                  ["O(2^n) · Backtracking", "Subsets & permutations", "n <= 20"],
                ].map(([title, note, bound]) => (
                  <div
                    key={title}
                    className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 space-y-1"
                  >
                    <p className="font-mono font-black text-[var(--accent)]">{title}</p>
                    <p className="text-[var(--ink-2)]">{note}</p>
                    <Mark color="yellow" className="!text-[9px]">
                      {bound}
                    </Mark>
                  </div>
                ))}
              </div>
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3 space-y-1.5">
                <Label>Pattern Selector Matrix</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <p><strong>Sorted array / monotonic predicate:</strong> Binary Search or Two Pointers</p>
                  <p><strong>Contiguous subarray / substring:</strong> Sliding Window + HashMap / Prefix Sum</p>
                  <p><strong>Next greater / valid parens:</strong> Monotonic Stack</p>
                  <p><strong>Top-K / K-th smallest / merge K:</strong> Min/Max Heap (<code>PriorityQueue</code> / <code>heapq</code>)</p>
                  <p><strong>Shortest unweighted hops:</strong> Queue BFS; <strong>Cycle/Components:</strong> DFS / Union-Find</p>
                  <p><strong>Overlapping subproblems:</strong> Memoization or Bottom-Up DP table</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "sysdesign" && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  ["L1 / L2 Cache", "~1 – 4 ns", "CPU register speed"],
                  ["RAM Read", "~100 ns", "100x faster than SSD"],
                  ["Redis Same-AZ", "~0.5 ms", "In-memory cache / rate limit"],
                  ["SSD Random Read", "~0.1 ms", "NVMe page fetch"],
                  ["Indexed DB Query", "~2 – 10 ms", "Postgres B-Tree read"],
                  ["Cross-Region RTT", "~40 – 150 ms", "Why CDNs & Edge matter"],
                ].map(([lbl, latency, desc]) => (
                  <div
                    key={lbl}
                    className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 space-y-0.5"
                  >
                    <p className="font-bold text-[var(--ink)]">{lbl}</p>
                    <p className="font-mono text-sm font-black text-[var(--accent)]">{latency}</p>
                    <p className="text-[11px] text-[var(--ink-2)]">{desc}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1">
                  <Label>Back-of-the-Envelope Rules</Label>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-2)]">
                    <li>1 day = <strong>86,400 sec</strong> (~10^5 sec)</li>
                    <li>1M requests/day ≈ <strong>12 RPS</strong> avg (<strong>36 RPS</strong> peak 3x)</li>
                    <li>80/20 Cache Rule: caching top 20% hot keys absorbs 80% DB load</li>
                  </ul>
                </div>
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1">
                  <Label>Resilience Primitives</Label>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-2)]">
                    <li><strong>Idempotency-Key:</strong> Safe payment/webhook retries</li>
                    <li><strong>Circuit Breaker:</strong> Fail fast when downstream &gt;50% errors</li>
                    <li><strong>Consistent Hashing:</strong> Minimal shard key movement on scale-out</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === "http" && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  ["200 / 201", "OK / Created", "Read success or created resource"],
                  ["400 / 422", "Bad Payload", "Schema validation error (Zod/Pydantic)"],
                  ["401 / 403", "Auth / IDOR", "Unauthenticated (401) vs Forbidden (403)"],
                  ["404 / 409 / 429", "Missing / Limit", "Not found, conflict, rate limited"],
                ].map(([code, title, desc]) => (
                  <div
                    key={code}
                    className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-2.5 space-y-0.5"
                  >
                    <p className="font-mono font-black text-[var(--accent)]">{code}</p>
                    <p className="font-extrabold">{title}</p>
                    <p className="text-[11px] text-[var(--ink-2)]">{desc}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3 space-y-1.5">
                <Label>Production Auth &amp; Security Boundaries</Label>
                <ul className="list-disc pl-4 space-y-1 text-[var(--ink-2)]">
                  <li><strong>Cookies:</strong> Store session tokens in <code>HttpOnly; Secure; SameSite=Lax</code> cookies — never <code>localStorage</code> for auth secrets.</li>
                  <li><strong>JWT vs Session:</strong> Keep Access JWT short-lived (15m) + rotatable Refresh token; verify <code>sub</code> &amp; ownership on every mutation (anti-IDOR).</li>
                  <li><strong>Headers &amp; Rate Limits:</strong> Enforce CSP, CORS allowlists, and Redis token-bucket rate limits per IP/user.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === "git" && (
            <div className="space-y-3 text-xs">
              <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3.5 font-mono text-[11px] space-y-1 overflow-x-auto">
                <p className="text-[#fadd7c] font-bold"># Clean feature branch &amp; pre-push verification</p>
                <p>git checkout main &amp;&amp; git pull origin main</p>
                <p>git checkout -b feat/SHOP-104-idempotent-checkout</p>
                <p>git rebase main   # Replay clean linear commits onto latest main</p>
                <p>npx tsc --noEmit &amp;&amp; npm test   # Typecheck + tests BEFORE pushing</p>
                <p>git diff --staged   # Verify zero .env secrets or console.log left behind</p>
                <p>git commit -m &quot;fix(checkout): enforce qty &gt; 0 boundary&quot;</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1">
                  <Label>Merge vs Rebase vs Squash</Label>
                  <p className="text-[var(--ink-2)]">
                    Use <strong>rebase</strong> locally to stay current with <code>main</code> without noisy merge commits. Never force-push shared branches without <code>--force-with-lease</code>.
                  </p>
                </div>
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1">
                  <Label>CI / Docker Rollout Gates</Label>
                  <p className="text-[var(--ink-2)]">
                    Multi-stage Docker builds keep runtime images tiny; run as non-root user, expose <code>/api/health</code> readiness probes, and gate deploys on green CI checks.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
