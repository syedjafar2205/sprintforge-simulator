"use client";

import React, { useState } from "react";
import { Award, Check, Download, FileText, Share2 } from "lucide-react";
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
  const [certOpen, setCertOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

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
      const { default: JSZip } = await import("jszip");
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
        onClick={() => setResumeOpen(true)}
      >
        <FileText className="h-3.5 w-3.5" />
        ATS Resume Studio (PDF)
      </Button>
      <Button size="sm" onClick={() => setCertOpen(true)}>
        <Award className="h-3.5 w-3.5" />
        Digital Certificate
      </Button>
      <Button
        size="sm"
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
        verificationHash={verificationHash}
      />
    </div>
  );
}
