"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";
import {
  parseSmartQuery,
  removeSmartSpan,
  SMART_CHIP_KINDS,
  type SmartChip,
} from "../../lib/smart-search";

function getChipTone(chip: SmartChip): string {
  if (chip.negated) return "#e11d48";
  return SMART_CHIP_KINDS[chip.type]?.lightTone ?? "#4f46e5";
}

export interface SmartSearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  ghost?: string;
  className?: string;
  inputClassName?: string;
  explain?: boolean;
  onChipRemove?: (chip: SmartChip) => void;
}

interface TipState {
  start: number;
  x: number;
  y: number;
  below: boolean;
}

/**
 * Smart text input adapted from smart-search-bar.zip: recognized RoleLoop
 * tracks, tools, topics, levels & negations highlight inline behind a
 * transparent input without ever leaving the field.
 */
export const SmartSearchInput = forwardRef<HTMLInputElement, SmartSearchInputProps>(
  function SmartSearchInput(
    {
      value,
      onValueChange,
      ghost = "",
      className = "",
      inputClassName = "",
      explain = true,
      onChipRemove,
      ...rest
    },
    forwarded
  ) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const mirrorRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(forwarded, () => inputRef.current!, []);

    const chips = useMemo(() => parseSmartQuery(value).chips, [value]);
    const [tip, setTip] = useState<TipState | null>(null);
    const hideTimer = useRef<number>(0);

    const segments = useMemo(() => {
      const out: Array<{ text: string; chip?: SmartChip }> = [];
      let idx = 0;
      const sorted = [...chips].sort((a, b) => a.start - b.start);
      for (const c of sorted) {
        const start = c.negated && value[c.start - 1] === "-" ? c.start - 1 : c.start;
        if (start > idx) out.push({ text: value.slice(idx, start) });
        out.push({ text: value.slice(start, c.end), chip: c });
        idx = c.end;
      }
      if (idx < value.length) out.push({ text: value.slice(idx) });
      return out;
    }, [chips, value]);

    const syncScroll = () => {
      if (mirrorRef.current && inputRef.current) {
        mirrorRef.current.scrollLeft = inputRef.current.scrollLeft;
      }
    };

    useLayoutEffect(syncScroll, [value]);
    useEffect(() => () => window.clearTimeout(hideTimer.current), []);

    const wordUnder = (x: number, y: number): HTMLElement | null => {
      const box = inputRef.current?.getBoundingClientRect();
      if (!box || x < box.left || x > box.right) return null;
      const els = mirrorRef.current?.querySelectorAll<HTMLElement>("[data-chip]") ?? [];
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 5 && y <= r.bottom + 5) {
          return el;
        }
      }
      return null;
    };

    const showTip = (el: HTMLElement) => {
      window.clearTimeout(hideTimer.current);
      const w = wrapRef.current?.getBoundingClientRect();
      if (!w) return;
      const r = el.getBoundingClientRect();
      const below = r.top < 56;
      const x = Math.min(Math.max(48, w.width - 48), Math.max(48, r.left + r.width / 2 - w.left));
      setTip({
        start: Number(el.dataset.chip),
        x,
        y: below ? r.bottom - w.top + 8 : r.top - w.top - 8,
        below,
      });
    };

    const hideTip = (delay = 160) => {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => setTip(null), delay);
    };

    const tipChip = tip ? chips.find((c) => c.start === tip.start) : undefined;
    const sharedClass = `whitespace-pre font-[inherit] text-[length:inherit] tracking-[inherit] ${inputClassName}`;

    return (
      <div ref={wrapRef} className={`relative min-w-0 ${className}`}>
        <div
          ref={mirrorRef}
          aria-hidden="true"
          className={`${sharedClass} pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[var(--ink)]`}
        >
          <span className="whitespace-pre">
            {segments.map((seg, i) =>
              seg.chip ? (
                <span
                  key={i}
                  data-chip={seg.chip.start}
                  data-hover={tipChip && tipChip.start === seg.chip.start ? "true" : undefined}
                  data-negated={seg.chip.negated ? "true" : undefined}
                  className="q-chip"
                  style={{ "--chip": getChipTone(seg.chip) } as React.CSSProperties}
                >
                  {seg.text}
                </span>
              ) : (
                <span key={i}>{seg.text}</span>
              )
            )}
            {ghost && <span className="text-[var(--ink-4)] opacity-75">{ghost}</span>}
          </span>
        </div>

        <input
          ref={inputRef}
          value={value}
          onChange={(e) => {
            setTip(null);
            onValueChange(e.target.value);
          }}
          onScroll={() => {
            syncScroll();
            setTip(null);
          }}
          onSelect={syncScroll}
          onMouseMove={
            explain
              ? (e) => {
                  const el = wordUnder(e.clientX, e.clientY);
                  if (el) {
                    if (Number(el.dataset.chip) !== tip?.start || !tipChip) showTip(el);
                    else window.clearTimeout(hideTimer.current);
                  } else if (tip) hideTip();
                }
              : undefined
          }
          onMouseLeave={explain ? () => tip && hideTip() : undefined}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          className={`${sharedClass} relative w-full bg-transparent text-transparent caret-[var(--ink)] placeholder:text-[var(--ink-4)] outline-none focus-visible:outline-none`}
          {...rest}
        />

        {explain && tip && tipChip && (
          <div
            role="tooltip"
            style={
              {
                "--chip": getChipTone(tipChip),
                left: tip.x,
                top: tip.y,
                transform: tip.below ? "translateX(-50%)" : "translate(-50%, -100%)",
              } as React.CSSProperties
            }
            onMouseEnter={() => window.clearTimeout(hideTimer.current)}
            onMouseLeave={() => hideTip()}
            onMouseDown={(e) => e.preventDefault()}
            className="q-tip absolute z-30 flex h-8 items-center gap-2 rounded-full border border-[var(--line-mid)] bg-[var(--surface)] pl-3 pr-1 text-xs font-semibold whitespace-nowrap shadow-[var(--sh-lg)]"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: getChipTone(tipChip) }}
            />
            <span className="text-[11px] font-bold opacity-80" style={{ color: getChipTone(tipChip) }}>
              {tipChip.negated ? "Without" : SMART_CHIP_KINDS[tipChip.type]?.name}
            </span>
            <span className="text-[var(--ink)]">{tipChip.label}</span>
            <button
              type="button"
              aria-label={`Remove ${tipChip.label}`}
              onClick={() => {
                setTip(null);
                if (onChipRemove) onChipRemove(tipChip);
                else onValueChange(removeSmartSpan(value, tipChip.start, tipChip.end));
              }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    );
  }
);
