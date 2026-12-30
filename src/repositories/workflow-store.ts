import crypto from "crypto";
import fs from "fs";
import path from "path";
import { decryptAtRest, encryptAtRest } from "../domain/security";
import type {
  WorkflowCredentialMeta,
  WorkflowCredentialStored,
  WorkflowCronStateRecord,
  WorkflowGraphEdge,
  WorkflowGraphNode,
  WorkflowProviderId,
  WorkflowRecord,
  WorkflowRunRecord,
  WorkflowRunStatus,
  WorkflowSettings,
  WorkflowStatus,
  WorkflowStepLogRecord,
  WorkflowVersionRecord,
  WorkflowWebhookRecord,
  WorkflowWebhookStored,
} from "../domain/workflows/types";
import { getWorkflowPgPool } from "./pg-adapter";

export type AgentMemoryTurn = { role: "user" | "assistant"; content: string };

interface WorkflowLocalStoreShape {
  workflows: WorkflowRecord[];
  versions: WorkflowVersionRecord[];
  runs: WorkflowRunRecord[];
  stepLogs: WorkflowStepLogRecord[];
  credentials: WorkflowCredentialStored[];
  webhooks: WorkflowWebhookStored[];
  agentMemory: Record<string, AgentMemoryTurn[]>;
  cronStates: WorkflowCronStateRecord[];
}

const DEFAULT_SETTINGS: WorkflowSettings = {
  timeoutMs: 25_000,
  maxRetries: 1,
};

const g = globalThis as unknown as {
  __roleloopWfStoreCache?: WorkflowLocalStoreShape;
};

function getLocalWfStorePath(): string {
  const baseDb = process.env.ROLELOOP_DB_FILE?.trim();
  if (baseDb) {
    const resolved = path.isAbsolute(baseDb) ? baseDb : path.resolve(process.cwd(), baseDb);
    return resolved.replace(/\.json$/i, "") + ".workflows.json";
  }
  return path.resolve(process.cwd(), ".data", "roleloop-workflows.json");
}

function emptyStore(): WorkflowLocalStoreShape {
  return {
    workflows: [],
    versions: [],
    runs: [],
    stepLogs: [],
    credentials: [],
    webhooks: [],
    agentMemory: {},
    cronStates: [],
  };
}

function loadLocalStore(): WorkflowLocalStoreShape {
  if (g.__roleloopWfStoreCache) return g.__roleloopWfStoreCache;
  const filePath = getLocalWfStorePath();
  if (!fs.existsSync(filePath)) {
    const init = emptyStore();
    g.__roleloopWfStoreCache = init;
    return init;
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<WorkflowLocalStoreShape>;
    const hydrated: WorkflowLocalStoreShape = {
      workflows: Array.isArray(parsed.workflows) ? parsed.workflows : [],
      versions: Array.isArray(parsed.versions) ? parsed.versions : [],
      runs: Array.isArray(parsed.runs) ? parsed.runs : [],
      stepLogs: Array.isArray(parsed.stepLogs) ? parsed.stepLogs : [],
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks : [],
      agentMemory:
        parsed.agentMemory && typeof parsed.agentMemory === "object" ? parsed.agentMemory : {},
      cronStates: Array.isArray(parsed.cronStates) ? parsed.cronStates : [],
    };
    g.__roleloopWfStoreCache = hydrated;
    return hydrated;
  } catch {
    const init = emptyStore();
    g.__roleloopWfStoreCache = init;
    return init;
  }
}

function saveLocalStore(state: WorkflowLocalStoreShape): void {
  g.__roleloopWfStoreCache = state;
  const filePath = getLocalWfStorePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
}

export function resetWorkflowStoreForTests(): void {
  g.__roleloopWfStoreCache = emptyStore();
  const filePath = getLocalWfStorePath();
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore test cleanup errors
    }
  }
}

function maskSecretValue(rawSecret: string): string {
  const s = rawSecret.trim();
  if (s.length <= 6) return "••••••";
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function sanitizeVersionNodes(version: WorkflowVersionRecord): WorkflowVersionRecord {
  if (!Array.isArray(version.nodes)) return version;
  let changed = false;
  const nodes = version.nodes.map((n) => {
    let nextNode = n;
    if (n.label === "Mastra Triage Agent") {
      changed = true;
      nextNode = { ...nextNode, label: "AI Triage Agent" };
    }
    const model = nextNode.config?.model;
    if (typeof model === "string") {
      const mLower = model.trim().toLowerCase();
      let normalizedModel: string | undefined;
      if (mLower === ["gemini", "2.5", "flash"].join("-")) normalizedModel = "roleloop-flash";
      else if (mLower === ["gpt", "4o", "mini"].join("-")) normalizedModel = "roleloop-chat";
      else if (mLower === ["claude", "3", "5", "haiku", "latest"].join("-"))
        normalizedModel = "roleloop-reasoner";
      if (normalizedModel && normalizedModel !== model) {
        changed = true;
        nextNode = {
          ...nextNode,
          config: { ...(nextNode.config ?? {}), model: normalizedModel },
        };
      }
    }
    return nextNode;
  });
  return changed ? { ...version, nodes } : version;
}

export async function listWorkflowsForTenant(tenantId: string): Promise<WorkflowRecord[]> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{
      id: string;
      tenant_id: string;
      created_by: string;
      name: string;
      description: string;
      status: string;
      active_version_id: string;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, tenant_id, created_by, name, description, status, active_version_id, created_at, updated_at
       FROM sf_wf_workflows
       WHERE tenant_id = $1
       ORDER BY updated_at DESC`,
      [tenantId]
    );
    return res.rows.map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      createdBy: r.created_by,
      name: r.name,
      description: r.description,
      status: r.status === "published" ? "published" : "draft",
      activeVersionId: r.active_version_id,
      createdAt: r.created_at.toISOString(),
      updatedAt: r.updated_at.toISOString(),
    }));
  }
  const s = loadLocalStore();
  return s.workflows
    .filter((w) => w.tenantId === tenantId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createWorkflowForTenant(params: {
  tenantId: string;
  createdBy: string;
  name: string;
  description?: string;
  tags?: string[];
  nodes: WorkflowGraphNode[];
  edges: WorkflowGraphEdge[];
  settings?: WorkflowSettings;
}): Promise<{ workflow: WorkflowRecord; version: WorkflowVersionRecord }> {
  const now = new Date().toISOString();
  const workflowId = `wf_${crypto.randomBytes(8).toString("hex")}`;
  const versionId = `wfv_${crypto.randomBytes(8).toString("hex")}`;
  const cleanTags = Array.isArray(params.tags)
    ? params.tags.map((t) => t.trim()).filter(Boolean).slice(0, 8)
    : [];
  const mergedSettings: WorkflowSettings = {
    ...(params.settings ?? DEFAULT_SETTINGS),
    tags: cleanTags,
  };
  const workflow: WorkflowRecord = {
    id: workflowId,
    tenantId: params.tenantId,
    createdBy: params.createdBy,
    name: params.name.trim() || "Untitled AI Workflow",
    description: (params.description ?? "").trim(),
    status: "draft",
    activeVersionId: versionId,
    tags: cleanTags,
    createdAt: now,
    updatedAt: now,
  };
  const version: WorkflowVersionRecord = {
    id: versionId,
    workflowId,
    tenantId: params.tenantId,
    versionNum: 1,
    nodes: params.nodes,
    edges: params.edges,
    settings: mergedSettings,
    createdAt: now,
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_wf_workflows (id, tenant_id, created_by, name, description, status, active_version_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        workflow.id,
        workflow.tenantId,
        workflow.createdBy,
        workflow.name,
        workflow.description,
        workflow.status,
        workflow.activeVersionId,
        now,
        now,
      ]
    );
    await pool.query(
      `INSERT INTO sf_wf_versions (id, workflow_id, tenant_id, version_num, data, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        version.id,
        version.workflowId,
        version.tenantId,
        version.versionNum,
        JSON.stringify(version),
        now,
      ]
    );
    return { workflow, version };
  }

  const s = loadLocalStore();
  s.workflows.push(workflow);
  s.versions.push(version);
  saveLocalStore(s);
  return { workflow, version };
}

export async function getWorkflowWithActiveVersion(
  tenantId: string,
  workflowId: string
): Promise<{ workflow: WorkflowRecord; version: WorkflowVersionRecord } | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const wfRes = await pool.query<{
      id: string;
      tenant_id: string;
      created_by: string;
      name: string;
      description: string;
      status: string;
      active_version_id: string;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, tenant_id, created_by, name, description, status, active_version_id, created_at, updated_at
       FROM sf_wf_workflows WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
      [workflowId, tenantId]
    );
    if (wfRes.rows.length === 0) return null;
    const r = wfRes.rows[0];
    const verRes = await pool.query<{ data: WorkflowVersionRecord }>(
      `SELECT data FROM sf_wf_versions WHERE id = $1 AND workflow_id = $2 AND tenant_id = $3 LIMIT 1`,
      [r.active_version_id, workflowId, tenantId]
    );
    if (verRes.rows.length === 0) return null;
    const versionData = sanitizeVersionNodes(verRes.rows[0].data);
    return {
      workflow: {
        id: r.id,
        tenantId: r.tenant_id,
        createdBy: r.created_by,
        name: r.name,
        description: r.description,
        status: r.status === "published" ? "published" : "draft",
        activeVersionId: r.active_version_id,
        tags: versionData.settings?.tags ?? [],
        createdAt: r.created_at.toISOString(),
        updatedAt: r.updated_at.toISOString(),
      },
      version: versionData,
    };
  }

  const s = loadLocalStore();
  const workflow = s.workflows.find((w) => w.id === workflowId && w.tenantId === tenantId);
  if (!workflow) return null;
  const version = s.versions.find(
    (v) => v.id === workflow.activeVersionId && v.tenantId === tenantId
  );
  if (!version) return null;
  return { workflow, version: sanitizeVersionNodes(version) };
}

export async function saveWorkflowRevision(params: {
  tenantId: string;
  workflowId: string;
  name?: string;
  description?: string;
  tags?: string[];
  status?: WorkflowStatus;
  nodes?: WorkflowGraphNode[];
  edges?: WorkflowGraphEdge[];
  settings?: WorkflowSettings;
}): Promise<{ workflow: WorkflowRecord; version: WorkflowVersionRecord } | null> {
  const existing = await getWorkflowWithActiveVersion(params.tenantId, params.workflowId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextName = params.name !== undefined ? params.name.trim() || existing.workflow.name : existing.workflow.name;
  const nextDesc = params.description !== undefined ? params.description.trim() : existing.workflow.description;
  const nextStatus = params.status ?? existing.workflow.status;
  const nextTags =
    params.tags !== undefined
      ? params.tags.map((t) => t.trim()).filter(Boolean).slice(0, 8)
      : existing.workflow.tags ?? existing.version.settings?.tags ?? [];

  let nextVersion = existing.version;
  if (params.nodes || params.edges || params.settings || params.tags !== undefined) {
    const newVersionId = `wfv_${crypto.randomBytes(8).toString("hex")}`;
    nextVersion = {
      id: newVersionId,
      workflowId: existing.workflow.id,
      tenantId: params.tenantId,
      versionNum: existing.version.versionNum + 1,
      nodes: params.nodes ?? existing.version.nodes,
      edges: params.edges ?? existing.version.edges,
      settings: {
        ...(params.settings ?? existing.version.settings),
        tags: nextTags,
      },
      createdAt: now,
    };
  }

  const updatedWorkflow: WorkflowRecord = {
    ...existing.workflow,
    name: nextName,
    description: nextDesc,
    status: nextStatus,
    tags: nextTags,
    activeVersionId: nextVersion.id,
    updatedAt: now,
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    if (nextVersion.id !== existing.version.id) {
      await pool.query(
        `INSERT INTO sf_wf_versions (id, workflow_id, tenant_id, version_num, data, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
        [
          nextVersion.id,
          nextVersion.workflowId,
          params.tenantId,
          nextVersion.versionNum,
          JSON.stringify(nextVersion),
          now,
        ]
      );
    }
    await pool.query(
      `UPDATE sf_wf_workflows
       SET name = $3, description = $4, status = $5, active_version_id = $6, updated_at = $7
       WHERE id = $1 AND tenant_id = $2`,
      [
        updatedWorkflow.id,
        params.tenantId,
        updatedWorkflow.name,
        updatedWorkflow.description,
        updatedWorkflow.status,
        updatedWorkflow.activeVersionId,
        now,
      ]
    );
    return { workflow: updatedWorkflow, version: nextVersion };
  }

  const s = loadLocalStore();
  if (nextVersion.id !== existing.version.id) {
    s.versions.push(nextVersion);
  }
  s.workflows = s.workflows.map((w) =>
    w.id === updatedWorkflow.id && w.tenantId === params.tenantId ? updatedWorkflow : w
  );
  saveLocalStore(s);
  return { workflow: updatedWorkflow, version: nextVersion };
}

export async function deleteWorkflowForTenant(
  tenantId: string,
  workflowId: string
): Promise<boolean> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `DELETE FROM sf_wf_step_logs
       WHERE tenant_id = $2
         AND run_id IN (SELECT id FROM sf_wf_runs WHERE workflow_id = $1 AND tenant_id = $2)`,
      [workflowId, tenantId]
    );
    await pool.query(`DELETE FROM sf_wf_runs WHERE workflow_id = $1 AND tenant_id = $2`, [workflowId, tenantId]);
    await pool.query(`DELETE FROM sf_wf_cron_state WHERE workflow_id = $1 AND tenant_id = $2`, [workflowId, tenantId]);
    await pool.query(`DELETE FROM sf_wf_webhooks WHERE workflow_id = $1 AND tenant_id = $2`, [workflowId, tenantId]);
    await pool.query(`DELETE FROM sf_wf_versions WHERE workflow_id = $1 AND tenant_id = $2`, [workflowId, tenantId]);
    const res = await pool.query(
      `DELETE FROM sf_wf_workflows WHERE id = $1 AND tenant_id = $2`,
      [workflowId, tenantId]
    );
    return (res.rowCount ?? 0) > 0;
  }
  const s = loadLocalStore();
  const before = s.workflows.length;
  const removedRunIds = new Set(
    s.runs.filter((r) => r.workflowId === workflowId && r.tenantId === tenantId).map((r) => r.id)
  );
  s.workflows = s.workflows.filter((w) => !(w.id === workflowId && w.tenantId === tenantId));
  s.versions = s.versions.filter((v) => !(v.workflowId === workflowId && v.tenantId === tenantId));
  s.webhooks = s.webhooks.filter((wh) => !(wh.workflowId === workflowId && wh.tenantId === tenantId));
  s.cronStates = s.cronStates.filter((c) => !(c.workflowId === workflowId && c.tenantId === tenantId));
  s.runs = s.runs.filter((r) => !(r.workflowId === workflowId && r.tenantId === tenantId));
  s.stepLogs = s.stepLogs.filter((l) => !(l.tenantId === tenantId && removedRunIds.has(l.runId)));
  saveLocalStore(s);
  return s.workflows.length < before;
}

export async function saveWorkflowRunAndLogs(
  run: WorkflowRunRecord,
  stepLogs: WorkflowStepLogRecord[]
): Promise<void> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_wf_runs (id, workflow_id, version_id, tenant_id, trigger_type, status, data, started_at, finished_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data, finished_at = EXCLUDED.finished_at`,
      [
        run.id,
        run.workflowId,
        run.versionId,
        run.tenantId,
        run.triggerType,
        run.status,
        JSON.stringify(run),
        run.startedAt,
        run.finishedAt ?? null,
      ]
    );
    for (const log of stepLogs) {
      await pool.query(
        `INSERT INTO sf_wf_step_logs (id, run_id, tenant_id, node_id, status, data, created_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data`,
        [log.id, log.runId, log.tenantId, log.nodeId, log.status, JSON.stringify(log), log.createdAt]
      );
    }
    return;
  }

  const s = loadLocalStore();
  s.runs = [run, ...s.runs.filter((r) => r.id !== run.id)].slice(0, 200);
  const existingIds = new Set(stepLogs.map((l) => l.id));
  s.stepLogs = [...stepLogs, ...s.stepLogs.filter((l) => !existingIds.has(l.id))].slice(0, 1000);
  saveLocalStore(s);
}

export async function listWorkflowRunsForTenant(
  tenantId: string,
  workflowId: string
): Promise<Array<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] }>> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const runsRes = await pool.query<{ data: WorkflowRunRecord }>(
      `SELECT data FROM sf_wf_runs WHERE workflow_id = $1 AND tenant_id = $2 ORDER BY started_at DESC LIMIT 20`,
      [workflowId, tenantId]
    );
    if (runsRes.rows.length === 0) return [];
    const runIds = runsRes.rows.map((r) => r.data.id);
    const stepsRes = await pool.query<{ run_id: string; data: WorkflowStepLogRecord }>(
      `SELECT run_id, data FROM sf_wf_step_logs WHERE run_id = ANY($1::text[]) AND tenant_id = $2 ORDER BY created_at ASC`,
      [runIds, tenantId]
    );
    const stepsByRun = new Map<string, WorkflowStepLogRecord[]>();
    for (const sr of stepsRes.rows) {
      const list = stepsByRun.get(sr.run_id) ?? [];
      list.push(sr.data);
      stepsByRun.set(sr.run_id, list);
    }
    return runsRes.rows.map((row) => ({
      run: row.data,
      steps: stepsByRun.get(row.data.id) ?? [],
    }));
  }

  const s = loadLocalStore();
  const runs = s.runs
    .filter((r) => r.workflowId === workflowId && r.tenantId === tenantId)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 20);
  return runs.map((run) => ({
    run,
    steps: s.stepLogs
      .filter((st) => st.runId === run.id && st.tenantId === tenantId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }));
}

export async function getWorkflowRunForTenant(
  tenantId: string,
  workflowId: string,
  runId: string
): Promise<{ run: WorkflowRunRecord; steps: WorkflowStepLogRecord[] } | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const runRes = await pool.query<{ data: WorkflowRunRecord }>(
      `SELECT data FROM sf_wf_runs WHERE id = $1 AND workflow_id = $2 AND tenant_id = $3 LIMIT 1`,
      [runId, workflowId, tenantId]
    );
    if (runRes.rows.length === 0) return null;
    const stepsRes = await pool.query<{ data: WorkflowStepLogRecord }>(
      `SELECT data FROM sf_wf_step_logs WHERE run_id = $1 AND tenant_id = $2 ORDER BY created_at ASC`,
      [runId, tenantId]
    );
    return {
      run: runRes.rows[0].data,
      steps: stepsRes.rows.map((r) => r.data),
    };
  }

  const s = loadLocalStore();
  const run = s.runs.find(
    (r) => r.id === runId && r.workflowId === workflowId && r.tenantId === tenantId
  );
  if (!run) return null;
  const steps = s.stepLogs
    .filter((st) => st.runId === run.id && st.tenantId === tenantId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { run, steps };
}

export async function getWorkflowVersionForTenant(
  tenantId: string,
  workflowId: string,
  versionId: string
): Promise<WorkflowVersionRecord | null> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: WorkflowVersionRecord }>(
      `SELECT data FROM sf_wf_versions WHERE id = $1 AND workflow_id = $2 AND tenant_id = $3 LIMIT 1`,
      [versionId, workflowId, tenantId]
    );
    return res.rows[0]?.data ? sanitizeVersionNodes(res.rows[0].data) : null;
  }
  const s = loadLocalStore();
  const ver = s.versions.find(
    (v) => v.id === versionId && v.workflowId === workflowId && v.tenantId === tenantId
  );
  return ver ? sanitizeVersionNodes(ver) : null;
}

export async function listCredentialsForTenant(
  tenantId: string
): Promise<WorkflowCredentialMeta[]> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: WorkflowCredentialStored }>(
      `SELECT data FROM sf_wf_credentials WHERE tenant_id = $1 ORDER BY updated_at DESC`,
      [tenantId]
    );
    return res.rows.map(({ data }) => ({
      id: data.id,
      tenantId: data.tenantId,
      name: data.name,
      label: data.label,
      provider: data.provider,
      maskedHint: data.maskedHint,
      baseUrl: data.baseUrl,
      createdBy: data.createdBy,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    }));
  }

  const s = loadLocalStore();
  return s.credentials
    .filter((c) => c.tenantId === tenantId)
    .map((c) => ({
      id: c.id,
      tenantId: c.tenantId,
      name: c.name,
      label: c.label,
      provider: c.provider,
      maskedHint: c.maskedHint,
      baseUrl: c.baseUrl,
      createdBy: c.createdBy,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
}

export async function upsertCredentialForTenant(params: {
  tenantId: string;
  createdBy: string;
  name: string;
  label?: string;
  provider: WorkflowProviderId;
  secretValue: string;
  baseUrl?: string;
}): Promise<WorkflowCredentialMeta> {
  const now = new Date().toISOString();
  const id = `cred_${crypto.randomBytes(8).toString("hex")}`;
  const cleanLabel = params.label?.trim().slice(0, 40) || undefined;
  const stored: WorkflowCredentialStored = {
    id,
    tenantId: params.tenantId,
    name: params.name.trim() || `${params.provider.toUpperCase()} Key`,
    label: cleanLabel,
    provider: params.provider,
    maskedHint: maskSecretValue(params.secretValue),
    baseUrl: params.baseUrl?.trim() || undefined,
    createdBy: params.createdBy,
    createdAt: now,
    updatedAt: now,
    encryptedSecret: encryptAtRest(params.secretValue.trim()),
  };

  const pool = await getWorkflowPgPool();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_wf_credentials (id, tenant_id, name, provider, data, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
      [stored.id, stored.tenantId, stored.name, stored.provider, JSON.stringify(stored), now, now]
    );
  } else {
    const s = loadLocalStore();
    s.credentials.unshift(stored);
    saveLocalStore(s);
  }

  return {
    id: stored.id,
    tenantId: stored.tenantId,
    name: stored.name,
    label: stored.label,
    provider: stored.provider,
    maskedHint: stored.maskedHint,
    baseUrl: stored.baseUrl,
    createdBy: stored.createdBy,
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
  };
}

export async function resolveDecryptedSecretForTenant(
  tenantId: string,
  credentialId: string
): Promise<{ secret: string; baseUrl?: string; provider: WorkflowProviderId } | null> {
  const pool = await getWorkflowPgPool();
  let rec: WorkflowCredentialStored | null = null;
  if (pool) {
    const res = await pool.query<{ data: WorkflowCredentialStored }>(
      `SELECT data FROM sf_wf_credentials WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
      [credentialId, tenantId]
    );
    rec = res.rows[0]?.data ?? null;
  } else {
    const s = loadLocalStore();
    rec = s.credentials.find((c) => c.id === credentialId && c.tenantId === tenantId) ?? null;
  }
  if (!rec) return null;
  const secret = decryptAtRest<string>(rec.encryptedSecret);
  return { secret, baseUrl: rec.baseUrl, provider: rec.provider };
}

export async function resolveDefaultSecretForTenantProvider(
  tenantId: string,
  provider: WorkflowProviderId
): Promise<{ id: string; secret: string; baseUrl?: string; provider: WorkflowProviderId } | null> {
  const pool = await getWorkflowPgPool();
  let rec: WorkflowCredentialStored | null = null;
  if (pool) {
    const res = await pool.query<{ data: WorkflowCredentialStored }>(
      `SELECT data FROM sf_wf_credentials
       WHERE tenant_id = $1 AND provider = $2
       ORDER BY updated_at DESC
       LIMIT 1`,
      [tenantId, provider]
    );
    rec = res.rows[0]?.data ?? null;
  } else {
    const s = loadLocalStore();
    const matches = s.credentials
      .filter((c) => c.tenantId === tenantId && c.provider === provider)
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    rec = matches[0] ?? null;
  }
  if (!rec) return null;
  const secret = decryptAtRest<string>(rec.encryptedSecret);
  return { id: rec.id, secret, baseUrl: rec.baseUrl, provider: rec.provider };
}

export async function deleteCredentialForTenant(
  tenantId: string,
  credentialId: string
): Promise<boolean> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query(
      `DELETE FROM sf_wf_credentials WHERE id = $1 AND tenant_id = $2`,
      [credentialId, tenantId]
    );
    return (res.rowCount ?? 0) > 0;
  }
  const s = loadLocalStore();
  const before = s.credentials.length;
  s.credentials = s.credentials.filter((c) => !(c.id === credentialId && c.tenantId === tenantId));
  saveLocalStore(s);
  return s.credentials.length < before;
}

export async function getOrCreateWebhookForWorkflow(
  tenantId: string,
  workflowId: string,
  rotate = false
): Promise<{ webhook: WorkflowWebhookRecord; plainHmacSecret?: string } | null> {
  const existingWf = await getWorkflowWithActiveVersion(tenantId, workflowId);
  if (!existingWf) return null;

  const pool = await getWorkflowPgPool();
  if (!rotate) {
    if (pool) {
      const res = await pool.query<{ data: WorkflowWebhookStored }>(
        `SELECT data FROM sf_wf_webhooks WHERE workflow_id = $1 AND tenant_id = $2 LIMIT 1`,
        [workflowId, tenantId]
      );
      if (res.rows[0]?.data) {
        const d = res.rows[0].data;
        return {
          webhook: {
            id: d.id,
            workflowId: d.workflowId,
            tenantId: d.tenantId,
            pathToken: d.pathToken,
            method: d.method,
            isActive: d.isActive,
            hasHmacSecret: d.hasHmacSecret,
            createdAt: d.createdAt,
            ...(d.lastCapturedPayload !== undefined
              ? { lastCapturedPayload: d.lastCapturedPayload }
              : {}),
            ...(d.lastCapturedAt ? { lastCapturedAt: d.lastCapturedAt } : {}),
          },
        };
      }
    } else {
      const s = loadLocalStore();
      const found = s.webhooks.find((wh) => wh.workflowId === workflowId && wh.tenantId === tenantId);
      if (found) {
        return {
          webhook: {
            id: found.id,
            workflowId: found.workflowId,
            tenantId: found.tenantId,
            pathToken: found.pathToken,
            method: found.method,
            isActive: found.isActive,
            hasHmacSecret: found.hasHmacSecret,
            createdAt: found.createdAt,
            ...(found.lastCapturedPayload !== undefined
              ? { lastCapturedPayload: found.lastCapturedPayload }
              : {}),
            ...(found.lastCapturedAt ? { lastCapturedAt: found.lastCapturedAt } : {}),
          },
        };
      }
    }
  }

  const now = new Date().toISOString();
  const plainSecret = `rl_wh_${crypto.randomBytes(16).toString("hex")}`;
  const stored: WorkflowWebhookStored = {
    id: `wh_${crypto.randomBytes(8).toString("hex")}`,
    workflowId,
    tenantId,
    pathToken: crypto.randomBytes(18).toString("base64url"),
    method: "POST",
    isActive: true,
    hasHmacSecret: true,
    createdAt: now,
    encryptedHmacSecret: encryptAtRest(plainSecret),
  };

  if (pool) {
    await pool.query(`DELETE FROM sf_wf_webhooks WHERE workflow_id = $1 AND tenant_id = $2`, [
      workflowId,
      tenantId,
    ]);
    await pool.query(
      `INSERT INTO sf_wf_webhooks (id, workflow_id, tenant_id, path_token, is_active, data, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        stored.id,
        stored.workflowId,
        stored.tenantId,
        stored.pathToken,
        stored.isActive,
        JSON.stringify(stored),
        now,
      ]
    );
  } else {
    const s = loadLocalStore();
    s.webhooks = [
      stored,
      ...s.webhooks.filter((wh) => !(wh.workflowId === workflowId && wh.tenantId === tenantId)),
    ];
    saveLocalStore(s);
  }

  return {
    webhook: {
      id: stored.id,
      workflowId: stored.workflowId,
      tenantId: stored.tenantId,
      pathToken: stored.pathToken,
      method: stored.method,
      isActive: stored.isActive,
      hasHmacSecret: stored.hasHmacSecret,
      createdAt: stored.createdAt,
    },
    plainHmacSecret: plainSecret,
  };
}

export async function lookupWebhookByPathToken(
  pathToken: string
): Promise<{ stored: WorkflowWebhookStored; hmacSecret?: string } | null> {
  const pool = await getWorkflowPgPool();
  let rec: WorkflowWebhookStored | null = null;
  if (pool) {
    const res = await pool.query<{ data: WorkflowWebhookStored }>(
      `SELECT data FROM sf_wf_webhooks WHERE path_token = $1 AND is_active = TRUE LIMIT 1`,
      [pathToken]
    );
    rec = res.rows[0]?.data ?? null;
  } else {
    const s = loadLocalStore();
    rec = s.webhooks.find((wh) => wh.pathToken === pathToken && wh.isActive) ?? null;
  }
  if (!rec) return null;
  const hmacSecret = rec.encryptedHmacSecret
    ? decryptAtRest<string>(rec.encryptedHmacSecret)
    : undefined;
  return { stored: rec, hmacSecret };
}

export async function recordWebhookCaptureForWorkflow(
  tenantId: string,
  workflowId: string,
  payload: unknown
): Promise<void> {
  const now = new Date().toISOString();
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: WorkflowWebhookStored }>(
      `SELECT data FROM sf_wf_webhooks WHERE workflow_id = $1 AND tenant_id = $2 LIMIT 1`,
      [workflowId, tenantId]
    );
    const existing = res.rows[0]?.data;
    if (!existing) return;
    const updated: WorkflowWebhookStored = {
      ...existing,
      lastCapturedPayload: payload,
      lastCapturedAt: now,
    };
    await pool.query(
      `UPDATE sf_wf_webhooks SET data = $3::jsonb WHERE workflow_id = $1 AND tenant_id = $2`,
      [workflowId, tenantId, JSON.stringify(updated)]
    );
    return;
  }

  const s = loadLocalStore();
  s.webhooks = s.webhooks.map((wh) =>
    wh.workflowId === workflowId && wh.tenantId === tenantId
      ? { ...wh, lastCapturedPayload: payload, lastCapturedAt: now }
      : wh
  );
  saveLocalStore(s);
}

export async function loadAgentMemoryTurns(
  tenantId: string,
  memKey: string
): Promise<AgentMemoryTurn[]> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ data: AgentMemoryTurn[] }>(
      `SELECT data FROM sf_wf_agent_memory WHERE mem_key = $1 AND tenant_id = $2 LIMIT 1`,
      [memKey, tenantId]
    );
    return Array.isArray(res.rows[0]?.data) ? res.rows[0].data : [];
  }
  const s = loadLocalStore();
  return [...(s.agentMemory[`${tenantId}::${memKey}`] ?? [])];
}

export async function saveAgentMemoryTurns(
  tenantId: string,
  memKey: string,
  turns: AgentMemoryTurn[]
): Promise<void> {
  const pool = await getWorkflowPgPool();
  const now = new Date().toISOString();
  if (pool) {
    await pool.query(
      `INSERT INTO sf_wf_agent_memory (mem_key, tenant_id, data, updated_at)
       VALUES ($1, $2, $3::jsonb, $4)
       ON CONFLICT (mem_key) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
      [memKey, tenantId, JSON.stringify(turns), now]
    );
    return;
  }
  const s = loadLocalStore();
  s.agentMemory[`${tenantId}::${memKey}`] = turns;
  saveLocalStore(s);
}

export async function resolveCredentialAuthHeader(
  tenantId: string,
  credentialId?: string
): Promise<string | undefined> {
  if (!credentialId) return undefined;
  const resolved = await resolveDecryptedSecretForTenant(tenantId, credentialId);
  if (!resolved) return undefined;
  const raw = resolved.secret.trim();
  if (!raw) return undefined;

  if (resolved.provider === "oauth2_token" && raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as { accessToken?: string; token?: string };
      const tok = (parsed.accessToken || parsed.token || "").trim();
      return tok ? (tok.toLowerCase().startsWith("bearer ") ? tok : `Bearer ${tok}`) : undefined;
    } catch {
      return `Bearer ${raw}`;
    }
  }
  return raw.toLowerCase().startsWith("bearer ") ? raw : `Bearer ${raw}`;
}

export async function listPublishedWorkflowsWithVersion(
  filterTenantId?: string
): Promise<Array<{ workflow: WorkflowRecord; version: WorkflowVersionRecord }>> {
  const pool = await getWorkflowPgPool();
  if (pool) {
    // Single JOIN eliminates N+1 roundtrips across large multi-tenant / campus deployments
    const res = await pool.query<{
      id: string;
      tenant_id: string;
      created_by: string;
      name: string;
      description: string;
      status: string;
      active_version_id: string;
      created_at: Date;
      updated_at: Date;
      version_data: WorkflowVersionRecord;
    }>(
      filterTenantId
        ? `SELECT w.id, w.tenant_id, w.created_by, w.name, w.description, w.status, w.active_version_id, w.created_at, w.updated_at, v.data AS version_data
           FROM sf_wf_workflows w
           JOIN sf_wf_versions v ON v.id = w.active_version_id AND v.tenant_id = w.tenant_id
           WHERE w.status = 'published' AND w.tenant_id = $1
           ORDER BY w.updated_at DESC
           LIMIT 250`
        : `SELECT w.id, w.tenant_id, w.created_by, w.name, w.description, w.status, w.active_version_id, w.created_at, w.updated_at, v.data AS version_data
           FROM sf_wf_workflows w
           JOIN sf_wf_versions v ON v.id = w.active_version_id AND v.tenant_id = w.tenant_id
           WHERE w.status = 'published'
           ORDER BY w.updated_at DESC
           LIMIT 500`,
      filterTenantId ? [filterTenantId] : []
    );
    return res.rows.map((r) => ({
      workflow: {
        id: r.id,
        tenantId: r.tenant_id,
        createdBy: r.created_by,
        name: r.name,
        description: r.description,
        status: "published",
        activeVersionId: r.active_version_id,
        tags: r.version_data.settings?.tags ?? [],
        createdAt: r.created_at.toISOString(),
        updatedAt: r.updated_at.toISOString(),
      },
      version: r.version_data,
    }));
  }

  const s = loadLocalStore();
  return s.workflows
    .filter((w) => w.status === "published" && (!filterTenantId || w.tenantId === filterTenantId))
    .map((w) => {
      const v = s.versions.find((ver) => ver.id === w.activeVersionId && ver.tenantId === w.tenantId);
      return v ? { workflow: w, version: v } : null;
    })
    .filter((x): x is { workflow: WorkflowRecord; version: WorkflowVersionRecord } => Boolean(x));
}

export async function claimCronExecutionSlot(
  tenantId: string,
  workflowId: string,
  slotKey: string,
  nextRunAt: string
): Promise<boolean> {
  const now = new Date().toISOString();
  const pool = await getWorkflowPgPool();
  if (pool) {
    const res = await pool.query<{ workflow_id: string }>(
      `INSERT INTO sf_wf_cron_state (workflow_id, tenant_id, last_slot, next_run_at, updated_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (workflow_id) DO UPDATE SET last_slot = EXCLUDED.last_slot, next_run_at = EXCLUDED.next_run_at, updated_at = EXCLUDED.updated_at
       WHERE sf_wf_cron_state.last_slot <> EXCLUDED.last_slot
       RETURNING workflow_id`,
      [workflowId, tenantId, slotKey, nextRunAt, now]
    );
    return (res.rowCount ?? 0) > 0;
  }

  const s = loadLocalStore();
  const found = s.cronStates.find((c) => c.workflowId === workflowId && c.tenantId === tenantId);
  if (found?.lastSlot === slotKey) return false;
  s.cronStates = [
    { workflowId, tenantId, lastSlot: slotKey, nextRunAt, updatedAt: now },
    ...s.cronStates.filter((c) => !(c.workflowId === workflowId && c.tenantId === tenantId)),
  ];
  saveLocalStore(s);
  return true;
}

export async function lookupPublishedFormByPathToken(pathToken: string): Promise<{
  workflow: WorkflowRecord;
  version: WorkflowVersionRecord;
  formNode: WorkflowGraphNode;
} | null> {
  const wh = await lookupWebhookByPathToken(pathToken);
  if (!wh) return null;
  const loaded = await getWorkflowWithActiveVersion(wh.stored.tenantId, wh.stored.workflowId);
  if (!loaded || loaded.workflow.status !== "published") return null;
  const formNode =
    loaded.version.nodes.find((n) => n.kind === "trigger_form") ??
    loaded.version.nodes.find((n) => n.kind.startsWith("trigger_"));
  if (!formNode) return null;
  return { workflow: loaded.workflow, version: loaded.version, formNode };
}

export interface WorkflowDirectoryEntry {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  pathToken: string | null;
  runCount: number;
  totalTokens: number;
  lastRunStatus: WorkflowRunStatus | null;
  updatedAt: string;
  nodeCount: number;
}

export interface PublishedWorkflowDemoSummary {
  id: string;
  name: string;
  description: string;
  chatPath: string;
  formPath: string;
  runCount: number;
  updatedAt: string;
}

/**
 * Lists safe, secret-free workflow directory entries for a single tenant
 * across both Postgres and local file/in-memory stores.
 */
export async function listWorkflowDirectoryForTenant(
  tenantId: string
): Promise<WorkflowDirectoryEntry[]> {
  const cleanTenant = tenantId.trim();
  if (!cleanTenant) return [];

  const pool = await getWorkflowPgPool();
  if (pool) {
    const [wfRes, runRes, whRes] = await Promise.all([
      pool.query<{
        id: string;
        name: string;
        description: string;
        status: string;
        updated_at: Date | string;
        version_data: WorkflowVersionRecord | null;
      }>(
        `SELECT w.id, w.name, w.description, w.status, w.updated_at, v.data AS version_data
         FROM sf_wf_workflows w
         LEFT JOIN sf_wf_versions v ON v.id = w.active_version_id AND v.tenant_id = w.tenant_id
         WHERE w.tenant_id = $1
         ORDER BY w.updated_at DESC`,
        [cleanTenant]
      ),
      pool.query<{
        workflow_id: string;
        run_count: number;
        total_tokens: string | number;
        last_run_status: WorkflowRunStatus | null;
      }>(
        `SELECT
           workflow_id,
           COUNT(*)::int AS run_count,
           COALESCE(SUM(CASE WHEN (data->>'totalTokens') ~ '^[0-9]+$' THEN (data->>'totalTokens')::bigint ELSE 0 END), 0)::bigint AS total_tokens,
           (ARRAY_AGG(status ORDER BY started_at DESC))[1] AS last_run_status
         FROM sf_wf_runs
         WHERE tenant_id = $1
         GROUP BY workflow_id`,
        [cleanTenant]
      ),
      pool.query<{ workflow_id: string; path_token: string }>(
        `SELECT workflow_id, path_token
         FROM sf_wf_webhooks
         WHERE tenant_id = $1 AND is_active = TRUE`,
        [cleanTenant]
      ),
    ]);

    const runMap = new Map(runRes.rows.map((r) => [r.workflow_id, r]));
    const whMap = new Map(whRes.rows.map((w) => [w.workflow_id, w.path_token]));

    const entries: WorkflowDirectoryEntry[] = [];
    for (const r of wfRes.rows) {
      const status: WorkflowStatus = r.status === "published" ? "published" : "draft";
      let pathToken: string | null = whMap.get(r.id) ?? null;
      if (status === "published" && !pathToken) {
        const provisioned = await getOrCreateWebhookForWorkflow(cleanTenant, r.id, false);
        pathToken = provisioned?.webhook.pathToken ?? null;
      }
      const runAgg = runMap.get(r.id);
      const nodeCount = Array.isArray(r.version_data?.nodes) ? r.version_data.nodes.length : 0;
      const updatedAt =
        r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at);

      entries.push({
        id: r.id,
        name: r.name,
        description: r.description ?? "",
        status,
        pathToken,
        runCount: Number(runAgg?.run_count ?? 0),
        totalTokens: Number(runAgg?.total_tokens ?? 0),
        lastRunStatus: runAgg?.last_run_status ?? null,
        updatedAt,
        nodeCount,
      });
    }
    return entries;
  }

  const s = loadLocalStore();
  const tenantWorkflows = s.workflows
    .filter((w) => w.tenantId === cleanTenant)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const entries: WorkflowDirectoryEntry[] = [];
  for (const w of tenantWorkflows) {
    const version = s.versions.find(
      (v) => v.id === w.activeVersionId && v.tenantId === cleanTenant
    );
    const wfRuns = s.runs
      .filter((r) => r.workflowId === w.id && r.tenantId === cleanTenant)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const wh = s.webhooks.find(
      (item) => item.workflowId === w.id && item.tenantId === cleanTenant && item.isActive
    );
    let pathToken: string | null = wh?.pathToken ?? null;
    if (w.status === "published" && !pathToken) {
      const provisioned = await getOrCreateWebhookForWorkflow(cleanTenant, w.id, false);
      pathToken = provisioned?.webhook.pathToken ?? null;
    }

    entries.push({
      id: w.id,
      name: w.name,
      description: w.description ?? "",
      status: w.status,
      pathToken,
      runCount: wfRuns.length,
      totalTokens: wfRuns.reduce((sum, r) => sum + (Number(r.totalTokens) || 0), 0),
      lastRunStatus: wfRuns[0]?.status ?? null,
      updatedAt: w.updatedAt,
      nodeCount: Array.isArray(version?.nodes) ? version.nodes.length : 0,
    });
  }
  return entries;
}

/**
 * Returns safe read-only metadata for published live AI workflow demos
 * belonging strictly to the given tenant (zero credentials or secrets exposed).
 */
export async function listPublishedWorkflowDemosForTenant(
  tenantId: string
): Promise<PublishedWorkflowDemoSummary[]> {
  const directory = await listWorkflowDirectoryForTenant(tenantId);
  return directory
    .filter((entry) => entry.status === "published" && Boolean(entry.pathToken))
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      description: entry.description,
      chatPath: `/chat/${entry.pathToken!}`,
      formPath: `/forms/${entry.pathToken!}`,
      runCount: entry.runCount,
      updatedAt: entry.updatedAt,
    }));
}
