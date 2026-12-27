"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { HairlineFigure } from "../ui/HairlineFigure";

interface HelpItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

const HELP_ITEMS: HelpItem[] = [
  {
    id: "otp-signup",
    category: "Getting Started",
    question: "How does student email OTP verification work during sign up?",
    answer:
      "Enter your valid email address in the registration form and click Verify. We dispatch a single-use 6-digit confirmation code valid for 10 minutes. Enter the code alongside your password and academic track to activate your account and proceed to plan selection.",
  },
  {
    id: "plan-gate",
    category: "Billing & Plans",
    question: "Why must I choose a plan right after registering?",
    answer:
      "Every registered student selects either the 5-Day Free Starter Trial (₹0 once) or RoleLoop Pro (₹199/mo) on the billing step before workspace routes unlock. This keeps project slots and trial entitlements secure and prevents accidental unauthorized sessions.",
  },
  {
    id: "free-vs-pro",
    category: "Billing & Plans",
    question: "What is included in the 5-Day Free Trial vs RoleLoop Pro?",
    answer:
      "The 5-Day Free Starter unlocks Project 1, Track 1 Visual SQL (57 lessons), 5 free AI Academy lessons (4 Starter + 1 Visual Story), 15 Easy Coding Arena challenges, and the Browser IDE. RoleLoop Pro unlocks all 125 projects & AI labs, full 14-role rotation, 582 Visual Lessons across 18 tracks (+ 142 additional AI Academy lessons), all 360 Coding Arena Qs, 40 timed exams, 10 Qualifier Mocks, Company Tools Lab, mock interviews, and public recruiter portfolio proof.",
  },
  {
    id: "trial-expired",
    category: "Billing & Plans",
    question: "What happens after my 5-day free trial ends?",
    answer:
      "Once the 5-day trial window closes, your workspace redirects cleanly to the billing screen. Each account can use the ₹0 starter tier only once, so continuing requires upgrading to RoleLoop Pro via checkout (your saved Project 1 progress remains safe).",
  },
  {
    id: "daily-workspace",
    category: "Workspace & Roles",
    question: "How do Super Hints, Quality Gate checks, and role rotations work?",
    answer:
      "Inside My Role Workspace, every sprint task explains the exact engineering scenario plus optional Super Hints when stuck. Once you test your work inside Company Tools or the Coding Playground, run the Quality & Process Gate to verify your implementation before rotating roles across projects.",
  },
  {
    id: "visual-hub",
    category: "Learning & IDE",
    question: "Where can I run Java, Python, SQL, and Coding Exams?",
    answer:
      "Open Coding Playground from the workspace sidebar or top navigation, then use the classic dropdown selectors to switch between Console Runtimes, Timed Coding Exams (40 audits), and Interview Coding Qs (360 challenges).",
  },
  {
    id: "campus-access",
    category: "Campuses & Recruiters",
    question: "How do colleges activate a campus batch or recruiter shortlist?",
    answer:
      "Placement coordinators can sign in or submit a campus pilot inquiry from the Institute Portal or Contact page. Approved campuses receive cohort access codes and live JD-match recruiter boards like /recruiter/VIT-2026.",
  },
];

const CATEGORIES = ["All", "Getting Started", "Billing & Plans", "Workspace & Roles", "Learning & IDE", "Campuses & Recruiters"];

export function HelpCenterClient() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [openId, setOpenId] = useState<string>("plan-gate");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HELP_ITEMS.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, activeCategory]);

  return (
    <div className="space-y-6">
      {/* Search + Category Pills */}
      <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-4 sm:p-5 space-y-4 shadow-[var(--sh-sm)]">
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help articles (e.g. OTP, 5-day trial, Quality Gate, SQL, campus)..."
            className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] pl-10 pr-4 py-2.5 text-sm font-semibold text-[var(--ink)] outline-none focus:bg-[var(--canvas)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded-full border px-3 py-1 text-xs font-extrabold transition-colors ${
                activeCategory === cat
                  ? "border-[var(--ink)] bg-[var(--accent)] text-white"
                  : "border-[var(--line-mid)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Accordions */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-6 text-center text-sm font-semibold text-[var(--ink-2)] space-y-2.5">
            <HairlineFigure
              name="drawer"
              size="sm"
              label="Empty filing cabinet representing no matching help articles"
            />
            <p>
              No matching help articles found. Try clearing your search filter or{" "}
              <Link href="/contact" className="text-[var(--ink)] underline font-bold">
                send us a message directly
              </Link>
              .
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--canvas)] overflow-hidden shadow-[var(--sh-sm)]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? "" : item.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--paper)] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent)]">
                      {item.category}
                    </span>
                    <p className="text-sm sm:text-base font-extrabold text-[var(--ink)]">
                      {item.question}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--ink)] transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-2 border-t border-[var(--line-soft)] bg-[var(--paper)] text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
