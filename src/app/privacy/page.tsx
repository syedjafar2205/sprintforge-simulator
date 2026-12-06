import React from "react";
import { BackButton } from "../../components/roleloop/BackButton";
import { Card, Label } from "../../components/roleloop/ui";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] p-6 lg:p-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <BackButton fallbackHref="/" label="Back to RoleLoop" />
        <Card className="p-6 lg:p-8 space-y-4">
          <Label>Data Protection · DPDP &amp; GDPR Aligned</Label>
          <h1 className="display text-3xl">Privacy Policy</h1>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            RoleLoop collects only the minimum student and institutional data
            required to operate sprint simulations and verified placement portfolios.
          </p>
          <ul className="list-disc pl-5 text-xs space-y-2 text-[var(--ink)]">
            <li>
              <strong>Data Collected:</strong> Name, institutional email, GitHub
              username, assigned squad/role progression, and submitted sprint artifacts.
            </li>
            <li>
              <strong>Security:</strong> Passwords are hashed with cryptographic
              scrypt salts, sessions use AES-256-GCM encrypted HTTP-only cookies
              with 5-minute inactivity auto-logoff, and all stored records are
              encrypted with AES-256-GCM at rest over TLS.
            </li>
            <li>
              <strong>Access &amp; Deletion:</strong> Students and partner
              institutions may request portfolio export or account deletion at any
              time through their placement administrator or by emailing{" "}
              <a
                href="mailto:support@roleloop.in"
                className="font-bold underline hover:text-[var(--accent)]"
              >
                support@roleloop.in
              </a>
              .
            </li>
          </ul>
          <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold">Contact &amp; Privacy Help:</span>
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
