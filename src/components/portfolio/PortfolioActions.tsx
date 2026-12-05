"use client";

import React, { useState } from "react";
import { Check, Copy, FileText, Printer } from "lucide-react";
import { Button } from "../jellykit/ui";

export function PortfolioActions({
  username,
  resumeBullets = [],
}: {
  username: string;
  resumeBullets?: string[];
}) {
  const [copied, setCopied] = useState(false);
  const [copiedBullets, setCopiedBullets] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}/portfolio/${username}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCopyBullets() {
    const text = resumeBullets.map((b) => `• ${b}`).join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedBullets(true);
    setTimeout(() => setCopiedBullets(false), 2000);
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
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
    </div>
  );
}
