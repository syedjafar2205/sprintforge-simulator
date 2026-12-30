import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ShieldCheck, Lock, CheckCircle2 } from "lucide-react";
import { EvidenceSkillMatrix } from "../../../components/portfolio/EvidenceSkillMatrix";
import { JdMatcherPanel } from "../../../components/portfolio/JdMatcherPanel";
import { PortfolioActions } from "../../../components/portfolio/PortfolioActions";
import { PortfolioInteractiveHub } from "../../../components/portfolio/PortfolioInteractiveHub";
import { PortfolioShell } from "../../../components/portfolio/PortfolioShell";
import { HairlineFigure } from "../../../components/ui/HairlineFigure";
import { getUserPlanStatus } from "../../../domain/plans";
import { verifySessionToken } from "../../../domain/security";
import { computeEvidenceSkillMatrix } from "../../../domain/skill-matrix";
import { buildPortfolioResumeBullets } from "../../../domain/portfolio-export";
import { getDetailedProjectSpec } from "../../../domain/projects-100";
import { OA_CHALLENGES } from "../../../domain/oa-judge";
import {
  getPortfolioByUsername,
  hydratePortfolioByUsernameFromPostgres,
  hydrateUserByIdFromPostgres,
} from "../../../repositories/store";
import { listPublishedWorkflowDemosForTenant } from "../../../repositories/workflow-store";

export const dynamic = "force-dynamic";

function safeDecodeHandle(raw: string): string {
  try {
    return decodeURIComponent(raw || "").trim();
  } catch {
    return (raw || "").trim();
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const cleanHandle = decodeURIComponent(username || "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 40) || "Student";
  return {
    title: `@${cleanHandle} — Verified Engineering Portfolio | RoleLoop`,
    description: `Inspect verified engineering deliverables, coding challenge proofs, SQL & API work, and ATS readiness metrics for @${cleanHandle} on RoleLoop.`,
  };
}

export default async function PortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams?: Promise<{ view?: string }>;
}) {
  const { username } = await params;
  const cleanUsername = safeDecodeHandle(username);
  const resolvedSearch = searchParams ? await searchParams : {};
  const cookieStore = await cookies();
  const rawSessionCookie = cookieStore.get("roleloop_session")?.value;
  const verifiedSession = rawSessionCookie
    ? verifySessionToken(rawSessionCookie)
    : null;

  let hadTransientDbError = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await hydratePortfolioByUsernameFromPostgres(cleanUsername, { throwOnDbError: true });
      hadTransientDbError = false;
      break;
    } catch (err) {
      hadTransientDbError = true;
      console.warn(
        `Portfolio page hydrate attempt ${attempt + 1} failed for @${cleanUsername}:`,
        err instanceof Error ? err.message : String(err)
      );
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }

  let portfolio = getPortfolioByUsername(cleanUsername);
  if (!portfolio && verifiedSession?.type === "student") {
    try {
      const ownUser = await hydrateUserByIdFromPostgres(verifiedSession.id);
      if (
        ownUser?.githubUsername &&
        ownUser.githubUsername.trim().toLowerCase() === cleanUsername.toLowerCase()
      ) {
        portfolio = getPortfolioByUsername(ownUser.githubUsername);
        hadTransientDbError = false;
      }
    } catch {
      // Keep previous fallback state
    }
  }
  const isVerifiedInstituteOrAdmin =
    verifiedSession?.type === "superadmin" ||
    (verifiedSession?.type === "institute" &&
      Boolean(portfolio?.user.institutionId) &&
      verifiedSession.id === portfolio?.user.institutionId);
  const isInstituteView =
    resolvedSearch.view === "institute" && isVerifiedInstituteOrAdmin;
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
      <PortfolioShell username={cleanUsername} isInstituteView={isInstituteView}>
        <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--surface)] p-8 text-center shadow-[var(--sh-sm)] space-y-3">
          <HairlineFigure
            name="query"
            size="sm"
            label={hadTransientDbError ? "Portfolio temporarily unavailable" : "Portfolio not found"}
          />
          <span className="inline-flex items-center rounded-full bg-[var(--paper-2)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--ink-3)]">
            {hadTransientDbError ? "Temporary Issue · Please Retry" : "404 · Portfolio Not Found"}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            {hadTransientDbError
              ? `We couldn't load @${cleanUsername} just now`
              : `No verified engineer found for @${cleanUsername}`}
          </h1>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            {hadTransientDbError && (
              <a
                href={`/portfolio/${encodeURIComponent(cleanUsername)}`}
                className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm no-underline transition-colors"
              >
                Retry
              </a>
            )}
            <Link
              href={isInstituteView ? "/institute" : "/home"}
              className={
                hadTransientDbError
                  ? "inline-flex items-center justify-center h-9 px-4 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold no-underline transition-colors"
                  : "inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold shadow-sm no-underline transition-colors"
              }
            >
              {isInstituteView ? "Back to Institute Hub" : "Back to Home"}
            </Link>
          </div>
        </div>
      </PortfolioShell>
    );
  }

  const portfolioPlan = getUserPlanStatus(portfolio.user);
  if (!portfolioPlan.hasProAccess && !isInstituteView) {
    return (
      <PortfolioShell username={username} isInstituteView={false}>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#1B1B4B] via-[#232163] to-[#312E81] text-white p-6 sm:p-8 space-y-4 shadow-[var(--sh-lg)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/15 px-3 py-1 text-xs font-bold text-indigo-100">
              <Lock className="h-3.5 w-3.5" />
              RoleLoop Pro Feature
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-400/20 border border-emerald-400/30 px-3 py-1 font-mono text-xs font-bold text-emerald-200">
              <span className="line-through opacity-70 mr-1.5">₹300</span> ₹199/mo
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Verified Public Portfolio &amp; ATS Recruiter Match
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200/90 leading-relaxed max-w-2xl">
            Your Free Starter plan includes Project 1 Sprint Simulator (Days 1–5) and the Browser IDE.
            Upgrade to RoleLoop Pro (₹199/mo) to unlock your public portfolio link, AI resume bullet exporter,
            and live ATS recruiter JD scoring.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/pricing?upgrade=pro"
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-white text-[#1B1B4B] hover:bg-indigo-50 text-xs font-bold shadow-sm no-underline transition-colors"
            >
              Unlock Everything for ₹199/mo &rarr;
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold no-underline transition-colors"
            >
              Return to Project 1 Workspace
            </Link>
          </div>
        </div>
      </PortfolioShell>
    );
  }

  const atsTotalPoints = Math.max(0, Math.min(100, portfolio.atsScore.totalPoints));
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (atsTotalPoints / 100) * ringCircumference;
  const ringStrokeColor = atsTotalPoints >= 70 ? "#34D399" : "#818CF8";
  const cleanStudentName = portfolio.user.name
    .replace(/\s*\(Interactive Demo\)/gi, "")
    .trim();
  let publishedDemos: Awaited<ReturnType<typeof listPublishedWorkflowDemosForTenant>> = [];
  try {
    publishedDemos = await listPublishedWorkflowDemosForTenant(
      `user:${portfolio.user.id}`
    );
  } catch (err) {
    console.warn(
      "Portfolio workflow demos unavailable:",
      err instanceof Error ? err.message : String(err)
    );
  }

  return (
    <PortfolioShell username={username} isInstituteView={isInstituteView}>
      <div className="space-y-5 min-w-0">
        {/* Midnight Indigo Executive Hero Card */}
        <section className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-[#1B1B4B] via-[#232163] to-[#312E81] text-white p-5 sm:p-6 shadow-[var(--sh-lg)] space-y-5">
          {/* Subtle Ambient Glow (clipped independently so hero dropdown menus never clip) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#6366F1]/25 blur-3xl" />
          </div>

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            {/* Student Identity & Verified Badges */}
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-indigo-100">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                  {isInstituteView ? "Verified Portfolio" : "My Portfolio"} · {portfolio.verificationHash}
                </span>
                {portfolio.user.githubVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-200">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    GitHub Verified
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white break-words">
                  {cleanStudentName}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-indigo-200/90 break-words">
                  @{portfolio.user.githubUsername} · {portfolio.user.college}
                  {portfolio.user.department ? ` · ${portfolio.user.department}` : ""} · Class of{" "}
                  {portfolio.user.graduationYear}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-indigo-200/80 pt-0.5">
                <span className="font-semibold text-indigo-100">
                  {portfolio.atsScore.tierLabel}
                </span>
                <span>{portfolio.rolesCoveredCount}/14 Engineering Roles</span>
                <span>{portfolio.atsScore.masteredLessonsCount} Visual Lessons Mastered</span>
                <span>
                  {portfolio.dailyDeliverables.length > 0 || portfolio.completedSubtasks.length > 0
                    ? `Reliability ${portfolio.reliabilityScore}%`
                    : `Project #${portfolio.currentProjectNumber}`}
                </span>
              </div>
            </div>

            {/* Circular SVG ATS Readiness Score Ring */}
            <div className="flex items-center gap-4 w-full md:w-auto shrink-0 self-start md:self-center">
              <HairlineFigure
                name="terrain"
                theme="dark"
                plateColor="#232163"
                size="sm"
                label="Verified engineering proof-of-work terrain"
                className="hidden lg:block !mx-0 !w-[136px] shrink-0 opacity-95"
              />
              <div className="flex items-center justify-between md:justify-center md:flex-col md:items-center gap-3 md:gap-1.5 w-full md:w-auto shrink-0 rounded-xl bg-white/[0.06] px-4 py-3">
              <div className="relative h-[96px] w-[96px] flex items-center justify-center shrink-0">
                <svg
                  width="96"
                  height="96"
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={`ATS Readiness Score ${atsTotalPoints} out of 100`}
                >
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke={ringStrokeColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    transform="rotate(-90 50 50)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold leading-none text-white tabular-nums">
                    {atsTotalPoints}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-indigo-200/80 mt-0.5">
                    / 100
                  </span>
                </div>
              </div>
              <div className="md:text-center">
                <p className="text-[11px] font-semibold text-indigo-200">
                  ATS Readiness
                </p>
                <p className="text-[11px] font-semibold text-white/90 md:hidden">
                  {portfolio.atsScore.tierLabel}
                </p>
              </div>
            </div>
            </div>
          </div>

          {/* Sleek Hero Action Bar */}
          <div className="relative pt-4 border-t border-white/10">
            <PortfolioActions
              tone="hero"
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
        </section>

        <div data-tour="pf-proof" className="space-y-5">
          <EvidenceSkillMatrix
            matrix={computeEvidenceSkillMatrix({
              masteredTopicIds: portfolio.masteredTopicIds,
              oaPassedCount: portfolio.oaPassedCount,
              independentSolves: portfolio.interviewBankStats.independentSolves,
              dailyDeliverablesCount: portfolio.dailyDeliverables.length,
              completedSubtasksCount: portfolio.completedSubtasks.length,
              bugDrillsSolvedCount: portfolio.bugFixSolvedIds?.length ?? 0,
              rolesCoveredCount: portfolio.rolesCoveredCount,
              qualifierQualifiedCount: portfolio.qualifierQualifiedCount,
              interviewAverageScore: portfolio.interviewAverageScore ?? 0,
              publishedWorkflowsCount: publishedDemos.length,
              hasQualityGatePass:
                portfolio.latestQualityReport?.status === "Passed",
            })}
          />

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
            publishedDemos={publishedDemos}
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
