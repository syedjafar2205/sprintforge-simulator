"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCode2,
  FolderGit2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  ProcessAuditEntry,
  ProcessStageState,
  QualityGateReport,
} from "../../domain/types";
import { Button, Card, Label, Mark } from "../roleloop/ui";

export function QualityGatePanel({
  report,
  stages,
  auditLog,
  projectNumber,
  sprintNumber,
  roleName,
  canViewFullGate = true,
  onRescan,
  onOpenFileInIde,
}: {
  report: QualityGateReport;
  stages: ProcessStageState[];
  auditLog: ProcessAuditEntry[];
  projectNumber: number;
  sprintNumber: number;
  roleName: string;
  canViewFullGate?: boolean;
  onRescan?: () => void;
  onOpenFileInIde?: (filePath: string) => void;
}) {
  const [subTab, setSubTab] = useState<"overview" | "issues" | "code" | "activity">(
    "overview"
  );

  if (!canViewFullGate) {
    return (
      <Card variant="accent" accentColor="yellow" className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--ink)]" />
              <Label>RoleLoop Pro Feature · Sonar Quality &amp; SDLC Tracking</Label>
            </div>
            <h2 className="headline text-2xl">
              Unlock Full Sonar Quality Gate &amp; 5-Stage Process Audits
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl">
              Your Free Starter preview scanned {report.linesOfCode} lines (Current status:{" "}
              <strong>{report.status}</strong>). Upgrade to RoleLoop Pro (₹199/mo) to inspect line-by-line security hotspots, test coverage rings, and recruiter verification exports.
            </p>
          </div>
          <Link href="/pricing" className="btn btn-primary press shrink-0">
            Unlock Pro for ₹199/mo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Card>
    );
  }

  const doneStages = stages.filter((s) => s.status === "done").length;

  return (
    <div className="space-y-5">
      {/* 5-Stage Real Process Tracking Rail */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label>Real SDLC Process Tracker · Project {projectNumber} Sprint {sprintNumber}</Label>
            <h2 className="headline text-lg sm:text-xl mt-0.5">
              End-to-End Engineering Lifecycle ({roleName})
            </h2>
          </div>
          <Mark color={doneStages === stages.length ? "acid" : "yellow"} className="whitespace-nowrap">
            {doneStages} / {stages.length} Stages Complete
          </Mark>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {stages.map((stage, idx) => {
            const bg =
              stage.status === "done"
                ? "bg-[var(--acid)] text-[#111]"
                : stage.status === "blocked"
                  ? "bg-[var(--coral)] text-[#111]"
                  : stage.status === "active"
                    ? "bg-[var(--yellow)] text-[#111]"
                    : "bg-[var(--paper-2)] text-[var(--ink-2)]";
            return (
              <div
                key={stage.id}
                className={`rounded-[var(--r)] border-2 border-[var(--ink)] p-3 space-y-1 shadow-[var(--sh-sm)] ${bg}`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-black uppercase">
                  <span>Step 0{idx + 1}</span>
                  <span>
                    {stage.status === "done"
                      ? "Done ✓"
                      : stage.status === "blocked"
                        ? "Blocked ✕"
                        : stage.status === "active"
                          ? "Active"
                          : "Pending"}
                  </span>
                </div>
                <p className="text-xs font-extrabold leading-snug">{stage.label}</p>
                <p className="text-[11px] font-semibold opacity-90 leading-snug">
                  {stage.detail}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* SonarQube-Style Code Quality Gate Verdict Header */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--line-soft)] pb-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`h-14 w-14 rounded-[var(--r)] border-2 border-[var(--ink)] flex items-center justify-center shrink-0 shadow-[var(--sh-sm)] ${
                report.status === "Passed"
                  ? "bg-[var(--acid)] text-[#111]"
                  : "bg-[var(--coral)] text-[#111]"
              }`}
            >
              {report.status === "Passed" ? (
                <ShieldCheck className="h-7 w-7" />
              ) : (
                <ShieldAlert className="h-7 w-7" />
              )}
            </div>
            <div>
              <Label>Industry-Standard Quality Gate (₹0 Client Scanner)</Label>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <h3 className="display text-2xl sm:text-3xl">{report.status}</h3>
                <Mark color="surface" className="whitespace-nowrap">
                  {report.linesOfCode} Lines of Code
                </Mark>
                {report.fixedSinceLastRun > 0 && (
                  <Mark color="mint" className="whitespace-nowrap">
                    -{report.fixedSinceLastRun} Fixed This Session
                  </Mark>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRescan && (
              <Button size="sm" variant="primary" onClick={onRescan}>
                <RefreshCw className="h-3.5 w-3.5" />
                Re-Scan Repo
              </Button>
            )}
            <Link
              href={`/workspace`}
              className="btn press !h-8 text-xs"
            >
              Back to Code Editor
            </Link>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "issues", label: `Issues (${report.issues.length})` },
              { id: "code", label: `Code Files (${report.fileSummaries.length})` },
              { id: "activity", label: `Process Activity (${auditLog.length})` },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={subTab === tab.id ? "primary" : "default"}
              onClick={() => setSubTab(tab.id)}
              className="!h-8 text-xs whitespace-nowrap"
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {subTab === "overview" && (
          <div className="space-y-4">
            {/* 3 Pillar Score Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {(
                [
                  {
                    key: "security" as const,
                    title: "Security",
                    count: report.securityIssues,
                    grade: report.securityGrade,
                    note: "SQL concatenation, eval(), XSS sinks & secrets",
                  },
                  {
                    key: "reliability" as const,
                    title: "Reliability",
                    count: report.reliabilityBugs,
                    grade: report.reliabilityGrade,
                    note: "Unhandled JSON/fetch, invalid JSON & infinite loops",
                  },
                  {
                    key: "maintainability" as const,
                    title: "Maintainability",
                    count: report.maintainabilitySmells,
                    grade: report.maintainabilityGrade,
                    note: "Deep nesting, huge functions & repeated blocks",
                  },
                ]
              ).map((pillar) => {
                const counts = report.severityCounts[pillar.key];
                const gradeBg =
                  pillar.grade === "A"
                    ? "bg-[var(--acid)] text-[#111]"
                    : pillar.grade === "B" || pillar.grade === "C"
                      ? "bg-[var(--yellow)] text-[#111]"
                      : "bg-[var(--coral)] text-[#111]";
                return (
                  <Card key={pillar.key} variant="flat" className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Label>{pillar.title}</Label>
                        <p className="text-2xl font-black mt-1">
                          {pillar.count}{" "}
                          <span className="text-xs font-bold text-[var(--ink-2)]">
                            Open issues
                          </span>
                        </p>
                      </div>
                      <span
                        className={`h-9 w-9 rounded-full border-2 border-[var(--ink)] font-black text-sm flex items-center justify-center shrink-0 ${gradeBg}`}
                      >
                        {pillar.grade}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] font-extrabold">
                      <span className="rounded border border-[var(--ink)] bg-[var(--paper-2)] py-1">
                        {counts.h} H
                      </span>
                      <span className="rounded border border-[var(--ink)] bg-[var(--paper-2)] py-1">
                        {counts.m} M
                      </span>
                      <span className="rounded border border-[var(--ink)] bg-[var(--paper-2)] py-1">
                        {counts.l} L
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-2)]">{pillar.note}</p>
                  </Card>
                );
              })}
            </div>

            {/* Bottom 4 Metrics (Accepted Issues, Coverage Ring, Duplications, Hotspots) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card variant="flat" className="p-3.5 space-y-1">
                <Label>Accepted Issues</Label>
                <p className="text-xl font-black">{report.acceptedIssues}</p>
                <p className="text-[11px] text-[var(--ink-2)]">Strict engineering standard</p>
              </Card>

              <Card variant="flat" className="p-3.5 flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <Label>Coverage</Label>
                  <p className="text-xl font-black">{report.coveragePct}%</p>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    On {report.linesToCover} lines to cover
                  </p>
                </div>
                <div
                  className="h-11 w-11 rounded-full border-2 border-[var(--ink)] flex items-center justify-center font-mono text-[11px] font-black shrink-0"
                  style={{
                    backgroundColor:
                      report.coveragePct >= 75
                        ? "var(--acid)"
                        : report.coveragePct >= 50
                          ? "var(--yellow)"
                          : "var(--coral)",
                    color: "#111",
                  }}
                >
                  {Math.round(report.coveragePct)}%
                </div>
              </Card>

              <Card variant="flat" className="p-3.5 space-y-1">
                <Label>Duplications</Label>
                <p className="text-xl font-black">{report.duplicationPct}%</p>
                <p className="text-[11px] text-[var(--ink-2)]">
                  {report.duplicationLines} duplicated lines
                </p>
              </Card>

              <Card variant="flat" className="p-3.5 space-y-1">
                <Label>Security Hotspots</Label>
                <p className="text-xl font-black">{report.securityHotspots}</p>
                <p className="text-[11px] text-[var(--ink-2)]">
                  {report.securityHotspots === 0 ? "All clear (Grade A)" : "Review hotspots tab"}
                </p>
              </Card>
            </div>
          </div>
        )}

        {subTab === "issues" && (
          <div className="space-y-2.5">
            {report.issues.length === 0 ? (
              <Card variant="accent" accentColor="acid" className="p-4 flex items-center gap-3 text-[#111]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-extrabold">
                    Zero Security, Reliability, or Maintainability Issues Found!
                  </p>
                  <p className="text-xs font-medium">
                    Your repository passes industry clean-code benchmarks and is ready for Peer PR Review.
                  </p>
                </div>
              </Card>
            ) : (
              report.issues.map((issue) => (
                <Card key={issue.id} variant="flat" className="p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Mark
                        color={
                          issue.severity === "blocker" || issue.severity === "high"
                            ? "coral"
                            : issue.severity === "medium"
                              ? "yellow"
                              : "surface"
                        }
                        className="!text-[10px]"
                      >
                        {issue.severity.toUpperCase()} · {issue.rule}
                      </Mark>
                      <span className="font-mono text-xs font-extrabold">
                        {issue.filePath}:{issue.line}
                      </span>
                    </div>
                    {onOpenFileInIde && (
                      <Button
                        size="sm"
                        onClick={() => onOpenFileInIde(issue.filePath)}
                        className="!h-7 text-[11px]"
                      >
                        Fix in VS Code &rarr;
                      </Button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--warning)]" />
                    {issue.title}
                  </p>
                  <p className="text-xs text-[var(--ink-2)]">
                    <Sparkles className="h-3.5 w-3.5 inline mr-1" />
                    {issue.beginnerHint}
                  </p>
                  {issue.snippet && (
                    <pre className="rounded bg-[#1E1E1E] text-[#F48771] p-2 text-[11px] font-mono overflow-x-auto">
                      {issue.snippet}
                    </pre>
                  )}
                </Card>
              ))
            )}
          </div>
        )}

        {subTab === "code" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--ink)] text-[10px] font-mono uppercase text-[var(--ink-2)]">
                  <th className="py-2 pr-3">File Path</th>
                  <th className="py-2 px-3">Lines</th>
                  <th className="py-2 px-3">Issues</th>
                  <th className="py-2 px-3">Grade</th>
                  <th className="py-2 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {report.fileSummaries.map((f) => (
                  <tr key={f.path} className="border-b border-[var(--line-soft)]">
                    <td className="py-2.5 pr-3 font-mono font-bold flex items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" />
                      {f.path}
                    </td>
                    <td className="py-2.5 px-3 font-mono">{f.lines}</td>
                    <td className="py-2.5 px-3 font-mono">{f.issues}</td>
                    <td className="py-2.5 px-3">
                      <Mark
                        color={f.grade === "A" ? "acid" : f.grade === "B" ? "yellow" : "coral"}
                        className="!text-[10px]"
                      >
                        Grade {f.grade}
                      </Mark>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {onOpenFileInIde && (
                        <button
                          type="button"
                          onClick={() => onOpenFileInIde(f.path)}
                          className="font-extrabold underline text-xs"
                        >
                          Edit File
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "activity" && (
          <div className="space-y-2">
            {auditLog.length === 0 ? (
              <p className="text-xs text-[var(--ink-2)] py-3">
                Edit files, run unit tests, or re-scan Quality Gate to record timestamped SDLC process events.
              </p>
            ) : (
              auditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-[var(--r)] border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
                    <span className="font-extrabold">{entry.action}</span>
                    <span className="text-[var(--ink-2)] truncate">{entry.summary}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-[var(--ink-3)]">
                    {entry.badge && <Mark color="mint" className="!text-[9px]">{entry.badge}</Mark>}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
