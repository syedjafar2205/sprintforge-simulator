import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
  TelemetryCardSpec,
  VisualTrack,
} from "../types";

const st = (
  id: string,
  label: string,
  sub: string,
  state: AppliedStep["stages"][number]["state"],
  badge?: string
): AppliedStep["stages"][number] => ({
  id,
  label,
  sub,
  state,
  ...(badge ? { badge } : {}),
});

const tm = (
  label: string,
  value: string,
  status: TelemetryCardSpec["status"] = "ok"
): TelemetryCardSpec => ({ label, value, status });

const kv = (
  key: string,
  val: string,
  highlight = false
): AppliedStep["stateInspect"][number] => ({
  key,
  val,
  ...(highlight ? { highlight: true } : {}),
});

type StepSpec = {
  tag: AppliedStep["tag"];
  title: string;
  explanation: string;
  caption?: string;
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  zones?: IsoFloorZone[];
  noteCard?: StageNoteCard;
  code: string;
  activeLines: number[];
  packet: string;
  telemetry: TelemetryCardSpec[];
  stages: AppliedStep["stages"];
  inspect: Array<{ key: string; val: string; highlight?: boolean }>;
};

function makePmLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "pm",
    id,
    moduleNumber,
    title,
    codeLang,
    runnableSnippet,
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      ...(s.caption ? { caption: s.caption } : {}),
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      ...(s.zones ? { zones: s.zones } : {}),
      ...(s.noteCard ? { noteCard: s.noteCard } : {}),
      code: s.code,
      activeLines: s.activeLines,
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect,
    })),
  };
}

export const PM_VISUAL_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "pm",
  name: "Project Management (Zero to Hero)",
  tagline:
    "Projects & charters, WBS, critical path, RACI, earned value (CPI/SPI), risk & clean closure",
  color: "orange",
  modules: [
    {
      moduleNumber: 1,
      title: "Projects, Lifecycle & Governance",
      lessons: [
        makePmLesson(
          "pm-01-what-is-project",
          1,
          "What Is a Project & What Does a PM Do?",
          "python",
          `project = {
    "name": "Community Bike Path",
    "temporary": True,
    "unique_goal": "2km paved trail + lights",
    "constraints": {"scope": "2km", "weeks": 12, "budget_usd": 80000},
}
ops = {"name": "Daily Trail Sweeping", "temporary": False, "repeats": "Every Monday"}

print("Is bike path a project?", project["temporary"] and bool(project["unique_goal"]))
print("Is sweeping operations?", not ops["temporary"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is a Project? (Temporary + Unique Outcome)",
              explanation:
                "A project is a temporary effort with a clear start, a clear finish, and a unique result—like building a new neighborhood bridge. Daily maintenance after opening (sweeping the bridge every week) is ongoing operations, not a project.",
              caption: "Projects end when the goal is delivered; operations repeat forever.",
              keyIdea:
                "Every project has two defining traits: it is temporary (has an end date) and creates something unique.",
              whatChanged: [
                "Separated one-time project build from ongoing daily operations",
                "Defined a clear finish line so the team knows when work is complete",
              ],
              notice:
                "If work has no planned end date and repeats the same steps weekly, manage it as operations—not a project.",
              zones: [
                { id: "z-proj", label: "Temporary Project", fromIdx: 0, toIdx: 2, tone: "indigo" },
                { id: "z-ops", label: "Ongoing Ops", fromIdx: 3, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Project vs Operations At a Glance",
                kind: "cheatsheet",
                rows: [
                  { label: "Timeline", value: "Fixed start & end", badge: "Project" },
                  { label: "Output", value: "New product or result", badge: "Unique" },
                  { label: "Operations", value: "Repeats daily/weekly", badge: "Ongoing" },
                ],
              },
              code: `project = {
  "goal": "Build 2km Bike Path",
  "start": "Week 1",
  "end": "Week 12",   # Temporary!
}
operations = "Sweep path every Monday"`,
              activeLines: [1, 2, 3, 4],
              packet: "Unique Goal · Fixed End",
              telemetry: [
                tm("Duration", "12 Weeks", "ok"),
                tm("Goal Type", "Unique", "ok"),
                tm("Operations", "Separated", "ok"),
              ],
              stages: [
                st("idea", "Sponsor Idea", "Need a safe bike trail", "done", "Start"),
                st("project", "Project Build", "Design & pave 2km", "active", "Temporary"),
                st("handover", "Launch Day", "Ribbon cutting", "idle", "Finish"),
                st("ops", "Daily Care", "Weekly sweeping", "idle", "Ongoing"),
              ],
              inspect: [
                kv("effort_type", "Project (Temporary)", true),
                kv("deliverable", "2km Bike Path + Lights"),
                kv("end_trigger", "Handover to City Parks"),
              ],
            },
            {
              tag: "STATE",
              title: "2. The Triple Constraint: Scope, Time & Budget",
              explanation:
                "Think of Scope (what we build), Time (when it is due), and Budget (how much it costs) as three sides of a triangle. Pulling one side—like adding night lighting—forces another side to move, such as adding two weeks or extra funds.",
              caption: "Change one corner of the triangle and the other two feel the pull.",
              keyIdea:
                "Scope, schedule, and cost are tightly linked; you cannot expand features for free without trade-offs.",
              whatChanged: [
                "Balanced Scope (2km + LED lights) against 12 weeks and $80k",
                "Protected quality by refusing hidden shortcuts",
              ],
              notice:
                "Quality sits at the center of the triangle—cutting time without adjusting scope usually breaks quality.",
              code: `def balance_triangle(scope_items, weeks, budget):
    needed_weeks = len(scope_items) * 3
    needed_budget = len(scope_items) * 20000
    return weeks >= needed_weeks and budget >= needed_budget`,
              activeLines: [1, 2, 3, 4],
              packet: "Scope ⇄ Time ⇄ Cost",
              telemetry: [
                tm("Scope", "4 Milestones", "ok"),
                tm("Schedule", "12 Weeks", "ok"),
                tm("Budget", "$80,000", "ok"),
              ],
              stages: [
                st("scope", "Scope", "What gets built", "active", "4 Items"),
                st("time", "Schedule", "Deadline target", "active", "12 Wks"),
                st("cost", "Budget", "Funds & people", "active", "$80k"),
                st("quality", "Quality Gate", "Safe & durable", "done", "Protected"),
              ],
              inspect: [
                kv("scope_items", "4 deliverables", true),
                kv("tradeoff_rule", "More scope -> +time or +cost"),
                kv("quality_floor", "Must pass safety inspection"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. What Does a Project Manager Actually Do?",
              explanation:
                "A PM does not need to pave the asphalt or write every line of code. Like an orchestra conductor, the PM aligns specialists, clears roadblocks, spots delays early, and keeps everyone playing from the same sheet music.",
              caption: "Conductors don't play every instrument—they keep the whole orchestra in sync.",
              keyIdea:
                "A PM owns alignment, clarity, risk removal, and flow across engineers, designers, and stakeholders.",
              whatChanged: [
                "Coordinated permits, paving crew, and lighting team handoffs",
                "Removed a supply bottleneck before crew idle time occurred",
              ],
              notice:
                "Great PMs ask 'What is blocking you tomorrow?' instead of micromanaging how experts do their craft.",
              code: `pm_daily_loop = [
  "1. Align team on today's goal",
  "2. Clear blockers & permit delays",
  "3. Track real progress vs plan",
  "4. Update sponsor with honest facts",
]`,
              activeLines: [1, 2, 3, 4],
              packet: "Align · Unblock · Deliver",
              telemetry: [
                tm("Blockers", "0 Open", "ok"),
                tm("Team Sync", "Aligned", "ok"),
                tm("On-Time", "96%", "ok"),
              ],
              stages: [
                st("plan", "PM Alignment", "Clear shared priorities", "done"),
                st("crew", "Build Crew", "Specialists execute", "active", "In Sync"),
                st("unblock", "Risk Clearing", "Permits & supplies ready", "active", "PM Role"),
                st("sponsor", "Sponsor Update", "Clear status & choices", "idle"),
              ],
              inspect: [
                kv("pm_focus", "Alignment & blocker removal", true),
                kv("handoff_status", "Permits cleared 4 days early"),
                kv("micromanage", "false"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Mistaking Activity for Progress",
              explanation:
                "Teams often feel busy—attending meetings and polishing side tasks—while the core deliverable sits untouched. A PM tracks finished outcomes (paved meters inspected), not hours spent looking busy.",
              caption: "Busy hours do not equal finished milestones.",
              keyIdea:
                "Measure value delivered ('2 of 4 milestones verified'), never raw busyness or meeting count.",
              whatChanged: [
                "Replaced vague '% busy' reports with verified milestone checks",
                "Flagged stalled permit dependency early",
              ],
              notice:
                "Never accept '90% done' for three weeks straight—define concrete proof for what 'done' looks like.",
              code: `milestone_done = (
    paving_inspected
    and lights_tested
    and safety_signed_off
)
# Hours logged != milestone_done`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Outcomes > Busyness",
              telemetry: [
                tm("Hours Burn", "65%", "warn"),
                tm("Outcomes", "25% Done", "bad"),
                tm("Gap Alert", "Flagged", "warn"),
              ],
              stages: [
                st("meetings", "Busy Meetings", "Lots of status chatter", "error", "Low Value"),
                st("pm_check", "PM Reality Check", "Verify tangible output", "active", "Check"),
                st("outcome", "Verified Output", "Signed-off deliverable", "idle", "True Done"),
              ],
              inspect: [
                kv("trap", "Activity without outcome", true),
                kv("fix", "Binary done criteria per task"),
                kv("status", "Escalated early"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-02-five-phases",
          1,
          "The Five Project Phases (Initiate → Close)",
          "typescript",
          `const phases = [
  { name: "1. Initiate", gate: "Charter Signed" },
  { name: "2. Plan", gate: "Baseline Locked" },
  { name: "3. Execute", gate: "Work Built" },
  { name: "4. Monitor & Control", gate: "Variance Checked" },
  { name: "5. Close", gate: "Accepted & Archived" },
];
console.log(phases.map((p) => p.name + " -> " + p.gate).join("\\n"));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Startup: Initiate & Plan Before Building",
              explanation:
                "You wouldn't pour concrete before checking who wants the house and drawing the blueprint. Initiation decides WHY the project exists and who funds it; Planning maps WHAT will be built, WHEN, and at WHAT cost.",
              caption: "Initiate answers 'Why?'; Plan answers 'How, who, and when?'",
              keyIdea:
                "Skipping Initiation and Planning leads to fast building in the wrong direction.",
              whatChanged: [
                "Approved business case in Initiation before spending build budget",
                "Created schedule, budget, and risk baseline in Planning",
              ],
              notice:
                "Planning isn't bureaucracy—it is buying clarity while changes are still cheap on paper.",
              zones: [
                { id: "z-start", label: "Startup", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "z-build", label: "Delivery", fromIdx: 2, toIdx: 3, tone: "indigo" },
                { id: "z-end", label: "Wrap-Up", fromIdx: 4, toIdx: 4, tone: "emerald" },
              ],
              code: `const initiate = { why: "Cut checkout drop-off", sponsor: "VP Product" };
const plan = { scope: "Guest Checkout", weeks: 6, budget: 35000 };
assertApproved(initiate.sponsor);`,
              activeLines: [1, 2, 3],
              packet: "Initiate → Plan",
              telemetry: [
                tm("Phase", "1-2 Startup", "ok"),
                tm("Charter", "Signed", "ok"),
                tm("Baseline", "Locked", "ok"),
              ],
              stages: [
                st("init", "1. Initiate", "Approve goal & sponsor", "done", "Charter"),
                st("plan", "2. Plan", "Map tasks, cost, risks", "active", "Blueprint"),
                st("exec", "3. Execute", "Build the deliverables", "idle"),
                st("mon", "4. Monitor", "Track plan vs actual", "idle"),
                st("close", "5. Close", "Handover & retro", "idle"),
              ],
              inspect: [
                kv("current_zone", "Startup (Initiate & Plan)", true),
                kv("gate_artifact", "Signed Charter + Baseline"),
                kv("build_started", "false (waiting for baseline)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Delivery: Execute + Monitor & Control Together",
              explanation:
                "Executing is where the team builds the product, hires vendors, and ships deliverables. At the exact same time, Monitor & Control runs continuously—comparing real progress against the plan like a pilot checking altitude and fuel.",
              caption: "Monitor & Control runs in parallel with Execution, not after it.",
              keyIdea:
                "Execution creates the work; Monitor & Control keeps the work on course.",
              whatChanged: [
                "Launched build sprints in Execute",
                "Tracked burn rate and schedule variance weekly in Monitor & Control",
              ],
              notice:
                "Even Agile teams follow these five phases—they just cycle Plan, Execute, and Monitor in short two-week sprints.",
              zones: [
                { id: "z-start", label: "Startup", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "z-build", label: "Delivery", fromIdx: 2, toIdx: 3, tone: "amber" },
                { id: "z-end", label: "Wrap-Up", fromIdx: 4, toIdx: 4, tone: "emerald" },
              ],
              code: `while (!deliverableAccepted) {
  executeSprintTasks();
  const variance = checkPlanVsActual();
  if (variance.behindDays > 3) adjustResources();
}`,
              activeLines: [1, 2, 3, 4],
              packet: "Execute ⇄ Monitor",
              telemetry: [
                tm("Phase", "3-4 Delivery", "ok"),
                tm("Variance", "-1 Day", "ok"),
                tm("Controls", "Active", "ok"),
              ],
              stages: [
                st("init", "1. Initiate", "Charter approved", "done"),
                st("plan", "2. Plan", "Baseline locked", "done"),
                st("exec", "3. Execute", "Team builds features", "active", "Building"),
                st("mon", "4. Monitor", "Compare plan vs actual", "active", "Looping"),
                st("close", "5. Close", "Awaiting acceptance", "idle"),
              ],
              inspect: [
                kv("execution", "Active build work", true),
                kv("monitoring", "Continuous variance check", true),
                kv("course_correct", "Early adjustment enabled"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Wrap-Up: Close Cleanly & Lock Lessons",
              explanation:
                "Closing is the official finish line: the customer signs acceptance, operations takes over daily support, invoices settle, and the team writes down what worked so the next project starts smarter.",
              caption: "A project isn't finished when coding stops—it finishes when Closing is signed.",
              keyIdea:
                "Formal closure prevents 'zombie projects' that quietly drain budget after launch.",
              whatChanged: [
                "Collected formal customer sign-off on all deliverables",
                "Archived lessons learned and released team to new work",
              ],
              notice:
                "Hold the retrospective before people scatter to new teams—memories fade within days.",
              noteCard: {
                title: "The 5 Phases Summary",
                kind: "cheatsheet",
                rows: [
                  { label: "1. Initiate", value: "Authorize & name PM", badge: "Charter" },
                  { label: "2. Plan", value: "Scope, time, cost, risk", badge: "Baseline" },
                  { label: "3. Execute", value: "Create deliverables", badge: "Build" },
                  { label: "4. Monitor", value: "Track & steer changes", badge: "Control" },
                  { label: "5. Close", value: "Accept, handover, learn", badge: "Sign-off" },
                ],
              },
              code: `closeProject({
  acceptanceSigned: true,
  opsRunbookHandedOver: true,
  retroArchived: true,
  teamReleased: true,
});`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Accepted & Closed",
              telemetry: [
                tm("Phase", "5. Close", "ok"),
                tm("Sign-Off", "Complete", "ok"),
                tm("Team", "Released", "ok"),
              ],
              stages: [
                st("init", "1. Initiate", "Charter approved", "done"),
                st("plan", "2. Plan", "Baseline locked", "done"),
                st("exec", "3. Execute", "Deliverables built", "done"),
                st("mon", "4. Monitor", "Final QA passed", "done"),
                st("close", "5. Close", "Sign-off & retro", "active", "Finish"),
              ],
              inspect: [
                kv("phase", "5. Closing", true),
                kv("signoff", "Customer accepted"),
                kv("archive", "Lessons stored"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Jumping Straight to Execute",
              explanation:
                "The #1 beginner mistake is hearing an idea in a hallway and writing code the next morning without Initiation or Planning. Three weeks later, nobody agrees on what 'done' means or who pays for surprises.",
              caption: "Skipping Plan makes week 1 feel fast and week 8 feel chaotic.",
              keyIdea:
                "Ten percent of time spent in Initiate & Plan prevents fifty percent of rework later.",
              whatChanged: [
                "Blocked unchartered execution sprint",
                "Required 1-page charter & scope list before build starts",
              ],
              notice:
                "Even a 1-day mini-charter beats starting blind with zero agreed boundaries.",
              code: `// Anti-pattern: zero charter, zero baseline
startBuildingImmediately({
  agreedScope: false, // DANGER: rework guaranteed
  namedSponsor: false,
});`,
              activeLines: [2, 3, 4],
              packet: "Missing Baseline!",
              telemetry: [
                tm("Charter", "Missing", "bad"),
                tm("Rework Risk", "High", "bad"),
                tm("Clarity", "20%", "warn"),
              ],
              stages: [
                st("init", "1. Initiate", "Skipped!", "error", "Missing"),
                st("plan", "2. Plan", "Skipped!", "error", "No Scope"),
                st("exec", "3. Execute", "Rework & confusion", "error", "Chaos"),
                st("close", "5. Close", "Disputed finish", "idle"),
              ],
              inspect: [
                kv("antipattern", "Execute without Initiate/Plan", true),
                kv("symptom", "Endless scope arguments"),
                kv("remedy", "Pause & sign 1-page Charter"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-03-charter-governance",
          1,
          "Project Charter & Governance Sign-Off",
          "typescript",
          `interface ProjectCharter {
  title: string;
  sponsor: string;
  pmAuthority: string;
  objectives: string[];
  highLevelBudgetUsd: number;
  outOfScope: string[];
}
const charter: ProjectCharter = {
  title: "Guest Checkout Portal",
  sponsor: "VP Commerce",
  pmAuthority: "Approve tasks & assign sprint priorities",
  objectives: ["Cut checkout time < 45s", "Lift conversion +4%"],
  highLevelBudgetUsd: 45000,
  outOfScope: ["Native mobile app rewrite"],
};
console.log("Charter ready for sponsor:", charter.sponsor);`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is a Project Charter? (The Birth Certificate)",
              explanation:
                "A Project Charter is a short 1–2 page document signed by the Project Sponsor. It officially brings the project to life, states why it matters, sets rough budget/timeline boundaries, and gives the PM authority to lead.",
              caption: "Without a Charter, a PM has responsibility without authority.",
              keyIdea:
                "The Charter grants the PM formal permission to use company money and people.",
              whatChanged: [
                "Captured business goal, high-level milestones, and out-of-scope items",
                "Named the Sponsor who pays for and champions the work",
              ],
              notice:
                "Keep the Charter short—it sets direction and authority, not every tiny task detail.",
              code: `const charter = {
  purpose: "Cut checkout steps from 6 to 2",
  sponsor: "Head of Commerce",
  pm: "Maya Lin",
  budgetCap: "$45,000",
  outOfScope: ["Mobile App v2"],
};`,
              activeLines: [1, 2, 3, 4, 5, 6],
              packet: "Charter = Authority",
              telemetry: [
                tm("Length", "1-2 Pages", "ok"),
                tm("Sponsor", "Named", "ok"),
                tm("PM Power", "Authorized", "ok"),
              ],
              stages: [
                st("need", "Business Case", "Why build this now?", "done"),
                st("charter", "Project Charter", "Goals, budget, boundaries", "active", "Drafting"),
                st("sponsor", "Sponsor Sign", "Gives formal authority", "idle"),
                st("kickoff", "Team Kickoff", "Shared mission launch", "idle"),
              ],
              inspect: [
                kv("document", "Project Charter", true),
                kv("grants_authority_to", "Project Manager"),
                kv("key_section", "Explicit Out-of-Scope list"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Governance Gates: Checkpoints Before Spending Big",
              explanation:
                "Governance means having clear decision rules: who approves budget, who reviews risks, and when the team checks whether to continue. Stage-gates stop weak ideas before they burn huge budgets.",
              caption: "Stage-gates check 'Should we keep investing?' at key milestones.",
              keyIdea:
                "Good governance speeds up decisions because everyone knows who decides what.",
              whatChanged: [
                "Defined Gate 1 (Charter), Gate 2 (Design Review), and Gate 3 (Launch Readiness)",
                "Assigned clear escalation paths when risks exceed PM tolerance",
              ],
              notice:
                "Governance is not red tape—clear decision owners actually prevent weeks of stalled emails.",
              code: `function evaluateGate(gateName: string, criteriaMet: boolean) {
  if (!criteriaMet) return { decision: "HOLD", gate: gateName };
  return { decision: "GO", nextPhaseUnlocked: true };
}`,
              activeLines: [1, 2, 3],
              packet: "Gate Review · GO / HOLD",
              telemetry: [
                tm("Gate 1", "Passed", "ok"),
                tm("Sponsor", "Aligned", "ok"),
                tm("Decision", "GO", "ok"),
              ],
              stages: [
                st("charter", "Charter Signed", "Authorized kickoff", "done"),
                st("gate1", "Gate 1: Design", "Architecture & cost check", "active", "GO / HOLD"),
                st("build", "Build Phase", "Unlocked after Gate 1", "idle"),
                st("gate2", "Gate 2: Launch", "Safety & QA sign-off", "idle"),
              ],
              inspect: [
                kv("governance_model", "Stage-Gate Checkpoints", true),
                kv("outcomes", "GO / HOLD / PIVOT / STOP"),
                kv("escalation_sla", "48h Sponsor response"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Sponsor Sign-Off & Kickoff Alignment",
              explanation:
                "Once the Sponsor signs the Charter, the PM runs a Kickoff meeting. Everyone—engineers, QA, ops, and business leads—leaves the room agreeing on the goal, constraints, and decision owner.",
              caption: "A signed Charter turns hallway wishes into a real team commitment.",
              keyIdea:
                "Never start kickoff until the Sponsor has visibly signed off on goals and boundaries.",
              whatChanged: [
                "Sponsor signed Charter v1.0",
                "Kickoff locked shared objectives and communication rhythm",
              ],
              notice:
                "Put 'Out of Scope' right on page 1 of the Charter—it saves more headaches than any other line.",
              code: `const signedCharter = approveCharter(charter, {
  signedBy: "VP Commerce",
  date: "2026-03-01",
});
runKickoffMeeting(signedCharter);`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Signed · Kickoff Ready",
              telemetry: [
                tm("Charter", "v1.0 Signed", "ok"),
                tm("Kickoff", "Scheduled", "ok"),
                tm("Alignment", "100%", "ok"),
              ],
              stages: [
                st("draft", "Charter Draft", "Goals & out-of-scope", "done"),
                st("sign", "Sponsor Sign-Off", "Official approval", "done", "Signed"),
                st("kickoff", "Team Kickoff", "Align roles & cadence", "active", "Live"),
                st("plan", "Detailed Plan", "Begin WBS breakdown", "idle"),
              ],
              inspect: [
                kv("charter_status", "Signed & Baselines Open", true),
                kv("sponsor", "VP Commerce"),
                kv("next_step", "Break scope into WBS"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Phantom Projects Without a Sponsor",
              explanation:
                "A 'phantom project' starts when three managers ask an engineer for favors with no Charter and no Sponsor. When priorities clash or budget runs dry, nobody owns the decision and the team burns out.",
              caption: "No Sponsor = nobody owns trade-offs when trouble hits.",
              keyIdea:
                "If nobody is willing to sign the Charter as Sponsor, the project isn't important enough to build.",
              whatChanged: [
                "Flagged unapproved side request with no budget owner",
                "Requested formal Sponsor before pulling engineers off committed work",
              ],
              notice:
                "Always ask: 'Who is the single accountable Sponsor signing off on this?'",
              code: `if (!request.sponsorName) {
  throw new Error("Phantom project blocked: assign Sponsor first");
}`,
              activeLines: [1, 2],
              packet: "Blocked · No Sponsor",
              telemetry: [
                tm("Sponsor", "None!", "bad"),
                tm("Authority", "Zero", "bad"),
                tm("Action", "Paused", "warn"),
              ],
              stages: [
                st("favor", "Hallway Request", "Verbal ask, no doc", "done"),
                st("phantom", "No Sponsor Gate", "Rejected by PM check", "error", "Blocked!"),
                st("charter", "Need Charter", "Require Sponsor & budget", "idle"),
              ],
              inspect: [
                kv("risk", "Phantom / Unfunded Work", true),
                kv("fix", "Require named Sponsor + Charter"),
                kv("team_protected", "true"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Scope & Schedule",
      lessons: [
        makePmLesson(
          "pm-04-scope-wbs",
          2,
          "Scope & Work Breakdown Structure (WBS)",
          "python",
          `wbs = {
    "1.0 Launch Portal": {
        "1.1 Design": ["1.1.1 Wireframes", "1.1.2 Usability Test"],
        "1.2 Backend": ["1.2.1 Cart API", "1.2.2 Payment Hook"],
        "1.3 Launch": ["1.3.1 Load Test", "1.3.2 Ops Runbook"],
    }
}
packages = [item for sec in wbs["1.0 Launch Portal"].values() for item in sec]
print("Total work packages:", len(packages))`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is Scope & a WBS? (The Wedding Cake Analogy)",
              explanation:
                "Scope is the exact boundary of what you WILL and WILL NOT deliver. A Work Breakdown Structure (WBS) slices that big goal into smaller, concrete deliverables—just like slicing a whole wedding cake into tiers and individual plates.",
              caption: "A WBS breaks a giant goal into tangible, assignable deliverables.",
              keyIdea:
                "Break work down by deliverables (nouns like 'Cart API'), not vague verbs ('Do coding').",
              whatChanged: [
                "Translated a vague project goal into a 3-level deliverable tree",
                "Listed explicit Out-of-Scope items to guard boundaries",
              ],
              notice:
                "Every box in a WBS should describe a tangible output you can inspect and check off.",
              zones: [
                { id: "z-top", label: "Project Goal", fromIdx: 0, toIdx: 0, tone: "indigo" },
                { id: "z-tree", label: "WBS Deliverables", fromIdx: 1, toIdx: 3, tone: "emerald" },
              ],
              code: `1.0 Launch Checkout Portal
  ├── 1.1 Design (Wireframes, Prototype)
  ├── 1.2 Backend (Cart API, Payment Hook)
  └── 1.3 Launch (Load Test, Ops Runbook)`,
              activeLines: [1, 2, 3, 4],
              packet: "Big Goal → Small Chunks",
              telemetry: [
                tm("Levels", "3 Tiers", "ok"),
                tm("Work Pkgs", "6 Boxes", "ok"),
                tm("100% Rule", "Checked", "ok"),
              ],
              stages: [
                st("goal", "1.0 Portal Goal", "Whole deliverable tree", "done", "Level 1"),
                st("design", "1.1 Design", "Wireframes & UI specs", "active", "Level 2"),
                st("api", "1.2 Backend", "Cart & payment APIs", "active", "Level 2"),
                st("launch", "1.3 Launch", "QA & ops runbook", "idle", "Level 2"),
              ],
              inspect: [
                kv("wbs_unit", "Deliverable (Noun)", true),
                kv("root_node", "1.0 Launch Checkout Portal"),
                kv("children", "3 major workstreams"),
              ],
            },
            {
              tag: "STATE",
              title: "2. The 100% Rule & Work Packages",
              explanation:
                "The 100% Rule means the child pieces must add up to 100% of the parent deliverable—nothing missing, and nothing extra outside scope. The lowest boxes are called Work Packages: small enough to estimate cost and time accurately.",
              caption: "If it's not in the WBS, it's not in the project.",
              keyIdea:
                "Stop splitting when a Work Package takes roughly 1–5 days and has one clear owner.",
              whatChanged: [
                "Verified child packages sum to 100% of parent scope",
                "Assigned a WBS Dictionary definition of done to each leaf package",
              ],
              notice:
                "Never forget hidden work like testing, documentation, and training—put them directly in the WBS!",
              code: `work_package = {
  "id": "1.2.1",
  "name": "Cart API",
  "owner": "Backend Lead",
  "est_days": 4,
  "done_when": "Unit tests + OpenAPI spec pass",
}`,
              activeLines: [1, 2, 3, 4, 5, 6],
              packet: "100% Rule Verified",
              telemetry: [
                tm("100% Sum", "Exact", "ok"),
                tm("Pkg Size", "2-5 Days", "ok"),
                tm("Owners", "6/6 Set", "ok"),
              ],
              stages: [
                st("parent", "1.2 Backend", "100% of backend scope", "done"),
                st("pkg1", "1.2.1 Cart API", "4 days · Backend Lead", "active", "Work Pkg"),
                st("pkg2", "1.2.2 Pay Hook", "3 days · Payments Dev", "active", "Work Pkg"),
                st("dict", "WBS Dictionary", "Done criteria locked", "done"),
              ],
              inspect: [
                kv("rule", "100% Rule (No gaps, no extras)", true),
                kv("leaf_node", "Work Package (1.2.1)"),
                kv("granularity", "1 to 5 days"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. Turning the WBS into a Scope Baseline",
              explanation:
                "Once the team agrees on the WBS and the Scope Statement (including what is OUT of scope), you freeze it as the Scope Baseline. From now on, every new idea is compared against this baseline.",
              caption: "Scope Statement + WBS + WBS Dictionary = your Scope Baseline.",
              keyIdea:
                "A frozen Scope Baseline protects the team from silent, unpriced additions.",
              whatChanged: [
                "Combined Scope Statement, WBS, and WBS Dictionary",
                "Locked Baseline v1.0 for schedule and budget estimation",
              ],
              notice:
                "Frozen doesn't mean 'never changes'—it means changes go through a conscious decision.",
              code: `scope_baseline = {
  "scope_statement": "Guest checkout for web",
  "wbs_packages": 6,
  "excluded": ["Express Wallet", "Saved Loyalty Points"],
  "status": "BASELINE_LOCKED",
}`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Baseline v1.0 Locked",
              telemetry: [
                tm("Baseline", "Locked", "ok"),
                tm("Exclusions", "2 Listed", "ok"),
                tm("Ready For", "Schedule", "ok"),
              ],
              stages: [
                st("stmt", "Scope Doc", "In-scope & exclusions", "done"),
                st("wbs", "WBS Tree", "6 work packages", "done"),
                st("base", "Scope Baseline", "Approved reference", "active", "Locked"),
                st("sched", "Schedule Next", "Estimate each package", "idle"),
              ],
              inspect: [
                kv("scope_baseline", "3 artifacts combined", true),
                kv("exclusions", "Explicitly written down"),
                kv("next_phase", "Duration estimation"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Over-Splitting or Missing Hidden Work",
              explanation:
                "Splitting a WBS down to 15-minute tasks ('Open laptop, create file') creates micromanagement clutter. On the flip side, forgetting 'security review' or 'data migration' guarantees surprise delays at launch.",
              caption: "Too tiny = clutter; missing non-coding work = surprise delays.",
              keyIdea:
                "Include testing, legal review, and rollout prep as first-class WBS boxes—not afterthoughts.",
              whatChanged: [
                "Merged tiny 1-hour micro-tasks back into a 3-day work package",
                "Added missing 'Data Migration & Training' branch to WBS",
              ],
              notice:
                "Ask every department ('QA, Ops, Legal') to review your WBS before locking the baseline.",
              code: `# BAD: 30-minute micro-tasks clutter tracking
# BAD: Leaving out Security Review & Training
wbs["1.4 Readiness"] = ["Security Check", "Support Guide"]`,
              activeLines: [1, 2, 3],
              packet: "Fix Missing Branches",
              telemetry: [
                tm("Micro-Tasks", "Merged", "ok"),
                tm("Hidden Work", "Found!", "warn"),
                tm("Completeness", "100%", "ok"),
              ],
              stages: [
                st("tiny", "15-Min Tasks", "Too granular to track", "error", "Micromanage"),
                st("missing", "No QA/Ops Box", "Hidden launch trap", "error", "Gap!"),
                st("fixed", "Balanced WBS", "2-5 day deliverables + QA", "active", "Healthy"),
              ],
              inspect: [
                kv("trap_1", "Too granular (< 4 hours)", true),
                kv("trap_2", "Omitting QA, Security, Training"),
                kv("sweet_spot", "1-5 day verifiable outputs"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-05-estimating-durations",
          2,
          "Estimating Durations & Buffer Safely",
          "python",
          `def pert_estimate(optimistic: float, likely: float, pessimistic: float):
    expected = (optimistic + 4 * likely + pessimistic) / 6
    std_dev = (pessimistic - optimistic) / 6
    return round(expected, 2), round(std_dev, 2)

mean_days, sd = pert_estimate(3, 5, 13)
print(f"Expected: {mean_days}d, StdDev: +/-{sd}d")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Single-Number Guesses Fail (Best vs Worst Case)",
              explanation:
                "When someone asks 'How long will this take?', humans guess the happy path ('5 days!'). If a vendor is late or a bug hits, it takes 13 days. Three-point estimating captures reality using Optimistic (O), Most Likely (M), and Pessimistic (P).",
              caption: "Think in ranges (best, likely, worst), not fragile single guesses.",
              keyIdea:
                "Estimates are probabilities, not promises—capturing uncertainty upfront prevents panic later.",
              whatChanged: [
                "Collected Optimistic (3d), Most Likely (5d), and Pessimistic (13d) inputs",
                "Exposed the asymmetric downside tail (+8 days risk vs -2 days upside)",
              ],
              notice:
                "Software and project delays are skewed right: a task rarely finishes 5 days early, but can easily slip 8 days late.",
              code: `O = 3   # Optimistic: zero surprises
M = 5   # Most likely: normal workday
P = 13  # Pessimistic: third-party delay`,
              activeLines: [1, 2, 3],
              packet: "O=3d · M=5d · P=13d",
              telemetry: [
                tm("Optimistic", "3 Days", "ok"),
                tm("Likely", "5 Days", "ok"),
                tm("Pessimistic", "13 Days", "warn"),
              ],
              stages: [
                st("opt", "Optimistic (O)", "Everything clicks", "done", "3 Days"),
                st("likely", "Most Likely (M)", "Normal pace", "active", "5 Days"),
                st("pess", "Pessimistic (P)", "Vendor delay hits", "error", "13 Days"),
                st("pert", "PERT Math", "Weighted realistic mean", "idle"),
              ],
              inspect: [
                kv("optimistic_O", "3 days"),
                kv("most_likely_M", "5 days"),
                kv("pessimistic_P", "13 days (skewed tail)", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. PERT Formula: (O + 4M + P) / 6",
              explanation:
                "PERT weights the Most Likely case four times heavier than the extremes: `(3 + 4*5 + 13) / 6 = 6.0 days`. It pulls your forecast gently toward the real risk tail without blindly assuming disaster on every task.",
              caption: "PERT gives Most Likely 4x weight while respecting worst-case risk.",
              keyIdea:
                "Formula: Expected = (O + 4M + P) / 6, and spread StdDev = (P - O) / 6.",
              whatChanged: [
                "Calculated weighted PERT mean: 6.0 days (instead of naive 5.0 days)",
                "Measured uncertainty spread: StdDev = 1.67 days",
              ],
              notice:
                "High StdDev (`P - O` is huge) signals an uncertain task you should prototype or clarify early.",
              noteCard: {
                title: "Estimating Methods Compared",
                kind: "cheatsheet",
                rows: [
                  { label: "Analogous", value: "Compare to past project", badge: "Fast" },
                  { label: "Parametric", value: "Rate x units ($50/m x 200m)", badge: "Scaled" },
                  { label: "Bottom-Up", value: "Sum each WBS package", badge: "Accurate" },
                  { label: "3-Point PERT", value: "(O + 4M + P) / 6", badge: "Risk-Aware" },
                ],
              },
              code: `expected = (3 + 4 * 5 + 13) / 6   # 6.0 days
std_dev = (13 - 3) / 6            # 1.67 days
safe_range = (expected, expected + 2 * std_dev)`,
              activeLines: [1, 2, 3],
              packet: "Mean = 6.0d ± 1.67d",
              telemetry: [
                tm("PERT Mean", "6.0 Days", "ok"),
                tm("StdDev", "1.67 Days", "ok"),
                tm("Confidence", "95% @ 9.3d", "ok"),
              ],
              stages: [
                st("inputs", "3-Point Input", "O=3, M=5, P=13", "done"),
                st("formula", "PERT Weighting", "4x weight on Likely", "active", "6.0 Days"),
                st("spread", "Std Deviation", "(P - O) / 6 = 1.67d", "active", "Spread"),
                st("plan", "Schedule Feed", "Feeds network diagram", "done"),
              ],
              inspect: [
                kv("expected_duration", "6.0 days", true),
                kv("std_deviation", "1.67 days"),
                kv("p95_estimate", "~9.3 days (Mean + 2*SD)"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Shared Project Buffer vs Hidden Task Padding",
              explanation:
                "If every teammate secretly doubles their estimate ('just in case'), Parkinson's Law kicks in: work expands to fill the extra time, and early finishes get wasted. Instead, use honest 50%-likely estimates and place one visible shared Buffer at the end.",
              caption: "Keep task estimates honest; pool safety margin into one visible Project Buffer.",
              keyIdea:
                "A shared buffer protects the whole deadline transparently instead of hiding sandbags in every task.",
              whatChanged: [
                "Removed hidden 2x padding from 4 individual tasks",
                "Pooled a transparent 4-day Project Buffer before launch date",
              ],
              notice:
                "Track buffer burn rate: if 50% of tasks are done and only 20% of the buffer is used, you are healthy!",
              code: `tasks_50pct = [4, 5, 4, 5]   # Honest 18 days total
project_buffer = 4           # Shared visible safety net
committed_finish = sum(tasks_50pct) + project_buffer`,
              activeLines: [1, 2, 3],
              packet: "18d Work + 4d Buffer",
              telemetry: [
                tm("Task Sum", "18 Days", "ok"),
                tm("Buffer", "4 Days", "ok"),
                tm("Transparency", "High", "ok"),
              ],
              stages: [
                st("t1", "Task A & B", "Honest 9 days", "done"),
                st("t2", "Task C & D", "Honest 9 days", "done"),
                st("buf", "Shared Buffer", "Visible 4-day cushion", "active", "Protected"),
                st("launch", "Launch Target", "Day 22 firm date", "idle"),
              ],
              inspect: [
                kv("padding_removed", "Yes (no hidden sandbagging)"),
                kv("shared_buffer", "4 days visible to Sponsor", true),
                kv("buffer_status", "0% consumed"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Student Syndrome & Sandbagging",
              explanation:
                "When people get huge padded estimates, 'Student Syndrome' makes them wait until the last minute to start—so any surprise blows the deadline anyway. Conversely, managers slashing estimates in half without cutting scope creates burnout and broken quality.",
              caption: "Arbitrary deadline cuts don't speed up work—they just create hidden debt.",
              keyIdea:
                "Never negotiate an estimate by bullying the estimator; negotiate scope or add people where parallelizable.",
              whatChanged: [
                "Stopped last-minute cramming by tracking early start dates",
                "Replaced top-down 'cut it in half' pressure with scope options",
              ],
              notice:
                "An estimate belongs to the people doing the work; a target date belongs to the business. Compare them honestly.",
              code: `# Anti-pattern: Manager cuts 10d estimate to 5d by decree
# Result: skipped tests & 14d actual finish after bugfixes`,
              activeLines: [1, 2],
              packet: "Estimate != Wish",
              telemetry: [
                tm("Wish Date", "5 Days", "warn"),
                tm("True Est", "10 Days", "ok"),
                tm("Bug Risk", "Critical", "bad"),
              ],
              stages: [
                st("est", "Team Estimate", "10 days honest work", "done"),
                st("slash", "Arbitrary Cut", "Forced to 5 days", "error", "Wishful"),
                st("rework", "Buggy Crunch", "Slips to 14 days", "error", "Late!"),
              ],
              inspect: [
                kv("mistake", "Treating wish date as estimate", true),
                kv("remedy", "Cut scope or phase v1 vs v2"),
                kv("quality_impact", "Severe if unadjusted"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-06-critical-path",
          2,
          "Network Diagrams & Critical Path (CPM)",
          "python",
          `tasks = {
    "A_BoilWater": {"dur": 8, "deps": []},
    "B_ChopHerbs": {"dur": 3, "deps": []},
    "C_CookPasta": {"dur": 6, "deps": ["A_BoilWater"]},
    "D_PlateMeal": {"dur": 2, "deps": ["B_ChopHerbs", "C_CookPasta"]},
}
# Path 1: A(8) + C(6) + D(2) = 16 min (Critical!)
# Path 2: B(3) + D(2) = 5 min (Float = 11 min)
print("Critical Path Duration:", 8 + 6 + 2, "min | Chopping Float:", 16 - 5, "min")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Dependencies: Cooking Dinner in Parallel",
              explanation:
                "Not every task has to wait in a single line. Boiling water (8 min) and chopping herbs (3 min) can happen side by side! A Network Diagram draws boxes and arrows showing which tasks depend on others (`Finish-to-Start`).",
              caption: "Run independent tasks in parallel; link dependent tasks with arrows.",
              keyIdea:
                "Dependencies dictate order: you cannot cook pasta before the water boils, but you can chop herbs while waiting.",
              whatChanged: [
                "Mapped parallel branches instead of a naive sequential list",
                "Identified Finish-to-Start dependency between Boil Water and Cook Pasta",
              ],
              notice:
                "Drawing arrows first reveals hidden bottlenecks before assigning calendar dates.",
              code: `A = Task("Boil Water", 8)
B = Task("Chop Herbs", 3)        # Parallel with A!
C = Task("Cook Pasta", 6, after=A)
D = Task("Plate Meal", 2, after=[B, C])`,
              activeLines: [1, 2, 3, 4],
              packet: "Parallel Branches Mapped",
              telemetry: [
                tm("Sequential", "19 Min", "warn"),
                tm("Parallel", "16 Min", "ok"),
                tm("Saved", "3 Min", "ok"),
              ],
              stages: [
                st("boil", "A. Boil Water", "8 min · Critical start", "active", "8m"),
                st("chop", "B. Chop Herbs", "3 min · Parallel", "done", "3m"),
                st("cook", "C. Cook Pasta", "6 min · Needs A", "idle", "6m"),
                st("plate", "D. Plate Meal", "2 min · Needs B & C", "idle", "2m"),
              ],
              inspect: [
                kv("dependency_type", "Finish-to-Start (FS)", true),
                kv("parallel_tasks", "A (Boil) & B (Chop)"),
                kv("merge_point", "D (Plate Meal)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Forward Pass & The Critical Path (Zero Float)",
              explanation:
                "The Critical Path is the LONGEST path through the network diagram (`A 8m + C 6m + D 2m = 16 min`). Because it is the longest chain, it sets the minimum possible finish time—any 1-minute slip on A, C, or D delays dinner!",
              caption: "Counter-intuitive rule: the LONGEST path sets the SHORTEST project time.",
              keyIdea:
                "Critical Path tasks have zero float (slack): if they slip 1 day, the whole project slips 1 day.",
              whatChanged: [
                "Ran Forward Pass to compute Earliest Start (ES) and Earliest Finish (EF)",
                "Highlighted A -> C -> D (16 min) as the Critical Path",
              ],
              notice:
                "Notice 'Critical' means zero schedule slack—not necessarily 'most technically difficult'.",
              code: `# Forward Pass (Earliest Finish):
# Path 1: A(0->8) -> C(8->14) -> D(14->16)  [16 min CRITICAL]
# Path 2: B(0->3) -> waits until 14 for C   [11 min FLOAT]`,
              activeLines: [1, 2, 3],
              packet: "Critical Path = 16m",
              telemetry: [
                tm("Critical Path", "A->C->D", "warn"),
                tm("Min Finish", "16 Min", "ok"),
                tm("Crit Float", "0 Min", "bad"),
              ],
              stages: [
                st("boil", "A. Boil Water", "ES 0 -> EF 8 · Float 0", "active", "Critical"),
                st("cook", "C. Cook Pasta", "ES 8 -> EF 14 · Float 0", "active", "Critical"),
                st("plate", "D. Plate Meal", "ES 14 -> EF 16 · Float 0", "active", "Critical"),
                st("chop", "B. Chop Herbs", "ES 0 -> EF 3 · Float 11", "done", "11m Slack"),
              ],
              inspect: [
                kv("critical_path", "A -> C -> D (16 min)", true),
                kv("non_critical", "B (Chop Herbs)"),
                kv("herbs_float", "11 minutes spare"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Using Float (Slack) & Crashing Safely",
              explanation:
                "If chopping herbs takes 5 minutes instead of 3, dinner is still on time because B has 11 minutes of float! To finish the project faster (Crashing), only add help to Critical Path tasks like pre-boiling water—speeding up B saves zero minutes.",
              caption: "Speeding up a non-critical task buys zero days for the final deadline.",
              keyIdea:
                "Focus overtime, extra budget (Crashing), or parallel overlap (Fast-Tracking) strictly on the Critical Path.",
              whatChanged: [
                "Allowed B (Chop Herbs) to slip 2 min with zero impact via 11m float",
                "Targeted A (Boil Water) with a kettle to shave 3 min off total finish",
              ],
              notice:
                "Fast-Tracking (running sequential tasks in parallel) saves time without extra cash, but raises rework risk.",
              noteCard: {
                title: "Two Ways to Compress a Schedule",
                kind: "cheatsheet",
                rows: [
                  { label: "Crashing", value: "Add staff/money to Critical Path", badge: "+Cost" },
                  { label: "Fast-Tracking", value: "Overlap sequential Critical tasks", badge: "+Risk" },
                  { label: "Speeding Non-Crit", value: "Wastes effort; deadline unchanged", badge: "0 Gain" },
                ],
              },
              code: `if task.float == 0:
    candidate_for_crashing = True  # Shaves real project days
else:
    print(f"Ignore speedup: {task.float}m slack already")`,
              activeLines: [1, 2, 3, 4],
              packet: "Crash Only Critical Path",
              telemetry: [
                tm("Kettle Crash", "-3 Min", "ok"),
                tm("New Finish", "13 Min", "ok"),
                tm("Herb Delay", "Absorbed", "ok"),
              ],
              stages: [
                st("boil", "A. Electric Kettle", "Crashed 8m -> 5m", "done", "-3m Saved"),
                st("cook", "C. Cook Pasta", "Starts earlier at 5m", "active", "Shifted"),
                st("plate", "D. Plate Meal", "Done at 13m total!", "idle", "13m End"),
                st("chop", "B. Chop Herbs", "Took 5m, 8m float left", "done", "Safe"),
              ],
              inspect: [
                kv("action", "Crashed Task A (Critical)", true),
                kv("new_duration", "13 minutes (-3m)"),
                kv("wasted_crash_avoided", "Did not crash Task B"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Near-Critical Paths Catching Up",
              explanation:
                "If you crash the main Critical Path down to 10 days, a second path that took 9.5 days suddenly becomes nearly critical too! Always re-check all paths after compressing a schedule.",
              caption: "Crashing one path often creates two Critical Paths to watch.",
              keyIdea:
                "Having multiple zero-float paths doubles the chance of a missed deadline—re-run CPM after every change.",
              whatChanged: [
                "Re-computed network after crashing Path 1",
                "Spotted Path 2 now has only 1 day of float left",
              ],
              notice:
                "A schedule with three parallel critical paths is brittle—protect it with a healthy buffer.",
              code: `path_1 = 10  # Crashed from 14 -> 10
path_2 = 9   # Was safe, now only 1d float!
if abs(path_1 - path_2) <= 1:
    flag_near_critical_risk()`,
              activeLines: [1, 2, 3, 4],
              packet: "Watch Near-Critical Path",
              telemetry: [
                tm("Path 1 Float", "0 Days", "warn"),
                tm("Path 2 Float", "1 Day", "warn"),
                tm("Fragility", "Elevated", "warn"),
              ],
              stages: [
                st("p1", "Path 1 (10d)", "Zero float (Critical)", "active", "0d Float"),
                st("p2", "Path 2 (9d)", "Now near-critical!", "error", "1d Float"),
                st("recheck", "PM Re-Run CPM", "Monitor both branches", "done", "Alert"),
              ],
              inspect: [
                kv("near_critical_threshold", "<= 1 day float", true),
                kv("risk", "2 paths can delay launch"),
                kv("action", "Track both paths daily"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-07-scope-creep",
          2,
          "Scope Creep vs Gold Plating",
          "typescript",
          `type ExtraWork = { source: "stakeholder" | "team"; approved: boolean; name: string };
function classifyExtra(item: ExtraWork) {
  if (item.approved) return "Approved Change Request";
  return item.source === "stakeholder"
    ? "Scope Creep (unapproved client add)"
    : "Gold Plating (unapproved team polish)";
}
console.log(classifyExtra({ source: "team", approved: false, name: "3D Confetti" }));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Scope Creep: Unapproved Customer Add-Ons",
              explanation:
                "Scope Creep happens when a client or stakeholder casually asks for 'just one tiny extra feature' mid-project without adjusting time or budget. One small favor turns into ten, and suddenly the project is six weeks late.",
              caption: "Scope Creep comes from outside requests bypassing formal approval.",
              keyIdea:
                "Saying 'yes' to small unapproved favors silently steals schedule and budget from core features.",
              whatChanged: [
                "Captured casual stakeholder request ('add PDF export too!')",
                "Flagged missing Change Request before work started",
              ],
              notice:
                "Scope Creep isn't evil—stakeholders genuinely get new ideas. The mistake is accepting them for free without re-planning.",
              zones: [
                { id: "z-creep", label: "External Ask", fromIdx: 0, toIdx: 1, tone: "rose" },
                { id: "z-ctrl", label: "PM Gate", fromIdx: 2, toIdx: 3, tone: "emerald" },
              ],
              code: `// Stakeholder message in chat:
// "Hey, can we also add multi-currency PDFs by Friday?"
const extra = { source: "stakeholder", approved: false, days: 5 };`,
              activeLines: [1, 2, 3],
              packet: "Scope Creep Alert",
              telemetry: [
                tm("Source", "Client Ask", "warn"),
                tm("Approved", "No", "bad"),
                tm("Hidden Cost", "+5 Days", "bad"),
              ],
              stages: [
                st("client", "Client Chat", "Just add PDF export!", "active", "Casual Ask"),
                st("creep", "Scope Creep", "Unapproved extra work", "error", "+5 Days"),
                st("gate", "PM Change Gate", "Log & price impact first", "idle"),
                st("base", "Baseline Safe", "Core scope protected", "idle"),
              ],
              inspect: [
                kv("pattern", "Scope Creep", true),
                kv("origin", "Stakeholder / Client"),
                kv("correct_response", "Log Change Request + quote impact"),
              ],
            },
            {
              tag: "STATE",
              title: "2. Gold Plating: Unapproved Team Polish",
              explanation:
                "Gold Plating happens from the INSIDE: a well-meaning developer or designer adds extra bells and whistles nobody asked for—like animated 3D confetti on an internal billing screen. It wastes time, adds bugs, and delays real priorities.",
              caption: "Gold Plating is giving the customer extras they never asked or paid for.",
              keyIdea:
                "Deliver exactly what was agreed with great quality—don't invent surprise features behind the Sponsor's back.",
              whatChanged: [
                "Spotted unrequested 3D animation work added to checkout button",
                "Redirected engineer back to core security & error handling tasks",
              ],
              notice:
                "Customers often don't even want gold-plated features—and now your team has to maintain that extra code forever.",
              zones: [
                { id: "z-gold", label: "Internal Extra", fromIdx: 0, toIdx: 1, tone: "amber" },
                { id: "z-core", label: "Core Scope", fromIdx: 2, toIdx: 3, tone: "indigo" },
              ],
              code: `// Engineer adds unrequested feature without telling PM:
const goldPlating = {
  requestedByCustomer: false,
  feature: "Animated 3D Confetti",
  delayAddedDays: 3,
};`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Gold Plating Caught",
              telemetry: [
                tm("Source", "Internal Team", "warn"),
                tm("Requested", "Never", "bad"),
                tm("Delay Risk", "+3 Days", "bad"),
              ],
              stages: [
                st("dev", "Well-Meaning Dev", "Adds unasked 3D flair", "active", "Extra Work"),
                st("gold", "Gold Plating", "Unapproved & risky", "error", "Wasted Time"),
                st("review", "PM / Lead Check", "Refocus on agreed WBS", "done"),
                st("core", "Agreed WBS", "Clean, tested core path", "idle"),
              ],
              inspect: [
                kv("pattern", "Gold Plating", true),
                kv("origin", "Internal builder / designer"),
                kv("rule", "High quality != unrequested features"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. Side-by-Side Comparison & How to Say 'Yes, If...'",
              explanation:
                "Never slap a rude 'NO' on a good client idea. Instead, say 'Yes—we can add that! Let's log a Change Request: it adds 4 days and $2,000, or we can swap out feature X to stay on Friday's date.'",
              caption: "Replace 'No' with 'Yes, here is the trade-off on time, cost, or scope.'",
              keyIdea:
                "Comparing Scope Creep vs Gold Plating reveals who started it, why it hurts, and how Change Control fixes both.",
              whatChanged: [
                "Compared Scope Creep vs Gold Plating side by side",
                "Gave Sponsor clear Swap / Extend / Phase-2 options",
              ],
              notice:
                "Put great unrequested team ideas into a 'Phase 2 Backlog' rather than sneaking them into Phase 1.",
              zones: [
                { id: "z-cmp", label: "Side-by-Side", fromIdx: 0, toIdx: 2, tone: "sky" },
                { id: "z-act", label: "Healthy Fix", fromIdx: 3, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Scope Creep vs Gold Plating",
                kind: "cheatsheet",
                rows: [
                  { label: "Scope Creep", value: "Unapproved client/stakeholder ask", badge: "External" },
                  { label: "Gold Plating", value: "Unapproved team/dev bonus feature", badge: "Internal" },
                  { label: "Shared Danger", value: "Missed deadline, budget & bugs", badge: "Both Hurt" },
                  { label: "Correct Fix", value: "Change Request or Phase 2 Backlog", badge: "Control" },
                ],
              },
              code: `function respondToNewIdea(idea: string, costDays: number) {
  return {
    optionA: \`Add \${idea}: +\${costDays} days\`,
    optionB: \`Swap out equal task to keep launch date\`,
    optionC: \`Park in Phase 2 Backlog\`,
  };
}`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Options: Add · Swap · Phase 2",
              telemetry: [
                tm("Trade-offs", "Visible", "ok"),
                tm("Creep", "Controlled", "ok"),
                tm("Gold Plate", "Prevented", "ok"),
              ],
              stages: [
                st("creep", "Scope Creep", "External unapproved ask", "done", "Log CR"),
                st("gold", "Gold Plating", "Internal unasked polish", "done", "Park v2"),
                st("trade", "Trade-Off Menu", "Add time OR swap scope", "active", "Sponsor Picks"),
                st("ship", "On-Time Ship", "Predictable launch", "idle"),
              ],
              inspect: [
                kv("external_fix", "Formal Change Request", true),
                kv("internal_fix", "Park in Phase 2 Backlog", true),
                kv("baseline_integrity", "Preserved"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: 'Just Five Minutes' Syndrome",
              explanation:
                "Both Scope Creep and Gold Plating hide behind the phrase 'It'll only take five minutes!' Five minutes of coding turns into two hours of edge cases, mobile layout fixes, QA testing, and documentation updates.",
              caption: "Nothing in a shipped product truly takes 'just five minutes'.",
              keyIdea:
                "Every extra feature multiplies testing, docs, and maintenance cost—always route extras through the backlog.",
              whatChanged: [
                "Measured full ripple cost (code + QA + docs) of a '5-minute' tweak",
                "Kept launch week focused on stability instead of late surprises",
              ],
              notice:
                "Late 'small tweaks' right before launch are the #1 cause of launch-day outages.",
              code: `// "5-minute" tweak real cost:
const realHours = code(0.5) + mobileFix(2) + qaTest(1.5) + docs(1);
// Total: 5 hours, not 5 minutes!`,
              activeLines: [1, 2, 3],
              packet: "5m Myth → 5h Reality",
              telemetry: [
                tm("Claimed", "5 Mins", "warn"),
                tm("Actual", "5 Hours", "bad"),
                tm("Launch Risk", "High", "bad"),
              ],
              stages: [
                st("myth", "'5-Min Tweak'", "Unlogged quick edit", "error", "Trap"),
                st("ripple", "QA & Bug Ripple", "Breaks mobile layout", "error", "+5 Hours"),
                st("park", "Defer to v1.1", "Keep launch clean", "active", "Smart"),
              ],
              inspect: [
                kv("hidden_multiplier", "Code + QA + Docs + Support", true),
                kv("freeze_rule", "No unapproved adds near launch"),
                kv("action", "Defer to v1.1"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Resources & Cost",
      lessons: [
        makePmLesson(
          "pm-08-raci-matrix",
          3,
          "Team Roles & the RACI Ownership Matrix",
          "typescript",
          `type RaciRole = "R" | "A" | "C" | "I";
const raciRow: Record<string, RaciRole> = {
  TechLead: "R",     // Does the work
  EngManager: "A",   // Single final owner!
  Security: "C",     // Gives two-way input
  SupportTeam: "I",  // Kept informed one-way
};
const accountableCount = Object.values(raciRow).filter((r) => r === "A").length;
console.log("Valid single Accountable owner?", accountableCount === 1);`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is RACI? (The Restaurant Kitchen Analogy)",
              explanation:
                "When everyone thinks 'someone else is handling it', balls get dropped. RACI is a simple grid mapping every deliverable to four letters: Responsible (the chef cooking), Accountable (the head chef signing off), Consulted (nutritionist giving input), and Informed (waitstaff told when it's ready).",
              caption: "RACI turns vague teamwork into crystal-clear ownership.",
              keyIdea:
                "R = does the task; A = owns the final sign-off; C = gives input before; I = gets notified after.",
              whatChanged: [
                "Mapped every WBS deliverable to R, A, C, and I roles",
                "Eliminated duplicate work and 'I thought you did it' gaps",
              ],
              notice:
                "Consulted (C) is two-way conversation; Informed (I) is one-way status update.",
              noteCard: {
                title: "The Four RACI Letters",
                kind: "cheatsheet",
                rows: [
                  { label: "R · Responsible", value: "Does the hands-on work", badge: "Doer" },
                  { label: "A · Accountable", value: "Single final decision/sign-off", badge: "1 Only!" },
                  { label: "C · Consulted", value: "Gives expert input (2-way)", badge: "Advisor" },
                  { label: "I · Informed", value: "Updated on outcome (1-way)", badge: "FYI" },
                ],
              },
              code: `const row = {
  task: "Payment Security Sign-Off",
  R: "Backend Engineer",   // Builds & fixes
  A: "Tech Lead",          // Single final owner
  C: "Security Reviewer",  // Two-way input
  I: "Customer Support",   // One-way update
};`,
              activeLines: [1, 2, 3, 4, 5, 6],
              packet: "R · A · C · I Mapped",
              telemetry: [
                tm("R (Doer)", "Assigned", "ok"),
                tm("A (Owner)", "1 Exact", "ok"),
                tm("Ambiguity", "Zero", "ok"),
              ],
              stages: [
                st("resp", "R: Responsible", "Hands-on builder", "active", "Does Work"),
                st("acct", "A: Accountable", "Single final sign-off", "active", "1 Owner"),
                st("cons", "C: Consulted", "Two-way expert input", "done", "Advises"),
                st("inf", "I: Informed", "One-way launch note", "idle", "Updated"),
              ],
              inspect: [
                kv("raci_purpose", "Eliminate ownership confusion", true),
                kv("two_way", "C (Consulted)"),
                kv("one_way", "I (Informed)"),
              ],
            },
            {
              tag: "STATE",
              title: "2. The Golden Rule: Exactly ONE 'A' Per Row",
              explanation:
                "Every task must have at least one `R` (someone doing the work) and EXACTLY ONE `A` (Accountable owner). If zero people are `A`, nobody owns the failure; if two people are `A`, they argue or both assume the other checked it.",
              caption: "When two people are 'Accountable', nobody is truly accountable.",
              keyIdea:
                "Enforce one `A` and at least one `R` on every single row of your RACI chart.",
              whatChanged: [
                "Validated RACI grid programmatically for missing or duplicate `A`s",
                "Split blurred co-ownership into 1 `A` + 1 `R`",
              ],
              notice:
                "A person can be both `A` and `R` on small tasks, meaning they both do it and own final approval.",
              code: `function validateRaciRow(roles: string[]) {
  const aCount = roles.filter((r) => r === "A").length;
  const rCount = roles.filter((r) => r === "R").length;
  return aCount === 1 && rCount >= 1;
}`,
              activeLines: [1, 2, 3, 4],
              packet: "Exactly 1 'A' Checked",
              telemetry: [
                tm("A Count", "1 / Row", "ok"),
                tm("R Count", ">= 1 / Row", "ok"),
                tm("Validation", "Passed", "ok"),
              ],
              stages: [
                st("scan", "Scan RACI Row", "Check all role cells", "done"),
                st("check_a", "Count 'A' = 1", "Single decision owner", "active", "Valid"),
                st("check_r", "Count 'R' >= 1", "Someone executes it", "done", "Valid"),
                st("lock", "Publish Matrix", "Share with full team", "idle"),
              ],
              inspect: [
                kv("golden_rule", "1 'A' and >= 1 'R' per row", true),
                kv("zero_A_risk", "Orphan task nobody owns"),
                kv("two_A_risk", "Stalemate / finger-pointing"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. Trimming Too Many 'C's to Prevent Bottlenecks",
              explanation:
                "It feels polite to mark six departments as `C` (Consulted) on every decision, but waiting for six reviews stalls the team for weeks. Move casual observers from `C` to `I` (Informed) so builders move fast while staying transparent.",
              caption: "Too many 'C's turn every small task into a committee meeting.",
              keyIdea:
                "Only mark someone `C` if their input is genuinely needed BEFORE work finishes; everyone else gets `I`.",
              whatChanged: [
                "Moved 4 bystander stakeholders from Consulted (`C`) to Informed (`I`)",
                "Cut task approval wait time from 6 days to 1 day",
              ],
              notice:
                "Check vertical columns too: if one senior engineer has `R` on 18 rows, they are severely overloaded!",
              code: `// Before: 6 Consulted reviewers -> 6-day wait
// After:  1 Consulted + 5 Informed -> 1-day turnaround
const optimized = { R: 1, A: 1, C: 1, I: 5 };`,
              activeLines: [1, 2, 3],
              packet: "C → I · 6x Faster",
              telemetry: [
                tm("Wait Time", "1 Day", "ok"),
                tm("Consulted", "1 Expert", "ok"),
                tm("Informed", "5 Auto-FYI", "ok"),
              ],
              stages: [
                st("doer", "R: Builder", "Drafts & tests fast", "done"),
                st("expert", "C: 1 Expert", "Focused 1-day review", "active", "Fast Input"),
                st("owner", "A: Sign-Off", "Approves ship", "done"),
                st("fyi", "I: 5 Teams", "Receive release digest", "idle", "Digest"),
              ],
              inspect: [
                kv("bottleneck_fix", "Downgraded extra C -> I", true),
                kv("column_check", "Verify no person has too many Rs"),
                kv("cycle_time", "6 days -> 1 day"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Blank Rows & Double 'A' Deadlocks",
              explanation:
                "A RACI chart with two `A`s on 'Go-Live Approval' guarantees a 2 AM deadlock when Product says 'Ship!' and Ops says 'Wait!'. Fix deadlocks BEFORE launch week by agreeing on one `A` per deliverable.",
              caption: "Resolve split `A` ownership on day 1, not at launch midnight.",
              keyIdea:
                "Never leave a row without an `A`, and never assign two `A`s to compromise between managers.",
              whatChanged: [
                "Caught double-`A` conflict on Go-Live row during audit",
                "Assigned Release Lead as single `A` with Ops as `C` veto criteria",
              ],
              notice:
                "If two bosses demand `A`, split the row into two distinct deliverables so each owns one cleanly.",
              code: `const badRow = { Product: "A", Ops: "A" }; // DEADLOCK!
// Fix: Split into Tech Readiness (Ops = A) & Biz Launch (PM = A)`,
              activeLines: [1, 2],
              packet: "Double 'A' Deadlock!",
              telemetry: [
                tm("A Owners", "2 (Conflict)", "bad"),
                tm("Decision", "Stalled", "bad"),
                tm("Fix", "Split Row", "warn"),
              ],
              stages: [
                st("prod", "Product = A", "Says ship now", "error", "Conflict"),
                st("ops", "Ops = A", "Says hold launch", "error", "Conflict"),
                st("split", "PM Splits Row", "1 A per sub-decision", "active", "Resolved"),
              ],
              inspect: [
                kv("conflict", "Two Accountables on one row", true),
                kv("solution", "Split row or pick single A"),
                kv("status", "Clear tie-breaker set"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-09-resource-leveling",
          3,
          "Resource Leveling vs Smoothing",
          "python",
          `# Resource Smoothing: keep end date fixed by using task float
# Resource Leveling: flatten overload even if end date moves out
daily_hours = {"Mon": 16, "Tue": 16, "Wed": 0, "Thu": 8}  # 1 dev = 8h/day max!
leveled = {"Mon": 8, "Tue": 8, "Wed": 8, "Thu": 8, "Fri": 8}
print("Overloaded Mon/Tue:", daily_hours["Mon"], "-> Leveled max/day:", max(leveled.values()))`,
          [
            {
              tag: "CONCEPT",
              title: "1. The Overallocation Problem (16 Hours in an 8-Hour Day)",
              explanation:
                "A schedule can look perfect on paper until you notice Maya is assigned to Task A (8h) and Task B (8h) on the exact same Tuesday! Asking one person to work 16-hour days causes burnout and bugs. We fix this using Smoothing or Leveling.",
              caption: "Never schedule one person for two full-time tasks on the same day.",
              keyIdea:
                "Schedule dates mean nothing until you verify that real people actually have hours available.",
              whatChanged: [
                "Overlayed person-hours per day across parallel WBS tasks",
                "Detected a 200% overload (16h/day) on Maya for Mon & Tue",
              ],
              notice:
                "Always check resource histograms after building your Critical Path—parallel tasks often share the same specialist.",
              zones: [
                { id: "z-over", label: "Overloaded Days", fromIdx: 0, toIdx: 1, tone: "rose" },
                { id: "z-idle", label: "Idle / Recovery", fromIdx: 2, toIdx: 3, tone: "sky" },
              ],
              code: `maya_capacity = 8  # hours/day
mon_load = task_A(8) + task_B(8)  # 16h -> 200% overloaded!
wed_load = 0                      # Idle mid-week!`,
              activeLines: [1, 2, 3],
              packet: "16h/Day Overload Found",
              telemetry: [
                tm("Capacity", "8h / Day", "ok"),
                tm("Mon-Tue", "16h (200%)", "bad"),
                tm("Burnout", "High Risk", "bad"),
              ],
              stages: [
                st("mon", "Monday: 16h", "Maya on A + B at once", "error", "200% Load"),
                st("tue", "Tuesday: 16h", "Impossible double shift", "error", "200% Load"),
                st("wed", "Wednesday: 0h", "Zero tasks scheduled", "idle", "Idle Gap"),
                st("thu", "Thursday: 8h", "Normal pace", "done", "100% Load"),
              ],
              inspect: [
                kv("specialist", "Maya (1 person = 8h/day)", true),
                kv("peak_load", "16h/day (overallocated)"),
                kv("goal", "Cap every day <= 8h"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Resource Smoothing (Fixed Deadline, Use Float Only)",
              explanation:
                "Resource Smoothing keeps your final launch date 100% fixed. You slide non-critical tasks into their spare Float days (like moving Task B into Wednesday's idle gap) so Maya stays under 8h/day without slipping the deadline.",
              caption: "Smoothing fixes bumps ONLY inside existing float—the end date never moves.",
              keyIdea:
                "Try Smoothing first because it balances workload for free without delaying launch.",
              whatChanged: [
                "Slid non-critical Task B using its 2 days of free float",
                "Balanced Monday–Friday cleanly at 8h/day while keeping Friday finish",
              ],
              notice:
                "Smoothing cannot fix overload on Critical Path tasks because Critical tasks have zero float.",
              zones: [
                { id: "z-sm", label: "Smoothed <=8h", fromIdx: 0, toIdx: 2, tone: "emerald" },
                { id: "z-end", label: "Fixed Launch", fromIdx: 3, toIdx: 3, tone: "indigo" },
              ],
              code: `# Task B has 2 days of float -> slide B to Wed–Fri!
smoothed = {"Mon": 8, "Tue": 8, "Wed": 8, "Thu": 8, "Fri": 8}
deadline_changed = False  # Still finishes Friday!`,
              activeLines: [1, 2, 3],
              packet: "Smoothed · Fixed Date",
              telemetry: [
                tm("Max/Day", "8h (100%)", "ok"),
                tm("Float Used", "2 Days", "ok"),
                tm("End Date", "Unchanged", "ok"),
              ],
              stages: [
                st("mon", "Monday: 8h", "Task A only", "done", "8h Safe"),
                st("tue", "Tuesday: 8h", "Task A finishes", "done", "8h Safe"),
                st("wed", "Wednesday: 8h", "Task B slid into float", "active", "Smoothed"),
                st("launch", "Friday End", "Deadline preserved!", "done", "On Time"),
              ],
              inspect: [
                kv("technique", "Resource Smoothing", true),
                kv("constraint", "Time-constrained (fixed end date)"),
                kv("mechanism", "Consumes spare float only"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Resource Leveling (Fixed Team, End Date May Slip)",
              explanation:
                "What if there is NO spare float and you cannot hire another Maya? Resource Leveling puts people capacity first: you stagger tasks sequentially so Maya works steady 8h days, even if the finish date moves out from Thursday to Friday.",
              caption: "Leveling protects realistic 8h days by letting the end date adjust.",
              keyIdea:
                "Smoothing is time-constrained (date fixed); Leveling is resource-constrained (people fixed, date can extend).",
              whatChanged: [
                "Accepted 1-day schedule shift to guarantee <= 8h/day sustainable pace",
                "Communicated realistic Friday launch date to Sponsor early",
              ],
              notice:
                "Resource Leveling often extends the Critical Path—always re-check the final date after leveling.",
              zones: [
                { id: "z-lvl", label: "Leveled 8h/Day", fromIdx: 0, toIdx: 2, tone: "amber" },
                { id: "z-ext", label: "Extended Date", fromIdx: 3, toIdx: 3, tone: "sky" },
              ],
              noteCard: {
                title: "Resource Leveling vs Smoothing",
                kind: "cheatsheet",
                rows: [
                  { label: "Resource Smoothing", value: "Deadline stays fixed; uses float only", badge: "Time Fixed" },
                  { label: "Resource Leveling", value: "Capacity stays fixed; date may move", badge: "People Fixed" },
                  { label: "Critical Path", value: "Unchanged by Smoothing; can grow in Leveling", badge: "CPM Impact" },
                ],
              },
              code: `# Zero float & 1 Maya available -> Leveling moves end date +1d
leveled = {"Mon": 8, "Tue": 8, "Wed": 8, "Thu": 8, "Fri": 8}
deadline_shifted_days = +1`,
              activeLines: [1, 2, 3],
              packet: "Leveled · Date +1 Day",
              telemetry: [
                tm("Max/Day", "8h Steady", "ok"),
                tm("Team Size", "Fixed (1)", "ok"),
                tm("End Date", "+1 Day", "warn"),
              ],
              stages: [
                st("cap", "Fixed 8h Cap", "No overtime allowed", "done"),
                st("stagger", "Stagger Tasks", "Zero-float tasks queued", "active", "Leveled"),
                st("cpm", "Update CPM", "Critical path grows +1d", "active", "+1 Day"),
                st("agree", "Sponsor Notice", "Realistic Friday date", "idle"),
              ],
              inspect: [
                kv("technique", "Resource Leveling", true),
                kv("constraint", "Resource-constrained (capacity fixed)"),
                kv("tradeoff", "+1 day finish for sustainable pace"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Pretending 120% Utilization Works",
              explanation:
                "Leaving people at 120–150% utilization in your spreadsheet doesn't magically create extra hours—it creates silent delays, sloppy shortcuts, and weekend attrition. Level early or add capacity honestly.",
              caption: "Overloaded plans always slip—the only question is whether you see it early or late.",
              keyIdea:
                "Aim for 80–85% planned utilization so teammates have room for reviews, sick days, and surprises.",
              whatChanged: [
                "Capped planned allocation at 80% (~6.5h project work/day)",
                "Reserved 20% for code reviews, emails, and unexpected fixes",
              ],
              notice:
                "Nobody delivers 8 unbroken hours of deep focus every single day—budget human reality into your plan.",
              code: `healthy_capacity = 0.80 * 8  # 6.4h deep work/day
# Planning 10h/day = guaranteed late delivery`,
              activeLines: [1, 2],
              packet: "Plan 80% · Avoid Burnout",
              telemetry: [
                tm("Target Load", "80% (6.4h)", "ok"),
                tm("Buffer/Day", "1.6h", "ok"),
                tm("Quality", "High", "ok"),
              ],
              stages: [
                st("over", "120% Plan", "Paper fantasy -> burnout", "error", "Fails"),
                st("cap", "80% Target", "Leaves review & sync room", "active", "Realistic"),
                st("steady", "Predictable Pace", "Zero surprise slips", "done", "Healthy"),
              ],
              inspect: [
                kv("healthy_utilization", "80-85% max", true),
                kv("why", "Meetings, reviews & human pace"),
                kv("result", "Reliable velocity"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-10-budgets-evm",
          3,
          "Budgets & Earned Value (CPI / SPI)",
          "python",
          `PV = 40000  # Planned Value: should have finished $40k of work by today
EV = 30000  # Earned Value: actually finished $30k of work
AC = 36000  # Actual Cost: spent $36k so far

cpi = round(EV / AC, 2)  # < 1.0 means over budget!
spi = round(EV / PV, 2)  # < 1.0 means behind schedule!
print(f"CPI={cpi} (cost efficiency), SPI={spi} (schedule pace)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why 'Budget Spent' Alone Lies (The House Painting Analogy)",
              explanation:
                "Suppose you budgeted $4,000 to paint 4 rooms in 4 days. On Day 2, you spent only $1,800—looks under budget, right? Wait: you only painted ONE room instead of two! Earned Value Management (EVM) connects Scope, Schedule, and Cost into one honest view.",
              caption: "Spending less money isn't good news if you also finished way less work.",
              keyIdea:
                "EVM compares three numbers: Planned Value (PV), Earned Value (EV), and Actual Cost (AC).",
              whatChanged: [
                "Stopped comparing only Planned Budget vs Actual Spend",
                "Measured Earned Value (value of work truly finished so far)",
              ],
              notice:
                "Earned Value (`EV`) is the secret sauce: it prices the work you ACTUALLY completed, not what you spent.",
              code: `PV = 40000  # Planned Value by Week 4
EV = 30000  # Earned Value (work actually finished!)
AC = 36000  # Actual Cost (invoices paid so far)`,
              activeLines: [1, 2, 3],
              packet: "PV=$40k · EV=$30k · AC=$36k",
              telemetry: [
                tm("Planned (PV)", "$40,000", "ok"),
                tm("Earned (EV)", "$30,000", "warn"),
                tm("Actual (AC)", "$36,000", "bad"),
              ],
              stages: [
                st("pv", "PV: Planned", "Should finish $40k", "done", "$40k"),
                st("ev", "EV: Earned", "Only finished $30k", "active", "$30k"),
                st("ac", "AC: Actual Cost", "Already spent $36k", "error", "$36k"),
                st("ratio", "CPI & SPI", "Compute health scores", "idle"),
              ],
              inspect: [
                kv("PV", "$40,000 (planned progress)"),
                kv("EV", "$30,000 (real work completed)", true),
                kv("AC", "$36,000 (cash spent)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Computing CPI (Cost) & SPI (Schedule)",
              explanation:
                "Divide Earned Value by Actual Cost for Cost Performance Index (`CPI = EV / AC = 30k / 36k = 0.83`). Divide EV by Planned Value for Schedule Performance Index (`SPI = EV / PV = 30k / 40k = 0.75`). Above `1.0` is great; below `1.0` means trouble!",
              caption: "CPI = EV / AC (cost health); SPI = EV / PV (speed health). >= 1.0 is green.",
              keyIdea:
                "Think 'EV on top!': both CPI and SPI put Earned Value in the numerator so >= 1.0 always means healthy.",
              whatChanged: [
                "Computed CPI = 0.83 (earning $0.83 of work per $1 spent)",
                "Computed SPI = 0.75 (moving at 75% of planned speed)",
              ],
              notice:
                "Notice EV is on top in BOTH formulas (`EV/AC` and `EV/PV`)—easy to remember for interviews!",
              noteCard: {
                title: "EVM Quick Cheat Sheet",
                kind: "cheatsheet",
                rows: [
                  { label: "CPI = EV / AC", value: ">= 1.0 Under budget | < 1.0 Over budget", badge: "Cost" },
                  { label: "SPI = EV / PV", value: ">= 1.0 Ahead | < 1.0 Behind schedule", badge: "Time" },
                  { label: "EAC = BAC / CPI", value: "Forecasted final total cost", badge: "Forecast" },
                ],
              },
              code: `cpi = EV / AC   # 30000 / 36000 = 0.83 (Over budget!)
spi = EV / PV   # 30000 / 40000 = 0.75 (Behind pace!)`,
              activeLines: [1, 2],
              packet: "CPI 0.83 · SPI 0.75",
              telemetry: [
                tm("CPI", "0.83 (Bad)", "bad"),
                tm("SPI", "0.75 (Slow)", "bad"),
                tm("Target", ">= 1.00", "ok"),
              ],
              stages: [
                st("ev", "EV = $30k", "Numerator for both", "done"),
                st("cpi", "CPI = EV / AC", "0.83 -> Cost overrun", "error", "0.83"),
                st("spi", "SPI = EV / PV", "0.75 -> Behind schedule", "error", "0.75"),
                st("eac", "Forecast EAC", "Predict final bill", "idle"),
              ],
              inspect: [
                kv("CPI", "0.83 (< 1.0 = over budget)", true),
                kv("SPI", "0.75 (< 1.0 = behind schedule)", true),
                kv("rule_of_thumb", ">= 1.0 is healthy"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Forecasting Final Cost (EAC = BAC / CPI)",
              explanation:
                "If your total original budget (`BAC`) was $100,000 and your team is only getting $0.83 of value per dollar (`CPI = 0.83`), continuing at this pace will cost `$100,000 / 0.83 = $120,482`. That Estimate at Completion (`EAC`) gives the Sponsor an early warning weeks before the bank runs dry.",
              caption: "EAC tells your Sponsor the real expected final bill before money runs out.",
              keyIdea:
                "CPI tends to stabilize early—if CPI is 0.83 at 25% complete, the budget rarely heals by itself without action.",
              whatChanged: [
                "Projected Estimate at Completion (EAC) = $120,000 on $100k budget",
                "Presented corrective scope/cost options to Sponsor early",
              ],
              notice:
                "Early forecasting turns a sudden budget crisis into a calm business decision.",
              code: `BAC = 100000  # Original total budget
EAC = round(BAC / cpi)  # 100000 / (30000/36000) = $120,000
overrun = EAC - BAC     # +$20,000 projected`,
              activeLines: [1, 2, 3],
              packet: "EAC Forecast = $120k",
              telemetry: [
                tm("BAC", "$100,000", "ok"),
                tm("EAC", "$120,000", "warn"),
                tm("Variance", "-$20,000", "bad"),
              ],
              stages: [
                st("bac", "Original BAC", "$100k baseline", "done"),
                st("cpi", "CPI = 0.83", "Current cost efficiency", "done"),
                st("eac", "EAC = BAC / CPI", "Forecasts $120,482", "active", "+$20.5k"),
                st("act", "Sponsor Action", "Trim scope or fund", "idle"),
              ],
              inspect: [
                kv("BAC", "$100,000"),
                kv("EAC", "$120,482", true),
                kv("early_warning", "Triggered at Week 4"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Counting 90%-Done Tasks as Earned Value",
              explanation:
                "If developers claim five tasks are '90% done' and you award 90% Earned Value, your CPI looks artificially green until launch week when nothing actually works. Use strict rules like `0/100` (0% until fully done) or `50/50`.",
              caption: "Half-finished work has zero customer value—don't inflate EV.",
              keyIdea:
                "Use binary `0/100` completion on small packages so Earned Value reflects genuinely tested work.",
              whatChanged: [
                "Replaced subjective '% complete' guesses with 0/100 verified done",
                "Stopped phantom green CPI masking unfinished integration",
              ],
              notice:
                "In real software projects, the 'last 10%' of debugging often takes 50% of the time.",
              code: `# 0/100 Rule: EV is $0 until QA signs off the Work Package
ev = package.budget if package.qa_signed_off else 0`,
              activeLines: [1, 2],
              packet: "0/100 EV Rule",
              telemetry: [
                tm("Guess EV", "Inflated", "bad"),
                tm("0/100 EV", "Honest", "ok"),
                tm("Surprises", "Minimized", "ok"),
              ],
              stages: [
                st("wip", "'90% Done' WIP", "Not tested yet", "error", "Fake EV"),
                st("rule", "0/100 Rule", "Requires QA sign-off", "active", "Strict"),
                st("true", "Verified EV", "Only real shipped value", "done", "Honest"),
              ],
              inspect: [
                kv("ev_rule", "0/100 (binary completion)", true),
                kv("benefit", "Prevents '90% done forever'"),
                kv("accuracy", "High"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "Risk & Quality",
      lessons: [
        makePmLesson(
          "pm-11-identifying-risks",
          4,
          "Identifying & Scoring Project Risks",
          "python",
          `risks = [
    {"id": "R1", "event": "Payment vendor API delays 2w", "prob": 4, "impact": 5},
    {"id": "R2", "event": "Banner font license renewal", "prob": 2, "impact": 2},
]
for r in risks:
    r["score"] = r["prob"] * r["impact"]  # 1..25 scale
print(sorted(risks, key=lambda x: x["score"], reverse=True))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Risk vs Issue: Future 'Maybe' vs Today's Fire",
              explanation:
                "A Risk is an uncertain future event ('Our payment vendor might delay their API by 2 weeks'). An Issue is something already happening right now ('The payment API went down this morning!'). Risks get prevention plans; Issues get immediate firefighting.",
              caption: "Risk = maybe tomorrow (plan ahead); Issue = happening right now (fix today).",
              keyIdea:
                "Spotting Risks early lets you buy cheap umbrellas before the rain starts.",
              whatChanged: [
                "Separated proactive Risks from active Issues",
                "Wrote risks in Cause -> Event -> Impact format for clarity",
              ],
              notice:
                "Not all risks are bad! A 'positive risk' (Opportunity) is a good surprise—like finishing design early.",
              zones: [
                { id: "z-risk", label: "Future Maybe", fromIdx: 0, toIdx: 1, tone: "amber" },
                { id: "z-iss", label: "Happening Now", fromIdx: 2, toIdx: 3, tone: "rose" },
              ],
              code: `risk = "IF vendor delays API, THEN checkout slips 2 weeks"
issue = "Vendor API is offline TODAY — assign hotfix owner!"`,
              activeLines: [1, 2],
              packet: "Risk (Future) vs Issue (Now)",
              telemetry: [
                tm("Future Risks", "Proactive", "ok"),
                tm("Live Issues", "Reactive", "warn"),
                tm("Format", "If-Then", "ok"),
              ],
              stages: [
                st("scan", "Team Brainstorm", "Spot 'what could go wrong'", "done"),
                st("risk", "Risk (Maybe)", "Probability < 100%", "active", "Plan Ahead"),
                st("trigger", "Trigger Fires!", "Risk becomes reality", "error", "Crossed"),
                st("issue", "Issue (Today)", "Immediate owner acts", "idle", "Fix Now"),
              ],
              inspect: [
                kv("risk_definition", "Uncertain future event", true),
                kv("issue_definition", "Active problem happening now", true),
                kv("phrasing", "IF [cause] THEN [impact]"),
              ],
            },
            {
              tag: "STATE",
              title: "2. Scoring Risks: Probability × Impact Matrix",
              explanation:
                "You cannot fight 50 risks equally. Score each risk from 1–5 on Probability (how likely) and 1–5 on Impact (how bad if it hits). Multiply them (`4 × 5 = 20`) to sort top Red risks above minor Green ones.",
              caption: "Probability x Impact turns a messy worry list into a ranked top-5 action list.",
              keyIdea:
                "Focus weekly energy on High-Score Red risks (15–25) instead of worrying about 1x2 trivia.",
              whatChanged: [
                "Scored all identified risks on a 1–25 Probability x Impact grid",
                "Ranked R1 (Score 20) as top priority above R2 (Score 4)",
              ],
              notice:
                "Always assign one named Risk Owner per top risk so someone watches its warning signs.",
              noteCard: {
                title: "Risk Score Heat Bands (1–25)",
                kind: "bars",
                rows: [
                  { label: "R1: Vendor API Delay (4x5)", value: "20 / 25 · Red", pct: 80, badge: "Critical" },
                  { label: "R3: Lead Dev PTO Overlap (3x4)", value: "12 / 25 · Amber", pct: 48, badge: "Watch" },
                  { label: "R2: Font License Renewal (2x2)", value: "4 / 25 · Green", pct: 16, badge: "Accept" },
                ],
              },
              code: `score_r1 = 4 * 5  # 20 -> RED (Must act now)
score_r2 = 2 * 2  #  4 -> GREEN (Just watch)`,
              activeLines: [1, 2],
              packet: "Score = Prob × Impact",
              telemetry: [
                tm("R1 Score", "20 (Red)", "bad"),
                tm("R2 Score", "4 (Green)", "ok"),
                tm("Focus", "Top 3 Risks", "ok"),
              ],
              stages: [
                st("prob", "Probability (1-5)", "How likely is it?", "done"),
                st("imp", "Impact (1-5)", "How much does it hurt?", "done"),
                st("mult", "Score = P x I", "R1=20 (Red), R2=4 (Green)", "active", "Ranked"),
                st("reg", "Risk Register", "Assign owner & plan", "idle"),
              ],
              inspect: [
                kv("top_risk", "R1 Vendor API Delay (20/25)", true),
                kv("low_risk", "R2 Font License (4/25)"),
                kv("register_fields", "ID, Event, P, I, Score, Owner, Plan"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. Keeping a Live Risk Register (With Triggers)",
              explanation:
                "A Risk Register isn't a spreadsheet you write in Week 1 and forget. Every risk gets an early warning sign ('Trigger', like 'Sandbox key not delivered by Friday') and a weekly 5-minute check-in.",
              caption: "Triggers tell you BEFORE a risk turns into a full-blown emergency.",
              keyIdea:
                "Review the top 5 Risk Register items in every weekly team sync—close old ones, add new ones.",
              whatChanged: [
                "Added concrete Trigger dates to top 3 risks",
                "Embedded 5-minute Risk Register scan into weekly sync",
              ],
              notice:
                "A healthy Risk Register shrinks and shifts over time as early technical risks are retired.",
              code: `risk_register_entry = {
  "id": "R1",
  "owner": "API Lead",
  "trigger": "No sandbox keys by Fri 5pm",
  "status": "WATCHING",
}`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Trigger Watch Active",
              telemetry: [
                tm("Owners", "100% Set", "ok"),
                tm("Triggers", "Defined", "ok"),
                tm("Cadence", "Weekly 5m", "ok"),
              ],
              stages: [
                st("reg", "Risk Register", "Living shared table", "done"),
                st("trig", "Early Trigger", "Fri 5pm key check", "active", "Watching"),
                st("owner", "Risk Owner", "Acts fast if triggered", "done"),
                st("retire", "Retire Risk", "Closed once safe", "idle"),
              ],
              inspect: [
                kv("trigger_example", "No sandbox keys by Fri 5pm", true),
                kv("review_cadence", "Every weekly sync"),
                kv("owner", "API Lead"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: 'No Risks Reported' Culture",
              explanation:
                "If a project report says 'Risks: None!' week after week, worry! It usually means teammates are afraid to speak up—so real problems stay hidden until launch morning.",
              caption: "Zero reported risks means hidden fear, not a risk-free project.",
              keyIdea:
                "Reward teammates for raising risks early; never shoot the messenger.",
              whatChanged: [
                "Replaced 'Green-only' status pressure with blameless risk surfacing",
                "Uncovered 2 hidden dependency risks in 15 minutes",
              ],
              notice:
                "Ask 'What is the one thing most likely to trip us up next Tuesday?'—people open up right away.",
              code: `if len(reported_risks) == 0:
    print("WARNING: Culture may be hiding real risks!")`,
              activeLines: [1, 2],
              packet: "Watermelon Status Alert",
              telemetry: [
                tm("Reported", "0 Risks", "warn"),
                tm("Hidden Risk", "Likely High", "bad"),
                tm("Culture Fix", "Blameless", "ok"),
              ],
              stages: [
                st("hide", "Silent Team", "Afraid to report bad news", "error", "0 Risks?"),
                st("ask", "Safe Prompt", "PM invites honest worries", "active", "Safe Space"),
                st("surface", "Real Risks Out", "2 blockers caught early", "done", "Healthy"),
              ],
              inspect: [
                kv("watermelon_effect", "Green outside, red inside", true),
                kv("remedy", "Praise early risk escalations"),
                kv("status", "2 risks surfaced & tracked"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-12-risk-responses",
          4,
          "Risk Responses (Avoid, Mitigate, Transfer)",
          "typescript",
          `type ThreatStrategy = "Avoid" | "Mitigate" | "Transfer" | "Accept";
function pickStrategy(probHigh: boolean, canEliminate: boolean, insurable: boolean): ThreatStrategy {
  if (canEliminate) return "Avoid";
  if (insurable) return "Transfer";
  if (probHigh) return "Mitigate";
  return "Accept";
}
console.log(pickStrategy(true, false, false)); // Mitigate`,
          [
            {
              tag: "CONCEPT",
              title: "1. Avoid & Mitigate: Eliminating or Shrinking Threats",
              explanation:
                "Once a risk is scored, you pick a response! AVOID changes the plan to eliminate the threat completely (like canceling an outdoor shoot before a hurricane). MITIGATE shrinks the likelihood or damage (like renting a backup tent and rain tarps).",
              caption: "Avoid = remove the threat 100%; Mitigate = shrink the likelihood or damage.",
              keyIdea:
                "Use Avoid for fatal risks where an alternative exists; use Mitigate to drive down Probability or Impact.",
              whatChanged: [
                "Avoided a risky custom parser by picking a battle-tested standard format",
                "Mitigated server outage impact by adding automated nightly backups",
              ],
              notice:
                "Mitigation costs a little upfront, so only invest where the risk score justifies it.",
              code: `const avoid = "Skip custom crypto; use standard library";
const mitigate = "Run dry-run migration 1 week early";`,
              activeLines: [1, 2],
              packet: "Avoid (0%) · Mitigate (Shrink)",
              telemetry: [
                tm("Avoid", "Risk -> 0%", "ok"),
                tm("Mitigate", "20 -> 6", "ok"),
                tm("Cost", "Low", "ok"),
              ],
              stages: [
                st("threat", "High Threat (20)", "Custom parser risk", "error", "Score 20"),
                st("avoid", "AVOID", "Change plan -> risk gone", "done", "0% Risk"),
                st("mitigate", "MITIGATE", "Dry-run shrinks damage", "active", "Score -> 6"),
                st("safe", "Lower Exposure", "Manageable residual risk", "idle"),
              ],
              inspect: [
                kv("avoid", "Change plan to eliminate threat", true),
                kv("mitigate", "Reduce probability or impact", true),
                kv("residual_risk", "Reduced from 20 to 6"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Transfer & Accept: Sharing or Living With It",
              explanation:
                "TRANSFER shifts financial impact to a third party—like buying event insurance or signing a fixed-price vendor contract with penalties. ACCEPT means the risk is tiny (score 2) or too costly to fight, so you either do nothing (Passive) or set aside a Contingency Reserve (Active).",
              caption: "Transfer shifts the bill (insurance/fixed contract); Accept sets a fallback fund.",
              keyIdea:
                "Transfer does NOT erase the problem—it shifts who pays when the problem hits.",
              whatChanged: [
                "Transferred hardware shipping risk via insured fixed-price freight",
                "Actively accepted minor currency swings using a $2k Contingency Reserve",
              ],
              notice:
                "Keep a Fallback Plan ready in case your Mitigation doesn't hold.",
              noteCard: {
                title: "The 4 Threat Response Strategies",
                kind: "cheatsheet",
                rows: [
                  { label: "Avoid", value: "Change plan so threat cannot occur", badge: "Eliminate" },
                  { label: "Mitigate", value: "Lower probability or impact early", badge: "Shrink" },
                  { label: "Transfer", value: "Insurance, warranty, fixed-price contract", badge: "Shift Cost" },
                  { label: "Accept", value: "Watch passively OR hold reserve fund", badge: "Own It" },
                ],
              },
              code: `const transfer = { contract: "Fixed-price SLA + penalty", insured: true };
const acceptActive = { reserveUsd: 2000, fallback: "Use local backup" };`,
              activeLines: [1, 2],
              packet: "Transfer (Insure) · Accept",
              telemetry: [
                tm("Transfer", "Insured", "ok"),
                tm("Reserve", "$2,000", "ok"),
                tm("Fallback", "Ready", "ok"),
              ],
              stages: [
                st("trans", "TRANSFER", "Insured fixed contract", "active", "Shift Risk"),
                st("acc_a", "Active ACCEPT", "Hold $2k reserve fund", "done", "Reserve"),
                st("acc_p", "Passive ACCEPT", "Tiny risk, watch only", "done", "Low Cost"),
                st("opp", "Bonus: Exploit", "Capture good surprises", "idle"),
              ],
              inspect: [
                kv("transfer_examples", "Insurance, warranties, fixed bids", true),
                kv("active_accept", "Contingency reserve + fallback"),
                kv("passive_accept", "Document and monitor only"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Positive Risks (Opportunities): Exploit, Share, Enhance",
              explanation:
                "Not every uncertainty is a threat! If a partner might finish their API 2 weeks early, that's an Opportunity. You can EXPLOIT it (assign your best engineer so it definitely happens), ENHANCE it, or SHARE it with a partner.",
              caption: "Manage positive surprises with the same discipline as threats.",
              keyIdea:
                "Good PMs actively hunt for upside opportunities—not only downsides.",
              whatChanged: [
                "Logged early-finish upside in the Risk Register",
                "Assigned senior tester early to Exploit a 1-week early launch window",
              ],
              notice:
                "Exploit is the positive twin of Avoid (make it 100% happen); Enhance is the positive twin of Mitigate.",
              code: `const opportunity = {
  event: "Partner API finishes 2w early",
  strategy: "Exploit -> pre-book QA slot to launch early!",
};`,
              activeLines: [1, 2, 3, 4],
              packet: "Exploit Upside Opportunity",
              telemetry: [
                tm("Upside", "+2 Weeks", "ok"),
                tm("Strategy", "Exploit", "ok"),
                tm("Launch", "Earlier!", "ok"),
              ],
              stages: [
                st("opp", "Early Partner API", "Positive surprise!", "done", "+2w Upside"),
                st("exploit", "EXPLOIT", "Pre-book QA so we ship early", "active", "Lock Gain"),
                st("ship", "Early Value", "Users get features sooner", "idle", "Bonus"),
              ],
              inspect: [
                kv("positive_risk", "Opportunity", true),
                kv("exploit", "Ensure the good thing definitely happens"),
                kv("enhance", "Increase odds or upside size"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Secondary Risks Created by Your Fix",
              explanation:
                "Every risk fix can create a brand-new 'Secondary Risk'. Buying a backup diesel generator solves power outages—but now you have a new risk of forgetting to refill fuel! Always check what new risk your response introduces.",
              caption: "Check for Secondary Risks before signing off on any mitigation.",
              keyIdea:
                "Transferring work to a cheap vendor solves staffing risk, yet creates vendor-quality risk.",
              whatChanged: [
                "Spotted secondary risk created by outsourcing QA",
                "Added sample spot-checks to guard outsourced quality",
              ],
              notice:
                "Never assume 'Transfer' means you can stop paying attention.",
              code: `// Primary fix: Outsource peak load testing
// Secondary risk: External vendor misses domain edge cases!
addSpotCheckReview(vendorReport);`,
              activeLines: [1, 2, 3],
              packet: "Check Secondary Risk",
              telemetry: [
                tm("Primary Risk", "Solved", "ok"),
                tm("Secondary", "Detected", "warn"),
                tm("Spot Check", "Added", "ok"),
              ],
              stages: [
                st("fix", "Outsource Fix", "Solves staffing crunch", "done"),
                st("sec", "Secondary Risk", "Vendor misses edge case", "error", "New Risk!"),
                st("guard", "Spot Check Gate", "Internal lead reviews 20%", "active", "Covered"),
              ],
              inspect: [
                kv("concept", "Secondary Risk", true),
                kv("example", "Outsourcing adds quality risk"),
                kv("guard", "20% internal spot-check"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-13-quality-management",
          4,
          "Quality Planning, Audits & Prevention",
          "python",
          `prevention_cost = 1200   # Checklists, design reviews, unit tests
failure_cost = 18000     # Production outage, refunds, emergency patch
print(f"Prevention saves {failure_cost - prevention_cost} USD vs fixing after launch!")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Quality vs Grade (Sturdy Bike vs Luxury Sports Car)",
              explanation:
                "Beginners confuse Quality with luxury! Grade is feature richness (a 10-speed carbon racing bike vs a simple 1-speed commuter). Quality is whether it meets its promise reliably. A simple 1-speed bike with zero broken welds is HIGH Quality, Low Grade!",
              caption: "Low Grade can still be High Quality—never deliver buggy 'luxury' features.",
              keyIdea:
                "Low Quality is never acceptable; Low Grade (fewer features for a lower budget) is a valid product choice.",
              whatChanged: [
                "Separated must-have Quality (zero checkout crashes) from Grade (extra themes)",
                "Aligned team to ship a rock-solid simple v1 before fancy v2 extras",
              ],
              notice:
                "Always build High Quality first—even on a minimal MVP.",
              code: `mvp_checkout = {
  "grade": "Basic (card + email receipt only)",
  "quality": "High (99.99% reliable, zero double-charges)",
}`,
              activeLines: [1, 2, 3, 4],
              packet: "High Quality · Focused Grade",
              telemetry: [
                tm("Quality", "99.99%", "ok"),
                tm("Grade", "Focused MVP", "ok"),
                tm("Defects", "Zero", "ok"),
              ],
              stages: [
                st("grade", "Grade Choice", "Simple, focused features", "done", "MVP"),
                st("qual", "Quality Bar", "Zero crashes or bugs", "active", "Non-Negot."),
                st("ship", "Trusted Launch", "Customers love reliability", "idle"),
              ],
              inspect: [
                kv("quality", "Meets requirements reliably", true),
                kv("grade", "Feature count / richness tier"),
                kv("rule", "Never trade away Quality"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Prevention Over Inspection (Cost of Quality)",
              explanation:
                "Fixing a typo in a blueprint takes $10. Fixing that same mistake after concrete is poured costs $10,000! Cost of Quality teaches us to invest in Prevention (clear specs, peer reviews, automated tests) rather than catching fires after launch.",
              caption: "Prevention costs pennies; post-launch failure costs dollars and trust.",
              keyIdea:
                "You cannot 'inspect quality into' a sloppy product at the end—build quality in from step 1.",
              whatChanged: [
                "Shifted budget toward early design reviews and automated checks",
                "Cut expensive emergency post-launch hotfixes by 80%",
              ],
              notice:
                "Internal failure (caught before launch) is always vastly cheaper than External failure (customer finds it).",
              noteCard: {
                title: "Cost of Quality Breakdown",
                kind: "bars",
                rows: [
                  { label: "Prevention (Specs, Training)", value: "$1.2k · Cheapest", pct: 15, badge: "Best" },
                  { label: "Appraisal (QA, Testing)", value: "$3.0k · Good", pct: 32, badge: "Catch" },
                  { label: "External Failure (Outages)", value: "$18.0k · Painful", pct: 95, badge: "Avoid" },
                ],
              },
              code: `cost_of_conformance = prevention(1200) + appraisal(3000)
cost_of_failure = rework(7000) + refunds(11000)
# Conformance ($4.2k) << Failure ($18k)!`,
              activeLines: [1, 2, 3],
              packet: "Prevention Beats Repair",
              telemetry: [
                tm("Prevention", "$1,200", "ok"),
                tm("Failure Cost", "$18,000", "bad"),
                tm("ROI", "4.3x Saved", "ok"),
              ],
              stages: [
                st("prev", "1. Prevention", "Clear specs & reviews", "active", "$1.2k"),
                st("app", "2. Appraisal", "QA checks before ship", "done", "$3.0k"),
                st("fail", "3. Failure Avoided", "No outage or refunds", "done", "$18k Saved"),
              ],
              inspect: [
                kv("cheapest_stage", "Prevention (design & standards)", true),
                kv("costliest_stage", "External failure in production"),
                kv("net_savings", "$13,800"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Quality Assurance (Process) vs Quality Control (Product)",
              explanation:
                "Quality Assurance (QA) audits the PROCESS ('Are we following our code review checklist on every feature?'). Quality Control (QC) inspects the PRODUCT ('Does this checkout page calculate tax right?'). You need both!",
              caption: "QA checks the recipe & kitchen habits; QC tastes the final soup.",
              keyIdea:
                "QA = process audit during work; QC = product inspection on deliverables.",
              whatChanged: [
                "Ran QA process audit on review checklists",
                "Executed QC test suite on finished build before sign-off",
              ],
              notice:
                "If QC keeps finding bugs, use QA to improve the process that created those bugs!",
              code: `qa_audit = check_process("Every PR had 1 peer review?")
qc_test  = check_product("Checkout totals match invoice?")`,
              activeLines: [1, 2],
              packet: "QA (Process) + QC (Product)",
              telemetry: [
                tm("QA Audit", "Passed", "ok"),
                tm("QC Tests", "48/48 Pass", "ok"),
                tm("Defects", "0 Escaped", "ok"),
              ],
              stages: [
                st("plan", "Quality Plan", "Define metrics & targets", "done"),
                st("qa", "QA: Process Audit", "Are standards followed?", "active", "Process"),
                st("qc", "QC: Product Check", "Inspect final output", "active", "Product"),
                st("accept", "Client Accepts", "Verified high quality", "idle"),
              ],
              inspect: [
                kv("QA_focus", "Process (prevent defects)", true),
                kv("QC_focus", "Deliverable (detect defects)", true),
                kv("feedback_loop", "QC defects feed QA improvements"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Skipping QA to 'Make the Deadline'",
              explanation:
                "When a project runs 3 days late, panicking managers often slash testing time to hit the calendar date. Customers immediately hit broken forms, support lines flood, and the team spends 3 weeks cleaning up the mess.",
              caption: "Cutting testing doesn't save time—it moves work to stressful emergency patches.",
              keyIdea:
                "Protect Quality gates at launch; if time is short, trim non-essential Grade (features) instead.",
              whatChanged: [
                "Refused request to skip regression testing before launch",
                "Cut 1 minor cosmetic feature instead so full QA completed on time",
              ],
              notice:
                "Users forgive a missing bonus button; they never forgive losing their data or money.",
              code: `# Wrong: ship_without_qa() -> 3 weeks of emergency hotfixes
# Right: drop_nice_to_have_banner() -> full QA passes on time!`,
              activeLines: [1, 2],
              packet: "Protect QA Gate!",
              telemetry: [
                tm("QA Cut?", "Refused", "ok"),
                tm("Scope Trim", "1 Bonus Item", "ok"),
                tm("Launch Health", "99.9%", "ok"),
              ],
              stages: [
                st("rush", "Skip QA Request", "Would ship broken payments", "error", "Rejected"),
                st("trim", "Trim Grade Instead", "Defer cosmetic banner", "active", "Smart Swap"),
                st("clean", "Full QC Passes", "Safe, calm launch day", "done", "Verified"),
              ],
              inspect: [
                kv("rule", "Trim Grade, never Quality", true),
                kv("protected_gate", "Full regression + smoke check"),
                kv("launch_outcome", "Zero P1 incidents"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "Stakeholders, Change & Closure",
      lessons: [
        makePmLesson(
          "pm-14-stakeholder-map",
          5,
          "Stakeholder Mapping (Power vs Interest)",
          "typescript",
          `type Quadrant = "Manage Closely" | "Keep Satisfied" | "Keep Informed" | "Monitor";
function mapStakeholder(power: number, interest: number): Quadrant {
  if (power >= 4 && interest >= 4) return "Manage Closely";
  if (power >= 4) return "Keep Satisfied";
  if (interest >= 4) return "Keep Informed";
  return "Monitor";
}
console.log(mapStakeholder(5, 2)); // Keep Satisfied`,
          [
            {
              tag: "CONCEPT",
              title: "1. Who Is a Stakeholder? (Anyone Affected by Your Project)",
              explanation:
                "A stakeholder isn't just your boss or the client! It is anyone who affects OR is affected by your project—end users, customer support, legal, finance, and even warehouse staff. Missing a silent stakeholder in Week 1 creates a surprise blocker in Week 10.",
              caption: "Stakeholder = anyone who can help, block, or feel the impact of your work.",
              keyIdea:
                "Identify stakeholders early across every impacted group—especially quiet operational teams.",
              whatChanged: [
                "Brainstormed full stakeholder list beyond just the Sponsor",
                "Discovered Support & Legal teams needed early launch prep",
              ],
              notice:
                "Ask every stakeholder: 'Who else cares about or touches this process?' to catch hidden voices.",
              code: `const stakeholders = [
  "VP Commerce (Sponsor)",
  "Checkout Engineers",
  "Customer Support Lead",
  "Legal Compliance Reviewer",
];`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "All Impacted Groups Listed",
              telemetry: [
                tm("Identified", "12 Groups", "ok"),
                tm("Hidden Ops", "Found!", "ok"),
                tm("Coverage", "End-to-End", "ok"),
              ],
              stages: [
                st("exec", "Sponsor / Execs", "Funds & sets priority", "done"),
                st("team", "Build Team", "Designs & ships work", "active"),
                st("ops", "Support & Legal", "Often missed early!", "active", "Include!"),
                st("users", "End Customers", "Use the final product", "idle"),
              ],
              inspect: [
                kv("definition", "Anyone impacting or impacted", true),
                kv("often_missed", "Support, Legal, Security, End Users"),
                kv("artifact", "Stakeholder Register"),
              ],
            },
            {
              tag: "STATE",
              title: "2. The Power vs Interest 2×2 Grid",
              explanation:
                "You cannot give 12 people daily 1-on-1s. Plot each person by Power (ability to approve, fund, or block) and Interest (how much they care day-to-day). This creates four smart strategies so you spend energy where it matters most.",
              caption: "Match your communication effort to each stakeholder's Power and Interest.",
              keyIdea:
                "High Power + High Interest = Manage Closely; High Power + Low Interest = Keep Satisfied (short exec summaries).",
              whatChanged: [
                "Scored stakeholders on Power (1–5) and Interest (1–5)",
                "Sorted everyone into the 4 engagement quadrants",
              ],
              notice:
                "High Interest + Low Power stakeholders (like Support reps) are huge allies—Keep Informed with early previews!",
              noteCard: {
                title: "Power / Interest Grid Strategies",
                kind: "cheatsheet",
                rows: [
                  { label: "High Power · High Interest", value: "Co-create & weekly 1:1s", badge: "Manage Closely" },
                  { label: "High Power · Low Interest", value: "Brief monthly exec snapshot", badge: "Keep Satisfied" },
                  { label: "Low Power · High Interest", value: "Newsletter & early demos", badge: "Keep Informed" },
                  { label: "Low Power · Low Interest", value: "Light release notes only", badge: "Monitor" },
                ],
              },
              code: `const vpFinance = mapStakeholder(5, 2); // High Power, Low Interest -> Keep Satisfied
const productLead = mapStakeholder(5, 5); // Manage Closely!`,
              activeLines: [1, 2],
              packet: "4 Quadrants Mapped",
              telemetry: [
                tm("Manage Close", "2 Key", "ok"),
                tm("Keep Satisfy", "2 Execs", "ok"),
                tm("Keep Inform", "5 Teams", "ok"),
              ],
              stages: [
                st("mc", "Manage Closely", "High Power + High Int", "active", "Weekly 1:1"),
                st("ks", "Keep Satisfied", "High Power + Low Int", "done", "Brief Exec"),
                st("ki", "Keep Informed", "Low Power + High Int", "done", "Demos/Notes"),
                st("mon", "Monitor", "Low Power + Low Int", "idle", "Minimal"),
              ],
              inspect: [
                kv("top_priority", "Manage Closely (Sponsor, Lead)", true),
                kv("exec_trap", "Boring High-Power/Low-Interest execs with 20-page docs"),
                kv("ally_group", "Keep Informed (Support, Ops)"),
              ],
            },
            {
              tag: "FLOW",
              title: "3. Moving Resistors to Supporters (Engagement Assessment)",
              explanation:
                "Track each key stakeholder's Current attitude (Unaware, Resistant, Neutral, Supportive, Leading) vs Desired attitude. If Legal is currently Resistant because they fear privacy fines, invite them to co-design the consent screen early!",
              caption: "Convert resistance by listening early—not by arguing on launch week.",
              keyIdea:
                "People support what they help build; early 20-minute consultations turn blockers into champions.",
              whatChanged: [
                "Mapped Current vs Desired engagement for Legal Lead",
                "Invited Legal to Design Review, shifting stance from Resistant to Supportive",
              ],
              notice:
                "Keep private engagement ratings confidential inside your PM notes—never share a 'Resistant' label publicly.",
              code: `const legal = {
  current: "Resistant",
  desired: "Supportive",
  action: "Co-review privacy screen in Week 2",
};`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Resistant → Supportive",
              telemetry: [
                tm("Before", "Resistant", "warn"),
                tm("After", "Supportive", "ok"),
                tm("Veto Risk", "Cleared", "ok"),
              ],
              stages: [
                st("res", "Resistant Stance", "Worried about privacy", "error", "Concerned"),
                st("listen", "PM Listens Early", "Invites to Wk 2 review", "active", "Co-Design"),
                st("sup", "Supportive Ally", "Signs compliance early", "done", "Aligned"),
              ],
              inspect: [
                kv("engagement_shift", "Resistant -> Supportive", true),
                kv("tactic", "Involve early before code freezes"),
                kv("confidentiality", "Private PM tool only"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Surprising an Executive at Launch",
              explanation:
                "Ignoring a High-Power stakeholder because 'they seemed busy' is deadly. If a VP hears about a big budget change or customer impact for the first time in a launch announcement, they can hit the brakes overnight.",
              caption: "No executive ever wants a surprise in front of their peers.",
              keyIdea:
                "Keep High-Power / Low-Interest stakeholders satisfied with 3-bullet monthly updates and zero surprises.",
              whatChanged: [
                "Added VP Finance to brief 3-bullet monthly digest",
                "Escalated budget variance privately 3 weeks before Board review",
              ],
              notice:
                "Follow the 'No Surprises' rule: bad news travels best fast, privately, and paired with two options.",
              code: `// Rule: Never surprise High-Power stakeholders!
sendExecBrief({ bullets: 3, redFlags: 1, options: 2 });`,
              activeLines: [1, 2],
              packet: "Zero Exec Surprises",
              telemetry: [
                tm("Brief Length", "3 Bullets", "ok"),
                tm("Surprises", "Zero", "ok"),
                tm("Trust", "High", "ok"),
              ],
              stages: [
                st("skip", "Silent Month", "VP left in the dark", "error", "Surprise!"),
                st("brief", "3-Bullet Digest", "Concise status + options", "active", "Satisfied"),
                st("trust", "Steady Backing", "Sponsor defends project", "done", "Backed"),
              ],
              inspect: [
                kv("rule", "No surprises for High-Power execs", true),
                kv("format", "3 bullets + clear options"),
                kv("result", "Fast approvals"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-15-comms-planning",
          5,
          "Clear Communication Plans & Cadences",
          "python",
          `def comm_channels(n: int) -> int:
    return n * (n - 1) // 2

for size in [4, 8, 14]:
    print(f"Team of {size}: {comm_channels(size)} communication lines")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Communication Explodes as Teams Grow: N(N-1)/2",
              explanation:
                "With 4 people, there are only 6 pairs talking (`4*3/2 = 6`). Double the team to 8 people and lines jump to 28! At 14 people, there are 91 channels! Without a structured Communication Plan, messages get lost in noisy chat threads.",
              caption: "Doubling headcount quadruples communication lines—structure saves sanity.",
              keyIdea:
                "Use the formula `N × (N - 1) / 2` to see why bigger teams need clear channels, not random chats.",
              whatChanged: [
                "Calculated 91 channels across a 14-person cross-functional launch",
                "Replaced ad-hoc DMs with one central Source-of-Truth channel",
              ],
              notice:
                "Adding more people late to a project slows it down first because everyone spends hours syncing!",
              code: `channels_4  = 4 * 3 // 2   # 6 lines
channels_8  = 8 * 7 // 2   # 28 lines
channels_14 = 14 * 13 // 2 # 91 lines!`,
              activeLines: [1, 2, 3],
              packet: "14 People = 91 Channels",
              telemetry: [
                tm("4 People", "6 Lines", "ok"),
                tm("8 People", "28 Lines", "warn"),
                tm("14 People", "91 Lines", "bad"),
              ],
              stages: [
                st("small", "4 People: 6 Lines", "Easy informal chat", "done", "6 Lines"),
                st("mid", "8 People: 28 Lines", "Needs weekly notes", "active", "28 Lines"),
                st("big", "14 People: 91 Lines", "Chaos without plan!", "error", "91 Lines"),
                st("hub", "Central Hub Plan", "Right info -> right cadence", "idle"),
              ],
              inspect: [
                kv("formula", "N * (N - 1) / 2", true),
                kv("growth_rate", "Quadratic (explodes fast)"),
                kv("solution", "Structured cadences + single source"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Matching Format to Audience (Push, Pull & Interactive)",
              explanation:
                "Great PMs use three modes intentionally: Interactive (live 15m standups for quick problem-solving), Push (weekly email/chat digest sent directly to Sponsors), and Pull (self-serve dashboard or wiki where anyone can grab specs anytime).",
              caption: "Don't call a 1-hour meeting for an update that fits in a 5-bullet Pull wiki.",
              keyIdea:
                "Interactive = solve blockers live; Push = weekly status digest; Pull = searchable specs & dashboards.",
              whatChanged: [
                "Moved pure status updates out of meetings into a Friday Push digest",
                "Hosted live decisions in short 25-minute Interactive sessions",
              ],
              notice:
                "Rule of thumb: send written context 24 hours BEFORE a decision meeting so meeting time goes to debating choices.",
              noteCard: {
                title: "The 3 Communication Modes",
                kind: "cheatsheet",
                rows: [
                  { label: "Interactive", value: "Standup, design review, retro", badge: "Live 2-Way" },
                  { label: "Push", value: "Weekly status digest, alerts", badge: "Sent Out" },
                  { label: "Pull", value: "Project wiki, dashboard, WBS", badge: "Self-Serve" },
                ],
              },
              code: `comms_plan = [
  ("Daily Standup", "Interactive", "15m · Build Team"),
  ("Weekly Digest", "Push", "Fri 3pm · Sponsor & Ops"),
  ("Project Wiki",  "Pull", "Always · Whole Org"),
]`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "Push · Pull · Interactive",
              telemetry: [
                tm("Meetings Cut", "-40%", "ok"),
                tm("Readability", "High", "ok"),
                tm("Searchable", "Wiki Hub", "ok"),
              ],
              stages: [
                st("inter", "Interactive", "15m standup unblocks team", "active", "Live Sync"),
                st("push", "Push Digest", "Fri 3pm RAG + next steps", "done", "Execs"),
                st("pull", "Pull Wiki", "Specs, WBS, risks anytime", "done", "Self-Serve"),
              ],
              inspect: [
                kv("interactive_use", "Decisions & blocker clearing", true),
                kv("push_use", "Weekly status & urgent risks"),
                kv("pull_use", "Reference docs & dashboards"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Writing Crisp RAG Status Reports (Red / Amber / Green)",
              explanation:
                "Executives scan updates in 30 seconds. Lead with a clear RAG badge (Green = on track, Amber = minor slip with recovery plan, Red = needs Sponsor help), 3 achievements, top risks, and exact asks with deadlines.",
              caption: "BLUF: Bottom Line Up Front—lead with RAG status, impact, and what you need.",
              keyIdea:
                "Never bury a Red risk in paragraph four; put it on line 1 with your recommended fix.",
              whatChanged: [
                "Rewrote 2-page essay update into a scannable 30-second RAG summary",
                "Added explicit 'Need Sponsor decision by Wed 4pm' line",
              ],
              notice:
                "Amber means 'we have a plan inside our control'; Red means 'we need help from outside the team'.",
              code: `weekly_rag = {
  "overall": "AMBER (2d vendor slip, mitigation active)",
  "done": ["Cart API passed QA", "Load test 5k RPS"],
  "ask": "Approve backup vendor key by Wed 4pm",
}`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "30-Sec BLUF RAG Update",
              telemetry: [
                tm("Scan Time", "30 Secs", "ok"),
                tm("Status", "AMBER", "warn"),
                tm("Clear Ask", "Wed 4pm", "ok"),
              ],
              stages: [
                st("rag", "Line 1: RAG Badge", "Red / Amber / Green + why", "active", "BLUF"),
                st("wins", "Done This Week", "Verified outcomes only", "done"),
                st("risks", "Top 2 Risks", "Owner + mitigation", "done"),
                st("ask", "Decision Needed", "Who decides & by when", "active", "Action"),
              ],
              inspect: [
                kv("amber_meaning", "Slipping, recovery plan active", true),
                kv("red_meaning", "Needs Sponsor decision/help", true),
                kv("green_meaning", "On scope, time, budget"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Decision Drift in Ephemeral Chat",
              explanation:
                "Making a huge architecture decision in a fast-moving chat thread and never writing it down causes 'Decision Drift'. Two weeks later, half the team follows the old spec and half follows the chat comment!",
              caption: "Chat is for discussing; the Wiki or Decision Log is for deciding.",
              keyIdea:
                "Always copy key decisions out of chat into a permanent Decision Log with date and owner.",
              whatChanged: [
                "Created a lightweight Decision Log linking chat threads to official choices",
                "Eliminated repeated 'wait, didn't we change that?' confusion",
              ],
              notice:
                "After any verbal call, post a 3-line recap ('Agreed: X. Owner: Y. Due: Z.') within 10 minutes.",
              code: `# Chat fades in hours; log it permanently:
decision_log.append({"date": "Mar 12", "choice": "Use 1-Click Token Flow", "by": "PM + Lead"})`,
              activeLines: [1, 2],
              packet: "Log Decisions Permanently",
              telemetry: [
                tm("Chat Decisions", "0 Lost", "ok"),
                tm("Decision Log", "Updated", "ok"),
                tm("Rework", "Prevented", "ok"),
              ],
              stages: [
                st("chat", "Fast Chat Thread", "Buried in 200 messages", "error", "Lost!"),
                st("recap", "3-Line Recap", "Who, what, when", "active", "Capture"),
                st("log", "Decision Log", "Permanent team truth", "done", "Locked"),
              ],
              inspect: [
                kv("antipattern", "Unrecorded chat decisions", true),
                kv("fix", "3-line recap + Decision Log"),
                kv("benefit", "New joiners stay aligned"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-16-change-control",
          5,
          "Change Requests & Impact Analysis",
          "typescript",
          `interface ChangeRequest {
  id: string;
  title: string;
  extraDays: number;
  extraCostUsd: number;
  riskNote: string;
}
function ccbDecision(cr: ChangeRequest, approve: boolean) {
  return approve
    ? \`APPROVED \${cr.id}: Update Baseline (+\${cr.extraDays}d, +$\${cr.extraCostUsd})\`
    : \`DEFERRED \${cr.id}: Keep Baseline v1.0 intact\`;
}
console.log(ccbDecision({ id: "CR-04", title: "Add Gift Note", extraDays: 3, extraCostUsd: 1800, riskNote: "Low" }, true));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Change Is Normal—Unmanaged Change Is Chaos",
              explanation:
                "Markets shift and customers learn new needs while you build. Change Control doesn't block good changes—it forces every change through a calm 4-step pipeline so nobody silently wrecks the deadline or budget.",
              caption: "Change Control is a steering wheel, not a brick wall.",
              keyIdea:
                "Anyone can suggest a change, yet NO change enters the work until its Scope, Time, and Cost impact is priced and approved.",
              whatChanged: [
                "Replaced ad-hoc 'sure, I'll squeeze that in' with a 1-minute Change Request form",
                "Separated logging an idea from approving it into the active sprint",
              ],
              notice:
                "Keep the Change Request lightweight—4 fields (What, Why, Impact, Decision) is plenty!",
              code: `const cr = {
  id: "CR-04",
  what: "Add custom gift message at checkout",
  why: "Holiday promo launches same week",
  status: "PENDING_IMPACT",
};`,
              activeLines: [1, 2, 3, 4, 5, 6],
              packet: "CR-04 Logged",
              telemetry: [
                tm("CR Queue", "1 Pending", "ok"),
                tm("Baseline", "Protected", "ok"),
                tm("Process", "4 Steps", "ok"),
              ],
              stages: [
                st("req", "1. Submit CR", "Write what & why clearly", "active", "CR-04"),
                st("imp", "2. Impact Check", "Price days, cost & risk", "idle"),
                st("ccb", "3. Board Vote", "Approve, swap, or defer", "idle"),
                st("base", "4. Update Plan", "Re-baseline if approved", "idle"),
              ],
              inspect: [
                kv("change_request", "CR-04: Gift Message", true),
                kv("work_started_yet", "No (wait for impact & vote)"),
                kv("goal", "Conscious trade-offs"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Impact Analysis Across Scope, Time, Cost & Risk",
              explanation:
                "Before anyone votes, the PM and tech lead measure the full ripple effect of CR-04: +3 days on Critical Path, +$1,800 engineering cost, plus updating 2 QA tests and the support script.",
              caption: "Never approve a change until you know its true price tag in days, dollars, and risk.",
              keyIdea:
                "Impact Analysis checks ALL constraints—time, money, quality, risk, and team workload.",
              whatChanged: [
                "Assessed Critical Path impact (+3 days) and cost (+$1,800)",
                "Identified low technical risk and 2 updated QA cases",
              ],
              notice:
                "Sometimes the smartest impact option is a swap: 'Add Gift Note (+3d) and defer Theme Picker (-3d) to keep launch date!'",
              code: `const impact = {
  scheduleDays: +3,
  costUsd: +1800,
  affectedTests: 2,
  swapOption: "Defer Theme Picker to v1.1 (0 net delay)",
};`,
              activeLines: [1, 2, 3, 4, 5],
              packet: "+3 Days · +$1,800 Assessed",
              telemetry: [
                tm("Time Hit", "+3 Days", "warn"),
                tm("Cost Hit", "+$1,800", "warn"),
                tm("Swap Idea", "0d Net!", "ok"),
              ],
              stages: [
                st("req", "1. CR-04 Logged", "Gift message request", "done"),
                st("imp", "2. Impact Analysis", "+3d / +$1.8k OR swap", "active", "Priced"),
                st("ccb", "3. CCB Review", "Present options to board", "idle"),
                st("base", "4. Re-Baseline", "Update schedule & docs", "idle"),
              ],
              inspect: [
                kv("impact_time", "+3 days (Critical Path)"),
                kv("impact_cost", "+$1,800"),
                kv("swap_option", "Defer Theme Picker -> 0 net slip", true),
              ],
            },
            {
              tag: "STATE",
              title: "3. Change Control Board (CCB) Vote & Re-Baselining",
              explanation:
                "The Change Control Board (usually Sponsor + PM + Tech Lead) reviews the Impact Analysis and picks: Approve with extra budget/time, Approve via Scope Swap, Reject, or Defer to Phase 2. If approved, you update the official Baseline and inform the team.",
              caption: "Approved changes always update the Baseline—otherwise your metrics go stale.",
              keyIdea:
                "Update WBS, schedule, budget, and Risk Register right after approval so everyone works off one truth.",
              whatChanged: [
                "CCB approved CR-04 with +3 days & +$1,800 budget",
                "Published Baseline v1.1 and updated Change Log",
              ],
              notice:
                "Pre-approve tiny low-risk swaps within a small PM tolerance (e.g., < 4 hours) so the CCB isn't slowed down by trivia.",
              code: `if (ccbApproved) {
  updateBaseline({ version: "v1.1", addDays: 3, addBudget: 1800 });
  changeLog.record("CR-04", "APPROVED");
}`,
              activeLines: [1, 2, 3, 4],
              packet: "Baseline v1.1 Published",
              telemetry: [
                tm("CCB Vote", "Approved", "ok"),
                tm("Baseline", "v1.1 Live", "ok"),
                tm("Change Log", "Updated", "ok"),
              ],
              stages: [
                st("req", "1. CR-04 Logged", "Logged cleanly", "done"),
                st("imp", "2. Impact Priced", "+3d / +$1.8k measured", "done"),
                st("ccb", "3. CCB Approved", "Sponsor signed +$1.8k", "done", "Approved"),
                st("base", "4. Baseline v1.1", "Schedule & WBS updated", "active", "v1.1"),
              ],
              inspect: [
                kv("ccb_decision", "APPROVED (+3d, +$1,800)", true),
                kv("baseline_version", "v1.1"),
                kv("audit_trail", "Recorded in Change Log"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Bypassing Change Control in Private DMs",
              explanation:
                "If a stakeholder slips a feature directly to a developer via private message ('Don't bother logging a ticket, just squeeze it in!'), your schedule breaks, QA doesn't know to test it, and nobody knows why launch slipped.",
              caption: "Unlogged side deals destroy schedule accuracy and QA coverage.",
              keyIdea:
                "Coach developers to politely reply: 'Happy to look at this—let's drop a quick CR with our PM so it gets tested and scheduled!'",
              whatChanged: [
                "Intercepted unlogged side-channel feature request",
                "Routed cleanly into CR-05 for proper sizing and QA planning",
              ],
              notice:
                "Protect your builders—make 'route through the PM' an easy shield they can lean on without awkwardness.",
              code: `// Anti-pattern: "Just squeeze this in via DM, no ticket!"
// Correct: Route through CR log so QA & budget stay real`,
              activeLines: [1, 2],
              packet: "Block Side-Channel Adds",
              telemetry: [
                tm("DM Bypass", "Blocked", "ok"),
                tm("QA Blindspot", "Avoided", "ok"),
                tm("Control", "Intact", "ok"),
              ],
              stages: [
                st("dm", "Private DM Ask", "Skips PM & QA", "error", "Bypass!"),
                st("shield", "Dev Deflects", "Routes to CR queue", "active", "Protected"),
                st("cr", "Proper CR-05", "Sized, tested & tracked", "done", "Safe"),
              ],
              inspect: [
                kv("risk", "Side-channel scope bypass", true),
                kv("shield_phrase", "Let's log a quick CR so QA covers it"),
                kv("outcome", "Zero surprise bugs"),
              ],
            },
          ]
        ),

        makePmLesson(
          "pm-17-closing-project",
          5,
          "Closing Cleanly, Handover & Retrospectives",
          "python",
          `closure_checklist = {
    "customer_signoff": True,
    "ops_runbook_handed_over": True,
    "invoices_and_contracts_closed": True,
    "retrospective_lessons_archived": True,
    "team_celebrated_and_released": True,
}
print("Ready to close?", all(closure_checklist.values()))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Closing Matters (Finishing the Last 5%)",
              explanation:
                "Many teams build 95% of a project, launch it, and sprint away to the next shiny thing—leaving messy open contracts, confused support staff, and unshared lessons. Formal Closure verifies acceptance, hands off support cleanly, and celebrates the win.",
              caption: "Launching is not closing—formal acceptance and clean handover finish the job.",
              keyIdea:
                "A project is only truly closed when the customer signs acceptance and daily ops owns maintenance.",
              whatChanged: [
                "Verified all 6 WBS deliverables against original Acceptance Criteria",
                "Scheduled formal sign-off and operations handover session",
              ],
              notice:
                "Even if a project is CANCELED early, you still run Closure to archive work, settle bills, and capture lessons!",
              code: `closure_gates = [
  "1. Verify deliverables & get sign-off",
  "2. Hand over runbooks to Ops/Support",
  "3. Close contracts & final budget",
  "4. Run Retro & celebrate team!",
]`,
              activeLines: [1, 2, 3, 4],
              packet: "Formal Project Closure",
              telemetry: [
                tm("Deliverables", "6/6 Met", "ok"),
                tm("Acceptance", "Signed", "ok"),
                tm("Zombie Risk", "Zero", "ok"),
              ],
              stages: [
                st("verify", "1. Client Sign-Off", "Acceptance criteria met", "active", "Signing"),
                st("ops", "2. Ops Handover", "Runbooks & support docs", "idle"),
                st("fin", "3. Close Accounts", "Settle final invoices", "idle"),
                st("retro", "4. Retro & Archive", "Lessons + celebration", "idle"),
              ],
              inspect: [
                kv("closure_trigger", "Delivery OR early cancellation", true),
                kv("signoff_owner", "Sponsor / Customer"),
                kv("key_risk", "Abandoning last 5% documentation"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Operations Handover & Administrative Closure",
              explanation:
                "Before your project team disbands, transfer knowledge to the permanent Operations and Support teams: monitoring alerts, passwords in the vault, troubleshooting guides, and vendor contacts. Settle final vendor invoices so finance closes the cost code.",
              caption: "Hand over keys, runbooks, and vendor contacts before disbanding.",
              keyIdea:
                "Smooth handover turns a temporary project output into reliable long-term business value.",
              whatChanged: [
                "Transferred support runbook, alerts, and admin access to Ops",
                "Closed 2 vendor contracts and froze project billing codes",
              ],
              notice:
                "Never leave personal laptops or personal emails as owners of production alerts—transfer everything to team aliases!",
              code: `handover = {
  "runbook_url": "wiki/checkout-ops",
  "oncall_team": "Platform Support",
  "vendor_contracts": "Closed & Settled",
}`,
              activeLines: [1, 2, 3, 4],
              packet: "Ops Handover Complete",
              telemetry: [
                tm("Runbooks", "Transferred", "ok"),
                tm("Contracts", "Settled", "ok"),
                tm("Billing Code", "Closed", "ok"),
              ],
              stages: [
                st("verify", "1. Client Sign-Off", "Formal acceptance done", "done"),
                st("ops", "2. Ops Handover", "Support trained & armed", "active", "Handover"),
                st("fin", "3. Close Accounts", "Final invoices paid", "active", "Settled"),
                st("retro", "4. Retro & Archive", "Up next", "idle"),
              ],
              inspect: [
                kv("ops_readiness", "Runbook + shadow week done", true),
                kv("admin_closure", "Contracts & POs closed"),
                kv("budget_final", "Final variance logged"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Blameless Retrospectives & Lessons Learned",
              explanation:
                "Gather the team while memories are fresh and ask three simple questions: What went well? What tripped us up? What concrete habit will we change next time? Keep it blameless—fix broken systems, don't roast individuals.",
              caption: "Retrospectives turn painful surprises into reusable playbooks for future teams.",
              keyIdea:
                "A Lesson Learned only counts if it changes a checklist, template, or habit for the next project.",
              whatChanged: [
                "Captured 3 wins and 2 concrete process fixes in Lessons Learned archive",
                "Updated company Charter template to mandate Legal review in Week 1",
              ],
              notice:
                "Don't forget to genuinely celebrate wins and thank teammates publicly before releasing them!",
              noteCard: {
                title: "Clean Closure & Retro Checklist",
                kind: "cheatsheet",
                rows: [
                  { label: "Acceptance", value: "Written Sponsor/Client sign-off", badge: "1. Verify" },
                  { label: "Handover", value: "Ops trained + alerts transferred", badge: "2. Ops" },
                  { label: "Contracts", value: "Vendor POs closed & archived", badge: "3. Finance" },
                  { label: "Retro", value: "Blameless lessons + team recognition", badge: "4. Learn" },
                ],
              },
              code: `retro = {
  "went_well": ["PERT estimates within 4%"],
  "improve": ["Invite Legal in Week 1, not Week 7"],
  "action_owner": "PM Template updated",
}`,
              activeLines: [1, 2, 3, 4],
              packet: "Lessons Archived · Team Celebrated",
              telemetry: [
                tm("Action Items", "2 Assigned", "ok"),
                tm("Archive", "Searchable", "ok"),
                tm("Team Morale", "High", "ok"),
              ],
              stages: [
                st("verify", "1. Signed Off", "Customer delighted", "done"),
                st("ops", "2. Ops Owns It", "Smooth daily support", "done"),
                st("fin", "3. Books Closed", "Final cost recorded", "done"),
                st("retro", "4. Retro & Cheers", "Playbook upgraded!", "active", "Hero Finish"),
              ],
              inspect: [
                kv("retro_rule", "Blameless systems thinking", true),
                kv("template_upgrade", "Legal moved to Week 1"),
                kv("project_state", "OFFICIALLY CLOSED"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: The Never-Ending 'Zombie Project'",
              explanation:
                "When a team skips formal closure, stakeholders keep emailing small tweaks under the old budget code for months. The PM stays trapped supporting an unstaffed zombie project while trying to start the next one.",
              caption: "Without a hard finish line, projects turn into endless unpaid support.",
              keyIdea:
                "Hold a crisp Close meeting, lock the old budget code, and route post-launch ideas into a new backlog.",
              whatChanged: [
                "Closed old project billing code after 14-day hypercare window",
                "Routed post-launch feature asks into the v1.1 product backlog",
              ],
              notice:
                "Define a fixed 1–2 week 'Hypercare' warranty window at launch so handover has a clean end date.",
              code: `if days_since_launch > 14 and ops_trained:
    freeze_project_code()
    route_new_asks_to("v1.1 Backlog")`,
              activeLines: [1, 2, 3],
              packet: "No Zombie Projects",
              telemetry: [
                tm("Hypercare", "14d Fixed", "ok"),
                tm("Old Code", "Frozen", "ok"),
                tm("New Asks", "v1.1 Queue", "ok"),
              ],
              stages: [
                st("zombie", "Endless Tweaks", "No formal sign-off", "error", "Zombie!"),
                st("hyper", "14-Day Hypercare", "Clear transition window", "active", "Bounded"),
                st("closed", "Clean Close", "Team freed for next goal", "done", "Done!"),
              ],
              inspect: [
                kv("antipattern", "Zombie project after launch", true),
                kv("cure", "Fixed hypercare + formal sign-off"),
                kv("team_freed", "true"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
