import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { GET as getOaChallenges } from "../../src/app/api/playground/oa/route";
import { GET as getHealth } from "../../src/app/api/health/route";
import { POST as postGithubWebhook } from "../../src/app/api/webhooks/github/route";
import { checkRateLimit } from "../../src/domain/edge-security";
import { isSafeHttpsUrl, signSessionToken } from "../../src/domain/security";
import { enforceStudentPlanAccess } from "../../src/lib/plan-guard";
import { recordAiKeyHeadersQuota, clearAiKeyQuotaStoreForTests } from "../../src/lib/ai-key-quota";

describe("Security & scale hardening regressions", () => {
  afterEach(() => {
    clearAiKeyQuotaStoreForTests();
    delete process.env.VERCEL_ENV;
    delete process.env.GITHUB_WEBHOOK_SECRET;
  });

  it("requires auth and strips hidden OA test cases from GET /api/playground/oa", async () => {
    const unauth = await getOaChallenges(
      new Request("https://www.roleloop.in/api/playground/oa")
    );
    expect(unauth.status).toBe(401);

    const cookie = `roleloop_session=${signSessionToken({ id: "stu-oa-test", type: "student" })}`;
    const res = await getOaChallenges(
      new Request("https://www.roleloop.in/api/playground/oa", {
        headers: { cookie, "cf-connecting-ip": "203.0.113.42" },
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      challenges: Array<{ cases: Array<{ hidden?: boolean }>; hiddenCaseCount?: number }>;
    };
    expect(json.ok).toBe(true);
    expect(json.challenges.length).toBeGreaterThan(0);
    for (const ch of json.challenges) {
      expect(ch.cases.every((c) => !c.hidden)).toBe(true);
      expect(typeof ch.hiddenCaseCount).toBe("number");
    }
  });

  it("blocks localhost, loopback, RFC1918, and link-local SSRF targets in isSafeHttpsUrl", () => {
    expect(isSafeHttpsUrl("https://github.com/org/repo/pull/1")).toBe(true);
    expect(isSafeHttpsUrl("http://localhost:3000/api")).toBe(false);
    expect(isSafeHttpsUrl("http://127.0.0.1:8080/admin")).toBe(false);
    expect(isSafeHttpsUrl("http://[::1]:11434/api/tags")).toBe(false);
    expect(isSafeHttpsUrl("http://10.0.0.1/secret")).toBe(false);
    expect(isSafeHttpsUrl("http://192.168.1.1/router")).toBe(false);
    expect(isSafeHttpsUrl("http://172.16.0.5/internal")).toBe(false);
    expect(isSafeHttpsUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
  });

  it("fails closed in enforceStudentPlanAccess when student account is missing", () => {
    const res = enforceStudentPlanAccess(
      { id: "nonexistent-deleted-student-9999", type: "student" },
      "pro_tools"
    );
    expect(res).not.toBeNull();
    expect(res?.status).toBe(401);
  });

  it("supports zero-DB /api/health?mode=live liveness probe", async () => {
    const res = await getHealth(new Request("https://www.roleloop.in/api/health?mode=live"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; status: string };
    expect(json.ok).toBe(true);
    expect(json.status).toBe("live");
  });

  it("fails closed on GitHub webhook in production env without secret and deduplicates delivery IDs", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.GITHUB_WEBHOOK_SECRET;
    let unconfigured: Response;
    try {
      unconfigured = await postGithubWebhook(
        new Request("https://www.roleloop.in/api/webhooks/github", {
          method: "POST",
          body: "{}",
        })
      );
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    expect(unconfigured.status).toBe(503);

    process.env.GITHUB_WEBHOOK_SECRET = "test-webhook-secret-123";
    const body = JSON.stringify({ action: "ping" });
    const sig = "sha256=" + crypto.createHmac("sha256", "test-webhook-secret-123").update(body).digest("hex");
    const first = await postGithubWebhook(
      new Request("https://www.roleloop.in/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-hub-signature-256": sig,
          "x-github-delivery": "deliv-unique-test-001",
        },
        body,
      })
    );
    expect(first.status).toBe(200);
    const dup = await postGithubWebhook(
      new Request("https://www.roleloop.in/api/webhooks/github", {
        method: "POST",
        headers: {
          "x-hub-signature-256": sig,
          "x-github-delivery": "deliv-unique-test-001",
        },
        body,
      })
    );
    expect(dup.status).toBe(200);
    const dupJson = (await dup.json()) as { duplicate?: boolean };
    expect(dupJson.duplicate).toBe(true);
  });

  it("parses HTTP-date Retry-After headers into cooldown snapshots", () => {
    const futureDate = new Date(Date.now() + 90_000).toUTCString();
    const headers = new Headers({ "retry-after": futureDate });
    const snap = recordAiKeyHeadersQuota({
      tenantId: "t1",
      credentialId: "c1",
      provider: "groq",
      status: 429,
      headers,
    });
    expect(snap.status).toBe("cooldown");
    expect(snap.remainingPct).toBe(0);
    expect(snap.resetLabel).toMatch(/Resets in \d+[ms]/);
  });

  it("evicts rate-limit buckets cleanly under random-IP flood without crashing", () => {
    for (let i = 0; i < 10_500; i++) {
      checkRateLimit(`flood-ip-${i}`, 10, 60_000);
    }
    expect(checkRateLimit("flood-ip-fresh-check", 2, 60_000)).toBe(true);
    expect(checkRateLimit("flood-ip-fresh-check", 2, 60_000)).toBe(true);
    expect(checkRateLimit("flood-ip-fresh-check", 2, 60_000)).toBe(false);
  });
});
