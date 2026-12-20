import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Label } from "../../../components/roleloop/ui";
import { RecruiterShortlistClient } from "../../../components/recruiter/RecruiterShortlistClient";
import {
  getRecruiterShortlistByCode,
  hydrateInstitutionFromPostgres,
} from "../../../repositories/store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = decodeURIComponent(code || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "Campus";
  return {
    title: `${cleanCode} Recruiter Shortlist | RoleLoop`,
    description: `Rank verified RoleLoop campus cohort candidates from ${cleanCode} by completed sprint tasks, coding proofs, and job description match.`,
  };
}

export default async function RecruiterShortlistPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  await hydrateInstitutionFromPostgres(code);
  const shortlist = getRecruiterShortlistByCode(code);

  if (!shortlist) {
    return (
      <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-3">
          <Label>404 · Campus Shortlist Not Found</Label>
          <h1 className="headline text-2xl">
            No active campus room found for &ldquo;{code}&rdquo;
          </h1>
          <Link href="/" className="btn btn-primary press inline-flex text-xs">
            Go to RoleLoop Home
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
      liveRoomsSummary={shortlist.liveRoomsSummary}
    />
  );
}
