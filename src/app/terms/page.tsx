import React from "react";
import Link from "next/link";
import { Card, Label } from "../../components/jellykit/ui";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] p-6 lg:p-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/" className="btn press inline-flex text-xs">
          ← Back to SprintForge
        </Link>
        <Card className="p-6 lg:p-8 space-y-4">
          <Label>Legal · Commercial Terms</Label>
          <h1 className="display text-3xl">Terms of Service</h1>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            By accessing SprintForge, institutions and students agree to use the
            platform strictly for authentic skill development, sprint simulation,
            and placement assessment.
          </p>
          <ul className="list-disc pl-5 text-xs space-y-2 text-[var(--ink)]">
            <li>
              <strong>Institutional Seat Licenses:</strong> Each institution code
              is licensed up to its contracted student seat cap and may not be
              shared outside enrolled students.
            </li>
            <li>
              <strong>Academic Integrity:</strong> Verified Proof-of-Work
              portfolios reflect genuine student submissions; automated scraping,
              credential sharing, or impersonation may result in account suspension.
            </li>
            <li>
              <strong>Service Availability:</strong> SprintForge provides cloud
              persistence, role-rotation workspaces, and browser sandboxes on an
              ongoing commercial SaaS basis.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
