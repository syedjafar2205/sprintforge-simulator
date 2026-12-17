"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Columns,
  FileText,
  Globe2,
  History,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface ContentfulToolProps {
  projectId: string;
  cmsLocale: string;
  setCmsLocale: (v: string) => void;
  cmsHeadline: string;
  setCmsHeadline: (v: string) => void;
  cmsSubcopy: string;
  setCmsSubcopy: (v: string) => void;
  cmsCta: string;
  setCmsCta: (v: string) => void;
  cmsStatus: "Draft" | "Published";
  setCmsStatus: (v: "Draft" | "Published") => void;
  cmsJsonPreview: boolean;
  setCmsJsonPreview: (v: boolean) => void;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

interface LocaleCopy {
  headline: string;
  subcopy: string;
  cta: string;
}

const DEFAULT_LOCALE_BANK: Record<string, LocaleCopy> = {
  "en-IN": {
    headline: "Zero-Wait Checkout · Ship Every Sprint Ticket",
    subcopy: "Verified server pricing, instant order receipts, and 99.9% uptime SLA.",
    cta: "Pay & Confirm →",
  },
  "hi-IN": {
    headline: "ज़रो-वेट चेकआउट · हर स्प्रिंट टिकट शिप करें",
    subcopy: "सत्यापित सर्वर मूल्य निर्धारण, तुरंत ऑर्डर रसीद और 99.9% अपटाइम SLA।",
    cta: "भुगतान और पुष्टि करें →",
  },
  "ta-IN": {
    headline: "விரைவு செக்அவுட் · ஒவ்வொரு ஸ்பிரிண்ட் டிக்கெட்டும் நேரத்தில்",
    subcopy: "சரிபார்க்கப்பட்ட சர்வர் விலை மற்றும் உடனடி ஆர்டர் ரசீது.",
    cta: "பணம் செலுத்தி உறுதி செய் →",
  },
  "te-IN": {
    headline: "జీరో-వెయిట్ చెక్అవుట్ · ప్రతి స్ప్రింట్ టికెట్ పూర్తి చేయండి",
    subcopy: "సర్వర్ ధర నిర్ధారణ మరియు తక్షణ ఆర్డర్ రసీదు.",
    cta: "చెల్లించి నిర్ధారించండి →",
  },
};

export interface CopyRevisionEntry {
  id: string;
  entryKey: string;
  locale: string;
  status: "Draft" | "Published";
  headline: string;
  subcopy: string;
  cta: string;
  time: string;
  author: string;
}

export const PUBLISHED_COPY_REVISIONS: CopyRevisionEntry[] = [
  {
    id: "v1.6",
    entryKey: "Checkout Error Copy",
    locale: "en-IN",
    status: "Published",
    headline: "Please enter a valid item quantity (1 or more)",
    subcopy: "Server guard blocked qty=0 before order submission. Adjust quantity to continue.",
    cta: "Update Quantity →",
    time: "Sprint 9 · 2 days ago",
    author: "BA / PO",
  },
  {
    id: "v1.5",
    entryKey: "OTP Email Subject",
    locale: "en-IN",
    status: "Published",
    headline: "Your 6-digit RoleLoop verification code (valid 10 mins)",
    subcopy: "Enter this one-time code to activate your workspace session. Never share your OTP.",
    cta: "Verify Account →",
    time: "Sprint 8 · 1 week ago",
    author: "Product Owner",
  },
  {
    id: "v1.4",
    entryKey: "Empty Cart Banner",
    locale: "hi-IN",
    status: "Published",
    headline: "आपका कार्ट अभी खाली है · तेज़ चेकआउट शुरू करें",
    subcopy: "सत्यापित स्प्रिंट पैक जोड़ें और तुरंत डिजिटल रसीद प्राप्त करें।",
    cta: "कैटलॉग देखें →",
    time: "Sprint 7 · 2 weeks ago",
    author: "Localization",
  },
  {
    id: "v1.3",
    entryKey: "Refund Policy Note",
    locale: "en-IN",
    status: "Published",
    headline: "100% Instant Reversal on Failed UPI Retries",
    subcopy: "Idempotent order protection prevents duplicate debits; failed attempts auto-reverse within 15 mins.",
    cta: "View Order Status →",
    time: "Sprint 6 · 3 weeks ago",
    author: "BA / PO",
  },
  {
    id: "v1.2",
    entryKey: "Checkout Hero (Tamil)",
    locale: "ta-IN",
    status: "Published",
    headline: "விரைவு செக்அவுட் · ஒவ்வொரு ஸ்பிரிண்ட் டிக்கெட்டும் நேரத்தில்",
    subcopy: "சரிபார்க்கப்பட்ட சர்வர் விலை மற்றும் உடனடி ஆர்டர் ரசீது.",
    cta: "பணம் செலுத்தி உறுதி செய் →",
    time: "Sprint 5 · 4 weeks ago",
    author: "Localization",
  },
  {
    id: "v1.1",
    entryKey: "Checkout Hero (Telugu)",
    locale: "te-IN",
    status: "Published",
    headline: "జీరో-వెయిట్ చెక్అవుట్ · ప్రతి స్ప్రింట్ టికెట్ పూర్తి చేయండి",
    subcopy: "సర్వర్ ధర నిర్ధారణ మరియు తక్షణ ఆర్డర్ రసీదు.",
    cta: "చెల్లించి నిర్ధారించండి →",
    time: "Sprint 4 · 5 weeks ago",
    author: "Localization",
  },
  {
    id: "v1.0",
    entryKey: "Launch Hero Banner",
    locale: "en-IN",
    status: "Published",
    headline: "Zero-Wait Checkout · Ship Every Sprint Ticket",
    subcopy: "Verified server pricing, instant order receipts, and 99.9% uptime SLA.",
    cta: "Pay & Confirm →",
    time: "Sprint 1 · 10 weeks ago",
    author: "Product Owner",
  },
];

const ASSET_BANNERS = [
  { id: "hero_gold", label: "Sprint Gold Banner", bg: "#FADD7C", text: "#111111" },
  { id: "express_dark", label: "Dark Express Slab", bg: "#181816", text: "#FFFFFF" },
  { id: "emerald_trust", label: "Verified Mint Card", bg: "#D1FAE5", text: "#064E3B" },
];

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
  const [cmsTab, setCmsTab] = useState<"editor" | "seo" | "revisions" | "schema">("editor");
  const [scheduledDate, setScheduledDate] = useState("2026-12-20T09:30");
  const [compareLocale, setCompareLocale] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState("hero_gold");

  const [localeBank, setLocaleBank] = useState<Record<string, LocaleCopy>>(() => ({
    ...DEFAULT_LOCALE_BANK,
    [cmsLocale]: {
      headline: cmsHeadline,
      subcopy: cmsSubcopy,
      cta: cmsCta,
    },
  }));

  const [slug, setSlug] = useState(`${projectId}-sprint-checkout`);
  const [metaTitle, setMetaTitle] = useState("Fast Checkout & Verified Orders | RoleLoop");
  const [metaDescription, setMetaDescription] = useState(
    "Practice production headless CMS modeling, localized copy editing, and SEO schemas inside RoleLoop Copy Studio."
  );

  const [revisions, setRevisions] = useState<CopyRevisionEntry[]>(() => [
    {
      id: "v1.7-live",
      entryKey: "Active Sprint Entry",
      locale: cmsLocale,
      status: cmsStatus,
      headline: cmsHeadline,
      subcopy: cmsSubcopy,
      cta: cmsCta,
      time: "Current Workspace",
      author: "You",
    },
    ...PUBLISHED_COPY_REVISIONS,
  ]);

  const [schemaFields, setSchemaFields] = useState<
    Array<{ field: string; type: string; required: boolean; limit: string }>
  >([
    { field: "headline", type: "Short Text", required: true, limit: "max 80 chars" },
    { field: "subcopy", type: "Long Text", required: true, limit: "max 180 chars" },
    { field: "ctaLabel", type: "Short Text", required: true, limit: "max 28 chars" },
    { field: "heroBanner", type: "Media Ref", required: false, limit: "PNG / WebP" },
  ]);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState("Short Text");

  const locales = Object.keys(DEFAULT_LOCALE_BANK);
  const translatedCount = useMemo(
    () => locales.filter((loc) => Boolean(localeBank[loc]?.headline?.trim())).length,
    [localeBank, locales]
  );

  function handleLocaleSwitch(nextLocale: string) {
    // Save current locale copy into bank before switching
    setLocaleBank((prev) => {
      const updated = {
        ...prev,
        [cmsLocale]: { headline: cmsHeadline, subcopy: cmsSubcopy, cta: cmsCta },
      };
      const target = updated[nextLocale] ?? DEFAULT_LOCALE_BANK[nextLocale];
      setCmsLocale(nextLocale);
      setCmsHeadline(target.headline);
      setCmsSubcopy(target.subcopy);
      setCmsCta(target.cta);
      persistToolPatch({
        cmsLocale: nextLocale,
        cmsHeadline: target.headline,
        cmsSubcopy: target.subcopy,
        cmsCta: target.cta,
      });
      return updated;
    });
  }

  function handleStatusSave(nextStatus: "Draft" | "Published") {
    setCmsStatus(nextStatus);
    persistToolPatch({
      cmsLocale,
      cmsHeadline,
      cmsSubcopy,
      cmsCta,
      cmsStatus: nextStatus,
    });
    setRevisions((prev) => [
      {
        id: `v1.${prev.length + 1}`,
        entryKey: "Edited Entry",
        locale: cmsLocale,
        status: nextStatus,
        headline: cmsHeadline,
        subcopy: cmsSubcopy,
        cta: cmsCta,
        time: new Date().toLocaleTimeString(),
        author: "You",
      },
      ...prev,
    ]);
  }

  const activeAsset = ASSET_BANNERS.find((b) => b.id === selectedAssetId) ?? ASSET_BANNERS[0];
  const validationErrors = [
    !cmsHeadline.trim() ? "Headline is required" : null,
    !cmsCta.trim() ? "CTA button label is required" : null,
    cmsHeadline.length > 80 ? "Headline exceeds 80 chars" : null,
  ].filter(Boolean) as string[];

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#CFD9E0] dark:border-[#30363D] bg-[#F7F9FC] dark:bg-[#0D1117] text-[#111] dark:text-[#E6EDF3] text-xs">
      {/* Top Bar */}
      <div className="bg-white dark:bg-[#161B22] border-b border-[#DCE4EC] dark:border-[#30363D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-sm text-[#0B3954] dark:text-[#E6EDF3] flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-[#0073E6] dark:text-[#58A6FF]" />
            Copy Studio · Headless CMS
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              cmsStatus === "Published"
                ? "bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700"
                : "bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700"
            }`}
          >
            {cmsStatus}
          </span>
          <span className="rounded-full bg-slate-100 dark:bg-[#21262D] border border-slate-200 dark:border-[#30363D] px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-[#8B949E]">
            Locales: {translatedCount}/{locales.length} ready
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Entry Locale"
            value={cmsLocale}
            onChange={(e) => handleLocaleSwitch(e.target.value)}
            className="rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2 py-1 text-[11px] font-bold"
          >
            {locales.map((loc) => (
              <option key={loc} value={loc}>
                Locale: {loc}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={validationErrors.length > 0}
            onClick={() => handleStatusSave("Published")}
            className="rounded bg-[#0073E6] hover:bg-[#005BB5] disabled:opacity-50 text-white px-3 py-1.5 font-bold cursor-pointer"
          >
            Publish Live
          </button>
          <button
            type="button"
            onClick={() => handleStatusSave("Draft")}
            className="rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#21262D] dark:text-[#E6EDF3] hover:bg-slate-50 dark:hover:bg-[#30363D] px-3 py-1.5 font-bold cursor-pointer"
          >
            Save Draft
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="bg-white dark:bg-[#161B22] border-b border-[#DCE4EC] dark:border-[#30363D] px-4 flex flex-wrap gap-2 text-[11px] font-bold">
        {[
          { id: "editor", label: "Entry Editor", icon: FileText },
          { id: "seo", label: "SEO & Meta", icon: Search },
          { id: "revisions", label: `Revisions (${revisions.length})`, icon: History },
          { id: "schema", label: `Content Model (${schemaFields.length})`, icon: Columns },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCmsTab(tab.id as typeof cmsTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 border-b-2 cursor-pointer ${
                cmsTab === tab.id
                  ? "border-[#0073E6] text-[#0073E6] dark:border-[#58A6FF] dark:text-[#58A6FF]"
                  : "border-transparent text-slate-600 dark:text-[#8B949E] hover:text-slate-900 dark:hover:text-[#E6EDF3]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {cmsTab === "editor" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Fields */}
            <div className="lg:col-span-6 space-y-3 bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] p-4">
              {validationErrors.length > 0 && (
                <div className="rounded border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 text-[11px] font-bold text-rose-800 dark:text-rose-200">
                  {validationErrors[0]}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9]">Headline *</label>
                  <button
                    type="button"
                    onClick={() => setCompareLocale((c) => !c)}
                    className="text-[10px] font-bold text-[#0073E6] dark:text-[#58A6FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Globe2 className="h-3 w-3" />
                    {compareLocale ? "Hide en-IN Ref" : "Compare vs en-IN"}
                  </button>
                </div>
                <input
                  value={cmsHeadline}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCmsHeadline(val);
                    setLocaleBank((prev) => ({
                      ...prev,
                      [cmsLocale]: { ...prev[cmsLocale], headline: val, subcopy: cmsSubcopy, cta: cmsCta },
                    }));
                  }}
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs font-semibold"
                />
                {compareLocale && cmsLocale !== "en-IN" && (
                  <p className="mt-1 rounded bg-slate-50 dark:bg-[#21262D] border border-slate-200 dark:border-[#30363D] px-2 py-1 text-[10px] text-slate-600 dark:text-[#8B949E]">
                    en-IN: {localeBank["en-IN"]?.headline}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9] mb-1">Subcopy *</label>
                <textarea
                  rows={3}
                  value={cmsSubcopy}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCmsSubcopy(val);
                    setLocaleBank((prev) => ({
                      ...prev,
                      [cmsLocale]: { headline: cmsHeadline, subcopy: val, cta: cmsCta },
                    }));
                  }}
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9] mb-1">
                    CTA Button Label *
                  </label>
                  <input
                    value={cmsCta}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCmsCta(val);
                      setLocaleBank((prev) => ({
                        ...prev,
                        [cmsLocale]: { headline: cmsHeadline, subcopy: cmsSubcopy, cta: val },
                      }));
                    }}
                    className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9] mb-1">
                    Scheduled Publish
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9] mb-1.5 flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5 text-[#0073E6] dark:text-[#58A6FF]" />
                  Hero Banner Asset
                </label>
                <div className="flex flex-wrap gap-2">
                  {ASSET_BANNERS.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => setSelectedAssetId(asset.id)}
                      className={`rounded border px-2.5 py-1.5 text-[10px] font-bold flex items-center gap-1.5 cursor-pointer ${
                        selectedAssetId === asset.id
                          ? "border-[#0073E6] bg-blue-50 text-[#0073E6] dark:border-[#58A6FF] dark:bg-[#1F6FEB]/20 dark:text-[#58A6FF]"
                          : "border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#21262D] text-slate-700 dark:text-[#C9D1D9]"
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded border border-black/20"
                        style={{ backgroundColor: asset.bg }}
                      />
                      {asset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Preview vs JSON */}
            <div className="lg:col-span-6 space-y-3 bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8B949E]">
                  {cmsJsonPreview ? "Delivery JSON API Output" : "Live Visual Preview"}
                </span>
                <button
                  type="button"
                  onClick={() => setCmsJsonPreview(!cmsJsonPreview)}
                  className="rounded border border-[#CFD9E0] dark:border-[#30363D] bg-slate-50 dark:bg-[#21262D] dark:text-[#E6EDF3] hover:bg-slate-100 dark:hover:bg-[#30363D] px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                >
                  {cmsJsonPreview ? "Show Visual Card" : "Inspect JSON API"}
                </button>
              </div>

              {cmsJsonPreview ? (
                <pre className="rounded bg-[#0F172A] text-[#E2E8F0] p-3 font-mono text-[11px] overflow-x-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-[340px]">
                  {JSON.stringify(
                    {
                      sys: {
                        id: "entry_hero_01",
                        project: projectId,
                        locale: cmsLocale,
                        status: cmsStatus,
                      },
                      fields: {
                        headline: cmsHeadline,
                        subcopy: cmsSubcopy,
                        ctaLabel: cmsCta,
                        heroBanner: selectedAssetId,
                        publishAt: scheduledDate,
                      },
                      seo: {
                        slug,
                        metaTitle,
                        metaDescription,
                      },
                    },
                    null,
                    2
                  )}
                </pre>
              ) : (
                <div
                  className="rounded-lg border-2 border-[#232321] p-4 space-y-2.5 transition-colors"
                  style={{ backgroundColor: activeAsset.bg, color: activeAsset.text }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                    <span className="rounded bg-white text-[#111] px-2 py-0.5 border border-[#232321]">
                      {cmsLocale} · {cmsStatus}
                    </span>
                    <span className="opacity-80">Schedule: {scheduledDate.replace("T", " ")}</span>
                  </div>
                  <h4 className="font-black text-base">{cmsHeadline}</h4>
                  <p className="text-xs opacity-90">{cmsSubcopy}</p>
                  <span className="inline-block rounded bg-[#232321] text-white px-3.5 py-1.5 text-xs font-bold">
                    {cmsCta}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {cmsTab === "seo" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#C9D1D9] mb-1">URL Slug</label>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <label className="font-bold text-slate-700 dark:text-[#C9D1D9]">Meta Title</label>
                  <span className={metaTitle.length > 60 ? "text-rose-600 font-bold" : "text-slate-500 dark:text-[#8B949E]"}>
                    {metaTitle.length}/60 chars
                  </span>
                </div>
                <input
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <label className="font-bold text-slate-700 dark:text-[#C9D1D9]">Meta Description</label>
                  <span className={metaDescription.length > 160 ? "text-rose-600 font-bold" : "text-slate-500 dark:text-[#8B949E]"}>
                    {metaDescription.length}/160 chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] p-4 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#8B949E]">
                Search Engine Result Preview
              </p>
              <div className="rounded border border-slate-200 dark:border-[#30363D] p-3.5 space-y-1 bg-white dark:bg-[#0D1117]">
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                  https://www.roleloop.in/{slug}
                </p>
                <p className="text-sm font-bold text-[#1A0DAB] dark:text-[#58A6FF]">{metaTitle || cmsHeadline}</p>
                <p className="text-xs text-[#4D5156] dark:text-[#8B949E] leading-relaxed">{metaDescription}</p>
              </div>
            </div>
          </div>
        )}

        {cmsTab === "revisions" && (
          <div className="bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] divide-y divide-slate-200 dark:divide-[#30363D]">
            {revisions.map((rev) => (
              <div key={rev.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#0073E6] dark:text-[#58A6FF]">{rev.id}</span>
                    <span className="rounded bg-blue-50 dark:bg-[#1F6FEB]/20 text-[#0073E6] dark:text-[#58A6FF] px-1.5 py-0.5 text-[10px] font-bold">
                      {rev.entryKey}
                    </span>
                    <span className="rounded bg-slate-100 dark:bg-[#21262D] px-1.5 py-0.5 text-[10px] font-bold">
                      {rev.locale}
                    </span>
                    <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                      {rev.status}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-[#8B949E]">
                      {rev.time} · {rev.author}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-800 dark:text-[#E6EDF3]">{rev.headline}</p>
                  <p className="text-[11px] text-slate-500 dark:text-[#8B949E] truncate">{rev.subcopy}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCmsLocale(rev.locale);
                    setCmsHeadline(rev.headline);
                    setCmsSubcopy(rev.subcopy);
                    setCmsCta(rev.cta);
                    setCmsStatus(rev.status);
                    persistToolPatch({
                      cmsLocale: rev.locale,
                      cmsHeadline: rev.headline,
                      cmsSubcopy: rev.subcopy,
                      cmsCta: rev.cta,
                      cmsStatus: rev.status,
                    });
                    setCmsTab("editor");
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#21262D] dark:text-[#E6EDF3] hover:bg-slate-50 dark:hover:bg-[#30363D] px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore Version
                </button>
              </div>
            ))}
          </div>
        )}

        {cmsTab === "schema" && (
          <div className="space-y-3 bg-white dark:bg-[#161B22] rounded-lg border border-[#DCE4EC] dark:border-[#30363D] p-4">
            <div className="flex flex-wrap items-end gap-2 pb-3 border-b border-slate-200 dark:border-[#30363D]">
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[10px] font-bold text-slate-600 dark:text-[#8B949E] mb-1">
                  New Schema Field Key
                </label>
                <input
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder="e.g. badgeColor"
                  className="w-full rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-[#8B949E] mb-1">Type</label>
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value)}
                  className="rounded border border-[#CFD9E0] dark:border-[#30363D] bg-white dark:bg-[#0D1117] dark:text-[#E6EDF3] px-2.5 py-1.5 text-xs"
                >
                  <option>Short Text</option>
                  <option>Long Text</option>
                  <option>Boolean</option>
                  <option>Media Ref</option>
                  <option>JSON</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newFieldName.trim()) return;
                  setSchemaFields((prev) => [
                    ...prev,
                    {
                      field: newFieldName.trim(),
                      type: newFieldType,
                      required: false,
                      limit: "custom schema field",
                    },
                  ]);
                  setNewFieldName("");
                }}
                className="inline-flex items-center gap-1 rounded bg-[#0073E6] text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#21262D]">
              {schemaFields.map((item) => (
                <div key={item.field} className="py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <code className="font-mono font-bold text-slate-800 dark:text-[#E6EDF3]">{item.field}</code>
                    <span className="rounded bg-slate-100 dark:bg-[#21262D] px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-[#8B949E]">
                      {item.type}
                    </span>
                    {item.required && (
                      <span className="rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 text-[10px] font-bold">
                        Required
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-[#8B949E]">{item.limit}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
