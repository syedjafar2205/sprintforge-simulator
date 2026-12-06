"use client";

import React, { useMemo, useState } from "react";
import { HelpCircle } from "lucide-react";
import { extractMatchingTerms } from "../../domain/plain-english";
import { Label, Mark } from "./ui";

interface PlainEnglishDictionaryProps {
  sourceText: string;
  heading?: string;
}

export function PlainEnglishDictionary({
  sourceText,
  heading = "Simple Words Guide (Tech Terms Made Easy)",
}: PlainEnglishDictionaryProps) {
  const terms = useMemo(() => extractMatchingTerms(sourceText, 4), [sourceText]);
  const [open, setOpen] = useState(true);

  if (terms.length === 0) return null;

  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)]/25 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[10px]">
          <HelpCircle className="h-3.5 w-3.5" />
          {heading}
        </Label>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-[11px] font-extrabold underline text-[var(--ink)]"
        >
          {open ? "Hide Words" : `Show ${terms.length} Simple Words`}
        </button>
      </div>
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {terms.map((t) => (
            <div
              key={t.id}
              className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] p-2.5 space-y-1 min-w-0"
            >
              <Mark color="yellow" className="text-[10px]">
                {t.term}
              </Mark>
              <p className="font-semibold text-[var(--ink)] leading-snug">
                {t.simpleMeaning}
              </p>
              <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                <strong>Everyday example:</strong> {t.everydayExample}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
