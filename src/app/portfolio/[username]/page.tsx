import React from "react";
import Link from "next/link";
import { Award, CheckCircle2, ExternalLink, ShieldCheck } from "lucide-react";
import { PortfolioActions } from "../../../components/portfolio/PortfolioActions";
import { PortfolioShell } from "../../../components/portfolio/PortfolioShell";
import { Card, Label, Mark } from "../../../components/jellykit/ui";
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
                  Verified Proof-of-Work
                </Mark>
                <Mark color="yellow">{portfolio.verificationHash}</Mark>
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
                <PortfolioActions username={portfolio.user.githubUsername} />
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

        {/* Squads & Teams */}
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
