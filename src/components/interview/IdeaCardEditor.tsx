"use client";

import React, { useState } from "react";
import { CheckCircle2, Lightbulb, Loader2, Save } from "lucide-react";
import type { IdeaCardRecord } from "../../domain/camera-types";
import { Button, Card, Input, Label } from "../roleloop/ui";

export function IdeaCardEditor({
  submissionId,
  initialIdeaCard,
  onSaved,
}: {
  submissionId: string;
  initialIdeaCard?: IdeaCardRecord | null;
  onSaved?: (card: IdeaCardRecord) => void;
}) {
  const [title, setTitle] = useState(initialIdeaCard?.title ?? "");
  const [problem, setProblem] = useState(initialIdeaCard?.problem ?? "");
  const [solution, setSolution] = useState(initialIdeaCard?.solution ?? "");
  const [architectureNote, setArchitectureNote] = useState(initialIdeaCard?.architectureNote ?? "");
  const [targetImpact, setTargetImpact] = useState(initialIdeaCard?.targetImpact ?? "");
  const [tagsRaw, setTagsRaw] = useState((initialIdeaCard?.tags ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);
    try {
      const res = await fetch(`/api/camera/${encodeURIComponent(submissionId)}/idea-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          problem,
          solution,
          architectureNote,
          targetImpact,
          tags,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ideaCard?: IdeaCardRecord;
        error?: string;
      };
      if (!res.ok || !json.ideaCard) {
        setError(json.error ?? "Could not save Idea Card.");
        return;
      }
      setSaved(true);
      onSaved?.(json.ideaCard);
    } catch {
      setError("Network error saving Idea Card.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--line-mid)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--yellow)] border border-[var(--ink)] text-[#16182e] shrink-0">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div>
            <Label className="!text-[11px]">Project &amp; Original Idea Card</Label>
            <p className="text-[11px] text-[var(--ink-3)]">
              Shown with your pinned clip on Portfolio, Recruiter Reels &amp; Spotlight (counts toward 20% Pitch merit).
            </p>
          </div>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-600/30 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Saved
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Project / Idea Title *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Campus Mess Queue Predictor"
              required
              minLength={3}
              maxLength={90}
              className="text-base sm:text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Tags (comma-separated)</label>
            <Input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Java, PostgreSQL, React, Redis"
              maxLength={120}
              className="text-base sm:text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Problem *</label>
            <textarea
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              rows={2}
              required
              minLength={10}
              maxLength={500}
              placeholder="What real problem does this solve?"
              className="w-full rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--field)] px-3 py-2 text-base sm:text-xs text-[var(--ink)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Solution *</label>
            <textarea
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              rows={2}
              required
              minLength={10}
              maxLength={600}
              placeholder="How did you build or design it?"
              className="w-full rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--field)] px-3 py-2 text-base sm:text-xs text-[var(--ink)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Architecture Note (optional)</label>
            <Input
              value={architectureNote}
              onChange={(e) => setArchitectureNote(e.target.value)}
              placeholder="REST API + Redis cache + Postgres index"
              maxLength={400}
              className="text-base sm:text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--ink-2)]">Target Impact (optional)</label>
            <Input
              value={targetImpact}
              onChange={(e) => setTargetImpact(e.target.value)}
              placeholder="Cuts peak wait time by 35% for 600 students"
              maxLength={240}
              className="text-base sm:text-xs"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-bold text-[var(--danger)]">
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="primary" disabled={saving} className="!h-9 text-xs">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {initialIdeaCard ? "Update Idea Card" : "Save Idea Card"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
