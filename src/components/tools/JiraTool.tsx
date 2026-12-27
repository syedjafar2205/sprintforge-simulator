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

export interface ArchivedSprintTicket {
  key: string;
  title: string;
  description: string;
  type: "Story" | "Bug" | "Task";
  status: "Done" | "Verified";
  points: number;
  roleOwner: string;
  qaNotes: string;
}

export interface ArchivedSprint {
  id: string;
  sprintNumber: number;
  label: string;
  goal: string;
  completedDate: string;
  tickets: ArchivedSprintTicket[];
}

export const PAST_SPRINTS_ARCHIVE: ArchivedSprint[] = [
  {
    id: "sprint-1",
    sprintNumber: 1,
    label: "Sprint 1 · Foundation & Auth",
    goal: "Bootstrap repo structure, session cookies, and sign-in validation.",
    completedDate: "12 weeks ago",
    tickets: [
      {
        key: "RL-101",
        title: "Scaffold workspace project healthcheck & env schema",
        description: "Validate required runtime environment keys on boot with clear startup errors.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "DevOps",
        qaNotes: "QA: Verified fast-fail error message when session secret is missing.",
      },
      {
        key: "RL-102",
        title: "Implement email OTP sign-in flow & 6-digit expiry guard",
        description: "Enforce 10-minute OTP TTL and single-use verification lockouts.",
        type: "Story",
        status: "Done",
        points: 5,
        roleOwner: "Backend",
        qaNotes: "Security: Confirmed expired and reused OTP codes return 401.",
      },
      {
        key: "RL-103",
        title: "Fix mobile 360px sign-in modal horizontal overflow",
        description: "Prevent input widths from overflowing small Android viewports.",
        type: "Bug",
        status: "Verified",
        points: 2,
        roleOwner: "Frontend",
        qaNotes: "Auto QA: Passed 360x800 layout audit with zero horizontal scroll.",
      },
    ],
  },
  {
    id: "sprint-2",
    sprintNumber: 2,
    label: "Sprint 2 · Catalog & Schema",
    goal: "Model products, inventory constraints, and responsive grid cards.",
    completedDate: "11 weeks ago",
    tickets: [
      {
        key: "RL-104",
        title: "Create products & categories tables with positive price CHECK",
        description: "Store prices in integer paise to prevent floating-point rounding drift.",
        type: "Story",
        status: "Verified",
        points: 5,
        roleOwner: "Data Eng",
        qaNotes: "DBA: Confirmed integer price_paise constraint rejects negative values.",
      },
      {
        key: "RL-105",
        title: "Build catalog filter chips & empty-state placeholder",
        description: "Show clear retry CTA when filtered category returns zero items.",
        type: "Story",
        status: "Done",
        points: 3,
        roleOwner: "Frontend",
        qaNotes: "UI/UX: Contrast and keyboard focus order signed off.",
      },
      {
        key: "RL-106",
        title: "Add GET /items pagination limit clamp (1..50)",
        description: "Prevent unbounded ?limit=99999 queries from scanning entire catalog.",
        type: "Bug",
        status: "Verified",
        points: 3,
        roleOwner: "Backend",
        qaNotes: "Manual QA: Tested limit=0, limit=20, and limit=500 edge cases.",
      },
    ],
  },
  {
    id: "sprint-3",
    sprintNumber: 3,
    label: "Sprint 3 · Cart State & Qty Guards",
    goal: "Harden cart quantity boundaries and mobile drawer ergonomics.",
    completedDate: "10 weeks ago",
    tickets: [
      {
        key: "RL-107",
        title: "Enforce integer qty > 0 in cart update endpoint",
        description: "Reject decimals, zero, and negative quantities with 400 Bad Request.",
        type: "Bug",
        status: "Verified",
        points: 5,
        roleOwner: "Backend",
        qaNotes: "Auto QA: Regression test suite covers qty=0, -1, and 1.5.",
      },
      {
        key: "RL-108",
        title: "Build slide-over cart drawer with live subtotal breakdown",
        description: "Sync item count badge and sticky checkout summary bar.",
        type: "Story",
        status: "Done",
        points: 5,
        roleOwner: "Frontend",
        qaNotes: "UI/UX: Verified 44px touch targets on +/- stepper buttons.",
      },
      {
        key: "RL-109",
        title: "Write cart acceptance criteria & boundary test matrix",
        description: "Document empty cart, out-of-stock, and max-per-order rules.",
        type: "Task",
        status: "Verified",
        points: 2,
        roleOwner: "BA / PO",
        qaNotes: "Test Lead: All 8 matrix cases mapped to automated specs.",
      },
    ],
  },
  {
    id: "sprint-4",
    sprintNumber: 4,
    label: "Sprint 4 · Coupons & Pricing Engine",
    goal: "Server-side promo calculation and discount abuse protection.",
    completedDate: "9 weeks ago",
    tickets: [
      {
        key: "RL-110",
        title: "Compute coupon discounts strictly on server from DB rules",
        description: "Ignore client-supplied discount totals to prevent price tampering.",
        type: "Story",
        status: "Verified",
        points: 8,
        roleOwner: "Security",
        qaNotes: "Security: Verified tampered payload totalPaise is ignored.",
      },
      {
        key: "RL-111",
        title: "Fix null item crash when promo reaches 100% cap",
        description: "Guard against null line items inside calculateCartTotal reducer.",
        type: "Bug",
        status: "Verified",
        points: 3,
        roleOwner: "Backend",
        qaNotes: "Manual QA: Reproduced crash payload now returns safe 400 response.",
      },
      {
        key: "RL-112",
        title: "Localize coupon error messages across EN / HI / TA / TE",
        description: "Publish expired and minimum-spend strings in Copy Studio.",
        type: "Task",
        status: "Done",
        points: 2,
        roleOwner: "BA / PO",
        qaNotes: "PO: Verified all 4 locale strings fit within 2-line mobile alert.",
      },
    ],
  },
  {
    id: "sprint-5",
    sprintNumber: 5,
    label: "Sprint 5 · Checkout & Idempotency",
    goal: "Eliminate duplicate order charges under flaky mobile networks.",
    completedDate: "8 weeks ago",
    tickets: [
      {
        key: "RL-113",
        title: "Require X-Idempotency-Key header on POST /checkout",
        description: "Deduplicate identical payment retries within a 60-second window.",
        type: "Story",
        status: "Verified",
        points: 5,
        roleOwner: "Backend",
        qaNotes: "Auto QA: Parallel double-submit test produced exactly 1 order row.",
      },
      {
        key: "RL-114",
        title: "Disable Pay CTA while checkout request is in-flight",
        description: "Show spinner and prevent accidental double-taps on slow 3G.",
        type: "Bug",
        status: "Done",
        points: 2,
        roleOwner: "Frontend",
        qaNotes: "UI/UX: Verified button aria-busy state and disabled styling.",
      },
      {
        key: "RL-115",
        title: "Add composite index on orders(user_id, created_at)",
        description: "Replace full table Seq Scan with sub-2ms Index Scan.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "Data Eng",
        qaNotes: "Data Eng: EXPLAIN ANALYZE latency dropped from 41ms to 1.4ms.",
      },
      {
        key: "RL-116",
        title: "Smoke test checkout rollback on simulated gateway timeout",
        description: "Ensure inventory stock count rolls back cleanly on 504.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "Manual QA",
        qaNotes: "Manual QA: Stock count remained unchanged after 5 retry timeouts.",
      },
    ],
  },
  {
    id: "sprint-6",
    sprintNumber: 6,
    label: "Sprint 6 · Order Receipts & Tracking",
    goal: "Instant order confirmation view and ownership authorization checks.",
    completedDate: "7 weeks ago",
    tickets: [
      {
        key: "RL-117",
        title: "Fix IDOR vulnerability on GET /orders/:id endpoint",
        description: "Verify authenticated session userId owns the requested order.",
        type: "Bug",
        status: "Verified",
        points: 5,
        roleOwner: "Security",
        qaNotes: "Security: Cross-user order fetch now strictly returns 403 Forbidden.",
      },
      {
        key: "RL-118",
        title: "Design & build Order Receipt confirmation card",
        description: "Display itemized paise totals, timestamp, and invoice download.",
        type: "Story",
        status: "Done",
        points: 3,
        roleOwner: "UI/UX",
        qaNotes: "UI/UX: Matched spacing tokens and receipt contrast spec.",
      },
      {
        key: "RL-119",
        title: "Add order status timeline breadcrumbs & telemetry",
        description: "Emit structured breadcrumbs for Placed -> Paid -> Fulfilled.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "Prod Ops",
        qaNotes: "Prod Ops: Confirmed trace spans appear in Bug Monitor.",
      },
    ],
  },
  {
    id: "sprint-7",
    sprintNumber: 7,
    label: "Sprint 7 · Rate Limiting & Campus NAT",
    goal: "Protect public endpoints without blocking shared campus Wi-Fi users.",
    completedDate: "6 weeks ago",
    tickets: [
      {
        key: "RL-120",
        title: "Tune sliding-window rate limiter for shared campus NAT IPs",
        description: "Separate authenticated user buckets from anonymous IP bursts.",
        type: "Story",
        status: "Verified",
        points: 5,
        roleOwner: "Security",
        qaNotes: "Prod Ops: False-positive 429 rate dropped to 0% in lab soak test.",
      },
      {
        key: "RL-121",
        title: "Return Retry-After header on 429 Too Many Requests",
        description: "Help frontend surface friendly countdown banner instead of crash.",
        type: "Task",
        status: "Done",
        points: 2,
        roleOwner: "Backend",
        qaNotes: "API Sandbox: Verified 429 payload includes retryAfterSeconds.",
      },
      {
        key: "RL-122",
        title: "Add automated burst test to CI pipeline",
        description: "Assert burst threshold triggers 429 without any 5xx crash.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "Auto QA",
        qaNotes: "Auto QA: Runs cleanly under 400ms in Vitest suite.",
      },
    ],
  },
  {
    id: "sprint-8",
    sprintNumber: 8,
    label: "Sprint 8 · Search & Query Performance",
    goal: "Optimize slow analytics aggregations and catalog text search.",
    completedDate: "5 weeks ago",
    tickets: [
      {
        key: "RL-123",
        title: "Eliminate N+1 product lookup inside order history API",
        description: "Batch product joins in single SQL query with projection.",
        type: "Bug",
        status: "Verified",
        points: 5,
        roleOwner: "Backend",
        qaNotes: "Data Eng: Query count per request reduced from 21 to 1.",
      },
      {
        key: "RL-124",
        title: "Add category & status revenue GROUP BY reporting query",
        description: "Provide daily GMV summary for finance and ops dashboards.",
        type: "Story",
        status: "Done",
        points: 3,
        roleOwner: "Data Eng",
        qaNotes: "Data Eng: Verified totals match settled order ledger to the paisa.",
      },
      {
        key: "RL-125",
        title: "Debounce catalog search input (250ms) & cancel stale fetches",
        description: "Prevent out-of-order search results flickering on slow 3G.",
        type: "Bug",
        status: "Verified",
        points: 3,
        roleOwner: "Frontend",
        qaNotes: "Manual QA: Verified AbortController cancels superseded requests.",
      },
    ],
  },
  {
    id: "sprint-9",
    sprintNumber: 9,
    label: "Sprint 9 · Accessibility & Mobile Polish",
    goal: "Achieve WCAG AAA text contrast and keyboard dialog trapping.",
    completedDate: "4 weeks ago",
    tickets: [
      {
        key: "RL-126",
        title: "Trap keyboard focus & restore trigger on modal Escape",
        description: "Ensure Tab cycling stays inside open dialogs for screen readers.",
        type: "Story",
        status: "Verified",
        points: 5,
        roleOwner: "Frontend",
        qaNotes: "Auto QA: E2E Tab focus-trap assertion passes across 8 cycles.",
      },
      {
        key: "RL-127",
        title: "Upgrade status pill contrast to >= 7:1 on mobile light mode",
        description: "Adjust warning badge ink & background tokens in UI Spec.",
        type: "Task",
        status: "Done",
        points: 2,
        roleOwner: "UI/UX",
        qaNotes: "UI/UX: Token audit reports 13.2:1 AAA contrast.",
      },
      {
        key: "RL-128",
        title: "Fix sticky error banner overlap above 360px Pay CTA",
        description: "Reserve inline alert slot so primary button never jumps.",
        type: "Bug",
        status: "Verified",
        points: 3,
        roleOwner: "Frontend",
        qaNotes: "Manual QA: Zero layout shift verified on 360x800 Android.",
      },
    ],
  },
  {
    id: "sprint-10",
    sprintNumber: 10,
    label: "Sprint 10 · Headless Copy & Localization",
    goal: "Multi-locale transactional copy workflow and draft/publish gate.",
    completedDate: "3 weeks ago",
    tickets: [
      {
        key: "RL-129",
        title: "Add en-IN reference diff toggle inside Copy Studio editor",
        description: "Let translators inspect source English copy while editing HI/TA/TE.",
        type: "Story",
        status: "Done",
        points: 3,
        roleOwner: "BA / PO",
        qaNotes: "PO: Reduced translation mismatch bugs by half in review.",
      },
      {
        key: "RL-130",
        title: "Block publishing when required headline or CTA is empty",
        description: "Validate content schema limits before pushing live JSON.",
        type: "Bug",
        status: "Verified",
        points: 3,
        roleOwner: "Frontend",
        qaNotes: "Auto QA: Publish button disables cleanly when headline > 80 chars.",
      },
      {
        key: "RL-131",
        title: "Standardize refund policy & OTP email subject templates",
        description: "Add revision history snapshots for compliance audit trail.",
        type: "Task",
        status: "Verified",
        points: 2,
        roleOwner: "BA / PO",
        qaNotes: "Test Lead: Version restore checked across all 4 locales.",
      },
    ],
  },
  {
    id: "sprint-11",
    sprintNumber: 11,
    label: "Sprint 11 · Observability & Alerting",
    goal: "Structured error traces, span waterfalls, and on-call runbooks.",
    completedDate: "2 weeks ago",
    tickets: [
      {
        key: "RL-132",
        title: "Add span timing waterfall for checkout DB & middleware hops",
        description: "Pinpoint latency spikes across coupon query and payment lock.",
        type: "Story",
        status: "Verified",
        points: 5,
        roleOwner: "DevOps",
        qaNotes: "Prod Ops: Spans accurately break down 82ms request total.",
      },
      {
        key: "RL-133",
        title: "Redact authorization headers & tokens from error breadcrumbs",
        description: "Scrub bearer tokens before shipping crash context to Bug Monitor.",
        type: "Bug",
        status: "Verified",
        points: 5,
        roleOwner: "Security",
        qaNotes: "Security: Confirmed zero raw credentials appear in captured traces.",
      },
      {
        key: "RL-134",
        title: "Document P0 incident triage checklist & regression stub generator",
        description: "Require unit test reproduction before closing production alerts.",
        type: "Task",
        status: "Done",
        points: 2,
        roleOwner: "Scrum Master",
        qaNotes: "Scrum Master: Adopted across all 14 squad roles.",
      },
    ],
  },
  {
    id: "sprint-12",
    sprintNumber: 12,
    label: "Sprint 12 · Release Hardening & CI Gate",
    goal: "Zero-regression pre-launch gate across unit, typecheck, and E2E.",
    completedDate: "1 week ago",
    tickets: [
      {
        key: "RL-135",
        title: "Enforce strict TypeScript & ESLint security header CI gate",
        description: "Block PR merge on any type error or missing CSP header.",
        type: "Task",
        status: "Verified",
        points: 3,
        roleOwner: "DevOps",
        qaNotes: "DevOps: CI gate runs in under 11 seconds per commit.",
      },
      {
        key: "RL-136",
        title: "Resolve cart merge race condition on concurrent tab checkout",
        description: "Use optimistic version check before deducting product inventory.",
        type: "Bug",
        status: "Verified",
        points: 5,
        roleOwner: "Backend",
        qaNotes: "Auto QA: Concurrent promise race test leaves stock >= 0.",
      },
      {
        key: "RL-137",
        title: "Run full mobile 360px & tablet 768px E2E overflow sweep",
        description: "Verify zero horizontal scroll across workspace and work tools.",
        type: "Story",
        status: "Done",
        points: 3,
        roleOwner: "Test Lead",
        qaNotes: "Test Lead: 100% pass across all 17 routes.",
      },
    ],
  },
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
  const [boardView, setBoardView] = useState<"sprint" | "backlog" | "archive">("sprint");
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>("active");
  const [selectedArchiveTicketKey, setSelectedArchiveTicketKey] = useState<string>(
    PAST_SPRINTS_ARCHIVE[PAST_SPRINTS_ARCHIVE.length - 1].tickets[0].key
  );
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

  const activeArchiveSprint =
    selectedArchiveId === "active"
      ? null
      : PAST_SPRINTS_ARCHIVE.find((s) => s.id === selectedArchiveId) ?? PAST_SPRINTS_ARCHIVE[0];
  const inspectedArchiveTicket = activeArchiveSprint
    ? activeArchiveSprint.tickets.find((t) => t.key === selectedArchiveTicketKey) ??
      activeArchiveSprint.tickets[0]
    : null;
  const archiveTotalPoints = activeArchiveSprint
    ? activeArchiveSprint.tickets.reduce((sum, t) => sum + t.points, 0)
    : 0;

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
    <div className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[var(--line-mid)] shadow-md bg-[var(--paper)] text-[var(--ink)] font-sans">
      {/* Top Sprint Board Navbar */}
      <div className="bg-[#0052CC] text-white px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 text-xs font-semibold shrink-0 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3 min-w-0 w-full sm:w-auto">
          <div className="flex items-start sm:items-center gap-1.5 min-w-0">
            <span className="font-bold tracking-tight text-sm shrink-0">Sprint Board</span>
            <span className="opacity-70 shrink-0">/</span>
            <span className="min-w-0 flex-1 break-words line-clamp-2 sm:line-clamp-none leading-snug">
              {projectName}
            </span>
          </div>
          <select
            aria-label="Switch sprint archive"
            value={selectedArchiveId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedArchiveId(nextId);
              if (nextId === "active") {
                setBoardView("sprint");
              } else {
                const found = PAST_SPRINTS_ARCHIVE.find((s) => s.id === nextId);
                if (found?.tickets[0]) setSelectedArchiveTicketKey(found.tickets[0].key);
                setBoardView("archive");
              }
            }}
            className="w-full sm:w-auto max-w-full min-h-[38px] sm:min-h-0 bg-white/20 text-white border border-white/25 px-2.5 py-1 sm:py-0.5 rounded text-sm sm:text-[11px] font-bold cursor-pointer"
          >
            <option value="active" className="text-[#172B4D] bg-white">
              Sprint {sprintNumber} (Active)
            </option>
            {PAST_SPRINTS_ARCHIVE.map((sp) => (
              <option key={sp.id} value={sp.id} className="text-[#172B4D] bg-white">
                {sp.label} (Done)
              </option>
            ))}
          </select>
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-1 sm:ml-1 max-w-full">
            {(["sprint", "backlog", "archive"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  if (v === "archive") {
                    if (selectedArchiveId === "active") {
                      const latestPast = PAST_SPRINTS_ARCHIVE[PAST_SPRINTS_ARCHIVE.length - 1];
                      setSelectedArchiveId(latestPast.id);
                      setSelectedArchiveTicketKey(latestPast.tickets[0].key);
                    }
                    setBoardView("archive");
                  } else {
                    setSelectedArchiveId("active");
                    setBoardView(v);
                  }
                }}
                className={`shrink-0 whitespace-nowrap min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                  boardView === v ? "bg-white text-[#0052CC]" : "bg-white/15 text-white"
                }`}
              >
                {v === "sprint"
                  ? "Active Sprint"
                  : v === "backlog"
                    ? "Backlog Queue"
                    : `Past Sprints (${PAST_SPRINTS_ARCHIVE.length})`}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
      <div className="bg-[var(--surface)] border-b border-[var(--line-soft)] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="relative min-w-0 w-full sm:w-48">
            <Search className="h-3.5 w-3.5 text-[var(--ink-3)] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search key, label, assignee..."
              className="rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] pl-7 pr-2.5 py-1 text-base sm:text-xs w-full min-w-0"
            />
          </div>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2.5 py-1 text-xs font-semibold"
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
            className="rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2.5 py-1 text-xs font-semibold"
          >
            <option value="all">All Assignees</option>
            <option value={roleLabel}>You ({roleLabel})</option>
            <option value="Data Eng">Data Eng</option>
            <option value="Auto QA">Auto QA</option>
            <option value="Backend Lead">Backend Lead</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--ink-2)] tabular-nums">
            Sprint Velocity: {donePoints}/{totalPoints} pts ({velocityPct}%)
          </span>
          <div className="w-24 h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div className="h-full bg-[#36B37E] transition-[width] duration-200" style={{ width: `${velocityPct}%` }} />
          </div>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateTicket}
          className="bg-[var(--paper-2)] border-b border-[var(--line-soft)] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs shrink-0"
        >
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as "Story" | "Bug" | "Task")}
            className="rounded border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] px-2 py-1 font-bold"
          >
            <option value="Bug">Bug</option>
            <option value="Story">Story</option>
            <option value="Task">Task</option>
          </select>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Describe new sprint ticket..."
            className="flex-1 min-w-0 w-full sm:min-w-[200px] rounded border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] px-2.5 py-1"
            required
          />
          <select
            value={newPts}
            onChange={(e) => setNewPts(Number(e.target.value))}
            className="rounded border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] px-2 py-1 font-bold"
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

      {boardView === "archive" && activeArchiveSprint ? (
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-3 p-3 sm:p-4 overflow-y-auto text-xs">
          {/* Left: 12 Past Sprints List */}
          <div className="lg:col-span-4 rounded bg-[var(--surface)] border border-[var(--line-mid)] p-3 space-y-2 overflow-y-auto max-h-64 lg:max-h-none">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--line-soft)]">
              <p className="font-bold text-[11px] uppercase text-[var(--ink-3)]">
                Completed Sprints ({PAST_SPRINTS_ARCHIVE.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedArchiveId("active");
                  setBoardView("sprint");
                }}
                className="rounded bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-2 py-0.5 text-[10px] font-bold cursor-pointer"
              >
                ← Active Sprint {sprintNumber}
              </button>
            </div>
            <div className="space-y-1.5">
              {PAST_SPRINTS_ARCHIVE.map((sp) => {
                const pts = sp.tickets.reduce((s, t) => s + t.points, 0);
                const selected = sp.id === activeArchiveSprint.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedArchiveId(sp.id);
                      if (sp.tickets[0]) setSelectedArchiveTicketKey(sp.tickets[0].key);
                    }}
                    className={`w-full text-left rounded border p-2 space-y-1 cursor-pointer ${
                      selected
                        ? "border-[#0052CC] bg-[#DEEBFF]/50 dark:border-[#60A5FA] dark:bg-[#1E3A8A]/30"
                        : "border-[var(--line-soft)] bg-[var(--paper)] hover:border-[#0052CC] dark:hover:border-[#60A5FA]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-[var(--ink)]">{sp.label}</span>
                      <span className="rounded bg-[#E3FCEF] text-[#006644] dark:bg-emerald-500/20 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                        {pts}/{pts} pts · 100%
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--ink-3)] line-clamp-1">{sp.goal}</p>
                    <p className="text-[10px] text-[var(--ink-3)]">
                      {sp.tickets.length} tickets · Shipped {sp.completedDate}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center & Right: Selected Past Sprint Tickets + Inspector */}
          <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
            <div className="rounded bg-[var(--surface)] border border-[var(--line-mid)] p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-[var(--ink)]">
                  {projectName} · {activeArchiveSprint.label}
                </p>
                <p className="text-[11px] text-[var(--ink-3)]">{activeArchiveSprint.goal}</p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="rounded bg-[#E3FCEF] text-[#006644] dark:bg-emerald-500/20 dark:text-emerald-300 px-2.5 py-1">
                  Velocity: {archiveTotalPoints}/{archiveTotalPoints} pts (100% Done)
                </span>
                <span className="rounded bg-[var(--paper-2)] text-[var(--ink-2)] px-2 py-1">
                  {activeArchiveSprint.completedDate}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 flex-1 min-h-0">
              <div className="md:col-span-6 space-y-2">
                {activeArchiveSprint.tickets.map((tk) => {
                  const activeTk = inspectedArchiveTicket?.key === tk.key;
                  return (
                    <button
                      key={tk.key}
                      type="button"
                      onClick={() => setSelectedArchiveTicketKey(tk.key)}
                      className={`w-full text-left rounded bg-[var(--surface)] border-2 p-2.5 space-y-1.5 cursor-pointer ${
                        activeTk ? "border-[#0052CC] dark:border-[#60A5FA] ring-2 ring-[#0052CC]/20" : "border-[var(--line-soft)]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#0052CC] dark:text-[#93C5FD]">{tk.key} · {tk.type}</span>
                        <span className="rounded bg-[#E3FCEF] text-[#006644] dark:bg-emerald-500/20 dark:text-emerald-300 px-1.5 py-0.5 font-bold">
                          {tk.status} · {tk.points} pts
                        </span>
                      </div>
                      <p className="font-bold text-xs text-[var(--ink)]">{tk.title}</p>
                      <p className="text-[10.5px] text-[var(--ink-3)]">Owner: {tk.roleOwner}</p>
                    </button>
                  );
                })}
              </div>

              {inspectedArchiveTicket && (
                <div className="md:col-span-6 rounded bg-[var(--surface)] border border-[var(--line-mid)] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-2">
                    <span className="font-bold text-sm text-[#0052CC] dark:text-[#93C5FD]">
                      {inspectedArchiveTicket.key} ({inspectedArchiveTicket.type})
                    </span>
                    <span className="rounded bg-[#E3FCEF] text-[#006644] dark:bg-emerald-500/20 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                      {inspectedArchiveTicket.status}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-[var(--ink)]">{inspectedArchiveTicket.title}</h3>
                  <p className="text-[11px] text-[var(--ink-2)]">{inspectedArchiveTicket.description}</p>
                  <div className="flex flex-wrap gap-2 text-[10.5px]">
                    <span className="rounded bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-2 py-0.5 font-bold">
                      Owner: {inspectedArchiveTicket.roleOwner}
                    </span>
                    <span className="rounded bg-[var(--paper-2)] text-[var(--ink)] px-2 py-0.5 font-bold">
                      {inspectedArchiveTicket.points} Story Points
                    </span>
                  </div>
                  <div className="rounded bg-[var(--paper)] border border-[var(--line-soft)] p-2.5 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-[var(--ink-3)]">QA &amp; Review Sign-Off</p>
                    <p className="text-[11px] text-[var(--ink)]">{inspectedArchiveTicket.qaNotes}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : boardView === "backlog" ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2 text-xs">
          <p className="font-bold text-[var(--ink-3)] uppercase text-[11px]">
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
              className="w-full text-left rounded bg-[var(--surface)] border border-[var(--line-mid)] hover:border-[#0052CC] dark:hover:border-[#60A5FA] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-1.5 py-0.5 font-mono font-bold text-[10px]">
                  {item.type}
                </span>
                <span className="font-bold text-[#0052CC] dark:text-[#93C5FD]">{item.key}</span>
                <span className="font-semibold text-[var(--ink)] truncate">{item.title}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="rounded bg-[#EAE6FF] text-[#403294] dark:bg-violet-500/20 dark:text-violet-300 px-1.5 py-0.5 text-[10px] font-bold">
                  {item.label}
                </span>
                <span className="text-[var(--ink-3)]">{item.assignee}</span>
                <span className="rounded bg-[var(--paper-2)] text-[var(--ink-2)] px-1.5 py-0.5 font-bold uppercase text-[10px]">
                  {item.col.replace("_", " ")}
                </span>
                <span className="rounded-full bg-[var(--surface-2)] text-[var(--ink)] px-2 py-0.5 font-bold">
                  {item.points} pts
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0 p-3 sm:p-4 gap-4 lg:overflow-y-auto">
          {/* 4 Drag-and-Drop Kanban Columns */}
          <div className="relative lg:col-span-7 min-w-0">
          <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 pb-2 pr-6 md:pr-0 md:grid md:grid-cols-2 xl:grid-cols-4 md:overflow-visible items-start">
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
                  className={`w-[280px] shrink-0 snap-start md:w-auto rounded p-2 space-y-2 min-h-[300px] border transition-colors ${
                    overWip
                      ? "bg-[#FFEBE6] border-[#BF2600] dark:bg-rose-500/15 dark:border-rose-400"
                      : "bg-[var(--paper-2)] border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[var(--ink-3)] px-1">
                    <span>{colMeta.title}</span>
                    <span className={overWip ? "text-[#BF2600] dark:text-rose-300 font-black" : ""}>
                      {count}
                      {colMeta.wipLimit ? ` / max ${colMeta.wipLimit}` : ""}
                    </span>
                  </div>

                  {primaryMatches && jiraCol === col && (
                    <div
                      draggable
                      onDragStart={() => setDraggingKey(ticketKey)}
                      onClick={() => setSelectedTicketKey(ticketKey)}
                      className={`rounded bg-[var(--surface)] p-2.5 shadow-sm border-2 space-y-2 cursor-pointer ${
                        isInspectingPrimary ? "border-[#0052CC] dark:border-[#60A5FA] ring-2 ring-[#0052CC]/25" : "border-[var(--line-soft)]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#0052CC] dark:text-[#93C5FD]">{ticketKey}</span>
                        <span className="rounded-full bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-1.5 py-0.5 font-bold">
                          {jiraPoints} pts
                        </span>
                      </div>
                      <p className="text-[11px] font-bold leading-snug text-[var(--ink)]">{effectivePrimaryTitle}</p>
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        <span className="rounded bg-[#FFEBE6] text-[#BF2600] dark:bg-rose-500/20 dark:text-rose-300 px-1 py-0.5">
                          {jiraPriority.split(" ")[0]}
                        </span>
                        <span className="rounded bg-[#E3FCEF] text-[#006644] dark:bg-emerald-500/20 dark:text-emerald-300 px-1 py-0.5">
                          {primaryAssignee}
                        </span>
                        <span className="rounded bg-[#EAE6FF] text-[#403294] dark:bg-violet-500/20 dark:text-violet-300 px-1 py-0.5">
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
                              className="rounded bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] min-h-[32px] px-2 py-1 text-[10px] font-bold cursor-pointer"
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
                        className={`rounded bg-[var(--surface)] p-2 shadow-sm border-2 space-y-1.5 cursor-pointer ${
                          active ? "border-[#0052CC] dark:border-[#60A5FA] ring-2 ring-[#0052CC]/25" : "border-[var(--line-soft)]"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[var(--ink-3)]">{c.key}</span>
                          <span className="rounded bg-[var(--paper-2)] text-[var(--ink-2)] px-1 py-0.5 font-semibold">{c.type}</span>
                        </div>
                        <p className="text-[11px] font-medium leading-snug text-[var(--ink)]">{c.title}</p>
                        <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                          <span className="rounded bg-[#EAE6FF] text-[#403294] dark:bg-violet-500/20 dark:text-violet-300 px-1 py-0.5">
                            {c.label}
                          </span>
                          <span className="rounded bg-[var(--paper-2)] text-[var(--ink-3)] px-1 py-0.5">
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
                            className="rounded bg-[var(--paper-2)] hover:bg-[#DEEBFF] dark:hover:bg-[#1E3A8A]/45 text-[#0052CC] dark:text-[#93C5FD] min-h-[32px] px-2 py-1 font-bold text-[9px] cursor-pointer"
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
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[var(--paper)] to-transparent md:hidden" />
          </div>

          {/* Interactive Selected Ticket Inspector */}
          <div className="lg:col-span-5 rounded bg-[var(--surface)] border border-[var(--line-mid)] p-4 space-y-3 text-xs overflow-y-auto">
            {isInspectingPrimary ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2">
                  <div className="flex items-center gap-1.5">
                    <select
                      value={issueType}
                      onChange={(e) => setIssueType(e.target.value as "Story" | "Bug" | "Task")}
                      className="rounded bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-1.5 py-0.5 font-bold text-[11px]"
                    >
                      <option value="Story">Story</option>
                      <option value="Bug">Bug</option>
                      <option value="Task">Task</option>
                    </select>
                    <span className="font-bold text-[#0052CC] dark:text-[#93C5FD] text-sm">{ticketKey}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <select
                      value={jiraPriority}
                      onChange={(e) => {
                        const p = e.target.value as "P0 Critical" | "P1 High" | "P2 Medium";
                        setJiraPriority(p);
                        persistToolPatch({ jiraPriority: p });
                      }}
                      className="rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-1.5 py-0.5 text-[10px] font-bold"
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
                      className="rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-1.5 py-0.5 text-[10px] font-bold"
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
                    className="w-full rounded border border-transparent hover:border-[var(--line-mid)] focus:border-[#0052CC] bg-transparent text-[var(--ink)] px-1.5 py-1 font-bold text-sm focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    aria-label="Edit ticket description"
                    value={effectivePrimaryDesc}
                    onChange={(e) => setPrimaryDescOverride(e.target.value)}
                    className="w-full rounded border border-[var(--line-mid)] bg-[var(--field)] px-2 py-1.5 text-xs text-[var(--ink-2)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="space-y-0.5">
                    <span className="text-[10px] font-bold text-[var(--ink-3)] block">Assignee</span>
                    <input
                      value={primaryAssignee}
                      onChange={(e) => setPrimaryAssignee(e.target.value)}
                      className="w-full rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2 py-1 text-[11px] font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] font-bold text-[var(--ink-3)] block">Label</span>
                    <input
                      value={primaryLabel}
                      onChange={(e) => setPrimaryLabel(e.target.value)}
                      className="w-full rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2 py-1 text-[11px] font-semibold"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <p className="font-bold text-[11px] uppercase text-[var(--ink-3)]">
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
                      <span className={sub.done ? "line-through text-[var(--ink-3)]" : "text-[var(--ink)]"}>{sub.label}</span>
                    </label>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      value={newSubtaskInput}
                      onChange={(e) => setNewSubtaskInput(e.target.value)}
                      placeholder="Add new subtask..."
                      className="flex-1 rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2 py-1 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSubtaskInput.trim()) return;
                        setPrimarySubtasks((prev) => [...prev, { label: newSubtaskInput.trim(), done: false }]);
                        setNewSubtaskInput("");
                      }}
                      className="rounded bg-[var(--paper-2)] hover:bg-[#DEEBFF] dark:hover:bg-[#1E3A8A]/45 text-[#0052CC] dark:text-[#93C5FD] px-2 py-1 font-bold text-[10px] cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div className="rounded bg-[var(--paper)] border border-[var(--line-soft)] p-2.5 space-y-1.5">
                  {(() => {
                    const acItems = [
                      "Works without crashing on null/zero inputs",
                      "Verified on mobile 360px & slow 3G",
                      "Reviewed & ready for PR / QA verification",
                    ];
                    const checkedCount = acItems.filter((_, i) => Boolean(jiraAcChecked[i])).length;
                    return (
                      <>
                        <p className="font-bold text-[11px] uppercase text-[var(--ink-3)]">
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
                            <span className={jiraAcChecked[idx] ? "line-through text-[var(--ink-3)]" : "text-[var(--ink)]"}>
                              {ac}
                            </span>
                          </label>
                        ))}
                      </>
                    );
                  })()}
                </div>

                <div className="space-y-2 border-t border-[var(--line-soft)] pt-2">
                  <p className="font-bold text-[11px] uppercase text-[var(--ink-3)]">
                    Activity &amp; Comments ({jiraComments.length})
                  </p>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {jiraComments.map((c, i) => (
                      <div key={i} className="rounded bg-[var(--paper)] border border-[var(--line-soft)] p-1.5 text-[11px] text-[var(--ink)]">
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
                      className="flex-1 rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2 py-1 text-xs"
                    />
                    <button type="submit" className="rounded bg-[#0052CC] text-white px-2.5 py-1 text-xs font-bold cursor-pointer">
                      Post
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2">
                  <span className="font-bold text-[#0052CC] dark:text-[#93C5FD] text-sm">
                    {selectedCompanion.key} ({selectedCompanion.type})
                  </span>
                  <select
                    value={selectedCompanion.col}
                    onChange={(e) => moveTicketToColumn(selectedCompanion.key, e.target.value as ColId)}
                    className="rounded border border-[var(--line-mid)] bg-[#DEEBFF] text-[#0052CC] dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] px-2 py-0.5 text-[11px] font-bold"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <h3 className="font-bold text-sm text-[var(--ink)]">{selectedCompanion.title}</h3>
                <p className="text-[var(--ink-3)]">{selectedCompanion.description}</p>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded bg-[#FFEBE6] text-[#BF2600] dark:bg-rose-500/20 dark:text-rose-300 px-2 py-0.5 font-bold">
                    {selectedCompanion.priority}
                  </span>
                  <span className="rounded bg-[#EAE6FF] text-[#403294] dark:bg-violet-500/20 dark:text-violet-300 px-2 py-0.5 font-bold">
                    {selectedCompanion.label}
                  </span>
                  <span className="rounded bg-[var(--paper-2)] text-[var(--ink)] px-2 py-0.5 font-bold">
                    {selectedCompanion.assignee} · {selectedCompanion.points} pts
                  </span>
                </div>
                <div className="space-y-1.5 pt-1">
                  <p className="font-bold text-[11px] uppercase text-[var(--ink-3)]">Comments</p>
                  {selectedCompanion.comments.map((cm, idx) => (
                    <div key={idx} className="rounded bg-[var(--paper)] border border-[var(--line-soft)] p-1.5 text-[11px] text-[var(--ink)]">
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
                      className="flex-1 rounded border border-[var(--line-mid)] bg-[var(--field)] text-[var(--ink)] px-2 py-1 text-xs"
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
