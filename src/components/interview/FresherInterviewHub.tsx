"use client";

import React from "react";
import Link from "next/link";
import { Radio } from "lucide-react";
import { TalkingCameraInterviewer } from "./TalkingCameraInterviewer";

export function FresherInterviewHub() {
  return (
    <div className="space-y-4">
      <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2.5 bg-[var(--surface)] border-b border-[var(--line-soft)] flex items-center justify-between gap-2.5">
        <h1 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2 truncate">
          <Radio className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <span>Live Interview</span>
        </h1>
        <Link href="/qualifier" className="hidden md:inline-flex btn press !h-8 !px-2.5 text-xs no-underline">
          Qualifier Test &rarr;
        </Link>
      </div>

      <TalkingCameraInterviewer />
    </div>
  );
}
