"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Server,
} from "lucide-react";
import {
  SYSTEM_DESIGN_COMPONENTS,
  simulateSystemArchitecture,
  type SystemDesignNodeId,
} from "../../domain/interactive-labs";
import { Card, Mark } from "../roleloop/ui";
import { RoleLoopIsoIcon } from "../roleloop/RoleLoopIsoIcon";

export function SystemDesignSimPanel() {
  const [rps, setRps] = useState(25000);
  const [enabledNodes, setEnabledNodes] = useState<SystemDesignNodeId[]>([
    "load_balancer",
  ]);

  const sim = useMemo(
    () => simulateSystemArchitecture(rps, enabledNodes),
    [rps, enabledNodes]
  );

  function toggleNode(id: SystemDesignNodeId) {
    setEnabledNodes((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Mark color="indigo">Interactive System Design Simulator</Mark>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-extrabold uppercase ${
                  sim.status === "healthy"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : sim.status === "degraded"
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                {sim.status}
              </span>
            </div>
            <h2 className="headline text-base sm:text-lg text-[var(--ink)] flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#4F46E5] shrink-0" />
              Toggle Architecture Blocks &amp; Simulate Live Flash-Sale Traffic
            </h2>
          </div>

          <div className="flex flex-col gap-1 min-w-[220px]">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="text-[var(--ink-2)]">Incoming Traffic</span>
              <span className="font-mono text-[#4F46E5] dark:text-[#A5B4FC]">
                {(sim.rps / 1000).toFixed(1)}k RPS
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={80000}
              step={1000}
              value={rps}
              aria-label="Simulate incoming requests per second"
              onChange={(e) => setRps(Number(e.target.value))}
              className="w-full accent-[#4F46E5] cursor-pointer"
            />
          </div>
        </div>

        {/* Live Visual Architecture Traffic Flow Strip */}
        <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3 overflow-x-auto">
          <div className="flex items-center justify-between gap-2 min-w-[540px]">
            {[
              { label: `${(sim.rps / 1000).toFixed(0)}k Users`, icon: "team" as const, active: true },
              { label: "Edge CDN", icon: "role_devops" as const, active: enabledNodes.includes("cdn") },
              { label: "Load Balancer", icon: "role_arch" as const, active: enabledNodes.includes("load_balancer") },
              { label: enabledNodes.includes("api_autoscale") ? "API (4x Pods)" : "API (1x Pod)", icon: "api_sandbox" as const, active: true },
              { label: "Cache", icon: "qual_shortcuts" as const, active: enabledNodes.includes("redis_cache") },
              { label: enabledNodes.includes("read_replica") ? "Primary + Replica" : "Primary DB", icon: "db_studio" as const, active: true },
            ].map((node, idx, arr) => (
              <React.Fragment key={node.label}>
                <div
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold shrink-0 transition-[background-color,border-color,color] ${
                    node.active
                      ? "border-[#4F46E5]/45 bg-[var(--surface)] text-[var(--ink)] shadow-2xs"
                      : "border-dashed border-[var(--line-mid)] bg-transparent text-[var(--ink-3)] opacity-55"
                  }`}
                >
                  <RoleLoopIsoIcon name={node.icon} size={16} />
                  <span>{node.label}</span>
                </div>
                {idx < arr.length - 1 && (
                  <span className="font-mono text-xs font-black text-[var(--ink-3)] shrink-0">→</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Toggleable Architecture Nodes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SYSTEM_DESIGN_COMPONENTS.map((comp) => {
            const active = enabledNodes.includes(comp.id);
            const isRecommended = sim.recommendedNextNode === comp.id;
            return (
              <button
                key={comp.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleNode(comp.id)}
                className={`text-left rounded-xl border-2 p-3 space-y-1 transition-[background-color,border-color,color] cursor-pointer ${
                  active
                    ? "border-[#4F46E5] bg-[#4F46E5]/10 shadow-xs"
                    : isRecommended
                      ? "border-amber-500 bg-amber-500/[0.06]"
                      : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[#4F46E5]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[var(--ink)]">
                    {comp.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-black uppercase ${
                      active
                        ? "bg-[#4F46E5] text-white"
                        : isRecommended
                          ? "bg-amber-500 text-[#111]"
                          : "bg-[var(--surface)] text-[var(--ink-3)]"
                    }`}
                  >
                    {active ? "ON" : isRecommended ? "Add Next" : "OFF"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                  {comp.benefit}
                </p>
              </button>
            );
          })}
        </div>

        {/* Live Telemetry Meters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
            <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
              <Activity className="h-3 w-3 text-[#4F46E5]" />
              P95 Latency
            </p>
            <p className="font-mono text-lg font-black text-[var(--ink)] mt-0.5">
              {sim.p95LatencyMs} ms
            </p>
          </div>
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
            <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
              <Cpu className="h-3 w-3 text-indigo-500" />
              API Compute Load
            </p>
            <p className="font-mono text-lg font-black text-[var(--ink)] mt-0.5">
              {sim.apiCpuPct}%
            </p>
          </div>
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
            <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
              <Database className="h-3 w-3 text-teal-600" />
              DB Load · Cache Hit
            </p>
            <p className="font-mono text-lg font-black text-[var(--ink)] mt-0.5">
              {sim.dbLoadPct}% · {sim.cacheHitPct}%
            </p>
          </div>
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3">
            <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)] flex items-center gap-1">
              <Server className="h-3 w-3 text-rose-500" />
              5xx Error Rate
            </p>
            <p
              className={`font-mono text-lg font-black mt-0.5 ${
                sim.errorRatePct > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {sim.errorRatePct}%
            </p>
          </div>
        </div>

        {/* Live Bottleneck Diagnosis */}
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold ${
            sim.status === "healthy"
              ? "border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-900 dark:text-emerald-200"
              : "border-amber-500/35 bg-amber-500/[0.08] text-amber-900 dark:text-amber-200"
          }`}
        >
          {sim.status === "healthy" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <span>{sim.bottleneckNote}</span>
        </div>
      </Card>
    </div>
  );
}
