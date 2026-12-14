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

interface CompanionTicket {
  key: string;
  title: string;
  type: "Story" | "Bug" | "Task";
  col: "todo" | "in_progress" | "in_review" | "done";
  priority: "P0 Critical" | "P1 High" | "P2 Medium";
  points: number;
  assignee: string;
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [newJiraComment, setNewJiraComment] = useState("");
  const [subtasksDone, setSubtasksDone] = useState<boolean[]>([true, false]);
  const [loggedHours, setLoggedHours] = useState<number>(2);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<"Story" | "Bug" | "Task">("Bug");
  const [companionTickets, setCompanionTickets] = useState<CompanionTicket[]>([
    {
      key: "SHOP-102",
      title: "Add DB composite index on orders(user_id, created_at)",
      type: "Task",
      col: "todo",
      priority: "P1 High",
      points: 3,
      assignee: "BE Squad",
    },
    {
      key: "SHOP-104",
      title: "Fix 400 JSON malformed error toast on mobile checkout",
      type: "Bug",
      col: "in_review",
      priority: "P0 Critical",
      points: 2,
      assignee: "QA / FE",
    },
    {
      key: "SHOP-99",
      title: "Configure CI pipeline typecheck + vitest gate",
      type: "Task",
      col: "done",
      priority: "P2 Medium",
      points: 3,
      assignee: "DevOps",
    },
  ]);

  const filteredCompanions = useMemo(() => {
    return companionTickets.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (
        searchQuery.trim() &&
        !`${t.key} ${t.title} ${t.assignee}`.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [companionTickets, priorityFilter, searchQuery]);

  const primaryMatches =
    (priorityFilter === "all" || jiraPriority === priorityFilter) &&
    (!searchQuery.trim() ||
      `${ticketKey} ${taskTitle}`.toLowerCase().includes(searchQuery.toLowerCase()));

  function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCompanionTickets((prev) => [
      {
        key: `SHOP-${110 + prev.length}`,
        title: newTitle.trim(),
        type: newType,
        col: "todo",
        priority: "P1 High",
        points: 2,
        assignee: roleLabel,
      },
      ...prev,
    ]);
    setNewTitle("");
    setShowCreate(false);
  }

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#DFE1E6] shadow-md bg-[#F4F5F7] text-[#172B4D] font-sans"
      style={{ colorScheme: "light" }}
    >
      {/* Top Sprint Board Navbar */}
      <div className="bg-[#0052CC] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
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
                className={`px-2 py-0.5 rounded text-[11px] font-bold capitalize ${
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
            className="inline-flex items-center gap-1 rounded bg-[#DEEBFF] text-[#0052CC] px-2.5 py-1 text-[11px] font-bold"
          >
            <Plus className="h-3 w-3" />
            Create Issue
          </button>
          <span className="bg-[#36B37E] text-white px-2 py-0.5 rounded text-[11px]">
            4d remaining
          </span>
        </div>
      </div>

      {/* Filter Toolbar & Optional Create Modal */}
      <div className="bg-white border-b border-[#DFE1E6] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
          <div className="relative min-w-0 w-full sm:w-56">
            <Search className="h-3.5 w-3.5 text-[#5E6C84] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search board tickets..."
              className="rounded border border-[#DFE1E6] bg-[#FAFBFC] pl-7 pr-2.5 py-1.5 sm:py-1 text-xs w-full min-w-0"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full sm:w-auto rounded border border-[#DFE1E6] bg-[#FAFBFC] px-2.5 py-1.5 sm:py-1 text-xs font-semibold"
          >
            <option value="all">All Priorities</option>
            <option value="P0 Critical">P0 Critical</option>
            <option value="P1 High">P1 High</option>
            <option value="P2 Medium">P2 Medium</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#5E6C84]">
              Velocity: {(jiraCol === "done" ? jiraPoints : 0) + companionTickets.filter((c) => c.col === "done").reduce((a, b) => a + b.points, 0)}/{jiraPoints + companionTickets.reduce((a, b) => a + b.points, 0)} pts
            </span>
            <div className="w-20 h-2 rounded-full bg-[#DFE1E6] overflow-hidden">
              <div
                className="h-full bg-[#36B37E] transition-all"
                style={{
                  width: `${Math.round(
                    (((jiraCol === "done" ? jiraPoints : 0) +
                      companionTickets.filter((c) => c.col === "done").reduce((a, b) => a + b.points, 0)) /
                      Math.max(1, jiraPoints + companionTickets.reduce((a, b) => a + b.points, 0))) *
                      100
                  )}%`,
                }}
              />
            </div>
          </div>
          <span className="text-[11px] font-semibold text-[#5E6C84]">
            · Role: {roleLabel}
          </span>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateIssue}
          className="bg-[#E9F2FF] border-b border-[#B3D4FF] px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 text-xs"
        >
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as "Story" | "Bug" | "Task")}
            className="w-full sm:w-auto rounded border border-[#DFE1E6] bg-white px-2.5 py-1.5 sm:py-1 font-bold"
          >
            <option value="Bug">Bug</option>
            <option value="Story">Story</option>
            <option value="Task">Task</option>
          </select>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Describe new sprint ticket..."
            className="w-full sm:flex-1 min-w-0 rounded border border-[#DFE1E6] bg-white px-2.5 py-1.5 sm:py-1"
            required
          />
          <button
            type="submit"
            className="w-full sm:w-auto rounded bg-[#0052CC] text-white px-3 py-1.5 sm:py-1 font-bold"
          >
            Add to Board
          </button>
        </form>
      )}

      {boardView === "backlog" ? (
        <div className="p-4 space-y-2 text-xs">
          <p className="font-bold text-[#5E6C84] uppercase text-[11px]">
            Sprint {sprintNumber} Backlog ({1 + filteredCompanions.length} Issues)
          </p>
          {[
            {
              key: ticketKey,
              title: taskTitle,
              type: issueType,
              col: jiraCol,
              priority: jiraPriority,
              points: jiraPoints,
              assignee: `You (${roleLabel})`,
            },
            ...filteredCompanions,
          ].map((item) => (
            <div
              key={item.key}
              className="rounded bg-white border border-[#DFE1E6] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-mono font-bold text-[10px]">
                  {item.type}
                </span>
                <span className="font-bold text-[#0052CC]">{item.key}</span>
                <span className="font-semibold truncate">{item.title}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-[#5E6C84]">{item.assignee}</span>
                <span className="rounded bg-[#EBECF0] px-1.5 py-0.5 font-bold uppercase text-[10px]">
                  {item.col.replace("_", " ")}
                </span>
                <span className="rounded-full bg-[#DFE1E6] px-2 py-0.5 font-bold">
                  {item.points} pts
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 4 Kanban Columns */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            {(["todo", "in_progress", "in_review", "done"] as const).map((col) => {
              const companionsInCol = filteredCompanions.filter((t) => t.col === col);
              const count = (primaryMatches && jiraCol === col ? 1 : 0) + companionsInCol.length;
              return (
                <div key={col} className="rounded bg-[#EBECF0] p-2 space-y-2 min-h-[260px]">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5E6C84] px-1">
                    <span>{col.replace("_", " ")}</span>
                    <span>{count}</span>
                  </div>

                  {primaryMatches && jiraCol === col && (
                    <div className="rounded bg-white p-2.5 shadow-sm border-2 border-[#0052CC] space-y-2">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#0052CC]">{ticketKey}</span>
                        <span className="rounded-full bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-bold">
                          {jiraPoints} pts
                        </span>
                      </div>
                      <p className="text-[11px] font-bold leading-snug">{taskTitle}</p>
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        <span className="rounded bg-[#FFEBE6] text-[#BF2600] px-1 py-0.5">
                          {jiraPriority.split(" ")[0]}
                        </span>
                        <span className="rounded bg-[#E3FCEF] text-[#006644] px-1 py-0.5">
                          {roleLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {(["todo", "in_progress", "in_review", "done"] as const)
                          .filter((c) => c !== col)
                          .map((target) => (
                            <button
                              key={target}
                              type="button"
                              onClick={() => {
                                setJiraCol(target);
                                persistToolPatch({ jiraCol: target });
                              }}
                              className="rounded bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              → {target.replace("_", " ")}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {companionsInCol.map((c) => {
                    const colOrder: Array<"todo" | "in_progress" | "in_review" | "done"> = [
                      "todo",
                      "in_progress",
                      "in_review",
                      "done",
                    ];
                    const idx = colOrder.indexOf(c.col);
                    const nextCol = idx < colOrder.length - 1 ? colOrder[idx + 1] : null;
                    return (
                      <div
                        key={c.key}
                        className="rounded bg-white/95 p-2 shadow-sm border border-[#DFE1E6] space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#5E6C84]">{c.key}</span>
                          <span className="rounded bg-[#F4F5F7] px-1 py-0.5 font-semibold">
                            {c.type}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium leading-snug">{c.title}</p>
                        <div className="flex items-center justify-between gap-1 text-[10px] text-[#5E6C84]">
                          <span>
                            {c.assignee} · {c.points} pts
                          </span>
                          {nextCol && (
                            <button
                              type="button"
                              onClick={() =>
                                setCompanionTickets((prev) =>
                                  prev.map((item) =>
                                    item.key === c.key ? { ...item, col: nextCol } : item
                                  )
                                )
                              }
                              className="rounded bg-[#F4F5F7] hover:bg-[#DEEBFF] text-[#0052CC] px-1.5 py-0.5 font-bold text-[9px]"
                            >
                              → {nextCol.replace("_", " ")}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Full Jira Ticket Inspector */}
          <div className="lg:col-span-5 rounded bg-white border border-[#DFE1E6] p-4 space-y-3 text-xs">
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
                  {[2, 3, 5, 8].map((pts) => (
                    <option key={pts} value={pts}>
                      {pts} pts
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <h3 className="font-bold text-sm">{taskTitle}</h3>
              <p className="text-[#5E6C84] mt-1">{taskDescription}</p>
            </div>

            <div className="rounded bg-[#F4F5F7] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>
                Branch: <code className="font-mono font-bold text-[#0052CC]">feat/{ticketKey.toLowerCase()}</code>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold">Time Logged: {loggedHours}h</span>
                <button
                  type="button"
                  onClick={() => setLoggedHours((h) => h + 1)}
                  className="rounded border border-[#DFE1E6] bg-white px-1.5 py-0.5 font-bold text-[10px]"
                >
                  +1h Worklog
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-bold text-[11px] uppercase text-[#5E6C84]">Subtasks</p>
              {[
                "Add boundary validation & unit specs",
                "Verify mobile responsive output before PR",
              ].map((sub, i) => (
                <label key={sub} className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={subtasksDone[i]}
                    onChange={() =>
                      setSubtasksDone((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
                    }
                  />
                  <span className={subtasksDone[i] ? "line-through text-[#5E6C84]" : ""}>
                    {sub}
                  </span>
                </label>
              ))}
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
              <div className="max-h-24 overflow-y-auto space-y-1">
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
                <button
                  type="submit"
                  className="rounded bg-[#0052CC] text-white px-2.5 py-1 text-xs font-bold"
                >
                  Post
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
