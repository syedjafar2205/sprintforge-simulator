import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { POST } from "../../src/app/api/webhooks/github/route";
import {
  getGroupWorkspace,
  resetStoreForTests,
  submitSubtaskArtifact,
} from "../../src/repositories/store";

function signPayload(body: string, secret: string): string {
  return (
    "sha256=" +
    crypto.createHmac("sha256", secret).update(body).digest("hex")
  );
}

describe("GitHub PR/CI webhook endpoint", () => {
  it("rejects invalid webhook signatures with 401", async () => {
    const req = new Request("http://localhost/api/webhooks/github", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": "sha256=invalid",
      },
      body: JSON.stringify({ action: "completed" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("updates matching subtask ciStatus on valid check_run event", async () => {
    resetStoreForTests();
    const ws = getGroupWorkspace("group-alpha");
    const feSubtask = ws.subtasks.find((s) => s.roleId === "frontend")!;
    const prUrl = "https://github.com/sprintforge-templates/shopfast-alpha/pull/77";

    submitSubtaskArtifact(feSubtask.id, {
      submittedBy: "u-fe-1",
      artifactType: "github_pr",
      payload: {
        prUrl,
        notes: "Built ProductGrid with loading skeleton and error boundary.",
      },
      ciStatus: "passed",
    });

    const secret = process.env.GITHUB_WEBHOOK_SECRET ?? "sprintforge-dev-secret";
    const body = JSON.stringify({
      action: "completed",
      check_run: {
        conclusion: "success",
        pull_requests: [{ html_url: prUrl }],
      },
    });

    const req = new Request("http://localhost/api/webhooks/github", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": signPayload(body, secret),
      },
      body,
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const updatedWs = getGroupWorkspace("group-alpha");
    const updatedSub = updatedWs.subtasks.find((s) => s.id === feSubtask.id);
    expect(updatedSub?.ciStatus).toBe("passed");
  });
});
