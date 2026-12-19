import type {
  GroupMembership,
  RoleAvailability,
  RoleDefinition,
  RoleId,
} from "./types";

/**
 * Canonical catalog of the 14 IT MNC company roles (Idea -> Delivery).
 * 1:1 matching: number of roles (14) = number of teammates per squad (14).
 */
export const ROLE_CATALOG: Record<RoleId, RoleDefinition> = {
  ba: {
    id: "ba",
    name: "Business Analyst",
    shortLabel: "BA",
    description: "Translates client ideas into BRDs, business rules, and user flows.",
    deliverableType: "BRD & Business Rules",
    color: "orange",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  po: {
    id: "po",
    name: "Product Owner",
    shortLabel: "PO",
    description: "Owns user stories, acceptance criteria, and sprint priority.",
    deliverableType: "User Story & Acceptance Criteria",
    color: "yellow",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  ui_ux: {
    id: "ui_ux",
    name: "UI/UX Designer",
    shortLabel: "UI/UX",
    description: "Designs wireframes, mobile layouts, and empty/error states.",
    deliverableType: "Wireframe & UX Spec",
    color: "pink",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  designer: {
    id: "designer",
    name: "Solution Designer",
    shortLabel: "DESIGN",
    description: "Publishes API contracts, system architecture, and flow specs.",
    deliverableType: "API Contract & Architecture Spec",
    color: "lavender",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  scrum_master: {
    id: "scrum_master",
    name: "Scrum Master",
    shortLabel: "SCRUM",
    description: "Runs sprint board, unblocks stalled tasks, and closes sprints.",
    deliverableType: "Sprint Health & Retro Summary",
    color: "orange",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  frontend: {
    id: "frontend",
    name: "Frontend Developer",
    shortLabel: "FE DEV",
    description: "Builds UI components, connects APIs, and opens GitHub PRs.",
    deliverableType: "GitHub PR + Peer Review + Build CI",
    color: "blue",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  backend: {
    id: "backend",
    name: "Backend Developer",
    shortLabel: "BE DEV",
    description: "Implements API routes, business logic, and unit/API tests via PR.",
    deliverableType: "GitHub PR + Peer Review + API CI",
    color: "mint",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  data_eng: {
    id: "data_eng",
    name: "Database / Data Engineer",
    shortLabel: "DATA ENG",
    description: "Designs DB migrations, indexes, and analytics/reporting queries.",
    deliverableType: "Schema Migration & Query Plan",
    color: "cyan",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  security: {
    id: "security",
    name: "Security / AppSec Engineer",
    shortLabel: "APPSEC",
    description: "Audits OWASP Top 10, auth guards, PII masking, and rate limits.",
    deliverableType: "Security Audit & Vulnerability Check",
    color: "coral",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  manual_qa: {
    id: "manual_qa",
    name: "Manual Tester",
    shortLabel: "MANUAL QA",
    description: "Executes edge-case scenarios and logs reproducible bug tickets.",
    deliverableType: "Test Execution & Bug Reports",
    color: "coral",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  auto_qa: {
    id: "auto_qa",
    name: "Automation Tester",
    shortLabel: "AUTO QA",
    description: "Writes Playwright/API regression tests and passes CI suites.",
    deliverableType: "Automation PR + CI Report",
    color: "cyan",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  test_lead: {
    id: "test_lead",
    name: "Test Lead",
    shortLabel: "QA LEAD",
    description: "Defines sprint test strategy and signs off release readiness.",
    deliverableType: "QA Release Sign-Off",
    color: "pink",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  devops: {
    id: "devops",
    name: "DevOps / Release Engineer",
    shortLabel: "DEVOPS",
    description: "Owns CI/CD pipelines, staging builds, and rollback automation.",
    deliverableType: "CI/CD Pipeline & Staging Build",
    color: "acid",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
  prod_ops: {
    id: "prod_ops",
    name: "Production Support / SRE",
    shortLabel: "PROD SRE",
    description: "Monitors live telemetry, 5xx alerts, and resolves post-prod incidents.",
    deliverableType: "Monitoring & Incident Resolution",
    color: "acid",
    baseMaxSeats: 1,
    expandedMaxSeats: 1,
  },
};

export const ROLE_HINTS: Record<RoleId, string[]> = {
  ba: [
    "Clarify business rules, actor permissions, and edge-case calculations (e.g., tax, refunds).",
    "Document out-of-scope items so scope creep doesn't hit mid-sprint.",
  ],
  po: [
    "Write acceptance criteria as testable Given/When/Then behaviors, not vague wishes.",
    "Include at least 1 negative/edge-case criterion (e.g., empty input, 0 stock, network timeout).",
  ],
  ui_ux: [
    "Specify mobile (360px) and desktop states, plus loading, empty, and error UI states.",
    "Check contrast and button disabled states during async requests.",
  ],
  designer: [
    "Always specify HTTP status codes (200, 400, 404, 409) and exact JSON field types.",
    "Think about idempotency and how Frontend will handle loading/error states.",
  ],
  scrum_master: [
    "Check daily standups for 'waiting on...' blockers and trigger fallback if a seat is stalled.",
    "Ensure unfinished stories are carried over cleanly when closing the sprint.",
  ],
  frontend: [
    "Handle loading skeletons, empty states, and API error messages—not just the happy path.",
    "Disable submit buttons while requests are in flight to prevent double submissions.",
  ],
  backend: [
    "Validate all request inputs at the boundary and return clear 400 errors.",
    "Use integer minor units (paise/cents) for money math and idempotency keys for mutations.",
  ],
  data_eng: [
    "Add indexes on foreign keys and frequently filtered columns; avoid N+1 queries.",
    "Ensure migrations are backward-compatible (zero-downtime).",
  ],
  security: [
    "Check OWASP Top 10: input sanitization, auth/RBAC checks, PII masking, and rate limits.",
    "Verify webhook signatures and ensure no secrets are logged.",
  ],
  test_lead: [
    "Verify both Manual QA edge-case evidence and Automation QA CI pass before granting Sign-Off.",
    "Check that zero P0/P1 bug_rework subtasks remain open.",
  ],
  manual_qa: [
    "Test slow 3G throttling, rapid double-clicks, boundary values (0, -1, max), and mobile widths.",
    "If you find a defect, use 'Report Bug -> Dev' with exact reproduction steps.",
  ],
  auto_qa: [
    "Assert user-visible behavior and network responses rather than brittle CSS classes.",
    "Include at least one negative/failure-mode assertion in your Playwright/API test.",
  ],
  devops: [
    "Verify CI/CD build, lint, env vars, and staging deployment healthchecks.",
    "Confirm rollback script works cleanly before production cutover.",
  ],
  prod_ops: [
    "Confirm release healthchecks are 200 OK and watch post-prod telemetry for 5xx spikes.",
    "Triage simulated customer incidents and document root cause.",
  ],
};

export function getRoleSeatLimit(roleId: RoleId, groupMaxSeats = 14): number {
  const def = ROLE_CATALOG[roleId];
  return groupMaxSeats > 14 ? def.expandedMaxSeats : def.baseMaxSeats;
}

/**
 * Computes which roles are available for a student in a given phase.
 * Enforces unique role rotation across Phases 1-9; Phase 10 is Capstone.
 */
export function getAvailableRolesForMember(
  groupMemberships: GroupMembership[],
  userId: string,
  phaseNumber: number,
  groupMaxSeats = 14
): RoleAvailability[] {
  const completedInPhases1To9 = new Set(
    groupMemberships
      .filter((m) => m.userId === userId && m.phaseNumber <= 9)
      .map((m) => m.roleId)
  );

  const alreadyAssignedInPhase = groupMemberships.find(
    (m) => m.userId === userId && m.phaseNumber === phaseNumber
  );

  return (Object.keys(ROLE_CATALOG) as RoleId[]).map((roleId) => {
    const def = ROLE_CATALOG[roleId];
    const maxSeats = getRoleSeatLimit(roleId, groupMaxSeats);
    const takenSeats = groupMemberships.filter(
      (m) => m.phaseNumber === phaseNumber && m.roleId === roleId
    ).length;

    if (alreadyAssignedInPhase) {
      return {
        roleId,
        name: def.name,
        color: def.color,
        maxSeats,
        takenSeats,
        available: false,
        reason: `Already assigned to ${ROLE_CATALOG[alreadyAssignedInPhase.roleId].name} in Phase ${phaseNumber}`,
      };
    }

    if (phaseNumber <= 9 && completedInPhases1To9.has(roleId)) {
      return {
        roleId,
        name: def.name,
        color: def.color,
        maxSeats,
        takenSeats,
        available: false,
        reason: `Already completed ${def.name} in an earlier phase`,
      };
    }

    if (takenSeats >= maxSeats) {
      return {
        roleId,
        name: def.name,
        color: def.color,
        maxSeats,
        takenSeats,
        available: false,
        reason: `All ${maxSeats} seat(s) filled for Phase ${phaseNumber}`,
      };
    }

    return {
      roleId,
      name: def.name,
      color: def.color,
      maxSeats,
      takenSeats,
      available: true,
    };
  });
}

/**
 * Assigns a student to a role for a specific phase, enforcing rotation and seat limits.
 */
export function assignRoleForPhase(
  groupMemberships: GroupMembership[],
  groupId: string,
  userId: string,
  roleId: RoleId,
  phaseNumber: number,
  groupMaxSeats = 14
): GroupMembership {
  if (phaseNumber < 1 || phaseNumber > 10) {
    throw new Error(`Invalid phase number ${phaseNumber}; must be 1..10`);
  }

  const options = getAvailableRolesForMember(
    groupMemberships,
    userId,
    phaseNumber,
    groupMaxSeats
  );
  const chosen = options.find((o) => o.roleId === roleId);
  if (!chosen || !chosen.available) {
    throw new Error(chosen?.reason ?? `Role ${roleId} is unavailable`);
  }

  return {
    id: `mem-${groupId}-${phaseNumber}-${userId}-${roleId}`,
    groupId,
    userId,
    phaseNumber,
    roleId,
    joinedAt: new Date().toISOString(),
  };
}

/**
 * Computes a deadlock-free role assignment for an entire group of students
 * in a given phase using bipartite matching (augmenting paths) over role seats.
 */
export function suggestPhaseAssignments(
  groupMemberships: GroupMembership[],
  groupId: string,
  studentIds: string[],
  phaseNumber: number,
  groupMaxSeats = 14
): GroupMembership[] {
  const unassigned = studentIds.filter(
    (id) => !groupMemberships.some((m) => m.userId === id && m.phaseNumber === phaseNumber)
  );

  // Count how many times each role has already been played across earlier phases
  // so we balance all 14 single-seat roles evenly across Phases 1-9.
  const roleUsageCount = new Map<RoleId, number>();
  for (const roleId of Object.keys(ROLE_CATALOG) as RoleId[]) {
    roleUsageCount.set(
      roleId,
      groupMemberships.filter((m) => m.roleId === roleId && m.phaseNumber < phaseNumber).length
    );
  }

  // Build open seat slots round-robin across all 14 single-seat roles
  // (1 seat per role in the 14-seat squad) ordered by least prior usage.
  const seatSlots: RoleId[] = [];
  const orderedRoles = (Object.keys(ROLE_CATALOG) as RoleId[]).sort(
    (a, b) => (roleUsageCount.get(a) ?? 0) - (roleUsageCount.get(b) ?? 0)
  );
  const maxSeatRounds = Math.max(
    ...orderedRoles.map((r) => getRoleSeatLimit(r, groupMaxSeats))
  );
  for (let round = 0; round < maxSeatRounds; round++) {
    for (const roleId of orderedRoles) {
      const limit = getRoleSeatLimit(roleId, groupMaxSeats);
      const taken = groupMemberships.filter(
        (m) => m.phaseNumber === phaseNumber && m.roleId === roleId
      ).length;
      if (round >= taken && round < limit) {
        seatSlots.push(roleId);
      }
    }
  }

  // Eligible roles per student
  const eligible = new Map<string, Set<RoleId>>();
  for (const studentId of unassigned) {
    const opts = getAvailableRolesForMember(
      groupMemberships,
      studentId,
      phaseNumber,
      groupMaxSeats
    )
      .filter((r) => r.available)
      .map((r) => r.roleId);
    eligible.set(studentId, new Set(opts));
  }

  // Bipartite matching: seatIndex -> studentId
  const seatOwner = new Array<string | null>(seatSlots.length).fill(null);

  function tryAssign(studentId: string, visitedSeats: boolean[]): boolean {
    const allowed = eligible.get(studentId);
    if (!allowed) return false;
    for (let idx = 0; idx < seatSlots.length; idx++) {
      if (visitedSeats[idx]) continue;
      if (!allowed.has(seatSlots[idx])) continue;
      visitedSeats[idx] = true;
      if (
        seatOwner[idx] === null ||
        tryAssign(seatOwner[idx]!, visitedSeats)
      ) {
        seatOwner[idx] = studentId;
        return true;
      }
    }
    return false;
  }

  for (const studentId of unassigned) {
    const ok = tryAssign(studentId, new Array<boolean>(seatSlots.length).fill(false));
    if (!ok) {
      throw new Error(
        `No valid role matching found for student ${studentId} in Phase ${phaseNumber}`
      );
    }
  }

  const assignments: GroupMembership[] = [];
  for (let idx = 0; idx < seatSlots.length; idx++) {
    const studentId = seatOwner[idx];
    if (studentId) {
      assignments.push({
        id: `mem-${groupId}-${phaseNumber}-${studentId}-${seatSlots[idx]}`,
        groupId,
        userId: studentId,
        phaseNumber,
        roleId: seatSlots[idx],
        joinedAt: new Date().toISOString(),
      });
    }
  }
  return assignments;
}

export function getLearnLinkForRole(roleId: RoleId): string {
  switch (roleId) {
    case "ba":
    case "po":
      return "/learn?track=pm&phase=1";
    case "scrum_master":
      return "/learn?track=sdlc_adlc&phase=1";
    case "ui_ux":
      return "/learn?track=web&phase=1";
    case "frontend":
      return "/learn?track=js_react&phase=1";
    case "backend":
      return "/learn?track=backend&phase=1";
    case "data_eng":
      return "/learn?track=sql&phase=1";
    case "designer":
      return "/learn?track=sysdesign&phase=1";
    case "security":
      return "/learn?track=cybersec&phase=1";
    case "manual_qa":
    case "auto_qa":
    case "test_lead":
      return "/learn?track=qa_security&phase=1";
    case "devops":
      return "/learn?track=devops&phase=1";
    case "prod_ops":
      return "/learn?track=devops&phase=8";
    default:
      return "/learn?track=backend&phase=1";
  }
}

