"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, FileText, Printer, Share2, X } from "lucide-react";
import JSZip from "jszip";
import {
  buildGitHubBundleFiles,
  buildLinkedInShareUrl,
  buildPortfolioShareUrl,
} from "../../domain/portfolio-share";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  PORTFOLIO_WALKTHROUGH_STEPS,
} from "../roleloop/LobbyWalkthrough";
import { Button } from "../roleloop/ui";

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
  atsScore,
  verificationHash,
  resumeBullets,
  deliverables,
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
}) {
  const [copiedBullets, setCopiedBullets] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  function handlePrintAtsResume() {
    if (typeof window === "undefined") return;
    document.body.setAttribute("data-print-resume", "1");
    const cleanup = () => {
      document.body.removeAttribute("data-print-resume");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  async function handleCopyBullets() {
    const bulletText = resumeBullets.map((b) => `• ${b}`).join("\n");
    try {
      await navigator.clipboard.writeText(bulletText);
      setCopiedBullets(true);
      setTimeout(() => setCopiedBullets(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  }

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

  async function handleDownloadRepoZip() {
    setZipping(true);
    try {
      const files = buildGitHubBundleFiles({
        username,
        studentName,
        projectTitle,
        atsScore,
        verificationHash,
        resumeBullets,
        deliverables,
      });
      const zip = new JSZip();
      for (const [path, content] of Object.entries(files)) {
        zip.file(path, content);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roleloop-proof-${username}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipping(false);
    }
  }

  const linkedInHref = buildLinkedInShareUrl({
    username,
    studentName,
    projectTitle,
    atsScore,
  });

  return (
    <div data-tour="pf-actions" className="flex flex-wrap gap-2 print:hidden">
      <LobbyTourButton
        onClick={() => setTourOpen(true)}
        ariaLabel="Start Verified Portfolio Tour"
      />
      <Button
        size="sm"
        variant="primary"
        onClick={handleCopyBullets}
        disabled={resumeBullets.length === 0}
      >
        {copiedBullets ? <Check className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
        {copiedBullets ? "Resume Bullets Copied!" : "Copy ATS Resume Bullets"}
      </Button>
      <Button size="sm" onClick={handleCopyShareUrl}>
        {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
        {copiedUrl ? "Portfolio URL Copied!" : "Share Portfolio"}
      </Button>
      <a
        href={linkedInHref}
        target="_blank"
        rel="noopener noreferrer"
        className="btn press !h-8 !px-2.5 text-xs bg-[var(--yellow)] text-[#111]"
      >
        <Share2 className="h-3.5 w-3.5" />
        Share on LinkedIn
      </a>
      <Button size="sm" onClick={() => setResumeOpen(true)}>
        <FileText className="h-3.5 w-3.5" />
        ATS Resume PDF
      </Button>
      <Button
        size="sm"
        onClick={() => {
          if (typeof window !== "undefined") window.print();
        }}
      >
        <Printer className="h-3.5 w-3.5" />
        Save PDF
      </Button>
      <Button size="sm" onClick={handleDownloadRepoZip} disabled={zipping}>
        <Download className="h-3.5 w-3.5" />
        {zipping ? "Packing..." : "GitHub Bundle (.zip)"}
      </Button>
      <LobbyWalkthrough
        steps={PORTFOLIO_WALKTHROUGH_STEPS}
        open={tourOpen}
        dialogLabel="Verified Portfolio Walkthrough"
        onClose={() => setTourOpen(false)}
      />
      {resumeOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="1-Page ATS Resume Preview"
            className="rl-ats-resume-portal fixed inset-0 z-[70] bg-black/65 overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
          >
            <div className="rl-ats-resume-sheet w-full max-w-[780px] rounded-[var(--r-lg)] border-2 border-[#181816] bg-white text-[#111] p-5 sm:p-8 shadow-2xl space-y-4">
              <div className="print:hidden flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-300">
                <p className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
                  Single-Page ATS Resume Preview · Verified RoleLoop Format
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintAtsResume}
                    className="btn btn-primary press !h-8 px-3 text-xs"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / Save 1-Page PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setResumeOpen(false)}
                    aria-label="Close ATS Resume Preview"
                    className="btn press !h-8 px-2.5 text-xs bg-gray-100 text-[#111]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Close
                  </button>
                </div>
              </div>

              <div className="font-sans text-[#111] space-y-3 leading-snug">
                <header className="text-center border-b-2 border-[#111] pb-2.5 space-y-0.5">
                  <h2 className="text-xl font-bold tracking-tight uppercase">
                    {(studentName ?? username).replace(/\s*\(Interactive Demo\)/gi, "").trim()}
                  </h2>
                  <p className="text-xs text-gray-800">
                    {college || "Engineering Undergraduate"}
                    {graduationYear ? ` · Class of ${graduationYear}` : ""} · GitHub: @{username} ·
                    Proof: {buildPortfolioShareUrl(username)}
                  </p>
                </header>

                <section className="space-y-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider border-b border-gray-400 pb-0.5">
                    Technical Skills &amp; Engineering Stack
                  </h3>
                  <p className="text-xs text-gray-900">
                    <strong>Languages &amp; Stack:</strong>{" "}
                    {techStack && techStack.length > 0
                      ? techStack.join(", ")
                      : "Java, Python, SQL (PostgreSQL), TypeScript, React, REST APIs, Git"}
                    {" · "}
                    <strong>Verified Checks:</strong> {oaPassedCount ?? 0} Coding Exams Passed,{" "}
                    {independentSolves ?? 0} Coding Arena Solves, {rolesCoveredCount ?? 1}/14 IT
                    Roles Practiced
                  </p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider border-b border-gray-400 pb-0.5">
                    Verified Engineering Project Experience
                  </h3>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-bold">
                    <span>
                      {projectTitle ?? "RoleLoop Real-World Engineering Sprint"} · RoleLoop Verified
                      Simulation
                    </span>
                    <span className="font-mono text-[11px] text-gray-700">
                      ATS Proof Score: {atsScore ?? 0}/100
                      {verificationHash ? ` · ${verificationHash}` : ""}
                    </span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-gray-900">
                    {(resumeBullets.length > 0
                      ? resumeBullets
                      : [
                          "Implemented production sprint deliverables with automated unit/API test verification and mobile 360px QA.",
                        ]
                    )
                      .slice(0, 6)
                      .map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                  </ul>
                </section>

                {deliverables && deliverables.length > 0 && (
                  <section className="space-y-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider border-b border-gray-400 pb-0.5">
                      Shipped Sprint Deliverables Summary
                    </h3>
                    <ul className="list-disc pl-5 space-y-0.5 text-xs text-gray-900">
                      {deliverables.slice(0, 4).map((d, i) => (
                        <li key={i}>
                          <strong>
                            Day {d.day ?? i + 1} ({d.roleName ?? "Engineer"}):
                          </strong>{" "}
                          {d.taskTitle ?? "Verified Sprint Deliverable"}
                          {d.notes ? ` — ${d.notes.slice(0, 110)}` : ""}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
