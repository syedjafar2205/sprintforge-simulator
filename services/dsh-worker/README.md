# RoleLoop DeepSeek Harness Worker (`services/dsh-worker`)

Zero-dependency Node.js SSE service that bridges RoleLoop's Next.js app (AI Agent Studio & Live Interview) to an isolated **DeepSeek Harness (`dsh --profile sdk`)** runtime over stdio JSON-RPC 2.0.

## Why a separate worker?
- Vercel / serverless functions cannot hold long-running `dsh` child processes or local sandbox directories.
- Keeps RoleLoop's database, auth, and payment secrets completely scrubbed from agent subprocesses.
- Runs each student session in a disposable temp `DSH_HOME` + workspace with hard concurrency & runtime limits.

## Run Locally (with your cloned `deepseek-harness` repo)

```powershell
$env:DSH_REPO_DIR="C:\Users\Syedj\.gemini\antigravity\scratch\deepseek-harness"
$env:DSH_WORKER_TOKEN="dev-secret-change-me"
# Optional server fallback key; leave unset for pure student BYOK mode!
# $env:DEEPSEEK_API_KEY="sk-your-key-here"
node services/dsh-worker/src/server.mjs
```

Then configure RoleLoop (`.env.local`):

```env
DSH_WORKER_URL=http://127.0.0.1:4120
DSH_WORKER_TOKEN=dev-secret-change-me
```

## Endpoints
- `GET /health` — runtime readiness & active session count
- `POST /v1/runs` — starts a session and streams SSE (`run_started`, `status`, `event`, `subagent`, `approval_request`, `question`, `done`, `error`)
- `POST /v1/runs/:runId/approval` — resolves an `approval/request` (`allowed-once`, `rejected`, `cancelled`)
- `POST /v1/runs/:runId/question` — resolves a `user-question/ask` request
- `POST /v1/runs/:runId/cancel` — stops and reaps the session

## Production Safety
Never run untrusted multi-user workloads on your primary application host. Deploy this worker inside isolated containers or microVMs (Fly Machines, Railway, ECS, or dedicated Docker host) with CPU/RAM/network limits, set `DSH_WORKER_TOKEN`, and review `deepseek-harness/SAFETY.md`.
