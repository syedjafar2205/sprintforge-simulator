"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  GitBranch,
  Lock,
  Wrench,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import {
  FLOW_WALKTHROUGH_STEPS,
  LobbyTourButton,
  LobbyWalkthrough,
  useFirstTimeScreenTour,
} from "../../components/roleloop/LobbyWalkthrough";
import { FlowBlueprintDiagram } from "../../components/flow/FlowBlueprintDiagram";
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
  const [viewMode, setViewMode] = useState<"pipeline" | "roles" | "products">("pipeline");
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<null | "product" | "role">(null);
  const [flowTourOpen, setFlowTourOpen, closeFlowTour] = useFirstTimeScreenTour(
    "flow",
    Boolean(data),
    data?.user.id
  );
  const dropdownBarRef = useRef<HTMLDivElement>(null);
  const didSyncInitialStageRef = useRef(false);

  useScreenReady(Boolean(data || loadError), "Loading Team Workflow...");

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownBarRef.current && !dropdownBarRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenDropdown(null);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const v = sp.get("view");
      if (v === "roles" || v === "products") {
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

  const squadArtifactsMap = data?.squadFlowArtifacts?.artifactsByRole ?? {};
  const liveArtifactsCount = Object.keys(squadArtifactsMap).length;
  const activeLiveArtifact = activeStep ? squadArtifactsMap[activeStep.roleId] : undefined;

  const visibleStages = useMemo(
    () => SPRINT_FLOW_STAGES.filter((st) => st.stageNumber === stageFilter),
    [stageFilter]
  );

  useEffect(() => {
    if (!didSyncInitialStageRef.current && studentStep) {
      didSyncInitialStageRef.current = true;
      setStageFilter(studentStep.stageNumber);
    }
  }, [studentStep]);

  function stepRelative(delta: -1 | 1) {
    if (!activeStep || steps.length === 0) return;
    const nextIdx = Math.max(0, Math.min(steps.length - 1, activeStep.stepNumber - 1 + delta));
    const target = steps[nextIdx];
    if (target) {
      setSelectedRoleId(target.roleId);
      setStageFilter(target.stageNumber);
    }
  }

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
        <div className="min-h-[60vh]" aria-hidden="true" />
      </AppShell>
    );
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
        {/* Clean Minimal Page Header */}
        <div className="rounded-[var(--r-lg)] border-2 border-[var(--ink)] border-l-[6px] bg-[var(--surface)] px-4 py-3 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-[var(--ink-2)]">
              <span>Project {data.progress.projectNumber}/100 · Sprint {data.progress.sprintNumber}/5</span>
              {liveArtifactsCount > 0 && (
                <Mark color="mint">
                  Live Proof: {liveArtifactsCount}/14
                </Mark>
              )}
            </div>
            <h1 className="headline text-lg sm:text-xl flex items-center gap-2">
              <GitBranch className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span>
                {viewMode === "roles"
                  ? "All 14 IT Company Roles · What Each Job Does"
                  : viewMode === "products"
                    ? "10 Real Company Products · Basic to Advanced Guide"
                    : `Team Workflow · ${activeProductGuide.name}`}
              </span>
            </h1>
            <p className="text-xs text-[var(--ink-2)] max-w-3xl">
              {viewMode === "roles"
                ? "Clear day-to-day responsibilities across every team seat."
                : viewMode === "products"
                  ? "Real-world products you build across Projects 1–100."
                  : activeProductGuide.simpleSummary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <div
              data-tour="flow-tabs"
              className="inline-flex flex-wrap max-w-full rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-0.5 gap-0.5 text-xs font-extrabold"
            >
              {(
                [
                  { id: "pipeline", label: "14-Role Flow" },
                  { id: "roles", label: "All Roles" },
                  { id: "products", label: "10 Products" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`px-2.5 py-1 rounded-[calc(var(--r-sm)-3px)] transition-colors ${
                    viewMode === tab.id
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <LobbyTourButton
              onClick={() => setFlowTourOpen(true)}
              ariaLabel="Start Team Workflow Tour"
            />
          </div>
        </div>

        <div data-tour="flow-content">
        {viewMode === "products" ? (() => {
          const isCurrent = activeProductGuide.id === data.projectTrack.id;
          const idx = Math.max(
            0,
            PRODUCT_CATALOG_GUIDES.findIndex((p) => p.id === activeProductGuide.id)
          );
          return (
            <div className="space-y-4">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-[var(--sh-sm)]">
                <label className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--ink)] min-w-0 flex-1">
                  <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)] shrink-0">
                    Select Product:
                  </span>
                  <select
                    aria-label="Choose a company product"
                    value={activeProductGuide.id}
                    onChange={(e) => setPreviewProductId(e.target.value)}
                    className="h-9 min-w-[210px] flex-1 sm:max-w-sm rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--canvas)] px-2.5 text-xs font-extrabold text-[var(--ink)]"
                  >
                    {PRODUCT_CATALOG_GUIDES.map((p, pIdx) => (
                      <option key={p.id} value={p.id}>
                        {pIdx + 1}/10 · {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="font-mono text-[11px] font-bold text-[var(--ink-2)] shrink-0">
                  Showing selected product ({idx + 1} of {PRODUCT_CATALOG_GUIDES.length})
                </span>
              </div>

              <Card
                variant="accent"
                accentColor={isCurrent ? "yellow" : "surface"}
                className="p-4 sm:p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Mark color={isCurrent ? "acid" : "surface"}>
                    Product {idx + 1}/10 · {activeProductGuide.domain}
                  </Mark>
                  {isCurrent && <Mark color="blue">Your Active Product</Mark>}
                </div>
                <h2 className="headline text-lg sm:text-2xl">{activeProductGuide.name}</h2>
                <p className="text-xs sm:text-sm font-medium text-[var(--ink)] leading-relaxed">
                  {activeProductGuide.simpleSummary}
                </p>
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 text-xs space-y-1.5">
                  <p>
                    <strong>Who Uses It:</strong> {activeProductGuide.whoUsesIt}
                  </p>
                  <p>
                    <strong>Basic &rarr; Advanced Growth:</strong>{" "}
                    {activeProductGuide.basicToAdvancedPath}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px]">How It Works Step-by-Step:</Label>
                  <ol className="list-decimal pl-4 text-xs space-y-1 text-[var(--ink-2)]">
                    {activeProductGuide.howItWorks.map((stepTxt) => (
                      <li key={stepTxt}>{stepTxt}</li>
                    ))}
                  </ol>
                </div>
                <div className="pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setPreviewProductId(activeProductGuide.id);
                      setViewMode("pipeline");
                    }}
                    className="w-full sm:w-auto justify-center"
                  >
                    See 14-Role Team Workflow for {activeProductGuide.name} &rarr;
                  </Button>
                </div>
              </Card>
            </div>
          );
        })() : viewMode === "roles" ? (() => {
          const guide = ROLE_CAREER_GUIDES[activeStep.roleId];
          return (
            <div className="space-y-4">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-[var(--sh-sm)]">
                <label className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[var(--ink)] min-w-0 flex-1">
                  <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[var(--ink-3)] shrink-0">
                    Select Role:
                  </span>
                  <select
                    aria-label="Choose a company role"
                    value={activeStep.roleId}
                    onChange={(e) => setSelectedRoleId(e.target.value as RoleId)}
                    className="h-9 min-w-[210px] flex-1 sm:max-w-sm rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--canvas)] px-2.5 text-xs font-extrabold text-[var(--ink)]"
                  >
                    {steps.map((step) => (
                      <option key={step.roleId} value={step.roleId}>
                        {step.stepNumber}/14 · {step.roleDef.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    disabled={activeStep.stepNumber <= 1}
                    onClick={() => stepRelative(-1)}
                    className="!h-8 !px-2.5 text-[11px]"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Prev Role
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={activeStep.stepNumber >= 14}
                    onClick={() => stepRelative(1)}
                    className="!h-8 !px-2.5 text-[11px]"
                  >
                    Next Role
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              <div className="min-w-0">
                <Card variant="accent" accentColor="surface" className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Mark color="yellow">
                      Step {activeStep.stepNumber}/14 · {guide.stageGroup}
                    </Mark>
                    <Mark color={activeStep.roleDef.color}>{guide.careerPaths}</Mark>
                  </div>

                  <div>
                    <h2 className="headline text-xl sm:text-2xl">{activeStep.roleDef.name}</h2>
                    <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)] mt-1">
                      {guide.headline}
                    </p>
                  </div>

                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3.5 space-y-1.5">
                    <Label>1. What This Role Actually Does Day-to-Day</Label>
                    <ul className="list-disc pl-4 space-y-1 text-xs font-medium text-[var(--ink)]">
                      {guide.dayToDay.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)]/25 p-3.5 space-y-1">
                      <Label>2. Company &amp; Product Impact</Label>
                      <p className="font-medium text-[var(--ink)] leading-relaxed">
                        {guide.businessImpact}
                      </p>
                    </div>
                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--coral)]/20 p-3.5 space-y-1">
                      <Label>What Breaks If Missing</Label>
                      <p className="font-medium text-[var(--ink)] leading-relaxed">
                        {guide.whatBreaksIfSkipped}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3.5 space-y-2">
                    <Label>3. Skills &amp; Tools You Must Learn to Get This Job</Label>
                    <ul className="list-disc pl-4 space-y-1 text-xs font-semibold text-[var(--ink)]">
                      {guide.mustLearnSkills.map((sk) => (
                        <li key={sk}>{sk}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {guide.toolsUsed.map((tool) => (
                        <Mark key={tool} color="surface">
                          {tool}
                        </Mark>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#161B22] text-[#E6EDF3] p-3.5 space-y-1.5">
                    <Label className="text-[#58A6FF]">4. Top Interview Questions for This Role</Label>
                    <ol className="list-decimal pl-4 space-y-1 text-xs text-[#E6EDF3]">
                      {guide.interviewFocus.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <Link href={guide.learnHref} className="btn press btn-primary !h-9 text-xs justify-center">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      Study Role Track
                    </Link>
                    <Link href={guide.toolHref} className="btn press !h-9 text-xs justify-center">
                      <Wrench className="h-3.5 w-3.5 shrink-0" />
                      Open Role Tool
                    </Link>
                    <Link href="/playground" className="btn press !h-9 text-xs justify-center">
                      <Briefcase className="h-3.5 w-3.5 shrink-0" />
                      Interview Coding
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          );
        })() : (
        <>

        {/* Minimal & Rich Sticky Interactive Bar: Product Dropdown + All-14-Roles Dropdown + Step Pager */}
        <div
          ref={dropdownBarRef}
          className="sticky top-[56px] rounded-[var(--r-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--sh-sm)] flex flex-wrap items-center justify-between gap-2.5 text-xs z-30"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {/* Rich Custom Product Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-label="Switch company product to preview"
                aria-haspopup="listbox"
                aria-expanded={openDropdown === "product"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "product" ? null : "product"))
                }
                className={`h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 text-xs font-extrabold inline-flex items-center gap-2 transition-all ${
                  openDropdown === "product"
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)] shadow-[0_1px_0_var(--ink)]"
                }`}
              >
                <span className="font-mono text-[10px] opacity-75 uppercase">Product</span>
                <span className="truncate max-w-[160px] sm:max-w-[200px]">
                  {activeProductGuide.name}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                    openDropdown === "product" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openDropdown === "product" && (
                <div
                  role="listbox"
                  aria-label="Company Products"
                  className="absolute left-0 top-[calc(100%+8px)] w-[min(320px,calc(100vw-2.5rem))] sm:w-[340px] max-h-[340px] overflow-y-auto rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-1.5 shadow-[var(--sh-lg)] z-50 space-y-1"
                >
                  {PRODUCT_CATALOG_GUIDES.map((p, idx) => {
                    const selected = p.id === activeProductGuide.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setPreviewProductId(p.id);
                          setOpenDropdown(null);
                        }}
                        className={`w-full text-left rounded-[var(--r-sm)] px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? "bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--ink)]"
                            : "hover:bg-[var(--paper-2)] text-[var(--ink)] border border-transparent"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            {idx + 1}. {p.name}
                          </p>
                          <p className="text-[10px] font-mono text-[var(--ink-2)] truncate">
                            {p.domain}
                          </p>
                        </div>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Rich Custom All-14-Roles Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-label="Jump to any of the 14 company roles"
                aria-haspopup="listbox"
                aria-expanded={openDropdown === "role"}
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "role" ? null : "role"))
                }
                className={`h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] px-3 text-xs font-extrabold inline-flex items-center gap-2 transition-all ${
                  openDropdown === "role"
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)] shadow-[0_1px_0_var(--ink)]"
                }`}
              >
                <span className="font-mono text-[10px] opacity-80 uppercase">Role</span>
                <span className="truncate max-w-[175px] sm:max-w-[230px]">
                  {activeStep.stepNumber}/14 · {activeStep.roleDef.name}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                    openDropdown === "role" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openDropdown === "role" && (
                <div
                  role="listbox"
                  aria-label="All 14 Company Roles"
                  className="absolute left-0 sm:left-0 top-[calc(100%+8px)] w-[min(320px,calc(100vw-2.5rem))] sm:w-[360px] max-h-[380px] overflow-y-auto rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--canvas)] p-1.5 shadow-[var(--sh-lg)] z-50 space-y-1"
                >
                  <div className="px-2 py-1 flex items-center justify-between border-b border-[var(--line-soft)] mb-1">
                    <span className="font-mono text-[10px] font-black uppercase text-[var(--ink-2)]">
                      All 14 Delivery Roles
                    </span>
                    <span className="text-[10px] font-bold text-[var(--ink-3)]">
                      Stage {stageFilter} of 5 active
                    </span>
                  </div>
                  {steps.map((st) => {
                    const isCurrent = st.roleId === activeStep.roleId;
                    const isSeat = st.relationToStudent === "current";
                    return (
                      <button
                        key={st.roleId}
                        type="button"
                        role="option"
                        aria-selected={isCurrent}
                        onClick={() => {
                          setSelectedRoleId(st.roleId);
                          setStageFilter(st.stageNumber);
                          setOpenDropdown(null);
                        }}
                        className={`w-full text-left rounded-[var(--r-sm)] px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                          isCurrent
                            ? "bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--ink)]"
                            : "hover:bg-[var(--paper-2)] text-[var(--ink)] border border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--ink)] bg-[var(--surface)] font-mono text-[10px] font-black shrink-0">
                            {st.stepNumber}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">
                              {st.roleDef.name}
                            </p>
                            <p className="text-[10px] font-mono text-[var(--ink-2)] truncate">
                              {st.stageTitle.replace(/^Stage \d+ · /, "")} · {st.toolLabel}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isSeat && (
                            <span className="rounded bg-[var(--acid)] border border-[var(--ink)] px-1.5 py-0.5 text-[9px] font-black text-[#181816]">
                              You
                            </span>
                          )}
                          {isCurrent && <Check className="h-3.5 w-3.5 text-[var(--ink)]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              onClick={() => {
                setStageFilter(studentStep.stageNumber);
                setSelectedRoleId(studentStep.roleId);
              }}
              className="!h-8 !px-2.5 text-[11px]"
            >
              My Seat ({studentStep.stepNumber}/14)
            </Button>
            <Button
              size="sm"
              disabled={activeStep.stepNumber <= 1}
              onClick={() => stepRelative(-1)}
              className="!h-8 !px-2.5 text-[11px]"
              aria-label="Previous role step"
            >
              <ArrowLeft className="h-3 w-3" />
              Prev
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={activeStep.stepNumber >= 14}
              onClick={() => stepRelative(1)}
              className="!h-8 !px-2.5 text-[11px]"
              aria-label="Next role step"
            >
              Next
              <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* Interactive Stage-Wise SDLC Architecture Blueprint with Clickable Stage Role Pills */}
        <FlowBlueprintDiagram
          stages={SPRINT_FLOW_STAGES}
          steps={steps}
          activeStageNumber={stageFilter}
          activeRoleId={activeStep.roleId}
          studentRoleId={studentStep.roleId}
          onSelectStage={(stNum) => {
            setStageFilter(stNum);
            const first = steps.find((s) => s.stageNumber === stNum);
            if (first) setSelectedRoleId(first.roleId);
          }}
          onSelectRole={(roleId) => {
            setSelectedRoleId(roleId as RoleId);
            const target = steps.find((s) => s.roleId === roleId);
            if (target) {
              setStageFilter(target.stageNumber);
            }
          }}
        />

        {/* Main 2-Pane Split: Left = Visual Stage Pipeline; Right = Sticky Handoff Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Pipeline Timeline */}
          <div className="lg:col-span-7 min-w-0 space-y-5">
            {visibleStages.map((stage) => {
              const stageSteps = steps.filter((s) => s.stageNumber === stage.stageNumber);
              return (
                <Card key={stage.stageNumber} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
                    <div>
                      <h2 className="headline text-base sm:text-lg">{stage.title}</h2>
                      <p className="text-xs text-[var(--ink-2)]">{stage.tagline}</p>
                    </div>
                    <Mark color="surface">
                      Steps {stageSteps[0]?.stepNumber}–{stageSteps[stageSteps.length - 1]?.stepNumber}
                    </Mark>
                  </div>

                  <div className="space-y-2.5">
                    {stageSteps.map((step, idx) => {
                      const isSelected = activeStep.roleId === step.roleId;
                      const isStudentRole = step.relationToStudent === "current";
                      return (
                        <div key={step.roleId} className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedRoleId(step.roleId)}
                            className={`w-full text-left rounded-[var(--r)] border-2 p-3 sm:p-3.5 transition-all ${
                              isSelected
                                ? "border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh)] ring-2 ring-[var(--accent)]"
                                : isStudentRole
                                  ? "border-[var(--ink)] border-l-4 border-l-[var(--accent)] bg-[var(--surface)] hover:bg-[var(--paper-2)]"
                                  : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)] hover:bg-[var(--surface)]"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--surface)] text-xs font-black shrink-0">
                                  {step.stepNumber}
                                </span>
                                <span className="font-extrabold text-sm">
                                  {step.roleDef.name}
                                </span>
                                {isStudentRole && (
                                  <Mark color="acid">You Are Here</Mark>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {squadArtifactsMap[step.roleId] && (
                                  <Mark color="mint">
                                    {squadArtifactsMap[step.roleId]?.status === "submitted"
                                      ? "Live Proof ✓"
                                      : "Standup ✓"}
                                  </Mark>
                                )}
                                <Mark color={step.roleDef.color}>{step.toolLabel}</Mark>
                                {!isStudentRole && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[var(--ink-3)]">
                                    <Lock className="h-3 w-3" />
                                    {step.relationToStudent === "upstream" ? "Upstream" : "Downstream"}
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-[var(--ink-2)] mt-1.5 leading-relaxed">
                              {step.producesArtifact}
                            </p>
                          </button>

                          {idx < stageSteps.length - 1 && (
                            <div className="flex items-center gap-2 pl-5 text-[10px] font-mono font-bold text-[var(--ink-3)]">
                              <ArrowDown className="h-3 w-3 shrink-0" />
                              <span>Hands off to Step {step.stepNumber + 1}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Right Handoff Inspector */}
          <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-[76px] space-y-4">
            <Card
              variant="accent"
              accentColor="surface"
              className={`p-4 sm:p-5 space-y-4 ${
                activeStep.relationToStudent === "current"
                  ? "border-l-4 border-l-[var(--accent)]"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>
                  {activeStep.stageTitle} · Step {activeStep.stepNumber}/14
                </Label>
                {activeStep.relationToStudent === "current" ? (
                  <Mark color="acid">
                    <CheckCircle2 className="h-3 w-3" />
                    Your Active Seat
                  </Mark>
                ) : (
                  <Mark color="surface">
                    <Lock className="h-3 w-3" />
                    Read-Only Teammate View
                  </Mark>
                )}
              </div>

              <div>
                <h2 className="headline text-xl">{activeStep.roleDef.name}</h2>
                <p className="text-xs text-[var(--ink-2)] mt-1">
                  {activeStep.roleDef.description}
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-2">
                  <Label className="text-[10px]">Step Data-Flow Micro-Blueprint</Label>
                  <div className="grid grid-cols-3 gap-1.5 items-center text-center">
                    {activeStep.diagramNodes.map((node, i) => (
                      <div
                        key={node}
                        className={`rounded border px-2 py-1.5 text-[10px] font-mono font-bold ${
                          i === 0
                            ? "border-[var(--line-mid)] bg-[var(--paper-2)] text-[var(--ink)]"
                            : i === 1
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                              : "border-[#12804a]/40 bg-[#12804a]/10 text-[#12804a] dark:text-[#6ee7b7]"
                        }`}
                      >
                        {i + 1}. {node}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#161B22] text-[#E6EDF3] p-3 space-y-1.5">
                  <Label className="text-[10px] text-[#58A6FF]">
                    Concrete Real-World Example · {activeStep.concreteExample.label}
                  </Label>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#AFF5B4] overflow-x-auto">
                    {activeStep.concreteExample.snippet}
                  </pre>
                </div>

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1">
                  <Label className="text-[10px]">1. Input Received (Upstream)</Label>
                  <p className="font-semibold text-[var(--ink)]">{activeStep.receivesFrom}</p>
                </div>

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper-2)] p-3 space-y-1">
                  <Label className="text-[10px]">
                    2. Output Built ({activeProductGuide.name} · Sprint {data.progress.sprintNumber})
                  </Label>
                  <p className="font-bold text-[var(--ink)]">{activeStep.producesArtifact}</p>
                </div>

                {activeLiveArtifact && (
                  <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--mint)]/30 p-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Label className="text-[10px]">
                        Live Squad Handoff · {activeLiveArtifact.teammateName}
                      </Label>
                      <Mark color="surface">@{activeLiveArtifact.githubUsername}</Mark>
                    </div>
                    <p className="font-semibold text-[var(--ink)]">{activeLiveArtifact.summary}</p>
                    {activeLiveArtifact.prUrl && (
                      <a
                        href={activeLiveArtifact.prUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[11px] font-mono font-bold text-[var(--accent)] underline break-all"
                      >
                        View Linked PR →
                      </a>
                    )}
                  </div>
                )}

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3 space-y-1">
                  <Label className="text-[10px]">3. Delivered To (Downstream)</Label>
                  <p className="font-semibold text-[var(--ink)]">{activeStep.handsOffTo}</p>
                </div>

                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] border-l-4 border-l-[var(--danger)] bg-[var(--paper-2)] p-3 space-y-1">
                  <p className="font-extrabold text-[11px] flex items-center gap-1.5 text-[var(--danger)]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    What Breaks in Production If This Step Is Skipped
                  </p>
                  <p className="font-medium text-[var(--ink)]">{activeStep.riskIfSkipped}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {activeStep.relationToStudent === "current" ? (
                  <>
                    <Link href="/workspace" className="btn press btn-primary !h-9 text-xs justify-center">
                      <Briefcase className="h-3.5 w-3.5 shrink-0" />
                      Open My Daily Work
                    </Link>
                    <Link href={activeStep.toolHref} className="btn press !h-9 text-xs justify-center">
                      <Wrench className="h-3.5 w-3.5 shrink-0" />
                      Open {activeStep.toolLabel}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href={activeStep.learnHref} className="btn press btn-primary !h-9 text-xs justify-center">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      Study Role Skills
                    </Link>
                    <Button
                      size="sm"
                      onClick={() => {
                        setStageFilter(studentStep.stageNumber);
                        setSelectedRoleId(studentStep.roleId);
                      }}
                      className="!h-9 text-xs justify-center"
                    >
                      Back to My Seat (#{studentStep.stepNumber})
                    </Button>
                  </>
                )}
              </div>
            </Card>
          </div>
        </div>
        </>
        )}
        </div>
      </div>
      <LobbyWalkthrough
        open={flowTourOpen}
        steps={FLOW_WALKTHROUGH_STEPS}
        dialogLabel="Team Workflow Walkthrough"
        onClose={() => closeFlowTour()}
      />
    </AppShell>
  );
}
