"use client";

import React, { useState } from "react";
import { Award, Check, Download, FileText, Link2, Loader2, Share2 } from "lucide-react";
import {
  buildAuthenticProjectBundle,
  downloadAuthenticProjectZip,
} from "../../lib/project-code-export";
import {
  buildLinkedInShareUrl,
  buildPortfolioShareUrl,
} from "../../domain/portfolio-share";
import {
  buildProofCardCaption,
  buildWhatsAppProofUrl,
  downloadShareableProofCardPng,
} from "../../domain/proof-card-canvas";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  PORTFOLIO_WALKTHROUGH_STEPS,
  useFirstTimeScreenTour,
} from "../roleloop/LobbyWalkthrough";
import { Button } from "../roleloop/ui";
import { AtsResumeStudioModal } from "./AtsResumeStudioModal";
import { VerifiedCertificateModal } from "./VerifiedCertificateModal";

export function PortfolioActions({
  username = "priya_strict",
  studentName,
  college,
  graduationYear,
  projectTitle,
  techStack,
  rolesCoveredCount,
  oaPassedCount,
  independentSolves,
  completedProjectsCount,
  completedSubtasksCount,
  atsScore,
  verificationHash,
  resumeBullets,
  deliverables,
  tone = "default",
}: {
  username?: string;
  studentName?: string;
  college?: string;
  graduationYear?: number;
  projectTitle?: string;
  techStack?: string[];
  rolesCoveredCount?: number;
  oaPassedCount?: number;
  independentSolves?: number;
  completedProjectsCount?: number;
  completedSubtasksCount?: number;
  atsScore?: number;
  verificationHash?: string;
  resumeBullets: string[];
  deliverables?: Array<{
    day?: number;
    roleName?: string;
    taskTitle?: string;
    notes?: string;
    score?: number;
  }>;
  tone?: "default" | "hero";
}) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [tourOpen, setTourOpen, closeTour] = useFirstTimeScreenTour(
    "portfolio",
    true,
    username
  );

  async function handleCopyShareUrl() {
    const shareUrl = buildPortfolioShareUrl(
      username,
      typeof window !== "undefined" ? window.location.origin : undefined
    );
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleCopyInviteUrl() {
    const safeUser = encodeURIComponent((username || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40));
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://www.roleloop.in";
    const inviteUrl = `${origin}/?ref=${safeUser}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleExportProjectZip() {
    if (!deliverables || deliverables.length === 0) return;
    setExportingZip(true);
    try {
      const bundle = buildAuthenticProjectBundle({
        studentName: studentName || username,
        githubUsername: username,
        projectNumber: Math.max(1, completedProjectsCount ?? 1),
        projectName: projectTitle || "RoleLoop Engineering Project",
        projectDomain: "Software Engineering",
        roleName: deliverables[0]?.roleName || "Software Engineer",
        stackLabel: techStack?.join(", ") || "Full-Stack",
        completedTasks: deliverables.map((d, idx) => ({
          calendarDay: d.day ?? idx + 1,
          roleName: d.roleName || "Software Engineer",
          title: d.taskTitle || `Verified Task ${idx + 1}`,
          submissionNotes: d.notes ?? null,
          score: d.score ?? null,
        })),
      });
      await downloadAuthenticProjectZip(bundle);
    } finally {
      setExportingZip(false);
    }
  }

  const linkedInHref = buildLinkedInShareUrl({
    username,
    studentName,
    projectTitle,
    atsScore,
  });

  const proofCardInput = {
    studentName: studentName ?? username,
    username,
    headline: projectTitle
      ? `Shipped ${projectTitle}`
      : "RoleLoop Verified Engineering Portfolio",
    subheadline: college
      ? `${college}${graduationYear ? ` · Class of ${graduationYear}` : ""}`
      : "14-Role Engineering Simulator",
    statBadges: [
      `ATS Score: ${atsScore ?? 85}/100`,
      `${rolesCoveredCount ?? 1}/14 Roles Verified`,
      `${independentSolves ?? 0} Coding Solves`,
    ],
    verificationHash,
  };
  const whatsAppHref = buildWhatsAppProofUrl(buildProofCardCaption(proofCardInput));
  const hasCompletedTaskOrProject =
    (deliverables?.length ?? 0) > 0 ||
    (completedSubtasksCount ?? 0) > 0 ||
    (completedProjectsCount ?? 0) > 0;

  const isHero = tone === "hero";
  const heroPrimaryBtn =
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl bg-white text-[#1B1B4B] hover:bg-indigo-50 text-xs font-bold shadow-sm transition-colors cursor-pointer sm:whitespace-nowrap text-center";
  const heroGlassBtn =
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[11.5px] sm:text-xs font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-center no-underline leading-tight";

  return (
    <div data-tour="pf-actions" className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 print:hidden">
      <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
        <LobbyTourButton
          onClick={() => setTourOpen(true)}
          ariaLabel="Start Verified Portfolio Tour"
        />
        {isHero ? (
          <button
            type="button"
            className={`${heroPrimaryBtn} flex-1 sm:flex-none`}
            onClick={() => setResumeOpen(true)}
          >
            <FileText className="h-3.5 w-3.5 text-[#4F46E5]" />
            ATS Resume Studio (PDF)
          </button>
        ) : (
          <Button
            size="sm"
            variant="primary"
            className="flex-1 sm:flex-none justify-center"
            onClick={() => setResumeOpen(true)}
          >
            <FileText className="h-3.5 w-3.5" />
            ATS Resume Studio (PDF)
          </Button>
        )}
      </div>
      {hasCompletedTaskOrProject &&
        (isHero ? (
          <button
            type="button"
            className={heroGlassBtn}
            onClick={() => setCertOpen(true)}
          >
            <Award className="h-3.5 w-3.5 text-indigo-200" />
            Digital Certificate
          </button>
        ) : (
          <Button size="sm" className="justify-center" onClick={() => setCertOpen(true)}>
            <Award className="h-3.5 w-3.5" />
            Digital Certificate
          </Button>
        ))}
      {isHero ? (
        <button
          type="button"
          className={heroGlassBtn}
          onClick={handleCopyShareUrl}
        >
          {copiedUrl ? (
            <Check className="h-3.5 w-3.5 text-emerald-300" />
          ) : (
            <Share2 className="h-3.5 w-3.5 text-indigo-200" />
          )}
          {copiedUrl ? "Portfolio URL Copied!" : "Share Portfolio"}
        </button>
      ) : (
        <Button size="sm" className="justify-center" onClick={handleCopyShareUrl}>
          {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
          {copiedUrl ? "Portfolio URL Copied!" : "Share Portfolio"}
        </Button>
      )}
      {hasCompletedTaskOrProject && (
        <>
          {isHero ? (
            <button
              type="button"
              className={heroGlassBtn}
              onClick={() => downloadShareableProofCardPng(proofCardInput)}
            >
              <Download className="h-3.5 w-3.5 text-indigo-200" />
              Proof Card (1200×630)
            </button>
          ) : (
            <Button
              size="sm"
              className="justify-center"
              onClick={() => downloadShareableProofCardPng(proofCardInput)}
            >
              <Download className="h-3.5 w-3.5" />
              Proof Card (1200×630)
            </Button>
          )}
          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className={
              isHero
                ? heroGlassBtn
                : "btn press !h-8 !px-2.5 text-xs justify-center bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]"
            }
          >
            <Share2 className={`h-3.5 w-3.5 ${isHero ? "text-indigo-200" : ""}`} />
            WhatsApp
          </a>
        </>
      )}
      <a
        href={linkedInHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`${
          isHero
            ? heroGlassBtn
            : "btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs justify-center sm:whitespace-nowrap bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]"
        } ${hasCompletedTaskOrProject ? "col-span-2 sm:col-span-1" : ""}`}
      >
        <Share2 className={`h-3.5 w-3.5 ${isHero ? "text-indigo-200" : ""}`} />
        Share on LinkedIn
      </a>
      {deliverables && deliverables.length > 0 &&
        (isHero ? (
          <button
            type="button"
            disabled={exportingZip}
            className={heroGlassBtn}
            onClick={() => void handleExportProjectZip()}
          >
            {exportingZip ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-200" />
            ) : (
              <Download className="h-3.5 w-3.5 text-indigo-200" />
            )}
            {exportingZip ? "Zipping…" : "Export Code (.zip)"}
          </button>
        ) : (
          <Button
            size="sm"
            disabled={exportingZip}
            className="justify-center"
            onClick={() => void handleExportProjectZip()}
          >
            {exportingZip ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exportingZip ? "Zipping…" : "Export Code (.zip)"}
          </Button>
        ))}
      {isHero ? (
        <button
          type="button"
          className={heroGlassBtn}
          onClick={() => void handleCopyInviteUrl()}
        >
          {copiedInvite ? (
            <Check className="h-3.5 w-3.5 text-emerald-300" />
          ) : (
            <Link2 className="h-3.5 w-3.5 text-indigo-200" />
          )}
          {copiedInvite ? "Invite Link Copied!" : "Invite Friends"}
        </button>
      ) : (
        <Button size="sm" className="justify-center" onClick={() => void handleCopyInviteUrl()}>
          {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
          {copiedInvite ? "Invite Link Copied!" : "Invite Friends"}
        </Button>
      )}

      <LobbyWalkthrough
        steps={PORTFOLIO_WALKTHROUGH_STEPS}
        open={tourOpen}
        dialogLabel="Verified Portfolio Walkthrough"
        onClose={() => closeTour()}
      />

      <AtsResumeStudioModal
        open={resumeOpen}
        onClose={() => setResumeOpen(false)}
        seed={{
          username,
          studentName,
          college,
          graduationYear,
          projectTitle,
          techStack,
          rolesCoveredCount,
          oaPassedCount,
          independentSolves,
          atsScore,
          verificationHash,
          resumeBullets,
        }}
      />

      <VerifiedCertificateModal
        open={certOpen}
        onClose={() => setCertOpen(false)}
        username={username}
        studentName={studentName}
        college={college}
        graduationYear={graduationYear}
        projectTitle={projectTitle}
        atsScore={atsScore}
        independentSolves={independentSolves}
        oaPassedCount={oaPassedCount}
        rolesCoveredCount={rolesCoveredCount}
        completedDeliverablesCount={deliverables?.length ?? 0}
        verificationHash={verificationHash}
      />
    </div>
  );
}
