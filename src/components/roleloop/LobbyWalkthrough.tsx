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
    badge: "1 · Project → Role → Workspace",
    title: "Enroll in Your Project & Role First",
    description:
      "Follow the 3-step launch path: pick a real company project, select your starting engineering seat, and open your Role Workspace to start Day 1.",
  },
  {
    id: "start-steps",
    targetSelector: '[data-tour="tour-start-steps"]',
    fallbackSelector: '[data-tour="tour-daily-mission"]',
    badge: "2 · 15-Min Checklist",
    title: "Today's 3-Step Checklist (1 → 2 → 3)",
    description:
      "Do 1 short Visual Lesson, 1 Arena coding problem, and 1 Sprint Ticket per day — structured cleanly so beginners never feel overwhelmed.",
  },
  {
    id: "portfolio-pro",
    targetSelector: '[data-tour="tour-portfolio-pro"]',
    badge: "3 · Verified Proof",
    title: "Verified Portfolio & Sample Resume",
    description:
      "Preview your verified public link and 1-page A4 ATS Resume Studio right here — proof cards and certificates unlock automatically as you complete tasks.",
  },
  {
    id: "daily-mission",
    targetSelector: '[data-tour="tour-daily-mission"]',
    badge: "4 · Daily Progress",
    title: "Your 5-Day Express Mission (D1–D5)",
    description:
      "Each project finishes in 5 short days (~15–20 mins/day). Track D1 to D5 progress here and jump straight into today's engineering ticket.",
  },
  {
    id: "daily-squad",
    targetSelector: '[data-tour="tour-daily-squad"]',
    fallbackSelector: '[data-tour="tour-squad-panel"]',
    badge: "5 · Team Practice",
    title: "14-Slot Daily Squad Room",
    description:
      'Tap "Pick My Seat" inside any open room to join a 14-seat company squad immediately, with AI teammates covering open roles.',
  },
  {
    id: "squad-tabs",
    targetSelector: '[data-tour="tour-squad-tabs"]',
    badge: "6 · Room Modes",
    title: "Open Rooms, College Code & Private",
    description:
      'Switch tabs to join public "Open Rooms", enter your teacher\'s "College Code" batch, or create a shareable "Private" friend squad.',
  },
  {
    id: "sidebar-nav",
    targetSelector: 'aside [data-tour="tour-sidebar-nav"]',
    fallbackSelector: 'header button[aria-label="Open navigation"]',
    badge: "7 · Navigation Menu",
    title: "Sidebar & More Company Tools",
    description:
      'Move effortlessly across Visual Learning Hub, AI & Agentic AI, Coding Arena, Playground, My Role Workspace, Qualifier Test, and Verified Portfolio.',
  },
];

export const WORKSPACE_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "ws-roles",
    targetSelector: '[data-tour="ws-roles"]',
    badge: "1 · Switch Roles",
    title: "Explore All 14 Team Roles",
    description:
      "See your active engineering seat today, or explore across all 14 IT delivery roles (Backend, Frontend, SQL, QA, AppSec, Product) as you progress.",
  },
  {
    id: "ws-tabs",
    targetSelector: '[data-tour="ws-tabs"]',
    badge: "2 · Workspace Tabs",
    title: "Daily Work, Code Audit & Team",
    description:
      "Switch smoothly between 1. Daily Work, 2. Code Audit & CI Gate, Standup, Squad Chat, and Mock Interview from the sticky top bar.",
  },
  {
    id: "ws-brief",
    targetSelector: '[data-tour="ws-brief"]',
    badge: "3 · Real IT Task Guide",
    title: "Step-by-Step Problem Breakdown",
    description:
      'Every task explains the exact problem, sample input/output, and checklist clearly. Stuck? Tap "Super Hint" or Ask Help for free AI guidance.',
  },
  {
    id: "ws-editor",
    targetSelector: '[data-tour="ws-editor"]',
    badge: "4 · Mobile & Desktop Editor",
    title: "Write & Test Code in Your Browser",
    description:
      "Edit code right inside your browser (with quick symbol keys on mobile) and run deterministic unit tests immediately — zero setup required.",
  },
  {
    id: "ws-submit",
    targetSelector: '[data-tour="ws-submit"]',
    fallbackSelector: '[data-tour="ws-editor"]',
    badge: "5 · Submit & Unlock Proof",
    title: "Ship Day Work & Build Proof",
    description:
      "Click Submit Work when checks pass. Completed deliverables update your 5-day track and feed directly into your A4 ATS Resume & Proof Card.",
  },
];

export const LEARN_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "learn-topics",
    targetSelector: '[data-tour="learn-topics"]',
    badge: "1 · All 470+ Lessons",
    title: "Browse Topics & Zero-Basics Guide",
    description:
      "Tap Browse Topics to jump directly to any module or lesson, or open the Zero-Experience Guide if you are starting programming from day one.",
  },
  {
    id: "learn-selectors",
    targetSelector: '[data-tour="learn-selectors"]',
    badge: "2 · Sticky Switcher",
    title: "Pick Tech Track, Module & Lesson",
    description:
      "This interactive bar stays handy as you scroll so you can switch across SQL, Python, Java, System Design, Web & Core CS anytime.",
  },
  {
    id: "learn-canvas",
    targetSelector: '[data-tour="learn-canvas"]',
    badge: "3 · Interactive Diagrams",
    title: "Step Through Live Visuals & Examples",
    description:
      "Your left visual stage stays pinned beside the right explanation! Watch code execute step-by-step with plain symbol translations and live examples.",
  },
  {
    id: "learn-practice",
    targetSelector: '[data-tour="learn-practice"]',
    badge: "4 · Run It Live",
    title: "Practice Directly in Coding Playground",
    description:
      "Carry the active lesson's code straight into Practice Coding to tweak inputs and run it yourself inside the browser.",
  },
];

export const PLAYGROUND_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "pg-controls",
    targetSelector: '[data-tour="pg-controls"]',
    badge: "1 · Mode & Language",
    title: "Free Consoles & Timed Coding Exams",
    description:
      "This sticky control bar lets you switch anytime between Browser Code Consoles (Java, Python, JS/TS, SQL, HTML) and Auto-Graded Coding Exams.",
  },
  {
    id: "pg-starters",
    targetSelector: '[data-tour="pg-starters"]',
    fallbackSelector: '[data-tour="pg-controls"]',
    badge: "2 · Zero-Setup Start",
    title: "Try First 5-Line Programs",
    description:
      "New to syntax? Tap any starter program to load clean working code in 1 second, then press Run Code.",
  },
  {
    id: "pg-editor",
    targetSelector: '[data-tour="pg-editor"]',
    fallbackSelector: '[data-tour="pg-controls"]',
    badge: "3 · Run + Free AI Review",
    title: "Execute Code & Get Free AI Feedback",
    description:
      'Write or paste code on mobile or desktop, tap Run Code, and click "Free AI Bug & Speed Check" to get instant beginner-friendly feedback.',
  },
];

export const FLOW_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "flow-tabs",
    targetSelector: '[data-tour="flow-tabs"]',
    badge: "1 · Sticky Flow Bar",
    title: "Switch Products, Roles & Flow Modes",
    description:
      "Use the sticky top dropdowns to inspect any of 10 company products, jump to any of the 14 engineering seats, or switch between Flow, All Roles, and Products.",
  },
  {
    id: "flow-content",
    targetSelector: '[data-tour="flow-content"]',
    badge: "2 · Upstream → Downstream",
    title: "See Exactly How Real Teams Ship",
    description:
      "Click any role across Stages 1–5 to inspect what code or spec it receives, what it produces, what breaks in production if skipped, and open its tool.",
  },
];

export const TOOLS_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "tools-picker",
    targetSelector: '[data-tour="tools-picker"]',
    badge: "1 · Sticky Tool Switcher",
    title: "Switch All 7 Realistic Company Tools",
    description:
      "Move cleanly between Sprint Board, PR Gate, UI Spec, Copy Studio, DB Studio, API Sandbox, and Bug Monitor — or click the 1-click guided demo.",
  },
  {
    id: "tools-stage",
    targetSelector: '[data-tour="tools-stage"]',
    badge: "2 · Hands-On Delivery",
    title: "Practice Real Engineering Workflows",
    description:
      "Run SQL queries, review pull requests, test REST endpoints, and resolve production stack traces right here with automatic state saving.",
  },
];

export const PORTFOLIO_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "pf-actions",
    targetSelector: '[data-tour="pf-actions"]',
    badge: "1 · A4 Resume & Proof",
    title: "1-Page A4 ATS Resume Studio & Share",
    description:
      "Customize colors, edit bullets, check your live ATS keyword score, and export a crisp single-page A4 PDF — plus download your Proof Card once tasks are done.",
  },
  {
    id: "pf-proof",
    targetSelector: '[data-tour="pf-proof"]',
    badge: "2 · Verified Recruiter Link",
    title: "Live Projects, Scores & JD Matcher",
    description:
      "Hiring managers inspect your completed projects, anti-cheat metrics, coding challenge solves, and match your verified proof directly against job descriptions.",
  },
];

export const CHALLENGES_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "ch-langs",
    targetSelector: '[data-tour="ch-langs"]',
    badge: "1 · Sticky Language Bar",
    title: "Python, Java & SQL (360 Problems)",
    description:
      "Switch between Python, Java, and SQL tracks anytime using the sticky bar, or launch timed company OA simulations.",
  },
  {
    id: "ch-filters",
    targetSelector: '[data-tour="ch-filters"]',
    fallbackSelector: '[data-tour="ch-langs"]',
    badge: "2 · Interview Patterns",
    title: "Filter Must-Do, Difficulty & Weak Spots",
    description:
      "Focus on Must-Do placement sets, Easy-to-Hard progression, specific interview patterns, or revisit your Weak Spots queue.",
  },
  {
    id: "ch-list",
    targetSelector: '[data-tour="ch-list"]',
    fallbackSelector: '[data-tour="ch-editor"]',
    badge: "3 · Practice & Verify",
    title: "Solve With Real Test Cases & Free AI",
    description:
      "Tap any challenge to write your solution, test against hidden edge cases in your browser, and learn the clean optimal approach.",
  },
];

export const AI_ACADEMY_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "ai-tabs",
    targetSelector: '[data-tour="ai-tabs"]',
    badge: "1 · AI Learning Track",
    title: "Visual Lessons, Live AI Labs & Projects",
    description:
      "Master how LLMs, Prompt Engineering, Hybrid RAG, Tool Calling, and Multi-Agent systems work from zero to building real AI apps.",
  },
  {
    id: "ai-selectors",
    targetSelector: '[data-tour="ai-selectors"]',
    fallbackSelector: '[data-tour="ai-tabs"]',
    badge: "2 · Sticky Module Picker",
    title: "Switch Levels & Topics Without Losing Place",
    description:
      "Pick any AI module or visual topic here, or switch to Interactive AI Labs to test live prompts and retrieval pipelines.",
  },
  {
    id: "ai-stage",
    targetSelector: '[data-tour="ai-stage"]',
    fallbackSelector: '[data-tour="ai-tabs"]',
    badge: "3 · Interactive Trace",
    title: "Pinned Visual Diagram + Step Explanation",
    description:
      "Watch each AI pipeline animate on the pinned left stage while reading clear beginner examples and live code traces on the right.",
  },
];

export const QUALIFIER_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "qf-week",
    targetSelector: '[data-tour="qf-week"]',
    badge: "1 · Weekly Live Mocks",
    title: "Fresh 2024–2026 Company OA Questions",
    description:
      "New campus aptitude and coding MCQ sets rotate weekly, reflecting real recent campus and product company screening tests.",
  },
  {
    id: "qf-launcher",
    targetSelector: '[data-tour="qf-launcher"]',
    badge: "2 · Practice or Strict OA",
    title: "Pick Mock #1–#10 & Mode",
    description:
      "Choose standard timed practice or Strict OA Proctoring (sectional locks & tab-switch counter) to build real exam stamina.",
  },
  {
    id: "qf-actions",
    targetSelector: '[data-tour="qf-actions"]',
    fallbackSelector: '[data-tour="qf-launcher"]',
    badge: "3 · Weak-Spots Queue",
    title: "Day-3 & Day-7 Wrong-Answer Drill",
    description:
      "Every missed MCQ enters your Weak Spots spaced-repetition drill so you lock concepts in before your real placement test.",
  },
];

/**
 * Auto-opens a screen walkthrough exactly once per browser user (per screen ID),
 * while allowing the user to replay it anytime via LobbyTourButton.
 */
export function useFirstTimeScreenTour(
  tourId: string,
  ready: boolean,
  _scopeId = "anon"
): [boolean, React.Dispatch<React.SetStateAction<boolean>>, () => void] {
  const [open, setOpen] = useState(false);
  const autoTriggeredRef = React.useRef(false);

  useEffect(() => {
    if (!ready || autoTriggeredRef.current) return;
    const key = `roleloop_tour_v2_done_${tourId}`;
    try {
      if (localStorage.getItem(key) === "1") {
        autoTriggeredRef.current = true;
        return;
      }
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      autoTriggeredRef.current = true;
      setOpen(true);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [tourId, ready]);

  const closeTour = useCallback(() => {
    autoTriggeredRef.current = true;
    setOpen(false);
    const key = `roleloop_tour_v2_done_${tourId}`;
    try {
      localStorage.setItem(key, "1");
    } catch {
      // ignore storage errors
    }
  }, [tourId]);

  return [open, setOpen, closeTour];
}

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
          className="fixed print:hidden rounded-[10px] border-[3px] border-[var(--accent)] pointer-events-none transition-[top,left,width,height] duration-150 ease-out"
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
            <span className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-black text-white">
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
      className={`btn btn-tour-blink press !h-8 !px-2.5 text-xs font-black bg-[var(--surface)] text-[var(--ink)] border-2 border-[var(--ink)] hover:bg-[var(--paper-2)] whitespace-nowrap relative ${className}`}
    >
      <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#dc2626] opacity-85" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#dc2626]" />
      </span>
      <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
      <span>{label}</span>
    </button>
  );
}
