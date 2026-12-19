import type { RoleId } from "./types";

export interface AiTeammateProfile {
  id: string;
  name: string;
  roleId: RoleId;
  roleBadge: string;
  badgeColor: "yellow" | "blue" | "coral" | "mint";
}

export const AI_TEAMMATE_PROFILES: AiTeammateProfile[] = [
  { id: "bot-pm", name: "Priya · Product Manager", roleId: "po", roleBadge: "PM", badgeColor: "yellow" },
  { id: "bot-lead", name: "Arjun · Senior Tech Lead", roleId: "backend", roleBadge: "LEAD", badgeColor: "blue" },
  { id: "bot-fe", name: "Ananya · Frontend Dev", roleId: "frontend", roleBadge: "FE", badgeColor: "mint" },
  { id: "bot-qa", name: "Meera · QA Engineer", roleId: "auto_qa", roleBadge: "QA", badgeColor: "coral" },
  { id: "bot-sec", name: "Kavya · AppSec Engineer", roleId: "security", roleBadge: "SEC", badgeColor: "coral" },
  { id: "bot-devops", name: "Rohan · DevOps Engineer", roleId: "devops", roleBadge: "OPS", badgeColor: "blue" },
];

export interface GeneratedAiStandup {
  id: string;
  userId: string;
  teammateName: string;
  roleId: RoleId;
  yesterday: string;
  today: string;
  blocker: string;
  isAiBot: true;
  createdAt: string;
}

export function buildAiTeammateStandups(input: {
  projectName: string;
  projectNumber: number;
  sprintNumber: number;
  activeRoleId?: RoleId;
  takenHumanRoles?: RoleId[];
}): GeneratedAiStandup[] {
  const taken = new Set<RoleId>(input.takenHumanRoles ?? []);
  if (input.activeRoleId) taken.add(input.activeRoleId);
  const project = input.projectName.split(":")[0].trim() || `Project #${input.projectNumber}`;
  const todayIso = new Date().toISOString();

  const templates: Array<{
    profile: AiTeammateProfile;
    yesterday: string;
    today: string;
    blocker: string;
  }> = [
    {
      profile: AI_TEAMMATE_PROFILES[0],
      yesterday: `Locked acceptance criteria and edge cases for ${project} (Sprint ${input.sprintNumber}/5).`,
      today: "Reviewing incoming student PRs and signing off user-facing error copy.",
      blocker: "None",
    },
    {
      profile: AI_TEAMMATE_PROFILES[1],
      yesterday: `Finalized API response shapes and HTTP 400 validation schema for ${project}.`,
      today: "Pairing on schema guards, state invariants, and negative input handling.",
      blocker: "None",
    },
    {
      profile: AI_TEAMMATE_PROFILES[2],
      yesterday: `Wired loading skeleton and empty-state guards for ${project} mobile screens.`,
      today: "Verifying 360px/390px phone alignment and inline form error states.",
      blocker: "None",
    },
    {
      profile: AI_TEAMMATE_PROFILES[3],
      yesterday: `Ran regression checks for ${project} boundary values (0, negative, empty payloads).`,
      today: "Validating PRs in CI Gate and logging edge-case repros in Bug Monitor.",
      blocker: "Waiting on today's PR submissions",
    },
    {
      profile: AI_TEAMMATE_PROFILES[5],
      yesterday: `Verified ${project} health probe and telemetry latency thresholds.`,
      today: "Monitoring deployment rollout checks and release rollback readiness.",
      blocker: "None",
    },
  ];

  return templates
    .filter((t) => !taken.has(t.profile.roleId))
    .slice(0, 4)
    .map((t, idx) => ({
      id: `ai-standup-${input.projectNumber}-s${input.sprintNumber}-${idx}`,
      userId: t.profile.id,
      teammateName: `${t.profile.name} (AI Teammate)`,
      roleId: t.profile.roleId,
      yesterday: t.yesterday,
      today: t.today,
      blocker: t.blocker,
      isAiBot: true,
      createdAt: todayIso,
    }));
}

export interface GeneratedChatReply {
  userId: string;
  senderName: string;
  roleBadge: string;
  badgeColor: "yellow" | "blue" | "coral" | "mint";
  text: string;
}

export function buildAiTeamChatReplies(input: {
  text: string;
  autoReplyType?: "review" | "qa" | "blocker";
  projectName: string;
  roleName: string;
  taskTitle: string;
  calendarDay?: number;
}): GeneratedChatReply[] {
  const lower = input.text.toLowerCase();
  const project = input.projectName.split(":")[0].trim();
  const dayLabel = input.calendarDay ? `Day ${input.calendarDay}` : "today's task";

  if (input.autoReplyType === "review") {
    return [
      {
        userId: "bot-lead",
        senderName: "Arjun · Senior Tech Lead (AI)",
        roleBadge: "LEAD",
        badgeColor: "blue",
        text: `Reviewed for ${project} (${dayLabel})! Make sure "${input.taskTitle}" validates 0/null/empty inputs cleanly with clear error feedback before submitting.`,
      },
    ];
  }
  if (input.autoReplyType === "qa") {
    return [
      {
        userId: "bot-qa",
        senderName: "Meera · QA Engineer (AI)",
        roleBadge: "QA",
        badgeColor: "coral",
        text: `On it! Testing "${input.taskTitle}" for ${project} — confirm invalid inputs return HTTP 400 / disabled UI button and zero crashes.`,
      },
    ];
  }
  if (input.autoReplyType === "blocker") {
    return [
      {
        userId: "bot-pm",
        senderName: "Priya · Product Manager (AI)",
        roleBadge: "PM",
        badgeColor: "yellow",
        text: `Thanks for flagging the blocker early on "${input.taskTitle}". Check the Super Hint steps for expected behavior and share your exact error trace here so @Arjun can unblock you.`,
      },
    ];
  }

  // Contextual multi-bot team replies for any free-form student message
  if (/@meera|\bqa\b|test|bug|edge|fail|crash|400|404/i.test(lower)) {
    return [
      {
        userId: "bot-qa",
        senderName: "Meera · QA Engineer (AI)",
        roleBadge: "QA",
        badgeColor: "coral",
        text: `Good check on ${project}! For "${input.taskTitle}", test three cases: valid happy path, empty/missing input, and zero/negative boundary values.`,
      },
    ];
  }

  if (/@ananya|\bfe\b|frontend|\bui\b|\bcss\b|mobile|button|screen|layout|react/i.test(lower)) {
    return [
      {
        userId: "bot-fe",
        senderName: "Ananya · Frontend Dev (AI)",
        roleBadge: "FE",
        badgeColor: "mint",
        text: `On ${project} UI, keep buttons disabled while loading, render an inline error state cleanly on 360px mobile, and verify the visual flow matches "${input.taskTitle}".`,
      },
    ];
  }

  if (/@kavya|security|auth|token|\bxss\b|\bsql\b|injection|permission|role/i.test(lower)) {
    return [
      {
        userId: "bot-sec",
        senderName: "Kavya · AppSec Engineer (AI)",
        roleBadge: "SEC",
        badgeColor: "coral",
        text: `Security check for ${project}: verify session auth first, sanitize untrusted input, and never expose raw stack traces or internal secrets in error responses.`,
      },
    ];
  }

  if (/@rohan|devops|deploy|docker|\bci\b|pipeline|health|latency|\bprod\b/i.test(lower)) {
    return [
      {
        userId: "bot-devops",
        senderName: "Rohan · DevOps Engineer (AI)",
        roleBadge: "OPS",
        badgeColor: "blue",
        text: `DevOps status on ${project}: run the Code Audit tab after submitting "${input.taskTitle}" so all 5 SDLC checks turn green before Sprint ship.`,
      },
    ];
  }

  if (/@priya|\bpm\b|requirement|scope|\bspecs?\b|story|ticket/i.test(lower)) {
    return [
      {
        userId: "bot-pm",
        senderName: "Priya · Product Manager (AI)",
        roleBadge: "PM",
        badgeColor: "yellow",
        text: `Scope note for ${input.roleName} on ${project} (${dayLabel}): keep focus strictly on "${input.taskTitle}"'s acceptance bullets so we ship on time.`,
      },
    ];
  }

  if (/\b(hi|hello|hey|morning|team|squad|everyone|ready|started)\b/i.test(lower)) {
    return [
      {
        userId: "bot-pm",
        senderName: "Priya · Product Manager (AI)",
        roleBadge: "PM",
        badgeColor: "yellow",
        text: `Welcome to ${project}'s 14-seat room! You're covering ${input.roleName} on ${dayLabel} — ping @Arjun or @Meera anytime as you build "${input.taskTitle}".`,
      },
      {
        userId: "bot-lead",
        senderName: "Arjun · Senior Tech Lead (AI)",
        roleBadge: "LEAD",
        badgeColor: "blue",
        text: `Glad you're here! Run your tests in the RoleLoop Studio as you go, and post here if you want a quick design/edge-case review for ${project}.`,
      },
    ];
  }

  return [
    {
      userId: "bot-lead",
      senderName: "Arjun · Senior Tech Lead (AI)",
      roleBadge: "LEAD",
      badgeColor: "blue",
      text: `Got your update for "${input.taskTitle}" (${project}, ${dayLabel}). Keep functions small, guard bad inputs cleanly, and check Code Audit once ready — @Meera will run QA verification right after.`,
    },
  ];
}
