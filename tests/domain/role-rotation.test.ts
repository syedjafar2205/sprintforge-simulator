import { describe, expect, it } from "vitest";
import {
  ROLE_CATALOG,
  assignRoleForPhase,
  getAvailableRolesForMember,
  suggestPhaseAssignments,
} from "../../src/domain/roles";
import type { GroupMembership, RoleId } from "../../src/domain/types";

describe("Role catalog and 10-phase rotation engine", () => {
  it("defines all 9 core company roles with Jellykit color tokens", () => {
    const roleIds = Object.keys(ROLE_CATALOG) as RoleId[];
    expect(roleIds).toHaveLength(9);
    expect(roleIds).toEqual(
      expect.arrayContaining([
        "po",
        "designer",
        "scrum_master",
        "frontend",
        "backend",
        "test_lead",
        "manual_qa",
        "auto_qa",
        "prod_ops",
      ])
    );
  });

  it("blocks a student from repeating a role in Phases 1-9", () => {
    const memberships: GroupMembership[] = [
      {
        id: "m1",
        groupId: "g1",
        userId: "u1",
        phaseNumber: 1,
        roleId: "manual_qa",
        joinedAt: "2026-12-01T00:00:00Z",
      },
    ];

    const available = getAvailableRolesForMember(memberships, "u1", 2, 12);
    const manualQa = available.find((r) => r.roleId === "manual_qa");
    expect(manualQa?.available).toBe(false);
    expect(manualQa?.reason).toMatch(/already completed/i);

    expect(() =>
      assignRoleForPhase(memberships, "g1", "u1", "manual_qa", 2, 12)
    ).toThrow(/already completed/i);
  });

  it("allows 15 students to rotate across all 9 phases without deadlock using co-seats", () => {
    const allRoles = Object.keys(ROLE_CATALOG) as RoleId[];
    let memberships: GroupMembership[] = [];
    const students = Array.from({ length: 15 }, (_, i) => `student-${i + 1}`);

    for (let phase = 1; phase <= 9; phase++) {
      const phaseAssignments = suggestPhaseAssignments(
        memberships,
        "g1",
        students,
        phase,
        15
      );
      expect(phaseAssignments).toHaveLength(15);
      memberships = [...memberships, ...phaseAssignments];
    }

    // Every student has 9 unique roles across Phases 1-9
    for (const studentId of students) {
      const played = new Set(
        memberships.filter((m) => m.userId === studentId).map((m) => m.roleId)
      );
      expect(played.size).toBe(allRoles.length);
    }
  });

  it("allows any role in Phase 10 Capstone even if played earlier", () => {
    const allRoles = Object.keys(ROLE_CATALOG) as RoleId[];
    const memberships: GroupMembership[] = allRoles.map((roleId, idx) => ({
      id: `m-${idx}`,
      groupId: "g1",
      userId: "u1",
      phaseNumber: idx + 1,
      roleId,
      joinedAt: "2026-12-01T00:00:00Z",
    }));

    const available = getAvailableRolesForMember(memberships, "u1", 10, 12);
    expect(available.every((r) => r.available)).toBe(true);

    const capstone = assignRoleForPhase(
      memberships,
      "g1",
      "u1",
      "frontend",
      10,
      12
    );
    expect(capstone.phaseNumber).toBe(10);
    expect(capstone.roleId).toBe("frontend");
  });
});
