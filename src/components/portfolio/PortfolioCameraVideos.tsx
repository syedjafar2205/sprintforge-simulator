"use client";

import React, { useEffect, useState } from "react";
import { Lightbulb, Video } from "lucide-react";
import type {
  CameraRubric,
  CameraVisibility,
  ConfidenceLevel,
  IdeaCardRecord,
  InterviewPersonaId,
  VideoFeedbackCounts,
} from "../../domain/camera-types";
import { FEEDBACK_CHIP_OPTIONS, INTERVIEW_PERSONAS } from "../../domain/camera-types";

interface PortfolioVideoItem {
  id: string;
  mode: string;
  confidenceLevel: ConfidenceLevel;
  personaId: InterviewPersonaId;
  domain: string;
  durationSeconds: number;
  visibility: CameraVisibility;
  isPinned: boolean;
  rubricJson: CameraRubric | null;
  transcript: string;
  ideaCard?: IdeaCardRecord | null;
  feedbackCounts?: VideoFeedbackCounts;
  playbackUrl: string | null;
  turns: Array<{
    turnNumber: number;
    questionText: string;
    answerText: string;
    timestampSec: number;
  }>;
}

export function PortfolioCameraVideos({ username }: { username: string }) {
  const [videos, setVideos] = useState<PortfolioVideoItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/portfolio/${encodeURIComponent(username)}/videos`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { videos?: PortfolioVideoItem[] } | null) => {
        if (!cancelled && Array.isArray(j?.videos)) {
          setVideos(j.videos);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!loaded || videos.length === 0) return null;

  return (
    <div className="space-y-3 pt-4 border-t border-[var(--line-soft)]">
      <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--ink-2)] flex items-center gap-1.5">
        <Video className="h-3.5 w-3.5 text-[var(--accent)]" />
        Pinned Camera Proof Interviews ({videos.length})
      </h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {videos.map((v) => {
          const persona = INTERVIEW_PERSONAS[v.personaId] ?? INTERVIEW_PERSONAS.arjun;
          return (
            <div
              key={v.id}
              className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)]/60 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--ink)] truncate">
                    {persona.name} · {v.domain.toUpperCase()}
                  </p>
                  <p className="text-[11px] text-[var(--ink-3)]">
                    {v.confidenceLevel === "camera_verified" ? "Verified One-Take" : "Practice"} · {v.durationSeconds}s
                  </p>
                </div>
                {v.rubricJson && (
                  <span className="inline-flex items-center rounded-full bg-[var(--accent)]/12 border border-[var(--accent)]/30 px-2 py-0.5 font-mono text-xs font-bold text-[var(--accent)] shrink-0">
                    {v.rubricJson.overall}/100
                  </span>
                )}
              </div>

              {v.playbackUrl && (
                <video
                  src={v.playbackUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full aspect-video rounded-lg border border-[var(--line-soft)] bg-[#0f1020]"
                />
              )}

              {v.ideaCard && (
                <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 space-y-1">
                  <p className="text-[11.5px] font-bold text-[var(--ink)] flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    {v.ideaCard.title}
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)] line-clamp-2">{v.ideaCard.problem}</p>
                  <p className="text-[11px] text-[var(--ink-2)] line-clamp-2">
                    <strong className="text-[var(--ink)]">Solution:</strong> {v.ideaCard.solution}
                  </p>
                  {v.ideaCard.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {v.ideaCard.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[var(--line-mid)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-2)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {v.rubricJson?.summary && (
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{v.rubricJson.summary}</p>
              )}

              {v.feedbackCounts &&
                FEEDBACK_CHIP_OPTIONS.some((c) => (v.feedbackCounts?.[c.id] ?? 0) > 0) && (
                  <div className="flex flex-wrap gap-1">
                    {FEEDBACK_CHIP_OPTIONS.map((chip) => {
                      const count = v.feedbackCounts?.[chip.id] ?? 0;
                      if (count === 0) return null;
                      return (
                        <span
                          key={chip.id}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-2)]"
                        >
                          {chip.label} <strong className="font-mono text-[var(--ink)]">{count}</strong>
                        </span>
                      );
                    })}
                  </div>
                )}

              {v.turns.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-[var(--line-soft)]">
                  {v.turns.slice(0, 3).map((t) => (
                    <p key={t.turnNumber} className="text-[11px] text-[var(--ink-2)] line-clamp-2">
                      <span className="font-bold text-[var(--ink)]">T{t.turnNumber}:</span>{" "}
                      {t.answerText || t.questionText}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
