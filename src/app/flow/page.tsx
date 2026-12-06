"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  GitBranch,
  Lock,
  Wrench,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { BackButton } from "../../components/jellykit/BackButton";
import { FlowBlueprintDiagram } from "../../components/flow/FlowBlueprintDiagram";
import { useScreenReady } from "../../components/jellykit/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";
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
  const [stageFilter, setStageFilter] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [selectedRoleId, setSelectedRoleId] = useState<RoleId | null>(null);
  const [viewMode, setViewMode] = useState<"pipeline" | "roles" | "products">("pipeline");
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);

  useScreenReady(Boolean(data || loadError), "Loading Sprint Delivery Flow...");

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
            ? `Could not load Sprint Delivery Flow (${err.message}).`
            : "Could not load Sprint Delivery Flow."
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
    () =>
      stageFilter === 0
        ? SPRINT_FLOW_STAGES
        : SPRINT_FLOW_STAGES.filter((st) => st.stageNumber === stageFilter),
    [stageFilter]
  );

  function stepRelative(delta: -1 | 1) {
    if (!activeStep || steps.length === 0) return;
    const nextIdx = Math.max(0, Math.min(steps.length - 1, activeStep.stepNumber - 1 + delta));
    const target = steps[nextIdx];
    if (target) {
      setSelectedRoleId(target.roleId);
      if (stageFilter !== 0 && target.stageNumber !== stageFilter) {
        setStageFilter(target.stageNumber);
      }
    }
  }

  if (loadError) {
    return (
      <AppShell groupName="Delivery Flow" phaseNumber={1} sprintNumber={1}>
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
      <AppShell groupName="Delivery Flow" phaseNumber={1} sprintNumber={1}>
        <div className="min-h-[60vh]" aria-hidden="true" />
      </AppShell>
    );
  }

  return (
    <AppShell
      groupName={data.projectTrack.displayName ?? data.projectTrack.name}
      phaseNumber={data.progress.projectNumber}
      sprintNumber={data.progress.sprintNumber}
      activeRoleLabel={`${data.roleDef.name} · Step ${studentStep.stepNumber}/14`}
      activeRoleColor={data.roleDef.color}
      portfolioUsername={data.user.githubUsername}
    >
      <div className="space-y-5">
        {/* Hero */}
        <Card variant="accent" accentColor="mint" className="p-4 sm:p-6 space-y-2.5 sm:space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="surface">
                Project {data.progress.projectNumber}/100 · Sprint {data.progress.sprintNumber}/5
              </Mark>
              <Mark color="yellow">
                You Are Here: Step {studentStep.stepNumber}/14 ({studentStep.roleDef.name})
              </Mark>
              {liveArtifactsCount > 0 && (
                <Mark color="surface">
                  Live Squad Evidence: {liveArtifactsCount}/14 Roles
                </Mark>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "pipeline" ? "primary" : "default"}
                onClick={() => setViewMode("pipeline")}
                className="!h-8 text-xs"
              >
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
                Sprint Pipeline
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "roles" ? "primary" : "default"}
                onClick={() => setViewMode("roles")}
                className="!h-8 text-xs"
              >
                <Briefcase className="h-3.5 w-3.5 shrink-0" />
                14 Roles Career Guide
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "products" ? "primary" : "default"}
                onClick={() => setViewMode("products")}
                className="!h-8 text-xs"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                10 Company Products
              </Button>
              <BackButton fallbackHref="/workspace" label="Back to Work" variant="default" />
            </div>
          </div>
          <h1 className="display text-2xl sm:text-3xl flex items-center gap-2">
            <GitBranch className="h-6 w-6 sm:h-7 sm:w-7 shrink-0" />
            <span>
              {viewMode === "roles"
                ? "All 14 IT Company Roles · What Each Job Does"
                : viewMode === "products"
                  ? "10 Real Company Products · Basic to Advanced Guide"
                  : "How a Software Team Ships Products · Step by Step"}
            </span>
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-2)] leading-relaxed">
            {viewMode === "roles"
              ? "Understand what every single person in a real tech company does day-to-day in plain English, why their step matters, and what skills land that job."
              : viewMode === "products"
                ? "Read clear, everyday explanations of all 10 real-world apps built across our 100 projects—who uses them, how they work, and how skills level up from Basic to Pro."
                : (
                  <>
                    Watch how <strong>{activeProductGuide.name}</strong> moves through all 14 real company
                    roles in clear plain English—from first user rule to design, code, security, testing, and live launch.
                  </>
                )}
          </p>
        </Card>

        {viewMode === "products" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRODUCT_CATALOG_GUIDES.map((prod, idx) => {
              const isCurrent = prod.id === data.projectTrack.id;
              return (
                <Card
                  key={prod.id}
                  variant="accent"
                  accentColor={isCurrent ? "yellow" : "surface"}
                  className="p-4 sm:p-5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Mark color={isCurrent ? "acid" : "surface"}>
                        Product {idx + 1}/10 · {prod.domain}
                      </Mark>
                      {isCurrent && <Mark color="blue">Your Active Product</Mark>}
                    </div>
                    <h2 className="headline text-lg sm:text-xl">{prod.name}</h2>
                    <p className="text-xs sm:text-[13px] font-medium text-[var(--ink)] leading-relaxed">
                      {prod.simpleSummary}
                    </p>
                    <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 text-xs space-y-1">
                      <p>
                        <strong>Who Uses It:</strong> {prod.whoUsesIt}
                      </p>
                      <p>
                        <strong>Basic &rarr; Advanced Growth:</strong> {prod.basicToAdvancedPath}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px]">How It Works Step-by-Step:</Label>
                      <ol className="list-decimal pl-4 text-xs space-y-0.5 text-[var(--ink-2)]">
                        {prod.howItWorks.map((stepTxt) => (
                          <li key={stepTxt}>{stepTxt}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                  <div className="pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setPreviewProductId(prod.id);
                        setViewMode("pipeline");
                      }}
                      className="w-full justify-center"
                    >
                      See All 14 Team Roles Build {prod.name} &rarr;
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : viewMode === "roles" ? (() => {
          const guide = ROLE_CAREER_GUIDES[activeStep.roleId];
          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 min-w-0 space-y-2">
                <Card className="p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>All 14 IT MNC Roles (Click to Explore)</Label>
                    <Mark color="surface">14/14 Roles</Mark>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                    {steps.map((step) => {
                      const isSel = activeStep.roleId === step.roleId;
                      const isMine = step.relationToStudent === "current";
                      const g = ROLE_CAREER_GUIDES[step.roleId];
                      return (
                        <button
                          key={step.roleId}
                          type="button"
                          onClick={() => setSelectedRoleId(step.roleId)}
                          className={`w-full text-left rounded-[var(--r)] border-2 p-2.5 sm:p-3 transition-all ${
                            isSel
                              ? "border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh)] ring-2 ring-[var(--accent)]"
                              : isMine
                                ? "border-[var(--ink)] bg-[var(--yellow)]/30 hover:bg-[var(--surface)]"
                                : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-xs sm:text-sm truncate">
                              {step.stepNumber}. {step.roleDef.name}
                            </span>
                            <Mark color={step.roleDef.color}>{step.roleDef.shortLabel}</Mark>
                          </div>
                          <p className="text-[11px] text-[var(--ink-2)] mt-1 line-clamp-1">
                            {g.headline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </Card>
              </div>

              <div className="lg:col-span-7 min-w-0 lg:sticky lg:top-[76px]">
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

        {/* Active Product Plain-English Explainer Strip */}
        <Card variant="flat" className="p-3.5 sm:p-4 bg-[var(--surface)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Label className="text-[10px]">Product Being Built:</Label>
              <Mark color="cyan">{activeProductGuide.name}</Mark>
              <span className="text-[11px] font-bold text-[var(--ink-3)]">
                {activeProductGuide.domain}
              </span>
            </div>
            <p className="text-xs font-medium text-[var(--ink-2)] leading-relaxed">
              {activeProductGuide.simpleSummary} <strong>Users:</strong> {activeProductGuide.whoUsesIt}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              aria-label="Switch company product to preview"
              value={activeProductGuide.id}
              onChange={(e) => setPreviewProductId(e.target.value)}
              className="h-8 rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] px-2 text-xs font-extrabold text-[var(--ink)]"
            >
              {PRODUCT_CATALOG_GUIDES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              onClick={() => setViewMode("products")}
              className="!h-8 text-xs"
            >
              Read All 10 Products
            </Button>
          </div>
        </Card>

        {/* Sticky Stage Filter & Walkthrough Controls (Mobile, Tablet & Desktop) */}
        <div className="sticky top-[55px] z-30 -mx-4 lg:-mx-6 px-4 lg:px-6 pt-1.5 pb-1.5 sm:pt-2 sm:pb-2 bg-[var(--paper)]">
          <Card variant="flat" className="p-2 sm:p-2.5 bg-[var(--surface)] shadow-[var(--sh-sm)] space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              <Button
                size="sm"
                variant={stageFilter === 0 ? "primary" : "default"}
                onClick={() => setStageFilter(0)}
                className="justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
              >
                All 14 Steps
              </Button>
              {SPRINT_FLOW_STAGES.map((st) => (
                <Button
                  key={st.stageNumber}
                  size="sm"
                  variant={stageFilter === st.stageNumber ? "primary" : "default"}
                  onClick={() => {
                    setStageFilter(st.stageNumber);
                    const firstInStage = steps.find((s) => s.stageNumber === st.stageNumber);
                    if (firstInStage) setSelectedRoleId(firstInStage.roleId);
                  }}
                  className="justify-center !h-8 sm:!h-9 text-[11px] sm:text-xs whitespace-nowrap"
                >
                  {st.shortLabel}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--line-soft)] text-xs">
              <span className="font-mono font-bold text-[11px] text-[var(--ink-2)]">
                Inspecting Step {activeStep.stepNumber}/14: <strong>{activeStep.roleDef.name}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  onClick={() => {
                    setStageFilter(0);
                    setSelectedRoleId(studentStep.roleId);
                  }}
                  className="!h-7 !px-2 text-[11px]"
                >
                  My Seat (Step {studentStep.stepNumber})
                </Button>
                <Button
                  size="sm"
                  disabled={activeStep.stepNumber <= 1}
                  onClick={() => stepRelative(-1)}
                  className="!h-7 !px-2 text-[11px]"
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
                  className="!h-7 !px-2 text-[11px]"
                  aria-label="Next role step"
                >
                  Next
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* Interactive 5-Stage Visual SDLC Architecture Blueprint */}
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
                                  ? "border-[var(--ink)] bg-[var(--yellow)]/30 hover:bg-[var(--surface)]"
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
          <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-[160px] space-y-4">
            <Card
              variant="accent"
              accentColor={activeStep.relationToStudent === "current" ? "yellow" : "surface"}
              className="p-4 sm:p-5 space-y-4"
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
                        className={`rounded border border-[var(--ink)] px-2 py-1.5 text-[10px] font-mono font-bold ${
                          i === 0
                            ? "bg-[var(--paper-2)]"
                            : i === 1
                              ? "bg-[var(--yellow)]/50 text-[#111]"
                              : "bg-[var(--acid)]/50 text-[#111]"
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

                <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--coral)]/25 p-3 space-y-1">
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
                        setStageFilter(0);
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
    </AppShell>
  );
}
