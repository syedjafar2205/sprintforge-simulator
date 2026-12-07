"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  FolderGit2,
  Lock,
  Sparkles,
  Terminal,
} from "lucide-react";
import { AppShell } from "../../components/roleloop/AppShell";
import { ScreenLoaderCard, useScreenReady } from "../../components/roleloop/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/roleloop/ui";
import { TemplateStudioRunner } from "../../components/templates/TemplateStudioRunner";
import { getUserPlanStatus, type UserPlanStatus } from "../../domain/plans";
import { WORKSPACE_TEMPLATES, getWorkspaceTemplateById } from "../../domain/templates";
import type { User, WorkspaceTemplate } from "../../domain/types";

type CategoryFilter =
  | "all"
  | "frontend"
  | "backend"
  | "data"
  | "database"
  | "testing"
  | "heavy";

function TemplatesHubContent() {
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("template");
  const [user, setUser] = useState<User | null>(null);
  const [planStatus, setPlanStatus] = useState<UserPlanStatus | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string>(
    requestedId && getWorkspaceTemplateById(requestedId)
      ? requestedId
      : WORKSPACE_TEMPLATES[1]?.id ?? WORKSPACE_TEMPLATES[0].id
  );

  useScreenReady(authLoaded, "Loading 13 VS Code Templates...");

  useEffect(() => {
    if (requestedId && getWorkspaceTemplateById(requestedId)) {
      setSelectedId(requestedId);
    }
  }, [requestedId]);

  useEffect(() => {
    let active = true;
    fetch("/api/daily")
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const json = (await res.json()) as {
            user?: User;
            planStatus?: UserPlanStatus;
          };
          if (json.user) {
            setUser(json.user);
            setPlanStatus(json.planStatus ?? getUserPlanStatus(json.user));
          }
        } else {
          try {
            const raw = localStorage.getItem("roleloop_user");
            if (raw) {
              const saved = JSON.parse(raw) as User;
              setUser(saved);
              setPlanStatus(getUserPlanStatus(saved));
            }
          } catch {
            // ignore
          }
        }
      })
      .finally(() => {
        if (active) setAuthLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (category === "all") return WORKSPACE_TEMPLATES;
    return WORKSPACE_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  const activeTemplate: WorkspaceTemplate =
    getWorkspaceTemplateById(selectedId) ?? WORKSPACE_TEMPLATES[0];

  const canRunTemplates = planStatus ? planStatus.canUseMultiFileStudio : false;

  return (
    <AppShell
      activeRoleLabel="VS Code Templates Hub · 13 Stacks"
      activeRoleColor="acid"
      portfolioUsername={user?.githubUsername}
    >
      <div className="space-y-6">
        {/* Header Hero */}
        <Card variant="accent" accentColor="yellow" className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex flex-wrap gap-2">
                <Mark color="surface">
                  <FolderGit2 className="h-3.5 w-3.5 mr-1 inline" />
                  13 Instant Project Templates
                </Mark>
                <Mark color="acid">₹0 VM Cost · Browser WASM + Codespaces</Mark>
                {planStatus && <Mark color="mint">{planStatus.badgeLabel}</Mark>}
              </div>
              <h1 className="display text-2xl sm:text-3xl">
                Launch Real VS Code Studios in Under 1 Second.
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] font-medium">
                10 run live directly inside your browser (esbuild-wasm React, Pyodide Python &amp; Jupyter ML, PGlite PostgreSQL, mingo MongoDB, Node REST) plus 3 full-stack GitHub Codespaces starters.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link href="/workspace" className="btn btn-primary press text-xs">
                Back to My Role Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/playground" className="btn press bg-[var(--surface)] text-xs">
                <Code2 className="h-3.5 w-3.5" />
                Single-File Playground
              </Link>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(
              [
                { id: "all", label: "All 13 Templates" },
                { id: "frontend", label: "Frontend (HTML / React)" },
                { id: "backend", label: "Backend & DSA (Node/Py/Java)" },
                { id: "data", label: "Jupyter Data / ML" },
                { id: "database", label: "Postgres & MongoDB" },
                { id: "testing", label: "QA Playwright" },
                { id: "heavy", label: "Heavy Codespaces (Spring/Django/MERN)" },
              ] as const
            ).map((cat) => (
              <Button
                key={cat.id}
                size="sm"
                variant={category === cat.id ? "primary" : "default"}
                onClick={() => setCategory(cat.id)}
                className="!h-8 text-xs whitespace-nowrap"
              >
                {cat.label}
              </Button>
            ))}
          </div>
        </Card>

        {/* 13 Template Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((tpl) => {
            const isSelected = tpl.id === activeTemplate.id;
            return (
              <Card
                key={tpl.id}
                variant={isSelected ? "accent" : "flat"}
                accentColor={isSelected ? tpl.color : undefined}
                className="p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Mark color={tpl.color} className="!text-[10px]">
                      {tpl.badge}
                    </Mark>
                    <span className="font-mono text-[10px] font-bold text-[var(--ink-2)] whitespace-nowrap">
                      {tpl.freeInBrowser ? (
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3" /> In-Browser
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> Codespaces
                        </span>
                      )}
                    </span>
                  </div>
                  <h2 className="headline text-base">{tpl.title}</h2>
                  <p className="text-[11px] font-mono text-[var(--ink-2)]">{tpl.specLabel}</p>
                  <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={isSelected ? "primary" : "default"}
                  onClick={() => setSelectedId(tpl.id)}
                  className="w-full justify-between text-xs"
                >
                  <span>{isSelected ? "Active Studio Below ↓" : `Launch ${tpl.title}`}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Card>
            );
          })}
        </div>

        {/* Active Template Runner OR Pro Gate */}
        {!user ? (
          <Card variant="accent" accentColor="yellow" className="p-6 text-center space-y-3">
            <Label>Sign In Required for Cloud Save</Label>
            <h2 className="headline text-xl">
              Sign in as a Student or Try Demo (Demo1234) to Run Multi-File Studios
            </h2>
            <Link href="/" className="btn btn-primary press inline-flex text-xs">
              Sign In on Home Page
            </Link>
          </Card>
        ) : !canRunTemplates ? (
          <Card variant="accent" accentColor="yellow" className="p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  <Label>RoleLoop Pro Feature · Multi-File WASM Templates Hub</Label>
                </div>
                <h2 className="headline text-2xl">
                  Unlock All 13 Multi-File Studios (React + PGlite Postgres + MongoDB + Codespaces)
                </h2>
                <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl">
                  Your Free Starter trial includes single-file Browser Consoles in Playground and Project 1 (Days 1–5). Upgrade to RoleLoop Pro for ₹199/mo to launch multi-file templates &amp; full Sonar Quality audits.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Link href="/pricing" className="btn btn-primary press text-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                  Unlock Pro for ₹199/mo
                </Link>
                <Link href="/playground" className="btn press bg-[var(--surface)] text-xs">
                  <Terminal className="h-3.5 w-3.5" />
                  Use Free Browser Consoles
                </Link>
              </div>
            </div>
          </Card>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>
                <Database className="h-3.5 w-3.5 inline mr-1" />
                Live Studio · {activeTemplate.title}
              </Label>
              <span className="text-[11px] font-mono text-[var(--ink-2)]">
                Auto-saves offline in IndexedDB · Zero VM Cost
              </span>
            </div>
            <TemplateStudioRunner template={activeTemplate} />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={<ScreenLoaderCard label="Loading VS Code Templates Hub..." />}>
      <TemplatesHubContent />
    </Suspense>
  );
}
