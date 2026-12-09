"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, X } from "lucide-react";
import { extractMatchingTerms, PLAIN_ENGLISH_GLOSSARY } from "../../domain/plain-english";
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
  const [showHinglish, setShowHinglish] = useState(false);

  if (terms.length === 0) return null;

  return (
    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)]/25 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-[10px]">
          <HelpCircle className="h-3.5 w-3.5" />
          {heading}
        </Label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHinglish((v) => !v)}
            className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2 py-0.5 text-[10px] font-extrabold transition-colors ${
              showHinglish
                ? "bg-[var(--ink)] text-[var(--surface)]"
                : "bg-[var(--surface)] text-[var(--ink)]"
            }`}
          >
            {showHinglish ? "Hinglish Tip: ON" : "Simple Hinglish Tip"}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-[11px] font-extrabold underline text-[var(--ink)]"
          >
            {open ? "Hide Words" : `Show ${terms.length} Simple Words`}
          </button>
        </div>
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
              {showHinglish && t.hinglishMeaning && (
                <p className="text-[11px] font-bold text-[var(--ink)] bg-[var(--yellow)]/25 border-l-2 border-[var(--ink)] px-2 py-1 rounded-r-[var(--r-sm)]">
                  Hinglish: {t.hinglishMeaning}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const BEGINNER_CORE_WORD_IDS = ["sprint-role", "git-pr-ci", "api-route", "sql-index", "http-400"];

export function PlainEnglishHeaderButton({ className = "" }: { className?: string }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [showHinglish, setShowHinglish] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalOpen]);

  const coreEntries = useMemo(() => {
    const picked = BEGINNER_CORE_WORD_IDS.map((id) =>
      PLAIN_ENGLISH_GLOSSARY.find((item) => item.id === id)
    ).filter((x): x is NonNullable<typeof x> => Boolean(x));
    return picked.length > 0 ? picked : PLAIN_ENGLISH_GLOSSARY.slice(0, 5);
  }, []);

  const modalContent =
    modalOpen && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="What do these words mean?"
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-5"
        onClick={() => setModalOpen(false)}
      >
        <div
          className="w-full max-w-2xl max-h-[86dvh] overflow-y-auto rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-xl)] space-y-3.5 text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--line-soft)]">
            <div className="min-w-0">
              <Mark color="yellow" className="!text-[10px]">
                Plain-English Dictionary
              </Mark>
              <h2 className="headline text-base sm:text-xl mt-1 text-[var(--ink)]">
                Tech Words Explained With Everyday Examples
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowHinglish((v) => !v)}
                className={`rounded-[var(--r-sm)] border border-[var(--ink)] px-2.5 py-1 text-[11px] font-extrabold ${
                  showHinglish
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "bg-[var(--paper-2)] text-[var(--ink)]"
                }`}
              >
                {showHinglish ? "Hinglish Tip: ON" : "Simple Hinglish Tip"}
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn press !h-8 !w-8 !p-0 shrink-0"
                aria-label="Close simple words dictionary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {coreEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1.5"
              >
                <Mark color="yellow" className="!text-[10px]">
                  {entry.term}
                </Mark>
                <p className="font-bold text-[var(--ink)] leading-snug">
                  {entry.simpleMeaning}
                </p>
                <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                  <strong>Analogy:</strong> {entry.everydayExample}
                </p>
                {showHinglish && entry.hinglishMeaning && (
                  <p className="text-[11px] font-bold text-[var(--ink)] bg-[var(--yellow)]/30 border-l-2 border-[var(--ink)] px-2 py-1 rounded-r-[var(--r-sm)]">
                    Hinglish: {entry.hinglishMeaning}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`btn press !h-8 !px-2.5 text-xs whitespace-nowrap ${className}`}
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
        <span>What do these words mean?</span>
      </button>

      {modalContent && typeof document !== "undefined"
        ? createPortal(modalContent, document.body)
        : modalContent}
    </>
  );
}
