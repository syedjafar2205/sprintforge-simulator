"use client";

import React, { useEffect } from "react";
import { Printer, X, Award, Building2, ShieldCheck } from "lucide-react";
import type { Institution } from "../../domain/types";
import type { SkillTrackHeatmapRow } from "../../domain/institute-heatmap";
import type {
  CampusLeaderboardEntry,
  DepartmentComparisonRow,
  IntegritySummary,
} from "../../domain/institute-command-center";

interface InstituteNaacReportModalProps {
  open: boolean;
  onClose: () => void;
  institution: Institution;
  analytics: {
    totalStudents: number;
    activeCount: number;
    atRiskCount: number;
    interviewReadyCount: number;
    avgRolesCovered: number;
  };
  departments: DepartmentComparisonRow[];
  heatmapRows: SkillTrackHeatmapRow[];
  topStars: CampusLeaderboardEntry[];
  integrity: IntegritySummary;
}

export function InstituteNaacReportModal({
  open,
  onClose,
  institution,
  analytics,
  departments,
  heatmapRows,
  topStars,
  integrity,
}: InstituteNaacReportModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const printCleanupRef = React.useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      printCleanupRef.current?.();
      printCleanupRef.current = null;
    };
  }, []);

  if (!open) return null;

  function handlePrintReport() {
    printCleanupRef.current?.();
    document.body.setAttribute("data-print-naac", "1");
    let timerId = 0;
    const cleanup = () => {
      window.clearTimeout(timerId);
      document.body.removeAttribute("data-print-naac");
      window.removeEventListener("afterprint", cleanup);
      printCleanupRef.current = null;
    };
    printCleanupRef.current = cleanup;
    window.addEventListener("afterprint", cleanup);
    window.print();
    timerId = window.setTimeout(cleanup, 1500);
  }

  const activePct =
    analytics.totalStudents > 0
      ? Math.round((analytics.activeCount / analytics.totalStudents) * 100)
      : 0;
  const readyPct =
    analytics.totalStudents > 0
      ? Math.round((analytics.interviewReadyCount / analytics.totalStudents) * 100)
      : 0;
  const generatedOn = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NAAC & Principal Executive Placement Report"
      className="rl-naac-report-portal fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm overflow-y-auto overscroll-contain p-2.5 sm:p-6 pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] flex justify-center items-start"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[820px] space-y-3 my-auto">
        {/* Non-print Action Bar */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="h-4 w-4 text-[#4F46E5] shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-[var(--ink)] truncate">
              NAAC / NBA &amp; Principal Executive Report
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintReport}
              className="btn press btn-primary min-h-[38px] sm:!h-8 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close executive report"
              className="btn press min-h-[38px] min-w-[38px] sm:!h-8 sm:!w-8 !p-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Executive Report Sheet */}
        <article className="rl-naac-sheet rounded-xl border border-slate-200 bg-white text-slate-900 p-5 sm:p-8 shadow-2xl space-y-6">
          {/* Header */}
          <header className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-extrabold uppercase tracking-widest text-indigo-700">
                RoleLoop Campus Placement Readiness Audit · NAAC / NBA OBE Evidence
              </p>
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                {institution.name}
              </h1>
              <p className="text-xs font-semibold text-slate-600">
                Campus Code: <span className="font-mono font-bold">{institution.code}</span> ·{" "}
                {institution.city} · Report Date: {generatedOn}
              </p>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-left sm:text-right">
              <p className="font-mono text-[10px] font-bold uppercase text-indigo-700">
                Verified Integrity Score
              </p>
              <p className="text-xl font-black text-indigo-950">
                {integrity.integrityScorePct}%
              </p>
            </div>
          </header>

          {/* 4 Executive KPI Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-slate-500">
                Enrolled Students
              </p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">
                {analytics.totalStudents}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-emerald-700">
                Active Participation
              </p>
              <p className="text-2xl font-black text-emerald-900 mt-0.5">{activePct}%</p>
              <p className="text-[11px] font-semibold text-emerald-800">
                {analytics.activeCount} active
              </p>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-indigo-700">
                Placement Ready
              </p>
              <p className="text-2xl font-black text-indigo-900 mt-0.5">
                {analytics.interviewReadyCount}
              </p>
              <p className="text-[11px] font-semibold text-indigo-800">{readyPct}% of cohort</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-amber-800">
                At-Risk Intervention
              </p>
              <p className="text-2xl font-black text-amber-950 mt-0.5">
                {analytics.atRiskCount}
              </p>
              <p className="text-[11px] font-semibold text-amber-800">
                Avg {analytics.avgRolesCovered}/14 roles
              </p>
            </div>
          </section>

          {/* Department-Wise Outcome Table */}
          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
              1. Department-Wise Placement Readiness Breakdown
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50 font-mono text-[10px] uppercase text-slate-600">
                    <th className="py-2 px-2">Department</th>
                    <th className="py-2 px-2">Students</th>
                    <th className="py-2 px-2">Active %</th>
                    <th className="py-2 px-2">Avg Readiness</th>
                    <th className="py-2 px-2">Ready (≥65%)</th>
                    <th className="py-2 px-2">At-Risk</th>
                    <th className="py-2 px-2">Top Performer</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.department} className="border-b border-slate-100">
                      <td className="py-2 px-2 font-bold text-slate-900">{d.department}</td>
                      <td className="py-2 px-2 font-mono">{d.studentCount}</td>
                      <td className="py-2 px-2 font-mono">{d.activePct}%</td>
                      <td className="py-2 px-2 font-mono font-bold text-indigo-700">
                        {d.avgReadinessPct}%
                      </td>
                      <td className="py-2 px-2 font-mono text-emerald-700">
                        {d.interviewReadyCount}
                      </td>
                      <td className="py-2 px-2 font-mono text-rose-700">{d.atRiskCount}</td>
                      <td className="py-2 px-2 font-semibold">{d.topStudentName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Skill Track Outcomes */}
          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
              2. Outcome-Based Skill Track Heatmap
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {heatmapRows.map((row) => (
                <div key={row.trackId} className="rounded-lg border border-slate-200 p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-slate-900">{row.trackLabel}</span>
                    <span className="font-mono text-xs font-black text-indigo-700">
                      {row.avgScorePct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${row.avgScorePct}%` }}
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-600 font-semibold">
                    {row.studentCount} students · {row.readyCount} strong · {row.needsFocusCount} need focus
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Top 10 Campus Placement Stars */}
          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 flex items-center gap-1.5">
              <Award className="h-4 w-4 text-amber-600" />
              3. Top 10 Verified Placement Stars
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {topStars.slice(0, 10).map((s) => (
                <div
                  key={s.userId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">
                      #{s.rank} {s.name}
                    </p>
                    <p className="text-[10.5px] text-slate-600 truncate">
                      {s.department} ({s.graduationYear}) · {s.roleName} · {s.completedTasksCount} tasks
                    </p>
                  </div>
                  <span className="font-mono font-black text-emerald-700 shrink-0">
                    {s.readinessPct}%
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Academic Integrity Footer */}
          <footer className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Integrity Audit: {integrity.duplicateCount} duplicate code alerts ·{" "}
              {integrity.pasteRiskCount} paste-risk alerts ({integrity.integrityScorePct}% clean)
            </span>
            <span className="font-mono font-bold text-slate-500">
              Verified via RoleLoop · roleloop.in
            </span>
          </footer>
        </article>
      </div>
    </div>
  );
}
