"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Award, CheckCircle2, Download, Printer, ShieldCheck, X } from "lucide-react";
import { Button, Mark } from "../roleloop/ui";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export interface TrackCertificateData {
  studentName: string;
  trackName: string;
  trackSubtitle?: string;
  completedLessons: number;
  totalLessons: number;
  issuedDate: string;
  verificationId: string;
}

export interface TrackCertificateModalProps {
  open: boolean;
  onClose: () => void;
  studentName?: string;
  trackName: string;
  trackSubtitle?: string;
  completedLessons: number;
  totalLessons: number;
  issuedDate?: string;
  verificationId?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampText(value: string, maxLen: number): string {
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function slugifyFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "track"
  );
}

export function formatCertificateDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function buildTrackVerificationId(
  trackName: string,
  studentName: string,
  completedLessons: number,
  totalLessons: number
): string {
  const seed = `${trackName}|${studentName}|${completedLessons}/${totalLessons}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const tag =
    trackName
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 4) || "TRK";
  return `RL-${tag}-${completedLessons}OF${totalLessons}-${hex.slice(0, 6)}`;
}

/**
 * Generates a self-contained RoleLoop Track Micro-Certificate SVG ($0 client-side).
 */
export function buildTrackCertificateSvg(data: TrackCertificateData): string {
  const safeTotal = Math.max(1, data.totalLessons);
  const safeCompleted = Math.max(0, Math.min(data.completedLessons, safeTotal));
  const pct = Math.round((safeCompleted / safeTotal) * 100);
  const isComplete = safeCompleted >= safeTotal;

  const statusLabel = isComplete
    ? "VERIFIED TRACK COMPLETION"
    : "PROGRESS CREDENTIAL";
  const statusBg = isComplete ? "#D7F57A" : "#E0E7FF";
  const statusStroke = isComplete ? "#12804A" : "#4F46E5";
  const statusText = isComplete ? "#064E3B" : "#312E81";
  const accentHex = isComplete ? "#12804A" : "#4F46E5";

  const studentDisplay = clampText(data.studentName || "RoleLoop Learner", 40);
  const trackDisplay = clampText(data.trackName || "Engineering Track", 44);
  const subtitleDisplay = clampText(
    data.trackSubtitle || "RoleLoop Interactive Visual Engineering Curriculum",
    62
  );
  const dateDisplay = clampText(data.issuedDate || formatCertificateDate(), 32);
  const verifyDisplay = clampText(data.verificationId, 34);
  const masteryText = `${safeCompleted} / ${safeTotal} Lessons Mastered (${pct}%)`;

  const nameFontSize = studentDisplay.length > 26 ? 34 : 42;
  const trackFontSize = trackDisplay.length > 32 ? 23 : 27;
  const barWidth = 420;
  const fillWidth = Math.max(0, Math.round((barWidth * pct) / 100));

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640" width="960" height="640" role="img" aria-label="${escapeXml(
      `${statusLabel}: ${trackDisplay} for ${studentDisplay}`
    )}">`,
    `  <defs>`,
    `    <linearGradient id="rlCardBg" x1="0" y1="0" x2="1" y2="1">`,
    `      <stop offset="0%" stop-color="#FFFDF8" />`,
    `      <stop offset="100%" stop-color="#F6F7FC" />`,
    `    </linearGradient>`,
    `    <linearGradient id="rlAccentBar" x1="0" y1="0" x2="1" y2="0">`,
    `      <stop offset="0%" stop-color="#4F46E5" />`,
    `      <stop offset="60%" stop-color="#0EA5E9" />`,
    `      <stop offset="100%" stop-color="#12804A" />`,
    `    </linearGradient>`,
    `  </defs>`,
    `  <rect width="960" height="640" rx="22" fill="url(#rlCardBg)" />`,
    `  <rect x="18" y="18" width="924" height="604" rx="16" fill="none" stroke="#16182E" stroke-width="3" />`,
    `  <rect x="30" y="30" width="900" height="580" rx="11" fill="none" stroke="#16182E" stroke-opacity="0.18" stroke-width="1.5" stroke-dasharray="6 4" />`,
    `  <rect x="30" y="30" width="900" height="8" rx="4" fill="url(#rlAccentBar)" />`,
    `  <!-- Corner geometric accents -->`,
    `  <path d="M44 74 L44 50 L68 50" fill="none" stroke="${accentHex}" stroke-width="3" stroke-linecap="round" />`,
    `  <path d="M916 74 L916 50 L892 50" fill="none" stroke="${accentHex}" stroke-width="3" stroke-linecap="round" />`,
    `  <path d="M44 566 L44 590 L68 590" fill="none" stroke="${accentHex}" stroke-width="3" stroke-linecap="round" />`,
    `  <path d="M916 566 L916 590 L892 590" fill="none" stroke="${accentHex}" stroke-width="3" stroke-linecap="round" />`,
    `  <!-- Brand Header -->`,
    `  <g transform="translate(64, 66)">`,
    `    <rect width="46" height="46" rx="10" fill="#FADD7C" stroke="#16182E" stroke-width="2.5" />`,
    `    <text x="23" y="30" text-anchor="middle" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="18" font-weight="900" fill="#16182E">RL</text>`,
    `    <text x="62" y="20" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="18" font-weight="900" fill="#16182E">RoleLoop</text>`,
    `    <text x="62" y="39" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="700" fill="#4A4E69" letter-spacing="1.2">VISUAL LEARNING TRACK MICRO-CERTIFICATE</text>`,
    `  </g>`,
    `  <!-- Credential Status Pill -->`,
    `  <g transform="translate(612, 70)">`,
    `    <rect width="284" height="34" rx="17" fill="${statusBg}" stroke="${statusStroke}" stroke-width="2" />`,
    `    <text x="142" y="21.5" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="900" fill="${statusText}" letter-spacing="0.8">${escapeXml(
      statusLabel
    )}</text>`,
    `  </g>`,
    `  <!-- Recipient Block -->`,
    `  <text x="480" y="168" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="800" fill="#6C7293" letter-spacing="2.4">THIS CREDENTIAL CERTIFIES THAT</text>`,
    `  <text x="480" y="224" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${nameFontSize}" font-weight="700" fill="#16182E">${escapeXml(
      studentDisplay
    )}</text>`,
    `  <line x1="210" y1="244" x2="750" y2="244" stroke="#16182E" stroke-opacity="0.22" stroke-width="1.5" />`,
    `  <text x="480" y="280" text-anchor="middle" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="15" font-weight="600" fill="#4A4E69">${
      isComplete
        ? "has successfully completed all required visual lessons and mastery quizzes in"
        : "is actively building verified engineering mastery in"
    }</text>`,
    `  <!-- Track Highlight Card -->`,
    `  <rect x="120" y="302" width="720" height="106" rx="14" fill="#FFFFFF" stroke="#16182E" stroke-opacity="0.16" stroke-width="1.5" />`,
    `  <text x="480" y="340" text-anchor="middle" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="${trackFontSize}" font-weight="900" fill="#4F46E5">${escapeXml(
      trackDisplay
    )}</text>`,
    `  <text x="480" y="366" text-anchor="middle" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="12.5" font-weight="600" fill="#4A4E69">${escapeXml(
      subtitleDisplay
    )}</text>`,
    `  <!-- Progress Bar inside SVG -->`,
    `  <rect x="270" y="382" width="${barWidth}" height="12" rx="6" fill="#EEF0F8" stroke="#16182E" stroke-opacity="0.2" stroke-width="1" />`,
    fillWidth > 0
      ? `  <rect x="270" y="382" width="${fillWidth}" height="12" rx="6" fill="url(#rlAccentBar)" />`
      : ``,
    `  <!-- Mastery Pill -->`,
    `  <text x="480" y="438" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="800" fill="#16182E">${escapeXml(
      masteryText
    )}</text>`,
    `  <!-- Metadata Footer Grid -->`,
    `  <g transform="translate(68, 484)">`,
    `    <rect width="246" height="82" rx="10" fill="#EEF0F8" stroke="#16182E" stroke-opacity="0.16" stroke-width="1.5" />`,
    `    <text x="16" y="26" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="800" fill="#6C7293" letter-spacing="1.2">ISSUE DATE</text>`,
    `    <text x="16" y="54" font-family="ui-sans-serif, system-ui, Segoe UI, sans-serif" font-size="15.5" font-weight="800" fill="#16182E">${escapeXml(
      dateDisplay
    )}</text>`,
    `  </g>`,
    `  <g transform="translate(334, 484)">`,
    `    <rect width="318" height="82" rx="10" fill="#EEF0F8" stroke="#16182E" stroke-opacity="0.16" stroke-width="1.5" />`,
    `    <text x="16" y="26" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="800" fill="#6C7293" letter-spacing="1.2">VERIFICATION ID</text>`,
    `    <text x="16" y="54" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="800" fill="#16182E">${escapeXml(
      verifyDisplay
    )}</text>`,
    `  </g>`,
    `  <!-- Seal & Signatory -->`,
    `  <g transform="translate(674, 480)">`,
    `    <circle cx="44" cy="45" r="34" fill="#FADD7C" stroke="#16182E" stroke-width="2.5" />`,
    `    <circle cx="44" cy="45" r="26" fill="none" stroke="#16182E" stroke-width="1.2" stroke-dasharray="3 2" />`,
    `    <path d="M33 46 L41 54 L57 36" fill="none" stroke="#16182E" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />`,
    `    <text x="90" y="34" font-family="Georgia, 'Times New Roman', serif" font-size="15" font-weight="700" font-style="italic" fill="#16182E">RoleLoop Studio</text>`,
    `    <line x1="90" y1="42" x2="216" y2="42" stroke="#16182E" stroke-opacity="0.35" stroke-width="1.2" />`,
    `    <text x="90" y="58" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="800" fill="#4A4E69">CURRICULUM BOARD</text>`,
    `    <text x="90" y="72" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="700" fill="#12804A">QUIZ-VERIFIED PROOF</text>`,
    `  </g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function readStoredStudentName(): string {
  if (typeof window === "undefined") return "RoleLoop Learner";
  try {
    const raw = window.localStorage.getItem("roleloop_user");
    if (!raw) return "RoleLoop Learner";
    const parsed = JSON.parse(raw) as { name?: string };
    const clean = parsed?.name?.replace(/\s*\(Interactive Demo\)/gi, "").trim();
    return clean || "RoleLoop Learner";
  } catch {
    return "RoleLoop Learner";
  }
}

export function TrackCertificateModal({
  open,
  onClose,
  studentName,
  trackName,
  trackSubtitle,
  completedLessons,
  totalLessons,
  issuedDate,
  verificationId,
}: TrackCertificateModalProps) {
  const initialName = (studentName || "").trim() || readStoredStudentName();
  const [displayName, setDisplayName] = useState(initialName);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap(open, dialogRef, closeBtnRef, onClose);

  useEffect(() => {
    if (open) {
      const nextName = (studentName || "").trim() || readStoredStudentName();
      setDisplayName(nextName);
    }
  }, [open, studentName]);

  const effectiveDate = useMemo(
    () => issuedDate?.trim() || formatCertificateDate(),
    [issuedDate]
  );

  const safeTotal = Math.max(1, totalLessons);
  const safeCompleted = Math.max(0, Math.min(completedLessons, safeTotal));
  const isComplete = safeCompleted >= safeTotal;

  const resolvedVerificationId = useMemo(
    () =>
      verificationId?.trim() ||
      buildTrackVerificationId(trackName, displayName, safeCompleted, safeTotal),
    [verificationId, trackName, displayName, safeCompleted, safeTotal]
  );

  const svgMarkup = useMemo(
    () =>
      buildTrackCertificateSvg({
        studentName: displayName || "RoleLoop Learner",
        trackName,
        trackSubtitle,
        completedLessons: safeCompleted,
        totalLessons: safeTotal,
        issuedDate: effectiveDate,
        verificationId: resolvedVerificationId,
      }),
    [
      displayName,
      trackName,
      trackSubtitle,
      safeCompleted,
      safeTotal,
      effectiveDate,
      resolvedVerificationId,
    ]
  );

  if (!open) return null;

  function handlePrintPdf() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    document.body.setAttribute("data-print-cert", "1");
    const cleanup = () => {
      document.body.removeAttribute("data-print-cert");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  function handleDownloadSvg() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const blob = new Blob([svgMarkup], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `roleloop-${slugifyFilename(trackName)}-certificate.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const modalNode = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Track Micro-Certificate"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="rl-cert-portal fixed inset-0 z-[72] flex items-center justify-center p-2.5 sm:p-5 pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] bg-black/60 backdrop-blur-md overscroll-contain"
    >
      <div className="relative z-10 flex w-full max-w-4xl max-h-[90dvh] flex-col overflow-hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-xl)]">
        {/* Controls Header (hidden when printing) */}
        <div className="print:hidden border-b border-[var(--line-mid)] bg-[var(--paper-2)] px-3.5 py-3 sm:px-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Mark color={isComplete ? "acid" : "indigo"} className="!text-[10px]">
                {isComplete ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Award className="h-3 w-3" />
                )}
                {isComplete ? "Verified Track Completion" : "Progress Credential"}
              </Mark>
              <span className="font-mono text-[10.5px] font-bold text-[var(--ink-2)] tabular-nums">
                {safeCompleted} / {safeTotal} Mastered
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                onClick={handleDownloadSvg}
                className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-2.5 text-xs font-bold whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                Download SVG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={handlePrintPdf}
                className="min-h-[40px] sm:min-h-0 sm:!h-8 !px-3 text-xs font-extrabold whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                Print / Save PDF
              </Button>
              <Button
                ref={closeBtnRef}
                type="button"
                size="sm"
                onClick={onClose}
                aria-label="Close Track Certificate"
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:!h-8 sm:!w-8 !p-0 shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] shrink-0">
                Student Name:
              </span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your Full Name"
                aria-label="Student Name on Certificate"
                className="min-w-0 flex-1 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </label>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[var(--ink-3)] shrink-0">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
              ID: {resolvedVerificationId}
            </span>
          </div>
        </div>

        {/* Scrollable Certificate Canvas */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 bg-[var(--paper)] min-w-0">
          <div
            className="rl-cert-sheet mx-auto w-full max-w-[880px] rounded-xl border border-[var(--line-mid)] bg-white shadow-[var(--sh-md)] overflow-hidden [&_svg]:w-full [&_svg]:h-auto [&_svg]:block"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}
