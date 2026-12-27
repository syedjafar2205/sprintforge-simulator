"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Flag,
  Lightbulb,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  FEEDBACK_CHIP_OPTIONS,
  type IdeaCardRecord,
  type VideoFeedbackChipType,
  type VideoFeedbackCounts,
} from "../../domain/camera-types";
import { AppShell } from "../../components/roleloop/AppShell";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import { Button, Card, Input, Label } from "../../components/roleloop/ui";

interface SpotlightItem {
  id: string;
  mode: string;
  confidenceLevel: string;
  domain: string;
  targetRole: string | null;
  durationSeconds: number;
  overallScore: number | null;
  summary: string;
  createdAt: string;
  playbackUrl: string | null;
  ideaCard: IdeaCardRecord | null;
  feedback: {
    counts: VideoFeedbackCounts;
    myChips: VideoFeedbackChipType[];
  };
  owner: {
    displayName: string;
    username: string;
    college: string;
  };
}

export default function SpotlightPage() {
  const [items, setItems] = useState<SpotlightItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadPage = useCallback(async (offset: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/spotlight?limit=8&offset=${offset}`, { cache: "no-store" });
      if (!res.ok) return;
      const j = (await res.json()) as {
        items?: SpotlightItem[];
        hasMore?: boolean;
      };
      if (Array.isArray(j.items)) {
        setItems((prev) => (append ? [...prev, ...j.items!] : j.items!));
      }
      setHasMore(Boolean(j.hasMore));
    } catch {
      setNotice("Could not load Campus Spotlight right now.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void loadPage(0, false);
  }, [loadPage]);

  async function toggleChip(itemId: string, chipType: VideoFeedbackChipType) {
    setBusyKey(`${itemId}:${chipType}`);
    setNotice(null);
    try {
      const res = await fetch(`/api/camera/${encodeURIComponent(itemId)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chipType }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        counts?: VideoFeedbackCounts;
        myChips?: VideoFeedbackChipType[];
        error?: string;
      };
      if (!res.ok || !j.counts) {
        setNotice(j.error ?? "Sign in as a student to send peer feedback.");
        return;
      }
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? { ...it, feedback: { counts: j.counts!, myChips: j.myChips ?? [] } }
            : it
        )
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function submitReport(itemId: string) {
    if (reportReason.trim().length < 5) {
      setNotice("Please write a short reason (5+ characters).");
      return;
    }
    setBusyKey(`report:${itemId}`);
    setNotice(null);
    try {
      const res = await fetch(`/api/camera/${encodeURIComponent(itemId)}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason.trim() }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNotice(j.error ?? "Could not submit report.");
        return;
      }
      setReportingId(null);
      setReportReason("");
      setNotice("Report sent to moderation queue. Thank you for keeping Spotlight graduate-focused.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <AppShell groupName="Campus Spotlight" phaseNumber={1} sprintNumber={1}>
      <div className="max-w-3xl mx-auto px-3 sm:px-6 pt-5 pb-24 sm:py-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
                <Sparkles className="h-3 w-3" />
                Graduate Spotlight
              </span>
              <Label className="!text-[11px]">Pinned Public Proof</Label>
            </div>
            <h1 className="headline text-xl sm:text-2xl text-[var(--ink)]">
              Verified Pitches &amp; Interview Clips
            </h1>
          </div>
          <Link
            href="/interviews"
            className="btn press !h-9 text-xs inline-flex items-center gap-1.5 no-underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Interview Studio
          </Link>
        </div>

        {notice && (
          <Card className="p-3 bg-[var(--yellow)]/25 border border-[var(--ink)]/25 text-xs font-semibold text-[var(--ink)]">
            {notice}
          </Card>
        )}

        {loading ? (
          <Card className="p-8 bg-[var(--surface)] border border-[var(--line-mid)] flex items-center justify-center gap-2 text-xs text-[var(--ink-2)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            Loading Spotlight clips...
          </Card>
        ) : items.length === 0 ? (
          <Card className="p-8 bg-[var(--surface)] border border-[var(--line-mid)] text-center space-y-2.5">
            <HairlineFigure
              name="riffle"
              size="md"
              label="Interactive card tray representing empty Campus Spotlight feed"
            />
            <p className="text-sm font-bold text-[var(--ink)]">No public clips pinned yet</p>
            <p className="text-xs text-[var(--ink-2)]">
              Record a Verified Live Interview or pitch, attach an Idea Card, pin it, and switch visibility to Public to appear here.
            </p>
          </Card>
        ) : (
          <div className="space-y-4 snap-y snap-mandatory">
            {items.map((item) => (
              <Card
                key={item.id}
                className="snap-start p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--ink)] truncate">
                      {item.owner.displayName}{" "}
                      <span className="font-mono text-[11px] font-medium text-[var(--ink-3)]">
                        @{item.owner.username}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-3)]">
                      {item.owner.college} · {item.targetRole || item.domain.toUpperCase()} · {item.durationSeconds}s
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.overallScore !== null && (
                      <span className="font-mono text-xs font-black rounded-full border border-[var(--ink)] bg-[var(--yellow)] text-[#16182e] px-2.5 py-0.5">
                        {item.overallScore}/100
                      </span>
                    )}
                    <Link
                      href={`/portfolio/${encodeURIComponent(item.owner.username)}`}
                      className="btn press !h-8 !px-2.5 text-[11px] inline-flex items-center gap-1 no-underline"
                    >
                      Portfolio <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                {item.playbackUrl && (
                  <video
                    src={item.playbackUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full aspect-video rounded-xl border border-[var(--line-mid)] bg-[#0f1020]"
                  />
                )}

                {item.ideaCard && (
                  <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)]/70 p-3 space-y-1">
                    <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {item.ideaCard.title}
                    </p>
                    <p className="text-xs text-[var(--ink-2)]">{item.ideaCard.problem}</p>
                    <p className="text-xs text-[var(--ink-2)]">
                      <strong className="text-[var(--ink)]">Solution:</strong> {item.ideaCard.solution}
                    </p>
                    {item.ideaCard.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.ideaCard.tags.map((tag) => (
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

                {item.summary && (
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.summary}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <div className="flex flex-wrap gap-1.5">
                    {FEEDBACK_CHIP_OPTIONS.map((chip) => {
                      const active = item.feedback.myChips.includes(chip.id);
                      const count = item.feedback.counts[chip.id] ?? 0;
                      const isBusy = busyKey === `${item.id}:${chip.id}`;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() => void toggleChip(item.id, chip.id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--accent)]"
                          }`}
                        >
                          {chip.label}
                          <span className="font-mono text-[10.5px] tabular-nums opacity-85">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setReportingId((cur) => (cur === item.id ? null : item.id));
                      setReportReason("");
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Flag className="h-3 w-3" /> Report
                  </button>
                </div>

                {reportingId === item.id && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <Input
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Briefly describe the issue (spam, off-topic, etc.)"
                      className="text-base sm:text-xs flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyKey === `report:${item.id}`}
                      onClick={() => void submitReport(item.id)}
                      className="!h-9 text-xs shrink-0"
                    >
                      Submit Report
                    </Button>
                  </div>
                )}
              </Card>
            ))}

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={loadingMore}
                  onClick={() => void loadPage(items.length, true)}
                  className="!h-9 text-xs"
                >
                  {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Load More Clips
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
