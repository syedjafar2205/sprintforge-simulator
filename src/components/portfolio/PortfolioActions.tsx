"use client";

import React, { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";
import { Button } from "../jellykit/ui";

export function PortfolioActions({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}/portfolio/${username}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button size="sm" onClick={handleCopy}>
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Recruiter Link Copied!" : "Copy Recruiter Link"}
      </Button>
      <Button size="sm" variant="primary" onClick={() => window.print()}>
        <Printer className="h-3.5 w-3.5" />
        Save / Print PDF Certificate
      </Button>
    </div>
  );
}
