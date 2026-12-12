"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, Code2, GitBranch, Sparkles } from "lucide-react";

type ShowcaseTabId = "learn" | "arena" | "workflow" | "portfolio";

export interface LobbyImpactShowcaseProps {
  portfolioHref: string;
  proLocked: boolean;
}

const SHOWCASE_TABS: Array<{
  id: ShowcaseTabId;
  label: string;
  shortLabel: string;
  badge: string;
  icon: React.ElementType;
}> = [
  { id: "learn", label: "Visual Hub", shortLabel: "Visuals", badge: "434", icon: BookOpen },
  { id: "arena", label: "Coding Arena", shortLabel: "Arena", badge: "360", icon: Code2 },
  { id: "workflow", label: "Team Workflow", shortLabel: "14 Roles", badge: "125", icon: GitBranch },
  { id: "portfolio", label: "ATS Portfolio", shortLabel: "ATS A4", badge: "PDF", icon: Award },
];

export function LobbyImpactShowcase({
  portfolioHref,
  proLocked,
}: LobbyImpactShowcaseProps) {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>("learn");
  const [visualStep, setVisualStep] = useState<0 | 1 | 2>(1);
  const [resumeAccent, setResumeAccent] = useState<string>("#2645e8");

  return (
    <div className="lg:col-span-7 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 sm:p-5 shadow-[var(--sh-sm)] flex flex-col justify-between gap-3.5 min-w-0">
      <div className="space-y-3 min-w-0">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
              <Sparkles className="h-3 w-3 shrink-0" />
              Inside RoleLoop · Interactive Preview
            </span>
            <h2 className="headline text-base sm:text-lg leading-snug">
              See How Learning, Coding &amp; Work Connect
            </h2>
          </div>
          <span className="rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] shrink-0">
            360px Mobile Ready
          </span>
        </div>

        {/* 4 Crisp Pillar Tabs — 2x2 on narrow mobile, 4-across on tablet/desktop */}
        <div
          role="tablist"
          aria-label="Preview RoleLoop platform pillars"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-1"
        >
          {SHOWCASE_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 px-2 rounded-[var(--r-sm)] text-[11px] font-extrabold transition-colors flex items-center justify-between gap-1 cursor-pointer min-w-0 ${
                  selected
                    ? "bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden truncate">{tab.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </span>
                <span
                  className={`font-mono text-[9.5px] px-1 rounded shrink-0 ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-[var(--surface)] text-[var(--ink-3)] border border-[var(--line-mid)]"
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Stage for Selected Pillar */}
        {activeTab === "learn" && (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 sm:p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                SQL &amp; Systems · Interactive Step Diagram
              </span>
              <span className="font-mono text-[10px] font-bold text-[#12804a] dark:text-[#6ee7b7]">
                Beginner → Advanced (434 Visuals)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {[
                { idx: 0 as const, label: "1. Request", detail: "User taps Pay / Search" },
                { idx: 1 as const, label: "2. Index Scan", detail: "B-Tree finds ID in 0.8ms" },
                { idx: 2 as const, label: "3. Clean Row", detail: "JSON returned safely" },
              ].map((node) => {
                const isCurrent = visualStep === node.idx;
                return (
                  <button
                    key={node.idx}
                    type="button"
                    onClick={() => setVisualStep(node.idx)}
                    className={`rounded-[var(--r-sm)] border p-2 text-left transition-all cursor-pointer min-w-0 ${
                      isCurrent
                        ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                        : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
                    }`}
                  >
                    <p className="font-mono text-[10px] font-black truncate">{node.label}</p>
                    <p className="text-[10.5px] font-semibold opacity-85 leading-tight mt-0.5">
                      {node.detail}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1c1b18] px-3 py-2 font-mono text-[11px] text-[#f5f2ea] overflow-x-auto">
              {visualStep === 0 && "GET /api/orders?status=PAID  → validates session & query limit"}
              {visualStep === 1 && "CREATE INDEX idx_orders_status ON orders(user_id, status);  -- 0.8ms"}
              {visualStep === 2 && "SELECT id, title, total FROM orders WHERE status = 'PAID' LIMIT 20;"}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-[var(--ink-2)] font-medium">
                Zero setup — tap any step above or open full SQL, Python, Java &amp; System Design.
              </span>
              <Link href="/learn" className="btn btn-primary press !h-8 text-xs shrink-0">
                Open Visual Hub
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {activeTab === "arena" && (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 sm:p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                Python, Java &amp; SQL · Sticky Pattern Filter + Live Judge
              </span>
              <span className="rounded border border-[#12804a]/40 bg-[#12804a]/10 px-2 py-0.5 font-mono text-[10px] font-black text-[#12804a] dark:text-[#6ee7b7]">
                ALL TESTS PASS · O(n)
              </span>
            </div>

            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1c1b18] px-3 py-2.5 font-mono text-[11px] text-[#f5f2ea] space-y-1 overflow-x-auto">
              <div className="text-[#fadd7c] font-bold"># Problem #1 · Two Sum Order Pair (Easy → O(n))</div>
              <div>seen = &#123;&#125;</div>
              <div>for i, price in enumerate(nums):</div>
              <div className="pl-4 text-[#86efac]">if target - price in seen: return [seen[target - price], i]</div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[var(--ink-2)] font-medium">
                120 Python + 120 Java + 120 SQL problems + 9 Interview Patterns + Weak-Spots review.
              </span>
              <Link href="/challenges" className="btn btn-primary press !h-8 text-xs shrink-0">
                Open Coding Arena
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {activeTab === "workflow" && (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 sm:p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                14-Role Company Sprint · Real SDLC Handoffs
              </span>
              <span className="font-mono text-[10px] font-bold text-[var(--ink-2)]">
                125 Real Projects · 7 Tools
              </span>
            </div>

            <div className="grid grid-cols-2 min-[480px]:grid-cols-5 gap-1.5 text-center">
              {[
                { stage: "1. Plan", roles: "BA · PO" },
                { stage: "2. Design", roles: "UI/UX · Arch" },
                { stage: "3. Build", roles: "BE · FE · Data" },
                { stage: "4. Test", roles: "QA · AppSec" },
                { stage: "5. Launch", roles: "DevOps · Ops" },
              ].map((s, idx) => (
                <div
                  key={s.stage}
                  className={`rounded-[var(--r-sm)] border px-2 py-2 ${
                    idx === 2
                      ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111]"
                      : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  <p className="font-mono text-[10px] font-black truncate">{s.stage}</p>
                  <p className="text-[10px] font-semibold opacity-80 truncate">{s.roles}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[var(--ink-2)] font-medium">
                Sprint Board, PR Gate, UI Spec, SQL Lab, API Sandbox &amp; Bug Monitor included.
              </span>
              <div className="flex flex-wrap gap-1.5 shrink-0">
                <Link href="/flow" className="btn press !h-8 text-xs">
                  Team Flow
                </Link>
                <Link href="/tools" className="btn btn-primary press !h-8 text-xs">
                  7 Tools
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {activeTab === "portfolio" && (
          <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 sm:p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--ink)]">
                Single-Page A4 ATS Resume + Verified Proof Link
              </span>
              <div className="flex items-center gap-1.5">
                {["#2645e8", "#0f766e", "#1e293b", "#9f1239"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Preview resume accent ${hex}`}
                    onClick={() => setResumeAccent(hex)}
                    className={`h-4 w-4 rounded-full border cursor-pointer ${
                      resumeAccent === hex ? "border-2 border-[var(--ink)] scale-110" : "border-[var(--line-mid)]"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-white text-[#181816] p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5" style={{ borderColor: resumeAccent }}>
                <div>
                  <p className="text-xs font-black">Verified Sprint Portfolio</p>
                  <p className="text-[10px] text-[#555]">Full-Stack · PostgreSQL · System Design · Security</p>
                </div>
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[9.5px] font-black text-white"
                  style={{ backgroundColor: resumeAccent }}
                >
                  ATS READY · 96/100
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-[#333]">
                <div>• Eliminated checkout race bugs using PostgreSQL row locks</div>
                <div>• Auto-fits 1-page A4 PDF print + Recruiter JD matcher</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[var(--ink-2)] font-medium">
                {proLocked
                  ? "Preview our live sample portfolio or finish Day 1–5 to mint your own."
                  : "Export your 1-page A4 ATS resume & shareable recruiter URL anytime."}
              </span>
              <Link href={portfolioHref} className="btn btn-primary press !h-8 text-xs shrink-0">
                Open Portfolio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
