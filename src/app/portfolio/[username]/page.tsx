import React from "react";
import Link from "next/link";
import { Award, CheckCircle2, ExternalLink, Mic, ShieldCheck } from "lucide-react";
import { JdMatcherPanel } from "../../../components/portfolio/JdMatcherPanel";
import { PortfolioActions } from "../../../components/portfolio/PortfolioActions";
import { PortfolioShell } from "../../../components/portfolio/PortfolioShell";
import { Card, Label, Mark } from "../../../components/jellykit/ui";
import { buildPortfolioResumeBullets } from "../../../domain/portfolio-export";
import { OA_CHALLENGES } from "../../../domain/oa-judge";
import {
  getPortfolioByUsername,
  hydrateStoreFromPostgres,
} from "../../../repositories/store";

export default async function PortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams?: Promise<{ view?: string }>;
}) {
  await hydrateStoreFromPostgres();
  const { username } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const isInstituteView = resolvedSearch.view === "institute";
  const portfolio = getPortfolioByUsername(username);
  const resumeBullets = portfolio
    ? buildPortfolioResumeBullets({
        studentName: portfolio.user.name,
        githubUsername: portfolio.user.githubUsername,
        rolesCoveredCount: portfolio.rolesCoveredCount,
        currentProjectNumber: portfolio.currentProjectNumber,
        reliabilityScore: portfolio.reliabilityScore,
        interviewAverageScore: portfolio.interviewAverageScore,
        oaPassedCount: portfolio.oaPassedCount,
        dailyDeliverables: portfolio.dailyDeliverables,
        completedSubtasks: portfolio.completedSubtasks,
        verificationHash: portfolio.verificationHash,
      })
    : [];

  if (!portfolio) {
    return (
      <PortfolioShell username={username} isInstituteView={isInstituteView}>
        <Card className="p-8 text-center space-y-3">
          <Label>404 · Portfolio Not Found</Label>
          <h1 className="headline text-2xl">
            No verified engineer found for @{username}
          </h1>
          <Link
            href={isInstituteView ? "/institute" : "/"}
            className="btn btn-primary press inline-flex"
          >
            {isInstituteView ? "Back to Institute Hub" : "Back to Cohort Lobby"}
          </Link>
        </Card>
      </PortfolioShell>
    );
  }

  return (
    <PortfolioShell username={username} isInstituteView={isInstituteView}>
      <div className="space-y-6">
        {/* Verified Graduation Header */}
        <Card variant="accent" accentColor="acid" className="p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Mark color="surface">
                  <ShieldCheck className="h-3.5 w-3.5 mr-1 inline" />
                  Verified Student Work Portfolio
                </Mark>
                <Mark color="yellow">{portfolio.verificationHash}</Mark>
                {portfolio.user.githubVerified && (
                  <Mark color="mint">GitHub OAuth Verified</Mark>
                )}
                {portfolio.interviewAverageScore !== null && (
                  <Mark color="lavender">
                    Mock Interview Avg: {portfolio.interviewAverageScore}%
                  </Mark>
                )}
                {portfolio.oaPassedCount > 0 && (
                  <Mark color="cyan">
                    Coding Exams Passed: {portfolio.oaPassedCount}/{OA_CHALLENGES.length}
                  </Mark>
                )}
                {(portfolio.interviewBankStats.independentSolves > 0 ||
                  portfolio.interviewBankStats.guidedPracticeSolves > 0) && (
                  <Mark color="acid">
                    Coding Practice ({portfolio.interviewBankStats.totalQuestions} Qs): {portfolio.interviewBankStats.independentSolves} Solved Alone ·{" "}
                    {portfolio.interviewBankStats.guidedPracticeSolves} With Hints
                  </Mark>
                )}
              </div>
              <h1 className="display text-3xl sm:text-4xl">
                {portfolio.user.name}
              </h1>
              <p className="text-sm font-bold text-[var(--ink-2)]">
                @{portfolio.user.githubUsername} · {portfolio.user.college}
                {portfolio.user.department ? ` · ${portfolio.user.department}` : ""} (Class
                of {portfolio.user.graduationYear}) · Roles Covered:{" "}
                {portfolio.rolesCoveredCount}/14
              </p>
              <div className="pt-2">
                <PortfolioActions
                  username={portfolio.user.githubUsername}
                  resumeBullets={resumeBullets}
                />
              </div>
            </div>

            <div className="card p-4 text-center min-w-[160px]">
              <Label>Reliability Score</Label>
              <p className="display text-4xl mt-1">
                {portfolio.reliabilityScore}%
              </p>
            </div>
          </div>
        </Card>

        {/* Verified Printable Graduation Certificate */}
        <Card className="p-6 border-2 border-[var(--ink)] bg-[var(--surface)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="mark text-[11px]">RoleLoop Certificate</span>
                <span className="text-[11px] font-mono text-[var(--ink-3)]">
                  ID: {portfolio.verificationHash}
                </span>
              </div>
              <h2 className="headline text-lg">
                Official Engineering Simulation Transcript · {portfolio.user.name}
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Covers {portfolio.rolesCoveredCount}/14 rotating company roles · Project{" "}
                {portfolio.currentProjectNumber}/100 · Reliability{" "}
                {portfolio.reliabilityScore}%
                {portfolio.interviewAverageScore !== null
                  ? ` · Mock Interview Avg ${portfolio.interviewAverageScore}%`
                  : ""}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-3 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-2">
              <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                <rect x="2" y="2" width="7" height="7" fill="currentColor" />
                <rect x="15" y="2" width="7" height="7" fill="currentColor" />
                <rect x="2" y="15" width="7" height="7" fill="currentColor" />
                <rect x="11" y="11" width="4" height="4" fill="currentColor" />
                <rect x="17" y="15" width="5" height="7" fill="currentColor" />
              </svg>
              <div className="text-[10px] font-mono leading-tight">
                <p className="font-bold">VERIFY LIVE</p>
                <p className="text-[var(--ink-2)]">/portfolio/{portfolio.user.githubUsername}</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Auto-Generated ATS Resume Bullets ($0 deterministic export) */}
        <Card className="p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>ATS Resume Bullets (Auto-Built from Verified Sprints)</Label>
            <Mark color={resumeBullets.length > 0 ? "mint" : "surface"}>
              {resumeBullets.length > 0 ? "Zero Hallucinations · 100% Verified" : "Awaiting First Completed Task"}
            </Mark>
          </div>
          {resumeBullets.length === 0 ? (
            <p className="text-xs text-[var(--ink-2)]">
              No verified project tasks recorded yet. Complete Day 1–5 tasks, Coding Exams, or Practice Interviews in your Workspace to unlock real, proof-backed resume bullets.
            </p>
          ) : (
            <ul className="list-disc pl-5 text-xs space-y-1.5 text-[var(--ink-2)]">
              {resumeBullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
        </Card>

        <JdMatcherPanel
          signals={{
            resumeBullets,
            rolesCoveredCount: portfolio.rolesCoveredCount,
            currentProjectNumber: portfolio.currentProjectNumber,
            reliabilityScore: portfolio.reliabilityScore,
            oaPassedCount: portfolio.oaPassedCount,
            interviewAverageScore: portfolio.interviewAverageScore,
          }}
        />

        {/* Mock Interview Readiness History */}
        {portfolio.interviewScores.length > 0 && (
          <section className="space-y-3">
            <Label className="flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5" />
              Verified Mock Interview Evaluations ({portfolio.interviewScores.length})
            </Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {portfolio.interviewScores.map((iv) => (
                <Card key={iv.id} className="p-4 flex items-center justify-between gap-3">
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
          </section>
        )}

        {/* Squads & Teams (only shown when student belongs to a real squad) */}
        {portfolio.groups.length > 0 && (
          <section className="space-y-3">
            <Label>Teams &amp; Projects ({portfolio.groups.length})</Label>
            <div className="flex flex-wrap gap-2">
              {portfolio.groups.map((g) => (
                <Mark key={g.id} color={g.isOpenTeam ? "cyan" : "yellow"}>
                  {g.name}
                </Mark>
              ))}
            </div>
          </section>
        )}

        {/* Mentor Feedback Quotes */}
        {portfolio.feedbacks.length > 0 && (
          <section className="space-y-3">
            <Label>Mentor &amp; Instructor Feedback ({portfolio.feedbacks.length})</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {portfolio.feedbacks.map((fb) => (
                <Card key={fb.id} className="p-4 space-y-1.5">
                  <span className="text-xs font-extrabold">{fb.mentorName}</span>
                  <p className="text-xs text-[var(--ink-2)]">&ldquo;{fb.comment}&rdquo;</p>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Projects & Roles Completed */}
        {portfolio.memberships.length > 0 && (
          <section className="space-y-3">
            <Label>14-Role Rotation Record (100 Projects)</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {portfolio.memberships.map((m) => (
                <Card key={m.id} className="p-4 flex items-center justify-between">
                  <div>
                    <Label>Project {m.phaseNumber}</Label>
                    <p className="text-base font-extrabold mt-0.5">{m.roleName}</p>
                  </div>
                  <Mark color={m.roleColor}>
                    <Award className="h-3.5 w-3.5" />
                  </Mark>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Daily Sprint Deliverables & STAR Interview Stories */}
        <section className="space-y-3">
          <Label>
            Verified Daily Sprint Deliverables &amp; STAR Notes (
            {portfolio.dailyDeliverables.length + portfolio.completedSubtasks.length})
          </Label>
          {portfolio.dailyDeliverables.length === 0 &&
          portfolio.completedSubtasks.length === 0 ? (
            <Card className="p-5 text-sm text-[var(--ink-2)]">
              No completed sprint deliverables yet—complete daily tasks in your
              Role Workspace to populate this verified recruiter scorecard.
            </Card>
          ) : (
            <div className="space-y-3">
              {portfolio.dailyDeliverables.map((dd) => (
                <Card key={dd.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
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
                    <p className="text-xs text-[var(--ink-2)] bg-[var(--paper-2)] rounded p-2.5">
                      <strong>Interview STAR Summary:</strong> {dd.starSummary}
                    </p>
                  )}
                  {dd.prUrl && (
                    <a
                      href={dd.prUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn press text-xs inline-flex"
                    >
                      View Submitted PR
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </Card>
              ))}
              {portfolio.completedSubtasks.map((sub) => (
                <Card
                  key={sub.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                      <span className="text-sm font-extrabold">{sub.title}</span>
                    </div>
                    <p className="text-xs font-mono text-[var(--ink-3)]">
                      CI: {sub.ciStatus} ·{" "}
                      {sub.isFallbackSimulated
                        ? "Fallback Template"
                        : "Verified Student Work"}
                    </p>
                  </div>
                  {sub.prUrl && (
                    <a
                      href={sub.prUrl}
                      target="_blank"
                      rel="noreferrer"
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
        </section>
      </div>
    </PortfolioShell>
  );
}
