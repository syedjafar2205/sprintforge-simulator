"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Award, Check, Copy, Download, ExternalLink, Flame, Mail, Radio, Search, Send, ShieldCheck, Target, X } from "lucide-react";
import { BackButton } from "../roleloop/BackButton";
import { RoleLoopBrand } from "../roleloop/RoleLoopLogo";
import { HairlineFigure } from "../ui/HairlineFigure";
import { Button, Card, Input, Label, Mark, ThemeToggle } from "../roleloop/ui";
import { analyzeJdMatch } from "../../domain/jd-matcher";
import { ROLE_CATALOG } from "../../domain/roles";
import type { RoleId } from "../../domain/types";
import { startVisibilityAwarePoll } from "@/lib/visibility-polling";
import type { RecruiterShortlistCandidate } from "../../repositories/store";
import { RecruiterReelsSection } from "./RecruiterReelsSection";

function csvCell(val: string | number): string {
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

export function RecruiterShortlistClient({
  institutionName,
  institutionCode,
  city,
  candidates: initialCandidates,
  liveRoomsSummary: initialLiveRoomsSummary,
}: {
  institutionName: string;
  institutionCode: string;
  city: string;
  candidates: RecruiterShortlistCandidate[];
  liveRoomsSummary?: {
    openRoomsCount: number;
    inMatchCount: number;
    activeHumansTotal: number;
    totalRoomsCount: number;
  };
}) {
  const [candidates, setCandidates] = useState<RecruiterShortlistCandidate[]>(initialCandidates);
  const [liveRoomsSummary, setLiveRoomsSummary] = useState(initialLiveRoomsSummary);
  const [stageMode, setStageMode] = useState(false);
  const [copiedJoinUrl, setCopiedJoinUrl] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("stage") === "1") {
      setStageMode(true);
    }
  }, []);

  useEffect(() => {
    if (!stageMode) return;
    let active = true;
    const refreshLive = async () => {
      try {
        const res = await fetch(`/api/recruiter/${encodeURIComponent(institutionCode)}`, {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          candidates?: RecruiterShortlistCandidate[];
          liveRoomsSummary?: typeof initialLiveRoomsSummary;
        };
        if (json.candidates) setCandidates(json.candidates);
        if (json.liveRoomsSummary) setLiveRoomsSummary(json.liveRoomsSummary);
      } catch {
        // non-fatal poll failure
      }
    };
    const stopPoll = startVisibilityAwarePoll(refreshLive, 20_000);
    return () => {
      active = false;
      stopPoll();
    };
  }, [stageMode, institutionCode]);

  const totalCompletedTasks = useMemo(
    () => candidates.reduce((sum, c) => sum + c.completedTasksCount, 0),
    [candidates]
  );

  function handleCopyStageJoinLink() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/?campus=${encodeURIComponent(institutionCode)}`;
    navigator.clipboard?.writeText(url).catch(() => null);
    setCopiedJoinUrl(true);
    window.setTimeout(() => setCopiedJoinUrl(false), 1800);
  }
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [minReliability, setMinReliability] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [showJdRanker, setShowJdRanker] = useState(false);
  const [jdText, setJdText] = useState("");
  const [selectedCandidate, setSelectedCandidate] =
    useState<RecruiterShortlistCandidate | null>(null);
  const [recruiterName, setRecruiterName] = useState("");
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [stageMap, setStageMap] = useState<
    Record<string, "Reviewing" | "Shortlisted" | "Interview Sent">
  >(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(`roleloop_stages_${institutionCode}`);
      return raw ? (JSON.parse(raw) as Record<string, "Reviewing" | "Shortlisted" | "Interview Sent">) : {};
    } catch {
      return {};
    }
  });

  function setCandidateStage(
    username: string,
    stage: "Reviewing" | "Shortlisted" | "Interview Sent"
  ) {
    setStageMap((prev) => {
      const next = { ...prev, [username]: stage };
      if (typeof window !== "undefined") {
        localStorage.setItem(`roleloop_stages_${institutionCode}`, JSON.stringify(next));
      }
      return next;
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = candidates
      .filter((c) => {
        if (roleFilter !== "all" && c.roleId !== roleFilter) return false;
        if (c.reliabilityScore < minReliability) return false;
        if (q && !`${c.name} ${c.githubUsername} ${c.roleName}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .map((c) => {
        if (jdText.trim().length < 15) {
          return { ...c, jdMatchPct: null as number | null };
        }
        const report = analyzeJdMatch(jdText, {
          resumeBullets: [
            `${c.roleName} across ${c.rolesCovered}/14 agile sprint roles with ${c.completedTasksCount} verified deliverables`,
            `Reliability ${c.reliabilityScore}% on Project ${c.projectNumber}`,
          ],
          rolesCoveredCount: c.rolesCovered,
          currentProjectNumber: c.projectNumber,
          reliabilityScore: c.reliabilityScore,
          oaPassedCount: 0,
          interviewAverageScore: null,
        });
        return { ...c, jdMatchPct: report.matchPct };
      });
    if (jdText.trim().length >= 15) {
      list.sort((a, b) => (b.jdMatchPct ?? 0) - (a.jdMatchPct ?? 0));
    }
    return list;
  }, [candidates, roleFilter, minReliability, search, jdText]);

  function handleExportCsv() {
    const headers = [
      "Name",
      "RoleLoop Username",
      "Hiring Stage",
      "Role",
      "Project Progress",
      "Roles Covered",
      "Completed Tasks",
      "Reliability Score %",
      "Graduation Year",
      "Portfolio URL",
    ];
    const rows = filtered.map((c) =>
      [
        c.name,
        c.githubUsername,
        stageMap[c.githubUsername] ?? "Reviewing",
        c.roleName,
        `${c.projectNumber}/100`,
        `${c.rolesCovered}/14`,
        c.completedTasksCount,
        c.reliabilityScore,
        c.graduationYear,
        `${window.location.origin}/portfolio/${c.githubUsername}?view=institute`,
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roleloop-${institutionCode.toLowerCase()}-shortlist.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSendInterviewRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/recruiter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionCode,
          studentUsername: selectedCandidate.githubUsername,
          recruiterName,
          recruiterEmail,
          companyName,
          message,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice(json.error ?? "Could not submit interview request");
        return;
      }
      setNotice(
        `Interview request sent to ${selectedCandidate.name} (@${selectedCandidate.githubUsername})!`
      );
      setCandidateStage(selectedCandidate.githubUsername, "Interview Sent");
      setSelectedCandidate(null);
      setMessage("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] flex flex-col overflow-x-clip">
      <header
        className="sticky top-0 z-40 w-full border-b-2 border-[var(--ink)] bg-[var(--surface)] pt-[env(safe-area-inset-top)]"
      >
        <div className="max-w-6xl mx-auto w-full h-[56px] px-3 sm:px-5 lg:px-8 flex flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <BackButton fallbackHref="/" label="Back" hideLabelOnMobile />
            <Link href="/" aria-label="RoleLoop Home" className="inline-flex items-center shrink-0 no-underline">
              <RoleLoopBrand size={32} />
            </Link>
            <Mark color="acid" className="hidden md:inline-flex !shrink min-w-0 max-w-full !text-[11px] !py-1 !px-2.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Verified Campus Recruiter Room (Read-Only)</span>
            </Mark>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant={stageMode ? "primary" : "default"}
              onClick={() => setStageMode((v) => !v)}
              className="!h-9 text-xs"
            >
              <Radio className={`h-3.5 w-3.5 ${stageMode ? "animate-pulse" : ""}`} />
              {stageMode ? (
                <span>Stage Live ✓</span>
              ) : (
                <>
                  <span className="sm:hidden">Stage</span>
                  <span className="hidden sm:inline">Auditorium Stage Mode</span>
                </>
              )}
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <Card variant="accent" accentColor="yellow" className="p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-3 min-w-0 flex-1">
              <div className="flex flex-wrap gap-2">
                <Mark color="surface">{institutionCode}</Mark>
                <Mark color="mint">{city}</Mark>
                <Mark color="lavender">{candidates.length} Verified Candidates</Mark>
                {liveRoomsSummary && (
                  <Mark color="acid" className="inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {liveRoomsSummary.openRoomsCount} Open Rooms · {liveRoomsSummary.inMatchCount} Full Squads (14/14) · {liveRoomsSummary.activeHumansTotal} Coding Live
                  </Mark>
                )}
              </div>
              <h1 className="display text-3xl sm:text-4xl">
                {institutionName} — Verified Engineering Shortlist
              </h1>
              <p className="text-sm font-medium text-[var(--ink-2)]">
                Every student listed below has completed daily locked company sprints
                with verified code, edge-case handling, and peer/automated checks.
              </p>
            </div>
            <HairlineFigure
              name="sieve"
              size="sm"
              label="Interactive filtering sieves representing verified candidate shortlist"
              className="hidden sm:block !mx-0 !w-[168px] shrink-0"
            />
          </div>
        </Card>

        {stageMode && (
          <Card variant="accent" accentColor="acid" className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Mark color="surface" className="!text-[10px]">
                    LIVE AUDITORIUM STAGE · AUTO-REFRESHES EVERY 6S
                  </Mark>
                </div>
                <h2 className="headline text-2xl sm:text-3xl mt-1">
                  Join Campus Code: <span className="font-mono underline">{institutionCode}</span>
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[var(--ink-2)] mt-0.5">
                  Students: Open <strong>roleloop.in</strong> → Sign up → Enter Campus Code{" "}
                  <strong>{institutionCode}</strong> to join today&apos;s live 14-slot squad rooms.
                </p>
              </div>
              <Button
                size="sm"
                variant="accent"
                accentColor="yellow"
                onClick={handleCopyStageJoinLink}
                className="shrink-0"
              >
                {copiedJoinUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedJoinUrl ? "Stage Join Link Copied!" : "Copy Student Join Link"}
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Coding Live
                </p>
                <p className="headline text-2xl sm:text-3xl text-[var(--ink)]">
                  {liveRoomsSummary?.activeHumansTotal ?? candidates.length}
                </p>
              </div>
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Open 14-Slot Rooms
                </p>
                <p className="headline text-2xl sm:text-3xl text-[var(--ink)]">
                  {liveRoomsSummary?.openRoomsCount ?? 1}
                </p>
              </div>
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Full 14/14 Squads
                </p>
                <p className="headline text-2xl sm:text-3xl text-[var(--ink)]">
                  {liveRoomsSummary?.inMatchCount ?? 0}
                </p>
              </div>
              <div className="rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
                <p className="font-mono text-[10px] font-bold uppercase text-[var(--ink-3)]">
                  Deliverables Shipped
                </p>
                <p className="headline text-2xl sm:text-3xl text-[var(--ink)]">
                  {totalCompletedTasks}
                </p>
              </div>
            </div>
          </Card>
        )}

        {notice && (
          <Card variant="accent" accentColor="acid" className="p-3 text-xs font-extrabold">
            {notice}
          </Card>
        )}

        <RecruiterReelsSection institutionCode={institutionCode} stageMode={stageMode} />

        <div className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] z-30 -mx-4 lg:-mx-8 px-4 lg:px-8 py-2 bg-[var(--paper)] border-b border-[var(--line-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
          <Label>Showing {filtered.length} Shortlisted Engineers</Label>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" />
              <Input
                placeholder="Search candidate or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="!pl-8 !h-9 text-xs w-full sm:w-52"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-bold"
            >
              <option value="all">All 14 Engineering Roles</option>
              {(Object.keys(ROLE_CATALOG) as RoleId[]).map((rId) => (
                <option key={rId} value={rId}>
                  {ROLE_CATALOG[rId].name}
                </option>
              ))}
            </select>
            <select
              value={String(minReliability)}
              onChange={(e) => setMinReliability(Number(e.target.value))}
              className="h-9 rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--surface)] px-3 text-xs font-bold"
            >
              <option value="0">Any Score</option>
              <option value="80">80%+ Reliability</option>
              <option value="90">90%+ Reliability</option>
              <option value="100">100% Perfect Score</option>
            </select>
            <Button
              size="sm"
              variant={showJdRanker ? "primary" : "default"}
              onClick={() => setShowJdRanker((v) => !v)}
              className="!h-9 text-xs"
            >
              <Target className="h-3.5 w-3.5" />
              Rank by JD
            </Button>
            <Button size="sm" onClick={handleExportCsv} className="!h-9 text-xs">
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        {showJdRanker && (
          <Card variant="accent" accentColor="surface" className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" />
                Auto-Rank College Shortlist by Job Description
              </Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setJdText(
                      "Hiring Software Engineer (Full-Stack / Backend): REST APIs, PostgreSQL SQL queries, React TypeScript UI, Git PR code reviews, QA testing, and Agile sprint delivery."
                    )
                  }
                  className="!h-7 text-[11px]"
                >
                  Load Sample SDE JD
                </Button>
                {jdText && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setJdText("")}
                    className="!h-7 text-[11px]"
                  >
                    Clear JD
                  </Button>
                )}
              </div>
            </div>
            <textarea
              rows={2}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste your Job Description requirements to sort verified students by JD Match %..."
              className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
            />
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Card key={c.githubUsername} className="p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Mark color={c.roleColor} className="text-[10px]">
                    {c.roleName}
                  </Mark>
                  <div className="flex items-center gap-1.5">
                    {c.jdMatchPct !== null && (
                      <Mark color={c.jdMatchPct >= 75 ? "acid" : "yellow"} className="text-[10px]">
                        {c.jdMatchPct}% JD Fit
                      </Mark>
                    )}
                    <span className="text-xs font-black text-[var(--success)] inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5" />
                      {c.reliabilityScore}% Score
                    </span>
                  </div>
                </div>
                <div>
                  <h2 className="text-base font-extrabold">{c.name}</h2>
                  <p className="text-xs text-[var(--ink-2)] font-mono">
                    @{c.githubUsername} · Class of {c.graduationYear}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono pt-1">
                  <span className="rounded bg-[var(--paper-2)] px-2 py-0.5">
                    Project {c.projectNumber}/100
                  </span>
                  <span className="rounded bg-[var(--paper-2)] px-2 py-0.5">
                    Roles Covered: {c.rolesCovered}/14
                  </span>
                  {((c.independentInterviewSolves ?? 0) > 0 ||
                    (c.guidedInterviewPractice ?? 0) > 0) && (
                    <span className="rounded bg-[var(--acid)]/40 px-2 py-0.5 text-[#111] font-bold">
                      Solved Independently: {c.independentInterviewSolves ?? 0}/120 · Guided:{" "}
                      {c.guidedInterviewPractice ?? 0}
                    </span>
                  )}
                  {c.qualityStatus && (
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        c.qualityStatus === "Passed"
                          ? "bg-[var(--acid)] text-[#111]"
                          : "bg-[var(--yellow)] text-[#111]"
                      }`}
                    >
                      Quality {c.qualityStatus} · Grade {c.qualityGrade ?? "A"} ·{" "}
                      {c.qualityCoveragePct ?? 0}% Cov
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-bold text-[var(--ink-3)]">
                    Pipeline Stage:
                  </span>
                  <select
                    value={stageMap[c.githubUsername] ?? "Reviewing"}
                    onChange={(e) =>
                      setCandidateStage(
                        c.githubUsername,
                        e.target.value as "Reviewing" | "Shortlisted" | "Interview Sent"
                      )
                    }
                    className="rounded border border-[var(--ink)] bg-[var(--paper)] px-2 py-0.5 text-[10px] font-extrabold"
                  >
                    <option value="Reviewing">Reviewing</option>
                    <option value="Shortlisted">Shortlisted</option>
                    <option value="Interview Sent">Interview Sent</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  href={`/portfolio/${c.githubUsername}?view=institute`}
                  className="btn btn-primary press w-full text-xs"
                >
                  Inspect Verified Portfolio
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <Button
                  size="sm"
                  onClick={() => setSelectedCandidate(c)}
                  className="w-full text-xs"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Request Interview
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </main>

      {selectedCandidate && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <Card className="max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Direct Interview Invite</Label>
                <h2 className="headline text-lg mt-0.5">
                  Invite {selectedCandidate.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="btn press !h-8 !px-2"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSendInterviewRequest(e)} className="space-y-3">
              <div className="space-y-1">
                <Label>Company Name</Label>
                <Input
                  placeholder="Enter company or team name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>Your Name</Label>
                  <Input
                    placeholder="Hiring Lead"
                    value={recruiterName}
                    onChange={(e) => setRecruiterName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Work Email</Label>
                  <Input
                    type="email"
                    placeholder="hiring@company.com"
                    value={recruiterEmail}
                    onChange={(e) => setRecruiterEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Role / Scheduling Note</Label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="We reviewed your verified RoleLoop projects and would like to schedule a 30-min engineering round."
                  className="w-full rounded-[var(--r)] border-2 border-[var(--ink)] bg-[var(--field)] p-2.5 text-xs"
                />
              </div>
              <Button type="submit" variant="primary" className="w-full" disabled={sending}>
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending Invite..." : "Send Interview Request"}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
