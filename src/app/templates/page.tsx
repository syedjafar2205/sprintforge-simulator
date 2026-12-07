"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpenCheck,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  Hexagon,
  Layers,
  Leaf,
  Lock,
  Server,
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

function renderTemplateIcon(tpl: WorkspaceTemplate) {
  const iconMap: Record<string, { Icon: React.ElementType; bg: string; fg: string }> = {
    "html-tailwind": { Icon: Code2, bg: "#FFE4D6", fg: "#C2410C" },
    "react-vite-ts": { Icon: Atom, bg: "#E0F2FE", fg: "#0284C7" },
    "node-express-rest": { Icon: Hexagon, bg: "#DCFCE7", fg: "#15803D" },
    "js-ts-dsa": { Icon: Terminal, bg: "#FEF9C3", fg: "#A16207" },
    "python-automation": { Icon: Cpu, bg: "#DBEAFE", fg: "#1D4ED8" },
    "jupyter-ml-notebook": { Icon: BookOpenCheck, bg: "#FFEDD5", fg: "#C2410C" },
    "postgresql-studio": { Icon: Database, bg: "#E0E7FF", fg: "#3730A3" },
    "mongodb-sandbox": { Icon: Leaf, bg: "#DCFCE7", fg: "#166534" },
    "java-oop-dsa": { Icon: CoffeeMugIcon, bg: "#FEE2E2", fg: "#B91C1C" },
    "playwright-qa-lab": { Icon: FlaskConical, bg: "#D1FAE5", fg: "#047857" },
    "spring-boot-codespaces": { Icon: Server, bg: "#ECFCCB", fg: "#3F6212" },
    "django-sql-codespaces": { Icon: Layers, bg: "#D1FAE5", fg: "#065F46" },
    "mern-docker-codespaces": { Icon: Server, bg: "#CFFAFE", fg: "#0E7490" },
  };
  const cfg = iconMap[tpl.id] ?? { Icon: Code2, bg: "#F3F4F6", fg: "#111827" };
  const Icon = cfg.Icon;
  return (
    <span
      className="h-11 w-11 rounded-[var(--r)] border-2 border-[var(--ink)] flex items-center justify-center shrink-0"
      style={{ backgroundColor: cfg.bg, color: cfg.fg }}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

function CoffeeMugIcon({ className }: { className?: string }) {
  return <Code2 className={className} />;
}

function TemplatesHubContent() {
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("template");
  const [user, setUser] = useState<User | null>(null);
  const [planStatus, setPlanStatus] = useState<UserPlanStatus | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    requestedId && getWorkspaceTemplateById(requestedId) ? requestedId : null
  );

  // Never block /templates behind a full-screen spinner
  useScreenReady(true, "VS Code Templates Hub ready");

  useEffect(() => {
    if (requestedId && getWorkspaceTemplateById(requestedId)) {
      setSelectedId(requestedId);
    }
  }, [requestedId]);

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem("roleloop_user");
      if (raw) {
        const saved = JSON.parse(raw) as User;
        setUser(saved);
        setPlanStatus(getUserPlanStatus(saved));
      }
    } catch {
      // ignore storage errors
    }
    fetch("/api/daily")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 402) {
          window.location.href = "/pricing";
          return;
        }
        if (res.ok) {
          const json = (await res.json()) as {
            user?: User;
            planStatus?: UserPlanStatus;
          };
          if (json.user) {
            setUser(json.user);
            setPlanStatus(json.planStatus ?? getUserPlanStatus(json.user));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (category === "all") return WORKSPACE_TEMPLATES;
    return WORKSPACE_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  const activeTemplate: WorkspaceTemplate | null = selectedId
    ? getWorkspaceTemplateById(selectedId) ?? null
    : null;

  const canRunTemplates = planStatus ? planStatus.canUseMultiFileStudio : false;

  return (
    <AppShell
      activeRoleLabel="Templates Hub · 13 Stacks"
      activeRoleColor="acid"
      portfolioUsername={user?.githubUsername}
    >
      {activeTemplate ? (
        /* Focused Single-Template Studio View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                size="sm"
                onClick={() => setSelectedId(null)}
                className="!h-8 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All 13 Templates
              </Button>
              <h1 className="headline text-lg sm:text-xl">{activeTemplate.title}</h1>
              <Mark color={activeTemplate.color} className="!text-[10px]">
                {activeTemplate.badge}
              </Mark>
            </div>
            <Link href="/workspace" className="btn press !h-8 text-xs">
              Back to Workspace
            </Link>
          </div>

          {!authChecked && !user ? (
            <Card className="p-6 text-center text-xs text-[var(--ink-2)]">
              Checking account access...
            </Card>
          ) : !user ? (
            <Card variant="accent" accentColor="yellow" className="p-6 text-center space-y-3">
              <Label>Sign In Required</Label>
              <h2 className="headline text-xl">
                Sign in as a Student or try Demo (Demo1234) to run live studios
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
                    <Label>RoleLoop Pro Feature · Multi-File WASM Templates</Label>
                  </div>
                  <h2 className="headline text-2xl">
                    Unlock {activeTemplate.title} &amp; All 13 Browser IDE Stacks
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--ink-2)] max-w-2xl">
                    Your Free Starter trial keeps single-file Browser Consoles in Playground and Project 1 Days 1–5 free. Upgrade to RoleLoop Pro for ₹199/mo to run full multi-file studios.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link href="/pricing" className="btn btn-primary press text-xs">
                    <Sparkles className="h-3.5 w-3.5" />
                    Unlock Pro for ₹199/mo
                  </Link>
                  <Link href="/playground" className="btn press bg-[var(--surface)] text-xs">
                    <Terminal className="h-3.5 w-3.5" />
                    Use Free Single-File Console
                  </Link>
                </div>
              </div>
            </Card>
          ) : (
            <TemplateStudioRunner template={activeTemplate} />
          )}
        </div>
      ) : (
        /* Clean ByteXL-Style Minimalist Templates Launcher Grid */
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <Label>Project Templates · ₹0 Browser WASM &amp; GitHub Codespaces</Label>
              <h1 className="headline text-2xl sm:text-3xl mt-0.5">
                Templates
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1">
                Pick any stack to launch a multi-file VS Code studio right inside your browser (13 Instant Project Templates).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {planStatus && <Mark color="mint">{planStatus.badgeLabel}</Mark>}
              <Link href="/workspace" className="btn press !h-9 text-xs">
                My Role Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {authChecked && user && !canRunTemplates && (
            <Card variant="accent" accentColor="yellow" className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span className="font-bold">
                  <strong>RoleLoop Pro Feature:</strong> Multi-file WASM templates &amp; PGlite Postgres unlock with Pro (₹199/mo) or Interactive Demo.
                </span>
              </div>
              <Link href="/pricing" className="btn btn-primary press !h-8 text-[11px]">
                Upgrade ₹199/mo &rarr;
              </Link>
            </Card>
          )}

          {/* Clean Compact Category Filter Strip */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All (13)" },
                { id: "frontend", label: "Frontend" },
                { id: "backend", label: "Backend & DSA" },
                { id: "data", label: "Jupyter / ML" },
                { id: "database", label: "Postgres & Mongo" },
                { id: "testing", label: "QA Lab" },
                { id: "heavy", label: "Codespaces" },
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

          {/* Crisp 3-Column Card Gallery */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="card-flat bg-[var(--surface)] p-4 flex flex-col justify-between gap-4 hover:shadow-[var(--sh-sm)] transition-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h2 className="headline text-base leading-snug">{tpl.title}</h2>
                    <p className="text-[11px] font-mono text-[var(--ink-2)]">
                      {tpl.freeInBrowser ? "In-Browser WASM · ₹0 VM" : "GitHub Codespaces · .devcontainer"}
                    </p>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed pt-1 line-clamp-2">
                      {tpl.shortNote} — {tpl.specLabel}
                    </p>
                  </div>
                  {renderTemplateIcon(tpl)}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line-soft)]">
                  <span className="text-[10px] font-mono font-bold uppercase text-[var(--ink-3)] inline-flex items-center gap-1">
                    {tpl.freeInBrowser ? (
                      <>
                        <Cpu className="h-3 w-3" /> {tpl.badge}
                      </>
                    ) : (
                      <>
                        <ExternalLink className="h-3 w-3" /> {tpl.badge}
                      </>
                    )}
                  </span>
                  <Button
                    size="sm"
                    aria-label={`Launch ${tpl.title}`}
                    onClick={() => setSelectedId(tpl.id)}
                    className="!h-8 text-xs whitespace-nowrap shrink-0"
                  >
                    Open Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={<ScreenLoaderCard label="Loading Templates..." />}>
      <TemplatesHubContent />
    </Suspense>
  );
}
