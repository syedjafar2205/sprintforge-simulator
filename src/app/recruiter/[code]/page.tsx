import React from "react";
import Link from "next/link";
import { Card, Label } from "../../../components/jellykit/ui";
import { RecruiterShortlistClient } from "../../../components/recruiter/RecruiterShortlistClient";
import {
  getRecruiterShortlistByCode,
  hydrateStoreFromPostgres,
} from "../../../repositories/store";

export default async function RecruiterShortlistPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await hydrateStoreFromPostgres();
  const { code } = await params;
  const shortlist = getRecruiterShortlistByCode(code);

  if (!shortlist) {
    return (
      <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-3">
          <Label>404 · Campus Shortlist Not Found</Label>
          <h1 className="headline text-2xl">
            No active campus room found for &ldquo;{code}&rdquo;
          </h1>
          <Link href="/" className="btn btn-primary press inline-flex text-xs">
            Go to SprintForge Home
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <RecruiterShortlistClient
      institutionName={shortlist.institutionName}
      institutionCode={shortlist.institutionCode}
      city={shortlist.city}
      candidates={shortlist.candidates}
    />
  );
}
