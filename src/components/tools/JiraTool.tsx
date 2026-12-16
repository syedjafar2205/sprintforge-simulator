"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import type { StudentToolWorkspace } from "../../domain/types";

export interface JiraToolProps {
  projectName: string;
  sprintNumber: number;
  ticketKey: string;
  taskTitle: string;
  taskDescription: string;
  roleLabel: string;
  jiraCol: "todo" | "in_progress" | "in_review" | "done";
  setJiraCol: (col: "todo" | "in_progress" | "in_review" | "done") => void;
  jiraPriority: "P0 Critical" | "P1 High" | "P2 Medium";
  setJiraPriority: (p: "P0 Critical" | "P1 High" | "P2 Medium") => void;
  jiraPoints: number;
  setJiraPoints: (pts: number) => void;
  jiraAcChecked: boolean[];
  setJiraAcChecked: React.Dispatch<React.SetStateAction<boolean[]>>;
  jiraComments: string[];
  setJiraComments: React.Dispatch<React.SetStateAction<string[]>>;
  persistToolPatch: (patch: Partial<Omit<StudentToolWorkspace, "userId" | "updatedAt">>) => void;
}

type ColId = "todo" | "in_progress" | "in_review" | "done";

interface CompanionTicket {
  key: string;
  title: string;
  description: string;
  type: "Story" | "Bug" | "Task";
  col: ColId;
  priority: "P0 Critical" | "P1 High" | "P2 Medium";
  points: number;
  assignee: string;
  label: string;
  subtasks: Array<{ label: string; done: boolean }>;
  comments: string[];
}

const COLUMN_META: Array<{ id: ColId; title: string; wipLimit?: number }> = [
  { id: "todo", title: "TO DO" },
  { id: "in_progress", title: "IN PROGRESS", wipLimit: 3 },
  { id: "in_review", title: "IN REVIEW", wipLimit: 3 },
  { id: "done", title: "DONE" },
];

export function JiraTool({
  projectName,
  sprintNumber,
  ticketKey,
  taskTitle,
  taskDescription,
  roleLabel,
  jiraCol,
  setJiraCol,
  jiraPriority,
  setJiraPriority,
  jiraPoints,
  setJiraPoints,
  jiraAcChecked,
  setJiraAcChecked,
  jiraComments,
  setJiraComments,
  persistToolPatch,
}: JiraToolProps) {
  const [boardView, setBoardView] = useState<"sprint" | "backlog">("sprint");
  const [issueType, setIssueType] = useState<"Story" | "Bug" | "Task">("Story");
  const [primaryLabel, setPrimaryLabel] = useState("sprint-goal");
  const [primaryAssignee, setPrimaryAssignee] = useState(`You (${roleLabel})`);
  const [primaryTitleOverride, setPrimaryTitleOverride] = useState<string | null>(null);
  const [primaryDescOverride, setPrimaryDescOverride] = useState<string | null>(null);
  const [primarySubtasks, setPrimarySubtasks] = useState<Array<{ label: string; done: boolean }>>([
    { label: "Add boundary validation & unit specs", done: true },
    { label: "Verify mobile 360px responsive layout", done: false },
  ]);
  const [newSubtaskInput, setNewSubtaskInput] = useState("");
  const [selectedTicketKey, setSelectedTicketKey] = useState<string>(ticketKey);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [newJiraComment, setNewJiraComment] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<"Story" | "Bug" | "Task">("Bug");
  const [newPts, setNewPts] = useState<number>(3);
  const [companionTickets, setCompanionTickets] = useState<CompanionTicket[]>([
    {
      key: "SHOP-104",
      title: "Add DB composite index on orders(user_id, created_at)",
      description: "Eliminate full table Seq Scan during checkout history fetch.",
      type: "Task",
      col: "todo",
      priority: "P1 High",
      points: 3,
      assignee: "Data Eng",
      label: "perf",
      subtasks: [{ label: "Verify EXPLAIN ANALYZE plan", done: false }],
      comments: ["Data Eng: Index migration ready for review."],
    },
    {
      key: "SHOP-106",
      title: "Fix 400 validation error toast overlap on 360px phones",
      description: "Ensure error banner scrolls smoothly into view above CTA.",
      type: "Bug",
      col: "in_review",
      priority: "P0 Critical",
      points: 2,
      assignee: "Auto QA",
      label: "mobile-ui",
      subtasks: [{ label: "Retest on Android 360px", done: true }],
      comments: ["Auto QA: Screenshot diff verified cleanly."],
    },
    {
      key: "SHOP-102",
      title: "Wire idempotency guard header for repeat UPI submissions",
      description: "Deduplicate identical payment retries within 60-second window.",
      type: "Story",
      col: "done",
      priority: "P0 Critical",
      points: 5,
      assignee: "Backend Lead",
      label: "security",
      subtasks: [{ label: "Add retry unit test", done: true }],
      comments: ["Backend Lead: Verified 0 duplicate charges in soak run."],
    },
  ]);

  const effectivePrimaryTitle = primaryTitleOverride ?? taskTitle;
  const effectivePrimaryDesc = primaryDescOverride ?? taskDescription;

  const filteredCompanions = useMemo(
    () =>
      companionTickets.filter(
        (t) =>
          (priorityFilter === "all" || t.priority === priorityFilter) &&
          (assigneeFilter === "all" || t.assignee === assigneeFilter) &&
          (!searchQuery.trim() ||
            `${t.key} ${t.title} ${t.assignee} ${t.label}`
              .toLowerCase()
              .includes(searchQuery.trim().toLowerCase()))
      ),
    [companionTickets, priorityFilter, assigneeFilter, searchQuery]
  );

  const primaryMatches =
    (priorityFilter === "all" || jiraPriority === priorityFilter) &&
    (assigneeFilter === "all" || primaryAssignee.includes(assigneeFilter)) &&
    (!searchQuery.trim() ||
      `${ticketKey} ${effectivePrimaryTitle} ${roleLabel} ${primaryLabel}`
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase()));

  const selectedCompanion = companionTickets.find((c) => c.key === selectedTicketKey) ?? null;
  const isInspectingPrimary = !selectedCompanion;

  const totalPoints =
    jiraPoints + companionTickets.reduce((sum, item) => sum + item.points, 0);
  const donePoints =
    (jiraCol === "done" ? jiraPoints : 0) +
    companionTickets.filter((c) => c.col === "done").reduce((sum, c) => sum + c.points, 0);
  const velocityPct = totalPoints > 0 ? Math.min(100, Math.round((donePoints / totalPoints) * 100)) : 0;

  function moveTicketToColumn(key: string, target: ColId) {
    if (key === ticketKey) {
      setJiraCol(target);
      persistToolPatch({ jiraCol: target });
      return;
    }
    setCompanionTickets((prev) =>
      prev.map((c) => (c.key === key ? { ...c, col: target } : c))
    );
  }

  function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const createdKey = `SHOP-${110 + companionTickets.length}`;
    setCompanionTickets((prev) => [
      {
        key: createdKey,
        title: newTitle.trim(),
        description: "Sprint ticket created inside Company Tools Sprint Board.",
        type: newType,
        col: "todo",
        priority: "P1 High",
        points: newPts,
        assignee: roleLabel,
        label: "sprint-ticket",
        subtasks: [],
        comments: [],
      },
      ...prev,
    ]);
    setSelectedTicketKey(createdKey);
    setNewTitle("");
    setShowCreate(false);
  }

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#DFE1E6] shadow-md bg-[#F4F5F7] text-[#172B4D] font-sans"
      style={{ colorScheme: "light" }}
    >
      {/* Top Sprint Board Navbar */}
      <div className="bg-[#0052CC] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shrink-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-bold tracking-tight text-sm">Sprint Board</span>
          <span className="opacity-70">/</span>
          <span>{projectName}</span>
          <span className="bg-white/20 px-2 py-0.5 rounded">Sprint {sprintNumber}</span>
          <div className="flex gap-1 ml-1">
            {(["sprint", "backlog"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setBoardView(v)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold capitalize cursor-pointer ${
                  boardView === v ? "bg-white text-[#0052CC]" : "bg-white/15 text-white"
                }`}
              >
                {v === "sprint" ? "Active Sprint" : "Backlog Queue"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1 rounded bg-[#DEEBFF] text-[#0052CC] px-2.5 py-1 text-[11px] font-bold cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Create Issue
          </button>
          <span className="bg-[#36B37E] text-white px-2 py-0.5 rounded text-[11px]">
            4d remaining
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border-b border-[#DFE1E6] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="relative min-w-0 w-48 sm:w-56">
            <Search className="h-3.5 w-3.5 text-[#5E6C84] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search key, label, assignee..."
              className="rounded border border-[#DFE1E6] bg-[#FAFBFC] pl-7 pr-2.5 py-1 text-xs w-full min-w-0"
            />
          </div>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1 text-xs font-semibold"
          >
            <option value="all">All Priorities</option>
            <option value="P0 Critical">P0 Critical</option>
            <option value="P1 High">P1 High</option>
            <option value="P2 Medium">P2 Medium</option>
          </select>
          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1 text-xs font-semibold"
          >
            <option value="all">All Assignees</option>
            <option value={roleLabel}>You ({roleLabel})</option>
            <option value="Data Eng">Data Eng</option>
            <option value="Auto QA">Auto QA</option>
            <option value="Backend Lead">Backend Lead</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[#5E6C84]">
            Sprint Velocity: {donePoints}/{totalPoints} pts ({velocityPct}%)
          </span>
          <div className="w-24 h-2 rounded-full bg-[#DFE1E6] overflow-hidden">
            <div className="h-full bg-[#36B37E] transition-all" style={{ width: `${velocityPct}%` }} />
          </div>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateTicket}
          className="bg-[#FAFBFC] border-b border-[#DFE1E6] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs shrink-0"
        >
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as "Story" | "Bug" | "Task")}
            className="rounded border border-[#DFE1E6] bg-white px-2 py-1 font-bold"
          >
            <option value="Bug">Bug</option>
            <option value="Story">Story</option>
            <option value="Task">Task</option>
          </select>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Describe new sprint ticket..."
            className="flex-1 min-w-[200px] rounded border border-[#DFE1E6] bg-white px-2.5 py-1"
            required
          />
          <select
            value={newPts}
            onChange={(e) => setNewPts(Number(e.target.value))}
            className="rounded border border-[#DFE1E6] bg-white px-2 py-1 font-bold"
          >
            {[1, 2, 3, 5, 8].map((pt) => (
              <option key={pt} value={pt}>
                {pt} pts
              </option>
            ))}
          </select>
          <button type="submit" className="rounded bg-[#0052CC] text-white px-3 py-1 font-bold cursor-pointer">
            Add Issue
          </button>
        </form>
      )}

      {boardView === "backlog" ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2 text-xs">
          <p className="font-bold text-[#5E6C84] uppercase text-[11px]">
            Sprint {sprintNumber} Backlog ({1 + filteredCompanions.length} Issues · Drag or click any issue)
          </p>
          {[
            {
              key: ticketKey,
              title: effectivePrimaryTitle,
              type: issueType,
              col: jiraCol,
              priority: jiraPriority,
              points: jiraPoints,
              assignee: primaryAssignee,
              label: primaryLabel,
            },
            ...filteredCompanions,
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setSelectedTicketKey(item.key);
                setBoardView("sprint");
              }}
              className="w-full text-left rounded bg-white border border-[#DFE1E6] hover:border-[#0052CC] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-mono font-bold text-[10px]">
                  {item.type}
                </span>
                <span className="font-bold text-[#0052CC]">{item.key}</span>
                <span className="font-semibold truncate">{item.title}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="rounded bg-[#EAE6FF] text-[#403294] px-1.5 py-0.5 text-[10px] font-bold">
                  {item.label}
                </span>
                <span className="text-[#5E6C84]">{item.assignee}</span>
                <span className="rounded bg-[#EBECF0] px-1.5 py-0.5 font-bold uppercase text-[10px]">
                  {item.col.replace("_", " ")}
                </span>
                <span className="rounded-full bg-[#DFE1E6] px-2 py-0.5 font-bold">
                  {item.points} pts
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0 p-3 sm:p-4 gap-4 lg:overflow-y-auto">
          {/* 4 Drag-and-Drop Kanban Columns */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 items-start">
            {COLUMN_META.map((colMeta) => {
              const col = colMeta.id;
              const companionsInCol = filteredCompanions.filter((t) => t.col === col);
              const count = (primaryMatches && jiraCol === col ? 1 : 0) + companionsInCol.length;
              const overWip = Boolean(colMeta.wipLimit && count > colMeta.wipLimit);
              return (
                <div
                  key={col}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggingKey) {
                      moveTicketToColumn(draggingKey, col);
                      setDraggingKey(null);
                    }
                  }}
                  className={`rounded p-2 space-y-2 min-h-[300px] border transition-colors ${
                    overWip
                      ? "bg-[#FFEBE6] border-[#BF2600]"
                      : "bg-[#EBECF0] border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5E6C84] px-1">
                    <span>{colMeta.title}</span>
                    <span className={overWip ? "text-[#BF2600] font-black" : ""}>
                      {count}
                      {colMeta.wipLimit ? ` / max ${colMeta.wipLimit}` : ""}
                    </span>
                  </div>

                  {primaryMatches && jiraCol === col && (
                    <div
                      draggable
                      onDragStart={() => setDraggingKey(ticketKey)}
                      onClick={() => setSelectedTicketKey(ticketKey)}
                      className={`rounded bg-white p-2.5 shadow-sm border-2 space-y-2 cursor-pointer ${
                        isInspectingPrimary ? "border-[#0052CC] ring-2 ring-[#0052CC]/25" : "border-[#DFE1E6]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                        <span className="rounded-full bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-bold">
                          {jiraPoints} pts
                        </span>
                      </div>
                      <p className="text-[11px] font-bold leading-snug">{effectivePrimaryTitle}</p>
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        <span className="rounded bg-[#FFEBE6] text-[#BF2600] px-1 py-0.5">
                          {jiraPriority.split(" ")[0]}
                        </span>
                        <span className="rounded bg-[#E3FCEF] text-[#006644] px-1 py-0.5">
                          {primaryAssignee}
                        </span>
                        <span className="rounded bg-[#EAE6FF] text-[#403294] px-1 py-0.5">
                          {primaryLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-0.5" onClick={(e) => e.stopPropagation()}>
                        {(["todo", "in_progress", "in_review", "done"] as const)
                          .filter((c) => c !== col)
                          .map((target) => (
                            <button
                              key={target}
                              type="button"
                              onClick={() => moveTicketToColumn(ticketKey, target)}
                              className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                            >
                              → {target.replace("_", " ")}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {companionsInCol.map((c) => {
                    const colOrder: ColId[] = ["todo", "in_progress", "in_review", "done"];
                    const idx = colOrder.indexOf(c.col);
                    const nextCol = idx < colOrder.length - 1 ? colOrder[idx + 1] : null;
                    const active = selectedTicketKey === c.key;
                    return (
                      <div
                        key={c.key}
                        draggable
                        onDragStart={() => setDraggingKey(c.key)}
                        onClick={() => setSelectedTicketKey(c.key)}
                        className={`rounded bg-white/95 p-2 shadow-sm border-2 space-y-1.5 cursor-pointer ${
                          active ? "border-[#0052CC] ring-2 ring-[#0052CC]/25" : "border-[#DFE1E6]"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#5E6C84]">{c.key}</span>
                          <span className="rounded bg-[#F4F5F7] px-1 py-0.5 font-semibold">{c.type}</span>
                        </div>
                        <p className="text-[11px] font-medium leading-snug">{c.title}</p>
                        <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                          <span className="rounded bg-[#EAE6FF] text-[#403294] px-1 py-0.5">
                            {c.label}
                          </span>
                          <span className="rounded bg-[#F4F5F7] text-[#5E6C84] px-1 py-0.5">
                            {c.assignee} · {c.points} pts
                          </span>
                        </div>
                        {nextCol && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveTicketToColumn(c.key, nextCol);
                            }}
                            className="rounded bg-[#F4F5F7] hover:bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-bold text-[9px] cursor-pointer"
                          >
                            → {nextCol.replace("_", " ")}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Interactive Selected Ticket Inspector */}
          <div className="lg:col-span-5 rounded bg-white border border-[#DFE1E6] p-4 space-y-3 text-xs overflow-y-auto">
            {isInspectingPrimary ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE1E6] pb-2">
                  <div className="flex items-center gap-1.5">
                    <select
                      value={issueType}
                      onChange={(e) => setIssueType(e.target.value as "Story" | "Bug" | "Task")}
                      className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-bold text-[11px]"
                    >
                      <option value="Story">Story</option>
                      <option value="Bug">Bug</option>
                      <option value="Task">Task</option>
                    </select>
                    <span className="font-bold text-[#0052CC] text-sm">{ticketKey}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <select
                      value={jiraPriority}
                      onChange={(e) => {
                        const p = e.target.value as "P0 Critical" | "P1 High" | "P2 Medium";
                        setJiraPriority(p);
                        persistToolPatch({ jiraPriority: p });
                      }}
                      className="rounded border border-[#DFE1E6] bg-[#FAFBFC] px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      <option value="P0 Critical">P0 Critical</option>
                      <option value="P1 High">P1 High</option>
                      <option value="P2 Medium">P2 Medium</option>
                    </select>
                    <select
                      value={jiraPoints}
                      onChange={(e) => {
                        const pts = Number(e.target.value);
                        setJiraPoints(pts);
                        persistToolPatch({ jiraPoints: pts });
                      }}
                      className="rounded border border-[#DFE1E6] bg-[#FAFBFC] px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      {[1, 2, 3, 5, 8].map((pts) => (
                        <option key={pts} value={pts}>
                          {pts} pts
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <input
                    aria-label="Edit ticket title"
                    value={effectivePrimaryTitle}
                    onChange={(e) => setPrimaryTitleOverride(e.target.value)}
                    className="w-full rounded border border-transparent hover:border-[#DFE1E6] focus:border-[#0052CC] px-1.5 py-1 font-bold text-sm focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    aria-label="Edit ticket description"
                    value={effectivePrimaryDesc}
                    onChange={(e) => setPrimaryDescOverride(e.target.value)}
                    className="w-full rounded border border-[#DFE1E6] bg-[#FAFBFC] px-2 py-1.5 text-xs text-[#42526E]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="space-y-0.5">
                    <span className="text-[10px] font-bold text-[#5E6C84] block">Assignee</span>
                    <input
                      value={primaryAssignee}
                      onChange={(e) => setPrimaryAssignee(e.target.value)}
                      className="w-full rounded border border-[#DFE1E6] px-2 py-1 text-[11px] font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] font-bold text-[#5E6C84] block">Label</span>
                    <input
                      value={primaryLabel}
                      onChange={(e) => setPrimaryLabel(e.target.value)}
                      className="w-full rounded border border-[#DFE1E6] px-2 py-1 text-[11px] font-semibold"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <p className="font-bold text-[11px] uppercase text-[#5E6C84]">
                    Subtasks ({primarySubtasks.filter((s) => s.done).length}/{primarySubtasks.length})
                  </p>
                  {primarySubtasks.map((sub, i) => (
                    <label key={i} className="flex items-center gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={sub.done}
                        onChange={() =>
                          setPrimarySubtasks((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, done: !item.done } : item))
                          )
                        }
                      />
                      <span className={sub.done ? "line-through text-[#5E6C84]" : ""}>{sub.label}</span>
                    </label>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      value={newSubtaskInput}
                      onChange={(e) => setNewSubtaskInput(e.target.value)}
                      placeholder="Add new subtask..."
                      className="flex-1 rounded border border-[#DFE1E6] px-2 py-1 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSubtaskInput.trim()) return;
                        setPrimarySubtasks((prev) => [...prev, { label: newSubtaskInput.trim(), done: false }]);
                        setNewSubtaskInput("");
                      }}
                      className="rounded bg-[#EBECF0] hover:bg-[#DEEBFF] text-[#0052CC] px-2 py-1 font-bold text-[10px] cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div className="rounded bg-[#F4F5F7] p-2.5 space-y-1.5">
                  {(() => {
                    const acItems = [
                      "Works without crashing on null/zero inputs",
                      "Verified on mobile 360px & slow 3G",
                      "Reviewed & ready for PR / QA verification",
                    ];
                    const checkedCount = acItems.filter((_, i) => Boolean(jiraAcChecked[i])).length;
                    return (
                      <>
                        <p className="font-bold text-[11px] uppercase text-[#5E6C84]">
                          Acceptance Criteria ({checkedCount}/{acItems.length} Checked)
                        </p>
                        {acItems.map((ac, idx) => (
                          <label key={ac} className="flex items-center gap-2 cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={Boolean(jiraAcChecked[idx])}
                              onChange={() => {
                                const nextAc = acItems.map((_, i) =>
                                  i === idx ? !jiraAcChecked[i] : Boolean(jiraAcChecked[i])
                                );
                                setJiraAcChecked(nextAc);
                                persistToolPatch({ jiraAcChecked: nextAc });
                              }}
                            />
                            <span className={jiraAcChecked[idx] ? "line-through text-[#5E6C84]" : ""}>
                              {ac}
                            </span>
                          </label>
                        ))}
                      </>
                    );
                  })()}
                </div>

                <div className="space-y-2 border-t border-[#DFE1E6] pt-2">
                  <p className="font-bold text-[11px] uppercase text-[#5E6C84]">
                    Activity &amp; Comments ({jiraComments.length})
                  </p>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {jiraComments.map((c, i) => (
                      <div key={i} className="rounded bg-[#FAFBFC] border border-[#DFE1E6] p-1.5 text-[11px]">
                        {c}
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newJiraComment.trim()) return;
                      const nextComments = [...jiraComments, `You: ${newJiraComment.trim()}`];
                      setJiraComments(nextComments);
                      persistToolPatch({ jiraComments: nextComments });
                      setNewJiraComment("");
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      value={newJiraComment}
                      onChange={(e) => setNewJiraComment(e.target.value)}
                      placeholder="Add status comment..."
                      className="flex-1 rounded border border-[#DFE1E6] px-2 py-1 text-xs"
                    />
                    <button type="submit" className="rounded bg-[#0052CC] text-white px-2.5 py-1 text-xs font-bold cursor-pointer">
                      Post
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE1E6] pb-2">
                  <span className="font-bold text-[#0052CC] text-sm">
                    {selectedCompanion.key} ({selectedCompanion.type})
                  </span>
                  <select
                    value={selectedCompanion.col}
                    onChange={(e) => moveTicketToColumn(selectedCompanion.key, e.target.value as ColId)}
                    className="rounded border border-[#DFE1E6] bg-[#DEEBFF] text-[#0052CC] px-2 py-0.5 text-[11px] font-bold"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <h3 className="font-bold text-sm">{selectedCompanion.title}</h3>
                <p className="text-[#5E6C84]">{selectedCompanion.description}</p>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded bg-[#FFEBE6] text-[#BF2600] px-2 py-0.5 font-bold">
                    {selectedCompanion.priority}
                  </span>
                  <span className="rounded bg-[#EAE6FF] text-[#403294] px-2 py-0.5 font-bold">
                    {selectedCompanion.label}
                  </span>
                  <span className="rounded bg-[#EBECF0] px-2 py-0.5 font-bold">
                    {selectedCompanion.assignee} · {selectedCompanion.points} pts
                  </span>
                </div>
                <div className="space-y-1.5 pt-1">
                  <p className="font-bold text-[11px] uppercase text-[#5E6C84]">Comments</p>
                  {selectedCompanion.comments.map((cm, idx) => (
                    <div key={idx} className="rounded bg-[#FAFBFC] border border-[#DFE1E6] p-1.5 text-[11px]">
                      {cm}
                    </div>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newJiraComment.trim()) return;
                      setCompanionTickets((prev) =>
                        prev.map((c) =>
                          c.key === selectedCompanion.key
                            ? { ...c, comments: [...c.comments, `You: ${newJiraComment.trim()}`] }
                            : c
                        )
                      );
                      setNewJiraComment("");
                    }}
                    className="flex gap-1.5 pt-1"
                  >
                    <input
                      value={newJiraComment}
                      onChange={(e) => setNewJiraComment(e.target.value)}
                      placeholder="Comment on this ticket..."
                      className="flex-1 rounded border border-[#DFE1E6] px-2 py-1 text-xs"
                    />
                    <button type="submit" className="rounded bg-[#0052CC] text-white px-2.5 py-1 text-xs font-bold cursor-pointer">
                      Post
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
