"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  MessageSquare,
  Mic,
  Play,
  QrCode,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { ROLE_CATALOG } from "../../domain/roles";
import type { AtsScoreBreakdown } from "../../domain/portfolio-export";
import type { RoleId } from "../../domain/types";
import { PortfolioCameraVideos } from "./PortfolioCameraVideos";

export interface PortfolioDeliverableItem {
  id: string;
  title: string;
  roleName: string;
  roleColor: string;
  projectNumber: number;
  sprintNumber: number;
  calendarDay: number;
  starSummary?: string | null;
  prUrl?: string | null;
}

export interface PortfolioSubtaskItem {
  id: string;
  title: string;
  ciStatus: string;
  isFallbackSimulated?: boolean;
  prUrl?: string | null;
}

export interface PortfolioInterviewScoreItem {
  id: string;
  taskTitle: string;
  projectNumber: number;
  sprintNumber: number;
  score: number;
}

export interface PortfolioMembershipItem {
  id: string;
  phaseNumber: number;
  roleName: string;
  roleColor: string;
}

export interface PortfolioPublishedDemoItem {
  id: string;
  name: string;
  description: string;
  chatPath: string;
  formPath: string;
  runCount: number;
  updatedAt: string;
}

export interface PortfolioInteractiveHubProps {
  studentName: string;
  githubUsername: string;
  verificationHash: string;
  rolesCoveredCount: number;
  currentProjectNumber: number;
  reliabilityScore: number;
  interviewAverageScore: number | null;
  oaPassedCount: number;
  oaTotalCount: number;
  independentSolves: number;
  guidedPracticeSolves: number;
  totalBankQuestions: number;
  atsScore?: AtsScoreBreakdown;
  projectTitle?: string;
  projectDomain?: string;
  techStack?: string[];
  resumeBullets: string[];
  dailyDeliverables: PortfolioDeliverableItem[];
  completedSubtasks: PortfolioSubtaskItem[];
  interviewScores: PortfolioInterviewScoreItem[];
  memberships: PortfolioMembershipItem[];
  groups: Array<{ id: string; name: string; isOpenTeam: boolean }>;
  feedbacks: Array<{ id: string; mentorName: string; comment: string }>;
  publishedDemos?: PortfolioPublishedDemoItem[];
}

function buildMatrixCells(seedText: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const paintFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  };
  paintFinder(0, 0);
  paintFinder(0, size - 7);
  paintFinder(size - 7, 0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBotLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBotLeft) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> (c % 8)) & 1) === 1;
    }
  }
  return grid;
}

export function PortfolioQrSeal({
  seed,
  username,
}: {
  seed: string;
  username: string;
}) {
  const cells = useMemo(() => buildMatrixCells(`${seed}:${username}`), [seed, username]);

  return (
    <div className="shrink-0 max-w-full min-w-0 flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] px-3.5 py-2.5 shadow-[var(--sh-sm)]">
      <svg
        width="56"
        height="56"
        viewBox="0 0 21 21"
        className="shrink-0 rounded-md bg-white p-1 border border-[var(--line-soft)] text-[#1B1B4B]"
        role="img"
        aria-label={`Verification matrix code for ${username}`}
      >
        {cells.map((row, rIdx) =>
          row.map((on, cIdx) =>
            on ? (
              <rect
                key={`${rIdx}-${cIdx}`}
                x={cIdx}
                y={rIdx}
                width="1"
                height="1"
                fill="currentColor"
              />
            ) : null
          )
        )}
      </svg>
      <div className="text-[11px] font-mono leading-tight min-w-0 max-w-full">
        <p className="font-bold text-[#4F46E5] dark:text-[#A5B4FC]">VERIFY LIVE</p>
        <p className="text-[var(--ink)] font-semibold break-all">/portfolio/{username}</p>
        <p className="text-[10px] text-[var(--ink-3)] mt-0.5 break-all">{seed}</p>
      </div>
    </div>
  );
}

export function PortfolioInteractiveHub({
  studentName,
  githubUsername,
  verificationHash,
  rolesCoveredCount,
  currentProjectNumber,
  reliabilityScore,
  interviewAverageScore,
  oaPassedCount,
  oaTotalCount,
  independentSolves,
  guidedPracticeSolves,
  totalBankQuestions,
  atsScore,
  projectTitle,
  projectDomain,
  techStack,
  resumeBullets,
  dailyDeliverables,
  completedSubtasks,
  interviewScores,
  memberships,
  groups,
  feedbacks,
  publishedDemos = [],
}: PortfolioInteractiveHubProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "roles" | "evidence" | "demos" | "interviews"
  >("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [certVerifiedOpen, setCertVerifiedOpen] = useState(false);
  const [specPreviewOpen, setSpecPreviewOpen] = useState(false);

  const primaryRoleName =
    memberships[0]?.roleName ??
    dailyDeliverables[0]?.roleName ??
    "Full-Stack Engineer";

  const allRoleEntries = useMemo(
    () => Object.values(ROLE_CATALOG),
    []
  );

  const coveredRoleNames = useMemo(() => {
    const names = new Set<string>();
    memberships.forEach((m) => names.add(m.roleName));
    dailyDeliverables.forEach((d) => names.add(d.roleName));
    return names;
  }, [memberships, dailyDeliverables]);

  const roleOptionNames = useMemo(() => {
    const set = new Set<string>();
    dailyDeliverables.forEach((d) => set.add(d.roleName));
    return Array.from(set);
  }, [dailyDeliverables]);

  const filteredDeliverables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dailyDeliverables.filter((d) => {
      if (roleFilter !== "all" && d.roleName !== roleFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.roleName.toLowerCase().includes(q) ||
        (d.starSummary ?? "").toLowerCase().includes(q)
      );
    });
  }, [dailyDeliverables, roleFilter, searchQuery]);

  async function copyText(id: string, txt: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(txt);
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  const totalDeliverableCount = dailyDeliverables.length + completedSubtasks.length;
  const hasRealActivity =
    totalDeliverableCount > 0 ||
    oaPassedCount > 0 ||
    interviewScores.length > 0 ||
    independentSolves > 0 ||
    (atsScore?.masteredLessonsCount ?? 0) > 0;

  return (
    <div className="space-y-5 min-w-0">
      {/* 4-Pillar Bento Score Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0" />
              RoleLoop Verified ATS Score
              <span className="font-mono text-xs font-bold text-[#4F46E5] dark:text-[#A5B4FC] tabular-nums">
                ({atsScore?.totalPoints ?? 0}/100)
              </span>
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              {atsScore
                ? `${atsScore.tierLabel} · ${atsScore.masteredLessonsCount} Visual Lessons Mastered · Project #${currentProjectNumber}`
                : `Project #${currentProjectNumber} · ${rolesCoveredCount}/14 Roles`}
            </p>
          </div>

          {hasRealActivity && (
            <button
              type="button"
              onClick={() => setCertVerifiedOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 hover:bg-[var(--paper-2)] text-xs font-semibold text-[var(--ink)] shadow-[var(--sh-sm)] active:scale-[0.98] transition-[background-color,border-color,transform] cursor-pointer shrink-0"
            >
              <QrCode className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
              {certVerifiedOpen ? "Hide Verify QR" : "Verify QR Seal"}
            </button>
          )}
        </div>

        {/* 4-Pillar Bento Score Row */}
        {atsScore && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: "Learnings",
                pts: atsScore.learningsPoints,
                max: 25,
                sub: `${atsScore.masteredLessonsCount} lessons mastered`,
                icon: BookOpen,
              },
              {
                label: "Shipping & CI",
                pts: atsScore.deliveryPoints,
                max: 35,
                sub: `${totalDeliverableCount} deliverable(s) · #${currentProjectNumber}`,
                icon: Rocket,
              },
              {
                label: "Coding & OA",
                pts: atsScore.codingPoints,
                max: 20,
                sub: `${independentSolves} solo solves · ${oaPassedCount}/${oaTotalCount} exams`,
                icon: Code2,
              },
              {
                label: "Mocks & Interviews",
                pts: atsScore.assessmentPoints,
                max: 20,
                sub:
                  interviewAverageScore !== null
                    ? `${interviewAverageScore}% avg (${interviewScores.length} rounds)`
                    : "No rounds recorded yet",
                icon: Mic,
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              const pct = Math.min(100, Math.round((pillar.pts / pillar.max) * 100));
              return (
                <div
                  key={pillar.label}
                  className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 shadow-[var(--sh-sm)] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-7 w-7 rounded-lg bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 flex items-center justify-center shrink-0">
                        <Icon className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
                      </span>
                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                        {pillar.label}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-[var(--ink)] tabular-nums shrink-0">
                      {pillar.pts}
                      <span className="text-[var(--ink-3)] font-semibold">/{pillar.max}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--paper-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4F46E5] dark:bg-[#6366F1] transition-[width] duration-300"
                      style={{ width: `${Math.max(pct, pillar.pts > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--ink-2)] truncate">{pillar.sub}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* Collapsible Verified Transcript & QR Seal */}
        {hasRealActivity && certVerifiedOpen && (
          <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 shadow-[var(--sh-sm)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Verified Engineering Transcript ({verificationHash})
              </p>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                {studentName} · {totalDeliverableCount} deliverable(s) · {rolesCoveredCount}/14 roles · Reliability {reliabilityScore}%.
                All scores on /portfolio/{githubUsername} reflect server-verified submissions.
              </p>
            </div>
            <PortfolioQrSeal seed={verificationHash} username={githubUsername} />
          </div>
        )}
      </section>

      {/* Clean Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Portfolio sections"
        className="rounded-2xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-1 grid grid-cols-2 sm:grid-cols-5 gap-1 print:hidden"
      >
        {(
          [
            { id: "overview", label: "Summary & Bullets" },
            { id: "roles", label: `Role Matrix (${rolesCoveredCount}/14)` },
            { id: "evidence", label: `Deliverables (${totalDeliverableCount})` },
            { id: "demos", label: `Live Demos (${publishedDemos.length})` },
            { id: "interviews", label: `Interviews (${interviewScores.length})` },
          ] as const
        ).map((tab, idx) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl text-xs font-semibold active:scale-[0.98] transition-[background-color,border-color,color,transform] cursor-pointer truncate ${
                idx === 4 ? "col-span-2 sm:col-span-1" : ""
              } ${
                active
                  ? "bg-[var(--surface)] text-[#4F46E5] dark:text-[#A5B4FC] shadow-[var(--sh-sm)] font-bold"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: VERIFIED SUMMARY & ATS RESUME BULLETS */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 flex items-center justify-center shrink-0">
                  <Briefcase className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
                </span>
                <h3 className="text-sm font-bold text-[var(--ink)]">
                  Verified Resume Highlights
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {resumeBullets.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        "exp-all",
                        `${studentName} · Software Engineering Contributor\n${resumeBullets.map((b) => `• ${b}`).join("\n")}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 text-xs font-semibold text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    {copiedId === "exp-all" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[var(--ink-3)]" />
                    )}
                    {copiedId === "exp-all" ? "Copied Block!" : "Copy Experience Block"}
                  </button>
                )}
                {resumeBullets.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Verified Work Only
                  </span>
                )}
              </div>
            </div>

            {resumeBullets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[var(--ink)]">
                    No shipped proof yet
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    Complete your current task in the workspace and your real PR links, Code Audit results, and interview outcomes will appear here automatically.
                  </p>
                </div>
                <Link
                  href="/workspace"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm shrink-0 no-underline transition-colors"
                >
                  Go to Workspace &rarr;
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-[var(--ink)]">
                      {projectTitle ? projectTitle.split(":")[0].trim() : "Software Engineering Experience"} ·{" "}
                      {dailyDeliverables[0]?.roleName ?? "Engineering Contributor"}
                    </p>
                    <p className="text-[11.5px] text-[var(--ink-2)]">
                      {projectDomain ? `${projectDomain} · ` : ""}
                      Verified Proof Credential: @{githubUsername} · {reliabilityScore}% Delivery Reliability
                    </p>
                    {techStack && techStack.length > 0 && (
                      <p className="text-[10.5px] font-mono text-[var(--ink-3)] pt-0.5">
                        Stack: {techStack.join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[10.5px] font-semibold text-[var(--ink-3)]">
                    ID {verificationHash}
                  </span>
                </div>

                <ul className="space-y-2">
                  {resumeBullets.map((bullet, idx) => (
                    <li
                      key={bullet}
                      className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/30 p-3.5 flex items-start justify-between gap-3 text-xs text-[var(--ink)] transition-colors"
                    >
                      <span className="leading-relaxed">• {bullet}</span>
                      <button
                        type="button"
                        onClick={() => copyText(`b-${idx}`, bullet)}
                        className="inline-flex items-center justify-center h-9 w-9 sm:h-7 sm:w-7 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 text-[var(--ink-2)] shrink-0 cursor-pointer transition-colors"
                        title="Copy resume bullet"
                        aria-label="Copy resume bullet"
                      >
                        {copiedId === `b-${idx}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {groups.length > 0 && (
            <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Active Squads ({groups.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center rounded-lg bg-[var(--paper-2)] border border-[var(--line-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            </section>
          )}

          {feedbacks.length > 0 && (
            <section className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Mentor Feedback ({feedbacks.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {feedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-4 shadow-[var(--sh-sm)] space-y-1.5"
                  >
                    <span className="text-xs font-bold text-[var(--ink)]">{fb.mentorName}</span>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      &ldquo;{fb.comment}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: 14-ROLE ENGINEERING MATRIX */}
      {activeTab === "roles" && (
        <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">
                14-Role Real-World Rotation Matrix
              </h3>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Shows all company seats covered or queued across the 125-project curriculum.
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 px-3 py-1 font-mono text-xs font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
              {rolesCoveredCount}/14 Mastered
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allRoleEntries.map((role, idx) => {
              const roleDone = coveredRoleNames.has(role.name) || idx < rolesCoveredCount;
              const deliverablesInRole = dailyDeliverables.filter(
                (d) => d.roleName === role.name
              ).length;
              return (
                <div
                  key={role.id as RoleId}
                  className={`rounded-xl border p-4 space-y-2 transition-colors ${
                    roleDone
                      ? "bg-[var(--surface)] border-[#4F46E5]/30 shadow-[var(--sh-sm)]"
                      : "bg-[var(--paper-2)]/50 border-[var(--line-soft)] opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                      {role.shortLabel}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        roleDone
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                          : "bg-[var(--surface)] text-[var(--ink-3)] border border-[var(--line-soft)]"
                      }`}
                    >
                      {roleDone
                        ? deliverablesInRole > 0
                          ? `${deliverablesInRole} Shipped ✓`
                          : "Verified ✓"
                        : `Rotation #${idx + 1}`}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--ink)]">{role.name}</p>
                  <p className="text-xs text-[var(--ink-2)] leading-snug">
                    {role.description}
                  </p>
                  <p className="text-[10.5px] font-mono font-semibold text-[var(--ink-3)] pt-0.5">
                    Deliverable: {role.deliverableType}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: SEARCHABLE & FILTERABLE DELIVERABLES */}
      {activeTab === "evidence" && (
        <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">
                Verified Daily Sprint Deliverables &amp; STAR Notes ({totalDeliverableCount})
              </h3>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Filter submitted tickets, PR links, and interview STAR stories by keyword or role.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 sm:flex-none w-full sm:w-auto">
                <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search deliverables..."
                  className="min-h-[40px] sm:min-h-0 sm:h-9 pl-8 pr-3 rounded-xl border border-[var(--line-mid)] bg-[var(--field)] text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[#4F46E5] w-full sm:w-52"
                  aria-label="Search verified deliverables"
                />
              </div>
              {roleOptionNames.length > 0 && (
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  aria-label="Filter by role"
                  className="w-full sm:w-auto max-w-full min-w-0 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 min-h-[40px] sm:min-h-0 sm:h-9 text-base sm:text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[#4F46E5] cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  {roleOptionNames.map((rn) => (
                    <option key={rn} value={rn}>
                      {rn}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {filteredDeliverables.length === 0 && completedSubtasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-6 text-center space-y-2.5">
              <p className="text-sm font-bold text-[var(--ink)]">
                {dailyDeliverables.length === 0
                  ? "No completed sprint deliverables yet."
                  : "No deliverables match your search filter."}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                Complete tasks in My Role Workspace or run coding challenges in Playground to build verified proof.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Link
                  href="/workspace"
                  className="inline-flex items-center h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm no-underline transition-colors"
                >
                  Open Workspace &rarr;
                </Link>
                <Link
                  href="/playground"
                  className="inline-flex items-center h-9 px-4 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] hover:bg-[var(--paper-2)] text-xs font-semibold text-[var(--ink)] no-underline transition-colors"
                >
                  Practice Coding &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDeliverables.map((dd) => (
                <div
                  key={dd.id}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/50 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-sm font-bold text-[var(--ink)]">{dd.title}</span>
                      <span className="inline-flex items-center rounded-md bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                        {dd.roleName}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[var(--ink-3)]">
                      Project {dd.projectNumber} · Sprint {dd.sprintNumber} · Day {dd.calendarDay}
                    </span>
                  </div>
                  {dd.starSummary && (
                    <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-3 flex items-start justify-between gap-2">
                      <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                        <strong className="text-[var(--ink)]">Interview STAR Summary:</strong>{" "}
                        {dd.starSummary}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText(`dd-${dd.id}`, dd.starSummary!)}
                        className="inline-flex items-center justify-center h-9 w-9 sm:h-7 sm:w-7 rounded-lg border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 text-[var(--ink-2)] shrink-0 cursor-pointer transition-colors"
                        aria-label="Copy STAR summary"
                      >
                        {copiedId === `dd-${dd.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                  {dd.prUrl && (
                    <a
                      href={dd.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 text-xs font-semibold text-[var(--ink)] no-underline transition-colors"
                    >
                      View Submitted PR
                      <ExternalLink className="h-3.5 w-3.5 text-[#4F46E5]" />
                    </a>
                  )}
                </div>
              ))}
              {completedSubtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-sm font-bold text-[var(--ink)]">{sub.title}</span>
                    </div>
                    <p className="text-xs font-mono text-[var(--ink-3)]">
                      CI: {sub.ciStatus} ·{" "}
                      {sub.isFallbackSimulated ? "Starter Template" : "Verified Student Work"}
                    </p>
                  </div>
                  {sub.prUrl && (
                    <a
                      href={sub.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 text-xs font-semibold text-[var(--ink)] shrink-0 no-underline transition-colors"
                    >
                      View PR
                      <ExternalLink className="h-3.5 w-3.5 text-[#4F46E5]" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: LIVE AI AGENT & PROJECT DEMOS */}
      {activeTab === "demos" && (
        <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0" />
                Live AI Agent &amp; Project Demos ({publishedDemos.length})
              </h3>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Launch published AI agents, live chat endpoints, and hosted intake forms directly from this verified portfolio.
              </p>
            </div>
            <Link
              href="/workflows"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40 text-xs font-semibold text-[var(--ink)] no-underline transition-colors shrink-0"
            >
              <Workflow className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />
              Open AI Workflows &rarr;
            </Link>
          </div>

          {publishedDemos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {publishedDemos.map((demo) => (
                <article
                  key={demo.id}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/60 p-4 flex flex-col justify-between gap-3 min-w-0"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-[var(--ink)] break-words">
                          {demo.name}
                        </h4>
                        <p className="text-[11px] font-mono text-[var(--ink-3)] mt-0.5">
                          Updated {new Date(demo.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Globe className="h-3 w-3" />
                          Live
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--line-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)] tabular-nums">
                          <Play className="h-2.5 w-2.5 text-[#4F46E5]" />
                          {demo.runCount} {demo.runCount === 1 ? "run" : "runs"}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed break-words">
                      {demo.description || "Published interactive AI workflow & agent demo."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--line-soft)]">
                    <Link
                      href={demo.chatPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold no-underline active:scale-[0.98] transition-[background-color,transform]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Open Live AI Chat
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </Link>
                    <Link
                      href={demo.formPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold no-underline active:scale-[0.98] transition-[background-color,transform]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open Hosted Form
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Interactive Shipped Project Spec Preview Fallback */}
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/60 p-4 space-y-3 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-md bg-[#4F46E5]/10 dark:bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                      Project #{currentProjectNumber} · {primaryRoleName}
                    </span>
                    <h4 className="text-sm font-bold text-[var(--ink)] mt-1.5 break-words">
                      {projectTitle ?? `Company Sprint Project #${currentProjectNumber}`}
                    </h4>
                    {projectDomain && (
                      <p className="text-[11px] text-[var(--ink-2)] mt-0.5">{projectDomain}</p>
                    )}
                  </div>
                  <span className="inline-flex items-center rounded-full bg-indigo-500/10 border border-indigo-500/25 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] shrink-0">
                    Spec Preview
                  </span>
                </div>

                {techStack && techStack.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {techStack.slice(0, 6).map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-[var(--line-soft)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-2)]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSpecPreviewOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold cursor-pointer active:scale-[0.98] transition-[background-color,transform]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {specPreviewOpen
                      ? "Hide Project Spec Preview"
                      : "Try Live Shipped Project Spec Preview"}
                  </button>
                  <Link
                    href="/playground"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] hover:border-[#4F46E5]/40 text-xs font-semibold text-[var(--ink)] no-underline transition-colors"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#4F46E5]" />
                    Run in Playground
                  </Link>
                </div>

                {specPreviewOpen && (
                  <div className="rounded-lg border border-[#4F46E5]/25 bg-[var(--surface)] p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                        Interactive Architecture Brief
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            "spec-preview",
                            `${projectTitle ?? `Project #${currentProjectNumber}`} (${primaryRoleName})\nStack: ${(techStack ?? []).join(", ")}\nVerified Deliverables: ${totalDeliverableCount}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-2)] hover:text-[#4F46E5] cursor-pointer"
                      >
                        {copiedId === "spec-preview" ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === "spec-preview" ? "Copied" : "Copy Spec"}
                      </button>
                    </div>
                    <p className="text-[var(--ink-2)] leading-relaxed">
                      Simulated production sprint for{" "}
                      <strong className="text-[var(--ink)]">{primaryRoleName}</strong> covering{" "}
                      <strong className="text-[var(--ink)]">{rolesCoveredCount}/14</strong> engineering roles with{" "}
                      <strong className="text-[var(--ink)]">{totalDeliverableCount}</strong> verified deliverable(s) and{" "}
                      <strong className="text-[var(--ink)]">{reliabilityScore}%</strong> delivery reliability.
                    </p>
                    {resumeBullets[0] && (
                      <p className="rounded-md bg-[var(--paper-2)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink)] break-words">
                        &bull; {resumeBullets[0]}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Publish Prompt Card */}
              <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/40 p-4 flex flex-col justify-between gap-3 min-w-0">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="h-7 w-7 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                      <Workflow className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    </span>
                    <h4 className="text-sm font-bold text-[var(--ink)]">
                      No Published AI Agents Yet
                    </h4>
                  </div>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                    Build an agent in <strong>AI Workflows</strong> and toggle <strong>Publish</strong> to showcase live interactive <code>/chat/...</code> and <code>/forms/...</code> demos right on your public portfolio.
                  </p>
                </div>
                <div>
                  <Link
                    href="/workflows"
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold no-underline transition-colors"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    Publish from AI Workflows &rarr;
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 5: MOCK INTERVIEW & PRACTICE SCORES */}
      {activeTab === "interviews" && (
        <section className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#4F46E5] dark:text-[#A5B4FC]" />
                Verified Mock Interview Evaluations ({interviewScores.length})
              </h3>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Proves how confidently you explain architecture, edge cases, and fixes live.
              </p>
            </div>
            <Link
              href="/interviews"
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm no-underline active:scale-[0.98] transition-[background-color,transform]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Practice Mock Interview &rarr;
            </Link>
          </div>

          {interviewScores.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-6 text-center space-y-2">
              <Award className="h-7 w-7 mx-auto text-[#4F46E5] dark:text-[#A5B4FC]" />
              <p className="text-sm font-bold text-[var(--ink)]">
                No Mock Interview Rounds Completed Yet
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                Open Live Interview to score your first role interview and publish it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {interviewScores.map((iv) => (
                <div
                  key={iv.id}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)]/60 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--ink)] truncate">{iv.taskTitle}</p>
                    <p className="text-[11px] text-[var(--ink-2)] mt-0.5">
                      Project {iv.projectNumber} · Sprint {iv.sprintNumber}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums shrink-0 ${
                      iv.score >= 67
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                        : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                    }`}
                  >
                    {iv.score}%
                  </span>
                </div>
              ))}
            </div>
          )}

          <PortfolioCameraVideos username={githubUsername} />
        </section>
      )}
    </div>
  );
}
