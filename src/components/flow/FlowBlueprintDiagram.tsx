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
  onSelectRole,
}: {
  stages: SprintFlowStageMeta[];
  steps: SprintFlowStep[];
  activeStageNumber: 1 | 2 | 3 | 4 | 5;
  activeRoleId: string;
  studentRoleId: string;
  onSelectStage: (stageNumber: 1 | 2 | 3 | 4 | 5) => void;
  onSelectRole?: (roleId: string) => void;
}) {
  const effectiveStage = stages.some((st) => st.stageNumber === activeStageNumber)
    ? activeStageNumber
    : 1;
  const displayedStages = stages.filter((st) => st.stageNumber === effectiveStage);

  return (
    <Card className="p-4 sm:p-5 bg-[var(--surface)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>Visual SDLC Architecture Blueprint · End-to-End Handoff Flow</Label>
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Delivery stages 1 to 5">
          {stages.map((st) => {
            const active = effectiveStage === st.stageNumber;
            return (
              <button
                key={st.stageNumber}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectStage(st.stageNumber)}
                className={`rounded-[var(--r-sm)] border px-2.5 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--ink)] bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                    : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
              >
                {st.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused Stage-Wise View (only the selected Stage 1..5 is displayed at a time) */}
      <div className="grid grid-cols-1 gap-2.5 items-stretch">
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
                className={`flex-1 min-w-0 text-left rounded-[var(--r)] border-2 p-3 transition-[background-color,border-color,color,box-shadow] cursor-pointer flex flex-col justify-between gap-2 ${
                  isFiltered || containsSelected
                    ? "border-[var(--ink)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] shadow-[var(--sh-sm)]"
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
