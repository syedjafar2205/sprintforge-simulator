"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bug, CheckCircle2, FileCode2, GitBranch, MessageSquare, Play, RotateCw } from "lucide-react";
import { GIT_MERGE_SCENARIOS } from "../../domain/git-sandbox";
import { PR_BUG_REVIEW_CHALLENGES, verifyPrBugFix } from "../../domain/pr-bug-hunt";
import type { StudentToolWorkspace } from "../../domain/types";
import { GitMergeLab } from "./GitMergeLab";

export interface GithubPrToolProps {
  ticketKey: string;
  prApproved: boolean;
  setPrApproved: (v: boolean) => void;
  prMerged: boolean;
  setPrMerged: (v: boolean) => void;
  prComments: string[];
  setPrComments: React.Dispatch<React.SetStateAction<string[]>>;
  bugReviewIds: string[];
  setBugReviewIds: React.Dispatch<React.SetStateAction<string[]>>;
  bugFixSolvedIds?: string[];
  setBugFixSolvedIds?: React.Dispatch<React.SetStateAction<string[]>>;
  gitMergeSolvedIds?: string[];
  setGitMergeSolvedIds?: React.Dispatch<React.SetStateAction<string[]>>;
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
  bugReviewIds,
  setBugReviewIds,
  bugFixSolvedIds = [],
  setBugFixSolvedIds,
  gitMergeSolvedIds = [],
  setGitMergeSolvedIds,
  persistToolPatch,
}: GithubPrToolProps) {
  const [prTab, setPrTab] = useState<"files" | "bug_review" | "git_lab" | "checks" | "commits" | "conversation">("files");
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);
  const [diffMode, setDiffMode] = useState<"unified" | "split">("unified");
  const [ciRunCount, setCiRunCount] = useState(1);
  const [expandedCheck, setExpandedCheck] = useState<string>("unit");
  const [inlineLine, setInlineLine] = useState<string | null>(null);
  const [inlineComment, setInlineComment] = useState("");
  const [newPrComment, setNewPrComment] = useState("");
  const [mergeStrategy, setMergeStrategy] = useState<"squash" | "rebase" | "merge">("squash");
  const [activeBugChallengeId, setActiveBugChallengeId] = useState(PR_BUG_REVIEW_CHALLENGES[0].id);
  const [clickedLinesByPr, setClickedLinesByPr] = useState<Record<string, number[]>>({});
  const [fixDraftByPr, setFixDraftByPr] = useState<Record<string, string>>({});
  const [fixFeedbackByPr, setFixFeedbackByPr] = useState<
    Record<string, { passed: boolean; message: string }>
  >({});
  const [viewedFiles, setViewedFiles] = useState<Record<string, boolean>>({});
  const [reviewVerdict, setReviewVerdict] = useState<"approve" | "request_changes" | "comment">(
    prApproved ? "approve" : "comment"
  );
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [reviewSummaryNote, setReviewSummaryNote] = useState("");
  const [reviewers, setReviewers] = useState<Array<{ handle: string; status: "approved" | "pending" }>>([
    { handle: "@ananya-lead", status: "approved" },
    { handle: "@rohan-qa", status: "pending" },
  ]);

  const viewedCount = PR_FILES.filter((f) => viewedFiles[f.path]).length;
  const changesBlocked = reviewVerdict === "request_changes";

  const activeFile = PR_FILES[selectedFileIdx] ?? PR_FILES[0];
  const activeBugPr =
    PR_BUG_REVIEW_CHALLENGES.find((c) => c.id === activeBugChallengeId) ??
    PR_BUG_REVIEW_CHALLENGES[0];
  const currentClicked = clickedLinesByPr[activeBugPr.id] ?? [];
  const foundCount = activeBugPr.bugLineNumbers.filter((n) => currentClicked.includes(n)).length;
  const challengeCompleted =
    bugReviewIds.includes(activeBugPr.id) || foundCount === activeBugPr.bugLineNumbers.length;
  const fixSolved = bugFixSolvedIds.includes(activeBugPr.id);
  const currentFixCode = fixDraftByPr[activeBugPr.id] ?? activeBugPr.fixSpec.starterCode;
  const currentFixFeedback = fixFeedbackByPr[activeBugPr.id] ?? null;

  function handleRunBugFix() {
    const check = verifyPrBugFix(activeBugPr, currentFixCode);
    setFixFeedbackByPr((prev) => ({ ...prev, [activeBugPr.id]: check }));
    if (check.passed && !bugFixSolvedIds.includes(activeBugPr.id)) {
      const next = [...bugFixSolvedIds, activeBugPr.id];
      setBugFixSolvedIds?.(next);
      persistToolPatch({ bugFixSolvedIds: next });
    }
  }

  function handleGitScenarioSolved(scenarioId: string) {
    if (gitMergeSolvedIds.includes(scenarioId)) return;
    const next = [...gitMergeSolvedIds, scenarioId];
    setGitMergeSolvedIds?.(next);
    persistToolPatch({ gitMergeSolvedIds: next });
  }

  function handleInspectPrLine(lineNum: number) {
    const prev = clickedLinesByPr[activeBugPr.id] ?? [];
    if (prev.includes(lineNum)) return;
    const nextClicked = [...prev, lineNum];
    setClickedLinesByPr((map) => ({ ...map, [activeBugPr.id]: nextClicked }));

    const caughtNow = activeBugPr.bugLineNumbers.every((n) => nextClicked.includes(n));
    if (caughtNow && !bugReviewIds.includes(activeBugPr.id)) {
      const nextSolved = [...bugReviewIds, activeBugPr.id];
      setBugReviewIds(nextSolved);
      persistToolPatch({ bugReviewIds: nextSolved });
    }
  }

  function handleAddComment(text: string) {
    if (!text.trim()) return;
    const next = [...prComments, text.trim()];
    setPrComments(next);
    persistToolPatch({ prComments: next });
  }

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#30363D] bg-[#0D1117] text-[#E6EDF3] text-xs"
      style={{ colorScheme: "dark" }}
    >
      {/* PR Header */}
      <div className="bg-[#161B22] border-b border-[#30363D] px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  prMerged
                    ? "bg-[#8957E5] text-white"
                    : changesBlocked
                      ? "bg-[#F85149] text-white"
                      : prApproved
                        ? "bg-[#238636] text-white"
                        : "bg-[#1F6FEB] text-white"
                }`}
              >
                <GitBranch className="h-3 w-3" />
                {prMerged
                  ? "Merged"
                  : changesBlocked
                    ? "Changes Requested"
                    : prApproved
                      ? "Approved · Open"
                      : "Open"}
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
              onClick={() => setShowReviewPanel((s) => !s)}
              className="rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-3 py-1.5 font-bold"
            >
              Review Changes ▾
            </button>
            <button
              type="button"
              onClick={() => {
                setReviewVerdict("approve");
                setPrApproved(true);
                persistToolPatch({ prApproved: true });
              }}
              className={`rounded px-3 py-1.5 font-bold ${
                prApproved && !changesBlocked
                  ? "bg-[#238636] text-white"
                  : "bg-[#21262D] border border-[#30363D] hover:bg-[#30363D]"
              }`}
            >
              {prApproved && !changesBlocked ? "✓ Approved" : "Approve PR"}
            </button>
            <button
              type="button"
              disabled={!prApproved || prMerged || changesBlocked}
              onClick={() => {
                setPrMerged(true);
                persistToolPatch({ prMerged: true });
              }}
              title={changesBlocked ? "Blocked: Changes requested" : undefined}
              className={`rounded px-3 py-1.5 font-bold ${
                prMerged
                  ? "bg-[#8957E5] text-white"
                  : prApproved && !changesBlocked
                    ? "bg-[#238636] text-white"
                    : "bg-[#21262D] border border-[#30363D] text-[#9CA3AF] cursor-not-allowed"
              }`}
            >
              {prMerged
                ? "Merged ✓"
                : changesBlocked
                  ? "Merge Blocked"
                  : `${mergeStrategy === "squash" ? "Squash" : "Merge"} PR`}
            </button>
          </div>
        </div>

        {/* Metadata Strip: Reviewers, Labels, Linked Ticket, File Progress */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#21262D] text-[10px] text-[#8B949E]">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Linked: <strong className="text-[#58A6FF]">{ticketKey}</strong>
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              Reviewers:
              {reviewers.map((r) => (
                <button
                  key={r.handle}
                  type="button"
                  onClick={() =>
                    setReviewers((prev) =>
                      prev.map((item) =>
                        item.handle === r.handle
                          ? { ...item, status: item.status === "approved" ? "pending" : "approved" }
                          : item
                      )
                    )
                  }
                  className={`rounded-full px-2 py-0.5 border font-semibold ${
                    r.status === "approved"
                      ? "border-[#238636] bg-[#238636]/20 text-[#AFF5B4]"
                      : "border-[#30363D] bg-[#0D1117] text-[#C9D1D9]"
                  }`}
                >
                  {r.handle} {r.status === "approved" ? "✓" : "○"}
                </button>
              ))}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              Labels:
              <span className="rounded-full bg-[#1F6FEB]/20 border border-[#1F6FEB]/40 text-[#58A6FF] px-2 py-0.5 font-bold">
                security-p0
              </span>
              <span className="rounded-full bg-[#238636]/20 border border-[#238636]/40 text-[#AFF5B4] px-2 py-0.5 font-bold">
                verified-tests
              </span>
            </span>
          </div>
          <span className="font-mono text-[#E6EDF3]">
            Files Viewed:{" "}
            <strong className={viewedCount === PR_FILES.length ? "text-[#3FB950]" : "text-[#FADD7C]"}>
              {viewedCount}/{PR_FILES.length}
            </strong>
          </span>
        </div>

        {/* Review Verdict Drawer */}
        {showReviewPanel && (
          <div className="rounded border border-[#30363D] bg-[#0D1117] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              {(
                [
                  { id: "approve", label: "Approve", desc: "Ready to merge into main" },
                  {
                    id: "request_changes",
                    label: "Request changes",
                    desc: "Block merge until issues are resolved",
                  },
                  { id: "comment", label: "Comment", desc: "General feedback without verdict" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReviewVerdict(opt.id)}
                  className={`rounded border px-2.5 py-1.5 text-left ${
                    reviewVerdict === opt.id
                      ? "border-[#58A6FF] bg-[#1F6FEB]/15 text-white"
                      : "border-[#30363D] bg-[#161B22] text-[#8B949E]"
                  }`}
                >
                  <span className="block font-bold">{opt.label}</span>
                  <span className="block text-[9px] opacity-80">{opt.desc}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={reviewSummaryNote}
                onChange={(e) => setReviewSummaryNote(e.target.value)}
                placeholder="Write PR review summary comment..."
                className="flex-1 rounded border border-[#30363D] bg-[#161B22] px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (reviewVerdict === "approve") {
                    setPrApproved(true);
                    persistToolPatch({ prApproved: true });
                  } else if (reviewVerdict === "request_changes") {
                    setPrApproved(false);
                    persistToolPatch({ prApproved: false });
                  }
                  if (reviewSummaryNote.trim()) {
                    handleAddComment(
                      `[Review: ${reviewVerdict.toUpperCase()}] ${reviewSummaryNote.trim()}`
                    );
                    setReviewSummaryNote("");
                  }
                  setShowReviewPanel(false);
                }}
                className="rounded bg-[#238636] hover:bg-[#2EA043] text-white px-3 py-1.5 font-bold"
              >
                Submit Review
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-[#161B22] border-b border-[#30363D] px-4 flex flex-wrap gap-3 text-[11px] font-bold">
        {[
          { id: "files", label: "Files changed (3)" },
          {
            id: "bug_review",
            label: `Spot & Fix Bugs (${bugReviewIds.length}/${PR_BUG_REVIEW_CHALLENGES.length})`,
          },
          {
            id: "git_lab",
            label: `Git & Merge Lab (${gitMergeSolvedIds.length}/${GIT_MERGE_SCENARIOS.length})`,
          },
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

            {/* Unified / Split Diff + Inline Review Comment */}
            <div className="md:col-span-8 rounded border border-[#30363D] overflow-hidden">
              <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <span>{activeFile.path}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[#8B949E]">{activeFile.stats}</span>
                  <div className="inline-flex rounded border border-[#30363D] bg-[#0D1117] p-0.5 text-[10px] font-sans font-bold">
                    {(["unified", "split"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDiffMode(mode)}
                        className={`px-2 py-0.5 rounded capitalize ${
                          diffMode === mode ? "bg-[#1F6FEB] text-white" : "text-[#8B949E]"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {diffMode === "split" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#30363D] font-mono text-[11px] leading-relaxed">
                  <div className="bg-[#0D1117]">
                    <div className="px-3 py-1 bg-[#161B22] border-b border-[#30363D] text-[10px] font-sans font-bold text-[#FFA198]">
                      Before (Base Branch)
                    </div>
                    {activeFile.removed.map((line, i) => (
                      <div
                        key={`srem-${i}`}
                        className={`px-3 py-0.5 ${
                          line.startsWith("-") ? "bg-[#F85149]/15 text-[#FFA198]" : "text-[#8B949E]"
                        }`}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                  <div className="bg-[#0D1117]">
                    <div className="px-3 py-1 bg-[#161B22] border-b border-[#30363D] text-[10px] font-sans font-bold text-[#AFF5B4]">
                      After (PR Head Branch)
                    </div>
                    {activeFile.added.map((line, i) => (
                      <div
                        key={`sadd-${i}`}
                        className={`px-3 py-0.5 flex items-center justify-between gap-2 ${
                          line.startsWith("+") ? "bg-[#2EA043]/20 text-[#AFF5B4]" : "text-[#8B949E]"
                        }`}
                      >
                        <span className="truncate">{line}</span>
                        <button
                          type="button"
                          onClick={() => setInlineLine(line)}
                          className="shrink-0 rounded bg-[#1F6FEB] text-white px-1.5 py-0.5 text-[9px] font-sans font-bold"
                        >
                          + Comment
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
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
              )}
              {inlineLine && (
                <div className="bg-[#161B22] border-t border-[#30363D] p-2.5 flex flex-col sm:flex-row gap-2">
                  <input
                    value={inlineComment}
                    onChange={(e) => setInlineComment(e.target.value)}
                    placeholder={`Comment on "${inlineLine.slice(0, 32)}..."`}
                    className="w-full sm:flex-1 min-w-0 rounded border border-[#30363D] bg-[#0D1117] px-2.5 py-1.5 sm:py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleAddComment(`Inline on ${activeFile.path}: ${inlineComment}`);
                      setInlineComment("");
                      setInlineLine(null);
                      setPrTab("conversation");
                    }}
                    className="w-full sm:w-auto rounded bg-[#238636] text-white px-3 py-1.5 sm:py-1 font-bold"
                  >
                    Save
                  </button>
                </div>
              )}
              <div className="bg-[#161B22] border-t border-[#30363D] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#C9D1D9]">
                  <input
                    type="checkbox"
                    checked={Boolean(viewedFiles[activeFile.path])}
                    onChange={(e) =>
                      setViewedFiles((prev) => ({
                        ...prev,
                        [activeFile.path]: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 rounded accent-[#238636]"
                  />
                  Mark {activeFile.path} as Viewed
                </label>
                {PR_FILES.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFileIdx((idx) => (idx + 1) % PR_FILES.length)
                    }
                    className="rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2.5 py-1 text-[10px] font-bold text-[#E6EDF3]"
                  >
                    Next File →
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {prTab === "bug_review" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#30363D] bg-[#161B22] p-3">
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-[#F78166] flex items-center gap-1.5">
                  <Bug className="h-4 w-4 shrink-0" />
                  Guided Code Review: Click the 2 Buggy Lines in This PR
                </p>
                <p className="text-[11px] text-[#8B949E]">
                  Spot security holes, floating-point money drift, SQL injection, IDOR, and loop bugs before approving PRs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    challengeCompleted
                      ? "bg-[#238636] text-white"
                      : "bg-[#1F6FEB] text-white"
                  }`}
                >
                  {challengeCompleted
                    ? "2/2 Bugs Caught · Verified ✓"
                    : `${foundCount}/2 Bugs Found`}
                </span>
                <Link
                  href={activeBugPr.learnHref}
                  className="rounded border border-[#30363D] bg-[#0D1117] px-2.5 py-1 text-[11px] font-bold text-[#58A6FF] hover:border-[#58A6FF] no-underline"
                >
                  Review Fix in Academy →
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PR_BUG_REVIEW_CHALLENGES.map((ch) => {
                const solved = bugReviewIds.includes(ch.id);
                const selected = ch.id === activeBugPr.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveBugChallengeId(ch.id)}
                    className={`rounded border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      selected
                        ? "border-[#58A6FF] bg-[#1F6FEB]/25 text-white"
                        : "border-[#30363D] bg-[#161B22] text-[#C9D1D9] hover:border-[#8B949E]"
                    }`}
                  >
                    {solved ? "✓ " : ""}
                    PR #{ch.prNumber} · {ch.category}
                  </button>
                );
              })}
            </div>

            <div className="rounded border border-[#30363D] overflow-hidden">
              <div className="bg-[#161B22] px-3 py-2 border-b border-[#30363D] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <span>
                  #{activeBugPr.prNumber}: {activeBugPr.title}
                </span>
                <span className="text-[#8B949E]">{activeBugPr.filePath}</span>
              </div>
              <div className="divide-y divide-[#21262D] font-mono text-[11px]">
                {activeBugPr.lines.map((line) => {
                  const isBug = activeBugPr.bugLineNumbers.includes(line.lineNumber);
                  const inspected =
                    currentClicked.includes(line.lineNumber) ||
                    (challengeCompleted && isBug);
                  return (
                    <div key={line.lineNumber}>
                      <button
                        type="button"
                        onClick={() => handleInspectPrLine(line.lineNumber)}
                        className={`w-full text-left px-3 py-1.5 flex items-start justify-between gap-2 transition-colors ${
                          inspected
                            ? isBug
                              ? "bg-[#F85149]/20 text-[#FFA198]"
                              : "bg-[#2EA043]/15 text-[#AFF5B4]"
                            : "hover:bg-[#161B22] text-[#E6EDF3]"
                        }`}
                      >
                        <span className="flex items-start gap-3 min-w-0">
                          <span className="text-[#8B949E] w-4 shrink-0 select-none">
                            {line.lineNumber}
                          </span>
                          <span className="break-all">{line.code}</span>
                        </span>
                        <span className="shrink-0 font-sans text-[10px] font-bold">
                          {inspected ? (
                            isBug ? (
                              <span className="rounded bg-[#F85149] text-white px-1.5 py-0.5">
                                {line.severity ?? "BUG"} FOUND
                              </span>
                            ) : (
                              <span className="text-[#3FB950]">Clean line ✓</span>
                            )
                          ) : (
                            <span className="text-[#8B949E]">Flag line</span>
                          )}
                        </span>
                      </button>
                      {inspected && isBug && line.explanation && (
                        <div className="bg-[#161B22] border-t border-[#F85149]/40 px-4 py-2 font-sans text-[11px] font-semibold text-[#FFDCD7]">
                          {line.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Fix-the-Bug Code Patch & CI Re-Run */}
            <div className="rounded border border-[#30363D] bg-[#161B22] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#58A6FF]">
                  Step 2 · Patch &amp; Verify Fix ({activeBugPr.filePath})
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    fixSolved ? "bg-[#238636] text-white" : "bg-[#21262D] text-[#8B949E]"
                  }`}
                >
                  {fixSolved ? "Patched & CI Green ✓" : "Fix Pending"}
                </span>
              </div>
              <p className="text-[11px] text-[#C9D1D9]">{activeBugPr.fixSpec.prompt}</p>
              <textarea
                rows={4}
                spellCheck={false}
                value={currentFixCode}
                onChange={(e) =>
                  setFixDraftByPr((prev) => ({ ...prev, [activeBugPr.id]: e.target.value }))
                }
                aria-label="Patch PR bug snippet"
                className="w-full rounded border border-[#30363D] bg-[#0D1117] p-2.5 font-mono text-[11px] text-[#E6EDF3]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleRunBugFix}
                  className="inline-flex items-center gap-1.5 rounded bg-[#238636] hover:bg-[#2EA043] text-white px-3 py-1.5 font-bold text-[11px]"
                >
                  <Play className="h-3 w-3" />
                  Run CI Fix Verification
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFixDraftByPr((prev) => ({
                      ...prev,
                      [activeBugPr.id]: activeBugPr.fixSpec.starterCode,
                    }))
                  }
                  className="text-[11px] text-[#8B949E] hover:text-white underline"
                >
                  Reset Snippet
                </button>
              </div>
              {currentFixFeedback && (
                <div
                  className={`rounded border px-3 py-2 text-[11px] font-semibold ${
                    currentFixFeedback.passed
                      ? "border-[#238636] bg-[#2EA043]/15 text-[#AFF5B4]"
                      : "border-[#F85149]/50 bg-[#F85149]/15 text-[#FFDCD7]"
                  }`}
                >
                  {currentFixFeedback.message}
                </div>
              )}
            </div>
          </div>
        )}

        {prTab === "git_lab" && (
          <GitMergeLab
            gitMergeSolvedIds={gitMergeSolvedIds}
            onMarkSolved={handleGitScenarioSolved}
          />
        )}

        {prTab === "checks" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded border border-[#30363D] bg-[#161B22] px-3 py-2">
              <span className="text-[11px] font-mono text-[#AFF5B4]">
                Run #{ciRunCount} · All 3 required workflow jobs passed
              </span>
              <button
                type="button"
                onClick={() => setCiRunCount((c) => c + 1)}
                className="inline-flex items-center gap-1 rounded border border-[#30363D] bg-[#21262D] hover:bg-[#30363D] px-2.5 py-1 text-[10px] font-bold text-[#E6EDF3]"
              >
                <RotateCw className="h-3 w-3" />
                Re-run CI Jobs
              </button>
            </div>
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
