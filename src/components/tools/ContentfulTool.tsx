"use client";

import React, { useState } from "react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface ContentfulToolProps {
  projectId: string;
  cmsLocale: string;
  setCmsLocale: (loc: string) => void;
  cmsHeadline: string;
  setCmsHeadline: (v: string) => void;
  cmsSubcopy: string;
  setCmsSubcopy: (v: string) => void;
  cmsCta: string;
  setCmsCta: (v: string) => void;
  cmsStatus: "Draft" | "Published";
  setCmsStatus: (st: "Draft" | "Published") => void;
  cmsJsonPreview: boolean;
  setCmsJsonPreview: (v: boolean) => void;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

export function ContentfulTool({
  projectId,
  cmsLocale,
  setCmsLocale,
  cmsHeadline,
  setCmsHeadline,
  cmsSubcopy,
  setCmsSubcopy,
  cmsCta,
  setCmsCta,
  cmsStatus,
  setCmsStatus,
  cmsJsonPreview,
  setCmsJsonPreview,
  persistToolPatch,
}: ContentfulToolProps) {
  const [cmsTab, setCmsTab] = useState<"entry" | "model">("entry");
  const [entryType, setEntryType] = useState<"heroBanner" | "flashSaleBanner" | "checkoutNotice">("heroBanner");
  const [scheduledDate, setScheduledDate] = useState("2026-12-10T09:00");

  const applyEntryPreset = (nextType: "heroBanner" | "flashSaleBanner" | "checkoutNotice") => {
    setEntryType(nextType);
    if (nextType === "flashSaleBanner") {
      setCmsHeadline("Flash Sale: Extra 20% Off Ends Tonight");
      setCmsSubcopy("Server checks stock and promo expiry cleanly at checkout before charging.");
      setCmsCta("Shop Limited Drop");
      setCmsStatus("Draft");
    } else if (nextType === "checkoutNotice") {
      setCmsHeadline("100% Double-Charge Protection Enabled");
      setCmsSubcopy("Every tap sends a unique key so slow mobile networks never bill you twice.");
      setCmsCta("View Safe Checkout");
      setCmsStatus("Draft");
    } else {
      setCmsHeadline("Build Production Sprints Across All 14 Tech Roles");
      setCmsSubcopy("Practice real tickets, code reviews, databases & tests.");
      setCmsCta("Start Sprint");
      setCmsStatus("Draft");
    }
  };

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#CFD9E0] bg-white text-[#192532] font-sans text-xs shadow-sm"
      style={{ colorScheme: "light" }}
    >
      <div className="bg-[#192532] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-sm text-[#4B9EFF]">Copy Studio</span>
          <span className="text-[#8E9AA8]">/</span>
          <select
            value={entryType}
            onChange={(e) =>
              applyEntryPreset(e.target.value as "heroBanner" | "flashSaleBanner" | "checkoutNotice")
            }
            aria-label="Switch CMS entry template"
            className="rounded bg-[#2B3B4E] border border-[#42556B] px-2 py-0.5 text-[11px] font-bold text-white"
          >
            <option value="heroBanner">heroBanner · {projectId}</option>
            <option value="flashSaleBanner">flashSaleBanner · {projectId}</option>
            <option value="checkoutNotice">checkoutNotice · {projectId}</option>
          </select>
          <button
            type="button"
            onClick={() => setCmsTab("entry")}
            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
              cmsTab === "entry" ? "bg-white text-[#192532]" : "bg-white/15"
            }`}
          >
            Entry Editor
          </button>
          <button
            type="button"
            onClick={() => setCmsTab("model")}
            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
              cmsTab === "model" ? "bg-white text-[#192532]" : "bg-white/15"
            }`}
          >
            Content Model Schema
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={cmsLocale}
            onChange={(e) => {
              const loc = e.target.value;
              setCmsLocale(loc);
              persistToolPatch({ cmsLocale: loc });
            }}
            className="rounded bg-[#2B3B4E] border border-[#42556B] px-2 py-1 text-[11px] font-bold text-white"
          >
            <option value="en-IN">Locale: en-IN</option>
            <option value="en-US">Locale: en-US</option>
            <option value="hi-IN">Locale: hi-IN</option>
          </select>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              cmsStatus === "Published"
                ? "bg-[#D2F8DF] text-[#0A6A3A]"
                : "bg-[#FFF3C4] text-[#8A5A00]"
            }`}
          >
            {cmsStatus}
          </span>
        </div>
      </div>

      {cmsTab === "model" ? (
        <div className="p-4 space-y-2">
          <p className="font-bold text-xs uppercase text-[#5E6C84]">
            Content Type ID: <code className="font-mono">heroBanner</code> (4 Fields)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { field: "headline", type: "Short Text (Localized · Required · Max 120)", req: "Yes" },
              { field: "subcopy", type: "Long Text (Localized · Rich Markdown)", req: "Yes" },
              { field: "ctaLabel", type: "Symbol (Max 32 chars)", req: "Yes" },
              { field: "publishAt", type: "Date & Time (ISO-8601)", req: "Optional" },
            ].map((row) => (
              <div key={row.field} className="rounded border border-[#DFE5EB] bg-[#F7F9FA] p-2.5">
                <div className="flex justify-between font-bold">
                  <code className="text-[#0064CC]">{row.field}</code>
                  <span className="text-[10px] text-[#0A6A3A]">{row.req}</span>
                </div>
                <p className="text-[11px] text-[#5E6C84] mt-0.5">{row.type}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-[#415364]">
                  Headline ({cmsLocale}) *
                </label>
                <span
                  className={`font-mono text-[10px] font-bold ${
                    cmsHeadline.length > 100 ? "text-[#B45309]" : "text-[#5E6C84]"
                  }`}
                >
                  {cmsHeadline.length} / 120 chars
                </span>
              </div>
              <input
                value={cmsHeadline}
                onChange={(e) => {
                  setCmsHeadline(e.target.value);
                  setCmsStatus("Draft");
                }}
                className="w-full rounded border border-[#CFD9E0] px-2.5 py-1.5 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-[#415364] mb-1">
                Subcopy ({cmsLocale})
              </label>
              <textarea
                rows={2}
                value={cmsSubcopy}
                onChange={(e) => {
                  setCmsSubcopy(e.target.value);
                  setCmsStatus("Draft");
                }}
                className="w-full rounded border border-[#CFD9E0] px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[#415364] mb-1">CTA Button</label>
                <input
                  value={cmsCta}
                  onChange={(e) => {
                    setCmsCta(e.target.value);
                    setCmsStatus("Draft");
                  }}
                  className="w-full rounded border border-[#CFD9E0] px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-[#415364] mb-1">Scheduled Release</label>
                <input
                  type="datetime-local"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full rounded border border-[#CFD9E0] px-2 py-1.5 text-[11px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCmsStatus("Published");
                  persistToolPatch({ cmsHeadline, cmsSubcopy, cmsCta, cmsLocale, cmsStatus: "Published" });
                }}
                className="rounded bg-[#0B7D46] text-white px-3 py-1.5 font-bold"
              >
                Publish Changes
              </button>
              <button
                type="button"
                onClick={() => setCmsJsonPreview(!cmsJsonPreview)}
                className="rounded border border-[#CFD9E0] bg-[#F7F9FA] px-3 py-1.5 font-bold"
              >
                {cmsJsonPreview ? "Hide CDA JSON" : "Inspect Delivery JSON"}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded border border-[#CFD9E0] bg-[#F7F9FA] p-3.5 space-y-3">
            <p className="text-[10px] font-bold uppercase text-[#5E6C84]">
              {cmsJsonPreview ? "Content Delivery API Response" : "Live Frontend Preview"}
            </p>
            {cmsJsonPreview ? (
              <pre className="rounded bg-[#192532] text-[#A7F3D0] p-2.5 font-mono text-[10px] overflow-x-auto">
                {JSON.stringify(
                  {
                    sys: { id: "entry_hero_01", locale: cmsLocale, status: cmsStatus },
                    fields: { headline: cmsHeadline, subcopy: cmsSubcopy, ctaLabel: cmsCta, publishAt: scheduledDate },
                  },
                  null,
                  2
                )}
              </pre>
            ) : (
              <div className="rounded border-2 border-[#232321] bg-[#FADD7C] p-3.5 space-y-2 text-[#111]">
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold">
                  {cmsLocale} · {cmsStatus}
                </span>
                <h4 className="font-black text-sm">{cmsHeadline}</h4>
                <p className="text-[11px]">{cmsSubcopy}</p>
                <span className="inline-block rounded bg-[#232321] text-white px-3 py-1 text-[11px] font-bold">
                  {cmsCta}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
