"use client";

import React, { useState } from "react";
import { CheckCircle2, FileCode2, GitBranch, MessageSquare } from "lucide-react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface GithubPrToolProps {
  ticketKey: string;
  prApproved: boolean;
  setPrApproved: (v: boolean) => void;
  prMerged: boolean;
  setPrMerged: (v: boolean) => void;
  prComments: string[];
  setPrComments: React.Dispatch<React.SetStateAction<string[]>>;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

const PR_FILES = [
  {
    path: "src/app/api/checkout/route.ts",
    stats: "+8 -2",
    removed: [
      "export async function POST(req: Request) {",
      "  const { qty, pricePaise } = await req.json();",
      "- const total = qty * pricePaise;",
    ],
    added: [
      "+ if (!Number.isInteger(qty) || qty <= 0) {",
      '+   return Response.json({ error: "qty must be > 0" }, { status: 400 });',
      "+ }",
      "+ const total = Math.round(qty * Number(pricePaise));",
      "  return Response.json({ status: 'ok', totalPaise: total }, { status: 201 });",
    ],
  },
  {
    path: "tests/api/checkout.test.ts",
    stats: "+12 -0",
    removed: ["// Regression coverage for Sprint zero-qty bug"],
    added: [
      "+ it('rejects qty <= 0 with 400 Bad Request', async () => {",
      "+   const res = await POST(mockReq({ qty: 0, pricePaise: 49900 }));",
      "+   expect(res.status).toBe(400);",
      "+ });",
    ],
  },
  {
    path: "src/components/CartDrawer.tsx",
    stats: "+4 -1",
    removed: ["- <button onClick={checkout}>Pay</button>"],
    added: [
      "+ <button disabled={qty < 1 || busy} onClick={checkout}>",
      "+   {busy ? 'Processing...' : 'Checkout Safely'}",
      "+ </button>",
    ],
  },
];

export function GithubPrTool({
  ticketKey,
  prApproved,
  setPrApproved,
  prMerged,
  setPrMerged,
  prComments,
  setPrComments,
  persistToolPatch,
}: GithubPrToolProps) {
  const [prTab, setPrTab] = useState<"files" | "checks" | "commits" | "conversation">("files");
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);
  const [expandedCheck, setExpandedCheck] = useState<string>("unit");
  const [inlineLine, setInlineLine] = useState<string | null>(null);
  const [inlineComment, setInlineComment] = useState("");
  const [newPrComment, setNewPrComment] = useState("");
  const [mergeStrategy, setMergeStrategy] = useState<"squash" | "rebase" | "merge">("squash");

  const activeFile = PR_FILES[selectedFileIdx] ?? PR_FILES[0];

  function handleAddComment(text: string) {
    if (!text.trim()) return;
    const next = [...prComments, text.trim()];
    setPrComments(next);
    persistToolPatch({ prComments: next });
  }

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#30363D] bg-[#0D1117] text-[#E6EDF3] text-xs"
      style={{ colorScheme: "dark" }}
    >
      {/* PR Header */}
      <div className="bg-[#161B22] border-b border-[#30363D] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                prMerged
                  ? "bg-[#8957E5] text-white"
                  : prApproved
                    ? "bg-[#238636] text-white"
                    : "bg-[#1F6FEB] text-white"
              }`}
            >
              <GitBranch className="h-3 w-3" />
              {prMerged ? "Merged" : prApproved ? "Approved · Open" : "Open"}
            </span>
            <span className="font-bold text-sm">
              feat({ticketKey}): add checkout qty boundary guard &amp; tests (#142)
            </span>
          </div>
          <p className="text-[11px] text-[#8B949E]">
            <code className="bg-[#1F2937] px-1.5 py-0.5 rounded text-[#58A6FF]">
              feat/checkout-guard
            </code>{" "}
            → <code className="bg-[#1F2937] px-1.5 py-0.5 rounded">main</code> · 3 commits · +24 -3 lines
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mergeStrategy}
            onChange={(e) => setMergeStrategy(e.target.value as "squash" | "rebase" | "merge")}
            className="rounded border border-[#30363D] bg-[#0D1117] px-2 py-1 text-[11px] font-semibold"
          >
            <option value="squash">Squash and merge</option>
            <option value="merge">Create merge commit</option>
            <option value="rebase">Rebase and merge</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setPrApproved(true);
              persistToolPatch({ prApproved: true });
            }}
            className={`rounded px-3 py-1.5 font-bold ${
              prApproved
                ? "bg-[#238636] text-white"
                : "bg-[#21262D] border border-[#30363D] hover:bg-[#30363D]"
            }`}
          >
            {prApproved ? "✓ Approved" : "Approve PR"}
          </button>
          <button
            type="button"
            disabled={!prApproved || prMerged}
            onClick={() => {
              setPrMerged(true);
              persistToolPatch({ prMerged: true });
            }}
            className={`rounded px-3 py-1.5 font-bold ${
              prMerged
                ? "bg-[#8957E5] text-white"
                : prApproved
                  ? "bg-[#238636] text-white"
                  : "bg-[#21262D] text-[#484F58] cursor-not-allowed"
            }`}
          >
            {prMerged ? "Merged ✓" : `${mergeStrategy === "squash" ? "Squash" : "Merge"} PR`}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-[#161B22] border-b border-[#30363D] px-4 flex flex-wrap gap-3 text-[11px] font-bold">
        {[
          { id: "files", label: "Files changed (3)" },
          { id: "checks", label: "CI Checks (3/3 Passed)" },
          { id: "commits", label: "Commits (3)" },
          { id: "conversation", label: `Conversation (${prComments.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPrTab(t.id as typeof prTab)}
            className={`py-2.5 border-b-2 transition-colors ${
              prTab === t.id
                ? "border-[#F78166] text-white"
                : "border-transparent text-[#8B949E] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {prTab === "files" && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* File Tree */}
            <div className="md:col-span-4 rounded border border-[#30363D] bg-[#161B22] p-2 space-y-1">
              <p className="text-[10px] font-bold uppercase text-[#8B949E] px-2 pb-1">
                Changed Files Tree
              </p>
              {PR_FILES.map((f, idx) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedFileIdx(idx)}
                  className={`w-full text-left rounded px-2 py-1.5 flex items-center justify-between gap-2 text-[11px] font-mono ${
                    selectedFileIdx === idx
                      ? "bg-[#1F6FEB]/25 text-[#58A6FF] font-bold"
                      : "hover:bg-[#21262D] text-[#C9D1D9]"
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                    {f.path.split("/").slice(-2).join("/")}
                  </span>
                  <span className="text-[10px] text-[#3FB950] shrink-0">{f.stats}</span>
                </button>
              ))}
            </div>

            {/* Unified Diff + Inline Review Comment */}
            <div className="md:col-span-8 rounded border border-[#30363D] overflow-hidden">
              <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex items-center justify-between font-mono text-[11px]">
                <span>{activeFile.path}</span>
                <span className="text-[#8B949E]">{activeFile.stats}</span>
              </div>
              <div className="font-mono text-[11px] leading-relaxed">
                {activeFile.removed.map((line, i) => (
                  <div
                    key={`rem-${i}`}
                    className={`px-3 py-0.5 ${
                      line.startsWith("-") ? "bg-[#F85149]/15 text-[#FFA198]" : "text-[#8B949E]"
                    }`}
                  >
                    {line}
                  </div>
                ))}
                {activeFile.added.map((line, i) => (
                  <div key={`add-${i}`} className="group">
                    <div
                      className={`px-3 py-0.5 flex items-center justify-between gap-2 ${
                        line.startsWith("+") ? "bg-[#2EA043]/20 text-[#AFF5B4]" : "text-[#8B949E]"
                      }`}
                    >
                      <span>{line}</span>
                      <button
                        type="button"
                        onClick={() => setInlineLine(line)}
                        className="opacity-70 hover:opacity-100 rounded bg-[#1F6FEB] text-white px-1.5 py-0.5 text-[9px] font-sans font-bold"
                      >
                        + Comment
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {inlineLine && (
                <div className="bg-[#161B22] border-t border-[#30363D] p-2.5 flex gap-2">
                  <input
                    value={inlineComment}
                    onChange={(e) => setInlineComment(e.target.value)}
                    placeholder={`Comment on "${inlineLine.slice(0, 32)}..."`}
                    className="flex-1 rounded border border-[#30363D] bg-[#0D1117] px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleAddComment(`Inline on ${activeFile.path}: ${inlineComment}`);
                      setInlineComment("");
                      setInlineLine(null);
                      setPrTab("conversation");
                    }}
                    className="rounded bg-[#238636] text-white px-2.5 py-1 font-bold"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {prTab === "checks" && (
          <div className="space-y-2">
            {[
              {
                id: "ts",
                label: "TypeScript Strict Typecheck (tsc --noEmit)",
                duration: "4.1s",
                log: "Found 0 errors across src/ and tests/. Strict null checks passed.",
              },
              {
                id: "unit",
                label: "Vitest Regression & Contract Suite (72 tests)",
                duration: "3.4s",
                log: "PASS tests/api/checkout.test.ts · PASS tests/domain/security.test.ts · All assertions green.",
              },
              {
                id: "lint",
                label: "Next.js ESLint & Security Headers Gate",
                duration: "2.8s",
                log: "0 warnings · CSP & CSRF headers verified cleanly.",
              },
            ].map((chk) => (
              <div
                key={chk.id}
                className="rounded border border-[#30363D] bg-[#161B22] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedCheck(chk.id)}
                  className="w-full px-3 py-2 flex items-center justify-between text-left"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-[#3FB950]">
                    <CheckCircle2 className="h-4 w-4" />
                    {chk.label}
                  </span>
                  <span className="text-[#8B949E] font-mono">{chk.duration}</span>
                </button>
                {expandedCheck === chk.id && (
                  <pre className="bg-[#0D1117] border-t border-[#30363D] px-3 py-2 text-[11px] font-mono text-[#8B949E] overflow-x-auto">
                    {chk.log}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}

        {prTab === "commits" && (
          <div className="space-y-2 font-mono text-[11px]">
            {[
              { sha: "8a91c2f", msg: "fix: enforce integer qty > 0 guard in checkout API", who: "You · 22m ago" },
              { sha: "4d7e10b", msg: "test: add boundary test for zero/negative quantities", who: "You · 14m ago" },
              { sha: "1c03f9a", msg: "ui: disable Pay button while cart request inflight", who: "You · 5m ago" },
            ].map((c) => (
              <div
                key={c.sha}
                className="rounded border border-[#30363D] bg-[#161B22] px-3 py-2 flex items-center justify-between gap-2"
              >
                <span>
                  <span className="text-[#58A6FF] mr-2">{c.sha}</span>
                  {c.msg}
                </span>
                <span className="text-[#8B949E] shrink-0">{c.who}</span>
              </div>
            ))}
          </div>
        )}

        {prTab === "conversation" && (
          <div className="space-y-2.5">
            {prComments.map((c, i) => (
              <div
                key={i}
                className="rounded border border-[#30363D] bg-[#161B22] p-2.5 flex items-start gap-2"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#58A6FF] shrink-0 mt-0.5" />
                <span>{c}</span>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPrComment.trim()) return;
                handleAddComment(`Reviewer (You): ${newPrComment.trim()}`);
                setNewPrComment("");
              }}
              className="flex gap-2"
            >
              <input
                value={newPrComment}
                onChange={(e) => setNewPrComment(e.target.value)}
                placeholder="Leave a PR review comment..."
                className="flex-1 rounded border border-[#30363D] bg-[#161B22] px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded bg-[#238636] text-white px-3 py-1.5 font-bold"
              >
                Comment
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
