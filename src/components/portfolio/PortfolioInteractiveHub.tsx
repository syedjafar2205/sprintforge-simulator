"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Layers,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button, Card, Input, Label, Mark } from "../roleloop/ui";
import { ROLE_CATALOG } from "../../domain/roles";
import type { AtsScoreBreakdown } from "../../domain/portfolio-export";
import type { RoleId } from "../../domain/types";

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
    <div className="shrink-0 flex items-center gap-3 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3.5 py-2.5 shadow-[var(--sh-sm)]">
      <svg
        width="56"
        height="56"
        viewBox="0 0 21 21"
        className="shrink-0 rounded-[2px] bg-white p-0.5 border border-[var(--ink)] text-[#111111]"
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
      <div className="text-[10.5px] font-mono leading-tight">
        <p className="font-black text-[var(--ink)]">VERIFY LIVE</p>
        <p className="text-[var(--ink-2)]">/portfolio/{username}</p>
        <p className="text-[9.5px] text-[var(--ink-3)] mt-0.5">{seed}</p>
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
}: PortfolioInteractiveHubProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "roles" | "evidence" | "interviews"
  >("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [certVerifiedOpen, setCertVerifiedOpen] = useState(false);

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
    <div className="space-y-4">
      {atsScore && (
        <Card className="p-4 border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label className="!text-[10px]">RoleLoop Verified ATS Score</Label>
              <p className="headline text-xl sm:text-2xl mt-0.5">
                {atsScore.totalPoints} <span className="text-xs font-bold text-[var(--ink-2)]">/ 100 pts</span>
              </p>
            </div>
            <Mark color={atsScore.totalPoints >= 50 ? "acid" : "yellow"}>
              {atsScore.tierLabel} · {atsScore.masteredLessonsCount} Visual Lessons Mastered
            </Mark>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-2">
              <p className="font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">Learnings</p>
              <p className="font-extrabold text-[var(--ink)]">{atsScore.learningsPoints} / 25 pts</p>
            </div>
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-2">
              <p className="font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">Shipping &amp; CI</p>
              <p className="font-extrabold text-[var(--ink)]">{atsScore.deliveryPoints} / 35 pts</p>
            </div>
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-2">
              <p className="font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">Coding &amp; OA</p>
              <p className="font-extrabold text-[var(--ink)]">{atsScore.codingPoints} / 20 pts</p>
            </div>
            <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-2.5 py-2">
              <p className="font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">Mocks &amp; Interviews</p>
              <p className="font-extrabold text-[var(--ink)]">{atsScore.assessmentPoints} / 20 pts</p>
            </div>
          </div>
        </Card>
      )}

      {/* Themed RoleLoop Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 space-y-1 border-t-[4px] border-t-[var(--blue)] bg-[var(--blue)]/14 shadow-[var(--sh-sm)]">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[10px]">Active Project</Label>
            <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
          </div>
          <p className="headline text-2xl">
            {currentProjectNumber} <span className="text-xs text-[var(--ink-2)]">/ 100</span>
          </p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {rolesCoveredCount} role{rolesCoveredCount === 1 ? "" : "s"} covered
          </p>
        </Card>

        <Card className="p-3.5 space-y-1 border-t-[4px] border-t-[var(--mint)] bg-[var(--mint)]/16 shadow-[var(--sh-sm)]">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[10px]">Shipped Deliverables</Label>
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
          </div>
          <p className="headline text-2xl">{totalDeliverableCount}</p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {totalDeliverableCount > 0
              ? `${reliabilityScore}% on-time delivery`
              : "Complete sprint tasks to unlock"}
          </p>
        </Card>

        <Card className="p-3.5 space-y-1 border-t-[4px] border-t-[var(--yellow)] bg-[var(--yellow)]/22 shadow-[var(--sh-sm)]">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[10px]">Coding Checks</Label>
            <Code2 className="h-3.5 w-3.5 text-[#b45309]" />
          </div>
          <p className="headline text-2xl">
            {oaPassedCount > 0 ? oaPassedCount : independentSolves}
          </p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {oaPassedCount > 0 || independentSolves > 0
              ? `${oaPassedCount}/${oaTotalCount} exams · ${independentSolves} solo solves`
              : "Run Playground exams when ready"}
          </p>
        </Card>

        <Card className="p-3.5 space-y-1 border-t-[4px] border-t-[var(--lavender)] bg-[var(--lavender)]/18 shadow-[var(--sh-sm)]">
          <div className="flex items-center justify-between gap-2">
            <Label className="!text-[10px]">Mock Interviews</Label>
            <Mic className="h-3.5 w-3.5 text-[#7c3aed]" />
          </div>
          <p className="headline text-2xl">
            {interviewAverageScore !== null ? `${interviewAverageScore}%` : "—"}
          </p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {interviewScores.length > 0
              ? `${interviewScores.length} verified round(s)`
              : "No rounds recorded yet"}
          </p>
        </Card>
      </div>

      {/* Show Printable Certificate Seal ONLY once real verified proof exists */}
      {hasRealActivity && (
        <Card className="p-4 sm:p-5 border border-[var(--ink)] bg-[var(--surface)] space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="mint" className="!text-[10px]">
                  Verified Engineering Transcript
                </Mark>
                <span className="text-[11px] font-mono font-bold text-[var(--ink-3)]">
                  ID: {verificationHash}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => setCertVerifiedOpen((v) => !v)}
                  className="!h-6 !px-2 text-[10px]"
                >
                  {certVerifiedOpen ? "Hide Seal Details" : "Verify Hash"}
                </Button>
              </div>
              <h2 className="headline text-base sm:text-lg">
                {studentName} · Verified Simulation Record
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                {totalDeliverableCount} deliverable(s) · {rolesCoveredCount}/14 roles · Reliability {reliabilityScore}%
                {interviewAverageScore !== null ? ` · Interview Avg ${interviewAverageScore}%` : ""}
              </p>
            </div>
            <PortfolioQrSeal seed={verificationHash} username={githubUsername} />
          </div>

          {certVerifiedOpen && (
            <div className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--acid)]/40 text-[var(--ink)] p-3 text-xs space-y-1">
              <p className="font-extrabold flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                Verified by RoleLoop Telemetry ({verificationHash})
              </p>
              <p className="text-[11px] text-[var(--ink-2)]">
                Deliverables, code test runs, and interview evaluations on /portfolio/{githubUsername} reflect server-verified submissions.
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Portfolio Navigation Tabs */}
      <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-sm)] grid grid-cols-2 sm:grid-cols-4 gap-1.5 print:hidden">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "overview" ? "primary" : "default"}
          onClick={() => setActiveTab("overview")}
          className="justify-center !h-9 text-xs"
        >
          Summary &amp; Bullets
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "roles" ? "primary" : "default"}
          onClick={() => setActiveTab("roles")}
          className="justify-center !h-9 text-xs"
        >
          Role Matrix ({rolesCoveredCount}/14)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "evidence" ? "primary" : "default"}
          onClick={() => setActiveTab("evidence")}
          className="justify-center !h-9 text-xs"
        >
          Deliverables ({totalDeliverableCount})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "interviews" ? "primary" : "default"}
          onClick={() => setActiveTab("interviews")}
          className="justify-center !h-9 text-xs"
        >
          Interviews ({interviewScores.length})
        </Button>
      </div>

          {/* TAB 1: VERIFIED SUMMARY & ATS RESUME BULLETS */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5 space-y-3 border-l-[5px] border-l-[var(--mint)] shadow-[var(--sh-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-[var(--accent)]" />
                Verified Resume Highlights
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                {resumeBullets.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      copyText(
                        "exp-all",
                        `${studentName} · Software Engineering Contributor\n${resumeBullets.map((b) => `• ${b}`).join("\n")}`
                      )
                    }
                    className="!h-7 !px-2.5 text-[10px]"
                  >
                    {copiedId === "exp-all" ? (
                      <Check className="h-3 w-3 text-[var(--success)]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedId === "exp-all" ? "Copied Block!" : "Copy Experience Block"}
                  </Button>
                )}
                {resumeBullets.length > 0 && (
                  <Mark color="mint">Verified Work Only</Mark>
                )}
              </div>
            </div>
            {resumeBullets.length === 0 ? (
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                    No shipped proof yet
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    Complete your current task in the workspace and your real PR links, Code Audit results, and interview outcomes will appear here automatically.
                  </p>
                </div>
                <Link href="/workspace" className="btn press btn-primary !h-8 text-xs shrink-0">
                  Go to Workspace &rarr;
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--canvas)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-[var(--ink)]">
                      {projectTitle ? projectTitle.split(":")[0].trim() : "Software Engineering Experience"} ·{" "}
                      {dailyDeliverables[0]?.roleName ?? "Engineering Contributor"}
                    </p>
                    <p className="text-[11px] text-[var(--ink-2)]">
                      {projectDomain ? `${projectDomain} · ` : ""}
                      Verified Proof Credential: @{githubUsername} · {reliabilityScore}% Delivery Reliability
                    </p>
                    {techStack && techStack.length > 0 && (
                      <p className="text-[10px] font-mono text-[var(--ink-3)]">
                        Stack: {techStack.join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    ID {verificationHash}
                  </span>
                </div>
                <ul className="space-y-2">
                  {resumeBullets.map((bullet, idx) => (
                    <li
                      key={bullet}
                      className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 flex items-start justify-between gap-2 text-xs text-[var(--ink)]"
                    >
                      <span className="leading-relaxed">• {bullet}</span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => copyText(`b-${idx}`, bullet)}
                        className="!h-7 !px-2 text-[10px] shrink-0"
                        title="Copy resume bullet"
                      >
                        {copiedId === `b-${idx}` ? (
                          <Check className="h-3 w-3 text-[var(--success)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {groups.length > 0 && (
            <Card variant="flat" className="p-4 space-y-2">
              <Label>Active Squads ({groups.length})</Label>
              <div className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <Mark key={g.id} color="surface">
                    {g.name}
                  </Mark>
                ))}
              </div>
            </Card>
          )}

          {feedbacks.length > 0 && (
            <section className="space-y-2.5">
              <Label>Mentor Feedback ({feedbacks.length})</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {feedbacks.map((fb) => (
                  <Card key={fb.id} className="p-4 space-y-1.5">
                    <span className="text-xs font-extrabold">{fb.mentorName}</span>
                    <p className="text-xs text-[var(--ink-2)]">&ldquo;{fb.comment}&rdquo;</p>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: 14-ROLE ENGINEERING MATRIX */}
      {activeTab === "roles" && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label>14-Role Real-World Rotation Matrix</Label>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Shows all company seats covered or queued across the 100-project curriculum.
              </p>
            </div>
            <Mark color="lavender">{rolesCoveredCount}/14 Mastered</Mark>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allRoleEntries.map((role, idx) => {
              const roleDone = coveredRoleNames.has(role.name) || idx < rolesCoveredCount;
              const deliverablesInRole = dailyDeliverables.filter(
                (d) => d.roleName === role.name
              ).length;
              return (
                <Card
                  key={role.id as RoleId}
                  variant="flat"
                  className={`p-4 space-y-2 ${
                    roleDone ? "bg-[var(--surface)] border-2 border-[var(--ink)]" : "opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Mark color={role.color}>{role.shortLabel}</Mark>
                    <Mark color={roleDone ? "acid" : "surface"} className="!text-[9.5px]">
                      {roleDone
                        ? deliverablesInRole > 0
                          ? `${deliverablesInRole} Shipped ✓`
                          : "Verified ✓"
                        : `Rotation #${idx + 1}`}
                    </Mark>
                  </div>
                  <p className="text-sm font-extrabold text-[var(--ink)]">{role.name}</p>
                  <p className="text-[11.5px] text-[var(--ink-2)] leading-snug">
                    {role.description}
                  </p>
                  <p className="text-[10.5px] font-mono font-bold text-[var(--ink-3)]">
                    Deliverable: {role.deliverableType}
                  </p>
                </Card>
              );
            })}
          </div>
        </Card>
      )}

      {/* TAB 3: SEARCHABLE & FILTERABLE DELIVERABLES */}
      {activeTab === "evidence" && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <Label>
                Verified Daily Sprint Deliverables &amp; STAR Notes ({totalDeliverableCount})
              </Label>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Filter submitted tickets, PR links, and interview STAR stories by keyword or role.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search deliverables..."
                  className="!h-8 pl-8 text-xs w-44 sm:w-52"
                  aria-label="Search verified deliverables"
                />
              </div>
              {roleOptionNames.length > 0 && (
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  aria-label="Filter by role"
                  className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 h-8 text-xs font-bold"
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
            <div className="rounded-[var(--r-sm)] border-2 border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-5 text-center space-y-2">
              <p className="text-sm font-extrabold text-[var(--ink)]">
                {dailyDeliverables.length === 0
                  ? "No completed sprint deliverables yet."
                  : "No deliverables match your search filter."}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                Complete tasks in My Role Workspace or run coding challenges in Playground to build verified proof.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <Link href="/workspace" className="btn press btn-primary !h-8 text-xs">
                  Open Workspace &rarr;
                </Link>
                <Link href="/playground" className="btn press !h-8 text-xs">
                  Practice Coding &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDeliverables.map((dd) => (
                <Card key={dd.id} variant="flat" className="p-4 space-y-2 bg-[var(--paper-2)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                      <span className="text-sm font-extrabold">{dd.title}</span>
                      <Mark color={dd.roleColor} className="text-[10px]">
                        {dd.roleName}
                      </Mark>
                    </div>
                    <span className="text-xs font-mono text-[var(--ink-3)]">
                      Project {dd.projectNumber} · Sprint {dd.sprintNumber} · Day{" "}
                      {dd.calendarDay}
                    </span>
                  </div>
                  {dd.starSummary && (
                    <div className="rounded border border-[var(--line-mid)] bg-[var(--surface)] p-2.5 flex items-start justify-between gap-2">
                      <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                        <strong>Interview STAR Summary:</strong> {dd.starSummary}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => copyText(`dd-${dd.id}`, dd.starSummary!)}
                        className="!h-7 !px-2 text-[10px] shrink-0"
                      >
                        {copiedId === `dd-${dd.id}` ? (
                          <Check className="h-3 w-3 text-[var(--success)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  )}
                  {dd.prUrl && (
                    <a
                      href={dd.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn press text-xs inline-flex"
                    >
                      View Submitted PR
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </Card>
              ))}
              {completedSubtasks.map((sub) => (
                <Card
                  key={sub.id}
                  variant="flat"
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--paper-2)]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                      <span className="text-sm font-extrabold">{sub.title}</span>
                    </div>
                    <p className="text-xs font-mono text-[var(--ink-3)]">
                      CI: {sub.ciStatus} ·{" "}
                      {sub.isFallbackSimulated
                        ? "Starter Template"
                        : "Verified Student Work"}
                    </p>
                  </div>
                  {sub.prUrl && (
                    <a
                      href={sub.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn press text-xs shrink-0"
                    >
                      View PR
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </Card>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: MOCK INTERVIEW & PRACTICE SCORES */}
      {activeTab === "interviews" && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Label className="flex items-center gap-1.5">
                <Mic className="h-3.5 w-3.5" />
                Verified Mock Interview Evaluations ({interviewScores.length})
              </Label>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Proves how confidently you explain architecture, edge cases, and fixes live.
              </p>
            </div>
            <Link href="/workspace?tab=interview" className="btn press btn-primary !h-8 text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Practice Mock Interview &rarr;
            </Link>
          </div>

          {interviewScores.length === 0 ? (
            <div className="rounded-[var(--r-sm)] border-2 border-dashed border-[var(--ink)] bg-[var(--paper-2)] p-5 text-center space-y-2">
              <Award className="h-7 w-7 mx-auto text-[var(--accent)]" />
              <p className="text-sm font-extrabold">No Mock Interview Rounds Completed Yet</p>
              <p className="text-xs text-[var(--ink-2)]">
                Open the Mock Interview tab inside your Workspace to score your first role interview and publish it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {interviewScores.map((iv) => (
                <Card key={iv.id} variant="flat" className="p-4 flex items-center justify-between gap-3 bg-[var(--paper-2)]">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{iv.taskTitle}</p>
                    <p className="text-[11px] text-[var(--ink-2)]">
                      Project {iv.projectNumber} · Sprint {iv.sprintNumber}
                    </p>
                  </div>
                  <Mark color={iv.score >= 67 ? "acid" : "orange"}>{iv.score}%</Mark>
                </Card>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
