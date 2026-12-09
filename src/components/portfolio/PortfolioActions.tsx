"use client";

import React, { useState } from "react";
import { Check, Copy, FileText, Printer } from "lucide-react";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  PORTFOLIO_WALKTHROUGH_STEPS,
} from "../roleloop/LobbyWalkthrough";
import { Button } from "../roleloop/ui";

export function PortfolioActions({
  username,
  resumeBullets = [],
}: {
  username: string;
  resumeBullets?: string[];
}) {
  const [copied, setCopied] = useState(false);
  const [copiedBullets, setCopiedBullets] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  async function copySafely(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async function handleCopy() {
    const url = `${window.location.origin}/portfolio/${username}`;
    if (await copySafely(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleCopyBullets() {
    const text = resumeBullets.map((b) => `• ${b}`).join("\n");
    if (await copySafely(text)) {
      setCopiedBullets(true);
      setTimeout(() => setCopiedBullets(false), 2000);
    }
  }

  return (
    <div data-tour="pf-actions" className="flex flex-wrap gap-2 print:hidden">
      <LobbyTourButton
        onClick={() => setTourOpen(true)}
        ariaLabel="Start Portfolio Tour"
      />
      <Button size="sm" onClick={handleCopy}>
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Recruiter Link Copied!" : "Copy Recruiter Link"}
      </Button>
      {resumeBullets.length > 0 && (
        <Button size="sm" variant="accent" accentColor="yellow" onClick={handleCopyBullets}>
          {copiedBullets ? <Check className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
          {copiedBullets ? "Resume Bullets Copied!" : "Copy ATS Resume Bullets"}
        </Button>
      )}
      <Button size="sm" variant="primary" onClick={() => window.print()}>
        <Printer className="h-3.5 w-3.5" />
        Save / Print PDF Certificate
      </Button>
      <LobbyWalkthrough
        open={tourOpen}
        steps={PORTFOLIO_WALKTHROUGH_STEPS}
        dialogLabel="Portfolio Walkthrough"
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
}
