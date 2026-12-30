import crypto from "crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as getWorkflows, POST as postWorkflows } from "../../src/app/api/workflows/route";
import {
  DELETE as deleteWorkflowById,
  GET as getWorkflowById,
  PATCH as patchWorkflowById,
} from "../../src/app/api/workflows/[id]/route";
import { GET as getWorkflowRuns, POST as postWorkflowRun } from "../../src/app/api/workflows/[id]/run/route";
import { POST as postWorkflowWebhook } from "../../src/app/api/workflows/[id]/webhook/route";
import {
  DELETE as deleteCredential,
  GET as getCredentials,
  POST as postCredential,
} from "../../src/app/api/workflows/credentials/route";
import { POST as postWorkflowEval } from "../../src/app/api/workflows/[id]/eval/route";
import { POST as postApproveRun } from "../../src/app/api/workflows/[id]/runs/[runId]/approve/route";
import { GET as getWidgetScript } from "../../src/app/api/workflows/widget/[pathToken]/route";
import { POST as postPublicWebhook } from "../../src/app/api/webhooks/workflows/[pathToken]/route";
import { POST as postCronTick } from "../../src/app/api/workflows/cron/tick/route";
import { runWorkflowAgent } from "../../src/domain/workflows/agent-runtime";
import { checkDistributedRateLimit } from "../../src/repositories/auth-state";
import { signSessionToken } from "../../src/domain/security";
import { executeSandboxedTransformCode } from "../../src/domain/workflows/code-sandbox";
import { extractAgentReplyPayload } from "../../src/domain/workflows/extract-reply";
import {
  chunkKnowledgeDocuments,
  retrieveKnowledgeChunks,
} from "../../src/domain/workflows/knowledge";
import {
  exportWorkflowToPortableJson,
  validateAndParseImportedWorkflowJson,
} from "../../src/domain/workflows/portable-json";
import {
  dispatchRoleLoopWorkflowEvent,
  executeWorkflowGraph,
  runDueCronWorkflows,
} from "../../src/domain/workflows/engine";
import {
  assertSafePublicTargetUrl,
  evaluateConditionExpr,
  resolveTemplateString,
  resolveTemplateValue,
  validateCronSchedule,
} from "../../src/domain/workflows/expressions";
import {
  WORKFLOW_NODE_PALETTE,
  WORKFLOW_STARTER_TEMPLATES,
} from "../../src/domain/workflows/templates";
import { resolveWorkflowTenantId } from "../../src/domain/workflows/types";
import {
  resolveNodeVisualIdentity,
  WORKFLOW_ICON_CHOICES,
} from "../../src/components/workflows/WorkflowNodeLogo";
import {
  buildChannelPresetPatch,
  buildSmartNodeDefaultsForAdd,
} from "../../src/domain/workflows/channel-presets";
import {
  activateStudentProSubscription,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";
import {
  createWorkflowForTenant,
  getOrCreateWebhookForWorkflow,
  getWorkflowWithActiveVersion,
  listCredentialsForTenant,
  loadAgentMemoryTurns,
  lookupPublishedFormByPathToken,
  resetWorkflowStoreForTests,
  resolveCredentialAuthHeader,
  resolveDecryptedSecretForTenant,
  resolveDefaultSecretForTenantProvider,
  saveWorkflowRevision,
  upsertCredentialForTenant,
} from "../../src/repositories/workflow-store";

function authedReq(url: string, method: string, cookie: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      origin: "http://localhost",
      cookie,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Multi-Tenant Visual Workflow & AI Agent Builder (Phase 1)", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetWorkflowStoreForTests();
  });

  it("safely resolves {{...}} templates without eval and blocks prototype keys", () => {
    const ctx = {
      trigger: { body: { email: "alex@roleloop.in", count: 42 } },
      ai_1: { output: { category: "billing", urgency: "high" } },
    };

    expect(
      resolveTemplateString(
        "Lead {{trigger.body.email}} routed to {{ai_1.output.category}}",
        ctx
      )
    ).toBe("Lead alex@roleloop.in routed to billing");

    // Prototype pollution path traversal blocked
    expect(resolveTemplateString("{{trigger.__proto__.polluted}}", ctx)).toBe("");
    expect(resolveTemplateString("{{trigger.constructor.name}}", ctx)).toBe("");

    const deep = resolveTemplateValue(
      {
        recipient: "{{trigger.body.email}}",
        rawCount: "{{trigger.body.count}}",
      },
      ctx
    ) as Record<string, unknown>;
    expect(deep.recipient).toBe("alex@roleloop.in");
    expect(deep.rawCount).toBe(42);
  });

  it("evaluates condition expressions, validates cron schedules, and blocks SSRF targets", () => {
    const ctx = { ai_1: { output: { priority: "high", score: 88, note: "" } } };
    expect(evaluateConditionExpr("{{ai_1.output.priority}}", "equals", "high", ctx)).toBe(true);
    expect(evaluateConditionExpr("{{ai_1.output.score}}", "gt", "80", ctx)).toBe(true);
    expect(evaluateConditionExpr("{{ai_1.output.note}}", "is_empty", "", ctx)).toBe(true);
    expect(evaluateConditionExpr("{{ai_1.output.priority}}", "contains", "IG", ctx)).toBe(true);

    expect(validateCronSchedule("*/15 * * * *").valid).toBe(true);
    expect(validateCronSchedule("not a cron").valid).toBe(false);

    expect(() => assertSafePublicTargetUrl("http://127.0.0.1:8080/hook")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://169.254.169.254/latest/meta-data")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://10.0.0.15:3000/api")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("ftp://example.com/file")).toThrow(/Only http/i);
    expect(assertSafePublicTargetUrl("https://api.example.com/v1/events").hostname).toBe(
      "api.example.com"
    );
  });

  it("resolves tenant boundaries strictly per student and scopes org seats to institute accounts only", () => {
    expect(resolveWorkflowTenantId({ id: "u-1", userType: "student" })).toBe("user:u-1");
    expect(
      resolveWorkflowTenantId({ id: "u-1b", userType: "student", institutionId: "inst-open-cohort" })
    ).toBe("user:u-1b");
    expect(
      resolveWorkflowTenantId({ id: "u-2", userType: "student", institutionId: "inst-campus-9" })
    ).toBe("user:u-2");
    expect(
      resolveWorkflowTenantId({ id: "inst-campus-9", userType: "institute", institutionId: "inst-campus-9" })
    ).toBe("org:inst-campus-9");
  });

  it("encrypts BYOK secrets with AES-256-GCM and isolates workflows/credentials across tenants", async () => {
    const credA = await upsertCredentialForTenant({
      tenantId: "user:tenant-a",
      createdBy: "tenant-a",
      name: "Tenant A Flash Key",
      provider: "flash_api",
      secretValue: "rl-secret-tenant-a-123456",
    });
    expect(credA.maskedHint).toContain("••••");
    expect(credA.maskedHint).not.toContain("tenant-a-123456");

    // Masked list for A omits secret; tenant B sees zero credentials
    const listA = await listCredentialsForTenant("user:tenant-a");
    expect(listA).toHaveLength(1);
    expect((listA[0] as unknown as Record<string, unknown>).encryptedSecret).toBeUndefined();
    expect(await listCredentialsForTenant("user:tenant-b")).toHaveLength(0);

    // Tenant B cannot decrypt Tenant A's credential
    expect(await resolveDecryptedSecretForTenant("user:tenant-b", credA.id)).toBeNull();
    const decryptedA = await resolveDecryptedSecretForTenant("user:tenant-a", credA.id);
    expect(decryptedA?.secret).toBe("rl-secret-tenant-a-123456");

    // Tenant B cannot read or mutate Tenant A's workflow
    const starter = WORKFLOW_STARTER_TEMPLATES[0];
    const wfA = await createWorkflowForTenant({
      tenantId: "user:tenant-a",
      createdBy: "tenant-a",
      name: "Tenant A Support Router",
      nodes: starter.nodes,
      edges: starter.edges,
    });
    expect(await getWorkflowWithActiveVersion("user:tenant-b", wfA.workflow.id)).toBeNull();
    expect(
      await saveWorkflowRevision({
        tenantId: "user:tenant-b",
        workflowId: wfA.workflow.id,
        name: "Hijacked",
      })
    ).toBeNull();
  });

  it("executes the starter DAG end-to-end with dry-run fallback, sub-nodes, If branching, and step logs", async () => {
    const starter = WORKFLOW_STARTER_TEMPLATES[0];
    const created = await createWorkflowForTenant({
      tenantId: "user:runner-1",
      createdBy: "runner-1",
      name: starter.name,
      nodes: starter.nodes,
      edges: starter.edges,
    });

    // High-priority branch -> takes True edge to Log Priority Alert (action_roleloop)
    const highResult = await executeWorkflowGraph({
      tenantId: "user:runner-1",
      workflowId: created.workflow.id,
      version: created.version,
      triggerType: "manual",
      triggerPayload: {
        message: "Urgent outage on production checkout API",
        sender: "vip@company.com",
      },
    });

    expect(highResult.run.status).toBe("success");
    expect(highResult.steps.length).toBeGreaterThanOrEqual(4);
    expect(highResult.steps.every((s) => s.status === "success")).toBe(true);
    expect(highResult.steps.some((s) => s.nodeKind === "ai_agent")).toBe(true);
    expect(highResult.steps.some((s) => s.nodeKind === "action_roleloop")).toBe(true);

    // Normal-priority branch -> takes False edge to Standard Response (action_output)
    const normResult = await executeWorkflowGraph({
      tenantId: "user:runner-1",
      workflowId: created.workflow.id,
      version: created.version,
      triggerType: "manual",
      triggerPayload: {
        message: "General onboarding schedule question",
        sender: "student@campus.edu",
      },
    });
    expect(normResult.run.status).toBe("success");
    expect(normResult.steps.some((s) => s.nodeKind === "action_output")).toBe(true);
  });

  it("enforces auth, Pro plan gate, credential masking, and draft-vs-published webhooks over HTTP routes", async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = await getWorkflows(new Request("http://localhost/api/workflows"));
    expect(unauthRes.status).toBe(401);

    // 2. Free Starter student -> 403 PRO_REQUIRED
    const freeReg = registerStudent({
      name: "Free User",
      email: "free-wf@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const freeCookie = `roleloop_session=${signSessionToken({
      id: freeReg.user.id,
      type: "student",
      planState: "free",
    })}`;
    const freeRes = await getWorkflows(
      authedReq("http://localhost/api/workflows", "GET", freeCookie)
    );
    expect(freeRes.status).toBe(403);
    const freeJson = (await freeRes.json()) as { code?: string };
    expect(freeJson.code).toBe("PRO_REQUIRED");

    // 3. Pro student -> 200 auto-seeded starter + create/run/credentials/webhook
    const proReg = registerStudent({
      name: "Pro User",
      email: "pro-wf@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const proUser = activateStudentProSubscription({
      userId: proReg.user.id,
      razorpayOrderId: "order_wf_e2e_1",
      razorpayPaymentId: "pay_wf_e2e_1",
      durationDays: 30,
    });
    const proCookie = `roleloop_session=${signSessionToken({
      id: proUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;

    const listRes = await getWorkflows(
      authedReq("http://localhost/api/workflows", "GET", proCookie)
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      tenantId: string;
      workflows: Array<{ id: string }>;
      activeWorkflow: { id: string; status: string };
    };
    expect(listJson.tenantId).toBe(`user:${proUser.id}`);
    expect(listJson.workflows.length).toBeGreaterThanOrEqual(1);
    const wfId = listJson.activeWorkflow.id;

    // Create a second custom workflow
    const createRes = await postWorkflows(
      authedReq("http://localhost/api/workflows", "POST", proCookie, {
        name: "Campus Lead Responder",
        templateId: "ai-triage-router",
      })
    );
    expect(createRes.status).toBe(200);

    // Add + verify + delete BYOK credential
    const credPostRes = await postCredential(
      authedReq("http://localhost/api/workflows/credentials", "POST", proCookie, {
        name: "My Chat Key",
        provider: "chat_v1",
        secretValue: "sk-proj-testkey1234567890",
      })
    );
    expect(credPostRes.status).toBe(200);
    const credGetRes = await getCredentials(
      authedReq("http://localhost/api/workflows/credentials", "GET", proCookie)
    );
    const credListJson = (await credGetRes.json()) as {
      credentials: Array<{ id: string; maskedHint: string }>;
    };
    expect(credListJson.credentials[0]?.maskedHint).not.toContain("testkey1234567890");

    // Generate webhook & verify Draft workflow returns 409 before publishing
    const whRes = await postWorkflowWebhook(
      authedReq(`http://localhost/api/workflows/${wfId}/webhook`, "POST", proCookie, {
        rotate: true,
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(whRes.status).toBe(200);
    const whJson = (await whRes.json()) as {
      webhook: { pathToken: string };
      plainHmacSecret: string;
    };

    const draftHookRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${whJson.webhook.pathToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Draft call" }),
      }),
      { params: Promise.resolve({ pathToken: whJson.webhook.pathToken }) }
    );
    expect(draftHookRes.status).toBe(409);

    // Publish workflow -> trigger Test Run & Webhook with valid/invalid HMAC
    const patchRes = await patchWorkflowById(
      authedReq(`http://localhost/api/workflows/${wfId}`, "PATCH", proCookie, {
        status: "published",
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(patchRes.status).toBe(200);

    const payload = JSON.stringify({ message: "Urgent payment ticket" });
    const badSigRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${whJson.webhook.pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-signature": "sha256=deadbeef",
        },
        body: payload,
      }),
      { params: Promise.resolve({ pathToken: whJson.webhook.pathToken }) }
    );
    expect(badSigRes.status).toBe(401);

    const validTs = String(Date.now());
    const validSig = crypto
      .createHmac("sha256", whJson.plainHmacSecret)
      .update(`${validTs}.${payload}`)
      .digest("hex");
    const okHookRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${whJson.webhook.pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-timestamp": validTs,
          "x-roleloop-signature": `sha256=${validSig}`,
        },
        body: payload,
      }),
      { params: Promise.resolve({ pathToken: whJson.webhook.pathToken }) }
    );
    expect(okHookRes.status).toBe(200);
    // Replaying the exact same signed delivery must be rejected (409)
    const replayHookRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${whJson.webhook.pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-timestamp": validTs,
          "x-roleloop-signature": `sha256=${validSig}`,
        },
        body: payload,
      }),
      { params: Promise.resolve({ pathToken: whJson.webhook.pathToken }) }
    );
    expect(replayHookRes.status).toBe(409);

    // Manual Test Run & check Run History
    const runRes = await postWorkflowRun(
      authedReq(`http://localhost/api/workflows/${wfId}/run`, "POST", proCookie, {
        triggerPayload: { message: "Normal inquiry" },
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(runRes.status).toBe(200);

    const historyRes = await getWorkflowRuns(
      authedReq(`http://localhost/api/workflows/${wfId}/run`, "GET", proCookie),
      { params: Promise.resolve({ id: wfId }) }
    );
    const historyJson = (await historyRes.json()) as { runs: Array<unknown> };
    expect(historyJson.runs.length).toBeGreaterThanOrEqual(2);

    // Another Pro user cannot access first Pro user's workflow
    const otherReg = registerStudent({
      name: "Other Pro",
      email: "pro2-wf@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const otherPro = activateStudentProSubscription({
      userId: otherReg.user.id,
      razorpayOrderId: "order_wf_e2e_2",
      razorpayPaymentId: "pay_wf_e2e_2",
      durationDays: 30,
    });
    const otherCookie = `roleloop_session=${signSessionToken({
      id: otherPro.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;
    const crossTenantGet = await getWorkflowById(
      authedReq(`http://localhost/api/workflows/${wfId}`, "GET", otherCookie),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(crossTenantGet.status).toBe(404);

    // Cleanup credential & delete workflow
    const credDelRes = await deleteCredential(
      authedReq(
        `http://localhost/api/workflows/credentials?id=${credListJson.credentials[0].id}`,
        "DELETE",
        proCookie
      )
    );
    expect(credDelRes.status).toBe(200);

    const wfDelRes = await deleteWorkflowById(
      authedReq(`http://localhost/api/workflows/${wfId}`, "DELETE", proCookie),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(wfDelRes.status).toBe(200);
  });

  it("supports pinned outputs, muted node pass-through, onError continue, single-step execution, and zero external company names", async () => {
    const serialized = JSON.stringify({ WORKFLOW_NODE_PALETTE, WORKFLOW_STARTER_TEMPLATES });
    expect(serialized).not.toMatch(
      /\b(n8n|mastra|openai|anthropic|google|gemini|claude|gpt|ollama|vercel|neon|dify|activepieces|zapier|wobli|httpbin|acme)\b/i
    );

    const wf = await createWorkflowForTenant({
      tenantId: "user:resilient-1",
      createdBy: "resilient-1",
      name: "Resilience & Pin Test",
      tags: ["Debug", "Pin"],
      nodes: [
        {
          id: "t1",
          kind: "trigger_manual",
          label: "Manual Trigger",
          position: { x: 0, y: 0 },
          config: { samplePayloadJson: '{"message":"hello"}' },
        },
        {
          id: "pin1",
          kind: "action_http",
          label: "Pinned HTTP Node",
          position: { x: 250, y: 0 },
          pinnedDataJson: '{"mocked":true,"score":99}',
          config: { httpMethod: "GET", httpUrl: "http://127.0.0.1:9999/should-not-run" },
        },
        {
          id: "muted1",
          kind: "logic_transform",
          label: "Muted Mapper",
          position: { x: 500, y: 0 },
          disabled: true,
          config: { transformTemplateJson: '{"shouldBeSkipped":true}' },
        },
        {
          id: "errCont",
          kind: "action_http",
          label: "Continue On Error HTTP",
          position: { x: 750, y: 0 },
          settings: { onError: "continue", retryOnFail: true, maxTries: 2, waitBetweenTriesMs: 1 },
          config: { httpMethod: "GET", httpUrl: "http://127.0.0.1:9999/blocked-ssrf" },
        },
      ],
      edges: [
        { id: "e1", source: "t1", target: "pin1" },
        { id: "e2", source: "pin1", target: "muted1" },
        { id: "e3", source: "muted1", target: "errCont" },
      ],
    });

    expect(wf.workflow.tags).toEqual(["Debug", "Pin"]);

    const runRes = await executeWorkflowGraph({
      tenantId: "user:resilient-1",
      workflowId: wf.workflow.id,
      version: wf.version,
      triggerType: "manual",
      triggerPayload: { message: "hello" },
    });

    expect(runRes.run.status).toBe("success");
    expect(runRes.steps[1].output).toEqual({ mocked: true, score: 99 });
    expect(runRes.steps[2].status).toBe("skipped");
    expect(runRes.steps[3].status).toBe("error");
    expect(runRes.steps[3].attempt).toBe(2);

    // Single-node step execution executes only the targeted node
    const singleRes = await executeWorkflowGraph({
      tenantId: "user:resilient-1",
      workflowId: wf.workflow.id,
      version: wf.version,
      triggerType: "step_test",
      triggerPayload: { message: "step-only" },
      targetNodeId: "pin1",
    });
    expect(singleRes.steps).toHaveLength(1);
    expect(singleRes.steps[0].nodeId).toBe("pin1");
    expect(singleRes.steps[0].output).toEqual({ mocked: true, score: 99 });
  });

  it("supports Phase 2+3 nodes: sandboxed Code VM, Loop, Merge, Sub-Workflows, Persistent Memory, OAuth2 Vault, Cron, Events, Forms & Evaluations", async () => {
    // 1. Sandboxed JS Code node blocks process/require/prototype and runs safe transforms
    expect(
      executeSandboxedTransformCode({
        codeScript: "return { total: $input.items.length, upper: $trigger.msg.toUpperCase() };",
        input: { items: [1, 2, 3] },
        trigger: { msg: "ok" },
        context: {},
      })
    ).toEqual({ total: 3, upper: "OK" });
    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "return process.env;",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/Disallowed token/i);

    // 2. OAuth2 credential formatting
    const oauthCred = await upsertCredentialForTenant({
      tenantId: "user:p2-tenant",
      createdBy: "p2-tenant",
      name: "Custom REST OAuth2",
      provider: "oauth2_token",
      secretValue: JSON.stringify({ accessToken: "oauth2-tok-999" }),
    });
    expect(await resolveCredentialAuthHeader("user:p2-tenant", oauthCred.id)).toBe(
      "Bearer oauth2-tok-999"
    );

    // 3. Persistent AI Agent Memory + Loop + Code + Email + Form + Cron + Event + Evaluations
    const subWf = await createWorkflowForTenant({
      tenantId: "user:p2-tenant",
      createdBy: "p2-tenant",
      name: "Child Summary Helper",
      nodes: [
        {
          id: "sub_t",
          kind: "trigger_manual",
          label: "Child Start",
          position: { x: 0, y: 0 },
          config: {},
        },
        {
          id: "sub_code",
          kind: "logic_code",
          label: "Child Transform",
          position: { x: 240, y: 0 },
          config: { codeScript: "return { childProcessed: true, input: $trigger };" },
        },
      ],
      edges: [{ id: "se1", source: "sub_t", target: "sub_code" }],
    });

    const parentTpl = WORKFLOW_STARTER_TEMPLATES.find((t) => t.id === "batch-loop-enricher")!;
    const parentWf = await createWorkflowForTenant({
      tenantId: "user:p2-tenant",
      createdBy: "p2-tenant",
      name: "Parent Phase 2+3 Pipeline",
      nodes: [
        ...parentTpl.nodes,
        {
          id: "sub_call",
          kind: "action_subworkflow",
          label: "Invoke Child",
          position: { x: 960, y: 170 },
          config: {
            subWorkflowId: subWf.workflow.id,
            subWorkflowPayloadJson: '{"batch":true}',
          },
        },
      ],
      edges: [
        ...parentTpl.edges,
        { id: "pe_sub", source: "code_loop", target: "sub_call" },
      ],
    });

    const parentRun = await executeWorkflowGraph({
      tenantId: "user:p2-tenant",
      workflowId: parentWf.workflow.id,
      version: parentWf.version,
      triggerType: "manual",
      triggerPayload: { items: ["alpha", "beta"] },
    });
    expect(parentRun.run.status).toBe("success");
    expect((parentRun.run.finalOutput as { finalOutput?: { childProcessed?: boolean } }).finalOutput?.childProcessed).toBe(
      true
    );

    // 4. Persistent AI Agent memory persisted to store (survives across calls)
    const starterTriage = WORKFLOW_STARTER_TEMPLATES[0];
    const memWf = await createWorkflowForTenant({
      tenantId: "user:p2-mem",
      createdBy: "p2-mem",
      name: "Persistent Memory Agent",
      nodes: starterTriage.nodes,
      edges: starterTriage.edges,
    });
    await executeWorkflowGraph({
      tenantId: "user:p2-mem",
      workflowId: memWf.workflow.id,
      version: memWf.version,
      triggerType: "manual",
      triggerPayload: { message: "Urgent onboarding thread turn 1" },
    });
    const savedTurns = await loadAgentMemoryTurns(
      "user:p2-mem",
      `user:p2-mem::${memWf.workflow.id}::triage-thread`
    );
    expect(savedTurns.length).toBeGreaterThanOrEqual(2);

    // 5. Cron + Internal RoleLoop Event dispatch (Published only) + Hosted Form lookup
    const cronWf = await createWorkflowForTenant({
      tenantId: "user:p2-auto",
      createdBy: "p2-auto",
      name: "Every Minute Cron & Event",
      nodes: [
        {
          id: "cron_every_min",
          kind: "trigger_cron",
          label: "Every Min",
          position: { x: 0, y: 0 },
          config: { cronExpression: "* * * * *" },
        },
        {
          id: "evt_task",
          kind: "trigger_event",
          label: "Task Submitted",
          position: { x: 0, y: 120 },
          config: { eventName: "task_submitted" },
        },
        {
          id: "form_pub",
          kind: "trigger_form",
          label: "Public Form",
          position: { x: 0, y: 240 },
          config: {
            formTitle: "Intake Form",
            formFields: [{ name: "email", label: "Email", type: "email", required: true }],
          },
        },
        {
          id: "out_auto",
          kind: "action_output",
          label: "Out",
          position: { x: 300, y: 120 },
          config: { outputTemplateJson: '{"ok":true}' },
        },
      ],
      edges: [{ id: "ae1", source: "cron_every_min", target: "out_auto" }],
    });
    await saveWorkflowRevision({
      tenantId: "user:p2-auto",
      workflowId: cronWf.workflow.id,
      status: "published",
    });

    // Test at :59.500Z boundary to guard against the +1000ms cron-parser minute-jump regression
    const cronNow = new Date("2026-12-20T15:27:59.500Z");
    const cronPass1 = await runDueCronWorkflows(cronNow);
    expect(cronPass1.executed).toBeGreaterThanOrEqual(1);
    const cronPass2 = await runDueCronWorkflows(cronNow);
    expect(cronPass2.executed).toBe(0); // Idempotent within same minute slot

    const evtTriggered = await dispatchRoleLoopWorkflowEvent("user:p2-auto", "task_submitted", {
      taskId: "t-101",
    });
    expect(evtTriggered).toBe(1);

    const formWh = await getOrCreateWebhookForWorkflow("user:p2-auto", cronWf.workflow.id);
    expect(formWh).not.toBeNull();
    const formLookup = await lookupPublishedFormByPathToken(formWh!.webhook.pathToken);
    expect(formLookup?.formNode.config.formTitle).toBe("Intake Form");

    // 6. Evaluations endpoint batch scoring
    const proEvalReg = registerStudent({
      name: "Eval Pro",
      email: "eval-pro@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const evalProUser = activateStudentProSubscription({
      userId: proEvalReg.user.id,
      razorpayOrderId: "order_wf_eval",
      razorpayPaymentId: "pay_wf_eval",
      durationDays: 30,
    });
    const evalCookie = `roleloop_session=${signSessionToken({
      id: evalProUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;
    const evalSeedRes = await getWorkflows(
      authedReq("http://localhost/api/workflows", "GET", evalCookie)
    );
    const evalSeedJson = (await evalSeedRes.json()) as { activeWorkflow: { id: string } };
    const evalPost = await postWorkflowEval(
      authedReq(
        `http://localhost/api/workflows/${evalSeedJson.activeWorkflow.id}/eval`,
        "POST",
        evalCookie,
        {
          cases: [
            {
              id: "c1",
              name: "Urgent keyword matches high priority branch",
              inputJson: '{"message":"Urgent outage by Friday"}',
              expectedContains: "high",
            },
          ],
        }
      ),
      { params: Promise.resolve({ id: evalSeedJson.activeWorkflow.id }) }
    );
    expect(evalPost.status).toBe(200);
    const evalPostJson = (await evalPost.json()) as { passedCount: number; total: number };
    expect(evalPostJson.passedCount).toBe(1);
    expect(evalPostJson.total).toBe(1);

    // 7. Per-actor rate limiting inside a shared Org tenant ensures 30 runs by student A do not block student B
    for (let i = 0; i < 30; i += 1) {
      expect(await checkDistributedRateLimit("wf-run:org:campus-3k:stu-a", 30, 60_000)).toBe(true);
    }
    expect(await checkDistributedRateLimit("wf-run:org:campus-3k:stu-a", 30, 60_000)).toBe(false);
    expect(await checkDistributedRateLimit("wf-run:org:campus-3k:stu-b", 30, 60_000)).toBe(true);
  });

  it("auto-resolves the newest tenant Vault credential by provider and sanitizes legacy starter branding", async () => {
    await upsertCredentialForTenant({
      tenantId: "user:vault-auto",
      createdBy: "vault-auto",
      name: "Old Flash Key",
      provider: "flash_api",
      secretValue: "AIzaOldSecret1111",
    });
    const newer = await upsertCredentialForTenant({
      tenantId: "user:vault-auto",
      createdBy: "vault-auto",
      name: "Latest Flash Key",
      provider: "flash_api",
      secretValue: "AIzaLatestSecret2222",
    });

    const resolved = await resolveDefaultSecretForTenantProvider("user:vault-auto", "flash_api");
    expect(resolved).not.toBeNull();
    expect(resolved?.id).toBe(newer.id);
    expect(resolved?.secret).toBe("AIzaLatestSecret2222");
    expect(await resolveDefaultSecretForTenantProvider("user:vault-auto", "messages_v1")).toBeNull();
    expect(await resolveDefaultSecretForTenantProvider("user:other-tenant", "flash_api")).toBeNull();
  });

  it("provides 20 unique, valid categorized realistic AI agent templates", () => {
    expect(WORKFLOW_STARTER_TEMPLATES).toHaveLength(20);
    const ids = new Set(WORKFLOW_STARTER_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(20);
    for (const tpl of WORKFLOW_STARTER_TEMPLATES) {
      expect(tpl.category).toBeTruthy();
      expect(tpl.nodes.length).toBeGreaterThanOrEqual(2);
      expect(tpl.edges.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("extracts readable replies cleanly and resolves dynamic per-sender memoryKey expressions", async () => {
    const extracted = extractAgentReplyPayload(
      { status: "ok" },
      {
        object: {
          reply: "Hello Aarav, I remembered your Backend goal!",
          priority: "high",
          summary: "Personalized response",
        },
      }
    );
    expect(extracted.replyText).toBe("Hello Aarav, I remembered your Backend goal!");
    expect(extracted.priority).toBe("high");

    const wf = await createWorkflowForTenant({
      tenantId: "user:chat-mem-1",
      createdBy: "chat-mem-1",
      name: "WhatsApp Dynamic Memory Test",
      nodes: [
        {
          id: "t1",
          kind: "trigger_webhook",
          label: "WhatsApp Webhook",
          position: { x: 0, y: 0 },
          config: {},
        },
        {
          id: "ag1",
          kind: "ai_agent",
          label: "Support Agent",
          position: { x: 250, y: 0 },
          config: {
            provider: "flash_api",
            memoryEnabled: true,
            memoryKey: "whatsapp:{{trigger.body.From}}",
            systemPrompt: "Be helpful.",
            userPrompt: "User {{trigger.body.From}} says: {{trigger.body.Body}}",
          },
        },
      ],
      edges: [{ id: "e1", source: "t1", target: "ag1" }],
    });

    const runA = await executeWorkflowGraph({
      tenantId: "user:chat-mem-1",
      workflowId: wf.workflow.id,
      version: wf.version,
      triggerType: "webhook",
      triggerPayload: {
        body: {
          From: "+919900112233",
          Body: "My favorite stack is Java.",
        },
      },
    });
    expect(runA.run.status).toBe("success");
    const waTurns = await loadAgentMemoryTurns(
      "user:chat-mem-1",
      `user:chat-mem-1::${wf.workflow.id}::whatsapp:+919900112233`
    );
    expect(waTurns).toHaveLength(2);
    expect(waTurns[0]?.content).toContain("+919900112233");

    const wfB = await createWorkflowForTenant({
      tenantId: "user:chat-mem-2",
      createdBy: "chat-mem-2",
      name: "Chat Session Isolation Test",
      nodes: [
        {
          id: "t1",
          kind: "trigger_webhook",
          label: "Chat Webhook",
          position: { x: 0, y: 0 },
          config: {},
        },
        {
          id: "ag1",
          kind: "ai_agent",
          label: "Chat Agent",
          position: { x: 250, y: 0 },
          config: {
            provider: "flash_api",
            memoryEnabled: true,
            memoryKey: "web-chat",
            systemPrompt: "Be helpful.",
            userPrompt: "User says: {{trigger.body.Body}}",
          },
        },
      ],
      edges: [{ id: "e1", source: "t1", target: "ag1" }],
    });

    const runB = await executeWorkflowGraph({
      tenantId: "user:chat-mem-2",
      workflowId: wfB.workflow.id,
      version: wfB.version,
      triggerType: "webhook",
      triggerPayload: {
        body: {
          chatSessionId: "sess_99",
          Body: "Hi from another user",
        },
      },
    });
    expect(runB.run.status).toBe("success");
    const chatTurns = await loadAgentMemoryTurns(
      "user:chat-mem-2",
      `user:chat-mem-2::${wfB.workflow.id}::web-chat:sess_99`
    );
    expect(chatTurns).toHaveLength(2);
    expect(chatTurns[0]?.content).toContain("Hi from another user");

    // Verify all 20 templates have zero legacy api.roleloop.in placeholders and WhatsApp template runs cleanly
    const serializedTpls = JSON.stringify(WORKFLOW_STARTER_TEMPLATES);
    expect(serializedTpls).not.toContain("api.roleloop.in");
    const waTpl = WORKFLOW_STARTER_TEMPLATES.find((t) => t.id === "whatsapp-support-agent")!;
    const waWf = await createWorkflowForTenant({
      tenantId: "user:wa-e2e-1",
      createdBy: "wa-e2e-1",
      name: waTpl.name,
      nodes: waTpl.nodes,
      edges: waTpl.edges,
    });
    const waRun = await executeWorkflowGraph({
      tenantId: "user:wa-e2e-1",
      workflowId: waWf.workflow.id,
      version: waWf.version,
      triggerType: "manual",
      triggerPayload: {
        body: { From: "+919876543210", ProfileName: "Aarav", Body: "Where is my certificate?" },
      },
    });
    expect(waRun.run.status).toBe("success");

    // Verify legacy saved HTTP POST to api.roleloop.in/api/health also executes cleanly via built-in sink
    const legacyHttpWf = await createWorkflowForTenant({
      tenantId: "user:legacy-sink-1",
      createdBy: "legacy-sink-1",
      name: "Legacy Health Post Sink",
      nodes: [
        { id: "t1", kind: "trigger_manual", label: "Trigger", position: { x: 0, y: 0 }, config: {} },
        {
          id: "h1",
          kind: "action_http",
          label: "Legacy Reply",
          position: { x: 250, y: 0 },
          config: {
            httpMethod: "POST",
            httpUrl: "https://api.roleloop.in/api/health",
            httpBodyJson: '{"to":"+919876543210","body":"Hello"}',
          },
        },
      ],
      edges: [{ id: "e1", source: "t1", target: "h1" }],
    });
    const legacyRun = await executeWorkflowGraph({
      tenantId: "user:legacy-sink-1",
      workflowId: legacyHttpWf.workflow.id,
      version: legacyHttpWf.version,
      triggerType: "manual",
      triggerPayload: { ok: true },
    });
    expect(legacyRun.run.status).toBe("success");
    expect((legacyRun.steps[1]?.output as { simulatedSink?: boolean })?.simulatedSink).toBe(true);
  });

  it("resolves authentic service brand icons for WhatsApp, GitHub, Email, JS, AI Agent, and custom overrides", async () => {
    expect(
      resolveNodeVisualIdentity({ kind: "trigger_webhook", label: "WhatsApp Webhook" }).iconId
    ).toBe("whatsapp");
    expect(
      resolveNodeVisualIdentity({ kind: "action_output", label: "Send WhatsApp Reply" }).iconId
    ).toBe("whatsapp");
    expect(
      resolveNodeVisualIdentity({ kind: "trigger_webhook", label: "GitHub PR Trigger" }).iconId
    ).toBe("github");
    expect(
      resolveNodeVisualIdentity({ kind: "action_email", label: "Send Confirmation Email" }).iconId
    ).toBe("email");
    expect(
      resolveNodeVisualIdentity({ kind: "logic_code", label: "Format Digest" }).iconId
    ).toBe("javascript");
    expect(
      resolveNodeVisualIdentity({
        kind: "ai_agent",
        label: "WhatsApp Support Agent",
        config: { provider: "chat_v1", model: "openai/gpt-oss-20b" },
      }).iconId
    ).toBe("ai_lightning");
    expect(
      resolveNodeVisualIdentity({
        kind: "action_http",
        label: "Custom Step",
        config: { brandIcon: "slack" },
      }).iconId
    ).toBe("slack");
    expect(WORKFLOW_ICON_CHOICES.length).toBeGreaterThanOrEqual(15);

    // Creating a new blank workflow without templateId returns an empty canvas (0 nodes, 0 edges)
    const blankReg = registerStudent({
      name: "Blank Builder",
      email: "blank-wf@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const blankUser = activateStudentProSubscription({
      userId: blankReg.user.id,
      razorpayOrderId: "order_blank_1",
      razorpayPaymentId: "pay_blank_1",
      durationDays: 30,
    });
    const blankCookie = `roleloop_session=${signSessionToken({
      id: blankUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;
    const blankRes = await postWorkflows(
      authedReq("http://localhost/api/workflows", "POST", blankCookie, {
        name: "My Blank WhatsApp Flow",
        nodes: [],
        edges: [],
      })
    );
    expect(blankRes.status).toBe(200);
    const blankJson = (await blankRes.json()) as {
      ok: boolean;
      version: { nodes: unknown[]; edges: unknown[] };
    };
    expect(blankJson.ok).toBe(true);
    expect(blankJson.version.nodes).toHaveLength(0);
    expect(blankJson.version.edges).toHaveLength(0);

    // Smart Channel Presets automatically fill WhatsApp payload, AI prompt, Memory Key & actual AI Agent ID in Reply JSON
    const waTrigNode = {
      id: "trig_wa1",
      kind: "trigger_webhook" as const,
      label: "Webhook Trigger",
      position: { x: 0, y: 0 },
      config: {},
    };
    const trigPatch = buildChannelPresetPatch({
      preset: "whatsapp",
      node: waTrigNode,
      allNodes: [waTrigNode],
    });
    expect(trigPatch.label).toBe("WhatsApp Webhook");
    expect(trigPatch.config?.brandIcon).toBe("whatsapp");
    expect(trigPatch.config?.samplePayloadJson).toContain("+919876543210");

    const updatedTrigNode = { ...waTrigNode, ...trigPatch, config: trigPatch.config ?? {} };
    const aiPalette = WORKFLOW_NODE_PALETTE.find((p) => p.kind === "ai_agent")!;
    const smartAgent = buildSmartNodeDefaultsForAdd(aiPalette, [updatedTrigNode]);
    expect(smartAgent.config.userPrompt).toContain("{{trigger.body.Body}}");
    expect(smartAgent.config.memoryEnabled).toBe(true);
    expect(smartAgent.config.memoryKey).toBe("{{trigger.body.From}}");
    expect(smartAgent.config.structuredJson).toBe(false);

    const outPalette = WORKFLOW_NODE_PALETTE.find((p) => p.kind === "action_output")!;
    const smartOutput = buildSmartNodeDefaultsForAdd(outPalette, [
      updatedTrigNode,
      {
        id: "agent_ovul",
        kind: "ai_agent",
        label: smartAgent.label,
        position: { x: 300, y: 0 },
        config: smartAgent.config,
      },
    ]);
    expect(smartOutput.label).toBe("Send WhatsApp Reply");
    expect(smartOutput.config.brandIcon).toBe("whatsapp");
    expect(smartOutput.config.outputTemplateJson).toContain("{{agent_ovul.output.text}}");
    expect(smartOutput.config.outputTemplateJson).toContain("{{trigger.body.From}}");
  });

  it("supports $0 Knowledge Base chunking & TF-IDF/BM25 retrieval both as sub-node and pipeline step", async () => {
    const longPolicy = [
      "Shipping Policy: Domestic orders ship within 3 business days via express courier. International delivery takes 7 to 12 business days depending on customs clearance.",
      "Refund Policy: Customers can request a 100% full refund within 14 calendar days of purchase if course modules are under 20% completed. Refunds process in 5 business days.",
      "Support Hours: Our student mentor desk operates Monday through Friday from 9:00 AM to 6:00 PM IST.",
    ].join(" ".repeat(8));

    const chunks = chunkKnowledgeDocuments({
      knowledgeText: longPolicy,
      knowledgeDocs: [
        {
          name: "faq.md",
          content:
            "Enterprise Campus Licensing: Colleges receive 14-seat squads, placement analytics, and dedicated sprint mentors.",
        },
      ],
      chunkSize: 300,
      overlap: 50,
    });
    expect(chunks.length).toBeGreaterThanOrEqual(3);

    const refundMatches = retrieveKnowledgeChunks({
      query: "How many days do I have to get a refund?",
      knowledgeText: longPolicy,
      knowledgeDocs: [
        {
          name: "faq.md",
          content: "Enterprise Campus Licensing includes 14-seat squads.",
        },
      ],
      topK: 2,
    });
    expect(refundMatches.length).toBeGreaterThanOrEqual(1);
    expect(refundMatches[0].text.toLowerCase()).toContain("refund");

    // 1. Sub-node attached to AI Agent
    const ragSubWf = await createWorkflowForTenant({
      tenantId: "user:rag-sub-1",
      createdBy: "rag-sub-1",
      name: "RAG Support Bot",
      nodes: [
        {
          id: "t1",
          kind: "trigger_manual",
          label: "Trigger",
          position: { x: 0, y: 0 },
          config: {},
        },
        {
          id: "kb1",
          kind: "sub_knowledge",
          label: "Policy Docs",
          position: { x: 250, y: 180 },
          config: {
            knowledgeText:
              "Refund Policy: Full refund within 14 days.\nCertificate Policy: Awarded upon 100% sprint completion.",
            knowledgeDocs: [{ name: "pricing.txt", content: "Pro plan costs ₹199 per month." }],
            knowledgeTopK: 2,
          },
        },
        {
          id: "ag1",
          kind: "ai_agent",
          label: "Grounded Agent",
          position: { x: 250, y: 0 },
          config: {
            provider: "flash_api",
            systemPrompt: "Answer using knowledge base.",
            userPrompt: "{{trigger.message}}",
            structuredJson: true,
          },
        },
      ],
      edges: [
        { id: "e1", source: "t1", target: "ag1" },
        { id: "ekb", source: "kb1", target: "ag1", targetHandle: "sub_knowledge" },
      ],
    });

    const ragRun = await executeWorkflowGraph({
      tenantId: "user:rag-sub-1",
      workflowId: ragSubWf.workflow.id,
      version: ragSubWf.version,
      triggerType: "manual",
      triggerPayload: { message: "What is the refund policy?" },
    });
    expect(ragRun.run.status).toBe("success");
    const agentOut = ragRun.steps.find((s) => s.nodeId === "ag1")?.output as {
      text: string;
      knowledgeMatches?: Array<{ text: string; score: number }>;
    };
    expect(agentOut.knowledgeMatches?.length).toBeGreaterThanOrEqual(1);
    expect(agentOut.knowledgeMatches?.[0]?.text).toContain("Refund Policy");
    expect(agentOut.text).toContain("Refund Policy");

    // 2. Direct pipeline node execution (trigger -> sub_knowledge -> ai_agent)
    const pipeWf = await createWorkflowForTenant({
      tenantId: "user:rag-pipe-1",
      createdBy: "rag-pipe-1",
      name: "Pipeline RAG Flow",
      nodes: [
        { id: "t1", kind: "trigger_manual", label: "Trigger", position: { x: 0, y: 0 }, config: {} },
        {
          id: "kb_pipe",
          kind: "sub_knowledge",
          label: "Retrieve Docs",
          position: { x: 220, y: 0 },
          config: {
            knowledgeText: "Certificate Policy: Issued immediately after final demo.",
            knowledgeQueryExpr: "{{trigger.message}}",
            knowledgeTopK: 2,
          },
        },
        {
          id: "ag_pipe",
          kind: "ai_agent",
          label: "Agent",
          position: { x: 450, y: 0 },
          config: { provider: "flash_api", userPrompt: "{{trigger.message}}", structuredJson: false },
        },
      ],
      edges: [
        { id: "ep1", source: "t1", target: "kb_pipe" },
        { id: "ep2", source: "kb_pipe", target: "ag_pipe" },
      ],
    });
    const pipeRun = await executeWorkflowGraph({
      tenantId: "user:rag-pipe-1",
      workflowId: pipeWf.workflow.id,
      version: pipeWf.version,
      triggerType: "manual",
      triggerPayload: { message: "When is my certificate issued?" },
    });
    expect(pipeRun.run.status).toBe("success");
    const kbStepOut = pipeRun.steps.find((s) => s.nodeId === "kb_pipe")?.output as {
      matchCount: number;
      matches: Array<{ text: string }>;
    };
    expect(kbStepOut.matchCount).toBe(1);
    expect(kbStepOut.matches[0].text).toContain("Certificate Policy");
  });

  it("pauses at Human Approval Gate, enforces tenant isolation on approve/reject, and resumes downstream nodes", async () => {
    const proReg = registerStudent({
      name: "Approval Owner",
      email: "approval-owner@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const proUser = activateStudentProSubscription({
      userId: proReg.user.id,
      razorpayOrderId: "order_appr_1",
      razorpayPaymentId: "pay_appr_1",
      durationDays: 30,
    });
    const ownerCookie = `roleloop_session=${signSessionToken({
      id: proUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;

    const otherReg = registerStudent({
      name: "Other Tenant",
      email: "approval-other@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const otherUser = activateStudentProSubscription({
      userId: otherReg.user.id,
      razorpayOrderId: "order_appr_2",
      razorpayPaymentId: "pay_appr_2",
      durationDays: 30,
    });
    const otherCookie = `roleloop_session=${signSessionToken({
      id: otherUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;

    const wfRes = await postWorkflows(
      authedReq("http://localhost/api/workflows", "POST", ownerCookie, {
        name: "Approval Gated Alert",
        nodes: [
          {
            id: "t1",
            kind: "trigger_manual",
            label: "Trigger",
            position: { x: 0, y: 0 },
            config: { samplePayloadJson: '{"message":"Send announcement to cohort"}' },
          },
          {
            id: "gate1",
            kind: "logic_approval",
            label: "Lead Review Gate",
            position: { x: 250, y: 0 },
            config: {
              approvalTitle: "Confirm Cohort Announcement",
              approvalMessage: "Check {{trigger.message}}",
            },
          },
          {
            id: "act1",
            kind: "action_roleloop",
            label: "Publish Note",
            position: { x: 500, y: 0 },
            config: { roleloopAction: "save_note", roleloopPayload: "Approved: {{trigger.message}}" },
          },
        ],
        edges: [
          { id: "e1", source: "t1", target: "gate1" },
          { id: "e2", source: "gate1", target: "act1" },
        ],
      })
    );
    const wfJson = (await wfRes.json()) as { workflow: { id: string } };
    const wfId = wfJson.workflow.id;

    // 1. Run pauses at logic_approval; downstream action_roleloop has not run yet
    const pausedRes = await postWorkflowRun(
      authedReq(`http://localhost/api/workflows/${wfId}/run`, "POST", ownerCookie, {
        triggerPayload: { message: "Launch Sprint 2" },
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(pausedRes.status).toBe(200);
    const pausedJson = (await pausedRes.json()) as {
      run: { id: string; status: string };
      steps: Array<{ nodeId: string; status: string }>;
    };
    expect(pausedJson.run.status).toBe("awaiting_approval");
    expect(pausedJson.steps.some((s) => s.nodeId === "act1")).toBe(false);

    // 2. Cross-tenant approval attempt is rejected with 404
    const crossApprove = await postApproveRun(
      authedReq(
        `http://localhost/api/workflows/${wfId}/runs/${pausedJson.run.id}/approve`,
        "POST",
        otherCookie,
        { decision: "approve" }
      ),
      { params: Promise.resolve({ id: wfId, runId: pausedJson.run.id }) }
    );
    expect(crossApprove.status).toBe(404);

    // 3. Owner approves -> downstream action_roleloop executes cleanly
    const okApprove = await postApproveRun(
      authedReq(
        `http://localhost/api/workflows/${wfId}/runs/${pausedJson.run.id}/approve`,
        "POST",
        ownerCookie,
        { decision: "approve", note: "Looks good!" }
      ),
      { params: Promise.resolve({ id: wfId, runId: pausedJson.run.id }) }
    );
    expect(okApprove.status).toBe(200);
    const resumedJson = (await okApprove.json()) as {
      run: { status: string };
      steps: Array<{ nodeId: string; status: string }>;
    };
    expect(resumedJson.run.status).toBe("success");
    expect(resumedJson.steps.some((s) => s.nodeId === "act1" && s.status === "success")).toBe(true);

    // 4. Reject flow marks run rejected without running downstream node
    const paused2Res = await postWorkflowRun(
      authedReq(`http://localhost/api/workflows/${wfId}/run`, "POST", ownerCookie, {
        triggerPayload: { message: "Risky broadcast" },
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    const paused2Json = (await paused2Res.json()) as { run: { id: string } };
    const rejRes = await postApproveRun(
      authedReq(
        `http://localhost/api/workflows/${wfId}/runs/${paused2Json.run.id}/approve`,
        "POST",
        ownerCookie,
        { decision: "reject", note: "Wait until Monday" }
      ),
      { params: Promise.resolve({ id: wfId, runId: paused2Json.run.id }) }
    );
    expect(rejRes.status).toBe(200);
    const rejJson = (await rejRes.json()) as {
      run: { status: string; errorMessage?: string };
      steps: Array<{ nodeId: string; status: string }>;
    };
    expect(rejJson.run.status).toBe("rejected");
    expect(rejJson.run.errorMessage).toContain("Wait until Monday");
    expect(rejJson.steps.some((s) => s.nodeId === "act1")).toBe(false);
  });

  it("strips credentials on JSON export/import, serves safe widget JS for published flows, captures live webhooks, and runs A/B evals", async () => {
    // 1. Export strips all credentialIds; import validates schema and strips credentials
    const exported = exportWorkflowToPortableJson({
      name: "Portable Flow",
      description: "Test export",
      tags: ["Support"],
      nodes: [
        {
          id: "ag1",
          kind: "ai_agent",
          label: "Agent",
          position: { x: 10, y: 20 },
          config: { credentialId: "cred_secret_123", model: "roleloop-flash" },
        },
        {
          id: "http1",
          kind: "action_http",
          label: "HTTP",
          position: { x: 250, y: 20 },
          config: { httpCredentialId: "cred_http_999", mcpCredentialId: "cred_mcp_888" },
        },
      ],
      edges: [{ id: "e1", source: "ag1", target: "http1" }],
    });
    const serializedExport = JSON.stringify(exported);
    expect(serializedExport).not.toContain("cred_secret_123");
    expect(serializedExport).not.toContain("cred_http_999");
    expect(serializedExport).not.toContain("cred_mcp_888");
    expect(exported.description).toBe("Test export");

    const badImport = validateAndParseImportedWorkflowJson('{"nodes":[{"id":"1","kind":"invalid_kind"}]}');
    expect(badImport.ok).toBe(false);

    const goodImport = validateAndParseImportedWorkflowJson(serializedExport);
    expect(goodImport.ok).toBe(true);

    // 2. Widget script endpoint (404 when missing/unpublished -> 200 JS when published) + Webhook Capture + A/B Eval
    const proReg = registerStudent({
      name: "Widget & Eval User",
      email: "widget-eval@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const proUser = activateStudentProSubscription({
      userId: proReg.user.id,
      razorpayOrderId: "order_wid_1",
      razorpayPaymentId: "pay_wid_1",
      durationDays: 30,
    });
    const cookie = `roleloop_session=${signSessionToken({
      id: proUser.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;

    const wfSeed = await getWorkflows(authedReq("http://localhost/api/workflows", "GET", cookie));
    const wfSeedJson = (await wfSeed.json()) as { activeWorkflow: { id: string } };
    const wfId = wfSeedJson.activeWorkflow.id;

    const whCreate = await postWorkflowWebhook(
      authedReq(`http://localhost/api/workflows/${wfId}/webhook`, "POST", cookie, { rotate: true }),
      { params: Promise.resolve({ id: wfId }) }
    );
    const whJson = (await whCreate.json()) as {
      webhook: { pathToken: string };
      plainHmacSecret: string;
    };
    const pathToken = whJson.webhook.pathToken;

    // Missing token -> 404
    const missingWidget = await getWidgetScript(
      new Request("http://localhost/api/workflows/widget/does-not-exist"),
      { params: Promise.resolve({ pathToken: "does-not-exist" }) }
    );
    expect(missingWidget.status).toBe(404);

    // Draft workflow -> 404
    const draftWidget = await getWidgetScript(
      new Request(`http://localhost/api/workflows/widget/${pathToken}`),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(draftWidget.status).toBe(404);

    // Publish -> 200 JavaScript widget
    await patchWorkflowById(
      authedReq(`http://localhost/api/workflows/${wfId}`, "PATCH", cookie, { status: "published" }),
      { params: Promise.resolve({ id: wfId }) }
    );
    const liveWidget = await getWidgetScript(
      new Request(`https://www.roleloop.in/api/workflows/widget/${pathToken}`),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(liveWidget.status).toBe(200);
    expect(liveWidget.headers.get("content-type")).toContain("application/javascript");
    const widgetJs = await liveWidget.text();
    expect(widgetJs).toContain("/api/webhooks/workflows/");
    expect(widgetJs).toContain("/chat/");

    // Unsigned raw webhook call when HMAC secret is configured is rejected with 401
    const unsignedHookRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Unsigned attempt" }),
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(unsignedHookRes.status).toBe(401);

    // Spoofed X-RoleLoop-Source: public-chat from external / script origin is rejected with 401
    const spoofedSourceRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-source": "public-chat",
          origin: "https://attacker.example",
        },
        body: JSON.stringify({ message: "Spoofed public-chat" }),
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(spoofedSourceRes.status).toBe(401);

    // Same-origin public-chat with an invalid signature is still strictly rejected with 401
    const badSigPublicChatRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-source": "public-chat",
          origin: "http://localhost",
          "x-roleloop-signature": "sha256=deadbeef",
        },
        body: JSON.stringify({ message: "Bad sig public-chat" }),
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(badSigPublicChatRes.status).toBe(401);

    // Live webhook capture stores payload on webhook metadata when signed with valid HMAC
    const livePayload = JSON.stringify({ message: "Urgent live capture test" });
    const liveTs = String(Date.now());
    const liveSig = crypto
      .createHmac("sha256", whJson.plainHmacSecret)
      .update(`${liveTs}.${livePayload}`)
      .digest("hex");
    const liveHookRes = await postPublicWebhook(
      new Request(`http://localhost/api/webhooks/workflows/${pathToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-roleloop-timestamp": liveTs,
          "x-roleloop-signature": `sha256=${liveSig}`,
        },
        body: livePayload,
      }),
      { params: Promise.resolve({ pathToken }) }
    );
    expect(liveHookRes.status).toBe(200);
    const whInfoAfter = await getOrCreateWebhookForWorkflow(`user:${proUser.id}`, wfId, false);
    expect((whInfoAfter?.webhook.lastCapturedPayload as { message?: string })?.message).toBe(
      "Urgent live capture test"
    );

    // A/B Compare Mode in Evaluations
    const abRes = await postWorkflowEval(
      authedReq(`http://localhost/api/workflows/${wfId}/eval`, "POST", cookie, {
        cases: [
          {
            id: "ab1",
            name: "Urgent ticket",
            inputJson: '{"message":"Urgent outage"}',
            expectedContains: "high",
          },
        ],
        variantA: { label: "Prompt A", systemPrompt: "Classify priority." },
        variantB: { label: "Prompt B", systemPrompt: "Classify priority and summarize." },
      }),
      { params: Promise.resolve({ id: wfId }) }
    );
    expect(abRes.status).toBe(200);
    const abJson = (await abRes.json()) as {
      ok: boolean;
      summaryA: { label: string; passRatePct: number; avgLatencyMs: number; totalTokens: number };
      summaryB: { label: string; passRatePct: number; avgLatencyMs: number; totalTokens: number };
      results: unknown[];
      resultsB: unknown[];
    };
    expect(abJson.ok).toBe(true);
    expect(abJson.summaryA.label).toBe("Prompt A");
    expect(abJson.summaryB.label).toBe("Prompt B");
    expect(abJson.summaryB.passRatePct).toBe(100);
    expect(abJson.results).toHaveLength(1);
    expect(abJson.resultsB).toHaveLength(1);
  });

  it("enforces security hardening: pure-JS code sandbox, IPv6/CGNAT SSRF guard, BYOK baseUrl lock, cron 403, and email relay protection", async () => {
    // 1. Pure-JS code sandbox supports templates, regex split, map/filter, Date without node:vm
    const complexOut = executeSandboxedTransformCode({
      codeScript:
        "const text = String($input.text || $trigger.message || '');\nconst words = text.trim().split(/\\s+/).filter(Boolean);\nreturn { count: words.length, tags: words.map(w => `#${w.toUpperCase()}`), ts: new Date().toISOString() };",
      input: { text: "hello   world" },
      trigger: {},
      context: {},
    }) as { count: number; tags: string[]; ts: string };
    expect(complexOut.count).toBe(2);
    expect(complexOut.tags).toEqual(["#HELLO", "#WORLD"]);
    expect(complexOut.ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    // Computed constructor escape blocked at runtime
    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "const k = 'cons' + 'tructor'; return $input[k];",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/Disallowed token/i);

    // OOM .repeat() and nested-quantifier ReDoS patterns blocked in code sandbox
    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "return 'a'.repeat(100000);",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/maximum safe workflow limit/i);

    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "const s = 'a'.repeat(500); return s.repeat(500);",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/maximum safe workflow limit/i);

    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "return 'aaaaaaaaaaaaaaaaaaaa!'.match(/(a+)+$/);",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/Unsafe regular expression/i);

    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "return 'aaaaaaaaaaaaaaaaaaaa!'.match('(a+)+$');",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/Unsafe regular expression/i);

    expect(() =>
      executeSandboxedTransformCode({
        codeScript: "return " + "(".repeat(50) + "1" + ")".repeat(50) + ";",
        input: {},
        trigger: {},
        context: {},
      })
    ).toThrow(/nesting depth/i);

    // 2. IPv6 & CGNAT SSRF targets blocked
    expect(() => assertSafePublicTargetUrl("http://[::1]:8080/admin")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://[::ffff:127.0.0.1]/secret")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://[fc00::1]/internal")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://[fe80::1]/link-local")).toThrow(/Blocked/i);
    expect(() => assertSafePublicTargetUrl("http://100.64.0.1/cgnat")).toThrow(/Blocked/i);

    // 3. Server-env API key cannot be exfiltrated via custom baseUrl
    const prevOpenAi = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-test-server-secret";
    try {
      await expect(
        runWorkflowAgent({
          tenantId: "user:exfil-test",
          workflowId: "wf-exfil",
          nodeId: "ag1",
          config: {
            provider: "chat_v1",
            baseUrl: "https://evil.example.com/v1",
          },
          resolvedSystemPrompt: "hi",
          resolvedUserPrompt: "test",
        })
      ).rejects.toThrow(/BYOK/i);
    } finally {
      if (prevOpenAi === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevOpenAi;
    }

    // 4. Cron tick rejects unauthenticated (401) and student sessions (403), allows superadmin (200)
    const unauthCron = await postCronTick(new Request("http://localhost/api/workflows/cron/tick", { method: "POST" }));
    expect(unauthCron.status).toBe(401);

    const stuCronCookie = `roleloop_session=${signSessionToken({
      id: "stu-cron-1",
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 86_400_000,
    })}`;
    const stuCronRes = await postCronTick(
      authedReq("http://localhost/api/workflows/cron/tick", "POST", stuCronCookie)
    );
    expect(stuCronRes.status).toBe(403);

    const adminCronCookie = `roleloop_session=${signSessionToken({
      id: "admin-1",
      type: "superadmin",
    })}`;
    const adminCronRes = await postCronTick(
      authedReq("http://localhost/api/workflows/cron/tick", "POST", adminCronCookie)
    );
    expect(adminCronRes.status).toBe(200);

    // 5. Student action_email simulates external addresses instead of relaying spam
    const mailReg = registerStudent({
      name: "Mail Tester",
      email: "owner@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const emailWf = await createWorkflowForTenant({
      tenantId: `user:${mailReg.user.id}`,
      createdBy: mailReg.user.id,
      name: "External Email Guard Test",
      nodes: [
        { id: "t1", kind: "trigger_manual", label: "Trigger", position: { x: 0, y: 0 }, config: {} },
        {
          id: "em1",
          kind: "action_email",
          label: "Send External",
          position: { x: 250, y: 0 },
          config: {
            emailTo: "victim@external-company.com",
            emailSubject: "Hello",
            emailBody: "Body",
          },
        },
      ],
      edges: [{ id: "e1", source: "t1", target: "em1" }],
    });
    const emailRun = await executeWorkflowGraph({
      tenantId: `user:${mailReg.user.id}`,
      workflowId: emailWf.workflow.id,
      version: emailWf.version,
      triggerType: "manual",
      triggerPayload: {},
    });
    expect(emailRun.run.status).toBe("success");
    const emailOut = emailRun.steps[1]?.output as { sent?: boolean; simulated?: boolean; provider?: string };
    expect(emailOut.sent).toBe(false);
    expect(emailOut.simulated).toBe(true);
    expect(emailOut.provider).toBe("sandbox_preview");
  });

  it("returns 400 JSON when running a blank workflow and cleans up runs/logs on delete", async () => {
    const reg = registerStudent({
      name: "Delete Test Pro",
      email: "del-wf@roleloop.in",
      isIndividualLearner: true,
      password: "Password123!",
      emailVerified: true,
    });
    const pro = activateStudentProSubscription({
      userId: reg.user.id,
      razorpayOrderId: "order_del_wf",
      razorpayPaymentId: "pay_del_wf",
      durationDays: 30,
    });
    const tenantId = `user:${pro.id}`;
    const cookie = `roleloop_session=${signSessionToken({
      id: pro.id,
      type: "student",
      planState: "pro",
      proExpiresMs: Date.now() + 30 * 86_400_000,
    })}`;

    const blank = await createWorkflowForTenant({
      tenantId,
      createdBy: pro.id,
      name: "Empty Blank Flow",
      nodes: [],
      edges: [],
    });
    const runRes = await postWorkflowRun(
      authedReq(`http://localhost/api/workflows/${blank.workflow.id}/run`, "POST", cookie, {}),
      { params: Promise.resolve({ id: blank.workflow.id }) }
    );
    expect(runRes.status).toBe(400);
    expect(((await runRes.json()) as { error?: string }).error).toMatch(/zero nodes/i);

    const populated = await createWorkflowForTenant({
      tenantId,
      createdBy: pro.id,
      name: "Cascade Delete Flow",
      nodes: [{ id: "t1", kind: "trigger_manual", label: "Trigger", position: { x: 0, y: 0 }, config: {} }],
      edges: [],
    });
    await executeWorkflowGraph({
      tenantId,
      workflowId: populated.workflow.id,
      version: populated.version,
      triggerType: "manual",
      triggerPayload: {},
    });
    const beforeRunsRes = await getWorkflowRuns(
      authedReq(`http://localhost/api/workflows/${populated.workflow.id}/run`, "GET", cookie),
      { params: Promise.resolve({ id: populated.workflow.id }) }
    );
    expect(((await beforeRunsRes.json()) as { runs?: unknown[] }).runs?.length).toBe(1);

    const delRes = await deleteWorkflowById(
      authedReq(`http://localhost/api/workflows/${populated.workflow.id}`, "DELETE", cookie),
      { params: Promise.resolve({ id: populated.workflow.id }) }
    );
    expect(delRes.status).toBe(200);
    const { listWorkflowRunsForTenant } = await import("../../src/repositories/workflow-store");
    expect(await listWorkflowRunsForTenant(tenantId, populated.workflow.id)).toEqual([]);
    expect(await getWorkflowWithActiveVersion(tenantId, populated.workflow.id)).toBeNull();
  });
});
