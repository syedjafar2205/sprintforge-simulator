"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  FileText,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  ATS_SECTION_LABELS,
  buildDefaultAtsResumeData,
  evaluateAtsResumeScore,
  type AtsResumeData,
  type AtsResumeItem,
  type AtsResumeSectionKey,
  type AtsResumeTemplateStyle,
  type DefaultAtsResumeSeed,
} from "../../domain/ats-resume";

export interface AtsResumeStudioModalProps {
  open: boolean;
  onClose: () => void;
  seed: DefaultAtsResumeSeed;
}

export function AtsResumeStudioModal({
  open,
  onClose,
  seed,
}: AtsResumeStudioModalProps) {
  const storageKey = `roleloop_ats_resume_v2:${seed.username}`;
  const defaultData = useMemo(() => buildDefaultAtsResumeData(seed), [seed]);
  const [data, setData] = useState<AtsResumeData>(defaultData);
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("preview");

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
              ? "TECH COMPANY INC."
              : "FULL-STACK WEB APPLICATION",
          subtitleOrStack:
            listKey === "experiences"
              ? "Software Engineering Intern"
              : "TypeScript, PostgreSQL, REST APIs",
          location: "India · Remote",
          dateOrMeta: "2026",
          bullets: [
            "Built automated API workflow improving response latency by 40% with 100% test verification.",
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

  function handlePrintAtsResume() {
    if (typeof window === "undefined") return;
    document.body.setAttribute("data-print-resume", "1");
    const cleanup = () => {
      document.body.removeAttribute("data-print-resume");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  if (!open || typeof document === "undefined") return null;

  const audit = evaluateAtsResumeScore(data);
  const isNavy = data.templateStyle === "google_navy_serif";
  const headingColor = isNavy ? "#0A2463" : "#111111";
  const sheetFontFamily =
    data.templateStyle === "modern_sans"
      ? "system-ui, -apple-system, 'Segoe UI', sans-serif"
      : "Georgia, 'Times New Roman', serif";

  const sectionHeaderStyle: React.CSSProperties = {
    color: headingColor,
    borderBottomColor: headingColor,
  };

  const renderSheetSection = (key: AtsResumeSectionKey) => {
    if (!data.enabledSections[key]) return null;

    if (key === "summary" && data.summaryText.trim()) {
      return (
        <section key="summary" className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            OBJECTIVE
          </h3>
          <p className="text-[11.5px] leading-relaxed text-[#1a1a1a]">
            {data.summaryText}
          </p>
        </section>
      );
    }

    if (key === "education") {
      return (
        <section key="education" className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            EDUCATION
          </h3>
          <div className="space-y-0.5 text-[11.5px] leading-snug text-[#111]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="uppercase">{data.educationSchool}</strong>
              {data.educationLocation && <strong>{data.educationLocation}</strong>}
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#222]">
              <span>{data.educationDegree}</span>
              <span className="italic">{data.educationYears}</span>
            </div>
          </div>
        </section>
      );
    }

    if (key === "experience" && data.experiences.length > 0) {
      return (
        <section key="experience" className="space-y-2">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            EXPERIENCE
          </h3>
          {data.experiences.map((exp) => (
            <div key={exp.id} className="space-y-1 text-[11.5px] leading-snug">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#111]">
                <strong className="uppercase">{exp.title}</strong>
                {exp.location && <strong>{exp.location}</strong>}
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#222]">
                <span>{exp.subtitleOrStack}</span>
                <span className="italic">{exp.dateOrMeta}</span>
              </div>
              <ul className="list-disc pl-6 space-y-0.5 text-[#1a1a1a]">
                {exp.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      );
    }

    if (key === "projects" && data.projects.length > 0) {
      return (
        <section key="projects" className="space-y-2">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            PROJECTS
          </h3>
          {data.projects.map((proj) => (
            <div key={proj.id} className="space-y-0.5 text-[11.5px] leading-snug">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[#111]">
                <strong className="uppercase">{proj.title}</strong>
                <span className="italic text-[#333]">
                  {[proj.subtitleOrStack, proj.dateOrMeta].filter(Boolean).join(" · ")}
                </span>
              </div>
              <ul className="list-disc pl-6 space-y-0.5 text-[#1a1a1a]">
                {proj.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      );
    }

    if (key === "skills" && data.skillsLines.some((s) => s.trim())) {
      const cleanSkills = data.skillsLines
        .map((s) => s.trim())
        .filter(Boolean);
      return (
        <section key="skills" className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            SKILLS
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5 list-disc pl-6 text-[11.5px] leading-snug text-[#1a1a1a]">
            {cleanSkills.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      );
    }

    if (key === "achievements" && data.achievements.some((a) => a.trim())) {
      return (
        <section key="achievements" className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={sectionHeaderStyle}
          >
            ACHIEVEMENTS &amp; VERIFIED PROOF
          </h3>
          <ul className="list-disc pl-6 space-y-0.5 text-[11.5px] leading-snug text-[#1a1a1a]">
            {data.achievements
              .filter((a) => a.trim())
              .map((a, i) => (
                <li key={i}>{a}</li>
              ))}
          </ul>
        </section>
      );
    }

    return null;
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="1-Page ATS Resume Preview"
      className="rl-ats-resume-portal fixed inset-0 z-[72] bg-black/70 overflow-y-auto p-2.5 sm:p-5 flex items-start justify-center"
    >
      <div className="w-full max-w-[1160px] space-y-3">
        {/* Top Studio Header & Live 100/100 ATS Audit Bar (Hidden when printing) */}
        <div className="print:hidden rounded-[var(--r-lg)] border-2 border-[#181816] bg-[var(--surface)] p-3 sm:p-4 shadow-2xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-[var(--r-sm)] border-2 border-[#181816] px-2.5 py-0.5 font-mono text-xs font-black tabular-nums ${
                  audit.score >= 90
                    ? "bg-[var(--acid)] text-[#111]"
                    : audit.score >= 70
                      ? "bg-[var(--yellow)] text-[#111]"
                      : "bg-[var(--coral)] text-[#111]"
                }`}
              >
                {audit.score} / 100 ATS READY
              </span>
              <span className="text-xs font-bold text-[var(--ink-2)] flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" />
                Editable 1-Page Executive ATS Resume
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetToProof}
                className="btn press !h-8 !px-2.5 text-xs"
                title="Reset to RoleLoop verified proof"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync RoleLoop Proof</span>
              </button>
              <button
                type="button"
                onClick={handlePrintAtsResume}
                className="btn btn-primary press !h-8 !px-3 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save 1-Page PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close ATS Resume Preview"
                className="btn press !h-8 !px-2.5 text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
            <div className="flex flex-wrap gap-1.5 text-[10.5px] font-bold">
              {audit.checks.map((c) => (
                <span
                  key={c.id}
                  title={c.tip}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border border-[var(--ink)] ${
                    c.ok ? "bg-[var(--acid)]/65 text-[#111]" : "bg-[var(--coral)]/45 text-[var(--ink)]"
                  }`}
                >
                  {c.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {c.label}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-0.5 w-full lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePane("edit")}
                className={`h-8 rounded text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                  mobilePane === "edit" ? "bg-[var(--accent)] text-white" : "text-[var(--ink-2)]"
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Elements &amp; Text
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("preview")}
                className={`h-8 rounded text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
                  mobilePane === "preview" ? "bg-[var(--accent)] text-white" : "text-[var(--ink-2)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Preview 1-Page Sheet
              </button>
            </div>
          </div>
        </div>

        {/* Split Studio: Left Editor | Right Printable A4 Sheet */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left Editor Panel */}
          <div
            className={`print:hidden lg:col-span-5 rounded-[var(--r-lg)] border-2 border-[#181816] bg-[var(--surface)] p-3.5 sm:p-4 shadow-xl space-y-3.5 text-xs ${
              mobilePane === "edit" ? "block" : "hidden lg:block"
            }`}
          >
            {/* 1. Template Style & Section Elements Order/Toggle */}
            <div className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                  Resume Sections &amp; Template Style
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
                  <option value="google_navy_serif">Google Navy Serif</option>
                  <option value="classic_serif">Classic Black Serif</option>
                  <option value="modern_sans">Modern Clean Sans</option>
                </select>
              </div>

              <div className="space-y-1">
                {data.sectionOrder.map((key, idx) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1.5"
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
                        className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.sectionOrder.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        aria-label={`Move ${ATS_SECTION_LABELS[key]} down`}
                        className="rounded border border-[var(--line-mid)] bg-[var(--paper-2)] p-1 disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Header Contact Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Full Name / Headline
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
              <label className="space-y-1">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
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
              <label className="space-y-1">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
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
              <label className="space-y-1">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Links (GitHub / LinkedIn / Proof)
                </span>
                <input
                  type="text"
                  value={data.links}
                  onChange={(e) =>
                    updateData((p) => ({ ...p, links: e.target.value }))
                  }
                  className="rl-input !py-1.5 text-xs w-full"
                />
              </label>
            </div>

            {/* 3. Objective / Summary */}
            {data.enabledSections.summary && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Objective / Summary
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

            {/* 4. Education */}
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
                      updateData((p) => ({ ...p, educationSchool: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                  <input
                    type="text"
                    placeholder="City / Location"
                    value={data.educationLocation}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, educationLocation: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Degree & CGPA"
                    value={data.educationDegree}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, educationDegree: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                  <input
                    type="text"
                    placeholder="Years / Graduation"
                    value={data.educationYears}
                    onChange={(e) =>
                      updateData((p) => ({ ...p, educationYears: e.target.value }))
                    }
                    className="rl-input !py-1.5 text-xs w-full"
                  />
                </div>
              </div>
            )}

            {/* 5. Technical Skills */}
            {data.enabledSections.skills && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Skills (1 bullet per line — rendered in 2 columns)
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

            {/* 6. Dynamic Experiences & Projects */}
            {(["experience", "projects"] as const).map((secKey) => {
              if (!data.enabledSections[secKey]) return null;
              const listKey = secKey === "experience" ? "experiences" : "projects";
              const items = data[listKey];
              return (
                <div key={secKey} className="space-y-2 rounded-[var(--r)] border border-[var(--line-mid)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-3)]">
                      {ATS_SECTION_LABELS[secKey]} ({items.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addItem(listKey)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--ink)] bg-[var(--yellow)] text-[#111] px-2 py-0.5 text-[10.5px] font-extrabold cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add {secKey === "experience" ? "Role" : "Project"}
                    </button>
                  </div>

                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateItem(listKey, item.id, { title: e.target.value })
                          }
                          placeholder="Company or Project Title"
                          className="rl-input !py-1 text-xs flex-1 min-w-0"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(listKey, item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="rounded border border-[var(--ink)] bg-[var(--surface)] p-1 text-[var(--coral)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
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
                          placeholder="Dates"
                          className="rl-input !py-1 text-xs w-full"
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={item.bullets.join("\n")}
                        onChange={(e) =>
                          updateItem(listKey, item.id, {
                            bullets: e.target.value.split("\n"),
                          })
                        }
                        placeholder="Action-verb bullets with numbers (1 per line)"
                        className="rl-input !py-1 text-xs w-full"
                      />
                    </div>
                  ))}
                </div>
              );
            })}

            {/* 7. Achievements */}
            {data.enabledSections.achievements && (
              <label className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Achievements &amp; Certifications (1 per line)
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

          {/* Right Live Executive A4 Sheet (Google Navy Serif Default) */}
          <div
            className={`lg:col-span-7 ${
              mobilePane === "preview" ? "block" : "hidden lg:block"
            }`}
          >
            <div
              className="rl-ats-resume-sheet w-full max-w-[780px] mx-auto rounded-[var(--r-lg)] border-2 border-[#181816] bg-white text-[#111] p-6 sm:p-10 shadow-2xl space-y-3.5"
              style={{ fontFamily: sheetFontFamily }}
            >
              <header className="text-center space-y-1.5 pb-1">
                <h2
                  className="text-2xl sm:text-[28px] font-bold tracking-wide uppercase break-words leading-tight"
                  style={{ color: headingColor }}
                >
                  {data.fullName || "YOUR NAME"}
                </h2>
                <p className="text-[11px] sm:text-xs text-[#222] break-words">
                  {[data.phone, data.email, data.links]
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join("  |  ")}
                </p>
              </header>

              <div className="space-y-3.5">
                {data.sectionOrder.map((key) => renderSheetSection(key))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
