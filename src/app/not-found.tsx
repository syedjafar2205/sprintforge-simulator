import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RoleLoopBrand } from "../components/roleloop/RoleLoopLogo";
import { HairlineFigure } from "../components/ui/HairlineFigure";
import { Card, Label } from "../components/roleloop/ui";

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center no-underline">
          <RoleLoopBrand size={38} />
        </Link>
      </div>
      <Card className="w-full max-w-md p-6 sm:p-8 bg-[var(--surface)] text-center flex flex-col items-center gap-4">
        <HairlineFigure name="query" size="sm" label="Isometric question mark figure for missing route" />
        <div className="space-y-1.5">
          <Label>404 · Page Not Found</Label>
          <h1 className="headline text-2xl text-[var(--ink)]">
            This route isn&apos;t in the sprint
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)]">
            The page you opened may have moved or doesn&apos;t exist. Jump back to your RoleLoop home screen.
          </p>
        </div>
        <div className="flex flex-col items-center gap-2.5 w-full">
          <Link href="/" className="btn btn-primary press inline-flex items-center gap-1.5 text-xs no-underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to RoleLoop Home
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link href="/learn" className="btn press text-xs no-underline">
              Explore Visual Hub
            </Link>
            <Link href="/help" className="btn press text-xs no-underline">
              Help Center
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
