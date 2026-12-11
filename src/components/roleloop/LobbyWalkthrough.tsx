"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Compass, Sparkles, X } from "lucide-react";

export interface WalkthroughStep {
  id: string;
  targetSelector: string;
  fallbackSelector?: string;
  badge: string;
  title: string;
  description: string;
  tip?: string;
}

export const LOBBY_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "open-workspace",
    targetSelector: '[data-tour="tour-open-workspace"]',
    badge: "1 · Main Coding Desk",
    title: "Open My Role Workspace",
    description:
      "Tap here whenever you are ready to solve today's 15-minute task, edit code in your browser, and run automated checks for your role.",
  },
  {
    id: "start-steps",
    targetSelector: '[data-tour="tour-start-steps"]',
    badge: "2 · Day 1 Path",
    title: "Follow 3 Short Steps (1 → 2 → 3)",
    description:
      "Start with Step 1 (3-min visual lesson), try 5-line beginner code in Step 2 (Coding Playground), then finish Step 3 (today's short project task).",
  },
  {
    id: "portfolio-pro",
    targetSelector: '[data-tour="tour-portfolio-pro"]',
    badge: "3 · End Goal & Pro",
    title: "Sample Portfolio & Pro Access",
    description:
      "Preview what your verified resume link looks like once Project 1 is done, or unlock Tracks 2–12 and all 100 company projects with Pro.",
  },
  {
    id: "daily-mission",
    targetSelector: '[data-tour="tour-daily-mission"]',
    badge: "4 · Daily Progress",
    title: "Your 5-Day Express Mission (D1–D5)",
    description:
      "Project 1 finishes in 5 short days (~15–20 mins/day). Track your D1 to D5 progress here and continue today's ticket with one click.",
  },
  {
    id: "daily-squad",
    targetSelector: '[data-tour="tour-daily-squad"]',
    fallbackSelector: '[data-tour="tour-squad-panel"]',
    badge: "5 · Team Practice",
    title: "14-Slot Daily Squad Room",
    description:
      'Tap "Auto-Join Best Room" to enter an active 14-seat squad immediately. AI teammates cover open seats so you can code right away without waiting.',
  },
  {
    id: "squad-tabs",
    targetSelector: '[data-tour="tour-squad-tabs"]',
    badge: "6 · Room Modes",
    title: "Open Rooms, College Code & Private",
    description:
      'Switch tabs to join public "Open Rooms", enter your teacher\'s "College Code" batch, or create an invite-only "Private" friend squad.',
  },
  {
    id: "sidebar-nav",
    targetSelector: 'aside [data-tour="tour-sidebar-nav"]',
    fallbackSelector: 'header button[aria-label="Open navigation"]',
    badge: "7 · Navigation Menu",
    title: "Sidebar & More Company Tools",
    description:
      'Use this sidebar anytime to move between Visual Learning Hub, Coding Playground, My Role Workspace, Verified Portfolio, or expand More Company Tools.',
  },
];

export const WORKSPACE_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "ws-roles",
    targetSelector: '[data-tour="ws-roles"]',
    badge: "1 · Switch Roles",
    title: "Explore All 14 Team Roles",
    description:
      "See which engineering role you are on today, or switch across all 14 company seats (Backend, Frontend, SQL, QA, Security, Product) once unlocked.",
  },
  {
    id: "ws-tabs",
    targetSelector: '[data-tour="ws-tabs"]',
    badge: "2 · Workspace Tabs",
    title: "Daily Work, Code Audit & Team",
    description:
      "Move between 1. Daily Work, 2. Code Audit & CI Gate, Standup, Squad Chat, and Mock Interview from this single top bar.",
  },
  {
    id: "ws-brief",
    targetSelector: '[data-tour="ws-brief"]',
    badge: "3 · Read Brief",
    title: "Understand Today's Short Task",
    description:
      'Read the short problem summary and steps here. Stuck on code structure or edge cases? Tap "Super Hint" anytime for a guided example.',
  },
  {
    id: "ws-editor",
    targetSelector: '[data-tour="ws-editor"]',
    badge: "4 · Write & Test",
    title: "Edit Code & Run Browser Checks",
    description:
      "Write or fix the starter code right inside your browser and run automated checks immediately — zero setup required.",
  },
  {
    id: "ws-submit",
    targetSelector: '[data-tour="ws-submit"]',
    fallbackSelector: '[data-tour="ws-editor"]',
    badge: "5 · Submit & Ship",
    title: "Submit Day Work & Earn Proof",
    description:
      "Click Submit Work when ready. Passing checks updates your 5-day track, notifies your 14-slot squad, and adds verified proof to your portfolio.",
  },
];

export const LEARN_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "learn-topics",
    targetSelector: '[data-tour="learn-topics"]',
    badge: "1 · Topics First",
    title: "Browse All Topics & Modules",
    description:
      "Start here! Tap Browse Topics to jump straight to any module or lesson inside your active track with your completion progress shown clearly.",
  },
  {
    id: "learn-selectors",
    targetSelector: '[data-tour="learn-selectors"]',
    badge: "2 · Switch Course",
    title: "Pick Tech Track, Module & Lesson",
    description:
      "Switch between 12 visual tracks (SQL DB free, plus Java, Python, System Design & Web with Pro) or step cleanly using Prev and Next.",
  },
  {
    id: "learn-canvas",
    targetSelector: '[data-tour="learn-canvas"]',
    badge: "3 · Visual Animation",
    title: "Watch Every Concept Come Alive",
    description:
      "Press Play or step through Step 1 -> Step 2 -> Step 3 on the left visual stage while reading the plain explanation on the right.",
  },
  {
    id: "learn-practice",
    targetSelector: '[data-tour="learn-practice"]',
    badge: "4 · Practice Code",
    title: "Jump Into Coding Playground",
    description:
      "Once a visual concept clicks, open Practice Coding to run your own live code inside the browser.",
  },
];

export const PLAYGROUND_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "pg-controls",
    targetSelector: '[data-tour="pg-controls"]',
    badge: "1 · Mode & Language",
    title: "Choose Consoles, Exams or Qs",
    description:
      "Switch between free Browser Code Consoles (Java, Python, JS/TS, SQL, HTML) and 40 Auto-Graded Coding Exams (or jump to Coding Arena for 360 challenges).",
  },
  {
    id: "pg-starters",
    targetSelector: '[data-tour="pg-starters"]',
    fallbackSelector: '[data-tour="pg-controls"]',
    badge: "2 · Instant Win",
    title: "Try First 5-Line Programs",
    description:
      "Tap any starter program button to load clean example code immediately, then tap Run Code to see instant output.",
  },
  {
    id: "pg-editor",
    targetSelector: '[data-tour="pg-editor"]',
    fallbackSelector: '[data-tour="pg-controls"]',
    badge: "3 · Write & Run",
    title: "Edit Code & Check Output",
    description:
      "Type or edit your code here, tap Run Code anytime, and save useful snippets to your personal library.",
  },
];

export const FLOW_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "flow-tabs",
    targetSelector: '[data-tour="flow-tabs"]',
    badge: "1 · View Modes",
    title: "14-Role Flow, All Roles & 10 Products",
    description:
      "Switch between the end-to-end 14-Role SDLC Flow diagram, detailed responsibilities for All 14 Roles, and the 10 Real Company Products.",
  },
  {
    id: "flow-content",
    targetSelector: '[data-tour="flow-content"]',
    badge: "2 · Inspect Role Output",
    title: "See How Every Team Seat Connects",
    description:
      "Click any role on the flow chart or list to inspect what deliverable it produces and jump directly to its daily task or visual guide.",
  },
];

export const TOOLS_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "tools-picker",
    targetSelector: '[data-tour="tools-picker"]',
    badge: "1 · Pick a Tool",
    title: "Recommended & All 7 Company Tools",
    description:
      "Switch between Sprint Board, PR Gate, UI Spec, Copy Studio, SQL Lab, API Sandbox, and Bug Monitor — or run the 1-click guided demo.",
  },
  {
    id: "tools-stage",
    targetSelector: '[data-tour="tools-stage"]',
    badge: "2 · Hands-On Lab",
    title: "Practice Realistic Team Workflows",
    description:
      "Test queries, approve PR diffs, inspect layouts, and check bug traces right here — your state saves automatically to your project.",
  },
];

export const PORTFOLIO_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "pf-actions",
    targetSelector: '[data-tour="pf-actions"]',
    badge: "1 · Resume Export",
    title: "Copy ATS Resume Bullets",
    description:
      "Copy ATS-ready resume bullets directly from the top of your verified portfolio anytime.",
  },
  {
    id: "pf-proof",
    targetSelector: '[data-tour="pf-proof"]',
    badge: "2 · Verified Proof",
    title: "Projects, Exam Scores & JD Matcher",
    description:
      "Recruiters inspect completed projects, anti-cheat metrics, and match your verified proof against real job descriptions below.",
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleElement(step: WalkthroughStep): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = [step.targetSelector, step.fallbackSelector].filter(
    (s): s is string => Boolean(s)
  );
  for (const selector of candidates) {
    const nodes = document.querySelectorAll<HTMLElement>(selector);
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
  }
  return null;
}

interface LobbyWalkthroughProps {
  open: boolean;
  steps?: WalkthroughStep[];
  dialogLabel?: string;
  onClose: (reason: "skip" | "complete") => void;
}

export function LobbyWalkthrough({
  open,
  steps = LOBBY_WALKTHROUGH_STEPS,
  dialogLabel = "RoleLoop Lobby Walkthrough",
  onClose,
}: LobbyWalkthroughProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: 1280,
    h: 800,
  });

  const currentStep = steps[stepIndex] ?? steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= steps.length - 1;

  const measureCurrentTarget = useCallback(() => {
    if (!open || !currentStep || typeof window === "undefined") return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = findVisibleElement(currentStep);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    const clampedLeft = Math.max(4, r.left - pad);
    const maxRight = Math.min(window.innerWidth - 4, r.right + pad);
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: clampedLeft,
      width: Math.max(24, maxRight - clampedLeft),
      height: Math.max(24, r.height + pad * 2),
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      setTargetRect(null);
      return;
    }
    const el = findVisibleElement(currentStep);
    if (el) {
      const r = el.getBoundingClientRect();
      const needsScroll =
        r.top < 68 || r.bottom > window.innerHeight - 140;
      if (needsScroll) {
        el.scrollIntoView({
          behavior: window.innerWidth < 640 ? "auto" : "smooth",
          block: "center",
        });
      }
    }
    measureCurrentTarget();
    let rafId = 0;
    const start = performance.now();
    const tick = () => {
      measureCurrentTarget();
      if (performance.now() - start < 900) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => measureCurrentTarget());
      if (el) ro.observe(el);
      ro.observe(document.body);
    }
    window.addEventListener("resize", measureCurrentTarget);
    window.addEventListener("scroll", measureCurrentTarget, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", measureCurrentTarget);
      window.removeEventListener("scroll", measureCurrentTarget, true);
    };
  }, [open, currentStep, measureCurrentTarget]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose("skip");
      } else if (e.key === "ArrowRight") {
        if (stepIndex < steps.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          onClose("complete");
        }
      } else if (e.key === "ArrowLeft" && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, stepIndex, steps.length, onClose]);

  const popoverStyle = useMemo<React.CSSProperties>(() => {
    const isMobile = viewport.w < 640;
    if (isMobile) {
      const targetInBottomHalf =
        targetRect && targetRect.top + targetRect.height / 2 > viewport.h * 0.48;
      return targetInBottomHalf
        ? {
            position: "fixed",
            left: "12px",
            right: "12px",
            top: "64px",
            zIndex: 96,
          }
        : {
            position: "fixed",
            left: "12px",
            right: "12px",
            bottom: "12px",
            zIndex: 96,
          };
    }

    const cardWidth = Math.min(390, viewport.w - 32);
    const estHeight = 235;
    if (!targetRect) {
      return {
        position: "fixed",
        width: `${cardWidth}px`,
        left: `${Math.max(16, (viewport.w - cardWidth) / 2)}px`,
        bottom: "24px",
        zIndex: 96,
      };
    }

    // Sidebar / tall narrow element on the left -> dock cleanly to its right
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    if (targetRect.width < 320 && targetRect.height > 260 && spaceRight >= cardWidth + 28) {
      return {
        position: "fixed",
        width: `${cardWidth}px`,
        left: `${targetRect.left + targetRect.width + 16}px`,
        top: `${Math.min(Math.max(72, targetRect.top + 16), Math.max(72, viewport.h - estHeight - 16))}px`,
        zIndex: 96,
      };
    }

    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top - 68;
    const clampedLeft = Math.min(
      Math.max(16, targetRect.left),
      Math.max(16, viewport.w - cardWidth - 16)
    );

    if (spaceBelow >= estHeight) {
      return {
        position: "fixed",
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        top: `${targetRect.top + targetRect.height + 14}px`,
        zIndex: 96,
      };
    }

    if (spaceAbove >= estHeight) {
      return {
        position: "fixed",
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        top: `${Math.max(68, targetRect.top - estHeight - 14)}px`,
        zIndex: 96,
      };
    }

    return {
      position: "fixed",
      width: `${cardWidth}px`,
      left: `${clampedLeft}px`,
      bottom: "20px",
      zIndex: 96,
    };
  }, [targetRect, viewport]);

  if (!open || !currentStep) return null;

  const tourContent = (
    <>
      {/* Visual Spotlight Cutout (pointer-events-none so highlighted option stays usable) */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="fixed print:hidden rounded-[10px] border-[3px] border-[var(--yellow)] pointer-events-none transition-[top,left,width,height] duration-150 ease-out"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            zIndex: 108,
            boxShadow:
              "0 0 0 9999px rgba(17, 17, 17, 0.56), 0 0 0 2px var(--ink)",
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed print:hidden inset-0 bg-black/50 pointer-events-none"
          style={{ zIndex: 108 }}
        />
      )}

      {/* Interactive Tour Explanation Card */}
      <div
        role="dialog"
        aria-modal="false"
        aria-label={dialogLabel}
        style={{ ...popoverStyle, zIndex: 110 }}
        className="print:hidden rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] p-4 shadow-[var(--sh-xl)] space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--yellow)] px-2 py-0.5 font-mono text-[10px] font-black text-[#111]">
              <Sparkles className="h-3 w-3" />
              {currentStep.badge}
            </span>
            <span className="font-mono text-[10.5px] font-bold text-[var(--ink-3)]">
              Step {stepIndex + 1} of {steps.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onClose("skip")}
              className="btn press !h-7 !px-2 text-[11px] font-extrabold text-[var(--ink-2)]"
            >
              Skip Tour
            </button>
            <button
              type="button"
              onClick={() => onClose("skip")}
              aria-label="Skip walkthrough"
              className="btn press !h-7 !w-7 !p-0 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-extrabold leading-snug text-[var(--ink)]">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-[13px] font-medium leading-relaxed text-[var(--ink-2)]">
            {currentStep.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
          {/* Clickable Step Progress Dots */}
          <div className="flex items-center gap-1.5" aria-label="Walkthrough progress">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to walkthrough step ${idx + 1}: ${s.title}`}
                className={`h-2 rounded-full border transition-all cursor-pointer ${
                  idx === stepIndex
                    ? "w-5 border-[var(--ink)] bg-[var(--accent)]"
                    : idx < stepIndex
                      ? "w-2 border-[var(--ink)] bg-[var(--acid)]"
                      : "w-2 border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="btn press !h-8 !px-2.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose("complete");
                } else {
                  setStepIndex((i) => Math.min(steps.length - 1, i + 1));
                }
              }}
              className="btn btn-primary press !h-8 !px-3 text-xs"
            >
              <span>{isLast ? "Done, Let's Start!" : "Next"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(tourContent, document.body)
    : tourContent;
}

export function LobbyTourButton({
  onClick,
  label = "Tour",
  ariaLabel = "Start interactive Lobby tour",
  className = "",
}: {
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`btn btn-tour-blink press !h-8 !px-2.5 text-xs font-black bg-[var(--yellow)] text-[#111] whitespace-nowrap relative ${className}`}
    >
      <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#dc2626] opacity-85" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#dc2626]" />
      </span>
      <Compass className="h-3.5 w-3.5 shrink-0 text-[#111]" />
      <span>{label}</span>
    </button>
  );
}
