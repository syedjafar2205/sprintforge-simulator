import { beforeEach, describe, expect, it } from "vitest";
import {
  createWorkflowForTenant,
  getOrCreateWebhookForWorkflow,
  listPublishedWorkflowDemosForTenant,
  listWorkflowDirectoryForTenant,
  lookupPublishedFormByPathToken,
  resetWorkflowStoreForTests,
  saveWorkflowRevision,
  saveWorkflowRunAndLogs,
  upsertCredentialForTenant,
} from "../../src/repositories/workflow-store";

describe("Live Portfolio Project Demos & Published Agents Directory", () => {
  beforeEach(() => {
    resetWorkflowStoreForTests();
  });

  it("filters directory & published demos strictly by tenantId, excludes drafts from demos, and leaks zero secrets", async () => {
    const tenantA = "user:student-alpha";
    const tenantB = "user:student-beta";

    // Store sensitive credentials and webhook secrets across both tenants
    await upsertCredentialForTenant({
      tenantId: tenantA,
      name: "Tenant A OpenAI Key",
      provider: "chat_v1",
      secretValue: "sk-live-super-secret-tenant-a-9999",
      createdBy: "student-alpha",
    });
    await upsertCredentialForTenant({
      tenantId: tenantB,
      name: "Tenant B OpenAI Key",
      provider: "chat_v1",
      secretValue: "sk-live-super-secret-tenant-b-8888",
      createdBy: "student-beta",
    });

    // 1. Tenant A published workflow with explicit webhook + multiple runs
    const wfPubA = await createWorkflowForTenant({
      tenantId: tenantA,
      createdBy: "student-alpha",
      name: "Support Triage Agent",
      description: "Routes customer tickets and drafts replies.",
      nodes: [
        {
          id: "tr_1",
          kind: "trigger_form",
          label: "Support Form",
          position: { x: 80, y: 120 },
          config: { formTitle: "Ask Support" },
        },
        {
          id: "ai_1",
          kind: "ai_agent",
          label: "Triage AI",
          position: { x: 340, y: 120 },
          config: { provider: "flash_api", systemPrompt: "Classify ticket priority." },
        },
      ],
      edges: [{ id: "e1", source: "tr_1", target: "ai_1" }],
    });

    await saveWorkflowRevision({
      tenantId: tenantA,
      workflowId: wfPubA.workflow.id,
      status: "published",
    });
    const whA = await getOrCreateWebhookForWorkflow(tenantA, wfPubA.workflow.id, false);
    expect(whA?.plainHmacSecret).toContain("rl_wh_");

    await saveWorkflowRunAndLogs(
      {
        id: "run_a_1",
        workflowId: wfPubA.workflow.id,
        versionId: wfPubA.version.id,
        tenantId: tenantA,
        triggerType: "manual",
        status: "error",
        triggerPayload: { message: "first" },
        finalOutput: null,
        totalTokens: 180,
        estimatedCostUsd: 0.001,
        startedAt: "2026-06-01T10:00:00.000Z",
        finishedAt: "2026-06-01T10:00:02.000Z",
      },
      []
    );
    await saveWorkflowRunAndLogs(
      {
        id: "run_a_2",
        workflowId: wfPubA.workflow.id,
        versionId: wfPubA.version.id,
        tenantId: tenantA,
        triggerType: "chat",
        status: "success",
        triggerPayload: { message: "second" },
        finalOutput: { reply: "Resolved" },
        totalTokens: 320,
        estimatedCostUsd: 0.002,
        startedAt: "2026-06-01T11:00:00.000Z",
        finishedAt: "2026-06-01T11:00:02.000Z",
      },
      []
    );

    // 2. Tenant A draft workflow (must appear in directory, must NOT appear in published demos)
    const wfDraftA = await createWorkflowForTenant({
      tenantId: tenantA,
      createdBy: "student-alpha",
      name: "Internal Draft Flow",
      description: "Work in progress draft.",
      nodes: [
        {
          id: "tr_d",
          kind: "trigger_manual",
          label: "Manual",
          position: { x: 80, y: 120 },
          config: {},
        },
      ],
      edges: [],
    });

    // 3. Tenant A published workflow without pre-created webhook (should auto-provision safe pathToken)
    const wfAutoPubA = await createWorkflowForTenant({
      tenantId: tenantA,
      createdBy: "student-alpha",
      name: "Auto Provisioned Demo",
      description: "Published directly without manual webhook call.",
      nodes: [
        {
          id: "tr_auto",
          kind: "trigger_webhook",
          label: "Webhook",
          position: { x: 80, y: 120 },
          config: {},
        },
      ],
      edges: [],
    });
    await saveWorkflowRevision({
      tenantId: tenantA,
      workflowId: wfAutoPubA.workflow.id,
      status: "published",
    });

    // 4. Tenant B published workflow (must NEVER leak into Tenant A queries)
    const wfPubB = await createWorkflowForTenant({
      tenantId: tenantB,
      createdBy: "student-beta",
      name: "Tenant Beta Private Agent",
      description: "Should never appear in Alpha portfolio.",
      nodes: [
        {
          id: "tr_b",
          kind: "trigger_form",
          label: "Beta Form",
          position: { x: 80, y: 120 },
          config: {},
        },
      ],
      edges: [],
    });
    await saveWorkflowRevision({
      tenantId: tenantB,
      workflowId: wfPubB.workflow.id,
      status: "published",
    });
    await getOrCreateWebhookForWorkflow(tenantB, wfPubB.workflow.id, false);

    // Verify full directory for Tenant A
    const dirA = await listWorkflowDirectoryForTenant(tenantA);
    expect(dirA).toHaveLength(3);
    expect(dirA.map((d) => d.id)).not.toContain(wfPubB.workflow.id);

    const triageEntry = dirA.find((d) => d.id === wfPubA.workflow.id);
    expect(triageEntry).toEqual({
      id: wfPubA.workflow.id,
      name: "Support Triage Agent",
      description: "Routes customer tickets and drafts replies.",
      status: "published",
      pathToken: whA?.webhook.pathToken,
      runCount: 2,
      totalTokens: 500,
      lastRunStatus: "success",
      updatedAt: expect.any(String),
      nodeCount: 2,
    });

    const draftEntry = dirA.find((d) => d.id === wfDraftA.workflow.id);
    expect(draftEntry).toMatchObject({
      id: wfDraftA.workflow.id,
      status: "draft",
      pathToken: null,
      runCount: 0,
      totalTokens: 0,
      lastRunStatus: null,
      nodeCount: 1,
    });

    const autoEntry = dirA.find((d) => d.id === wfAutoPubA.workflow.id);
    expect(autoEntry?.status).toBe("published");
    expect(typeof autoEntry?.pathToken).toBe("string");
    expect(autoEntry?.pathToken?.length).toBeGreaterThan(8);

    // Verify zero secrets in serialized directory
    const serializedDir = JSON.stringify(dirA);
    expect(serializedDir).not.toContain("sk-live-super-secret-tenant-a-9999");
    expect(serializedDir).not.toContain("sk-live-super-secret-tenant-b-8888");
    expect(serializedDir).not.toContain("rl_wh_");
    expect(serializedDir).not.toContain("encryptedHmacSecret");
    expect(serializedDir).not.toContain("encryptedSecret");

    // Verify published demos for Tenant A
    const demosA = await listPublishedWorkflowDemosForTenant(tenantA);
    expect(demosA).toHaveLength(2);
    expect(demosA.map((d) => d.id)).toEqual(
      expect.arrayContaining([wfPubA.workflow.id, wfAutoPubA.workflow.id])
    );
    expect(demosA.map((d) => d.id)).not.toContain(wfDraftA.workflow.id);
    expect(demosA.map((d) => d.id)).not.toContain(wfPubB.workflow.id);

    const triageDemo = demosA.find((d) => d.id === wfPubA.workflow.id)!;
    expect(triageDemo).toEqual({
      id: wfPubA.workflow.id,
      name: "Support Triage Agent",
      description: "Routes customer tickets and drafts replies.",
      chatPath: `/chat/${whA?.webhook.pathToken}`,
      formPath: `/forms/${whA?.webhook.pathToken}`,
      runCount: 2,
      updatedAt: expect.any(String),
    });

    // Verify the auto-provisioned demo pathToken actually resolves as a live published form/chat
    const autoDemo = demosA.find((d) => d.id === wfAutoPubA.workflow.id)!;
    const autoToken = autoDemo.chatPath.replace("/chat/", "");
    const resolvedAuto = await lookupPublishedFormByPathToken(autoToken);
    expect(resolvedAuto?.workflow.id).toBe(wfAutoPubA.workflow.id);

    // Verify zero secrets in serialized published demos
    const serializedDemos = JSON.stringify(demosA);
    expect(serializedDemos).not.toContain("sk-live");
    expect(serializedDemos).not.toContain("rl_wh_");
    expect(serializedDemos).not.toContain("encrypted");

    // Verify Tenant B isolation & empty tenant guard
    const demosB = await listPublishedWorkflowDemosForTenant(tenantB);
    expect(demosB).toHaveLength(1);
    expect(demosB[0]?.id).toBe(wfPubB.workflow.id);
    expect(await listPublishedWorkflowDemosForTenant("")).toEqual([]);
    expect(await listWorkflowDirectoryForTenant("   ")).toEqual([]);
  });
});
