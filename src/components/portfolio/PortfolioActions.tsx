"use client";

import React, { useState } from "react";
import { Check, FileText } from "lucide-react";
import {
  LobbyTourButton,
  LobbyWalkthrough,
  PORTFOLIO_WALKTHROUGH_STEPS,
} from "../roleloop/LobbyWalkthrough";
import { Button } from "../roleloop/ui";

export function PortfolioActions({
  resumeBullets,
}: {
  username?: string;
  resumeBullets: string[];
}) {
  const [copiedBullets, setCopiedBullets] = useState(false);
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
      <LobbyWalkthrough
        steps={PORTFOLIO_WALKTHROUGH_STEPS}
        open={tourOpen}
        dialogLabel="Verified Portfolio Walkthrough"
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
}
