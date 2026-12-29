"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AiSourceBadge, type ClientAiMeta } from "../roleloop/AiSourceBadge";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  ATS_BULLET_SUGGESTIONS,
  ATS_COLOR_PRESETS,
  ATS_ROLE_PRESETS,
  ATS_SECTION_LABELS,
  analyzeResumeAgainstJd,
  auditResumeBullets,
  buildDefaultAtsResumeData,
  computeResumeA4Fit,
  evaluateAtsResumeScore,
  sanitizeResumeLinksText,
  type AtsIconStyle,
  type AtsResumeData,
  type AtsResumeItem,
  type AtsResumeSectionKey,
  type AtsResumeTemplateStyle,
  type DefaultAtsResumeSeed,
} from "../../domain/ats-resume";
import { useDialogFocusTrap } from "../roleloop/useDialogFocusTrap";

export interface AtsResumeStudioModalProps {
  open: boolean;
  onClose: () => void;
  seed: DefaultAtsResumeSeed;
}

/** Renders `**bold**` spans inside bullet points cleanly without dangerouslySetInnerHTML. */
function renderRichBulletText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#111111]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/** Formats skill lines like `Languages: Java, Python` with bold category label. */
function renderSkillLine(line: string): React.ReactNode {
  const colonIdx = line.indexOf(":");
  if (colonIdx > 1 && colonIdx < 34) {
    const label = line.slice(0, colonIdx + 1);
    const rest = line.slice(colonIdx + 1);
    return (
      <>
        <strong className="font-bold text-[#111111]">{label}</strong>
        {rest}
      </>
    );
  }
  return renderRichBulletText(line);
}

export function AtsResumeStudioModal({
  open,
  onClose,
  seed,
}: AtsResumeStudioModalProps) {
  const storageKey = `roleloop_ats_resume_v3:${seed.username}`;
  const defaultData = useMemo(() => buildDefaultAtsResumeData(seed), [seed]);
  const [data, setData] = useState<AtsResumeData>(defaultData);
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("preview");
  const [jdInput, setJdInput] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [improvingItemId, setImprovingItemId] = useState<string | null>(null);
  const [aiBulletMeta, setAiBulletMeta] = useState<Record<string, ClientAiMeta>>({});
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sheetInnerRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, undefined, onClose);
  const [a4Fit, setA4Fit] = useState<{
    fitScale: number;
    densityMode: "spacious" | "balanced" | "compact";
    sectionGapPx: number;
  }>({ fitScale: 1, densityMode: "balanced", sectionGapPx: 11 });

  const jdAnalysis = useMemo(
    () => (jdInput.trim() ? analyzeResumeAgainstJd(data, jdInput) : null),
    [data, jdInput]
  );

  const audit = useMemo(
    () => evaluateAtsResumeScore(data, jdInput),
    [data, jdInput]
  );

  const bulletAudit = useMemo(() => auditResumeBullets(data), [data]);

  // Auto-fit entire resume dynamically onto 1 single A4 page when sections/bullets are added or removed
  useLayoutEffect(() => {
    if (!open) return;
    const el = sheetInnerRef.current;
    if (!el) return;
    const isNarrowViewport =
      typeof window !== "undefined" && window.innerWidth < 1024;
    const prevZoom = el.style.zoom;
    el.style.zoom = "1";
    const measuredHeight = el.scrollHeight;
    const computed = computeResumeA4Fit(measuredHeight);
    el.style.zoom = isNarrowViewport ? "1" : String(computed.fitScale);
    setA4Fit((prev) =>
      prev.fitScale === computed.fitScale &&
      prev.densityMode === computed.densityMode &&
      prev.sectionGapPx === computed.sectionGapPx
        ? prev
        : computed
    );
    return () => {
      if (el) el.style.zoom = prevZoom;
    };
  }, [open, data, mobilePane]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AtsResumeData>;
        if (parsed && typeof parsed.fullName === "string") {
          setData({
            ...defaultData,
            ...parsed,
            skillsLines: Array.isArray(parsed.skillsLines)
              ? parsed.skillsLines
              : defaultData.skillsLines,
            experiences: Array.isArray(parsed.experiences)
              ? parsed.experiences.map((item) => ({
                  ...item,
                  bullets: Array.isArray(item.bullets) ? item.bullets : [],
                }))
              : defaultData.experiences,
            projects: Array.isArray(parsed.projects)
              ? parsed.projects.map((item) => ({
                  ...item,
                  bullets: Array.isArray(item.bullets) ? item.bullets : [],
                }))
              : defaultData.projects,
            achievements: Array.isArray(parsed.achievements)
              ? parsed.achievements
              : defaultData.achievements,
            enabledSections: {
              ...defaultData.enabledSections,
              ...(parsed.enabledSections ?? {}),
            },
            sectionOrder:
              Array.isArray(parsed.sectionOrder) && parsed.sectionOrder.length > 0
                ? parsed.sectionOrder
                : defaultData.sectionOrder,
          });
          return;
        }
      }
    } catch {
      // fallback to clean seed
    }
    setData(defaultData);
  }, [open, storageKey, defaultData]);

  function updateData(updater: (prev: AtsResumeData) => AtsResumeData) {
    setData((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }

  function handleResetToProof() {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setSelectedPresetId("");
    setData(defaultData);
  }

  function moveSection(index: number, delta: -1 | 1) {
    updateData((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.sectionOrder.length) return prev;
      const order = [...prev.sectionOrder];
      const [item] = order.splice(index, 1);
      if (item) order.splice(target, 0, item);
      return { ...prev, sectionOrder: order };
    });
  }

  function updateItem(
    listKey: "experiences" | "projects",
    id: string,
    patch: Partial<AtsResumeItem>
  ) {
    updateData((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  }

  function addItem(listKey: "experiences" | "projects") {
    updateData((prev) => ({
      ...prev,
      [listKey]: [
        ...prev[listKey],
        {
          id: `${listKey}-${Date.now()}`,
          title:
            listKey === "experiences"
              ? "Tech Company Solutions"
              : "Full-Stack Cloud Project",
          subtitleOrStack:
            listKey === "experiences"
              ? "Software Engineering Intern"
              : "React.js, TypeScript, PostgreSQL, REST APIs",
          location: "India · Remote",
          dateOrMeta: "2025 - 2026",
          linkUrl: listKey === "projects" ? "https://github.com" : undefined,
          bullets: [
            "Built automated **REST API** workflows reducing P95 response latency by **40%** with **95%** test coverage.",
          ],
        },
      ],
    }));
  }

  function removeItem(listKey: "experiences" | "projects", id: string) {
    updateData((prev) => ({
      ...prev,
      [listKey]: prev[listKey].filter((i) => i.id !== id),
    }));
  }

  function moveItem(
    listKey: "experiences" | "projects",
    index: number,
    delta: -1 | 1
  ) {
    updateData((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev[listKey].length) return prev;
      const nextList = [...prev[listKey]];
      const [moved] = nextList.splice(index, 1);
      if (moved) nextList.splice(target, 0, moved);
      return { ...prev, [listKey]: nextList };
    });
  }

  function duplicateItem(
    listKey: "experiences" | "projects",
    item: AtsResumeItem
  ) {
    updateData((prev) => ({
      ...prev,
      [listKey]: [
        ...prev[listKey],
        {
          ...item,
          id: `${listKey}-${Date.now()}`,
          title: `${item.title} (Copy)`,
        },
      ],
    }));
  }

  function applyRolePreset(presetId: string) {
    setSelectedPresetId(presetId);
    const preset = ATS_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateData((prev) => ({
      ...prev,
      headlineRole: preset.headlineRole,
      summaryText: preset.summaryText,
      skillsLines: preset.skillsLines,
      projects:
        prev.projects.length > 0
          ? prev.projects.map((proj, idx) =>
              idx === 0
                ? {
                    ...proj,
                    subtitleOrStack: preset.projectStack,
                    bullets: preset.bullets,
                  }
                : proj
            )
          : [
              {
                id: `proj-${Date.now()}`,
                title: "Verified Engineering Project",
                subtitleOrStack: preset.projectStack,
                location: "Verified Build",
                dateOrMeta: "2026",
                bullets: preset.bullets,
              },
            ],
    }));
  }

  async function improveBulletsWithAi(
    listKey: "experiences" | "projects",
    item: AtsResumeItem
  ) {
    const firstBullet =
      item.bullets.find((b) => b.trim().length > 0) ?? item.title;
    setImprovingItemId(item.id);
    try {
      const res = await fetch("/api/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "improve_resume_bullet",
          topicId: item.id,
          title: item.title,
          prompt: firstBullet,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          aiSource?: ClientAiMeta["aiSource"];
          personalKeyError?: ClientAiMeta["personalKeyError"];
          reply?: { analogy?: string; examples?: Array<{ detail: string }> };
        };
        setAiBulletMeta((prev) => ({
          ...prev,
          [item.id]: {
            aiSource: json.aiSource ?? "builtin",
            personalKeyError: json.personalKeyError ?? null,
          },
        }));
        const improved = json.reply?.analogy?.trim();
        const extra = json.reply?.examples?.[0]?.detail?.trim();
        if (improved) {
          const updatedBullets =
            item.bullets.length > 0
              ? [improved, ...item.bullets.slice(1)]
              : extra
                ? [improved, extra]
                : [improved];
          updateItem(listKey, item.id, { bullets: updatedBullets });
        }
      }
    } finally {
      setImprovingItemId(null);
    }
  }

  function handlePrintAtsResume() {
    if (typeof window === "undefined") return;
    const el = sheetInnerRef.current;
    const prevZoom = el ? el.style.zoom : "";
    if (el) {
      el.style.zoom = String(a4Fit.fitScale);
    }
    document.body.setAttribute("data-print-resume", "1");
    const cleanup = () => {
      document.body.removeAttribute("data-print-resume");
      if (el) {
        el.style.zoom = window.innerWidth < 1024 ? "1" : prevZoom || String(a4Fit.fitScale);
      }
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  if (!open || typeof document === "undefined") return null;

  const accentHex =
    /^#[0-9a-fA-F]{6}$/.test(data.accentColor)
      ? data.accentColor
      : data.templateStyle === "google_navy_serif"
        ? "#0A2463"
        : data.templateStyle === "classic_serif"
          ? "#111111"
          : "#0891B2";

  const sheetFontFamily =
    data.templateStyle === "modern_executive"
      ? "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
      : "Georgia, 'Times New Roman', serif";

  const sectionHeaderStyle: React.CSSProperties = {
    color: accentHex,
    borderBottomColor: accentHex,
  };

  const parsedLinkItems = data.links
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

  const renderSheetSection = (key: AtsResumeSectionKey) => {
    if (!data.enabledSections[key]) return null;

    if (key === "summary" && data.summaryText.trim()) {
      return (
        <section key="summary" className="space-y-1">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            SUMMARY
          </h3>
          <p className="text-[11px] leading-[1.42] text-[#1f2937]">
            {renderRichBulletText(data.summaryText)}
          </p>
        </section>
      );
    }

    if (key === "experience" && data.experiences.length > 0) {
      return (
        <section key="experience" className="space-y-1.5">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            WORK EXPERIENCE
          </h3>
          {data.experiences.map((exp) => (
            <div key={exp.id} className="space-y-0.5 text-[11px] leading-[1.4]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#111111]">
                <strong className="font-bold text-[11.5px]">{exp.title}</strong>
                {exp.location && (
                  <span className="text-[10px] text-[#374151] font-medium">
                    {exp.location}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#374151]">
                <span className="font-medium text-[#1f2937]">
                  {exp.subtitleOrStack}
                </span>
                <span className="text-[10px] font-medium text-[#374151]">
                  {exp.dateOrMeta}
                </span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 pt-0.5 text-[#1f2937]">
                {exp.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li key={i} className="leading-[1.35]">
                      {renderRichBulletText(b)}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      );
    }

    if (key === "education") {
      return (
        <section key="education" className="space-y-1">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            EDUCATION
          </h3>
          <div className="space-y-0.5 text-[11px] leading-[1.4] text-[#111111]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="font-bold text-[11.5px]">
                {data.educationSchool}
              </strong>
              {data.educationLocation && (
                <span className="text-[10px] text-[#374151]">
                  {data.educationLocation}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#1f2937]">
              <span>{data.educationDegree}</span>
              <span className="text-[10px] font-medium text-[#374151]">
                {data.educationYears}
              </span>
            </div>
          </div>
        </section>
      );
    }

    if (key === "projects" && data.projects.length > 0) {
      return (
        <section key="projects" className="space-y-1.5">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            PROJECT
          </h3>
          {data.projects.map((proj) => (
            <div
              key={proj.id}
              className="space-y-0.5 text-[11px] leading-[1.4]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#111111]">
                <span className="inline-flex items-center gap-1.5 font-bold text-[11.5px] min-w-0 break-words">
                  <span>{proj.title}</span>
                  {data.showProjectLinks && data.iconStyle !== "plain_ats" && (
                    <ExternalLink
                      className="h-3 w-3 shrink-0"
                      style={{ color: accentHex }}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="text-[10px] font-medium text-[#374151]">
                  {proj.dateOrMeta}
                </span>
              </div>
              {proj.subtitleOrStack.trim() && (
                <p className="text-[9.5px] font-medium text-[#4b5563]">
                  Stack: {proj.subtitleOrStack}
                </p>
              )}
              <ul className="list-disc pl-4 space-y-0.5 pt-0.5 text-[#1f2937]">
                {proj.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li key={i} className="leading-[1.35]">
                      {renderRichBulletText(b)}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      );
    }

    if (key === "skills" && data.skillsLines.some((s) => s.trim())) {
      return (
        <section key="skills" className="space-y-1">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            SKILLS
          </h3>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] leading-[1.4] text-[#1f2937]">
            {data.skillsLines
              .filter((s) => s.trim())
              .map((s, i) => (
                <li key={i}>{renderSkillLine(s)}</li>
              ))}
          </ul>
        </section>
      );
    }

    if (
      key === "achievements" &&
      data.achievements.some((a) => a.trim())
    ) {
      return (
        <section key="achievements" className="space-y-1">
          <h3
            className="text-[11px] font-extrabold uppercase tracking-wider border-b-[1.5px] pb-0.5"
            style={sectionHeaderStyle}
          >
            ACHIEVEMENT
          </h3>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] leading-[1.4] text-[#1f2937]">
            {data.achievements
              .filter((a) => a.trim())
              .map((a, i) => (
                <li key={i}>{renderRichBulletText(a)}</li>
              ))}
          </ul>
        </section>
      );
    }

    return null;
  };

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="1-Page ATS Resume Preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="rl-ats-resume-portal fixed inset-0 z-[72] bg-black/75 overflow-y-auto overscroll-contain p-2 sm:p-4 pt-[max(0.5rem,env(safe-area-inset-top,0px))] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] flex items-start justify-center"
    >
      <div className="w-full max-w-[1220px] space-y-2.5">
        {/* Compact Real-Time ATS Header Bar */}
        <div className="print:hidden rounded-[var(--r-lg)] border-2 border-[#181816] bg-[var(--surface)] px-3 py-2.5 sm:px-4 shadow-2xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-2.5 py-0.5 font-mono text-xs font-black tabular-nums ${
                  audit.score >= 85
                    ? "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                    : audit.score >= 65
                      ? "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                      : "border-[#d4291b]/40 bg-[#d4291b]/10 text-[#b91c1c] dark:text-[#fca5a5]"
                }`}
              >
                {audit.score} / 100 ATS READY
              </span>
              <span className="text-xs font-bold text-[var(--ink-2)] inline-flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>1-Page A4 Resume Studio</span>
                <span className="hidden sm:inline font-mono text-[10.5px] text-[var(--ink-3)]">
                  · {audit.a4FillLabel}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetToProof}
                className="btn press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2.5 text-xs"
                title="Load Full A4 Template + Sync RoleLoop Proof"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset Full A4 Template</span>
              </button>
              <button
                type="button"
                onClick={handlePrintAtsResume}
                className="btn btn-primary press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-3 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save A4 PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close ATS Resume Preview"
                className="btn press min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:!h-8 !px-2.5 text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          {/* Live Dynamic ATS Breakdown (collapsed cleanly by default; score stays visible above) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--line-soft)]">
            <details className="group w-full lg:w-auto lg:flex-1">
              <summary className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer select-none list-none">
                <span>
                  ATS Checklist · {audit.checks.filter((c) => c.ok).length}/{audit.checks.length} passed
                </span>
                <span className="font-mono text-[10px] text-[var(--ink-3)] group-open:hidden">▾ Show</span>
                <span className="font-mono text-[10px] text-[var(--ink-3)] hidden group-open:inline">▴ Hide</span>
              </summary>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                {audit.checks.map((c) => (
                  <span
                    key={c.id}
                    title={c.tip}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border ${
                      c.ok
                        ? "border-[#12804a]/35 bg-[#12804a]/8 text-[#12804a] dark:text-[#6ee7b7]"
                        : "border-[#d4291b]/35 bg-[#d4291b]/8 text-[#b91c1c] dark:text-[#fca5a5]"
                    }`}
                  >
                    {c.ok ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                    ) : (
                      <XCircle className="h-3 w-3 shrink-0" />
                    )}
                    <span>{c.label}</span>
                    <span className="font-mono text-[9.5px] opacity-80">
                      ({c.pts}/{c.maxPts})
                    </span>
                  </span>
                ))}
              </div>
            </details>

            <div className="grid grid-cols-2 gap-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-0.5 w-full lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePane("edit")}
                className={`h-8 rounded text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                  mobilePane === "edit"
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "text-[var(--ink-2)]"
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Details
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("preview")}
                className={`h-8 rounded text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                  mobilePane === "preview"
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "text-[var(--ink-2)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                A4 Preview
              </button>
            </div>
          </div>
        </div>

        {/* Single-Screen Split Pane: Scrollable Left Editor | Full A4 Single-Page Preview */}
        <div className="rl-ats-resume-grid grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left Editor Panel */}
          <div
            className={`print:hidden lg:col-span-5 lg:max-h-[calc(100dvh-145px)] lg:overflow-y-auto rl-sidebar-scroll rounded-[var(--r-lg)] border-2 border-[#181816] bg-[var(--surface)] p-3.5 shadow-xl space-y-3 text-xs ${
              mobilePane === "edit" ? "block" : "hidden lg:block"
            }`}
          >
            {/* 0. Role Preset + Live JD Checker */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2.5">
              <div className="space-y-1">
                <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                  Quick Start · 1-Click Role Fill
                </p>
                <select
                  aria-label="Apply 1-click ATS role preset"
                  value={selectedPresetId}
                  onChange={(e) => applyRolePreset(e.target.value)}
                  className="w-full rounded-[var(--r-sm)] border border-[var(--ink)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ink)] cursor-pointer"
                >
                  <option value="">
                    Choose a role preset to tailor skills &amp; bullets...
                  </option>
                  {ATS_ROLE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <details className="group pt-1.5 border-t border-[var(--line-soft)]">
                <summary className="flex items-center justify-between gap-2 cursor-pointer select-none list-none py-0.5">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-2)] group-hover:text-[var(--ink)]">
                    JD Matcher &amp; Bullet Coach
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold">
                    {jdAnalysis && (
                      <span className="text-[var(--accent)]">{jdAnalysis.matchPct}% JD</span>
                    )}
                    {bulletAudit.totalBullets > 0 && bulletAudit.issues.length > 0 && (
                      <span className="text-amber-700 dark:text-amber-300">
                        {bulletAudit.issues.length} tips
                      </span>
                    )}
                    <span className="text-[var(--ink-3)] group-open:hidden">▾</span>
                    <span className="text-[var(--ink-3)] hidden group-open:inline">▴</span>
                  </span>
                </summary>
                <div className="mt-2 space-y-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                        Paste Job Description (Updates Live ATS Score)
                      </span>
                      {jdAnalysis && (
                        <span className="font-mono text-[10.5px] font-black text-[var(--accent)]">
                          {jdAnalysis.matchPct}% JD Match
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={jdInput}
                      onChange={(e) => setJdInput(e.target.value)}
                      placeholder="Paste any Job Description here — ATS score updates live..."
                      className="rl-input !py-1.5 text-xs w-full"
                    />
                    {jdAnalysis && jdAnalysis.missing.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {jdAnalysis.missing.slice(0, 6).map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() =>
                              updateData((p) => ({
                                ...p,
                                skillsLines: [
                                  ...p.skillsLines.slice(0, -1),
                                  p.skillsLines.length > 0
                                    ? `${p.skillsLines[p.skillsLines.length - 1]}, ${kw}`
                                    : `Skills: ${kw}`,
                                ],
                              }))
                            }
                            className="rounded border border-[var(--line-mid)] bg-[var(--surface)] hover:border-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink)] cursor-pointer"
                          >
                            + Add {kw}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Compact Resume Bullet Coach (XYZ Check) */}
                  {bulletAudit.totalBullets > 0 && (
                    <div className="pt-1.5 border-t border-[var(--line-soft)]">
                      {bulletAudit.issues.length === 0 ? (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          All {bulletAudit.totalBullets} bullets pass XYZ impact checks
                        </div>
                      ) : (
                        <div className="rounded-[var(--r)] border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-mono text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-200">
                              Resume Bullet Coach (XYZ Check) · {bulletAudit.strongCount}/{bulletAudit.totalBullets} strong
                            </span>
                            <div className="flex flex-wrap gap-1 font-mono text-[9.5px] font-bold">
                              {bulletAudit.weakPhraseHits > 0 && (
                                <span className="rounded border border-amber-500/40 bg-[var(--surface)] px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                  {bulletAudit.weakPhraseHits} weak
                                </span>
                              )}
                              {bulletAudit.missingMetricsCount > 0 && (
                                <span className="rounded border border-amber-500/40 bg-[var(--surface)] px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                  {bulletAudit.missingMetricsCount} no metric
                                </span>
                              )}
                              {bulletAudit.longBulletsCount > 0 && (
                                <span className="rounded border border-amber-500/40 bg-[var(--surface)] px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                  {bulletAudit.longBulletsCount} &gt;32w
                                </span>
                              )}
                            </div>
                          </div>
                          <ul className="space-y-0.5 text-[10.5px] text-[var(--ink-2)]">
                            {bulletAudit.issues.slice(0, 3).map((issue, idx) => (
                              <li key={`${issue.section}-${issue.itemTitle}-${issue.bulletIndex}-${issue.kind}-${idx}`} className="truncate">
                                <span className="font-bold text-[var(--ink)]">{issue.itemTitle}:</span>{" "}
                                {issue.hint}
                              </li>
                            ))}
                          </ul>
                          <p className="text-[10px] text-[var(--ink-3)]">
                            Tip: Click <span className="font-bold text-[var(--ink)]">Improve Bullet (AI)</span> on any card below to rewrite it with the XYZ formula.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </details>
            </div>

            {/* 1. Accent Color, Icon Style & Font Picker */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                  Template Color, Icons &amp; Style
                </p>
                <select
                  aria-label="ATS Resume Font Style"
                  value={data.templateStyle}
                  onChange={(e) =>
                    updateData((prev) => ({
                      ...prev,
                      templateStyle: e.target.value as AtsResumeTemplateStyle,
                    }))
                  }
                  className="rounded border border-[var(--ink)] bg-[var(--surface)] px-2 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <option value="modern_executive">Modern Executive (Default)</option>
                  <option value="google_navy_serif">Classic Executive Serif</option>
                  <option value="classic_serif">Black Monochrome Serif</option>
                </select>
              </div>

              {/* Color Swatches + Custom Color Input */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-[var(--ink-2)]">
                  Accent Color:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {ATS_COLOR_PRESETS.map((c) => {
                    const active =
                      data.accentColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.id}
                        type="button"
                        title={c.label}
                        aria-label={`Select resume color ${c.label}`}
                        onClick={() =>
                          updateData((p) => ({ ...p, accentColor: c.hex }))
                        }
                        className={`h-6 w-6 rounded-full border-2 cursor-pointer transition-transform ${
                          active
                            ? "border-[var(--ink)] scale-110 ring-2 ring-[var(--accent)]/40"
                            : "border-black/25 hover:scale-105"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                  <label
                    className="inline-flex items-center gap-1 rounded border border-[var(--line-mid)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                    title="Pick any custom hex color"
                  >
                    <span>Custom</span>
                    <input
                      type="color"
                      aria-label="Pick custom resume accent color"
                      value={accentHex}
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          accentColor: e.target.value,
                        }))
                      }
                      className="h-4 w-5 border-0 bg-transparent p-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Icon Style Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[var(--line-soft)]">
                <label className="space-y-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                    Contact &amp; Project Icons
                  </span>
                  <select
                    aria-label="Resume Icon Style"
                    value={data.iconStyle}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        iconStyle: e.target.value as AtsIconStyle,
                      }))
                    }
                    className="w-full rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    <option value="clean_icons">Clean Icons (Email, Phone, Pin, In)</option>
                    <option value="minimal_dots">Minimal Dots Only</option>
                    <option value="plain_ats">Plain Text ATS (No Icons)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 pt-4 font-bold text-[11px] text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.showProjectLinks}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        showProjectLinks: e.target.checked,
                      }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span>Show external link icon on projects</span>
                </label>
              </div>

              {/* Section Order & Toggles (collapsible to bring Contact & Projects above the fold) */}
              <details className="group pt-1.5 border-t border-[var(--line-soft)]">
                <summary className="flex items-center justify-between gap-2 cursor-pointer select-none list-none py-0.5">
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-2)] group-hover:text-[var(--ink)]">
                    Section Order &amp; Visibility
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-3)]">
                    <span className="group-open:hidden">▾ Customize</span>
                    <span className="hidden group-open:inline">▴ Hide</span>
                  </span>
                </summary>
                <div className="mt-2 space-y-1">
                {data.sectionOrder.map((key, idx) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1"
                  >
                    <label className="inline-flex items-center gap-2 font-bold text-[var(--ink)] cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={Boolean(data.enabledSections[key])}
                        onChange={(e) =>
                          updateData((prev) => ({
                            ...prev,
                            enabledSections: {
                              ...prev.enabledSections,
                              [key]: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[var(--accent)]"
                      />
                      <span className="truncate">{ATS_SECTION_LABELS[key]}</span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        aria-label={`Move ${ATS_SECTION_LABELS[key]} up`}
                        className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.sectionOrder.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        aria-label={`Move ${ATS_SECTION_LABELS[key]} down`}
                        className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
                </div>
              </details>
            </div>

            {/* 2. Header Identity & Contact Bar */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] p-2.5 space-y-2">
              <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                Header Identity &amp; Contact Row
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Full Name
                  </span>
                  <input
                    type="text"
                    value={data.fullName}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, fullName: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Role / Degree Tagline
                  </span>
                  <input
                    type="text"
                    value={data.headlineRole}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        headlineRole: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Email
                  </span>
                  <input
                    type="email"
                    value={data.email}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, email: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Phone
                  </span>
                  <input
                    type="text"
                    value={data.phone}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    City / Location
                  </span>
                  <input
                    type="text"
                    value={data.locationText}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        locationText: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="font-mono text-[10px] font-bold text-[var(--ink-3)]">
                    Links (separate with | )
                  </span>
                  <input
                    type="text"
                    value={data.links}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        links: sanitizeResumeLinksText(e.target.value),
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </label>
              </div>
            </div>

            {/* 3. Summary (Optional) */}
            {data.enabledSections.summary && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Summary (Tip: wrap words in **bold** to highlight)
                </span>
                <textarea
                  rows={2}
                  value={data.summaryText}
                  onChange={(e) =>
                    updateData((p) => ({ ...p, summaryText: e.target.value }))
                  }
                  className="rl-input !py-1.5 text-xs w-full"
                />
              </label>
            )}

            {/* 4. Dynamic Work Experience & Projects */}
            {(["experience", "projects"] as const).map((secKey) => {
              if (!data.enabledSections[secKey]) return null;
              const listKey =
                secKey === "experience" ? "experiences" : "projects";
              const items = data[listKey];
              return (
                <div
                  key={secKey}
                  className="space-y-2 rounded-[var(--r)] border border-[var(--line-mid)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                      {ATS_SECTION_LABELS[secKey]} ({items.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addItem(listKey)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)] px-2 py-0.5 text-[10.5px] font-extrabold cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add {secKey === "experience" ? "Role" : "Project"}
                    </button>
                  </div>

                  {items.map((item, itemIdx) => (
                    <div
                      key={item.id}
                      className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateItem(listKey, item.id, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Company or Project Title"
                          className="rl-input !py-1 text-xs flex-1 min-w-[140px]"
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={itemIdx === 0}
                            onClick={() => moveItem(listKey, itemIdx, -1)}
                            aria-label={`Move ${item.title} up`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[var(--line-mid)] bg-[var(--surface)] p-1 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={itemIdx === items.length - 1}
                            onClick={() => moveItem(listKey, itemIdx, 1)}
                            aria-label={`Move ${item.title} down`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[var(--line-mid)] bg-[var(--surface)] p-1 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateItem(listKey, item)}
                            aria-label={`Duplicate ${item.title}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[var(--line-mid)] bg-[var(--surface)] p-1 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(listKey, item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 rounded border border-[#d4291b]/50 bg-[var(--surface)] p-1 text-[#d4291b] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <input
                          type="text"
                          value={item.subtitleOrStack}
                          onChange={(e) =>
                            updateItem(listKey, item.id, {
                              subtitleOrStack: e.target.value,
                            })
                          }
                          placeholder="Role / Stack"
                          className="rl-input !py-1 text-xs w-full"
                        />
                        <input
                          type="text"
                          value={item.location ?? ""}
                          onChange={(e) =>
                            updateItem(listKey, item.id, {
                              location: e.target.value,
                            })
                          }
                          placeholder="Location"
                          className="rl-input !py-1 text-xs w-full"
                        />
                        <input
                          type="text"
                          value={item.dateOrMeta}
                          onChange={(e) =>
                            updateItem(listKey, item.id, {
                              dateOrMeta: e.target.value,
                            })
                          }
                          placeholder="Dates (e.g. July 2025 - Dec 2025)"
                          className="rl-input !py-1 text-xs w-full"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={item.bullets.join("\n")}
                        onChange={(e) =>
                          updateItem(listKey, item.id, {
                            bullets: e.target.value.split("\n"),
                          })
                        }
                        placeholder="Bullets with **bold tech** & numbers (1 per line)"
                        className="rl-input !py-1 text-xs w-full"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Insert sample bullet for ${item.title}`}
                          value=""
                          onChange={(e) => {
                            if (!e.target.value) return;
                            updateItem(listKey, item.id, {
                              bullets: [
                                ...item.bullets.filter((b) => b.trim()),
                                e.target.value,
                              ],
                            });
                          }}
                          className="flex-1 min-w-[150px] rounded border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-bold text-[var(--ink)] cursor-pointer"
                        >
                          <option value="">+ Insert proven ATS bullet...</option>
                          {ATS_BULLET_SUGGESTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b.replace(/\*\*/g, "").slice(0, 65)}...
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={improvingItemId === item.id}
                          onClick={() => void improveBulletsWithAi(listKey, item)}
                          className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--surface)] hover:border-[var(--accent)] px-2 py-1 text-[10.5px] font-extrabold text-[var(--ink)] cursor-pointer shrink-0"
                        >
                          {improvingItemId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                          )}
                          Improve Bullet (AI)
                        </button>
                      </div>
                      {aiBulletMeta[item.id] && (
                        <div className="pt-1">
                          <AiSourceBadge
                            aiSource={aiBulletMeta[item.id].aiSource}
                            personalKeyError={aiBulletMeta[item.id].personalKeyError}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}

            {/* 5. Education */}
            {data.enabledSections.education && (
              <div className="space-y-1.5 rounded-[var(--r)] border border-[var(--line-mid)] p-2.5">
                <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                  Education
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="University / College"
                    value={data.educationSchool}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        educationSchool: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                  <input
                    type="text"
                    placeholder="City / Country"
                    value={data.educationLocation}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        educationLocation: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Degree & CGPA (e.g. B.Tech CSE - 8.7/10)"
                    value={data.educationDegree}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        educationDegree: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                  <input
                    type="text"
                    placeholder="Years (e.g. 2022 - 2026)"
                    value={data.educationYears}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        educationYears: e.target.value,
                      }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </div>
              </div>
            )}

            {/* 6. Technical Skills */}
            {data.enabledSections.skills && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Skills (Format as Category: Skill 1, Skill 2 — 1 per line)
                </span>
                <textarea
                  rows={3}
                  value={data.skillsLines.join("\n")}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      skillsLines: e.target.value.split("\n"),
                    }))
                  }
                  className="rl-input !py-1.5 text-xs w-full"
                />
              </label>
            )}

            {/* 7. Achievements */}
            {data.enabledSections.achievements && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Achievements (1 per line — supports **bold**)
                </span>
                <textarea
                  rows={2}
                  value={data.achievements.join("\n")}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      achievements: e.target.value.split("\n"),
                    }))
                  }
                  className="rl-input !py-1.5 text-xs w-full"
                />
              </label>
            )}
          </div>

          {/* Right Single-Screen True A4 Sheet Preview */}
          <div
            className={`lg:col-span-7 lg:max-h-[calc(100dvh-145px)] lg:overflow-y-auto rl-sidebar-scroll print:!max-h-none print:!overflow-visible ${
              mobilePane === "preview" ? "block" : "hidden lg:block"
            }`}
          >
            <div
              className="rl-ats-resume-sheet w-full max-w-[740px] lg:min-h-[1046px] print:min-h-0 mx-auto rounded-[var(--r-lg)] border-2 border-[#181816] bg-white text-[#111111] px-4 py-5 sm:px-8 sm:py-6 shadow-2xl overflow-hidden print:overflow-visible"
              style={{ fontFamily: sheetFontFamily }}
            >
              <div
                ref={sheetInnerRef}
                className="rl-ats-resume-inner w-full"
                style={{
                  zoom:
                    typeof window !== "undefined" && window.innerWidth < 1024
                      ? 1
                      : a4Fit.fitScale,
                }}
              >
              {/* Centered Header + Tagline + Selectable Contact Icons */}
              <header className="text-center space-y-1 pb-1.5">
                <h2 className="text-[22px] sm:text-[25px] font-bold tracking-tight text-[#111111] break-words leading-tight">
                  {data.fullName || "Your Full Name"}
                </h2>
                {data.headlineRole.trim() && (
                  <p className="text-[10.5px] sm:text-[11px] font-medium text-[#374151] break-words">
                    {data.headlineRole}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-0.5 text-[10px] text-[#222222]">
                  {data.email.trim() && (
                    <span className="inline-flex items-center gap-1 max-w-full min-w-0">
                      {data.iconStyle === "clean_icons" && (
                        <Mail
                          className="h-3 w-3 shrink-0"
                          style={{ color: accentHex }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="break-all">{data.email.trim()}</span>
                    </span>
                  )}

                  {data.phone.trim() && (
                    <span className="inline-flex items-center gap-1 max-w-full min-w-0">
                      {data.iconStyle === "minimal_dots" && (
                        <span className="hidden sm:inline text-[#9ca3af]">•</span>
                      )}
                      {data.iconStyle === "plain_ats" && (
                        <span className="hidden sm:inline text-[#9ca3af]">|</span>
                      )}
                      {data.iconStyle === "clean_icons" && (
                        <Phone
                          className="h-3 w-3 shrink-0"
                          style={{ color: accentHex }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{data.phone.trim()}</span>
                    </span>
                  )}

                  {data.locationText.trim() && (
                    <span className="inline-flex items-center gap-1 max-w-full min-w-0">
                      {data.iconStyle === "minimal_dots" && (
                        <span className="hidden sm:inline text-[#9ca3af]">•</span>
                      )}
                      {data.iconStyle === "plain_ats" && (
                        <span className="hidden sm:inline text-[#9ca3af]">|</span>
                      )}
                      {data.iconStyle === "clean_icons" && (
                        <MapPin
                          className="h-3 w-3 shrink-0"
                          style={{ color: accentHex }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{data.locationText.trim()}</span>
                    </span>
                  )}

                  {parsedLinkItems.map((linkStr, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1 max-w-full min-w-0">
                      {data.iconStyle === "minimal_dots" && (
                        <span className="hidden sm:inline text-[#9ca3af]">•</span>
                      )}
                      {data.iconStyle === "plain_ats" && (
                        <span className="hidden sm:inline text-[#9ca3af]">|</span>
                      )}
                      {data.iconStyle === "clean_icons" &&
                        (/linkedin/i.test(linkStr) ? (
                          <Linkedin
                            className="h-3 w-3 shrink-0"
                            style={{ color: accentHex }}
                            aria-hidden="true"
                          />
                        ) : (
                          <Globe
                            className="h-3 w-3 shrink-0"
                            style={{ color: accentHex }}
                            aria-hidden="true"
                          />
                        ))}
                      <span className="break-all">{linkStr}</span>
                    </span>
                  ))}
                </div>
              </header>

              {/* Resume Body Sections */}
              <div
                className="flex flex-col"
                style={{ rowGap: `${a4Fit.sectionGapPx}px` }}
              >
                {data.sectionOrder.map((key) => renderSheetSection(key))}
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
