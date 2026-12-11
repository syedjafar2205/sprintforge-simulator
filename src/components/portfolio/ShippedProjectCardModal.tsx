"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Award, Check, Copy, Download, Share2, Sparkles, X } from "lucide-react";
import { buildLinkedInShareUrl } from "../../domain/portfolio-share";
import { Button, Mark } from "../roleloop/ui";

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
    const safeName = studentName.replace(/[<>&"']/g, "");
    const safeProj = projectName.replace(/[<>&"']/g, "");
    const safeRole = roleName.replace(/[<>&"']/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="440" viewBox="0 0 840 440">
  <rect width="840" height="440" rx="24" fill="#fffdf6" stroke="#111111" stroke-width="6"/>
  <rect x="28" y="28" width="784" height="384" rx="16" fill="#fef08a" stroke="#111111" stroke-width="3"/>
  <text x="56" y="88" font-family="monospace" font-size="20" font-weight="900" fill="#111111">ROLELOOP VERIFIED PROJECT BADGE</text>
  <text x="56" y="156" font-family="sans-serif" font-size="40" font-weight="900" fill="#111111">Project #${projectNumber}: ${safeProj}</text>
  <text x="56" y="206" font-family="sans-serif" font-size="24" font-weight="700" fill="#222222">Shipped by ${safeName} (@${githubUsername})</text>
  <text x="56" y="248" font-family="monospace" font-size="18" font-weight="700" fill="#333333">Role: ${safeRole} · 14-Slot Squad Room #${roomNumber ?? 1}</text>
  <rect x="56" y="300" width="380" height="58" rx="10" fill="#111111"/>
  <text x="78" y="336" font-family="monospace" font-size="18" font-weight="900" fill="#bef264">5/5 WORKING DAYS VERIFIED ✓</text>
</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roleloop-project-${projectNumber}-${githubUsername}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Project ${projectNumber} Shipped`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 sm:p-6 shadow-[var(--sh-xl)] space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--line-soft)]">
          <div className="space-y-1">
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
            Download Badge (.SVG)
          </Button>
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

        {!hasProAccess && (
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
                Project #{projectNumber + 1}: FinTrack UPI Wallet &amp; Ledger Guard
              </p>
              <p className="text-[11px] font-medium text-[var(--ink-2)] mt-0.5">
                Build real-time payment idempotency, balance locking &amp; SQL transaction audits, plus unlock all 12 Visual Tracks and 40 timed exams.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] font-bold">
                <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">UPI Locks</span>
                <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">SQL Audit</span>
                <span className="rounded border border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5">Projects 2–125</span>
              </div>
              <Link href="/pricing?upgrade=pro" className="btn btn-primary press !h-8 text-xs shrink-0">
                Start Project #{projectNumber + 1} on Pro (₹199/mo) →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
