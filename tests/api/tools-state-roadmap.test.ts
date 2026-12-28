import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "../../src/app/api/tools/state/route";
import { getUserPlanStatus } from "../../src/domain/plans";
import { signSessionToken } from "../../src/domain/security";
import {
  getStudentToolWorkspace,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

function makeAuthedPost(url: string, token: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `roleloop_session=${token}`,
    },
    body: JSON.stringify(body),
  });
}

function createFreeTrialStudent(email: string, username: string) {
  const { user } = registerStudent({
    name: "Free Trial Student",
    email,
    password: "Password@123",
    githubUsername: username,
    isIndividualLearner: true,
  });
  expect(getUserPlanStatus(user).hasProAccess).toBe(false);
  const token = signSessionToken({ id: user.id, type: "student" });
  return { user, token };
}

describe("POST /api/tools/state roadmap persistence for Free Starter students", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("allows Free Starter students to save studyProgram, studyYear & roadmapTrackId (HTTP 200)", async () => {
    const { user, token } = createFreeTrialStudent(
      "free_roadmap@testmail.in",
      "free_roadmap_user"
    );

    const res = await POST(
      makeAuthedPost("http://localhost:3000/api/tools/state", token, {
        patch: {
          studyProgram: "btech",
          studyYear: 2,
          roadmapTrackId: "fullstack_java",
        },
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      workspace: { studyProgram?: string; studyYear?: number; roadmapTrackId?: string };
    };
    expect(json.workspace.roadmapTrackId).toBe("fullstack_java");
    expect(getStudentToolWorkspace(user.id).roadmapTrackId).toBe("fullstack_java");
    expect(getStudentToolWorkspace(user.id).studyProgram).toBe("btech");
    expect(getStudentToolWorkspace(user.id).studyYear).toBe(2);
  });

  it("still blocks Pro-only workspace tool fields for Free Starter students (HTTP 403)", async () => {
    const { token } = createFreeTrialStudent(
      "free_pro_block@testmail.in",
      "free_pro_block_user"
    );

    const res = await POST(
      makeAuthedPost("http://localhost:3000/api/tools/state", token, {
        patch: {
          roadmapTrackId: "fullstack_java",
          jiraCol: "done",
        },
      })
    );
    expect(res.status).toBe(403);
    const json = (await res.json()) as { code?: string };
    expect(json.code).toBe("PRO_REQUIRED");
  });
});
