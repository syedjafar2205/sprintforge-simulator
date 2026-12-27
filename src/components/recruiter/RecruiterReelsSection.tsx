"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, Lightbulb, Video } from "lucide-react";
import {
  FEEDBACK_CHIP_OPTIONS,
  type IdeaCardRecord,
  type VideoFeedbackCounts,
} from "../../domain/camera-types";
import { Button, Card, Label, Mark } from "../roleloop/ui";

interface ReelItem {
  id: string;
  mode: string;
  confidenceLevel: string;
  domain: string;
  targetRole: string | null;
  durationSeconds: number;
  visibility: string;
  overallScore: number | null;
  summary: string;
  playbackUrl: string | null;
  ideaCard: IdeaCardRecord | null;
  feedbackCounts: VideoFeedbackCounts;
  candidate: {
    name: string;
    username: string;
    roleName: string;
    graduationYear: number;
  };
}

export function RecruiterReelsSection({
  institutionCode,
  stageMode = false,
}: {
  institutionCode: string;
  stageMode?: boolean;
}) {
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/recruiter/${encodeURIComponent(institutionCode)}/reels`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { reels?: ReelItem[] } | null) => {
        if (!active) return;
        if (Array.isArray(j?.reels)) setReels(j.reels);
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [institutionCode]);

  if (!loaded || reels.length === 0) return null;

  const current = reels[Math.min(activeIdx, reels.length - 1)]!;

  return (
    <Card
      variant={stageMode ? "accent" : "default"}
      accentColor={stageMode ? "yellow" : undefined}
      className="p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-[var(--accent)]" />
          <Label className="!text-[11px]">
            Verified Candidate Reels ({activeIdx + 1}/{reels.length})
          </Label>
          {stageMode && <Mark color="acid" className="!text-[10px]">Auditorium Reel</Mark>}
        </div>
        {reels.length > 1 && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              className="!h-8 !px-2.5 text-xs"
              onClick={() => setActiveIdx((i) => (i - 1 + reels.length) % reels.length)}
              aria-label="Previous candidate reel"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              className="!h-8 !px-2.5 text-xs"
              onClick={() => setActiveIdx((i) => (i + 1) % reels.length)}
              aria-label="Next candidate reel"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6">
          {current.playbackUrl ? (
            <video
              key={current.id}
              src={current.playbackUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full aspect-video rounded-xl border border-[var(--line-mid)] bg-[#0f1020]"
            />
          ) : (
            <div className="w-full aspect-video rounded-xl border border-dashed border-[var(--line-mid)] bg-[var(--paper-2)] flex items-center justify-center p-4 text-center text-xs text-[var(--ink-3)]">
              Video preview unavailable (transcript &amp; score verified).
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="headline text-base sm:text-lg text-[var(--ink)] truncate">
                {current.candidate.name}
              </p>
              <p className="text-xs text-[var(--ink-2)]">
                @{current.candidate.username} · {current.candidate.roleName} · {current.durationSeconds}s
              </p>
            </div>
            {current.overallScore !== null && (
              <span className="font-mono text-sm font-black rounded-full border border-[var(--ink)] bg-[var(--yellow)] text-[#16182e] px-2.5 py-0.5 shrink-0">
                {current.overallScore}/100
              </span>
            )}
          </div>

          {current.ideaCard && (
            <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-1">
              <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                {current.ideaCard.title}
              </p>
              <p className="text-[11.5px] text-[var(--ink-2)] line-clamp-2">
                {current.ideaCard.problem}
              </p>
              <p className="text-[11.5px] text-[var(--ink-2)] line-clamp-2">
                <strong className="text-[var(--ink)]">Fix:</strong> {current.ideaCard.solution}
              </p>
              {current.ideaCard.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {current.ideaCard.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-2)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {current.summary && (
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">{current.summary}</p>
          )}

          <div className="flex flex-wrap gap-1.5">
            {FEEDBACK_CHIP_OPTIONS.map((chip) => {
              const count = current.feedbackCounts?.[chip.id] ?? 0;
              if (count === 0) return null;
              return (
                <span
                  key={chip.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-2)]"
                >
                  {chip.label} <strong className="font-mono text-[var(--ink)]">{count}</strong>
                </span>
              );
            })}
          </div>

          <Link
            href={`/portfolio/${encodeURIComponent(current.candidate.username)}?view=institute`}
            className="btn press !h-8 text-xs inline-flex items-center gap-1.5 no-underline"
          >
            Open Verified Portfolio
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
