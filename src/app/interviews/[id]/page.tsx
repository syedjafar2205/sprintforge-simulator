"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import type {
  FixItCard,
  IdeaCardRecord,
  InterviewTurnRecord,
  VideoSubmissionRecord,
} from "../../../domain/camera-types";
import { AppShell } from "../../../components/roleloop/AppShell";
import { Card } from "../../../components/roleloop/ui";
import { CameraReplayScorecard } from "../../../components/interview/CameraReplayScorecard";

const RETRY_CARD_STORAGE_KEY = "roleloop_camera_retry_card_v1";

export default function InterviewDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<VideoSubmissionRecord | null>(null);
  const [studentName, setStudentName] = useState<string | null>(null);
  const [sessionNumber, setSessionNumber] = useState<number | null>(null);
  const [turns, setTurns] = useState<InterviewTurnRecord[]>([]);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [ideaCard, setIdeaCard] = useState<IdeaCardRecord | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/camera/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          submission?: VideoSubmissionRecord;
          studentName?: string | null;
          sessionNumber?: number | null;
          turns?: InterviewTurnRecord[];
          playbackUrl?: string | null;
          ideaCard?: IdeaCardRecord | null;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !json.submission) {
          setError(json.error ?? "Could not load this interview report.");
          setSubmission(null);
          return;
        }
        setSubmission(json.submission);
        setStudentName(json.studentName ?? null);
        setSessionNumber(json.sessionNumber ?? null);
        setTurns(Array.isArray(json.turns) ? json.turns : []);
        setPlaybackUrl(json.playbackUrl ?? null);
        setIdeaCard(json.ideaCard ?? null);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error loading interview report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  function handleRetryQuestion(card: FixItCard) {
    try {
      sessionStorage.setItem(
        RETRY_CARD_STORAGE_KEY,
        JSON.stringify({
          card,
          personaId: submission?.personaId ?? "arjun",
        })
      );
    } catch {
      // ignore storage errors
    }
    router.push("/interviews");
  }

  return (
    <AppShell groupName="Interview Report" phaseNumber={1} sprintNumber={1}>
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/interviews"
            className="btn press !h-9 text-xs inline-flex items-center gap-1.5 no-underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All Interviews
          </Link>
        </div>

        {loading && (
          <Card className="p-8 bg-[var(--surface)] border border-[var(--line-mid)] flex items-center justify-center gap-2 text-sm text-[var(--ink-2)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            Loading full interview report...
          </Card>
        )}

        {!loading && error && (
          <Card className="p-6 bg-[var(--surface)] border border-[var(--line-mid)] space-y-2 text-center">
            <p className="text-sm font-bold text-[var(--danger)]">{error}</p>
            <p className="text-xs text-[var(--ink-3)]">
              Private recordings can only be opened by the student who recorded them.
            </p>
            <div className="pt-2">
              <Link href="/interviews" className="btn btn-primary !h-9 text-xs inline-flex items-center no-underline">
                Return to Live Interview
              </Link>
            </div>
          </Card>
        )}

        {!loading && !error && submission && (
          <CameraReplayScorecard
            submission={submission}
            studentName={studentName}
            sessionNumber={sessionNumber}
            turns={turns}
            playbackUrl={playbackUrl}
            initialIdeaCard={ideaCard}
            isOwner
            expanded
            onUpdated={(updated) => setSubmission(updated)}
            onDeleted={() => router.push("/interviews")}
            onRetryQuestion={handleRetryQuestion}
          />
        )}
      </div>
    </AppShell>
  );
}
