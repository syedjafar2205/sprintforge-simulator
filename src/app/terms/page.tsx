import React from "react";
import { BackButton } from "../../components/roleloop/BackButton";
import { Card, Label } from "../../components/roleloop/ui";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] p-6 lg:p-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <BackButton fallbackHref="/" label="Back to RoleLoop" />
        <Card className="p-6 lg:p-8 space-y-4">
          <Label>Legal · Commercial Terms</Label>
          <h1 className="display text-3xl">Terms of Service</h1>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            By accessing RoleLoop, institutions and students agree to use the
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
              <strong>Service Availability:</strong> RoleLoop provides cloud
              persistence, role-rotation workspaces, and browser sandboxes on an
              ongoing commercial SaaS basis.
            </li>
          </ul>
          <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">Need Help or Have Questions?</span>
            <a
              href="mailto:support@roleloop.in"
              className="font-extrabold underline hover:text-[var(--accent)]"
            >
              support@roleloop.in
            </a>
          </div>
        </Card>
      </div>
    </div>
  );
}
