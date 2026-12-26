import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import readline from "node:readline";

const PORT = Number(process.env.PORT || 4120);
const HOST = process.env.HOST || "127.0.0.1";
const WORKER_TOKEN = (process.env.DSH_WORKER_TOKEN || "").trim();
const DSH_REPO_DIR = (process.env.DSH_REPO_DIR || "").trim();
const DSH_BIN = (process.env.DSH_BIN || "").trim();
const DSH_PROFILE = (process.env.DSH_PROFILE || "sdk").trim() || "sdk";
const DSH_PATCH_FILE = (process.env.DSH_PATCH_FILE || "").trim();
const DEFAULT_PROVIDER = (process.env.DSH_DEFAULT_PROVIDER || "deepseek-official").trim();
const DEFAULT_MODEL = (process.env.DSH_DEFAULT_MODEL || "deepseek-v4-flash").trim();
const MAX_CONCURRENT_RUNS = Math.max(1, Number(process.env.DSH_MAX_CONCURRENT_RUNS || 4));
const RUN_TIMEOUT_MS = Math.max(15_000, Number(process.env.DSH_RUN_TIMEOUT_MS || 180_000));
const MAX_BODY_BYTES = 1_000_000;
const ALLOWED_APPROVAL_OUTCOMES = new Set(["allowed-once", "rejected", "cancelled"]);

const ROLELOOP_SYSTEM_PREFIX = [
  "You are running inside RoleLoop's Glass Box learning sandbox for students.",
  "Always structure your final response clearly with:",
  "1) Overview (what you did and why in plain English)",
  "2) Key Code / Solution (clean, minimal, well-named)",
  "3) Verification & Takeaways (how to test it and 2-3 concepts the student should remember).",
  "Never expose secrets or attempt actions outside the assigned workspace.",
].join(" ");

/** @type {Map<string, ActiveRun>} */
const activeRuns = new Map();

/**
 * @typedef {object} ActiveRun
 * @property {string} runId
 * @property {string} sessionId
 * @property {import('node:child_process').ChildProcessWithoutNullStreams} child
 * @property {http.ServerResponse} res
 * @property {string} sandboxDir
 * @property {Map<string, { resolve: (v: any) => void, reject: (e: Error) => void, timer: NodeJS.Timeout }>} pendingClientRequests
 * @property {Map<string, { rpcId: string | number, kind: 'approval' | 'question' }>} pendingServerRequests
 * @property {boolean} closed
 * @property {NodeJS.Timeout} runTimer
 */

function sendJson(res, status, payload) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function sendSse(res, event, data) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function isAuthorized(req) {
  if (!WORKER_TOKEN) {
    return HOST === "127.0.0.1" || HOST === "localhost" || HOST === "::1";
  }
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return false;
  const supplied = auth.slice(7).trim();
  const a = Buffer.from(supplied);
  const b = Buffer.from(WORKER_TOKEN);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Request body exceeds 1 MB limit"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function resolveDshLaunch() {
  if (DSH_BIN) {
    const binPath = path.resolve(DSH_BIN);
    if (fs.existsSync(binPath)) {
      return {
        command: process.execPath,
        args: [binPath],
        cwd: path.dirname(binPath),
        source: `DSH_BIN:${binPath}`,
      };
    }
  }
  if (DSH_REPO_DIR) {
    const repoPath = path.resolve(DSH_REPO_DIR);
    const cliEntry = path.join(repoPath, "apps", "cli", "src", "bin.ts");
    if (fs.existsSync(cliEntry)) {
      return {
        command: process.execPath,
        args: ["--import", "tsx/esm", cliEntry],
        cwd: repoPath,
        source: `DSH_REPO_DIR:${repoPath}`,
      };
    }
  }
  const pathEnv = process.env.PATH || process.env.Path || "";
  const binNames = process.platform === "win32" ? ["dsh.cmd", "dsh.exe"] : ["dsh"];
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    for (const name of binNames) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) {
        return {
          command: candidate,
          args: [],
          cwd: os.tmpdir(),
          source: `PATH:${candidate}`,
        };
      }
    }
  }
  return null;
}

/** Build a scrubbed environment so RoleLoop DB/payment/session secrets never reach the agent subprocess. */
function buildScrubbedEnv(dshHome, overrides = {}) {
  /** @type {NodeJS.ProcessEnv} */
  const env = {
    DSH_HOME: dshHome,
    HOME: dshHome,
    USERPROFILE: dshHome,
    NODE_ENV: process.env.NODE_ENV || "production",
  };
  const allowKeys = [
    "PATH",
    "Path",
    "PATHEXT",
    "SystemRoot",
    "WINDIR",
    "COMSPEC",
    "TEMP",
    "TMP",
    "TMPDIR",
    "LANG",
    "LC_ALL",
    "TERM",
    "DEEPSEEK_API_KEY",
    "DEEPSEEK_BASE_URL",
    "OPENAI_API_KEY",
    "OPENAI_BASE_URL",
    "ANTHROPIC_API_KEY",
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "NO_PROXY",
  ];
  for (const key of allowKeys) {
    if (process.env[key]) env[key] = process.env[key];
  }
  if (overrides.deepSeekApiKey) {
    env.DEEPSEEK_API_KEY = overrides.deepSeekApiKey;
  }
  return env;
}

function writeJsonRpc(child, payload) {
  if (!child.stdin.writable) return false;
  child.stdin.write(`${JSON.stringify(payload)}\n`);
  return true;
}

function cleanupRun(run) {
  if (run.closed) return;
  run.closed = true;
  clearTimeout(run.runTimer);
  activeRuns.delete(run.runId);
  for (const [, pending] of run.pendingClientRequests) {
    clearTimeout(pending.timer);
    pending.reject(new Error("Harness run closed"));
  }
  run.pendingClientRequests.clear();
  run.pendingServerRequests.clear();

  try {
    if (!run.child.killed) {
      writeJsonRpc(run.child, { jsonrpc: "2.0", id: "shutdown-final", method: "shutdown" });
      run.child.stdin.end();
    }
  } catch {
    // ignore closed pipe
  }
  const killTimer = setTimeout(() => {
    try {
      if (!run.child.killed) run.child.kill("SIGKILL");
    } catch {
      // already exited
    }
  }, 2000);
  killTimer.unref?.();

  setTimeout(() => {
    try {
      fs.rmSync(run.sandboxDir, { recursive: true, force: true });
    } catch {
      // best-effort temp cleanup
    }
  }, 3000).unref?.();
}

function sendClientRequest(run, method, params, timeoutMs = 30_000) {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      run.pendingClientRequests.delete(id);
      reject(new Error(`RPC ${method} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    run.pendingClientRequests.set(id, { resolve, reject, timer });
    const ok = writeJsonRpc(run.child, { jsonrpc: "2.0", id, method, params });
    if (!ok) {
      clearTimeout(timer);
      run.pendingClientRequests.delete(id);
      reject(new Error(`Unable to write RPC ${method}: runtime stdin closed`));
    }
  });
}

async function handleStartRun(req, res) {
  if (!isAuthorized(req)) {
    return sendJson(res, 401, { error: "Unauthorized worker token" });
  }
  if (activeRuns.size >= MAX_CONCURRENT_RUNS) {
    return sendJson(res, 429, { error: "Worker is at max concurrent sessions. Please retry shortly." });
  }

  const launch = resolveDshLaunch();
  if (!launch) {
    return sendJson(res, 503, {
      error: "DeepSeek Harness runtime path not configured. Set DSH_REPO_DIR or DSH_BIN on dsh-worker.",
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return sendJson(res, 400, { error: "prompt is required" });
  }

  const studentApiKey =
    typeof body.apiKey === "string" ? body.apiKey.trim().slice(0, 256) : "";
  if (!studentApiKey && !process.env.DEEPSEEK_API_KEY) {
    return sendJson(res, 400, {
      error: "Please enter your DeepSeek API key (BYOK) to run this session.",
    });
  }
  if (studentApiKey && studentApiKey.length < 10) {
    return sendJson(res, 400, {
      error: "The supplied API key looks too short. Please paste a valid DeepSeek API key.",
    });
  }

  const context = body.context === "interview" ? "interview" : "studio";
  const provider =
    typeof body.provider === "string" && body.provider.trim()
      ? body.provider.trim()
      : DEFAULT_PROVIDER;
  const model =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim()
      : DEFAULT_MODEL;
  const usePlanMode = Boolean(body.planMode);
  const maxTokens =
    Number.isFinite(body.maxTokens) && body.maxTokens > 0
      ? Math.min(32_768, Math.floor(body.maxTokens))
      : 8192;
  const timeZone =
    typeof body.timeZone === "string" && body.timeZone.trim()
      ? body.timeZone.trim()
      : undefined;

  const runId = crypto.randomUUID();
  const sessionId =
    typeof body.sessionId === "string" && /^[a-zA-Z0-9._-]{4,120}$/.test(body.sessionId)
      ? body.sessionId
      : `rl-${runId}`;

  const sandboxDir = path.join(os.tmpdir(), "roleloop-dsh-runs", runId);
  const dshHome = path.join(sandboxDir, "dsh-home");
  const workspaceDir = path.join(sandboxDir, "workspace");
  fs.mkdirSync(dshHome, { recursive: true });
  fs.mkdirSync(workspaceDir, { recursive: true });

  // Seed optional starter files sent by RoleLoop mission templates
  if (Array.isArray(body.files)) {
    for (const file of body.files.slice(0, 20)) {
      if (!file || typeof file.path !== "string" || typeof file.content !== "string") continue;
      const safeRel = path.normalize(file.path).replace(/^(\.\.(\/|\\|$))+/, "");
      const target = path.resolve(workspaceDir, safeRel);
      if (!target.startsWith(workspaceDir + path.sep)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, file.content.slice(0, 100_000), "utf8");
    }
  }

  const cliArgs = [...launch.args, "--profile", DSH_PROFILE];
  if (DSH_PATCH_FILE && fs.existsSync(path.resolve(DSH_PATCH_FILE))) {
    cliArgs.push("--patch", path.resolve(DSH_PATCH_FILE));
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();

  const child = spawn(launch.command, cliArgs, {
    cwd: launch.cwd,
    env: buildScrubbedEnv(dshHome, { deepSeekApiKey: studentApiKey || undefined }),
    stdio: ["pipe", "pipe", "pipe"],
  });

  const runTimer = setTimeout(() => {
    sendSse(res, "error", {
      runId,
      message: `Session exceeded max runtime (${Math.round(RUN_TIMEOUT_MS / 1000)}s) and was stopped.`,
    });
    cleanupRun(run);
    res.end();
  }, RUN_TIMEOUT_MS);

  /** @type {ActiveRun} */
  const run = {
    runId,
    sessionId,
    child,
    res,
    sandboxDir,
    pendingClientRequests: new Map(),
    pendingServerRequests: new Map(),
    closed: false,
    runTimer,
  };
  activeRuns.set(runId, run);

  const stderrTail = [];
  child.stderr.on("data", (chunk) => {
    const line = chunk.toString("utf8").trim();
    if (!line) return;
    stderrTail.push(line);
    if (stderrTail.length > 20) stderrTail.shift();
  });

  const rl = readline.createInterface({ input: child.stdout });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }

    // Response to our outbound request
    if (msg.id !== undefined && msg.method === undefined) {
      const pending = run.pendingClientRequests.get(String(msg.id));
      if (!pending) return;
      clearTimeout(pending.timer);
      run.pendingClientRequests.delete(String(msg.id));
      if (msg.error) {
        pending.reject(new Error(msg.error.message || `RPC error ${msg.error.code}`));
      } else {
        pending.resolve(msg.result);
      }
      return;
    }

    // Server -> client request (approval / user question)
    if (msg.id !== undefined && typeof msg.method === "string") {
      if (msg.method === "approval/request") {
        const requestId = crypto.randomUUID();
        run.pendingServerRequests.set(requestId, { rpcId: msg.id, kind: "approval" });
        sendSse(res, "approval_request", {
          runId,
          requestId,
          params: msg.params || {},
        });
        return;
      }
      if (msg.method === "user-question/ask") {
        const requestId = String(msg.params?.requestId || crypto.randomUUID());
        run.pendingServerRequests.set(requestId, { rpcId: msg.id, kind: "question" });
        sendSse(res, "question", {
          runId,
          requestId,
          params: msg.params || {},
        });
        return;
      }
      writeJsonRpc(child, {
        jsonrpc: "2.0",
        id: msg.id,
        error: { code: -32601, message: `Unsupported host request: ${msg.method}` },
      });
      return;
    }

    // Server notification
    if (typeof msg.method === "string") {
      if (msg.method === "session.status") {
        sendSse(res, "status", { runId, ...msg.params });
      } else if (msg.method === "session.event") {
        sendSse(res, "event", { runId, ...msg.params });
      } else if (msg.method === "subagent.started" || msg.method === "subagent.finished") {
        sendSse(res, "subagent", { runId, kind: msg.method, ...msg.params });
      } else if (msg.method === "session.query.completed") {
        sendSse(res, "query_completed", { runId, ...msg.params });
      } else if (msg.method === "user-question.cancelled") {
        sendSse(res, "question_cancelled", { runId, ...msg.params });
      }
    }
  });

  req.on("close", () => {
    if (!run.closed && !res.writableEnded) {
      cleanupRun(run);
    }
  });

  sendSse(res, "run_started", {
    runId,
    sessionId,
    context,
    provider,
    model,
    planMode: usePlanMode,
  });

  try {
    await sendClientRequest(
      run,
      "initialize",
      {
        cwd: workspaceDir,
        approvalRequests: true,
        provider,
        model,
        maxTokens,
        capabilities: { userQuestions: true },
      },
      25_000
    );

    const rolePrefix =
      context === "interview"
        ? "Focus on coaching the student for a technical interview: score clarity, depth, edge cases, and provide a stronger model answer."
        : "Focus on engineering quality and clear architectural overview for a student builder.";

    const composedPrompt = `${ROLELOOP_SYSTEM_PREFIX} ${rolePrefix}\n\n${prompt}`;
    const finalInput = usePlanMode ? `/plan ${composedPrompt}` : composedPrompt;

    await sendClientRequest(
      run,
      "session/query",
      {
        sessionId,
        contentBlocks: [{ type: "text", text: finalInput }],
        ...(timeZone ? { timeZone } : {}),
      },
      30_000
    );

    await sendClientRequest(run, "session/wait", { sessionId }, RUN_TIMEOUT_MS);

    sendSse(res, "done", { runId, sessionId, finishReason: "completed" });
  } catch (err) {
    const tail = stderrTail.slice(-5).join("\n");
    sendSse(res, "error", {
      runId,
      sessionId,
      message: err instanceof Error ? err.message : String(err),
      ...(tail ? { detail: tail } : {}),
    });
  } finally {
    cleanupRun(run);
    if (!res.writableEnded) res.end();
  }
}

async function handleApproval(req, res, runId) {
  if (!isAuthorized(req)) return sendJson(res, 401, { error: "Unauthorized" });
  const run = activeRuns.get(runId);
  if (!run) return sendJson(res, 404, { error: "Run not found or already finished" });
  const body = await readJsonBody(req);
  const requestId = String(body.requestId || "");
  const outcome = String(body.outcome || "rejected");
  if (!ALLOWED_APPROVAL_OUTCOMES.has(outcome)) {
    return sendJson(res, 400, { error: "outcome must be allowed-once, rejected, or cancelled" });
  }
  const entry = run.pendingServerRequests.get(requestId);
  if (!entry || entry.kind !== "approval") {
    return sendJson(res, 404, { error: "Pending approval request not found" });
  }
  run.pendingServerRequests.delete(requestId);
  writeJsonRpc(run.child, {
    jsonrpc: "2.0",
    id: entry.rpcId,
    result: { outcome },
  });
  return sendJson(res, 200, { ok: true, requestId, outcome });
}

async function handleQuestion(req, res, runId) {
  if (!isAuthorized(req)) return sendJson(res, 401, { error: "Unauthorized" });
  const run = activeRuns.get(runId);
  if (!run) return sendJson(res, 404, { error: "Run not found or already finished" });
  const body = await readJsonBody(req);
  const requestId = String(body.requestId || "");
  const entry = run.pendingServerRequests.get(requestId);
  if (!entry || entry.kind !== "question") {
    return sendJson(res, 404, { error: "Pending question request not found" });
  }
  run.pendingServerRequests.delete(requestId);
  const result = body.cancelled
    ? { cancelled: true }
    : { answers: Array.isArray(body.answers) ? body.answers : [] };
  writeJsonRpc(run.child, {
    jsonrpc: "2.0",
    id: entry.rpcId,
    result,
  });
  return sendJson(res, 200, { ok: true, requestId });
}

function handleCancel(req, res, runId) {
  if (!isAuthorized(req)) return sendJson(res, 401, { error: "Unauthorized" });
  const run = activeRuns.get(runId);
  if (!run) return sendJson(res, 404, { error: "Run not found or already finished" });
  sendSse(run.res, "done", { runId, sessionId: run.sessionId, finishReason: "cancelled" });
  cleanupRun(run);
  if (!run.res.writableEnded) run.res.end();
  return sendJson(res, 200, { ok: true, runId, cancelled: true });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
  const pathname = url.pathname;

  if (req.method === "GET" && pathname === "/health") {
    const launch = resolveDshLaunch();
    return sendJson(res, 200, {
      ok: true,
      service: "roleloop-dsh-worker",
      dshConfigured: Boolean(launch),
      profile: DSH_PROFILE,
      defaultProvider: DEFAULT_PROVIDER,
      defaultModel: DEFAULT_MODEL,
      activeRuns: activeRuns.size,
      maxConcurrentRuns: MAX_CONCURRENT_RUNS,
      hasDeepSeekKey: Boolean(process.env.DEEPSEEK_API_KEY),
      byokSupported: true,
    });
  }

  if (req.method === "POST" && pathname === "/v1/runs") {
    return handleStartRun(req, res);
  }

  const approvalMatch = pathname.match(/^\/v1\/runs\/([a-zA-Z0-9-]+)\/approval$/);
  if (req.method === "POST" && approvalMatch) {
    return handleApproval(req, res, approvalMatch[1]);
  }

  const questionMatch = pathname.match(/^\/v1\/runs\/([a-zA-Z0-9-]+)\/question$/);
  if (req.method === "POST" && questionMatch) {
    return handleQuestion(req, res, questionMatch[1]);
  }

  const cancelMatch = pathname.match(/^\/v1\/runs\/([a-zA-Z0-9-]+)\/cancel$/);
  if (req.method === "POST" && cancelMatch) {
    return handleCancel(req, res, cancelMatch[1]);
  }

  return sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, HOST, () => {
  const launch = resolveDshLaunch();
  console.log(
    `[roleloop-dsh-worker] listening on http://${HOST}:${PORT} (dsh=${launch ? launch.source : "UNCONFIGURED"}, auth=${WORKER_TOKEN ? "bearer" : "localhost-only"})`
  );
});
