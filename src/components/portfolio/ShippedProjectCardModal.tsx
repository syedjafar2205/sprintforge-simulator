"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Award, Check, Copy, Download, Share2, Sparkles, X } from "lucide-react";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { buildLinkedInShareUrl } from "../../domain/portfolio-share";
import { getDetailedProjectSpec } from "../../domain/projects-100";
import {
  buildProofCardCaption,
  buildWhatsAppProofUrl,
  downloadShareableProofCardPng,
} from "../../domain/proof-card-canvas";
import { Button, Mark } from "../roleloop/ui";
import { RoleLoopSticker } from "../roleloop/RoleLoopSticker";

interface ShippedProjectCardModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
  githubUsername: string;
  projectNumber: number;
  projectName: string;
  roleName: string;
  roomNumber?: number;
  hasProAccess: boolean;
}

export function ShippedProjectCardModal({
  open,
  onClose,
  studentName,
  githubUsername,
  projectNumber,
  projectName,
  roleName,
  roomNumber,
  hasProAccess,
}: ShippedProjectCardModalProps) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);

  if (!open) return null;

  const interviewScript = [
    `1. Situation: In ${projectName} (Room #${roomNumber ?? 1}), our ${roleName} team had to prevent real user failures and invalid inputs in production.`,
    `2. Action: I built, verified edge cases (blank, 0, negative & mobile), and shipped my daily deliverables across all 5 working days.`,
    `3. Result: Passed automated checks cleanly with verified squad proof at roleloop.in/portfolio/${githubUsername}.`,
  ].join("\n");

  function handleCopyScript() {
    navigator.clipboard?.writeText(interviewScript).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadBadge() {
    downloadShareableProofCardPng(
      {
        studentName,
        username: githubUsername,
        headline: `Project #${projectNumber}: ${projectName}`,
        subheadline: `Role: ${roleName} · 14-Slot Squad Room #${roomNumber ?? 1}`,
        statBadges: [
          "5/5 Working Days Verified",
          `Role: ${roleName}`,
          "Automated Audit Passed",
        ],
      },
      `roleloop-project-${projectNumber}-${githubUsername}-1200x630.png`
    );
  }

  const whatsAppShareUrl = buildWhatsAppProofUrl(
    buildProofCardCaption({
      studentName,
      username: githubUsername,
      headline: `Shipped Project #${projectNumber}: ${projectName}`,
      subheadline: `Completed 5/5 working days as ${roleName} on RoleLoop`,
      statBadges: ["5/5 Days Verified", `Room #${roomNumber ?? 1}`],
    })
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Project ${projectNumber} Shipped`}
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 sm:p-6 shadow-[var(--sh-xl)] space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--line-soft)]">
          <div className="flex items-start gap-3 min-w-0">
            <RoleLoopSticker name="badge-unlocked" size={56} framed className="hidden sm:inline-flex" />
            <div className="space-y-1 min-w-0">
              <Mark color="acid" className="!text-[10px]">
                <Award className="h-3 w-3 shrink-0" />
                Project #{projectNumber} Shipped ✓
              </Mark>
              <h2 className="headline text-xl sm:text-2xl text-[var(--ink)]">
                You shipped {projectName}!
              </h2>
              <p className="text-xs font-semibold text-[var(--ink-2)]">
                5/5 working days completed as {roleName} in Room #{roomNumber ?? 1}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn press !h-8 !w-8 !p-0 shrink-0"
            aria-label="Close shipped project modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-black uppercase tracking-wide text-[var(--ink)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Your 30-Second HR Interview Answer
            </span>
            <Button size="sm" onClick={handleCopyScript} className="!h-7 !px-2 text-[11px]">
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy Script"}
            </Button>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs font-semibold text-[var(--ink)] leading-relaxed">
            {interviewScript}
          </pre>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            size="sm"
            variant="accent"
            accentColor="yellow"
            onClick={handleDownloadBadge}
            className="flex-1 justify-center"
          >
            <Download className="h-3.5 w-3.5" />
            1200×630 Card (.png)
          </Button>
          <a
            href={whatsAppShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn press flex-1 justify-center text-xs bg-[var(--surface)] text-[var(--ink)]"
          >
            <Share2 className="h-3.5 w-3.5" />
            WhatsApp
          </a>
          <a
            href={buildLinkedInShareUrl({
              username: githubUsername,
              studentName,
              projectTitle: projectName,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="btn press flex-1 justify-center text-xs bg-[var(--acid)] text-[#111]"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share on LinkedIn
          </a>
          <Link
            href={`/portfolio/${githubUsername}`}
            className="btn press flex-1 justify-center text-xs"
          >
            View Public Portfolio →
          </Link>
        </div>

        {!hasProAccess && (() => {
          const hasNextProject = projectNumber < 125;
          const nextProject = hasNextProject
            ? getDetailedProjectSpec(projectNumber + 1)
            : null;
          return (
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)]/35 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)] bg-[var(--surface)] border border-[var(--ink)] px-2 py-0.5 rounded-[var(--r-sm)]">
                  Up Next · 30-Day Placement Track
                </span>
                <span className="font-mono text-[10px] font-extrabold text-[var(--ink-2)]">
                  ~₹50 per shipped project
                </span>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-[var(--ink)]">
                  {nextProject
                    ? `Project #${nextProject.projectNumber}: ${nextProject.name}`
                    : "Unlock All 125 Projects & 18 Visual Tracks"}
                </p>
                <p className="text-[11px] font-medium text-[var(--ink-2)] mt-0.5">
                  {nextProject
                    ? `${nextProject.subtitle} — plus unlock all 18 Visual Tracks and 40 timed exams.`
                    : "Unlock all 125 projects, 18 Visual Tracks, and 40 timed exams with RoleLoop Pro."}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px] font-bold">
                  <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">18 Visual Tracks</span>
                  <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">40 Timed Exams</span>
                  <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">Projects 2–125</span>
                </div>
                <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-8 text-xs shrink-0">
                  {nextProject
                    ? `Start Project #${nextProject.projectNumber} on Pro (₹199/mo) →`
                    : "Unlock RoleLoop Pro (₹199/mo) →"}
                </Link>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
