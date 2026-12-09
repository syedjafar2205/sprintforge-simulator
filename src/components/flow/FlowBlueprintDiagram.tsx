"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import type { SprintFlowStageMeta, SprintFlowStep } from "../../domain/sprint-flow";
import { Card, Label, Mark } from "../roleloop/ui";

export function FlowBlueprintDiagram({
  stages,
  steps,
  activeStageNumber,
  activeRoleId,
  studentRoleId,
  onSelectStage,
  onClearStage,
  onSelectRole,
}: {
  stages: SprintFlowStageMeta[];
  steps: SprintFlowStep[];
  activeStageNumber: 0 | 1 | 2 | 3 | 4 | 5;
  activeRoleId: string;
  studentRoleId: string;
  onSelectStage: (stageNumber: 1 | 2 | 3 | 4 | 5) => void;
  onClearStage?: () => void;
  onSelectRole?: (roleId: string) => void;
}) {
  const displayedStages =
    activeStageNumber === 0
      ? stages
      : stages.filter((st) => st.stageNumber === activeStageNumber);

  return (
    <Card className="p-4 sm:p-5 bg-[var(--surface)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>Visual SDLC Architecture Blueprint · End-to-End Handoff Flow</Label>
        <div className="flex flex-wrap items-center gap-1.5">
          {onClearStage && (
            <button
              type="button"
              onClick={onClearStage}
              className={`rounded-[var(--r-sm)] border px-2 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                activeStageNumber === 0
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                  : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              }`}
            >
              All 5 Stages
            </button>
          )}
          {stages.map((st) => {
            const active = activeStageNumber === st.stageNumber;
            return (
              <button
                key={st.stageNumber}
                type="button"
                onClick={() => onSelectStage(st.stageNumber)}
                className={`rounded-[var(--r-sm)] border px-2 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--ink)] bg-[var(--yellow)] text-[#111] shadow-[var(--sh-sm)]"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
              >
                {st.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused Stage View (shows ONLY selected stage when filtered, or all 5 stages when All 5 Stages is active) */}
      <div
        className={
          displayedStages.length === 1
            ? "grid grid-cols-1 gap-2.5 items-stretch"
            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-stretch"
        }
      >
        {displayedStages.map((st, idx) => {
          const stageRoles = steps.filter((s) => s.stageNumber === st.stageNumber);
          const containsSelected = stageRoles.some((r) => r.roleId === activeRoleId);
          const containsStudent = stageRoles.some((r) => r.roleId === studentRoleId);
          const isFiltered = activeStageNumber === st.stageNumber;

          return (
            <div key={st.stageNumber} className="flex items-stretch gap-1.5 min-w-0">
              <div
                onClick={() => onSelectStage(st.stageNumber)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectStage(st.stageNumber);
                  }
                }}
                className={`flex-1 min-w-0 text-left rounded-[var(--r)] border-2 p-3 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isFiltered || containsSelected
                    ? "border-[var(--ink)] bg-[var(--yellow)]/35 shadow-[var(--sh-sm)]"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] font-black uppercase text-[var(--accent)]">
                      {st.shortLabel}
                    </span>
                    {containsStudent && (
                      <Mark color="acid" className="text-[9px]">
                        Your Seat
                      </Mark>
                    )}
                  </div>
                  <p className="text-[11px] font-bold text-[var(--ink)] leading-snug">
                    {st.tagline}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--line-soft)]">
                  {stageRoles.map((r) => (
                    <button
                      key={r.roleId}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onSelectRole) {
                          onSelectRole(r.roleId);
                        } else {
                          onSelectStage(st.stageNumber);
                        }
                      }}
                      className={`rounded px-1.5 py-0.5 text-[9px] font-mono font-bold border transition-colors ${
                        r.roleId === activeRoleId
                          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                          : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {r.stepNumber}. {r.roleDef.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {idx < displayedStages.length - 1 && (
                <div className="hidden lg:flex items-center justify-center shrink-0 text-[var(--ink-2)]">
                  <ArrowRight className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
