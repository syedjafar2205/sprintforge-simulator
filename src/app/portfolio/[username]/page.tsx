import React from "react";
import Link from "next/link";
import { ShieldCheck, Lock } from "lucide-react";
import { JdMatcherPanel } from "../../../components/portfolio/JdMatcherPanel";
import { PortfolioActions } from "../../../components/portfolio/PortfolioActions";
import { PortfolioInteractiveHub } from "../../../components/portfolio/PortfolioInteractiveHub";
import { PortfolioShell } from "../../../components/portfolio/PortfolioShell";
import { Card, Label, Mark } from "../../../components/roleloop/ui";
import { getUserPlanStatus } from "../../../domain/plans";
import { buildPortfolioResumeBullets } from "../../../domain/portfolio-export";
import { getDetailedProjectSpec } from "../../../domain/projects-100";
import { OA_CHALLENGES } from "../../../domain/oa-judge";
import {
  getPortfolioByUsername,
  hydratePortfolioByUsernameFromPostgres,
} from "../../../repositories/store";

export default async function PortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams?: Promise<{ view?: string }>;
}) {
  const { username } = await params;
  await hydratePortfolioByUsernameFromPostgres(username);
  const resolvedSearch = searchParams ? await searchParams : {};
  const isInstituteView = resolvedSearch.view === "institute";
  const portfolio = getPortfolioByUsername(username);
  const projectSpec = portfolio
    ? getDetailedProjectSpec(portfolio.currentProjectNumber)
    : null;
  const resumeBullets = portfolio
    ? buildPortfolioResumeBullets({
        studentName: portfolio.user.name,
        githubUsername: portfolio.user.githubUsername,
        rolesCoveredCount: portfolio.rolesCoveredCount,
        currentProjectNumber: portfolio.currentProjectNumber,
        reliabilityScore: portfolio.reliabilityScore,
        interviewAverageScore: portfolio.interviewAverageScore,
        oaPassedCount: portfolio.oaPassedCount,
        independentSolves: portfolio.interviewBankStats.independentSolves,
        masteredTopicIds: portfolio.masteredTopicIds,
        qualifierAttemptedCount: portfolio.qualifierAttemptedCount,
        qualifierQualifiedCount: portfolio.qualifierQualifiedCount,
        projectName: projectSpec?.name,
        projectDomain: projectSpec?.domain,
        techStack: projectSpec?.techStack,
        qualityReport: portfolio.latestQualityReport
          ? {
              status: portfolio.latestQualityReport.status,
              securityGrade: portfolio.latestQualityReport.securityGrade,
              coveragePct: portfolio.latestQualityReport.coveragePct,
            }
          : null,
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

  const portfolioPlan = getUserPlanStatus(portfolio.user);
  if (!portfolioPlan.hasProAccess && !isInstituteView) {
    return (
      <PortfolioShell username={username} isInstituteView={false}>
        <Card variant="accent" accentColor="surface" className="p-6 sm:p-8 space-y-4 shadow-[var(--sh-lg)]">
          <div className="flex flex-wrap items-center gap-2">
            <Mark color="yellow">
              <Lock className="h-3.5 w-3.5 mr-1 inline" />
              RoleLoop Pro Feature
            </Mark>
            <Mark color="coral">
              <span className="line-through opacity-70 mr-1">₹300</span> ₹199/mo
            </Mark>
          </div>
          <h1 className="headline text-2xl sm:text-3xl">
            Verified Public Portfolio &amp; ATS Recruiter Match
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed max-w-2xl">
            Your Free Starter plan includes Project 1 Sprint Simulator (Days 1–5) and the Browser IDE.
            Upgrade to RoleLoop Pro (₹199/mo) to unlock your public portfolio link, AI resume bullet exporter,
            and live ATS recruiter JD scoring.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/pricing?upgrade=pro" className="btn btn-primary press">
              Unlock Everything for ₹199/mo &rarr;
            </Link>
            <Link href="/workspace" className="btn press">
              Return to Project 1 Workspace
            </Link>
          </div>
        </Card>
      </PortfolioShell>
    );
  }

  return (
    <PortfolioShell username={username} isInstituteView={isInstituteView}>
      <div className="space-y-4">
        {/* Clean Executive Portfolio Header Bar */}
        <div className="rounded-[12px] border border-[var(--line-mid)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-sm)] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] border border-[var(--accent)]/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--accent)]">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  My Portfolio · {portfolio.verificationHash}
                </span>
                <span className="inline-flex items-center rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ink-2)]">
                  {portfolio.dailyDeliverables.length > 0 || portfolio.completedSubtasks.length > 0
                    ? `Reliability ${portfolio.reliabilityScore}%`
                    : `Project #${portfolio.currentProjectNumber}`}
                </span>
                {portfolio.user.githubVerified && (
                  <span className="inline-flex items-center rounded-md bg-[#12804a]/10 border border-[#12804a]/30 px-2 py-0.5 font-mono text-[10px] font-bold text-[#12804a] dark:text-[#6ee7b7]">
                    GitHub Verified
                  </span>
                )}
              </div>
              <h1 className="headline text-xl sm:text-2xl text-[var(--ink)] break-words">
                {portfolio.user.name.replace(/\s*\(Interactive Demo\)/gi, "").trim()}
              </h1>
              <p className="text-xs font-semibold text-[var(--ink-2)]">
                @{portfolio.user.githubUsername} · {portfolio.user.college}
                {portfolio.user.department ? ` · ${portfolio.user.department}` : ""} (Class of{" "}
                {portfolio.user.graduationYear})
              </p>
            </div>
            <div className="w-full lg:w-auto min-w-0">
              <PortfolioActions
                username={portfolio.user.githubUsername}
                studentName={portfolio.user.name}
                college={portfolio.user.college}
                graduationYear={portfolio.user.graduationYear}
                projectTitle={projectSpec?.name}
                techStack={projectSpec?.techStack}
                rolesCoveredCount={portfolio.rolesCoveredCount}
                oaPassedCount={portfolio.oaPassedCount}
                independentSolves={portfolio.interviewBankStats.independentSolves}
                completedProjectsCount={
                  portfolio.dailyDeliverables.length > 0 || portfolio.completedSubtasks.length > 0
                    ? Math.max(0, portfolio.currentProjectNumber - 1)
                    : 0
                }
                completedSubtasksCount={portfolio.completedSubtasks.length}
                atsScore={portfolio.atsScore.totalPoints}
                verificationHash={portfolio.verificationHash}
                resumeBullets={resumeBullets}
                deliverables={portfolio.dailyDeliverables.map((d) => ({
                  day: d.calendarDay,
                  roleName: d.roleName,
                  taskTitle: d.title,
                  notes: d.starSummary ?? undefined,
                }))}
              />
            </div>
          </div>
        </div>

        <div data-tour="pf-proof" className="space-y-4">
        <PortfolioInteractiveHub
          studentName={portfolio.user.name}
          githubUsername={portfolio.user.githubUsername}
          verificationHash={portfolio.verificationHash}
          rolesCoveredCount={portfolio.rolesCoveredCount}
          currentProjectNumber={portfolio.currentProjectNumber}
          reliabilityScore={portfolio.reliabilityScore}
          interviewAverageScore={portfolio.interviewAverageScore}
          oaPassedCount={portfolio.oaPassedCount}
          oaTotalCount={OA_CHALLENGES.length}
          independentSolves={portfolio.interviewBankStats.independentSolves}
          guidedPracticeSolves={portfolio.interviewBankStats.guidedPracticeSolves}
          totalBankQuestions={portfolio.interviewBankStats.totalQuestions}
          atsScore={portfolio.atsScore}
          projectTitle={projectSpec?.name}
          projectDomain={projectSpec?.domain}
          techStack={projectSpec?.techStack}
          resumeBullets={resumeBullets}
          dailyDeliverables={portfolio.dailyDeliverables}
          completedSubtasks={portfolio.completedSubtasks}
          interviewScores={portfolio.interviewScores}
          memberships={portfolio.memberships}
          groups={portfolio.groups}
          feedbacks={portfolio.feedbacks}
        />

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
        </div>
      </div>
    </PortfolioShell>
  );
}
