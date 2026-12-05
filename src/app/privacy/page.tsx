import React from "react";
import Link from "next/link";
import { Card, Label } from "../../components/jellykit/ui";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] p-6 lg:p-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/" className="btn press inline-flex text-xs">
          ← Back to SprintForge
        </Link>
        <Card className="p-6 lg:p-8 space-y-4">
          <Label>Data Protection · DPDP &amp; GDPR Aligned</Label>
          <h1 className="display text-3xl">Privacy Policy</h1>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            SprintForge collects only the minimum student and institutional data
            required to operate sprint simulations and verified placement portfolios.
          </p>
          <ul className="list-disc pl-5 text-xs space-y-2 text-[var(--ink)]">
            <li>
              <strong>Data Collected:</strong> Name, institutional email, GitHub
              username, assigned squad/role progression, and submitted sprint artifacts.
            </li>
            <li>
              <strong>Security:</strong> Passwords are hashed with cryptographic
              scrypt salts, sessions use HMAC-signed HTTP-only cookies, and
              database connections are encrypted via TLS.
            </li>
            <li>
              <strong>Access &amp; Deletion:</strong> Students and partner
              institutions may request portfolio export or account deletion at any
              time through their placement administrator.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
