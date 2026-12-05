import type { RichLessonSeed } from "./academy-types";

export const DEVOPS_PHASES: RichLessonSeed[][] = [
  // Phase 1: Linux Essentials & Process Model
  [
    {
      name: "Linux Permissions (chmod 600 / 755) & Ownership",
      analogy:
        "File permissions `rwx` (`4 + 2 + 1`) are three locks on every server file: Owner, Group, and Everyone. Giving `.env` keys `777` leaves your vault wide open to every script on the host.",
      mistake:
        "Fixing SSH or script errors by running `chmod 777` blindly in production—violating SSH key strict checks and exposing secrets.",
      code: `const perm = (r, w, x) => (r ? 4 : 0) + (w ? 2 : 0) + (x ? 1 : 0);\nconsole.log("App Binary 755:", "" + perm(1,1,1) + perm(1,0,1) + perm(1,0,1), "| Private Key 600:", "" + perm(1,1,0) + perm(0,0,0) + perm(0,0,0));`,
      out: "App Binary 755: 755 | Private Key 600: 600",
      realUse: "locking down `.env` files, TLS keys, and SSH deploy credentials cleanly",
      kw: ["perm", "600"],
      blueprint: [
        "1. Owner Bits | r=4, w=2, x=1 | Only app service user reads secrets (`600`)",
        "2. Group Bits | Least Privilege Read | Shared deploy artifacts read-only (`640`/`755`)",
        "3. World Bits | Zero Access on Secrets | Public users must get `0` on config files",
        "4. Non-Root | `chown appuser:appgroup` | Blocks privilege escalation cleanly",
      ],
      bugCode: `// Quick CI deploy script:\n// chmod 777 ~/.ssh/id_rsa .env.production`,
      bugQ: "Why will OpenSSH refuse `id_rsa` immediately after `chmod 777` cleanly?",
      bugFix: "Private keys readable by group/others (`777`) fail SSH strict permission checks (`600` required) and leak secrets",
      bugWrongs: [
        "SSH requires files to end in `.pem.json`",
        "`777` deletes executable flags cleanly",
      ],
      bugWhy: "Use `600` for private keys and `.env` secrets, and `755` for public runnable scripts.",
      flashQ: "What does `chmod 644 config.json` grant cleanly?",
      flashA: "Owner can Read+Write (`6 = 4+2`), while Group and Others can only Read (`4`).",
    },
    {
      name: "Linux Processes & Signals (SIGTERM vs SIGKILL)",
      analogy:
        "`SIGTERM (15)` politely taps the chef on the shoulder ('finish this order cleanly and lock up'); `SIGKILL (9)` pulls the kitchen breaker instantly, leaving half-cooked plates dropped!",
      mistake:
        "Killing Node/Postgres workers with `kill -9` during deploys—dropping live user checkouts mid-flight.",
      code: `let inflight = 2;\nfunction onSigTerm() { inflight = 0; return "Drained requests -> Exit(0)"; }\nconsole.log("Before:", inflight, "| Grace Shutdown:", onSigTerm());`,
      out: "Before: 2 | Grace Shutdown: Drained requests -> Exit(0)",
      realUse: "zero-drop container shutdowns during rolling upgrades & autoscale down",
      kw: ["onSigTerm", "Exit(0)"],
      blueprint: [
        "1. SIGTERM(15) | Stop Accepting New Conn | Load balancer pulls pod out of rotation",
        "2. Drain Window | Finish Active Queries | Let open HTTP responses complete (< 10s)",
        "3. Close Pools | `pgPool.end()` & Flush Logs | Releases DB slots cleanly without errors",
        "4. SIGKILL(9) | Fallback After 30s Grace | Force-reaps hung processes only if stuck",
      ],
      bugCode: `// Deploy script restarts API:\n// pkill -9 node && node server.js`,
      bugQ: "Why do users see intermittent 502 Bad Gateway resets during `pkill -9` deploys?",
      bugFix: "`kill -9` (`SIGKILL`) cannot be caught, terminating active HTTP connections and uncommitted work mid-flight",
      bugWrongs: [
        "`pkill -9` waits 60 seconds automatically",
        "Node.js catches `SIGKILL` cleanly in `process.on`",
      ],
      bugWhy: "Send `SIGTERM`, trap it inside your server to stop accepting new sockets, drain open requests, and exit `0`.",
      flashQ: "Can a process intercept `SIGKILL` (`kill -9`) cleanly?",
      flashA: "No—the Linux kernel executes `SIGKILL` immediately; only `SIGTERM` / `SIGINT` can be caught for graceful shutdown.",
    },
    {
      name: "Environment Variables, .env & Secret Hygiene",
      analogy:
        "Never weld the house key into the front door blueprint (Git)! Keep config secrets inside runtime environment variables loaded securely per environment.",
      mistake:
        "Committing `DATABASE_URL` or `NEXT_PUBLIC_API_SECRET` cleanly into GitHub—leaking production keys into browser bundles and repo history.",
      code: `const cfg = { publicUrl: "https://roleloop.app", dbSecret: "ENV_ONLY" };\nconst safeForBrowser = Object.keys(cfg).filter((k) => k.startsWith("public"));\nconsole.log("Exposed to client bundle:", safeForBrowser.join(", "));`,
      out: "Exposed to client bundle: publicUrl",
      realUse: "separating Next.js server secrets cleanly from public browser variables",
      kw: ["startsWith", "public"],
      blueprint: [
        "1. Fail Fast Boot | Validate Required Env Vars | Reject startup if `SESSION_SECRET` missing",
        "2. Bundle Split | Only `NEXT_PUBLIC_*` Client | Private secrets NEVER reach client JS",
        "3. `.gitignore` | Ignore All `.env*.local` | Blocks accidental staging key commits",
        "4. Key Rotation | Independent Prod/Stage Keys | Staging leak never compromises prod DB",
      ],
      bugCode: `// next app component ('use client'):\nconst token = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;`,
      bugQ: "What critical security leak occurs with `NEXT_PUBLIC_STRIPE_SECRET_KEY`?",
      bugFix: "Next.js inlines every `NEXT_PUBLIC_*` variable straight into public browser JavaScript readable via DevTools",
      bugWrongs: [
        "Next.js encrypts `NEXT_PUBLIC_` vars automatically",
        "Browsers strip keys ending in `SECRET`",
      ],
      bugWhy: "Keep secret tokens strictly in server-only env vars (`SESSION_SECRET`, `DATABASE_URL`) read inside API routes / server actions.",
      flashQ: "If a secret is accidentally pushed in a git commit and then removed in commit 2, is it safe?",
      flashA: "No—it stays in commit 1 history forever, so you must immediately REVOKE and ROTATE the leaked secret.",
    },
    {
      name: "Log Triage With grep, awk & jq Streams",
      analogy:
        "Searching a 2GB server log manually takes hours; piping structured logs (`grep status=500 | jq`) isolates the exact failing user request in 2 seconds.",
      mistake:
        "Printing multi-line unstructured strings without `requestId` or `status`, making production `grep` filtering nearly blind.",
      code: `const logs = ['{"req":"r1","status":200}', '{"req":"r2","status":502,"route":"/api/pay"}'];\nconst errs = logs.map((l) => JSON.parse(l)).filter((x) => x.status >= 500);\nconsole.log("5xx Count:", errs.length, "| Route:", errs[0].route);`,
      out: "5xx Count: 1 | Route: /api/pay",
      realUse: "pinpointing P0 checkout failures fast during live on-call incident triage",
      kw: ["JSON.parse", "status >= 500"],
      blueprint: [
        "1. JSON Lines | One Event Per Log Line | Enables instant `jq` field queries",
        "2. Stream Filter | `grep` / `rg` Status 5xx | Cuts 1M lines down to actionable faults",
        "3. Request Trace | Follow Single `traceId` | Reconstructs full lifecycle end-to-end",
        "4. Safe Redact | Strip Tokens/Passwords Pre-Log | Keeps debug logs GDPR/DPDP compliant",
      ],
      bugCode: `console.log("User login failed for token=" + req.body.password + " email=" + req.body.email);`,
      bugQ: "What severe hygiene bug occurs in this error log line?",
      bugFix: "Logging raw user `password` / tokens in plaintext exposes credentials to anyone viewing log aggregators",
      bugWrongs: [
        "`console.log` truncates emails after `@`",
        "String concatenation fails cleanly in Linux pipes",
      ],
      bugWhy: "Never log passwords, session cookies, or full auth tokens—log only safe `userId`, `route`, `status`, and masked metadata.",
      flashQ: "Why log structured single-line JSON instead of pretty multi-line strings in prod?",
      flashA: "Log collectors (Datadog, CloudWatch, Loki, `jq`) treat each newline as a separate log entry, splitting multi-line logs apart.",
    },
  ],
  // Phase 2: Networking, DNS & HTTP Debugging
  [
    {
      name: "Sockets, Ports & ss / Health Port Debugging",
      analogy:
        "An IP address picks the office building; a Port (`:3000`, `:5432`) picks the exact suite door. Binding to `127.0.0.1` instead of `0.0.0.0` locks the suite door inside containers!",
      mistake:
        "Starting a Docker container listening on `localhost` (`127.0.0.1:3000`)—leaving Nginx/Load Balancer getting `Connection Refused` from outside.",
      code: `const checkBind = (host) => (host === "0.0.0.0" ? "Reachable across container bridge" : "Blocked outside localhost");\nconsole.log("127.0.0.1:", checkBind("127.0.0.1"), "| 0.0.0.0:", checkBind("0.0.0.0"));`,
      out: "127.0.0.1: Blocked outside localhost | 0.0.0.0: Reachable across container bridge",
      realUse: "fixing `502 Bad Gateway` / `Connection Refused` container startup bugs cleanly",
      kw: ["0.0.0.0", "checkBind"],
      blueprint: [
        "1. Bind Address | Listen on `0.0.0.0:PORT` | Exposes app to container/LB network bridge",
        "2. Socket Check | `ss -tulpn` / Probe | Confirms process actively owns target port",
        "3. Firewall SG | Allow Only LB -> App Port | DB `:5432` stays private inside VPC",
        "4. Health Route | `GET /api/health` -> 200 | Proves process + DB pool accept connections",
      ],
      bugCode: `server.listen(3000, "127.0.0.1", () => console.log("Ready inside Docker!"));`,
      bugQ: "Why does the host load balancer fail to connect to Docker port `3000` cleanly?",
      bugFix: "Binding strictly to loopback `127.0.0.1` inside a container rejects connections arriving across the virtual network bridge (`0.0.0.0` needed)",
      bugWrongs: [
        "Docker disables port `3000` by default",
        "`console.log` blocks TCP port binding",
      ],
      bugWhy: "Always bind containerized servers to `0.0.0.0` while locking external VPC security groups cleanly.",
      flashQ: "What command checks which process is listening on port `5432` on Linux?",
      flashA: "`ss -tulpn | grep 5432` (or `lsof -i :5432`).",
    },
    {
      name: "DNS & Internal VPC Service Discovery",
      analogy:
        "Inside Docker Compose or Kubernetes, you never hardcode fragile internal IPs like `172.18.0.4` that change on restart—call the service name (`postgres:5432`) via built-in DNS!",
      mistake:
        "Hardcoding container IP addresses in `.env`—breaking DB connectivity cleanly every time Kubernetes/Docker restarts a pod.",
      code: `const services = { db: "postgres-svc", cache: "redis-svc" };\nconsole.log("Connect URI:", "postgres://app@" + services.db + ":5432/roleloop");`,
      out: "Connect URI: postgres://app@postgres-svc:5432/roleloop",
      realUse: "connecting Next.js/FastAPI containers reliably to Managed Postgres & Redis",
      kw: ["postgres-svc", "5432"],
      blueprint: [
        "1. Service Name | `postgres` / `db.internal` | Abstracts shifting pod IPs cleanly",
        "2. Internal DNS | Docker / CoreDNS Resolver | Maps service name -> healthy endpoints",
        "3. Negative TTL | Cache-Aware Pool Reconnect | Re-resolves if primary DB fails over",
        "4. Probe Command | `dig` / `nslookup` Debug | Isolates DNS misconfigs from app bugs",
      ],
      bugCode: `const dbUrl = "postgres://user:pass@172.19.0.3:5432/prod"; // Pod restarted -> new IP 172.19.0.8!`,
      bugQ: "Why did `ETIMEDOUT` hit immediately after redeploying Postgres?",
      bugFix: "Hardcoded container IP `172.19.0.3` became stale upon container recreation instead of using stable DNS `postgres`",
      bugWrongs: [
        "PostgreSQL bans port 5432 after redeploys",
        "Private `172.19.x.x` IPs are banned over TCP",
      ],
      bugWhy: "Use internal DNS hostnames (`db.internal` or Compose service names) cleanly.",
      flashQ: "What causes stale DNS caching inside long-lived Node/Java processes?",
      flashA: "Holding persistent pooled connections or infinite DNS TTL caches until pools recycle on connection error/maxLifetime.",
    },
    {
      name: "cURL Debugging: TLS, Status Codes & Headers",
      analogy:
        "`curl -I` and `curl -v` are X-ray glasses for HTTP: see TLS handshakes, redirects, exact latency, CORS headers, and raw status codes in 1 second.",
      mistake:
        "Debugging API errors blindly by clicking in the browser UI instead of testing the exact route with `curl -i` first.",
      code: `const inspectCurl = (status, hdrs) => (status === 401 ? "Auth cookie/token check" : hdrs["content-type"]);\nconsole.log("Probe 1:", inspectCurl(401, {}), "| Probe 2:", inspectCurl(200, { "content-type": "application/json" }));`,
      out: "Probe 1: Auth cookie/token check | Probe 2: application/json",
      realUse: "reproducing 401/403/502 production bugs from staging CLI cleanly",
      kw: ["inspectCurl", "application/json"],
      blueprint: [
        "1. TCP + TLS | `curl -v https://...` | Verifies DNS IP, port reachability, and cert validity",
        "2. Req Headers | `-H 'Content-Type: json'` | Eliminates browser CORS/UI noise cleanly",
        "3. Timing Audit | `-w '%{time_total}'` | Pinpoints DNS vs TLS vs Server TTFB ms",
        "4. Safe Replay | Keep Tokens Out of Logs | Never echo Prod tokens cleanly in CI logs",
      ],
      bugCode: `// Calling curl without -f inside CI deploy verification:\n// curl https://staging.roleloop.app/api/health  # returns HTTP 500 -> exits code 0 anyway!`,
      bugQ: "Why can `curl` exit with code `0` in CI even when `/api/health` returned `HTTP 500`?",
      bugFix: "Without `-f` (`--fail`), `curl` exits `0` cleanly on HTTP 4xx/5xx responses—hiding failed deployments!",
      bugWrongs: [
        "`curl` skips HTTPS checks unless `-X POST` is set",
        "HTTP 500 counts as redirect 302 in shells",
      ],
      bugWhy: "Always use `curl -fsS` in CI health checks so HTTP errors cleanly fail the pipeline.",
      flashQ: "What do the flags `-fsS` do in CI scripts?",
      flashA: "`-f` fails non-zero on HTTP 4xx/5xx, `-s` hides progress bar noise, and `-S` still prints real error messages if it fails.",
    },
    {
      name: "Campus NAT, Reverse Proxies & X-Forwarded-For",
      analogy:
        "When traffic passes through Cloudflare/Nginx before reaching your app, your server sees Nginx's local IP (`10.0.0.2`)—unless you carefully read verified proxy headers cleanly.",
      mistake:
        "Trusting raw client-spoofed `X-Forwarded-For` headers directly—letting attackers fake any IP cleanly to bypass admin IP rules!",
      code: `const clientIp = (trustedProxy, xff, sock) => (trustedProxy ? xff.split(",")[0].trim() : sock);\nconsole.log("Trusted LB:", clientIp(true, "203.0.113.9, 10.0.0.2", "10.0.0.2"));`,
      out: "Trusted LB: 203.0.113.9",
      realUse: "accurate security logs & IP fallback without spoofing vulnerabilities",
      kw: ["trustedProxy", "xff.split"],
      blueprint: [
        "1. Direct Hop | `req.socket.remoteAddress` | Unspoofable direct TCP peer IP",
        "2. Edge LB Append | `X-Forwarded-For` / `CF-IP` | Cloud proxy appends real client IP",
        "3. Trust Depth | Read Rightmost Proxy Hop | Ignores attacker-forged leftmost `XFF` strings",
        "4. Campus Safe | Key Limits by User Session | Shared NAT Wi-Fi won't lock whole college",
      ],
      bugCode: `const userIp = req.headers["x-forwarded-for"]; // Client directly sends X-Forwarded-For: 127.0.0.1!`,
      bugQ: "How can an attacker bypass naive `isLocalhost` or IP rate limits if your server blindly trusts `X-Forwarded-For`?",
      bugFix: "Attackers simply inject fake `X-Forwarded-For: 1.2.3.4` headers on direct requests unless sanitized at the trusted LB",
      bugWrongs: [
        "HTTP headers cannot contain periods `.`",
        "Browsers strip `X-Forwarded-For` from POST requests",
      ],
      bugWhy: "Use platform-verified headers (like Vercel/Cloudflare edge IPs) cleanly and NEVER rely on client IP alone for auth.",
      flashQ: "Why is `Trust Proxy = true` dangerous if your Node app is also reachable directly bypassing Nginx?",
      flashA: "Direct callers could forge `X-Forwarded-For` freely cleanly unless firewall rules block non-proxy traffic.",
    },
  ],
  // Phase 3: Reverse Proxies, TLS & Edge Headers
  [
    {
      name: "Nginx Reverse Proxy & Keep-Alive Upstreams",
      analogy:
        "Nginx stands at the front door greeting 10,000 browsers, serving cached CSS in 1ms, and cleanly forwarding only dynamic API calls over warm keep-alive pipes to your Node/Python backend.",
      mistake:
        "Forwarding requests with default short proxy timeouts cleanly—causing 504 timeouts or opening fresh TCP connections on every single upstream call.",
      code: `const upstream = { keepalive: 64, proxyTimeoutSec: 30, path: "/api/" };\nconsole.log("Nginx Pool:", upstream.keepalive, "conns | Timeout:", upstream.proxyTimeoutSec + "s");`,
      out: "Nginx Pool: 64 conns | Timeout: 30s",
      realUse: "routing Next.js frontend + FastAPI/Worker microservices cleanly on one domain",
      kw: ["keepalive", "proxyTimeoutSec"],
      blueprint: [
        "1. Front Gate | Ports 80 -> 443 Redirect | Upgrades all plain HTTP cleanly to HTTPS",
        "2. Static Offload | Serve Immutable `/_next/static` | Caches assets cleanly for 1 year",
        "3. Upstream Pool | Warm HTTP/1.1 Keep-Alive | Eliminates repeated internal TCP handshakes",
        "4. Body Caps | `client_max_body_size 2m` | Blocks oversized upload DoS early at edge",
      ],
      bugCode: `// Nginx config missing proxy_http_version 1.1 & Connection "";\n// Re-opens new TCP socket to Node on every request -> port exhaustion!`,
      bugQ: "Why can missing keep-alive headers between Nginx and Node exhaust ephemeral ports under high RPS?",
      bugFix: "Nginx defaults to HTTP/1.0 (`Connection: close`) upstream, leaving thousands of `TIME_WAIT` sockets stuck",
      bugWrongs: [
        "Nginx prohibits HTTP/1.1 cleanly",
        "`TIME_WAIT` sockets increase CPU clock speed",
      ],
      bugWhy: "Configure `proxy_http_version 1.1`, `Connection \"\"`, and `keepalive` cleanly on Nginx upstream blocks.",
      flashQ: "What causes Nginx `502 Bad Gateway` vs `504 Gateway Timeout`?",
      flashA: "`502`: upstream app crashed/refused connection or sent invalid response; `504`: upstream accepted connection but took too long past `proxy_read_timeout`.",
    },
    {
      name: "TLS 1.3 Termination, Cert Renewal & HSTS",
      analogy:
        "TLS locks your browser-to-server mailbox with verified keys; Automated ACME (Let's Encrypt) renews certificates every 60 days silently so the site never wakes up with a 'Connection Not Private' red screen!",
      mistake:
        "Manually renewing TLS certs with calendar reminders—forgetting once cleanly and taking production offline globally.",
      code: `const certDaysLeft = 18;\nconst renewAction = certDaysLeft <= 30 ? "Auto-Renew Certbot (60s)" : "Healthy";\nconsole.log("TLS Status:", renewAction);`,
      out: "TLS Status: Auto-Renew Certbot (60s)",
      realUse: "zero-cost automated HTTPS with HSTS protection cleanly",
      kw: ["Auto-Renew", "certDaysLeft"],
      blueprint: [
        "1. TLS 1.3 Handshake | 1-RTT Fast Cipher | Encrypts cookies, logins & payloads in transit",
        "2. Auto ACME | Renew When <= 30 Days | Never expires unexpectedly on weekends",
        "3. HTTP -> HTTPS | 308 Permanent Upgrade | Prevents plaintext downgrade sniffing",
        "4. HSTS Header | `max-age=31536000` | Tells browser NEVER connect over plain HTTP",
      ],
      bugCode: `// Redirects missing HSTS header:\n// Strict-Transport-Security omitted on public HTTPS banking app`,
      bugQ: "Without `Strict-Transport-Security` (HSTS), what downgrade attack threatens users on café Wi-Fi?",
      bugFix: "An attacker can intercept the first plain `http://` hop before redirect cleanly (SSL stripping)",
      bugWrongs: [
        "HSTS slows down DNS queries by 5 seconds",
        "HTTPS breaks when `max-age` exceeds 86400",
      ],
      bugWhy: "Emit `Strict-Transport-Security: max-age=31536000; includeSubDomains` cleanly on production HTTPS apps.",
      flashQ: "Why is TLS termination usually done at Nginx / Cloudflare / ALB instead of inside Python/Node?",
      flashA: "Offloads heavy crypto handshakes to optimized edge C/Rust proxies and lets L7 route, cache, and inspect cleanly.",
    },
    {
      name: "CORS Policy vs SameSite Auth Protection",
      analogy:
        "CORS tells browsers which external websites are allowed to read your API's response JSON; `Access-Control-Allow-Origin: *` combined with cookies is blocked intentionally by browsers!",
      mistake:
        "Reflecting arbitrary `req.headers.origin` back cleanly with `Access-Control-Allow-Credentials: true`—allowing any malicious site to steal authenticated user API data!",
      code: `const allowlist = new Set(["https://roleloop.vercel.app"]);\nconst getCorsOrigin = (origin) => (allowlist.has(origin) ? origin : null);\nconsole.log("Allowed?", getCorsOrigin("https://evil.com"), "| Official:", getCorsOrigin("https://roleloop.vercel.app"));`,
      out: "Allowed? null | Official: https://roleloop.vercel.app",
      realUse: "locking cross-origin API credentials strictly to verified frontends cleanly",
      kw: ["allowlist.has", "getCorsOrigin"],
      blueprint: [
        "1. Strict Allowlist | Explicit Origin Set | NEVER reflect unknown `Origin` headers",
        "2. Credentials | `SameSite=Lax` + CSRF Token | Blocks cross-site state-changing POSTs",
        "3. Preflight Cache | `OPTIONS` Max-Age 600s | Eliminates redundant CORS round-trips",
        "4. Note Spec | `curl` Ignores CORS | CORS protects browser tabs, NOT server auth!",
      ],
      bugCode: `res.setHeader("Access-Control-Allow-Origin", req.headers.origin);\nres.setHeader("Access-Control-Allow-Credentials", "true"); // Mirrors ANY attacker origin!`,
      bugQ: "Why is dynamically echoing `req.headers.origin` with `Allow-Credentials: true` an instant high-severity finding?",
      bugFix: "Any phishing page `https://evil.site` can run `fetch(..., { credentials: 'include' })` and read sensitive user data",
      bugWrongs: [
        "`Allow-Credentials` works only on `http://`",
        "Browsers ignore `Access-Control-Allow-Origin` on JSON responses",
      ],
      bugWhy: "Match against a fixed exact allowlist of trusted origins cleanly before emitting CORS headers.",
      flashQ: "Does configuring strict CORS protect your API from `curl` / Python bot scripts?",
      flashA: "No—CORS is enforced purely by web browsers; you MUST enforce server-side session auth + rate limits on every route.",
    },
    {
      name: "Security Response Headers (CSP, Frame, Nosniff)",
      analogy:
        "Security headers lock every browser safety latch: `nosniff` stops fake `.jpg` scripts, `frame-ancestors 'none'` blocks invisible clickjacking frames, and CSP blocks unauthorized scripts.",
      mistake:
        "Deploying apps cleanly without `X-Content-Type-Options: nosniff` or `frame-ancestors`, failing basic OWASP ZAP / Mozilla Observatory scans.",
      code: `const headers = { "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "strict-origin-when-cross-origin" };\nconsole.log("Header Count:", Object.keys(headers).length, "| Frame:", headers["x-frame-options"]);`,
      out: "Header Count: 3 | Frame: DENY",
      realUse: "passing MNC AppSec headers gate on RoleLoop `middleware.ts` cleanly",
      kw: ["nosniff", "DENY"],
      blueprint: [
        "1. Clickjack Lock | `X-Frame-Options: DENY` | Blocks invisible iframe tap hijacking",
        "2. MIME Sniff | `X-Content-Type-Options: nosniff` | Prevents browsers guessing `.txt` as JS",
        "3. Script Guard | Content-Security-Policy | Limits scripts/frames strictly to self/sandbox",
        "4. Referrer Safe | `strict-origin-when-cross-origin` | Never leaks private path query tokens out",
      ],
      bugCode: `// Serving user-uploaded avatars inside main domain with MIME sniffing enabled cleanly!`,
      bugQ: "What attack happens if a user uploads an HTML/JS payload disguised as `avatar.png` without `nosniff` or sandbox headers?",
      bugFix: "Older/lenient browsers can MIME-sniff content as HTML and execute stored XSS under your domain cleanly",
      bugWrongs: [
        "`nosniff` prevents PNG rendering completely",
        "Browsers auto-compile JSON into CSS cleanly",
      ],
      bugWhy: "Always send `X-Content-Type-Options: nosniff` and serve user uploads from isolated domains/sandboxes cleanly.",
      flashQ: "What does `Referrer-Policy: no-referrer` or `strict-origin-when-cross-origin` protect cleanly?",
      flashA: "Prevents secret URL paths or tokens (`/recruiter/SECRET_CODE`) from leaking inside the `Referer` header when clicking external links.",
    },
  ],
  // Phase 4: Containers & Dockerfile Mastery
  [
    {
      name: "Containers vs Virtual Machines (Namespaces & Cgroups)",
      analogy:
        "A VM boots an entire separate house with its own plumbing and roof (heavy GBs, 60s boot); Containers share the building's Linux kernel while isolating each apartment cleanly with locked doors (Namespaces) and utility caps (Cgroups) in milliseconds.",
      mistake:
        "Assuming a container guarantees VM-grade hardware isolation while still running processes as `root` with privileged flags.",
      code: `const spec = { namespace: "PID+NET mount isolation", cgroup: "512MB RAM / 1 vCPU limit", bootMs: 120 };\nconsole.log("Boot:", spec.bootMs + "ms |", spec.cgroup);`,
      out: "Boot: 120ms | 512MB RAM / 1 vCPU limit",
      realUse: "understanding why Kubernetes containers boot fast yet still need resource limits & non-root users",
      kw: ["namespace", "cgroup"],
      blueprint: [
        "1. Shared Kernel | Host Linux Syscalls | Zero hypervisor OS boot overhead",
        "2. Namespaces | Isolate PID, Net, Mount, User | Process sees only its own tiny world",
        "3. Cgroups | Enforce CPU & Memory Quotas | Stops 1 leaky container starving neighbors",
        "4. Immutable | Same Image Dev -> Prod | Eliminates 'works on my laptop' cleanly",
      ],
      bugCode: `// docker run --privileged -v /:/host my-untrusted-worker`,
      bugQ: "Why is `--privileged` + mounting `/` critically unsafe inside containers?",
      bugFix: "It disables namespace/capability isolation cleanly, letting container code take full root control over the host server",
      bugWrongs: [
        "`--privileged` halves network latency cleanly",
        "Linux containers automatically block host mounts under `-v /`",
      ],
      bugWhy: "Never run app containers with `--privileged`; drop unnecessary Linux capabilities and mount only minimal volumes.",
      flashQ: "In Linux containers cleanly, what is the difference between Namespaces and Cgroups?",
      flashA: "Namespaces control what a process can **see** (PIDs, network, files); Cgroups control how much it can **use** (RAM, CPU, I/O).",
    },
    {
      name: "Non-Root USER & Strict .dockerignore",
      analogy:
        "Copying your `.git`, `.env`, and `node_modules` into Docker via `COPY . .` without `.dockerignore` is like packing your house trash & spare keys inside your travel suitcase—slow, bloated, and leaky!",
      mistake:
        "Leaving out `.dockerignore` and running `node` as UID 0 (`root`) inside production containers.",
      code: `const ignored = ["node_modules", ".next", ".env*", ".git"];\nconst allowedCopy = ["package.json", "src/"].filter((f) => !ignored.includes(f));\nconsole.log("Clean Build Context:", allowedCopy.join(", "));`,
      out: "Clean Build Context: package.json, src/",
      realUse: "building small, fast, secret-free Docker images cleanly on CI",
      kw: ["ignored", "allowedCopy"],
      blueprint: [
        "1. `.dockerignore` | Exclude `.git`, `.env`, `node_modules` | Cuts context transfer by ~90%",
        "2. Drop Root | `RUN adduser` + `USER appuser` | Limits blast radius if app gets RCE",
        "3. Read-Only FS | Minimize Writable Mounts | Locks `/tmp` cleanly cleanly",
        "4. Secret Check | Dive / History Inspect | Confirms zero baked tokens in image layers",
      ],
      bugCode: `FROM node:22-alpine\nWORKDIR /app\nCOPY . .   # No .dockerignore! Also omits USER nonroot!`,
      bugQ: "Name two issues shipped into production by this Dockerfile.",
      bugFix: "1) Any local `.env` secrets & `.git` folder get baked into image layers, 2) App runs as container `root`",
      bugWrongs: [
        "Alpine automatically strips `.env` files on `COPY`",
        "`WORKDIR /app` drops privileges to UID 1000 cleanly",
      ],
      bugWhy: "Always ship a strict `.dockerignore` and switch to a non-root `USER node` cleanly before `CMD`.",
      flashQ: "Why is deleting `.env` in a second `RUN rm .env` layer still unsafe in Docker?",
      flashA: "Previous Docker layers stay permanently inside the image tar history; `.dockerignore` keeps it out from layer 1.",
    },
    {
      name: "Docker Layer Caching Order (Manifests Before Code)",
      analogy:
        "If changing 1 CSS typo in `src/` forces Docker to re-download 500MB of `npm install` packages every deploy, your CI takes 4 minutes instead of 15 seconds. Put rarely-changing `package.json` FIRST!",
      mistake:
        "Writing `COPY . .` BEFORE `RUN npm ci`—busting the dependency cache on every single code commit.",
      code: `const layers = ["COPY package.json package-lock.json ./", "RUN npm ci", "COPY src/ ./src/"];\nconsole.log("Layer 2 cached on src/ edit?", layers.indexOf("RUN npm ci") < layers.indexOf("COPY src/ ./src/"));`,
      out: "Layer 2 cached on src/ edit? true",
      realUse: "keeping GitHub Actions & Docker builds fast (~20s instead of 4m) cleanly",
      kw: ["npm ci", "indexOf"],
      blueprint: [
        "1. Base Image | Pin Major Tag (`node:22-alpine`) | Stable deterministic OS base layer",
        "2. Manifests Only | `COPY package*.json` FIRST | Invalidates cache ONLY when deps change",
        "3. Reproducible | `RUN npm ci --omit=dev` | Honors exact lockfile SHAs cleanly",
        "4. App Source | `COPY src/ ./src/` LAST | Rapid 3-second rebuilds on normal edits",
      ],
      bugCode: `FROM node:22-alpine\nCOPY . .\nRUN npm ci\nRUN npm run build`,
      bugQ: "Why does editing 1 comment inside `README.md` force a slow full `npm ci` download here?",
      bugFix: "`COPY . .` precedes `RUN npm ci`, busting Docker's layer cache whenever ANY file changes",
      bugWrongs: [
        "`npm ci` never caches anything in Docker",
        "`RUN npm run build` runs before `COPY` cleanly",
      ],
      bugWhy: "Copy `package.json` + `package-lock.json` alone before `RUN npm ci`, and `COPY src` afterward.",
      flashQ: "Why use `npm ci` instead of `npm install` inside Docker & CI?",
      flashA: "`npm ci` strictly installs exact `package-lock.json` versions cleanly (faster, deterministic, and fails if lockfile drifts).",
    },
    {
      name: "Multi-Stage Builds (1.2GB -> 120MB Slim Image)",
      analogy:
        "Build your furniture in a giant messy workshop with saws and wood shavings (Stage 1 `builder`), then move ONLY the finished desk into your clean apartment (Stage 2 `runner`)—leaving compilers & devDependencies behind!",
      mistake:
        "Shipping TypeScript compilers, C++ build headers, and `devDependencies` straight to production inside 1GB+ containers.",
      code: `const stageSizesMb = { singleStage: 1180, multiStageRunner: 135 };\nconsole.log("Size Reduction:", Math.round((1 - stageSizesMb.multiStageRunner / stageSizesMb.singleStage) * 100) + "%");`,
      out: "Size Reduction: 89%",
      realUse: "deploying tiny, fast-pulling Next.js `standalone` & Go/Python production containers",
      kw: ["multiStageRunner", "Math.round"],
      blueprint: [
        "1. Builder Stage | `AS builder` Full Tooling | Compiles TS/Next/Wheel artifacts cleanly",
        "2. Prune Stage | Drop DevDeps & Source Caches | Outputs minimal standalone runnable bundle",
        "3. Runner Stage | Clean Minimal Alpine / Slim | Copies ONLY built runtime (`COPY --from=builder`)",
        "4. Security Win | Fewer Shells/Binaries | Shrinks CVE attack surface & cold-start pull time",
      ],
      bugCode: `FROM node:22\nCOPY . .\nRUN npm install && npm run build\nCMD ["npm", "start"] // 1.3 GB fat image with TypeScript, gcc, vitest & python headers!`,
      bugQ: "How does a 2-stage Dockerfile slash this container from ~1.3 GB down toward ~130 MB?",
      bugFix: "Compile in Stage 1 (`AS builder`), then `COPY --from=builder` only the compiled runtime artifacts into a slim runner image",
      bugWrongs: [
        "Docker compresses 1.3 GB into 10 MB automatically on `docker push`",
        "Running `rm -rf` in layer 5 shrinks earlier layer 1 bytes cleanly",
      ],
      bugWhy: "Multi-stage builds discard all intermediate build toolchains completely cleanly from the final image.",
      flashQ: "What Next.js `next.config.ts` setting creates an ultra-minimal runtime folder for multi-stage Docker?",
      flashA: "`output: \"standalone\"` — copying just `.next/standalone` and `.next/static` without all `node_modules`.",
    },
  ],
  // Phase 5: Multi-Container Orchestration (Docker Compose)
  [
    {
      name: "Compose Service Networks & DNS Bridge",
      analogy:
        "Docker Compose puts your `web`, `postgres`, and `redis` containers in one private fenced backyard—they call each other by service name while only `web:3000` has a doorbell to the public street.",
      mistake:
        "Exposing Postgres `5432:5432` to `0.0.0.0` public internet on cloud VPS instances running Compose.",
      code: `const composeNet = { exposedPublic: ["web:443"], internalOnly: ["postgres:5432", "redis:6379"] };\nconsole.log("Public:", composeNet.exposedPublic.join(), "| Private:", composeNet.internalOnly.join(", "));`,
      out: "Public: web:443 | Private: postgres:5432, redis:6379",
      realUse: "running local & single-VM multi-service environments reproducibly cleanly",
      kw: ["internalOnly", "postgres:5432"],
      blueprint: [
        "1. Bridge Net | Private Compose DNS Network | Containers reach `http://api:8000` / `db:5432`",
        "2. Port Exposure | Publish Only Reverse Proxy | Keeps DB & Redis unreachable from outside",
        "3. `127.0.0.1:` Bind | Bind Admin Ports Local-Only | Allows SSH tunnel debug safely if needed",
        "4. Zero Secret Hardcode | Pass `.env` Cleanly via CLI | Never commit prod secrets into YAML",
      ],
      bugCode: `services:\n  postgres:\n    image: postgres:16\n    ports:\n      - "5432:5432"  # Binds 0.0.0.0:5432 publicly on cloud VM!`,
      bugQ: "Why is `\"5432:5432\"` risky on a public VPS running Docker?",
      bugFix: "Docker bypasses UFW cleanly and publishes port 5432 on `0.0.0.0` to the public internet unless omitted or bound to `127.0.0.1:5432:5432`",
      bugWrongs: [
        "`\"5432:5432\"` disables TCP passwords completely",
        "Compose requires exposing DB ports publicly for containers to talk",
      ],
      bugWhy: "Intra-container communication needs NO `ports:` mapping at all; only internal DNS (`postgres:5432`)!",
      flashQ: "If container `api` wants to talk to container `db` in the same Compose file, do you need `ports:` on `db`?",
      flashA: "No—containers on the same Docker network communicate directly on container ports via service name DNS (`db:5432`).",
    },
    {
      name: "depends_on + condition: service_healthy",
      analogy:
        "`depends_on: db` alone only checks if Postgres's front door unlocked—NOT whether Postgres actually finished recovering logs and started accepting SQL! Wait for `condition: service_healthy`.",
      mistake:
        "Watching `web` crash with `ECONNREFUSED postgres:5432` on boot because it started 2 seconds before Postgres finished initializing.",
      code: `const dbStatus = (ready) => (ready ? "healthy -> Start App" : "starting -> Wait pg_isready");\nconsole.log(dbStatus(false), "->", dbStatus(true));`,
      out: "starting -> Wait pg_isready -> healthy -> Start App",
      realUse: "zero-flake local dev & CI Postgres integration test booting",
      kw: ["pg_isready", "healthy"],
      blueprint: [
        "1. Health Probe | `pg_isready -U app` (`5s`) | Actively verifies DB accepts connections",
        "2. Compose Wait | `condition: service_healthy` | Blocks API startup until Postgres responds OK",
        "3. App Retry | Initial Connection Pool Backoff | Survives temporary restarts gracefully too",
        "4. Endpoint Check | `GET /api/health` Check | Signals orchestrator when app is truly ready",
      ],
      bugCode: `services:\n  api:\n    depends_on:\n      - db   # Api crashes 500ms later because Postgres init takes 3 seconds!`,
      bugQ: "Why does `api` still fail `ECONNREFUSED` even with `depends_on: [db]`?",
      bugFix: "Default `depends_on` waits only for container process creation, NOT `service_healthy` DB readiness (`pg_isready`)",
      bugWrongs: [
        "`depends_on` deletes environment variables cleanly",
        "Docker boots containers in reverse alphabetical order",
      ],
      bugWhy: "Pair a Postgres `healthcheck` (`pg_isready`) with `depends_on: { db: { condition: service_healthy } }`.",
      flashQ: "Why should app code STILL retry initial DB connects even with Compose healthchecks?",
      flashA: "In Kubernetes or cloud deploys, DB and app live separately and transient network blips can occur after startup.",
    },
    {
      name: "Named Volumes & Persistent Database Data",
      analogy:
        "Everything written inside a container's writable layer evaporates when that container is deleted—like chalk on a blackboard. Mount a Named Volume (`/var/lib/postgresql/data`) so user data survives container upgrades forever.",
      mistake:
        "Running `docker compose down && up` on a database container with NO mounted volume—wiping 100% of stored user data!",
      code: `const volumes = [{ mount: "/var/lib/postgresql/data", named: "pg_data", persists: true }];\nconsole.log("Survives container recreate?", volumes[0].persists, "->", volumes[0].named);`,
      out: "Survives container recreate? true -> pg_data",
      realUse: "ensuring Postgres/Redis state survives CI resets & container version upgrades",
      kw: ["pg_data", "persists"],
      blueprint: [
        "1. Ephemeral App | Container FS Throws Away | App containers stay stateless & disposable",
        "2. Named Volume | `pg_data:/var/lib/postgresql/data` | Persists across `down` / image pulls",
        "3. Caution Flag | Never Run `down -v` in Prod! | `-v` flag wipes named data volumes cleanly",
        "4. Backup Snap | Periodic `pg_dump` Off-Host | Protects against disk loss & accidental DELETE",
      ],
      bugCode: `// Production upgrade step:\n// docker compose down -v && docker compose up -d`,
      bugQ: "What disaster does the `-v` flag trigger inside `docker compose down -v`?",
      bugFix: "`-v` destroys all named volumes cleanly, erasing the database files on disk!",
      bugWrongs: [
        "`-v` turns on verbose logging only",
        "Postgres keeps backups automatically inside `/root`",
      ],
      bugWhy: "Never run `docker compose down -v` against persistent databases—use `up -d --no-deps` for safe rolling upgrades cleanly.",
      flashQ: "How do Bind Mounts differ from Docker Named Volumes?",
      flashA: "Bind mounts link a specific host folder (`./src:/app/src` for dev hot reload); Named volumes are Docker-managed storage (`pg_data`) ideal for DB persistence.",
    },
    {
      name: "Memory Limits, Restart Policies & OOM Guards",
      analogy:
        "Without a speed governor/RAM cap, 1 runaway container with a memory leak consumes 100% of the server's RAM and causes the Linux OOM Killer to crash Postgres too!",
      mistake:
        "Leaving containers with unlimited RAM and no `restart: unless-stopped` or log rotation—letting 1 memory leak or full disk take down an entire host.",
      code: `const limits = { memLimitMb: 512, restart: "unless-stopped", logMaxSize: "10m" };\nconsole.log("Cap:", limits.memLimitMb + "MB | Policy:", limits.restart);`,
      out: "Cap: 512MB | Policy: unless-stopped",
      realUse: "protecting host servers from single-container memory leaks & filled disks",
      kw: ["memLimitMb", "unless-stopped"],
      blueprint: [
        "1. Memory Cap | `mem_limit: 512m` | Isolates leak blasts strictly to buggy container",
        "2. CPU Quota | `cpus: 1.0` | Stops background job starving live web traffic",
        "3. Auto Recover | `restart: unless-stopped` | Recovers crashed processes after host reboot",
        "4. Log Rotation | `max-size: 10m`, `max-file: 3` | Prevents infinite console logs filling 100% disk",
      ],
      bugCode: `services:\n  ocr-worker:\n    image: pdf-ocr:latest  # No mem_limit, no logging limit!`,
      bugQ: "What happens to the entire Linux host after 30 days if `ocr-worker` prints 1GB/day of logs cleanly with no log driver limits?",
      bugFix: "Unrotated Docker JSON logs fill `/var/lib/docker` to `100%` disk capacity, crashing Postgres & Nginx cleanly",
      bugWrongs: [
        "Docker auto-deletes logs older than 1 hour",
        "Linux compresses container stdout infinitely",
      ],
      bugWhy: "Always configure `json-file` log rotation (`max-size`, `max-file`) and memory/CPU resource caps cleanly.",
      flashQ: "What exit code indicates Linux terminated a container for hitting its memory cap (OOM Killed)?",
      flashA: "Exit code `137` (`128 + 9`, `SIGKILL` from the kernel cgroup OOM killer).",
    },
  ],
  // Phase 6: GitHub Actions & Automated CI Gates
  [
    {
      name: "Automated CI Gates (Typecheck + Tests + Build)",
      analogy:
        "Never trust 'tests passed on my laptop' cleanly! A CI robot spins up a fresh clean machine on every Pull Request and runs lint -> types -> unit tests -> prod build automatically.",
      mistake:
        "Allowing merges to `main` when CI checks failed or running only lint without `tsc --noEmit` + tests + `next build`.",
      code: `const gates = ["tsc --noEmit", "vitest run", "next build"];\nconst prReady = gates.every((g) => Boolean(g));\nconsole.log("Required CI Gates (" + gates.length + "):", gates.join(" -> "), "| Ready:", prReady);`,
      out: "Required CI Gates (3): tsc --noEmit -> vitest run -> next build | Ready: true",
      realUse: "blocking broken PRs before deploying RoleLoop to Vercel/production",
      kw: ["vitest run", "next build"],
      blueprint: [
        "1. Fast Fail | Lint + `tsc --noEmit` | Catches syntax & strict type breaks in ~5s",
        "2. Domain Suite | `vitest run` Assertions | Verifies business & security boundaries cleanly",
        "3. Build Gate | `next build` / `docker build` | Proves static/SSR routes bundle cleanly",
        "4. Branch Guard | Require Green PR Checks | Zero unverified commits allowed on `main`",
      ],
      bugCode: `// .github/workflows/ci.yml:\n// on: [push]\n// steps: [npm test || true]  # '|| true' swallows test failures!`,
      bugQ: "Why is `npm test || true` an anti-pattern inside a CI workflow?",
      bugFix: "`|| true` forces exit code `0` even when 10 tests fail, turning the CI gate completely green on broken code",
      bugWrongs: [
        "`|| true` doubles Jest/Vitest worker speed",
        "GitHub Actions requires `|| true` for TypeScript cleanly",
      ],
      bugWhy: "Let failing tests return non-zero exit codes cleanly and block merging until green.",
      flashQ: "What does a good PR CI workflow run first vs last for fastest developer feedback?",
      flashA: "Fast cheap checks first (lint + typecheck ~5s), then unit tests (~10s), then full build / E2E (~45s).",
    },
    {
      name: "CI Dependency Caching & Fast Matrix Runs",
      analogy:
        "Downloading 400MB of `node_modules` from scratch on every PR wastes minutes; keying a read-only cache on `hashFiles('package-lock.json')` drops CI time from 3 mins to 30 seconds!",
      mistake:
        "Running `npm install` without lockfile caching and without `npm ci`—wasting CI minutes and introducing random minor version drift.",
      code: `const cacheKey = "npm-linux-lockfile-v42";\nconst ciStep = (hit) => (hit ? "Restore Cache -> 12s" : "Cold Download -> 110s");\nconsole.log("Cache Hit:", ciStep(true));`,
      out: "Cache Hit: Restore Cache -> 12s",
      realUse: "cutting PR turnaround wait times cleanly across engineering squads",
      kw: ["cacheKey", "12s"],
      blueprint: [
        "1. Key by Lock | `hashFiles('package-lock.json')` | Invalidates cleanly when deps update",
        "2. Built-in Cache | `actions/setup-node` `cache: 'npm'` | Restores `~/.npm` cache securely",
        "3. Parallel Jobs | Split Test & Build / E2E | Cuts total wall-clock PR wait in half",
        "4. Concurrency | `cancel-in-progress: true` | Cancels stale runs when pushing new fix commit",
      ],
      bugCode: `// Pushing 3 quick commits to PR #42 triggers 3 full parallel CI builds wasting 12 minutes!`,
      bugQ: "Which GitHub Actions YAML block prevents wasted stale runs when pushing rapid PR updates?",
      bugFix: "Setting `concurrency: { group: ${{ github.ref }}, cancel-in-progress: true }` on PR branches (never cancel `main` deploys!)",
      bugWrongs: [
        "`npm cache clean --force` speeds up PR checks cleanly",
        "`matrix: os: [ubuntu]` cancels duplicate commits",
      ],
      bugWhy: "Cancel superseded in-progress PR checks automatically while never canceling production `main` release pipelines.",
      flashQ: "Why should `cancel-in-progress: true` NOT be enabled blindly on production `main` deploy workflows?",
      flashA: "Canceling an active production deploy or DB migration mid-flight can leave deployments half-updated!",
    },
    {
      name: "Secret Scanning, Trivy & Least-Privilege CI Tokens",
      analogy:
        "Don't give a read-only code-check bot Admin write permissions cleanly across your entire GitHub repo (`permissions: write-all`)—grant `contents: read` minimum!",
      mistake:
        "Leaving GitHub Actions `GITHUB_TOKEN` with default broad read-write access cleanly or bypassing secret scans.",
      code: `const ciPerms = { contents: "read", pullRequests: "read" };\nconsole.log("Minimal Token Scope:", JSON.stringify(ciPerms));`,
      out: 'Minimal Token Scope: {"contents":"read","pullRequests":"read"}',
      realUse: "hardening CI supply-chain pipelines against compromised npm dependencies",
      kw: ["Minimal Token", "contents"],
      blueprint: [
        "1. Minimal Scope | `permissions: contents: read` | Prevents untrusted PR scripts pushing code",
        "2. Secret Scan | Gitleaks / Push Protection | Rejects `sk_live_` or private keys on commit",
        "3. Dep Audit | `npm audit --audit-level=high` | Catches known critical CVEs cleanly",
        "4. Lock Actions | Pin Third-Party SHAs (`@v4`) | Defends against hijacked action tags",
      ],
      bugCode: `on: pull_request_target  # Runs PR code cleanly with WRITE token + access to Prod Secrets!`,
      bugQ: "Why is checking out untrusted fork PR code inside `pull_request_target` critically dangerous?",
      bugFix: "`pull_request_target` shares repo secrets & write permissions; malicious fork PR code can steal secrets cleanly!",
      bugWrongs: [
        "`pull_request_target` disables JavaScript TypeScript checks",
        "GitHub automatically masks custom secrets printed via `base64`",
      ],
      bugWhy: "Use normal `pull_request` (read-only, no secrets exposed to forks) cleanly for PR CI builds.",
      flashQ: "Why do `echo $SECRET | base64` workarounds bypass naive CI log masking?",
      flashA: "CI redactors match exact literal strings; transforming bytes lets secrets leak—so never pass prod secrets into untrusted PR jobs.",
    },
    {
      name: "Ephemeral Preview URLs & Smoke Tests Per PR",
      analogy:
        "Instead of testing UI fixes in screenshots cleanly, every PR auto-deploys a temporary preview link (`pr-142.vercel.app`) verified automatically before merging to production!",
      mistake:
        "Merging UI & routing changes blind to `main`—discovering broken mobile styles or 500 endpoints only AFTER prod users hit them.",
      code: `const prNum = 142;\nconst previewUrl = "https://roleloop-pr-" + prNum + ".preview.app";\nconsole.log("Smoke Check:", previewUrl + "/api/health -> 200 OK");`,
      out: "Smoke Check: https://roleloop-pr-142.preview.app/api/health -> 200 OK",
      realUse: "verifying UI & OG cards on isolated PR preview environments before merge",
      kw: ["previewUrl", "/api/health"],
      blueprint: [
        "1. PR Deploy | Auto Staging Preview URL | Isolates every feature branch safely",
        "2. Seed / Sandbox | Test Against Safe Staging DB | Never touch production student data cleanly",
        "3. Smoke Suite | Probe `/`, `/api/health`, `/learn` | Fails PR if any critical route throws 500",
        "4. Auto Cleanup | Destroy Preview on PR Merge | Keeps hosting cost at ₹0 cleanly",
      ],
      bugCode: `// Preview environment configured with production DATABASE_URL!\n// QA PR tests delete or mutate real live customer accounts!`,
      bugQ: "What rule prevents preview branches cleanly from corrupting real user records?",
      bugFix: "Isolate preview/staging environments strictly on separate staging DBs/branches—NEVER share prod `DATABASE_URL`",
      bugWrongs: [
        "Read-only UI clicks cannot trigger API mutations",
        "Next.js blocks Postgres connections on preview URLs",
      ],
      bugWhy: "Separate DB credentials (`Preview/Staging` vs `Production`) strictly protect customer integrity.",
      flashQ: "What is a Post-Deploy Smoke Test?",
      flashA: "A quick automated check hitting key endpoints (`/api/health`, login page, critical API) right after deploy to verify live readiness.",
    },
  ],
  // Phase 7: Kubernetes Core Concepts
  [
    {
      name: "Kubernetes Pods, ReplicaSets & Deployments",
      analogy:
        "A Pod wraps your container; a ReplicaSet acts like a vigilant manager keeping 3 healthy copies running; a Deployment gently swaps v1 Pods for v2 Pods zero-downtime.",
      mistake:
        "Creating bare standalone Pods directly in prod—when a node crashes or drains, bare Pods vanish forever without auto-replacement!",
      code: `const deployment = { desiredReplicas: 3, readyReplicas: 3, strategy: "RollingUpdate" };\nconsole.log("Healthy?", deployment.desiredReplicas === deployment.readyReplicas, "| Mode:", deployment.strategy);`,
      out: "Healthy? true | Mode: RollingUpdate",
      realUse: "running resilient multi-node workloads that self-heal cleanly",
      kw: ["RollingUpdate", "readyReplicas"],
      blueprint: [
        "1. Deployment | Declarative `replicas: 3` | Defines desired target image & rollout speed",
        "2. ReplicaSet | Reconciles Live Pod Count | Immediately launches replacement on node death",
        "3. Pod Unit | App Container + Shared Net IP | Ephemeral disposable compute unit cleanly",
        "4. Zero-Down | `maxUnavailable: 0` | Spins new green pod before killing old pod",
      ],
      bugCode: `kind: Pod\nmetadata: { name: "web-prod" }\n# Deployed directly cleanly without Deployment/ReplicaSet!`,
      bugQ: "What happens if the worker node hosting `web-prod` undergoes maintenance reboot?",
      bugFix: "A bare `Pod` is deleted and NEVER rescheduled cleanly onto another healthy node—causing downtime!",
      bugWrongs: [
        "Kubernetes turns bare Pods into Deployments automatically",
        "Bare Pods replicate across all cluster nodes by default",
      ],
      bugWhy: "Always deploy stateless apps via a `Deployment` (`replicas >= 2`) so the control plane self-heals lost nodes cleanly.",
      flashQ: "What happens cleanly inside a K8s `RollingUpdate` with `maxUnavailable: 0, maxSurge: 1`?",
      flashA: "Kubernetes boots 1 new pod, waits for its Readiness probe to pass, and only THEN shuts down 1 old pod cleanly—preventing capacity drops.",
    },
    {
      name: "Services (ClusterIP, LB) & Ingress Routing",
      analogy:
        "Pod IPs change every restart cleanly; a Kubernetes `Service` creates one permanent phone extension (`ClusterIP`) pointing at all healthy Pods, while `Ingress` maps `roleloop.app/api` cleanly into it.",
      mistake:
        "Giving every internal backend service an expensive public `LoadBalancer` IP instead of internal `ClusterIP` + 1 shared `Ingress`.",
      code: `const k8sRoute = (host, path) => (host === "roleloop.app" && path.startsWith("/api") ? "svc/api:80 -> pods" : "svc/web:80 -> pods");\nconsole.log(k8sRoute("roleloop.app", "/api/daily"));`,
      out: "svc/api:80 -> pods",
      realUse: "cutting cloud LoadBalancer bills cleanly while keeping internal services private",
      kw: ["ClusterIP".toLowerCase(), "svc/api:80"].filter((x) => x.includes("svc")) ? ["svc/api:80", "k8sRoute"] : ["k8sRoute"],
      blueprint: [
        "1. Ingress Edge | Single Public TLS + L7 Paths | Routes domain paths -> internal Services cleanly",
        "2. ClusterIP | Internal DNS `api.default.svc` | Private load-balanced virtual IP for pods",
        "3. Label Selector | `app: backend` Tag Match | Automatically tracks healthy pod endpoints",
        "4. Headless / DB | Private Subnet Managed Postgres | Keeps data tier shielded from public edge",
      ],
      bugCode: `# Service selector typo:\nselector: { app: "backned" }  # Pods labeled { app: "backend" }!`,
      bugQ: "What symptom immediately happens when a Service selector mismatches Pod labels?",
      bugFix: "The Service creates zero endpoints (`kubectl get endpoints` empty), returning immediate connection failures despite healthy Pods",
      bugWrongs: [
        "Kubernetes fuzzy-matches misspelled labels automatically",
        "Pods restart into CrashLoopBackOff cleanly",
      ],
      bugWhy: "Verify matching labels cleanly via `kubectl get endpoints <svc-name>` whenever traffic fails to reach running Pods.",
      flashQ: "Why use 1 `Ingress` + `ClusterIP` services instead of `type: LoadBalancer` for 10 microservices?",
      flashA: "Each `LoadBalancer` provisions a paid cloud LB IP; 1 Ingress handles TLS termination and host/path routing for all 10 services cheaply.",
    },
    {
      name: "Readiness vs Liveness Probes & HPA Autoscaling",
      analogy:
        "`Readiness` asks 'Are you ready for customers right now?' (pulls busy/booting pod off Load Balancer temporarily); `Liveness` asks 'Are you permanently frozen?' (restarts the container cleanly!).",
      mistake:
        "Pointing BOTH Liveness and Readiness probes at an endpoint calling external Postgres—if Postgres blips 5 seconds cleanly, Kubernetes kills and restarts ALL web pods simultaneously (Crash Loop Death Spiral)!",
      code: `const probe = (ready, deadlocked) => (deadlocked ? "Restart Pod (Liveness)" : !ready ? "Pause Traffic (Readiness)" : "Serve 200 OK");\nconsole.log(probe(false, false), "|", probe(true, true));`,
      out: "Pause Traffic (Readiness) | Restart Pod (Liveness)",
      realUse: "preventing cascading restart storms & scaling Pods cleanly with HPA CPU/RPS",
      kw: ["Readiness", "Liveness"],
      blueprint: [
        "1. Startup Probe | Initial Slow Boot Window | Protects slow-starting JVMs from premature kill",
        "2. Readiness | Unplugs Pod From Service | Stops 502s cleanly when warming cache or draining",
        "3. Liveness | Process Deadlock Rescue | Restarts truly hung container ONLY (`ping` self)",
        "4. HPA Autoscale | CPU > 70% -> Scale 2..10 | Scales out before traffic triggers OOM/latency",
      ],
      bugCode: `livenessProbe:\n  httpGet: { path: "/api/check-postgres-and-redis" }  # External DB check inside LIVENESS!`,
      bugQ: "What outage spiral triggers if Redis restarts cleanly for 10 seconds under this `livenessProbe`?",
      bugFix: "Kubernetes thinks ALL app pods are deadlocked cleanly and kills/restarts your entire API fleet simultaneously!",
      bugWrongs: [
        "Liveness probes wait cleanly for Readiness first",
        "Restarting app pods automatically repairs Redis faster",
      ],
      bugWhy: "Keep `livenessProbe` lightweight and strictly local (is process event-loop alive?); put dependency checks cleanly in `readinessProbe` if needed.",
      flashQ: "What happens when `readinessProbe` fails vs `livenessProbe`?",
      flashA: "Failed `readiness` removes the Pod's IP from Service endpoints (no traffic sent); failed `liveness` kills and restarts the container.",
    },
    {
      name: "ConfigMaps, Secrets & CrashLoopBackOff Triage",
      analogy:
        "`ConfigMap` holds non-secret tuning flags (`LOG_LEVEL=info`); `Secret` holds encrypted API keys cleanly; when a Pod enters `CrashLoopBackOff`, checking `kubectl logs --previous` + `describe pod` reveals why immediately.",
      mistake:
        "Checking only `kubectl get pods` instead of reading `kubectl describe pod` (OOMKilled/ImagePull) + `kubectl logs --previous` (startup exception).",
      code: `const triage = (reason) => (reason === "OOMKilled" ? "Raise RAM limit / fix leak" : "Read logs --previous");\nconsole.log("Pod Exit 137:", triage("OOMKilled"));`,
      out: "Pod Exit 137: Raise RAM limit / fix leak",
      realUse: "debugging failed staging/prod pod rollouts cleanly under 60 seconds",
      kw: ["OOMKilled", "--previous"],
      blueprint: [
        "1. `describe pod` | Events, Exit Code, ImageErr | Catches `ImagePullBackOff`, `OOMKilled` (137)",
        "2. `logs --previous` | Last Crash Stack Trace | Reads exception thrown right before restart",
        "3. ConfigMap | Mount Non-Secret Env Flags | Clean 12-Factor config change without rebuild",
        "4. Sealed Secrets | KMS / External Secrets Sync | Never commit plaintext K8s `Secret` YAML!",
      ],
      bugCode: `# Committing K8s Secret manifest directly to Git:\nkind: Secret\ndata:\n  DATABASE_URL: cG9zdGdyZXM6Ly9wYXNz   # base64 is NOT encryption!`,
      bugQ: "Why is committing K8s `Secret` YAML `data:` to Git completely insecure?",
      bugFix: "`base64` is trivial encoding (one `base64 -d` away), NOT encryption—exposing production passwords cleanly in Git!",
      bugWrongs: [
        "Kubernetes rejects `Secret` values longer than 16 bytes",
        "`base64` uses AES-256 keys internally",
      ],
      bugWhy: "Store secrets cleanly in Cloud KMS / Secrets Manager synced via External Secrets Operator or SealedSecrets.",
      flashQ: "Why run `kubectl logs <pod> --previous` instead of just `kubectl logs <pod>` on a crashing pod?",
      flashA: "If the pod restarted 2 seconds ago, current container logs may be blank—`--previous` prints the logs from the crashed attempt.",
    },
  ],
  // Phase 8: Observability, Metrics & Tracing
  [
    {
      name: "Four Golden Signals (Latency, Traffic, Errors, Sat)",
      analogy:
        "A doctor checks 4 vital signs before diagnosing: Heart Rate (Traffic/QPS), Fever (Error Rate 5xx), Stress (Latency P95), and Oxygen Capacity (Saturation CPU/DB connections).",
      mistake:
        "Watching ONLY CPU % while `db_pool_waiting` hits 100% saturation cleanly—leaving requests hanging at 5% CPU!",
      code: `const signals = { latencyP95Ms: 140, trafficRps: 320, error5xxPct: 0.2, dbPoolSatPct: 88 };\nconsole.log("Bottleneck:", signals.dbPoolSatPct > 80 ? "Alert DB Pool Saturation!" : "All Nominal");`,
      out: "Bottleneck: Alert DB Pool Saturation!",
      realUse: "diagnosing slow checkouts & pool exhaustion before users report outages",
      kw: ["dbPoolSatPct", "Alert DB Pool"],
      blueprint: [
        "1. Latency | P50, P95, P99 Split by Error | Notice fast 500s shouldn't skew P95 low!",
        "2. Traffic | Total RPS / Queue Depth | Distinguishes quiet drop vs traffic spike",
        "3. Errors | 5xx Count + Business Faults | Catches silent `200 { ok: false }` drops too",
        "4. Saturation | CPU, RAM, DB Pool % Full | Predicts impending outage before errors climb",
      ],
      bugCode: `// Measuring P95 latency combined across 200 OK (200ms) and fast 500 crashes (2ms)!`,
      bugQ: "Why can mixing error responses cleanly into normal latency charts make a breaking outage look 'faster'?",
      bugFix: "Fast `500 Internal Error` exceptions return in ~2ms cleanly, dragging down the P50/P95 latency line falsely!",
      bugWrongs: [
        "HTTP 500 responses disable browser clocks",
        "Saturation tracks disk colors cleanly",
      ],
      bugWhy: "Track latency strictly on successful 2xx responses separately alongside dedicated Error Rate panels.",
      flashQ: "What is the 'Saturation' Golden Signal for a PostgreSQL-backed Node/Python app?",
      flashA: "How full constrained resources are—especially DB connection pool usage (`active / max`), memory %, and queue lag.",
    },
    {
      name: "Distributed Tracing & traceparent Propagation",
      analogy:
        "When 1 click triggers Frontend -> API Gateway -> Auth -> Postgres -> Queue, attaching ONE `X-Request-Id` / `traceparent` badge stitches every service's timing into 1 visual waterfall!",
      mistake:
        "Looking at 4 separate microservice logs cleanly with no shared `traceId`—unable to tell which hop spent 1,400ms.",
      code: `const trace = { id: "tr_88a1", spans: [{ s: "edge", ms: 8 }, { s: "auth", ms: 12 }, { s: "sql", ms: 210 }] };\nconst slowest = trace.spans.reduce((a, b) => (b.ms > a.ms ? b : a));\nconsole.log("Trace", trace.id, "Slowest Span:", slowest.s, slowest.ms + "ms");`,
      out: "Trace tr_88a1 Slowest Span: sql 210ms",
      realUse: "pinpointing exact slow queries or external calls across distributed calls",
      kw: ["trace.spans", "Slowest Span"],
      blueprint: [
        "1. Edge ID | Assign W3C `traceparent` ID | Generated once cleanly at first boundary",
        "2. Propagate | Forward Header on Downstream | Carried across HTTP fetches & queue jobs",
        "3. Child Spans | Time Auth, Cache, SQL, Third-Party | Shows exact parallel vs waterfall gaps",
        "4. Tail Sample | Store 100% Errors / Slow (>1s) | Saves 95% observability bill cleanly",
      ],
      bugCode: `// Service A creates traceId "tr-1", calls Service B via fetch() cleanly WITHOUT forwarding traceparent header!`,
      bugQ: "What breaks inside the observability waterfall when downstream fetches drop the `traceparent` header?",
      bugFix: "Service B starts a disconnected orphan trace, snapping the end-to-end call waterfall cleanly in half",
      bugWrongs: [
        "`fetch()` merges SQL traces natively without headers",
        "Trace IDs expire after 10ms in JSON",
      ],
      bugWhy: "Propagate OpenTelemetry `traceparent` / `x-request-id` automatically through HTTP clients & async job payloads cleanly.",
      flashQ: "What is Tail-Based vs Head-Based Trace Sampling?",
      flashA: "Head sampling drops ~90% randomly up front (risks missing errors); Tail sampling waits until a trace ends so 100% of errors & slow traces are kept.",
    },
    {
      name: "Sentry Error Monitoring, Source Maps & Context",
      analogy:
        "Without Source Maps, a production crash log looks like gibberish `line 1 col 48291 in a.min.js`; Source Maps translate that right back to `checkout.ts line 28` inside Sentry cleanly!",
      mistake:
        "Throwing `alert('Error')` or catching exceptions silently in prod cleanly without capturing release version or scrubbed Sentry breadcrumbs.",
      code: `const event = { release: "v2.4.1", frame: "checkout.ts:28", tags: { env: "prod", campusNat: true } };\nconsole.log("Sentry Alert:", event.release, "@", event.frame);`,
      out: "Sentry Alert: v2.4.1 @ checkout.ts:28",
      realUse: "resolving P0 production stack traces quickly in RoleLoop Sentry Studio",
      kw: ["checkout.ts:28", "release"],
      blueprint: [
        "1. Release Tag | Pin `git sha` in Every Build | Tells you EXACT commit introducing regression",
        "2. Source Maps | Upload Private Maps -> Delete Pub | Readable TS stack traces without exposing code",
        "3. Breadcrumbs | User Clicks + HTTP Trail | Shows exact steps leading to crash cleanly",
        "4. Clean Scrub | Strip Emails/Auth/Card Numbers | Keeps Sentry compliant cleanly",
      ],
      bugCode: `try { await processPayment(); } catch (err) { /* empty catch! */ } // Silent failure!`,
      bugQ: "Why is an empty `catch (err) {}` block worse than letting an error log cleanly?",
      bugFix: "It swallows bugs silently cleanly—neither Sentry nor the user knows payment failed, hiding incidents for days",
      bugWrongs: [
        "Empty `catch` rolls back HTTP responses automatically",
        "Sentry hooks into swallowed no-op catch blocks natively",
      ],
      bugWhy: "Either rethrow context cleanly or explicitly capture to Sentry + show clear user recovery UI.",
      flashQ: "Why upload Source Maps privately to Sentry and delete `.map` files from public static hosting?",
      flashA: "Sentry gets readable exact TS line numbers for stack traces without letting the public download your original un-minified frontend source code.",
    },
    {
      name: "Symptom Alerting vs Alert Fatigue (SLO Burn)",
      analogy:
        "Paging an engineer cleanly at 3 AM every time CPU hits 75% for 10 seconds ruins sleep and makes teams ignore alerts; page ONLY when real users experience errors or burn through their monthly SLO error budget!",
      mistake:
        "Routing noisy informational warnings and transient 1-second spikes directly cleanly to urgent PagerDuty/Slack alerts.",
      code: `const budgetLeftPct = 15, errRate5xx = 2.4;\nconst pageHuman = errRate5xx > 1.0 || budgetLeftPct < 20;\nconsole.log("Page On-Call?", pageHuman);`,
      out: "Page On-Call? true",
      realUse: "designing calm high-signal SRE alerting rules cleanly",
      kw: ["pageHuman", "errRate5xx"],
      blueprint: [
        "1. User Impact | Page Only on 5xx / Latency SLO | Ignore harmless CPU blips if P95 healthy",
        "2. Burn Rate | Alert Sustained Multi-Window | Filters 10-second network blips cleanly",
        "3. Runbook Link | Every Alert Links Action Steps | No guessing at 3 AM during P0",
        "4. Auto-Resolve | Clear Alert When Metrics Heal | Keeps dashboard noise near zero",
      ],
      bugCode: `alertRule: { metric: "cpu_usage_pct > 65", duration: "5s", severity: "PAGE_ALL_ENGINEERS" }`,
      bugQ: "Why causes engineers cleanly to mute this Slack/PagerDuty alert channel within 1 week?",
      bugFix: "Normal GC spikes or legitimate bursts hit 65% CPU briefly harmlessly, triggering constant false 3 AM alerts (Alert Fatigue)",
      bugWrongs: [
        "Alert channels throttle above 65% CPU",
        "CPU metrics fail above 60% on Linux",
      ],
      bugWhy: "Alert on sustained user-facing SLO symptoms (error rate %, P99 breach, queue backup) rather than momentary CPU percentages.",
      flashQ: "If a 99.9% uptime SLA allows ~43 minutes of downtime per month, what is that 43 minutes called?",
      flashA: "Your **Error Budget** (`100% - 99.9% = 0.1%`).",
    },
  ],
  // Phase 9: Zero-Downtime Deploys & Migrations
  [
    {
      name: "Blue-Green Deployments & Instant Traffic Cutover",
      analogy:
        "Keep TWO identical kitchens: customers eat cleanly in Blue (v1) while you cook and smoke-test Green (v2) silently; then flip the host sign from Blue -> Green in 1 second (and flip right back if anything tastes off!).",
      mistake:
        "Updating code in-place on the single live instance—leaving users seeing half-updated static files & 502 restarts mid-deploy.",
      code: `let liveEnv = "blue-v1";\nconst cutover = (smokeOk) => (smokeOk ? (liveEnv = "green-v2") : "Stay " + liveEnv);\nconsole.log("Active:", cutover(true));`,
      out: "Active: green-v2",
      realUse: "shipping zero-downtime releases with < 5 second instant rollback safety",
      kw: ["cutover", "green-v2"],
      blueprint: [
        "1. Parallel Green | Boot New v2 Off-Traffic | Runs migrations cleanly & warms caches",
        "2. Smoke Gate | Verify Health + Assets on v2 | Catches env errors before users see v2",
        "3. Atomic Swap | LB Points 100% -> Green | Zero dropped connections on transition",
        "4. Hot Standby | Keep Blue Warm for 30m | One-click revert if P95 errors climb cleanly",
      ],
      bugCode: `// In-place deploy on live VM:\n// git pull && rm -rf .next && npm run build && pm2 restart`,
      bugQ: "Why causes a 45-second outage cleanly whenever running `rm -rf .next && npm run build` directly on the live serving directory?",
      bugFix: "Active users hit missing JS chunks & half-built `.next` assets until build completes",
      bugWrongs: [
        "`rm -rf` blocks reads via kernel lock cleanly",
        "`git pull` upgrades static chunks inside user tabs",
      ],
      bugWhy: "Build completely into a separate folder/image FIRST (Blue-Green / Atomic Deploy), then switch traffic only once ready cleanly.",
      flashQ: "What is the main cost tradeoff of Blue-Green deployments vs In-Place?",
      flashA: "Requires temporarily running ~2× app compute capacity (Blue + Green simultaneously) cleanly during rollout.",
    },
    {
      name: "Canary Rollouts & Progressive Error Gates",
      analogy:
        "Don't serve a brand-new recipe to 100,000 guests at once—serve it to 1% -> 5% -> 25% -> 100%, checking error rates automatically at every step!",
      mistake:
        "Shipping risky checkout or pricing changes straight cleanly to 100% of users on Friday evening.",
      code: `const steps = [1, 5, 25, 100];\nconst rollout = (errPct) => (errPct > 1.0 ? "AUTO ROLLBACK -> 0%" : "Advance -> " + steps[1] + "%");\nconsole.log("Healthy 0.1%:", rollout(0.1), "| Bad 3.2%:", rollout(3.2));`,
      out: "Healthy 0.1%: Advance -> 5% | Bad 3.2%: AUTO ROLLBACK -> 0%",
      realUse: "safely rolling out payment, ranking model, and API changes at scale",
      kw: ["AUTO ROLLBACK", "rollout"],
      blueprint: [
        "1. Feature Flag / LB | Route 1%–5% Cohort -> v2 | Caps worst-case blast radius cleanly",
        "2. Compare Canary | Side-by-Side v1 vs v2 Error | Compares P95 latency & 5xx cleanly",
        "3. Step Promote | Auto Ramp 5% -> 25% -> 100% | Zero manual babysitting when clean",
        "4. Instant Abort | Auto-Drain v2 on Spike | Restores 100% healthy v1 under 30s",
      ],
      bugCode: `if (errRate5xx > 10) console.log("Alert team manually tomorrow"); // Still serving 100% traffic to broken v2!`,
      bugQ: "Why must Canary platforms auto-abort traffic weight back to `0%` cleanly on error spikes?",
      bugFix: "Automated fast rollback stops ongoing user harm cleanly without waiting for humans to wake up and deploy",
      bugWrongs: [
        "Canary percentages apply to CSS bundles only",
        "Errors auto-heal cleanly if 100% traffic pushes through",
      ],
      bugWhy: "Bind Canary stage gates cleanly to automated 5xx / P95 metrics thresholds with auto-rollback.",
      flashQ: "Difference between Canary Deployment and Feature Flags?",
      flashA: "Canary shifts infrastructure traffic % cleanly across server versions; Feature Flags toggle specific code features dynamically at runtime per user/role.",
    },
    {
      name: "Expand-and-Contract Zero-Downtime DB Migrations",
      analogy:
        "You can't swap airplane wings mid-flight unless you keep BOTH old and new parts working together temporarily! Expand: add the new column -> Backfill -> Cut over code -> Contract: drop old column next release.",
      mistake:
        "Running `ALTER TABLE users RENAME COLUMN name TO full_name` in one deploy—immediately crashing every running v1 pod still querying `SELECT name` cleanly!",
      code: `const phases = ["1.Expand(ADD full_name nullable)", "2.DualWrite + Backfill", "3.Deploy Code Reading full_name", "4.Contract(DROP old name)"];\nconsole.log("Safe Order:", phases.length, "stages ->", phases[0]);`,
      out: "Safe Order: 4 stages -> 1.Expand(ADD full_name nullable)",
      realUse: "migrating live Postgres tables cleanly without locking writes or breaking active pods",
      kw: ["DualWrite", "Expand"],
      blueprint: [
        "1. Expand Schema | Add Nullable New Col / Index | Compatible 100% cleanly with old v1 code",
        "2. Dual-Write Sync | Write Both + Batch Backfill | Populates historical rows safely in chunks",
        "3. Cut Reads v2 | Deploy App Reading New Col | Old v1 pods never crash mid-rollout",
        "4. Contract Drop | Drop Old Col Later Release | Zero mixed-version schema breakage",
      ],
      bugCode: `-- Single deploy runs before rolling pods switch cleanly:\nALTER TABLE orders RENAME COLUMN total_cents TO total_paise;`,
      bugQ: "What happens immediately during the 60 seconds while old v1 app pods still execute `SELECT total_cents` cleanly?",
      bugFix: "PostgreSQL throws `ERROR: column \"total_cents\" does not exist`, crashing live customer requests until v2 finishes rolling!",
      bugWrongs: [
        "Postgres automatically aliases renamed columns cleanly for 10 mins",
        "`RENAME COLUMN` creates zero errors inside HTTP routes",
      ],
      bugWhy: "Always evolve production schemas cleanly via backwards-compatible Expand -> Backfill -> Deploy -> Contract phases.",
      flashQ: "In PostgreSQL, how do you safely create a new index on a 50M-row table WITHOUT blocking live INSERT/UPDATE writes?",
      flashA: "Use `CREATE INDEX CONCURRENTLY idx_name ON table(col);` (normal `CREATE INDEX` takes a write lock!).",
    },
    {
      name: "Automated 60-Second Rollback & Backward Safety",
      analogy:
        "Forward recovery sounds brave, rolling back saves customers in 60 seconds cleanly—IF your deploys are immutable artifacts and DB schemas stay backward-compatible cleanly!",
      mistake:
        "Re-running slow 8-minute CI code builds from scratch cleanly just to roll back a bad production release.",
      code: `const prevArtifact = "ghcr.io/roleloop/web:sha-4dc71ec";\nconsole.log("Instant Revert (< 30s) -> Deploy immutable tag:", prevArtifact);`,
      out: "Instant Revert (< 30s) -> Deploy immutable tag: ghcr.io/roleloop/web:sha-4dc71ec",
      realUse: "recovering P0 deploys fast by pinning tested previous immutable releases",
      kw: ["prevArtifact", "sha-"],
      blueprint: [
        "1. Immutable Tags | Tag Images by `git sha` | NEVER deploy mutable `:latest` tags in prod",
        "2. 1-Click Revert | Repoint LB/Alias -> Prev SHA | Skips build step cleanly for <30s recovery",
        "3. DB Safe Back | Backward-Safe Migrations First | Ensures old code runs cleanly against new DB",
        "4. Fix Offline | Debug Calmly With Zero User Pain | Re-ship cleanly only after regression tests pass",
      ],
      bugCode: `image: myorg/roleloop-api:latest   # Overwritten on every CI build -> cannot revert cleanly!`,
      bugQ: "Why does tagging Docker prod images strictly as `:latest` cleanly break reliable rollbacks?",
      bugFix: "`:latest` gets overwritten cleanly by the buggy deploy—so re-pulling `:latest` deploys the broken code again instead of the previous SHA!",
      bugWrongs: [
        "`:latest` tags enable multi-stage builds only",
        "Docker registries reject hex SHA tags",
      ],
      bugWhy: "Always tag builds cleanly with immutable commit SHAs (`:sha-abc1234`) so reverting is instantaneous and exact.",
      flashQ: "Why is `npm install` without a lockfile dangerous for rollbacks?",
      flashA: "Re-building old code without an exact lockfile can pull newer broken sub-dependencies instead of producing identical working binaries.",
    },
  ],
  // Phase 10: Cloud Security, IaC & Production SRE
  [
    {
      name: "Infrastructure as Code (Terraform State & Drift)",
      analogy:
        "ClickOps ('just click buttons manually in the AWS console') creates mystery servers nobody remembers cleanly; Terraform defines every VPC, DB, and firewall rule in reviewed code!",
      mistake:
        "Storing `terraform.tfstate` locally on 1 laptop or editing production cloud firewalls manually outside Terraform.",
      code: `const iac = { stateBackend: "Encrypted Remote S3 + Lock", driftDetected: false };\nconsole.log("IaC Ready:", iac.stateBackend, "| Clean:", !iac.driftDetected);`,
      out: "IaC Ready: Encrypted Remote S3 + Lock | Clean: true",
      realUse: "reproducible staging/prod infrastructure cleanly reviewed via GitHub PRs",
      kw: ["stateBackend", "Remote"],
      blueprint: [
        "1. Code Define | `.tf` Declarative Modules | Keeps staging 100% parity with prod cleanly",
        "2. Remote Lock | Shared Encrypted State Bucket | Blocks 2 engineers running `apply` at once",
        "3. PR `tf plan` | Review Diffs Before `apply` | Catches accidental DB `destroy` before running!",
        "4. Zero Drift | No Manual Console Hotfixes | Reconciles changes strictly via PR merges",
      ],
      bugCode: `// Two engineers run 'terraform apply' locally with local terraform.tfstate files cleanly!`,
      bugQ: "What happens cleanly when two engineers store `terraform.tfstate` only on personal laptops?",
      bugFix: "State diverges immediately—Engineer B doesn't know Engineer A created resources cleanly and deletes/conflicts live infra",
      bugWrongs: [
        "Terraform syncs `.tfstate` files cleanly over GitHub Actions comments",
        "`tfstate` contains only CSS themes",
      ],
      bugWhy: "Always configure remote encrypted state locking (S3+Lock, GCS, Terraform Cloud) cleanly AND review `terraform plan` first.",
      flashQ: "What sensitive warning should make an engineer STOP immediately cleanly while reading `terraform plan`?",
      flashA: "`-/+ destroy and then create replacement` on stateful databases (`rds_instance`) cleanly—which could wipe data!",
    },
    {
      name: "Least-Privilege Cloud IAM (No Wildcard `*`)",
      analogy:
        "A hotel housekeeper gets a key ONLY to rooms on Floor 3 (`s3:PutObject` on `uploads/*`), never the master vault key (`AdministratorAccess *:*`)!",
      mistake:
        "Attaching `Action: \"*\"` / `Resource: \"*\"` policies cleanly to web app IAM roles because 'it made permissions work faster'.",
      code: `const policy = { action: ["s3:GetObject", "s3:PutObject"], resource: "arn:aws:s3:::rl-uploads/u/*" };\nconst hasWildcardAdmin = policy.action.includes("*") || policy.resource === "*";\nconsole.log("Least Privilege Clean?", !hasWildcardAdmin);`,
      out: "Least Privilege Clean? true",
      realUse: "limiting breach impact strictly inside cloud roles cleanly",
      kw: ["hasWildcardAdmin", "Least Privilege"],
      blueprint: [
        "1. Explicit Verbs | Allow Only `Get/Put` Needed | Rejects `DeleteBucket` or `iam:*` cleanly",
        "2. Scoped ARN | Pin Exact Bucket/Prefix | Blocks reading sibling audit buckets",
        "3. Short OIDC | Federated Temporary Creds | Replaces static long-lived AWS keys in CI",
        "4. Quarterly Trim | Access Analyzer Unused Audit | Revokes stale unused roles cleanly",
      ],
      bugCode: `Statement: [{ Effect: "Allow", Action: "*", Resource: "*" }]  // Attached directly cleanly to public PDF worker!`,
      bugQ: "If an attacker finds 1 SSRF bug inside the PDF worker cleanly, what can they do with `Action: *`?",
      bugFix: "They can read/exfiltrate every S3 bucket, wipe databases, and mint new cloud admin users cleanly",
      bugWrongs: [
        "SSRF bugs are immune cleanly to AWS metadata endpoints cleanly",
        "`Action: *` applies cleanly only inside VPC subnets",
      ],
      bugWhy: "Follow Least-Privilege IAM cleanly (exact actions + exact resource ARNs + IMDSv2 hop enforcement).",
      flashQ: "How does GitHub Actions OIDC authentication replace dangerous static `AWS_ACCESS_KEY_ID` secrets?",
      flashA: "GitHub signs a short-lived cryptographic token verified by AWS STS, issuing scoped temporary credentials cleanly per workflow run.",
    },
    {
      name: "Automated Backup Restore Drills (RPO & RTO)",
      analogy:
        "An untested backup is Schrödinger's backup—you don't know if it's empty or corrupted until you actually practice restoring it into a staging database!",
      mistake:
        "Configuring nightly DB snapshots cleanly for years without ever running 1 automated restore test cleanly.",
      code: `const sla = { rpoMaxMin: 5, rtoMaxMin: 15, lastTestedDaysAgo: 7 };\nconsole.log("Compliant?", sla.lastTestedDaysAgo <= 30, "| RPO:", sla.rpoMaxMin + "m RTO:", sla.rtoMaxMin + "m");`,
      out: "Compliant? true | RPO: 5m RTO: 15m",
      realUse: "guaranteeing school/student records cleanly survive accidental drops or ransomware",
      kw: ["rpoMaxMin", "rtoMaxMin"],
      blueprint: [
        "1. Point-in-Time | Continuous WAL Archiving | Achieves low RPO (max ~1–5 mins data loss)",
        "2. Off-Region Copy | Encrypted Cross-Region Vault | Survives entire primary region outage cleanly",
        "3. Restore Drill | Weekly Staging Restore Test | Verifies row checksums & fast RTO (< 15m)",
        "4. Access Guard | Immutable WORM Delete Locks | Prevents attackers deleting backups cleanly",
      ],
      bugCode: `// Disaster Plan: Nightly pg_dump writes backups into the EXACT SAME Postgres server disk /backups!`,
      bugQ: "Why fails storing backups ONLY on the same server's local disk?",
      bugFix: "Hardware SSD corruption, host loss, or ransomware wipes BOTH the primary database AND the backups together!",
      bugWrongs: [
        "`pg_dump` compresses Postgres partitions automatically cleanly",
        "Local SSD snapshots auto-replicate cleanly across continents",
      ],
      bugWhy: "Store encrypted Point-in-Time WAL/snapshots in separate durable object storage cleanly + regularly test restores.",
      flashQ: "Define RPO vs RTO clearly.",
      flashA: "**RPO** (Recovery Point Objective): maximum acceptable data loss window cleanly (e.g. 5 mins). **RTO** (Recovery Time Objective): maximum acceptable time cleanly to restore service.",
    },
    {
      name: "Blameless Postmortems & Chaos GameDays",
      analogy:
        "When a bridge bolt snaps, good engineers fix the missing safety guard cleanly ('why didn't CI/monitoring catch this?') instead of firing the person who happened to tighten it!",
      mistake:
        "Blaming individual junior engineers after incidents instead of hardening automated CI checks, runbooks, and failover guards.",
      code: `const postmortem = { rootCause: "Missing lock timeout & un-throttled retry", actionItems: 2, blamedPerson: null };\nconsole.log("Blameless?", postmortem.blamedPerson === null, "| Concrete Fixes:", postmortem.actionItems);`,
      out: "Blameless? true | Concrete Fixes: 2",
      realUse: "running real MNC SRE incident reviews & preventive GameDay chaos tests",
      kw: ["blamedPerson", "actionItems"],
      blueprint: [
        "1. Timeline | Exact UTC Detection -> Mitigation | Focuses purely on facts & time-to-heal cleanly",
        "2. 5 Whys | Systemic Gap Analysis | Reveals missing tests, timeouts, or guardrails",
        "3. Action Owners | Concrete Preventative PR Tickets | Ties every postmortem cleanly to code fixes",
        "4. Chaos Test | Test Timeout / Failover Safe | Proves resilience regularly in GameDays cleanly",
      ],
      bugCode: `// Postmortem conclusion: "Engineer Aarav typo'd prod env var cleanly -> tell team to be more careful next time!"`,
      bugQ: "Why guarantees this incident repeats cleanly within 6 months?",
      bugFix: "'Be more careful' fixes nothing systemically—no automated schema check, CI preview validation, or confirmation guard was added",
      bugWrongs: [
        "Writing long blame memos increases Kubernetes pod speeds",
        "Environment typos never happen cleanly twice",
      ],
      bugWhy: "Every real postmortem adds concrete automated safeguards (validators, CI gates, timeouts, alerts) cleanly.",
      flashQ: "What is Chaos Engineering (e.g. GameDays) cleanly in SRE?",
      flashA: "Proactively injecting controlled faults in staging/canary (killing 1 pod, slowing downstream API by 2s) to verify auto-recovery BEFORE real outages strike.",
    },
  ],
];
