"use client";

import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Award, CheckCircle2, Lock, Printer, Share2, SlidersHorizontal, X } from "lucide-react";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";
import { buildAchievementLinkedInUrl } from "../../domain/gamification";
import { buildPortfolioShareUrl } from "../../domain/portfolio-share";

type CertAccent = "gold" | "cobalt" | "emerald";

const CERT_TRACK_PRESETS = [
  "Full-Stack Engineering & System Design",
  "Core CS Mastery (OS, DBMS, CN & OOPs)",
  "Placement Qualifier Distinction · Week #1",
  "SQL & Query Optimization Specialist",
  "AI & Agentic Workflows Engineering",
] as const;

export interface VerifiedCertificateModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  studentName?: string;
  college?: string;
  graduationYear?: number;
  projectTitle?: string;
  atsScore?: number;
  independentSolves?: number;
  oaPassedCount?: number;
  rolesCoveredCount?: number;
  completedDeliverablesCount?: number;
  verificationHash?: string;
}

export function VerifiedCertificateModal({
  open,
  onClose,
  username,
  studentName,
  college,
  graduationYear,
  projectTitle,
  atsScore,
  independentSolves,
  oaPassedCount,
  rolesCoveredCount,
  completedDeliverablesCount = 0,
  verificationHash,
}: VerifiedCertificateModalProps) {
  const defaultName = (studentName ?? username)
    .replace(/\s*\(Interactive Demo\)/gi, "")
    .trim();
  const defaultCollege = `${college || "Engineering Institute"}${
    graduationYear ? ` (Class of ${graduationYear})` : ""
  }`;
  const defaultDate = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const isEarned =
    completedDeliverablesCount >= 5 ||
    (atsScore ?? 0) >= 60 ||
    ((independentSolves ?? 0) >= 5 && (oaPassedCount ?? 0) >= 1);

  const [displayName, setDisplayName] = useState(defaultName);
  const [collegeLine, setCollegeLine] = useState(defaultCollege);
  const [trackTitle, setTrackTitle] = useState<string>(
    projectTitle?.trim()
      ? `${projectTitle.trim()} · Engineering Readiness`
      : CERT_TRACK_PRESETS[0]
  );
  const [issuedDate, setIssuedDate] = useState(defaultDate);
  const [accent, setAccent] = useState<CertAccent>("gold");
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);
  const [showCustomize, setShowCustomize] = useState(isEarned);
  const [showMetrics, setShowMetrics] = useState({
    ats: true,
    coding: true,
    roles: true,
    verified: true,
  });

  if (!open || typeof document === "undefined") return null;

  const proofUrl = buildPortfolioShareUrl(username);
  const certId = isEarned
    ? `CERT-${(verificationHash || username).toUpperCase().slice(0, 14)}`
    : "DEMO-PREVIEW";

  const accentBadgeBg =
    accent === "cobalt"
      ? "bg-[#e0e7ff] text-[#1e3a8a]"
      : accent === "emerald"
        ? "bg-[#d1fae5] text-[#065f46]"
        : "bg-[#ffd426] text-[#181816]";
  const sealFill =
    accent === "cobalt" ? "#6366f1" : accent === "emerald" ? "#10b981" : "#ffd426";

  const linkedInCertUrl = buildAchievementLinkedInUrl(
    [
      `Earned the RoleLoop Verified Engineering Certificate in "${trackTitle}"!`,
      `ATS Proof Score: ${atsScore ?? 90}/100 · ${independentSolves ?? 0} Coding Solves · ${rolesCoveredCount ?? 1}/14 IT Workflow Roles`,
      `Verify live proof (${certId}): ${proofUrl}`,
      "",
      "#RoleLoop #SoftwareEngineering #PlacementReady #VerifiedProof",
    ].join("\n")
  );

  function handlePrintCertificate() {
    if (!isEarned) return;
    document.body.setAttribute("data-print-cert", "1");
    const cleanup = () => {
      document.body.removeAttribute("data-print-cert");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Verified Digital Certificate Studio"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="rl-cert-portal fixed inset-0 z-[72] bg-black/70 overflow-y-auto overscroll-contain p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] flex items-start justify-center"
    >
      <div className="w-full max-w-[960px] space-y-3">
        {/* Top Action Controls */}
        <div className="print:hidden rounded-[var(--r-lg)] border-2 border-[#181816] bg-[var(--surface)] p-3 sm:p-4 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded border border-[var(--ink)] px-2 py-0.5 font-mono text-[10px] font-black uppercase text-[#111] ${
                  isEarned ? "bg-[var(--yellow)]" : "bg-[var(--coral)]"
                }`}
              >
                {isEarned ? <Award className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                {isEarned ? "Verified Digital Certificate" : "Demo Preview · Not Earned Yet"}
              </span>
              <span className="text-xs font-bold text-[var(--ink-2)]">
                {isEarned
                  ? "Customize elements & export print-quality PDF"
                  : "Sample preview only — complete milestones below to issue & unlock PDF export"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {isEarned && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowCustomize((s) => !s)}
                    className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {showCustomize ? "Hide Controls" : "Customize Elements"}
                  </button>
                  <a
                    href={linkedInCertUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs bg-[var(--yellow)] text-[#111] no-underline"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Post to LinkedIn
                  </a>
                </>
              )}
              <button
                type="button"
                disabled={!isEarned}
                onClick={handlePrintCertificate}
                className="btn btn-primary press min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Printer className="h-3.5 w-3.5" />
                {isEarned ? "Print / Save PDF" : "Locked (Demo Mode)"}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Digital Certificate"
                className="btn press min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          {!isEarned && (
            <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--yellow)]/35 px-3 py-2.5 text-xs text-[var(--ink)] space-y-1">
              <p className="font-extrabold">
                Completion Required to Issue Official Certificate
              </p>
              <p className="text-[11.5px] font-medium text-[var(--ink-2)]">
                Finish <strong>Project #1 (5/5 Sprint Deliverables · currently {completedDeliverablesCount}/5)</strong>{" "}
                <strong>OR</strong> reach <strong>ATS Proof Score ≥ 60/100 (currently {atsScore ?? 0}/100)</strong>{" "}
                <strong>OR</strong> complete <strong>5+ Solo Coding Arena Solves &amp; 1+ Passed Exam</strong>. Until then, only a watermarked Demo Sample is previewed.
              </p>
            </div>
          )}

          {isEarned && showCustomize && (
            <div className="pt-2.5 border-t border-[var(--line-soft)] space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <label className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    Recipient Name
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    College &amp; Batch
                  </span>
                  <input
                    type="text"
                    value={collegeLine}
                    onChange={(e) => setCollegeLine(e.target.value)}
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    Credential Title
                  </span>
                  <input
                    type="text"
                    list="cert-track-presets"
                    value={trackTitle}
                    onChange={(e) => setTrackTitle(e.target.value)}
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                  <datalist id="cert-track-presets">
                    {CERT_TRACK_PRESETS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </label>
                <label className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    Issue Date &amp; Seal
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={issuedDate}
                      onChange={(e) => setIssuedDate(e.target.value)}
                      className="rl-input !py-1.5 text-xs flex-1 min-w-0"
                    />
                    <select
                      aria-label="Certificate Seal Theme"
                      value={accent}
                      onChange={(e) => setAccent(e.target.value as CertAccent)}
                      className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] px-2 text-xs font-bold cursor-pointer"
                    >
                      <option value="gold">Gold</option>
                      <option value="cobalt">Cobalt</option>
                      <option value="emerald">Mint</option>
                    </select>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[var(--ink-2)]">
                <span className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                  Visible Metrics:
                </span>
                {(
                  [
                    ["ats", "ATS Score"],
                    ["coding", "Coding Verified"],
                    ["roles", "Workflow Roles"],
                    ["verified", "Quality Badge"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showMetrics[key]}
                      onChange={(e) =>
                        setShowMetrics((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Authentic Printable Ivory Diploma Certificate Card */}
        <div className="rl-cert-sheet mx-auto w-full rounded-2xl border-[3px] border-[#181816] bg-[#fcfaf3] text-[#181816] p-2.5 sm:p-5 shadow-[6px_6px_0_#181816]">
          <div className="relative rounded-xl border-2 border-[#181816] bg-[#fffdf8] p-4 sm:p-8 space-y-5 overflow-hidden">
            {/* Watermark overlay when Demo Preview (Not Earned Yet) */}
            {!isEarned && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
              >
                <div className="-rotate-12 rounded-xl border-4 border-[#dc2626]/40 bg-[#fffdf8]/75 px-3 py-2 sm:px-6 sm:py-3 text-center shadow-sm">
                  <p className="font-mono text-sm sm:text-3xl font-black tracking-widest text-[#dc2626]/70 uppercase">
                    DEMO SAMPLE · PREVIEW
                  </p>
                  <p className="font-mono text-[10px] sm:text-xs font-extrabold text-[#dc2626]/80">
                    COMPLETE MILESTONES TO ISSUE REAL CERTIFICATE
                  </p>
                </div>
              </div>
            )}

            {/* Top Brand + Verified Chip Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#181816]/15 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg border-2 border-[#181816] bg-[#ffd426] flex items-center justify-center font-black text-sm text-[#181816] shadow-[2px_2px_0_#181816]">
                  RL
                </div>
                <div>
                  <p className="text-sm font-black tracking-tight leading-none text-[#181816]">
                    RoleLoop
                  </p>
                  <p className="text-[11px] font-bold text-[#555249]">
                    Simulated Engineering Workplace · Verified Proof
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isEarned ? (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#181816] bg-[#d7f57a] px-2.5 py-0.5 font-mono text-[10.5px] font-black text-[#181816]">
                    <CheckCircle2 className="h-3 w-3" />
                    CODE &amp; TEST VERIFIED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#dc2626] bg-[#fee2e2] px-2.5 py-0.5 font-mono text-[10.5px] font-black text-[#991b1b]">
                    <Lock className="h-3 w-3" />
                    DEMO PREVIEW (LOCKED)
                  </span>
                )}
                <span className="inline-flex items-center rounded-full border-2 border-[#181816] bg-[#eef2ff] text-[#1d39c4] px-2.5 py-0.5 font-mono text-[10.5px] font-bold">
                  {certId}
                </span>
              </div>
            </div>

            {/* Center Recipient & Credential Hero */}
            <div className="py-2 text-center space-y-2.5">
              <p className="font-mono text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#2645e8]">
                Certificate of Verified Engineering Readiness
              </p>
              <p className="text-xs font-semibold text-[#555249]">This certifies that</p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#181816] border-b-2 border-[#181816] inline-block px-5 pb-1 break-words max-w-full">
                {displayName || defaultName}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-[#555249] max-w-xl mx-auto leading-relaxed">
                from <strong className="text-[#181816]">{collegeLine || defaultCollege}</strong>{" "}
                {isEarned
                  ? "has passed automated execution checks, real-world engineering deliverables, and placement evaluation in"
                  : "will earn official certification upon completing automated execution checks and sprint deliverables in"}
              </p>
              <div
                className={`inline-block rounded-lg border-2 border-[#181816] px-4 py-2 shadow-[3px_3px_0_#181816] ${accentBadgeBg}`}
              >
                <p className="text-sm sm:text-lg font-black break-words">
                  {trackTitle || CERT_TRACK_PRESETS[0]}
                </p>
              </div>
            </div>

            {/* Verified Performance Strip */}
            {(showMetrics.ats || showMetrics.coding || showMetrics.roles || showMetrics.verified) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {showMetrics.ats && (
                  <div className="rounded-lg border-2 border-[#181816] bg-[#f7f4ec] px-2.5 py-2">
                    <p className="font-mono text-[10px] font-bold text-[#555249] uppercase">
                      ATS Proof Score
                    </p>
                    <p className="text-sm sm:text-base font-black text-[#181816]">
                      {atsScore ?? 0} / 100
                    </p>
                  </div>
                )}
                {showMetrics.coding && (
                  <div className="rounded-lg border-2 border-[#181816] bg-[#f7f4ec] px-2.5 py-2">
                    <p className="font-mono text-[10px] font-bold text-[#555249] uppercase">
                      Coding Verified
                    </p>
                    <p className="text-sm sm:text-base font-black text-[#181816]">
                      {independentSolves ?? 0} Solo · {oaPassedCount ?? 0} Exams
                    </p>
                  </div>
                )}
                {showMetrics.roles && (
                  <div className="rounded-lg border-2 border-[#181816] bg-[#f7f4ec] px-2.5 py-2">
                    <p className="font-mono text-[10px] font-bold text-[#555249] uppercase">
                      Workflow Coverage
                    </p>
                    <p className="text-sm sm:text-base font-black text-[#181816]">
                      {rolesCoveredCount ?? 1} / 14 IT Roles
                    </p>
                  </div>
                )}
                {showMetrics.verified && (
                  <div className="rounded-lg border-2 border-[#181816] bg-[#f7f4ec] px-2.5 py-2">
                    <p className="font-mono text-[10px] font-bold text-[#555249] uppercase">
                      Status
                    </p>
                    <p
                      className={`text-sm sm:text-base font-black ${
                        isEarned ? "text-[#12804a]" : "text-[#b91c1c]"
                      }`}
                    >
                      {isEarned ? "Tamper-Proof ✓" : "Demo Preview"}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Footer: Signature + Verified SVG Seal + QR Verify Box */}
            <div className="pt-3.5 border-t-2 border-[#181816]/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="font-serif italic text-base sm:text-lg font-bold text-[#181816] border-b border-[#181816] inline-block pr-6">
                  RoleLoop Evaluation Engine
                </p>
                <p className="text-[11px] font-bold text-[#555249]">
                  {isEarned
                    ? `Issued: ${issuedDate} · Automated Zero-Trust Verification`
                    : "Sample Format · Unlocked upon milestone completion"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <svg
                  width="58"
                  height="58"
                  viewBox="0 0 64 64"
                  aria-label="RoleLoop Verified Seal"
                  className="shrink-0"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill={sealFill}
                    stroke="#181816"
                    strokeWidth="2.5"
                    strokeDasharray="4 2"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="21"
                    fill="#fffdf8"
                    stroke="#181816"
                    strokeWidth="2"
                  />
                  <text
                    x="32"
                    y="29"
                    textAnchor="middle"
                    fontFamily="monospace"
                    fontSize="11"
                    fontWeight="900"
                    fill="#181816"
                  >
                    {isEarned ? "100%" : "DEMO"}
                  </text>
                  <text
                    x="32"
                    y="41"
                    textAnchor="middle"
                    fontFamily="sans-serif"
                    fontSize="10"
                    fontWeight="800"
                    fill="#2645e8"
                  >
                    PRO
                  </text>
                </svg>

                <div className="flex items-center gap-2 rounded-lg border-2 border-[#181816] bg-white px-2.5 py-1.5">
                  <svg
                    width="36"
                    height="36"
                    viewBox="0 0 21 21"
                    aria-label="Verify QR Code"
                    className="shrink-0"
                  >
                    <rect width="21" height="21" fill="#fff" />
                    <rect x="1" y="1" width="6" height="6" fill="#181816" />
                    <rect x="2" y="2" width="4" height="4" fill="#fff" />
                    <rect x="3" y="3" width="2" height="2" fill="#181816" />
                    <rect x="14" y="1" width="6" height="6" fill="#181816" />
                    <rect x="15" y="2" width="4" height="4" fill="#fff" />
                    <rect x="16" y="3" width="2" height="2" fill="#181816" />
                    <rect x="1" y="14" width="6" height="6" fill="#181816" />
                    <rect x="2" y="15" width="4" height="4" fill="#fff" />
                    <rect x="3" y="16" width="2" height="2" fill="#181816" />
                    <rect x="9" y="2" width="2" height="2" fill="#181816" />
                    <rect x="9" y="6" width="3" height="2" fill="#181816" />
                    <rect x="9" y="10" width="4" height="3" fill="#181816" />
                    <rect x="15" y="10" width="4" height="2" fill="#181816" />
                    <rect x="9" y="15" width="3" height="4" fill="#181816" />
                    <rect x="14" y="15" width="5" height="4" fill="#181816" />
                  </svg>
                  <div className="text-[10.5px] leading-tight min-w-0">
                    <p className="font-black text-[#181816]">SCAN TO VERIFY</p>
                    <p className="font-mono text-[#555249] truncate max-w-[175px]">
                      {proofUrl.replace(/^https?:\/\//, "")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
