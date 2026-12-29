"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Award, Check, ChevronDown, Download, FileText, Link2, Loader2, Share2 } from "lucide-react";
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

const AtsResumeStudioModal = dynamic(
  () => import("./AtsResumeStudioModal").then((m) => m.AtsResumeStudioModal),
  { ssr: false }
);
const VerifiedCertificateModal = dynamic(
  () => import("./VerifiedCertificateModal").then((m) => m.VerifiedCertificateModal),
  { ssr: false }
);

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
  const [resumeMounted, setResumeMounted] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [certMounted, setCertMounted] = useState(false);
  const resumeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [tourOpen, setTourOpen, closeTour] = useFirstTimeScreenTour(
    "portfolio",
    true,
    username
  );

  useEffect(() => {
    if (!moreOpen) return;
    function onOutside(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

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
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl bg-white text-[#1B1B4B] hover:bg-indigo-50 text-xs font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap text-center";
  const heroGlassBtn =
    "inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[11.5px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center no-underline leading-tight";

  const menuItemClass =
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 sm:py-2 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-2)] transition-colors cursor-pointer no-underline disabled:opacity-50";

  return (
    <div
      data-tour="pf-actions"
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto print:hidden"
    >
      <div className="order-2 sm:order-1 shrink-0">
        <LobbyTourButton
          onClick={() => setTourOpen(true)}
          ariaLabel="Start Verified Portfolio Tour"
        />
      </div>

      {isHero ? (
        <button
          ref={resumeBtnRef}
          type="button"
          className={`${heroPrimaryBtn} order-1 sm:order-2 col-span-3 sm:col-auto w-full sm:w-auto`}
          onClick={() => {
            setResumeMounted(true);
            setResumeOpen(true);
          }}
        >
          <FileText className="h-3.5 w-3.5 text-[#4F46E5] shrink-0" />
          ATS Resume Studio (PDF)
        </button>
      ) : (
        <Button
          ref={resumeBtnRef}
          size="sm"
          variant="primary"
          className="order-1 sm:order-2 col-span-3 sm:col-auto w-full sm:w-auto justify-center whitespace-nowrap min-h-[44px] sm:min-h-0"
          onClick={() => {
            setResumeMounted(true);
            setResumeOpen(true);
          }}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          ATS Resume Studio (PDF)
        </Button>
      )}

      {isHero ? (
        <button
          type="button"
          className={`${heroGlassBtn} order-3 w-full sm:w-auto min-w-0`}
          onClick={handleCopyShareUrl}
        >
          {copiedUrl ? (
            <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          ) : (
            <Share2 className="h-3.5 w-3.5 text-indigo-200 shrink-0" />
          )}
          <span className="truncate">{copiedUrl ? "Copied!" : "Share Portfolio"}</span>
        </button>
      ) : (
        <Button
          size="sm"
          className="order-3 w-full sm:w-auto justify-center min-w-0 min-h-[44px] sm:min-h-0 whitespace-nowrap"
          onClick={handleCopyShareUrl}
        >
          {copiedUrl ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Share2 className="h-3.5 w-3.5 shrink-0" />}
          <span className="truncate">{copiedUrl ? "Copied!" : "Share Portfolio"}</span>
        </Button>
      )}

      <div ref={moreRef} className="order-4 relative shrink-0">
        {isHero ? (
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={heroGlassBtn}
          >
            More
            <ChevronDown className={`h-3.5 w-3.5 text-indigo-200 shrink-0 transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`} />
          </button>
        ) : (
          <Button
            size="sm"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            className="justify-center min-h-[44px] sm:min-h-0 whitespace-nowrap"
            onClick={() => setMoreOpen((v) => !v)}
          >
            More
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`} />
          </Button>
        )}

        {moreOpen && (
          <div
            role="menu"
            aria-label="More portfolio actions"
            className="rl-popover-enter absolute right-0 sm:left-0 sm:right-auto top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-1.5 shadow-[var(--sh-xl)] text-[var(--ink)]"
          >
            {hasCompletedTaskOrProject && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setCertMounted(true);
                    setCertOpen(true);
                  }}
                  className={menuItemClass}
                >
                  <Award className="h-3.5 w-3.5 text-[#4F46E5] shrink-0" />
                  Digital Certificate
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    downloadShareableProofCardPng(proofCardInput);
                  }}
                  className={menuItemClass}
                >
                  <Download className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" />
                  Proof Card (1200×630)
                </button>
                <a
                  role="menuitem"
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMoreOpen(false)}
                  className={menuItemClass}
                >
                  <Share2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  WhatsApp
                </a>
              </>
            )}
            <a
              role="menuitem"
              href={linkedInHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMoreOpen(false)}
              className={menuItemClass}
            >
              <Share2 className="h-3.5 w-3.5 text-sky-600 shrink-0" />
              Share on LinkedIn
            </a>
            {deliverables && deliverables.length > 0 && (
              <button
                type="button"
                role="menuitem"
                disabled={exportingZip}
                onClick={() => {
                  setMoreOpen(false);
                  void handleExportProjectZip();
                }}
                className={menuItemClass}
              >
                {exportingZip ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" />
                )}
                {exportingZip ? "Zipping…" : "Export Code (.zip)"}
              </button>
            )}
            <div className="my-1 border-t border-[var(--line-soft)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                void handleCopyInviteUrl();
                setMoreOpen(false);
              }}
              className={menuItemClass}
            >
              {copiedInvite ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" />
              )}
              {copiedInvite ? "Invite Link Copied!" : "Invite Friends"}
            </button>
          </div>
        )}
      </div>

      <LobbyWalkthrough
        steps={PORTFOLIO_WALKTHROUGH_STEPS}
        open={tourOpen}
        dialogLabel="Verified Portfolio Walkthrough"
        onClose={() => closeTour()}
      />

      {resumeMounted && (
        <AtsResumeStudioModal
          open={resumeOpen}
          onClose={() => {
            setResumeOpen(false);
            window.requestAnimationFrame(() => resumeBtnRef.current?.focus());
          }}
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
      )}

      {certMounted && (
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
      )}
    </div>
  );
}
