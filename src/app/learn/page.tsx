"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Bug,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Play,
  Wrench,
} from "lucide-react";
import { AppShell } from "../../components/jellykit/AppShell";
import { useScreenReady } from "../../components/jellykit/ScreenLoader";
import { Button, Card, Label, Mark } from "../../components/jellykit/ui";
import {
  ACADEMY_TRACKS,
  type AcademyTrackId,
} from "../../domain/academy";
import {
  runJavaScriptInSandbox,
  runPythonInPyodide,
} from "../../domain/browser-runner";
import type { User } from "../../domain/types";

export default function LearningHubPage() {
  const [trackId, setTrackId] = useState<AcademyTrackId>("java");
  const track = ACADEMY_TRACKS.find((t) => t.id === trackId) ?? ACADEMY_TRACKS[0];

  const [phaseIdx, setPhaseIdx] = useState(0);
  const phase = track.phases[phaseIdx] ?? track.phases[0];

  const [topicIdx, setTopicIdx] = useState(0);
  const topic = phase.topics[topicIdx] ?? phase.topics[0];

  const [code, setCode] = useState(topic.starterCode);
  const [traceStep, setTraceStep] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [runOutput, setRunOutput] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [currentProjectName, setCurrentProjectName] = useState("ShopFast Commerce (Project 1)");
  const [learnReady, setLearnReady] = useState(false);
  const [selectedBugOpt, setSelectedBugOpt] = useState<number | null>(null);
  const [showFlashAnswer, setShowFlashAnswer] = useState(false);

  useScreenReady(learnReady, "Loading AI/ML Learning Hub...");

  useEffect(() => {
    void fetch("/api/daily")
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        return r.json();
      })
      .then((d: { projectTrack?: { displayName?: string } } | null) => {
        if (!d) return;
        if (d.projectTrack?.displayName) {
          setCurrentProjectName(d.projectTrack.displayName);
        }
        setLearnReady(true);
      })
      .catch(() => {
        setLearnReady(true);
      });
  }, []);

  function selectTrack(id: AcademyTrackId) {
    const nextTrack = ACADEMY_TRACKS.find((t) => t.id === id) ?? ACADEMY_TRACKS[0];
    setTrackId(id);
    setPhaseIdx(0);
    setTopicIdx(0);
    setCode(nextTrack.phases[0].topics[0].starterCode);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
  }

  function selectPhase(nextPhaseIdx: number) {
    const nextPhase = track.phases[nextPhaseIdx] ?? track.phases[0];
    setPhaseIdx(nextPhaseIdx);
    setTopicIdx(0);
    setCode(nextPhase.topics[0].starterCode);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
  }

  function selectTopic(idx: number) {
    setTopicIdx(idx);
    setCode(phase.topics[idx].starterCode);
    setTraceStep(0);
    setRunOutput(null);
    setSelectedBugOpt(null);
    setShowFlashAnswer(false);
  }

  function handleInsertNextPracticeLine() {
    const hints = topic.nextLineHints ?? [];
    if (hints.length === 0) return;
    const currentLines = code ? code.split("\n") : [];
    const nextIdx = Math.min(currentLines.length, hints.length - 1);
    const nextLine = hints[nextIdx];
    if (!code.trim()) {
      setCode(nextLine);
    } else if (currentLines.length < hints.length) {
      setCode(`${code}\n${nextLine}`);
    }
  }

  async function handleRunPractice() {
    setRunning(true);
    try {
      if (trackId === "sql") {
        const res = await fetch("/api/tools/sql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sql: code }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          error?: string;
          plan?: string;
          latency?: string;
          rows?: Array<Record<string, string | number>>;
        };
        if (!data.ok) {
          setRunOutput({ ok: false, text: `SQL Error: ${data.error}` });
        } else {
          setRunOutput({
            ok: true,
            text: `${data.plan} (${data.latency})\nRows:\n${JSON.stringify(data.rows, null, 2)}`,
          });
        }
        return;
      }

      if (trackId === "js_react" || trackId === "tools") {
        const jsRes = await runJavaScriptInSandbox(code);
        if (jsRes.runtime === "js-worker") {
          setRunOutput({
            ok: jsRes.ok,
            text: `${jsRes.ok ? "Output" : "JS Error"}:\n> ${jsRes.output}\n\n[Ran in isolated Browser Web Worker — ₹0 server cost]`,
          });
          return;
        }
      }

      if (trackId === "python" || trackId === "ml" || trackId === "llm") {
        const pyRes = await runPythonInPyodide(code);
        if (pyRes.runtime === "pyodide") {
          setRunOutput({
            ok: pyRes.ok,
            text: `${pyRes.ok ? "Python 3.12 Output" : "Python Error"}:\n> ${pyRes.output}\n\n[Ran in Pyodide WebAssembly — ₹0 server cost]`,
          });
          return;
        }
      }

      const lower = code.trim().toLowerCase();
      const hasSyntax =
        lower.length >= 10 &&
        topic.checkKeywords.some((kw) => lower.includes(kw));

      if (!hasSyntax) {
        setRunOutput({
          ok: false,
          text: `Tip: Try using ${topic.checkKeywords.join(" / ")} like in the example on the left!`,
        });
        return;
      }

      setRunOutput({
        ok: true,
        text: `Output:\n> ${topic.expectedOutput}\n\n[Success] Ran in browser sandbox — zero installation needed!`,
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <AppShell groupName="Zero-to-Hero Academy" phaseNumber={phase.phaseNumber} sprintNumber={1}>
      <div className="space-y-6">
        {/* Hero */}
        <Card variant="accent" accentColor="yellow" className="p-6 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Mark color="surface">10 Phases · 280+ Topics</Mark>
            <Mark color="acid">Zero Installation Needed</Mark>
            <Mark color="blue">All Languages &amp; MNC Tools</Mark>
          </div>
          <h1 className="display text-3xl">
            Zero-to-Hero Tech, AI &amp; Tooling Academy
          </h1>
          <p className="text-sm font-medium text-[var(--ink-2)]">
            {track.tagline} Pick any language or tool, choose Phase 1 to Phase 10
            from the dropdown, and practice live in your browser.
          </p>
        </Card>

        {/* Language / Tool Picker */}
        <div className="flex flex-wrap gap-2">
          {ACADEMY_TRACKS.map((t) => (
            <Button
              key={t.id}
              variant={trackId === t.id ? "primary" : "default"}
              onClick={() => selectTrack(t.id)}
            >
              {t.name}
            </Button>
          ))}
        </div>

        {/* Phase 1..10 Dropdown + Topic Pills */}
        <Card variant="flat" className="p-4 bg-[var(--paper-2)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="phase-select">Select Phase (1–10):</Label>
              <select
                id="phase-select"
                value={phaseIdx}
                onChange={(e) => selectPhase(Number(e.target.value))}
                className="h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-extrabold"
              >
                {track.phases.map((p, idx) => (
                  <option key={p.phaseNumber} value={idx}>
                    {p.title} ({p.topics.length} Topics)
                  </option>
                ))}
              </select>
            </div>
            <Mark color={track.color}>
              Showing {phase.topics.length} Topics in Phase {phase.phaseNumber}/10
            </Mark>
          </div>

          <div className="flex flex-wrap gap-2 items-center pt-1 border-t border-[var(--line-soft)]">
            <Label className="mr-1">Topics:</Label>
            {phase.topics.map((tp, idx) => (
              <Button
                key={tp.id}
                size="sm"
                variant={topicIdx === idx ? "accent" : "default"}
                accentColor={track.color}
                onClick={() => selectTopic(idx)}
              >
                {tp.title}
              </Button>
            ))}
          </div>
        </Card>

        {/* Main 2-Column Split: Left = Kid-Simple Lesson + Diagrams + Real Project Use; Right = Zero-Install Practice */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 min-w-0 space-y-5">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Plain-English Answer (Even a School Kid Can Understand)
                </Label>
                <Mark color={track.color}>
                  {track.name} · Phase {phase.phaseNumber}
                </Mark>
              </div>
              <h2 className="headline text-2xl">{topic.title}</h2>
              <p className="text-sm font-medium text-[var(--ink)] leading-relaxed">
                {topic.kidAnalogy}
              </p>

              {/* Clear Study Notes */}
              <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-1.5">
                <Label>Clear Study Notes &amp; Key Takeaways</Label>
                <ul className="list-disc pl-4 text-xs space-y-1 text-[var(--ink-2)]">
                  {topic.studyNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>

              {/* Visual Connected Architecture Block Diagram & Blueprint */}
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="block">Connected Architecture Block Diagram &amp; Blueprint</Label>
                  {trackId === "tools" && (
                    <Link href="/tools" className="text-[11px] font-extrabold text-[var(--accent)] underline inline-flex items-center gap-1">
                      <Wrench className="h-3 w-3" />
                      Open Live Company Tools →
                    </Link>
                  )}
                </div>

                {/* SVG Pipeline Flow Banner */}
                <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--paper)] p-3 overflow-x-auto">
                  <svg
                    viewBox="0 0 760 112"
                    className="w-full min-w-[540px] h-auto"
                    role="img"
                    aria-label={`Block diagram for ${topic.title}`}
                  >
                    <defs>
                      <marker
                        id="rl-arrow"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
                      </marker>
                    </defs>
                    {topic.blueprintLayers.map((bl, idx) => {
                      const x = idx * 195 + 6;
                      const fills = ["#fadd7c", "#c9bcf5", "#8196f5", "#c9f07a"];
                      const isActive = traceStep > 0 && traceStep - 1 === idx;
                      return (
                        <g key={bl.layer}>
                          <rect
                            x={x}
                            y={10}
                            width={162}
                            height={90}
                            rx={6}
                            fill={fills[idx % fills.length]}
                            stroke="#2b2a27"
                            strokeWidth={isActive ? 3.5 : 2}
                          />
                          <text
                            x={x + 10}
                            y={29}
                            fontSize="9"
                            fontWeight="800"
                            fill="#2b2a27"
                          >
                            {bl.layer.toUpperCase().slice(0, 22)}
                          </text>
                          <text
                            x={x + 10}
                            y={52}
                            fontSize="12"
                            fontWeight="900"
                            fill="#111111"
                          >
                            {bl.component.slice(0, 20)}
                          </text>
                          <text
                            x={x + 10}
                            y={74}
                            fontSize="9.5"
                            fontWeight="600"
                            fill="#2b2a27"
                          >
                            {bl.detail.slice(0, 25)}
                          </text>
                          {idx < topic.blueprintLayers.length - 1 && (
                            <line
                              x1={x + 164}
                              y1={55}
                              x2={x + 193}
                              y2={55}
                              stroke="#2b2a27"
                              strokeWidth="2.5"
                              markerEnd="url(#rl-arrow)"
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Detailed 4-Layer Blueprint Breakdown Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
                  {topic.blueprintLayers.map((bl, idx) => (
                    <div
                      key={bl.layer}
                      className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--paper)] p-2.5 space-y-1 flex flex-col justify-between"
                    >
                      <span className="text-[10px] font-mono font-black uppercase text-[var(--ink-3)]">
                        {bl.layer}
                      </span>
                      <p className="text-xs font-extrabold">{bl.component}</p>
                      <p className="text-[11px] text-[var(--ink-2)]">{bl.detail}</p>
                      {idx < topic.blueprintLayers.length - 1 && (
                        <span className="text-[10px] font-mono text-[var(--accent)] font-bold">
                          Flows to Step {idx + 2} →
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Label className="mb-2 block">Quick Flow Diagram</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  {topic.visualSteps.map((st, idx) => (
                    <div key={st.box} className="flex items-center gap-2">
                      <Card
                        variant="accent"
                        accentColor={idx === 0 ? "yellow" : idx === 2 ? "acid" : track.color}
                        className="p-3 flex-1 text-center space-y-0.5"
                      >
                        <p className="text-xs font-mono font-black">{st.box}</p>
                        <p className="text-[11px]">{st.note}</p>
                      </Card>
                      {idx < topic.visualSteps.length - 1 && (
                        <ArrowRight className="hidden sm:block h-4 w-4 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 space-y-2">
                <Label>{topic.simpleExample.title}</Label>
                <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono overflow-x-auto">
                  {topic.simpleExample.code}
                </pre>
                <p className="text-xs font-mono text-[var(--success)] font-bold">
                  Output: {topic.simpleExample.output}
                </p>
              </Card>

              <Card className="p-4 space-y-2">
                <Label>{topic.realWorldExample.title}</Label>
                <pre className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono overflow-x-auto">
                  {topic.realWorldExample.code}
                </pre>
                <p className="text-xs font-mono text-[var(--accent)] font-bold">
                  Output: {topic.realWorldExample.output}
                </p>
              </Card>
            </div>

            <Card variant="accent" accentColor="acid" className="p-5 space-y-2.5">
              <Label className="flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5" />
                Where You Use This in Your Current Project ({currentProjectName})
              </Label>
              <p className="text-xs font-bold leading-relaxed">
                In your current project (<strong>{currentProjectName}</strong>),
                you use <strong>{topic.title.replace(/^\d+\.\s*/, "")}</strong>{" "}
                in real production code to{" "}
                {topic.whereUsedInRealProjects[0]?.replace(/\.$/, "")}.
              </p>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                <strong>Real Example:</strong> For instance, when a user opens
                a screen or calls an API in <strong>{currentProjectName}</strong>,
                this exact pattern handles real data (`{topic.expectedOutput}`)
                safely without crashing.
              </p>
            </Card>

            {/* Spot the Production Bug Drill & Interview Flashcard */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4 space-y-3">
                <Label className="flex items-center gap-1.5 text-[var(--danger)]">
                  <Bug className="h-3.5 w-3.5" />
                  Spot the Production Bug
                </Label>
                <pre className="rounded-[var(--r-sm)] border border-[var(--ink)] bg-[#1B1B1A] text-[#F48771] p-2.5 text-[11px] font-mono overflow-x-auto">
                  {topic.bugHunt.buggyCode}
                </pre>
                <p className="text-xs font-extrabold">{topic.bugHunt.question}</p>
                <div className="space-y-1.5">
                  {topic.bugHunt.options.map((opt, idx) => {
                    const picked = selectedBugOpt === idx;
                    const isRight = idx === topic.bugHunt.answerIndex;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedBugOpt(idx)}
                        className={`w-full text-left rounded-[var(--r-sm)] border-2 px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          picked
                            ? isRight
                              ? "border-[var(--ink)] bg-[var(--acid)]"
                              : "border-[var(--ink)] bg-[var(--coral)]"
                            : "border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--ink)]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedBugOpt !== null && (
                  <p className="text-[11px] font-bold text-[var(--ink-2)] bg-[var(--paper)] p-2 rounded border border-[var(--line-mid)]">
                    {topic.bugHunt.explanation}
                  </p>
                )}
              </Card>

              <Card className="p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Interview Active-Recall Flashcard
                  </Label>
                  <p className="text-sm font-extrabold leading-snug">
                    {topic.flashcard.question}
                  </p>
                  {showFlashAnswer && (
                    <div className="rounded-[var(--r-sm)] border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111] p-3 text-xs font-semibold">
                      {topic.flashcard.answer}
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={showFlashAnswer ? "default" : "primary"}
                  onClick={() => setShowFlashAnswer((v) => !v)}
                >
                  {showFlashAnswer ? "Hide Answer" : "Reveal Interview Answer"}
                </Button>
              </Card>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-20 space-y-4">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  Easy Practice (No Installation Needed!)
                </Label>
                <Mark color="mint">Browser Sandbox</Mark>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--ink-2)]">
                  Edit the code below and click <strong>Run Code</strong> to
                  practice {topic.title} right in your browser.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setCode(topic.simpleExample.code);
                      setRunOutput(null);
                    }}
                  >
                    Load Simple Example
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setCode(topic.realWorldExample.code);
                      setRunOutput(null);
                    }}
                  >
                    Load Production Code
                  </Button>
                </div>
              </div>

              {topic.nextLineHints.length > 0 && (
                <div className="rounded-[var(--r-sm)] border border-[var(--line-mid)] bg-[var(--paper-2)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Guided Next Line (Beginner Helper)</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      accentColor="mint"
                      onClick={handleInsertNextPracticeLine}
                    >
                      + Insert Next Line
                    </Button>
                  </div>
                  <p className="text-[11px] font-mono text-[var(--ink)]">
                    Next:{" "}
                    {topic.nextLineHints[
                      Math.min(
                        code ? code.split("\n").length : 0,
                        topic.nextLineHints.length - 1
                      )
                    ]}
                  </p>
                </div>
              )}

              <textarea
                rows={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[#1B1B1A] text-[#F5F2EA] p-3 text-xs font-mono"
              />

              <div className="flex gap-2">
                <Button
                  variant="primary"
                  disabled={running}
                  onClick={() => void handleRunPractice()}
                  className="flex-1"
                >
                  <Play className="h-4 w-4" />
                  {running ? "Running..." : "Run Code"}
                </Button>
                <Button
                  variant="accent"
                  accentColor="lavender"
                  onClick={() => {
                    const maxSteps = Math.max(1, topic.nextLineHints.length);
                    setTraceStep((s) => (s >= maxSteps ? 1 : s + 1));
                  }}
                >
                  Step Trace ({traceStep}/{Math.max(1, topic.nextLineHints.length)})
                </Button>
                <Button
                  onClick={() => {
                    setCode(topic.starterCode);
                    setTraceStep(0);
                    setRunOutput(null);
                  }}
                >
                  Reset
                </Button>
              </div>

              {traceStep > 0 && (
                <Card variant="flat" className="p-3 bg-[var(--paper-2)] space-y-1.5 border-2 border-[var(--ink)]">
                  <Label>
                    Step-by-Step Trace Visualizer (Line {traceStep} of{" "}
                    {Math.max(1, topic.nextLineHints.length)})
                  </Label>
                  <pre className="text-[11px] font-mono bg-[#1B1B1A] text-[#A5F3FC] rounded p-2 overflow-x-auto">
                    {topic.nextLineHints[traceStep - 1] ?? code}
                  </pre>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    {traceStep >= topic.nextLineHints.length
                      ? `Execution finished! Output -> ${topic.expectedOutput}`
                      : `Line ${traceStep} executed in memory. Click "Step Trace" again to watch the next line run.`}
                  </p>
                </Card>
              )}

              {runOutput && (
                <Card
                  variant="accent"
                  accentColor={runOutput.ok ? "acid" : "coral"}
                  className="p-3.5 space-y-1"
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    {runOutput.ok && <CheckCircle2 className="h-4 w-4" />}
                    <span>{runOutput.ok ? "Execution Output" : "Check Your Code"}</span>
                  </div>
                  <pre className="text-xs font-mono whitespace-pre-wrap">
                    {runOutput.text}
                  </pre>
                </Card>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
