"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, GitBranch, Layers, ShieldCheck, Users } from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { RoleLoopIsoIcon, getRoleIsoIconName } from "../../components/roleloop/RoleLoopIsoIcon";
import { FlowBlueprintDiagram } from "../../components/flow/FlowBlueprintDiagram";
import { HairlineFigure } from "../../components/ui/HairlineFigure";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import type { ProjectTrack } from "../../domain/blueprints";
import {
  buildSprintDeliveryFlow,
  PRODUCT_CATALOG_GUIDES,
  SPRINT_FLOW_STAGES,
  type SprintFlowStep,
  type SquadFlowArtifactItem,
} from "../../domain/sprint-flow";
import { ROLE_CAREER_GUIDES } from "../../domain/role-guides";
import {
  getRecommendedRolesForProject,
  getRoadmapTrack,
  readLocalStudyProfile,
  STUDY_PROFILE_UPDATED_EVENT,
  type RoadmapTrackId,
  type StudyProfile,
} from "../../domain/year-roadmaps";
import type { RoleDefinition, RoleId, StudentProgress, User } from "../../domain/types";

interface DailyWorkspaceFlowPayload {
  user: User;
  progress: StudentProgress;
  roleDef: RoleDefinition;
  projectTrack: ProjectTrack & { displayName?: string };
  squadFlowArtifacts?: {
    groupName: string | null;
    artifactsByRole: Partial<Record<RoleId, SquadFlowArtifactItem>>;
  };
}

export default function SprintDeliveryFlowPage() {
  const [data, setData] = useState<DailyWorkspaceFlowPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedRoleId, setSelectedRoleId] = useState<RoleId | null>(null);
  const [viewMode, setViewMode] = useState<"plan" | "design" | "roles" | "sdlc_adlc">("plan");
  const [lifecyclePhaseIdx, setLifecyclePhaseIdx] = useState<number>(0);
  const [savingRole, setSavingRole] = useState(false);
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);
  const [savedRoadmapId, setSavedRoadmapId] = useState<RoadmapTrackId | null>(null);
  const [seatFilter, setSeatFilter] = useState<"all" | "roadmap">("all");
  const [confirmOffPathRole, setConfirmOffPathRole] = useState<RoleId | null>(null);
  const didSyncInitialStageRef = useRef(false);

  useScreenReady(Boolean(data || loadError), "Loading Team Workflow...");

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const v = sp.get("view");
      if (v === "roles" || v === "design" || v === "sdlc_adlc") {
        setViewMode(v);
      }
    } catch {
      // ignore URL search error
    }
    void fetch("/api/daily")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        if (r.status === 402) {
          window.location.href = "/pricing";
          return null;
        }
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}`);
        }
        return (await r.json()) as DailyWorkspaceFlowPayload;
      })
      .then((payload) => {
        if (!payload) return;
        setData(payload);
        setSelectedRoleId(payload.progress.roleId);
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error
            ? `Could not load Team Workflow (${err.message}).`
            : "Could not load Team Workflow."
        );
      });
  }, []);

  const activeProductGuide = useMemo(() => {
    const id = previewProductId ?? data?.projectTrack.id ?? "shopfast";
    return (
      PRODUCT_CATALOG_GUIDES.find((p) => p.id === id) ??
      PRODUCT_CATALOG_GUIDES[0]
    );
  }, [previewProductId, data]);

  const steps = useMemo<SprintFlowStep[]>(() => {
    if (!data) return [];
    const previewTrack = previewProductId
      ? {
          ...data.projectTrack,
          id: activeProductGuide.id,
          name: activeProductGuide.name,
          domain: activeProductGuide.domain,
        }
      : data.projectTrack;
    return buildSprintDeliveryFlow({
      projectTrack: previewTrack,
      sprintNumber: data.progress.sprintNumber,
      activeRoleId: data.progress.roleId,
    });
  }, [data, previewProductId, activeProductGuide]);

  const activeStep = useMemo(() => {
    if (steps.length === 0) return null;
    return (
      steps.find((s) => s.roleId === selectedRoleId) ??
      steps.find((s) => s.relationToStudent === "current") ??
      steps[0]
    );
  }, [steps, selectedRoleId]);

  const studentStep = useMemo(
    () => steps.find((s) => s.relationToStudent === "current") ?? steps[0] ?? null,
    [steps]
  );

  useEffect(() => {
    const syncRoadmap = (detail?: StudyProfile) => {
      const uid = data?.user?.id || "anon";
      const src = detail ?? readLocalStudyProfile(uid);
      if (src?.roadmapTrackId) {
        setSavedRoadmapId(src.roadmapTrackId);
      }
    };
    syncRoadmap();
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudyProfile>).detail;
      if (detail?.roadmapTrackId) syncRoadmap(detail);
    };
    window.addEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(STUDY_PROFILE_UPDATED_EVENT, onUpdate);
  }, [data?.user?.id]);

  useEffect(() => {
    if (!didSyncInitialStageRef.current && studentStep) {
      didSyncInitialStageRef.current = true;
      setStageFilter(studentStep.stageNumber);
    }
  }, [studentStep]);

  if (loadError) {
    return (
      <AppShell groupName="Team Workflow" phaseNumber={1} sprintNumber={1}>
        <Card className="p-6 max-w-lg mx-auto my-8 space-y-3 text-center">
          <Label>Connection Issue</Label>
          <p className="text-sm font-bold text-[var(--danger)]">{loadError}</p>
          <Button variant="primary" onClick={() => window.location.reload()}>
            Reload Flow
          </Button>
        </Card>
      </AppShell>
    );
  }

  if (!data || !activeStep || !studentStep) {
    return (
      <AppShell groupName="Team Workflow" phaseNumber={1} sprintNumber={1}>
        <div className="min-h-[60dvh]" aria-hidden="true" />
      </AppShell>
    );
  }

  const guide = ROLE_CAREER_GUIDES[activeStep.roleId];
  const roadmapSpec = savedRoadmapId ? getRoadmapTrack(savedRoadmapId) : null;
  const roadmapRec = savedRoadmapId
    ? getRecommendedRolesForProject(
        savedRoadmapId,
        `${activeProductGuide.name} ${activeProductGuide.domain}`
      )
    : null;
  const recommendedRoleSet = new Set<RoleId>(roadmapRec?.roles ?? []);
  const isActiveSeatOffPath = Boolean(roadmapRec && !recommendedRoleSet.has(activeStep.roleId));
  const recommendedRoleLabels = roadmapRec
    ? steps
        .filter((s) => recommendedRoleSet.has(s.roleId))
        .slice(0, 3)
        .map((s) => s.roleDef.name.replace(/ Engineer| Developer/g, ""))
    : [];

  async function handleCommitRoleToWorkspace(roleId: RoleId) {
    setSavingRole(true);
    try {
      await fetch("/api/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switch_sandbox_role", roleId }),
      });
      try {
        window.sessionStorage.removeItem("roleloop_workspace_cache_v1");
      } catch {
        // ignore storage errors
      }
    } catch {
      // proceed to workspace cleanly even if offline
    } finally {
      window.location.href = "/workspace";
    }
  }

  return (
    <AppShell
      groupName={data.projectTrack.displayName ?? data.projectTrack.name}
      phaseNumber={data.progress.projectNumber}
      sprintNumber={data.progress.sprintNumber}
      activeRoleLabel={
        data.user.roleSelected === false
          ? "Select Role First"
          : `${data.roleDef.name} · Step ${studentStep.stepNumber}/14`
      }
      activeRoleColor={data.user.roleSelected === false ? "yellow" : data.roleDef.color}
      portfolioUsername={data.user.githubUsername}
      currentUser={data.user}
    >
      <div className="space-y-4">
        {/* Edge-to-edge Sticky Top Switch Bar (solid outer surface, zero peeking corners) */}
        <div className="sticky top-[calc(var(--header-height)+env(safe-area-inset-top,0px))] z-30 -mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 py-2 bg-[var(--surface)] border-b border-[var(--line-soft)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="flex items-center gap-2 text-sm sm:text-base font-extrabold text-[var(--ink)]">
                <Users className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <span>My Team</span>
              </div>
              <div className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-bold">
                <Link
                  href="/workspace?tab=roadmap"
                  className="rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 text-[var(--ink-2)] hover:text-[var(--ink)] no-underline"
                >
                  1. My Projects
                </Link>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <span className="rounded-md bg-[var(--accent)] text-white px-2 py-0.5 font-extrabold">
                  2. My Team (Pick Role)
                </span>
                <span className="text-[var(--ink-3)]">&rarr;</span>
                <Link
                  href="/workspace"
                  className="rounded-md bg-[var(--paper-2)] border border-[var(--line-mid)] px-2 py-0.5 text-[var(--ink-2)] hover:text-[var(--ink)] no-underline"
                >
                  3. My Work
                </Link>
              </div>
            </div>

            <div
              data-tour="flow-tabs"
              role="tablist"
              aria-label="Switch workflow view"
              className="inline-flex rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 gap-1 text-xs font-extrabold overflow-x-auto no-scrollbar max-w-full"
            >
              {(
                [
                  { id: "plan", label: "Plan", icon: GitBranch },
                  { id: "design", label: "Design", icon: Layers },
                  { id: "roles", label: "Roles", icon: Users },
                  { id: "sdlc_adlc", label: "SDLC vs ADLC", icon: Bot },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const selected = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 rounded-md whitespace-nowrap active:scale-[0.98] transition-[background-color,color,transform] cursor-pointer ${
                      selected
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean Active View */}
        {viewMode === "plan" && (
          <div className="space-y-4">
            {/* Visual 5-Stage 14-Role Interactive Squad Map */}
            <div
              data-tour="flow-content"
              className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-[var(--sh-sm)] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <h2 className="headline text-sm sm:text-base text-[var(--ink)]">
                    Visual SDLC Architecture Blueprint · 14-Role Team Squad
                  </h2>
                  <p className="text-[11.5px] text-[var(--ink-2)]">
                    {roadmapSpec && recommendedRoleLabels.length > 0
                      ? `For your ${roadmapSpec.label} roadmap on ${activeProductGuide.name} — Best fit: ${recommendedRoleLabels.join(", ")}. Click any seat to inspect.`
                      : "Click any seat in the 5 sprint stages below to inspect what they build and who they hand off to."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
                  <HairlineFigure
                    name="rail"
                    size="sm"
                    label="Five-stage sprint delivery pipeline"
                    className="hidden xl:block !mx-0 !w-[108px] shrink-0"
                  />
                  {roadmapRec && (
                    <div
                      role="group"
                      aria-label="Filter team seats"
                      className="inline-flex rounded-lg border border-[var(--line-mid)] bg-[var(--paper-2)] p-0.5 text-[10.5px] font-bold"
                    >
                      <button
                        type="button"
                        onClick={() => setSeatFilter("all")}
                        className={`min-h-[40px] sm:min-h-0 rounded-md px-2.5 sm:px-2 py-1 cursor-pointer active:scale-[0.98] transition-[background-color,color,transform] ${
                          seatFilter === "all"
                            ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                            : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                        }`}
                      >
                        All 14
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatFilter("roadmap")}
                        className={`min-h-[40px] sm:min-h-0 rounded-md px-2.5 sm:px-2 py-1 cursor-pointer active:scale-[0.98] transition-[background-color,color,transform] ${
                          seatFilter === "roadmap"
                            ? "bg-[var(--accent)] text-white shadow-xs"
                            : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                        }`}
                      >
                        My Roadmap ({recommendedRoleSet.size})
                      </button>
                    </div>
                  )}
                  <span className="font-mono text-[10.5px] font-bold text-[var(--accent)]">
                    Your Seat: {studentStep.roleDef.name} (#{studentStep.stepNumber}/14)
                  </span>
                </div>
              </div>

              {/* Animated SDLC Stage Handoff Flow Strip */}
              <div
                aria-label="SDLC stage handoff flow"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
              >
                {SPRINT_FLOW_STAGES.map((stage, sIdx) => {
                  const isMyStage = studentStep.stageNumber === stage.stageNumber;
                  const isDoneStage = stage.stageNumber < studentStep.stageNumber;
                  return (
                    <React.Fragment key={`flow-strip-${stage.stageNumber}`}>
                      <button
                        type="button"
                        onClick={() => setStageFilter(stage.stageNumber)}
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 min-h-[36px] sm:min-h-0 font-mono text-[10px] font-bold whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] cursor-pointer ${
                          isMyStage
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-[var(--sh-sm)]"
                            : isDoneStage
                              ? "border-[var(--success)]/45 bg-[var(--success)]/12 text-[var(--success)]"
                              : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--accent)]"
                        }`}
                      >
                        {isMyStage && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-white learn-algo-spotlight"
                            aria-hidden="true"
                          />
                        )}
                        {stage.shortLabel}
                      </button>
                      {sIdx < SPRINT_FLOW_STAGES.length - 1 && (
                        <svg
                          viewBox="0 0 28 12"
                          className="w-6 h-3 shrink-0"
                          aria-hidden="true"
                        >
                          <path
                            d="M 1 6 L 22 6"
                            fill="none"
                            stroke={isDoneStage ? "var(--success)" : "var(--ink-3)"}
                            strokeWidth="1.35"
                            strokeLinecap="round"
                            pathLength={100}
                            className="hairline-path-draw"
                            style={{ animationDelay: `${sIdx * 65}ms` }}
                          />
                          <polyline
                            points="18,2.5 22.5,6 18,9.5"
                            fill="none"
                            stroke={isDoneStage ? "var(--success)" : "var(--ink-3)"}
                            strokeWidth="1.35"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-5 sm:overflow-visible">
                {SPRINT_FLOW_STAGES.map((stage) => {
                  const stageSteps = steps.filter((s) => s.stageNumber === stage.stageNumber);
                  const isStageActive = stageFilter === stage.stageNumber;
                  return (
                    <div
                      key={stage.stageNumber}
                      className={`w-[260px] shrink-0 snap-start sm:w-auto rounded-[10px] border p-2.5 space-y-2 transition-colors ${
                        isStageActive
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                          : "border-[var(--line-mid)] bg-[var(--paper-2)]/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink)]">
                          {stage.shortLabel}
                        </span>
                        <span className="font-mono text-[9.5px] font-bold text-[var(--ink-3)]">
                          {stageSteps.length} roles
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {stageSteps.map((st) => {
                          const isSelectedSeat = activeStep.roleId === st.roleId;
                          const isStudentSeat = studentStep.roleId === st.roleId;
                          const isFit = roadmapRec ? recommendedRoleSet.has(st.roleId) : false;
                          const isOffPath = Boolean(roadmapRec && !isFit);
                          const dimClass = isSelectedSeat
                            ? ""
                            : isOffPath
                              ? seatFilter === "roadmap"
                                ? "opacity-35 hover:opacity-90"
                                : "opacity-65 hover:opacity-100"
                              : "";
                          return (
                            <button
                              key={st.roleId}
                              type="button"
                              onClick={() => {
                                setSelectedRoleId(st.roleId);
                                setStageFilter(st.stageNumber);
                                setConfirmOffPathRole(null);
                              }}
                              className={`w-full text-left rounded-lg border px-2.5 py-2 transition-[border-color,background-color,opacity] duration-150 cursor-pointer ${dimClass} ${
                                isSelectedSeat
                                  ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-xs"
                                  : isFit
                                    ? "border-[var(--accent)]/50 bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]"
                                    : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]/50"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-black opacity-85">
                                  <RoleLoopIsoIcon name={getRoleIsoIconName(st.roleId)} size={18} />
                                  #{st.stepNumber}
                                </span>
                                {isStudentSeat ? (
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-black ${
                                      isSelectedSeat
                                        ? "bg-white/20 text-white"
                                        : "bg-[#12804a]/15 text-[#12804a] dark:text-[#6ee7b7]"
                                    }`}
                                  >
                                    YOU
                                  </span>
                                ) : isFit ? (
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-black ${
                                      isSelectedSeat
                                        ? "bg-white/20 text-white"
                                        : "bg-[var(--accent)]/12 text-[var(--accent)]"
                                    }`}
                                  >
                                    FIT
                                  </span>
                                ) : isOffPath ? (
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                      isSelectedSeat
                                        ? "bg-white/15 text-white/90"
                                        : "bg-[var(--paper-2)] text-[var(--ink-3)]"
                                    }`}
                                  >
                                    Off-path
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-xs font-extrabold leading-tight mt-0.5 truncate">
                                {st.roleDef.name}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Role Handoff & Deliverable Detail Card */}
            <div className="rounded-[var(--r-lg)] border border-[var(--line-mid)] bg-[var(--surface)] p-3.5 sm:p-5 shadow-[var(--sh-sm)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Mark color={activeStep.roleDef.color}>
                    {activeProductGuide.name} · {activeStep.roleDef.name}
                  </Mark>
                  <span className="font-mono text-[11px] font-bold text-[var(--ink-3)]">
                    Seat {activeStep.stepNumber}/14 · Primary Tool: {activeStep.toolLabel}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isActiveSeatOffPath ? "default" : "primary"}
                  disabled={savingRole}
                  onClick={() => {
                    if (isActiveSeatOffPath && confirmOffPathRole !== activeStep.roleId) {
                      setConfirmOffPathRole(activeStep.roleId);
                      return;
                    }
                    void handleCommitRoleToWorkspace(activeStep.roleId);
                  }}
                  className="w-full sm:w-auto min-h-[40px] sm:!h-8 !px-3 text-xs font-extrabold"
                >
                  Work as {activeStep.roleDef.name} &rarr;
                </Button>
              </div>
              {isActiveSeatOffPath && confirmOffPathRole === activeStep.roleId && roadmapSpec && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent)]/8 px-3.5 py-2.5 text-xs">
                  <p className="text-[var(--ink)] font-semibold">
                    <strong>{activeStep.roleDef.name}</strong> is outside your{" "}
                    <span className="font-bold text-[var(--accent)]">{roadmapSpec.label}</span> roadmap. Switch anyway?
                  </p>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={savingRole}
                      onClick={() => void handleCommitRoleToWorkspace(activeStep.roleId)}
                      className="min-h-[40px] sm:!h-7 !px-3 text-xs font-bold"
                    >
                      Switch anyway
                    </Button>
                    <button
                      type="button"
                      onClick={() => setConfirmOffPathRole(null)}
                      className="px-2 py-1 text-xs font-bold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Keep roadmap
                    </button>
                    <Link
                      href="/profile"
                      className="px-1 text-xs font-semibold text-[var(--accent)] hover:underline no-underline"
                    >
                      Change roadmap
                    </Link>
                  </div>
                </div>
              )}
              <p className="text-xs sm:text-sm font-bold text-[var(--ink)] leading-relaxed">
                {activeStep.producesArtifact}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs">
                  <span className="block font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)] mb-1">
                    Receives Input From
                  </span>
                  <span className="font-semibold text-[var(--ink)]">{activeStep.receivesFrom}</span>
                </div>
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs">
                  <span className="block font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)] mb-1">
                    Hands Off Deliverable To
                  </span>
                  <span className="font-semibold text-[var(--ink)]">{activeStep.handsOffTo}</span>
                </div>
              </div>

              {/* Rich Role Explanation & How You Work Playbook */}
              <div className="pt-3 border-t border-[var(--line-soft)] grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-7 space-y-2">
                  <div>
                    <span className="block font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                      About This Role &amp; How You Work
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-[var(--ink)] mt-0.5 leading-snug">
                      {guide.headline}
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[var(--ink-2)]">
                    {guide.dayToDay.map((item, idx) => (
                      <li key={item} className="flex items-start gap-2 leading-relaxed">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[9.5px] font-black text-[var(--accent)]">
                          {idx + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5 rounded-[10px] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
                  <span className="block font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                    Tools &amp; Output Checklist
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {guide.toolsUsed.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md border border-[var(--line-mid)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ink)]"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1 border-t border-[var(--line-soft)] space-y-1">
                    <span className="block font-mono text-[10px] font-black uppercase tracking-wider text-[#12804a] dark:text-[#6ee7b7]">
                      How to Succeed on Day 1
                    </span>
                    <p className="text-[11.5px] text-[var(--ink-2)] leading-relaxed">
                      Click <strong>Work as {activeStep.roleDef.name} →</strong> to load your exact Day 1 ticket, starter files, and unit tests for <strong>{activeProductGuide.name}</strong> in My Work.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {viewMode === "design" && (
          <Card className="p-3.5 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label>Design &amp; Data Flow</Label>
                <h2 className="headline text-lg sm:text-xl mt-0.5">
                  {activeProductGuide.name} · {activeStep.roleDef.name}
                </h2>
              </div>
              <Mark color={activeStep.roleDef.color}>{activeStep.toolLabel}</Mark>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
              {activeStep.diagramNodes.map((node, i) => (
                <div
                  key={node}
                  className={`rounded-[var(--r-sm)] border border-[var(--line-mid)] sm:border-2 sm:border-[var(--ink)] px-3 py-2 text-xs font-mono font-bold ${
                    i === 0
                      ? "bg-[var(--paper-2)] text-[var(--ink)]"
                      : i === 1
                        ? "bg-[var(--accent-soft)] text-[var(--ink)]"
                        : "bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                  }`}
                >
                  {i + 1}. {node}
                </div>
              ))}
            </div>

            <div className="rounded-[var(--r-sm)] border border-[var(--ink)]/40 sm:border-2 sm:border-[var(--ink)] bg-[#161B22] text-[#E6EDF3] p-3.5 space-y-1.5">
              <Label className="text-[10px] text-[#58A6FF]">
                {activeStep.concreteExample.label}
              </Label>
              <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#AFF5B4] overflow-x-auto">
                {activeStep.concreteExample.snippet}
              </pre>
            </div>
          </Card>
        )}

        {viewMode === "roles" && (
          <Card className="p-3.5 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="headline text-lg sm:text-xl">{activeStep.roleDef.name}</h2>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">{guide.headline}</p>
              </div>
              <Mark color={activeStep.roleDef.color}>Step {activeStep.stepNumber}/14</Mark>
            </div>

            <ul className="list-disc pl-5 text-xs space-y-1 text-[var(--ink)]">
              {guide.dayToDay.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {guide.toolsUsed.map((tool) => (
                <Mark key={tool} color="surface">
                  {tool}
                </Mark>
              ))}
            </div>
          </Card>
        )}

        {viewMode === "sdlc_adlc" && (() => {
          const phases = [
            {
              step: "Phase 1 · Scoping",
              sdlcTitle: "Requirements & PRD Spec",
              sdlcDetail: "Define exact deterministic rules, API contracts, edge-case inputs, and binary acceptance criteria.",
              sdlcArtifact: "PRD + Sprint Board Ticket + OpenAPI Contract",
              adlcTitle: "Autonomy Scoping & Risk Tier",
              adlcDetail: "Decide what the agent can do autonomously vs. what requires Human-in-the-Loop approval (read vs. write vs. money transfer).",
              adlcArtifact: "Autonomy Boundary Matrix + Action Policy",
            },
            {
              step: "Phase 2 · Architecture",
              sdlcTitle: "System & Database Schema Design",
              sdlcDetail: "Choose monolith vs microservices, SQL/NoSQL tables, caching layers, and deterministic state transitions.",
              sdlcArtifact: "ERD + Sequence Diagram + RFC",
              adlcTitle: "Cognitive Architecture & Tool Orchestration",
              adlcDetail: "Design single-agent loop vs. supervisor/worker delegation, MCP tool interfaces, and fallback routing.",
              adlcArtifact: "Agent Graph + MCP Tool Schemas",
            },
            {
              step: "Phase 3 · Build",
              sdlcTitle: "Implementation & Code Review",
              sdlcDetail: "Write typed application code, handle errors cleanly, and merge via PR review with static linting.",
              sdlcArtifact: "Typed Source Code + Approved PR",
              adlcTitle: "Context, Prompts & Memory Engineering",
              adlcDetail: "Craft structured system instructions, hybrid RAG chunking, short-term scratchpad, and compacted long-term memory.",
              adlcArtifact: "Versioned Prompt Spec + RAG Pipeline",
            },
            {
              step: "Phase 4 · Quality",
              sdlcTitle: "Deterministic Unit & Integration Tests",
              sdlcDetail: "Same input always produces the exact same output (100% pass/fail CI gate before release).",
              sdlcArtifact: "Vitest / JUnit / Playwright 100% Pass",
              adlcTitle: "Probabilistic Evals, Red Teaming & Guardrails",
              adlcDetail: "Run Golden Dataset evals (RAG Triad, LLM-as-a-Judge, trajectory checks) and prompt-injection red-team gates.",
              adlcArtifact: "Eval Score >= 90% + Zero Policy Breaches",
            },
            {
              step: "Phase 5 · Operations",
              sdlcTitle: "CI/CD Deploy & Uptime Monitoring",
              sdlcDetail: "Blue-Green/Canary rollouts tracking latency, error rate (5xx), CPU, and rollback triggers.",
              sdlcArtifact: "Metrics + Logs + Traces + On-Call Runbook",
              adlcTitle: "AgentOps, Drift Detection & Feedback Loop",
              adlcDetail: "Monitor token cost, hallucination drift, tool-call loops, and feed failed real traces back into golden eval sets.",
              adlcArtifact: "Trace Replay + Cost Guardrail + Continuous Evals",
            },
          ];
          const curPhase = phases[lifecyclePhaseIdx] ?? phases[0];
          return (
            <Card className="p-3.5 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
                    SDLC vs ADLC — Deterministic Software vs. Autonomous AI Agents
                  </h2>
                  <p className="text-xs text-[var(--ink-2)] mt-0.5">
                    Click any of the 5 lifecycle phases below to compare how real engineering teams ship traditional software vs. production AI agents.
                  </p>
                </div>
                <Mark color="blue" className="!text-[10px]">
                  <ShieldCheck className="h-3 w-3" />
                  Production Lifecycle Blueprint
                </Mark>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {phases.map((p, idx) => (
                  <button
                    key={p.step}
                    type="button"
                    onClick={() => setLifecyclePhaseIdx(idx)}
                    className={`last:col-span-2 sm:last:col-span-1 min-h-[40px] sm:min-h-0 rounded-[var(--r-sm)] border px-2.5 py-2 text-left text-xs font-extrabold active:scale-[0.98] transition-[background-color,border-color,color,transform] cursor-pointer ${
                      lifecyclePhaseIdx === idx
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-sm"
                        : "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink-2)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {p.step}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-[var(--r)] border border-[var(--line-mid)] sm:border-2 sm:border-[var(--ink)] bg-[var(--paper-2)] p-3.5 sm:p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)]">
                      Traditional SDLC · Deterministic
                    </span>
                    <Mark color="surface" className="!text-[10px]">Exact Output</Mark>
                  </div>
                  <h3 className="headline text-base text-[var(--ink)]">{curPhase.sdlcTitle}</h3>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">{curPhase.sdlcDetail}</p>
                  <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono font-bold text-[var(--ink)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                    <span>Artifact: {curPhase.sdlcArtifact}</span>
                  </div>
                </div>

                <div className="rounded-[var(--r)] border border-[var(--accent)]/60 sm:border-2 sm:border-[var(--accent)] bg-[var(--accent)]/10 p-3.5 sm:p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                      Agentic ADLC · Probabilistic + Governed
                    </span>
                    <Mark color="blue" className="!text-[10px]">Eval-Driven</Mark>
                  </div>
                  <h3 className="headline text-base text-[var(--ink)]">{curPhase.adlcTitle}</h3>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">{curPhase.adlcDetail}</p>
                  <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono font-bold text-[var(--ink)]">
                    <Bot className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    <span>Artifact: {curPhase.adlcArtifact}</span>
                  </div>
                </div>
              </div>
            </Card>
          );
        })()}
      </div>
    </AppShell>
  );
}
