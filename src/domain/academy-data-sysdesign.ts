import type { RichLessonSeed } from "./academy-types";

export const SYSDESIGN_PHASES: RichLessonSeed[][] = [
  // Phase 1: Latency, Throughput & Back-of-Envelope
  [
    {
      name: "SLAs, Percentiles & P95/P99 Latency",
      analogy:
        "Average speed lies: if 99 cars cross in 10ms and 1 truck breaks down for 5 seconds, the average looks fine (~60ms) while the unlucky user waits 5 seconds! P99 tracks the slowest 1% experience.",
      mistake:
        "Reporting only average latency (`avg = 45ms`) in dashboards—hiding 4-second cold-start or lock-wait spikes hitting checkout buyers.",
      code: `const latencies = [12, 14, 15, 18, 22, 25, 30, 35, 40, 420];\nconst p90 = latencies.slice().sort((a, b) => a - b)[Math.floor(latencies.length * 0.9) - 1];\nconsole.log("P90 ms:", p90, "| Tail max ms:", Math.max(...latencies));`,
      out: "P90 ms: 40 | Tail max ms: 420",
      realUse: "monitoring ShopFast Checkout SLA budgets (< 250ms P95)",
      kw: ["sort", "math.max"],
      blueprint: [
        "1. Telemetry | Request Timer | Records elapsed duration on every API response",
        "2. Histogram | HDR Histogram Bucket | Groups fast & slow tail buckets accurately",
        "3. Percentile | P95 / P99 Aggregator | Exposes tail lock/GC stalls hidden by mean",
        "4. Alert Gate | SLO Error Budget | Pages SRE only on sustained tail degradation",
      ],
      bugCode: `const ms = [10, 12, 11, 2000];\nconst avg = ms.reduce((a, b) => a + b, 0) / ms.length;\nconsole.log("Healthy?", avg < 600);`,
      bugQ: "Why can `avg < 600` pass while 25% of users experience a 2-second timeout risk?",
      bugFix: "A single 2,000ms tail outage gets diluted by fast responses when using mean instead of P95/P99",
      bugWrongs: [
        "JavaScript `.reduce()` miscalculates floating point averages above 100ms",
        "Latencies must be multiplied by 1000 before computing P99",
      ],
      bugWhy:
        "Mean hides outliers. System design SLAs target P95 or P99 percentiles so tail bottlenecks are caught immediately.",
      flashQ: "Why do MNCs specify SLAs in P95/P99 rather than average latency?",
      flashA:
        "Averages hide slow tail requests suffered by high-value users with large carts or uncached queries; P99 protects the 99th slowest percentile.",
    },
    {
      name: "QPS, Peak Factor & Storage Sizing",
      analogy:
        "Designing servers for average daily traffic is like building a bridge for Tuesday afternoon and watching it collapse on festival Sunday—always size for 3x–5x Peak QPS!",
      mistake:
        "Estimating `100K requests/day / 86400s = 1.15 QPS` and sizing 1 tiny instance, forgetting 80% arrive in a 10-minute flash sale.",
      code: `const dailyReq = 864000;\nconst avgQps = dailyReq / 86400;\nconst peakQps = avgQps * 5;\nconsole.log("Avg QPS:", avgQps, "| Design Peak QPS:", peakQps);`,
      out: "Avg QPS: 10 | Design Peak QPS: 50",
      realUse: "capacity planning EventPass ticket launches and institute exam bursts",
      kw: ["86400", "* 5"],
      blueprint: [
        "1. Traffic Input | DAU × Actions/Day | Converts user count into total daily calls",
        "2. Average Rate | Daily / 86,400 sec | Baseline steady-state RPS computation",
        "3. Burst Factor | 3x–10x Peak Multiplier | Accounts for noon / flash-sale bursts",
        "4. Storage Plan | Rows × Bytes × 365d | Sizes disk + indexes + replica overhead",
      ],
      bugCode: `const daily = 1000000;\nconst qpsNeeded = daily / (24 * 60);\nconsole.log("Per-second QPS:", qpsNeeded);`,
      bugQ: "What unit error inflates QPS estimates by 60x in this formula?",
      bugFix: "Divided by minutes (`24 * 60 = 1440`) instead of seconds (`86400`) in a day",
      bugWrongs: [
        "Missing Peak multiplier divides capacity twice",
        "Storage sizing should divide bytes instead of multiplying",
      ],
      bugWhy: "A day has 86,400 seconds (`24 * 60 * 60`), not 1,440.",
      flashQ: "Quick rule: how many seconds are in a day for fast interview QPS estimation?",
      flashA:
        "86,400 seconds (~10^5 sec cleanly for mental math), meaning 1 million requests/day averages ~11.5 QPS and peaks ~50+ QPS.",
    },
    {
      name: "Memory vs Disk vs Network Latency Scale",
      analogy:
        "Reading L1/RAM is grabbing a pen from your desk (nanoseconds), SSD is walking down the hall (~100 microseconds), and cross-continent network calls are flying to another city (tens of milliseconds).",
      mistake:
        "Executing 40 sequential round-trip SQL/HTTP calls inside one user request—spending 400ms purely waiting on network hops.",
      code: `const ramNs = 100, ssdUs = 100000, netMs = 20000000;\nconsole.log("SSD vs RAM:", ssdUs / ramNs + "x", "| Net vs RAM:", netMs / ramNs + "x");`,
      out: "SSD vs RAM: 1000x | Net vs RAM: 200000x",
      realUse: "batching `WHERE id IN (...)` & `Promise.all` to eliminate waterfall stalls",
      kw: ["ssdUs", "console.log"],
      blueprint: [
        "1. In-Memory L1 | ~100 ns RAM Read | Redis / process Map fastest tier",
        "2. Local Disk SSD | ~100 us NVMe I/O | Indexed Postgres buffer/page read",
        "3. Same-AZ Call | ~0.5 ms Network | Internal VPC microservice/DB hop",
        "4. Cross-Region | 50–150 ms WAN | Batch & edge-cache to hide round-trips",
      ],
      bugCode: `async function loadOrderDetails(ids, fetchOne) {\n  const out = [];\n  for (const id of ids) out.push(await fetchOne(id));\n  return out;\n}`,
      bugQ: "Why is this `for..of await` loop slow even if `fetchOne` takes only 15ms?",
      bugFix: "Sequential `await` multiplies 15ms × N network round-trips instead of running `Promise.all` or batching",
      bugWrongs: [
        "`async` loops run on the UI main thread automatically",
        "`out.push()` reallocates arrays in O(n^2)",
      ],
      bugWhy: "100 sequential 15ms calls take 1,500ms; batching or `Promise.all` cuts it toward ~15–25ms.",
      flashQ: "Why is batching queries faster than looping single-row DB queries?",
      flashA:
        "Each DB call pays full TCP/TLS network round-trip + query parse overhead; batching collapses N network hops into 1.",
    },
    {
      name: "Single Point of Failure (SPOF) Audit",
      analogy:
        "If an airplane has two engines and loses one, passengers land safely. If a website runs 1 web server + 1 un-replicated DB, a single disk crash takes down every customer.",
      mistake:
        "Putting 3 stateless API servers behind a Load Balancer while keeping 1 unbacked Redis session store—turning Redis into a hidden SPOF.",
      code: `const tiers = [{ name: "API", nodes: 3 }, { name: "Postgres", nodes: 2 }, { name: "Redis", nodes: 1 }];\nconst spofs = tiers.filter((t) => t.nodes < 2).map((t) => t.name);\nconsole.log("SPOF Risks:", spofs.join(", "));`,
      out: "SPOF Risks: Redis",
      realUse: "verifying failover readiness before launching Campus Placement Drives",
      kw: ["nodes < 2", "filter"],
      blueprint: [
        "1. Topology Map | Dependency Graph | Lists LB, App, DB, Cache, Queue nodes",
        "2. Redundancy Check | Nodes >= 2 Multi-AZ | Flags any single-instance tier",
        "3. Failover Path | Standby Promotion | Auto-elects new primary within <30s",
        "4. Graceful Mode | Degraded Read Fallback | Continues serving safely if cache drops",
      ],
      bugCode: `const architecture = { webCount: 4, dbPrimary: 1, dbStandby: 0 };\nconst haReady = architecture.webCount >= 2;\nconsole.log("Zero SPOF:", haReady);`,
      bugQ: "Why is `Zero SPOF: true` dangerously wrong here?",
      bugFix: "`dbStandby` is 0, so a single primary database failure breaks the entire system",
      bugWrongs: [
        "`webCount >= 2` requires at least 8 servers for HA",
        "Load balancers automatically store SQL rows if the DB crashes",
      ],
      bugWhy: "High availability requires redundancy across EVERY stateful and network dependency—especially the primary DB.",
      flashQ: "How do you remove SPOF from Load Balancers themselves?",
      flashA: "Deploy an Active-Passive or Active-Active LB pair across availability zones backed by DNS/Anycast health checks.",
    },
  ],
  // Phase 2: Load Balancing, DNS & Edge Routing
  [
    {
      name: "DNS Resolution, TTL & Anycast Edge",
      analogy:
        "DNS is the internet's phonebook translating `roleloop.app` into a server IP address, while TTL tells browsers how long to remember the number before asking again.",
      mistake:
        "Setting DNS TTL to 24 hours before a server IP migration—leaving half your users hitting the dead old IP all day.",
      code: `const record = { host: "api.roleloop.in", ip: "104.21.4.8", ttlSec: 60 };\nconsole.log("Resolved", record.host, "->", record.ip, "(Refresh every", record.ttlSec + "s)");`,
      out: "Resolved api.roleloop.in -> 104.21.4.8 (Refresh every 60s)",
      realUse: "fast blue-green traffic cutovers with 60s pre-lowered TTLs",
      kw: ["ttlSec", "record.host"],
      blueprint: [
        "1. Client Query | Recursive Resolver | Checks OS/router DNS cache first",
        "2. Edge Lookup | Authoritative NS | Returns closest Geo/Anycast edge IP",
        "3. Cache Window | TTL Control (60s) | Balances speed vs rapid failover agility",
        "4. Cutover Prep | Pre-Lower TTL | Drops TTL to 60s 24h before IP changes",
      ],
      bugCode: `const dns = { ip: "1.2.3.4", ttlSec: 86400 };\nconsole.log("Failover takes ~sec:", dns.ttlSec);`,
      bugQ: "Why is `ttlSec: 86400` problematic if the server at `1.2.3.4` dies unexpectedly?",
      bugFix: "Resolvers will keep caching the dead IP for up to 24 hours (`86400s`) instead of re-resolving quickly",
      bugWrongs: [
        "DNS rejects TTL values above 3600 seconds",
        "Higher TTL slows down TCP handshakes",
      ],
      bugWhy: "Lower TTLs (e.g. 60s) allow clients and recursive ISPs to pick up healthy IPs quickly during failover.",
      flashQ: "How does GeoDNS + Anycast improve global latency?",
      flashA:
        "It routes Indian, US, and European users automatically to the nearest healthy regional POP or load balancer rather than crossing oceans.",
    },
    {
      name: "L4 Transport vs L7 Application Load Balancer",
      analogy:
        "An L4 Load Balancer forwards closed envelopes fast using only IP+Port, while an L7 Load Balancer opens the HTTP envelope to route `/api/pay` differently from `/images`.",
      mistake:
        "Expecting an L4 TCP balancer to enforce URL-path routing or strip malicious HTTP headers.",
      code: `const route = (path) => (path.startsWith("/api/") ? "api-pool" : "web-pool");\nconsole.log(route("/api/checkout"), "|", route("/dashboard"));`,
      out: "api-pool | web-pool",
      realUse: "splitting ShopFast API traffic from static asset / Next.js SSR nodes cleanly",
      kw: ["startsWith", "api-pool"],
      blueprint: [
        "1. L4 Edge | TCP IP:Port Forward | Ultra-fast packet routing without TLS inspect",
        "2. TLS Terminate | HTTPS Decrypt at LB | Offloads CPU crypto from backend pods",
        "3. L7 Inspect | Host / Path / Header | Routes `/api/*` vs WebSockets to right pools",
        "4. Health Probes | `GET /api/health` | Auto-drains failing pods from rotation",
      ],
      bugCode: `const l4Packet = { srcIp: "9.8.7.6", dstPort: 443 };\nconst target = l4Packet.path === "/graphql" ? "gql" : "rest";`,
      bugQ: "Why will `l4Packet.path` always be `undefined` at an L4 load balancer?",
      bugFix: "L4 operates at TCP/UDP packet level (`IP:Port`) and does not decrypt TLS or parse HTTP paths like `/graphql`",
      bugWrongs: [
        "HTTP requests never use port 443",
        "TCP packets always compress URL paths into binary hashes",
      ],
      bugWhy: "Path, cookie, and header inspection require an L7 (HTTP/HTTPS-aware) reverse proxy like Nginx, Envoy, or ALB.",
      flashQ: "When would you still pick L4 over L7 load balancing?",
      flashA:
        "Ultra-low-latency raw TCP/UDP streams (gaming, custom binary protocols, millions of packet forwards/sec) where HTTP parsing isn't needed.",
    },
    {
      name: "Round-Robin vs Least-Connections Routing",
      analogy:
        "Round-Robin hands every cashier 1 shopper in turn even if Cashier #2 is stuck fixing a 10-minute refund; Least-Connections sends the next shopper to whoever has the shortest live line.",
      mistake:
        "Using naive Round-Robin for mixed fast reads (5ms) and heavy PDF exports (4,000ms)—backing up one unlucky worker.",
      code: `const nodes = [{ id: "n1", active: 14 }, { id: "n2", active: 2 }, { id: "n3", active: 7 }];\nconst best = nodes.reduce((a, b) => (a.active <= b.active ? a : b));\nconsole.log("Dispatch to:", best.id, "active:", best.active);`,
      out: "Dispatch to: n2 active: 2",
      realUse: "balancing DocVault OCR jobs and slow LLM streams fairly across backend workers",
      kw: ["active", "reduce"],
      blueprint: [
        "1. Probe State | In-Flight Request Map | Tracks open connections per healthy node",
        "2. Strategy | Least-Connections / EWMA | Picks node with lowest active load/latency",
        "3. Slow-Start | Warm-Up Ramp Weight | Avoids overwhelming newly booted containers",
        "4. Unhealthy Out | 3 Failed Healthchecks | Drops crashed node automatically",
      ],
      bugCode: `let idx = 0;\nconst pool = ["fast-1", "busy-2"];\nfunction nextNode() { return pool[idx++ % pool.length]; }`,
      bugQ: "Under uneven request durations (10ms vs 5s reports), what weakness hits `nextNode()`?",
      bugFix: "Blind Round-Robin ignores active in-flight queue depth and keeps piling slow requests onto `busy-2`",
      bugWrongs: [
        "Modulo `%` always returns index 0 cleanly",
        "Round-Robin disables HTTP keep-alive sockets",
      ],
      bugWhy: "Least-connections or latency-weighted routing dynamically adapts when certain requests stall a worker.",
      flashQ: "What is Weighted Round-Robin used for?",
      flashA: "Sending proportionally more traffic to beefier machines (e.g. 8-vCPU vs 2-vCPU) or small-percentage canary versions.",
    },
    {
      name: "Stateless JWT vs Sticky Sessions at Scale",
      analogy:
        "Sticky sessions force a customer to always talk to Desk #3 because Desk #3 holds their sticky note. Stateless JWT / shared Redis stores the folder in the shared vault so ANY healthy desk can serve them.",
      mistake:
        "Storing login sessions in Node.js server RAM (`const sessions = {}`), logging out 50% of users on every deployment restart.",
      code: `const session = { userId: "u_99", role: "backend", verifiedBySharedKey: true };\nconst podB = (tok) => (tok.verifiedBySharedKey ? "Accepted by Pod B" : "Rejected");\nconsole.log(podB(session));`,
      out: "Accepted by Pod B",
      realUse: "running RoleLoop stateless signed HTTP-only sessions across serverless/edge functions",
      kw: ["verifiedBySharedKey", "podB"],
      blueprint: [
        "1. Client Token | Signed HttpOnly Cookie | HMAC/AES token sent to any LB backend",
        "2. Stateless Auth | Shared Secret Verify | Pod A, B, or C verifies without local RAM",
        "3. Revocation | Redis Blocklist / Short Exp | Balances speed with instant logout control",
        "4. Auto-Scale | Zero Session Loss | Pods can scale up/down or restart mid-traffic",
      ],
      bugCode: `const localRam = new Map();\n// Pod 1 handles POST /login -> localRam.set("sid1", "userA");\n// Pod 2 handles GET /me -> localRam.get("sid1");`,
      bugQ: "What breaks immediately when Load Balancer routes `GET /me` to Pod 2?",
      bugFix: "Pod 2 has an empty local `Map`, causing unexpected 401 logouts under horizontal scaling",
      bugWrongs: [
        "Node.js `Map` automatically replicates across cloud pods",
        "HTTP `GET` requests cannot carry cookies",
      ],
      bugWhy: "Stateless tokens or shared Redis session stores are mandatory whenever multiple app instances run behind a load balancer.",
      flashQ: "Why keep session/auth tokens out of `localStorage` in production?",
      flashA:
        "`HttpOnly; Secure; SameSite` cookies cannot be read by malicious XSS scripts, unlike `localStorage`.",
    },
  ],
  // Phase 3: Caching & Stampede Defense
  [
    {
      name: "Cache-Aside (Lazy Loading) & Hit Ratio",
      analogy:
        "Check your desk sticky-note cache first; only walk to the file cabinet DB on a Cache Miss, then jot the answer on a sticky note for the next 60 seconds.",
      mistake:
        "Caching `undefined`/error fallback responses—serving broken data to thousands of callers until TTL expires.",
      code: `const cache = new Map([["prod_101", { price: 249900 }]]);\nconst getItem = (id) => (cache.has(id) ? "HIT: " + cache.get(id).price : "MISS -> Query DB");\nconsole.log(getItem("prod_101"), "|", getItem("prod_999"));`,
      out: "HIT: 249900 | MISS -> Query DB",
      realUse: "caching hot ShopFast product catalog reads to absorb 90% DB read load",
      kw: ["cache.has", "HIT:"],
      blueprint: [
        "1. Read Entry | `GET cache[key]` | Sub-millisecond hit bypasses PostgreSQL",
        "2. Miss Fallback | Query Indexed DB | Runs only when key is absent or expired",
        "3. Populate + TTL | `SET key val EX 60` | Bounds staleness window safely",
        "4. Invalidation | `DEL key` on Update | Keeps price/stock updates fresh immediately",
      ],
      bugCode: `async function readItem(key, cache, db) {\n  if (cache[key]) return cache[key];\n  const val = await db.find(key);\n  cache[key] = val;\n  return val;\n}`,
      bugQ: "What happens if `readItem('count')` validly returns `0` or empty stock `0` cleanly?",
      bugFix: "`if (cache[key])` treats `0` or `false` as falsy and re-queries the DB on every single call!",
      bugWrongs: [
        "`await db.find` freezes the browser tab",
        "Objects cannot store numeric values",
      ],
      bugWhy: "Always check `key in cache` or `!== undefined` instead of truthiness so cached zeros and empty lists count as hits.",
      flashQ: "What are the 3 main drawbacks of Cache-Aside?",
      flashA:
        "1) First request suffers initial cache miss penalty, 2) Data can be stale until invalidation/TTL, 3) Cold cache crashes can slam DB.",
    },
    {
      name: "Write-Through vs Write-Behind (Write-Back)",
      analogy:
        "Write-Through writes the receipt in both your notebook and master ledger right now (safe); Write-Behind jots it on a fast scratchpad and syncs to the ledger in batches later (fastest, risks scratchpad loss on power outage).",
      mistake:
        "Using Write-Behind queues for UPI wallet deductions—losing confirmed debits if the Redis node crashes before flushing.",
      code: `const modes = { writeThrough: "Cache+DB sync now (Strong)", writeBehind: "Cache now, async batch DB (Fast)" };\nconsole.log("Finance:", modes.writeThrough);`,
      out: "Finance: Cache+DB sync now (Strong)",
      realUse: "choosing durable writes for FinTrack payments vs batched writes for video view counts",
      kw: ["writeThrough", "Strong"],
      blueprint: [
        "1. Decision Rule | Consistency vs Speed | Money requires ACID; counters allow batching",
        "2. Write-Through | Update DB -> Set Cache | Guarantees durable read-after-write",
        "3. Write-Behind | Append Buffer -> Batch | Absorbs 50K likes/views per second safely",
        "4. Crash Guard | Persistent WAL / Queue | Prevents data drop before async flush",
      ],
      bugCode: `// FinTrack payment receipt handler\nfunction recordPayment(cacheQueue, tx) {\n  cacheQueue.push(tx); // flushes to Postgres every 5 minutes\n  return { status: "SUCCESS" };\n}`,
      bugQ: "Why is returning `SUCCESS` before Postgres commit dangerous for financial payments?",
      bugFix: "If the process crashes within those 5 minutes, the user sees `SUCCESS` while the bank ledger lost the transaction",
      bugWrongs: [
        "`.push()` blocks disk I/O for 5 minutes",
        "Postgres rejects batched inserts from arrays",
      ],
      bugWhy: "Use durable ACID writes (or Write-Through) for financial/order state; reserve Write-Behind for non-critical high-throughput metrics.",
      flashQ: "What kind of features fit Write-Behind caching cleanly?",
      flashA: "High-write, slightly loss-tolerant telemetry like view counts, heartbeat pings, and rider GPS breadcrumbs.",
    },
    {
      name: "Cache Stampede & Singleflight Coalescing",
      analogy:
        "If 1,000 students ask the same question right after the whiteboard answer is erased, don't send all 1,000 to look it up—send ONE scout and share the answer with everyone waiting.",
      mistake:
        "Letting 5,000 concurrent requests miss an expired homepage cache simultaneously and hammer PostgreSQL with identical `SELECT`s.",
      code: `const inflight = new Map();\nfunction singleflight(key, work) {\n  if (!inflight.has(key)) inflight.set(key, work());\n  return inflight.get(key);\n}\nconsole.log("Coalesced calls equal?", singleflight("k", () => ({ data: 42 })) === singleflight("k", () => ({ data: 99 })));`,
      out: "Coalesced calls equal? true",
      realUse: "protecting hot homepages & leaderboards when a popular Redis key expires",
      kw: ["inflight", "singleflight"],
      blueprint: [
        "1. Key Expires | Simultaneous 1K Misses | Stampede threat on hot keys",
        "2. Lock / Map | `inflight.get(key)` | Only first caller invokes downstream DB query",
        "3. Fan-Out Share | Await Shared Promise | All 999 callers receive same DB result",
        "4. Cleanup | `finally { delete }` | Removes entry even on error so retries recover",
      ],
      bugCode: `const pending = {};\nfunction loadOnce(k, fn) {\n  if (!pending[k]) pending[k] = fn();\n  return pending[k];\n}`,
      bugQ: "What critical bug happens if `fn()` rejects once and there is no `.finally(() => delete pending[k])` cleanup?",
      bugFix: "A failed rejected Promise stays stuck inside `pending[k]` forever, breaking all future requests!",
      bugWrongs: [
        "`pending[k]` overflows JavaScript object key limits at 10 keys",
        "Object lookups only work for string numbers",
      ],
      bugWhy: "Singleflight maps MUST always clean up inside `try/finally` after settling so transient errors never poison future requests.",
      flashQ: "Name two ways to stop a Cache Stampede besides Singleflight coalescing.",
      flashA: "Adding random TTL jitter (`ttl + rand`) so keys don't expire together, and background early refresh before expiry.",
    },
    {
      name: "TTL Jitter & Negative Caching (Bloom Guard)",
      analogy:
        "If 10,000 catalog items all get `TTL = 3600s` at midnight, all 10,000 expire together at 1:00 AM causing a massive DB spike; adding ±15% random jitter spreads refreshes evenly.",
      mistake:
        "Letting bot traffic probe non-existent product IDs (`/p/fake-999`) bypass Redis and pound PostgreSQL on every request (Cache Penetration).",
      code: `const baseTtl = 300;\nconst withJitter = (rand) => baseTtl + Math.floor(rand * 60);\nconsole.log("Spread TTLs:", withJitter(0.1), withJitter(0.9));`,
      out: "Spread TTLs: 306 354",
      realUse: "defending RoleLoop public profiles & ShopFast catalogs against scraper storms",
      kw: ["withJitter", "Math.floor"],
      blueprint: [
        "1. Penetration | Missing ID Bot Flood | Requests skip cache straight to DB",
        "2. Bloom / Short Nil | Cache `NULL` (EX 30s) | Stops repeat misses for nonexistent IDs",
        "3. Avalanche Fix | `TTL + random(0..20%)` | Prevents synchronized batch expiry spikes",
        "4. Memory Evict | `allkeys-lru` Policy | Evicts coldest entries cleanly under memory cap",
      ],
      bugCode: `for (const product of catalog10k) {\n  cache.set(product.id, product, { exSeconds: 3600 });\n}`,
      bugQ: "Why can warming all 10,000 keys with an identical `exSeconds: 3600` cause a Cache Avalanche?",
      bugFix: "All 10,000 keys expire simultaneously 1 hour later, slamming the DB at once instead of using jittered TTLs",
      bugWrongs: [
        "Redis crashes if keys have identical values",
        "3600 seconds exceeds maximum 32-bit integer limits",
      ],
      bugWhy: "Jittering expiration (`3600 + rand(0..300)`) flattens DB miss spikes smoothly over time.",
      flashQ: "How is Cache Penetration different from Cache Avalanche?",
      flashA: "Penetration queries IDs that don't exist at all (fixed by Bloom filter / negative null cache); Avalanche is mass key expiration/cache outage.",
    },
  ],
  // Phase 4: Relational Scaling, Sharding & NoSQL
  [
    {
      name: "Read Replicas & Replication Lag",
      analogy:
        "Read Replicas are photocopies of the main rulebook so 100 people can read at once—but there's a tiny delay between editing the master copy and fresh photocopies updating.",
      mistake:
        "Updating a user's profile on the Primary DB and immediately reading the stale old name from a Read Replica 10ms later.",
      code: `const primaryVer = 12, replicaVer = 11;\nconst routeRead = (justWrote) => (justWrote ? "Primary (Read-Your-Writes)" : "Replica");\nconsole.log("Lag?", primaryVer > replicaVer, "| Next Read:", routeRead(true));`,
      out: "Lag? true | Next Read: Primary (Read-Your-Writes)",
      realUse: "guaranteeing users immediately see edits in Jira/Profile after clicking Save",
      kw: ["routeRead", "Primary"],
      blueprint: [
        "1. Write Path | All INSERT/UPDATE | Sent strictly to Primary WAL stream",
        "2. WAL Stream | Async Binlog Sync | Updates 2+ Read Replicas within ~5–40ms",
        "3. Read Split | Heavy Search/Reports | Offloads analytics & listings onto replicas",
        "4. Freshness Fix | Read-Your-Writes Pin | Routes author's own reads briefly to Primary",
      ],
      bugCode: `await primaryDb.query("UPDATE users SET name = 'Riya' WHERE id = $1", [uid]);\nconst refreshed = await readReplicaDb.query("SELECT name FROM users WHERE id = $1", [uid]);`,
      bugQ: "Why might `refreshed.name` still show the OLD name cleanly right after `UPDATE`?",
      bugFix: "Asynchronous replication lag means the Read Replica hasn't applied the Primary WAL update yet",
      bugWrongs: [
        "`UPDATE` statements do not commit inside async functions",
        "Parameterized `$1` placeholders freeze replica reads",
      ],
      bugWhy: "Route immediate post-write confirmations or return the updated row via `RETURNING *` directly from the Primary.",
      flashQ: "What is the cleanest fix in SQL for Read-Your-Writes without another query?",
      flashA: "Use `UPDATE ... RETURNING *` or route the user's reads for 5 seconds post-mutation to the Primary DB.",
    },
    {
      name: "Vertical Scaling vs Horizontal Sharding",
      analogy:
        "Vertical scaling buys one bigger truck; Horizontal Sharding splits heavy cargo across 16 normal trucks by `userId % 16` or hash range.",
      mistake:
        "Sharding tables by `timestamp` when 95% of writes insert TODAY—creating a massive hot-shard bottleneck on the newest server.",
      code: `const shardCount = 4;\nconst getShard = (uid) => uid.split("").reduce((s, c) => s + c.charCodeAt(0), 0) % shardCount;\nconsole.log("u_fe -> Shard", getShard("u_fe"), "| u_be -> Shard", getShard("u_be"));`,
      out: "u_fe -> Shard 3 | u_be -> Shard 3",
      realUse: "planning Postgres scale-out past 5TB or heavy write saturation",
      kw: ["shardCount", "getShard"],
      blueprint: [
        "1. Scale Up First | Bigger CPU/RAM + Indexes | Simplest path up to millions of rows",
        "2. Partition Key | High-Cardinality `tenantId` | Spreads write load evenly across nodes",
        "3. Router Layer | Shard Map Middleware | Directs queries straight to owner shard",
        "4. Tradeoff Guard | Avoid Cross-Shard Joins | Keep user/order data co-located by key",
      ],
      bugCode: `// Shard by createdMonth (1..12)\nconst shardId = new Date().getMonth(); // Every single user hits December shard!`,
      bugQ: "Why does sharding by current date/month fail write scaling?",
      bugFix: "100% of new traffic hits ONE active month shard while all older shards sit idle (Hot Shard problem)",
      bugWrongs: [
        "`getMonth()` returns random floats in UTC",
        "Shards must be prime numbers above 100",
      ],
      bugWhy: "Pick a high-cardinality hash key like `tenant_id` or `user_id` so concurrent writes scatter evenly across all shards.",
      flashQ: "What two operations become much harder once a database is sharded?",
      flashA: "Cross-shard `JOIN`s and distributed multi-shard ACID transactions.",
    },
    {
      name: "Consistent Hashing & Minimal Key Movement",
      analogy:
        "If cache buckets use `hash(key) % 4` and you add a 5th server (`% 5`), nearly EVERY item moves and cache hit rate collapses. Consistent Hashing places keys + nodes on a clock circle so adding a node only moves `1/N` keys!",
      mistake:
        "Using `hash(key) % N` for distributed Redis clusters—causing an instant 80% cache miss outage whenever scaling `N`.",
      code: `const ring = [10, 40, 75, 95];\nconst route = (hashPos) => ring.find((n) => n >= hashPos) ?? ring[0];\nconsole.log("Hash 32 -> node", route(32), "| Hash 98 -> node", route(98));`,
      out: "Hash 32 -> node 40 | Hash 98 -> node 10",
      realUse: "scaling distributed cache clusters & stateful WebSocket registries safely",
      kw: ["ring.find", "route"],
      blueprint: [
        "1. Hash Ring | 0..2^32 Clock Space | Maps both server IDs and keys to ring points",
        "2. Clockwise Lookup | First Node >= Key Hash | Deterministic routing without central table",
        "3. Virtual Nodes | 100+ vNodes / Server | Prevents uneven hotspot slices on ring",
        "4. Scale Stability | Moves Only K / N Keys | Keeps ~80–90% cache warm during resize",
      ],
      bugCode: `let servers = 3;\nconst owner = (idHash) => idHash % servers;\n// Autoscale adds 1 server -> servers = 4 (almost every % result changes!)`,
      bugQ: "Why does scaling with simple `% servers` cause massive cache thrashing?",
      bugFix: "Changing the modulus from 3 to 4 remaps ~75% of all keys simultaneously instead of ~25%",
      bugWrongs: [
        "JavaScript `%` returns negative decimals for integers",
        "Distributed caches reject integer keys",
      ],
      bugWhy: "Consistent hashing with virtual nodes minimizes key movement to `~1/N` when nodes join or fail.",
      flashQ: "Why do Consistent Hashing rings add 'Virtual Nodes' (vNodes)?",
      flashA: "So each physical server owns many small slices around the ring, preventing lumpy load distribution and absorbing failed nodes evenly.",
    },
    {
      name: "Choosing SQL vs Document vs Key-Value",
      analogy:
        "Pick the right toolbox: SQL Postgres for money, relationships & ACID guarantees; Key-Value Redis for millisecond counters & caches; Document stores for flexible catalog schemas.",
      mistake:
        "Using NoSQL eventual consistency for an e-commerce wallet ledger cleanly—leading to race-condition double-spends.",
      code: `const pickDb = (req) => (req === "acid_ledger" ? "PostgreSQL" : req === "ttl_cache" ? "Redis" : "Document/JSONB");\nconsole.log(pickDb("acid_ledger"), "|", pickDb("ttl_cache"));`,
      out: "PostgreSQL | Redis",
      realUse: "defending RoleLoop's Postgres + JSONB hybrid architecture in interviews",
      kw: ["pickDb", "PostgreSQL"],
      blueprint: [
        "1. ACID + Joins | PostgreSQL + JSONB | Orders, Auth, Payments, Inventory locks",
        "2. Sub-ms Ephemeral | Redis In-Memory | Rate limits, locks, pub/sub, sessions",
        "3. Massive Logs | Time-Series / Columnar | Analytics telemetry & clickstreams",
        "4. Text / Vectors | PgVector / Elastic | Hybrid RAG search & semantic filters",
      ],
      bugCode: `// Inventory deduction without atomic check:\n// 1. NoSQL doc.stock = 1; both workers read 1 -> both write 0`,
      bugQ: "Why does relational Postgres solve inventory overselling cleanly out of the box?",
      bugFix: "Atomic conditional `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1` row locks guarantee 0 oversells",
      bugWrongs: [
        "Relational DBs never store integer columns",
        "Redis automatically rolls back multi-server JSON trees",
      ],
      bugWhy: "PostgreSQL ACID transactions and row locks eliminate classic read-modify-write overselling bugs.",
      flashQ: "Why is PostgreSQL often the best default startup database?",
      flashA: "It handles strict relational ACID integrity, complex JOINs, JSONB documents, full-text search, and PgVector in one system.",
    },
  ],
  // Phase 5: Consistency, CAP & Idempotency
  [
    {
      name: "CAP Theorem Under Network Partitions",
      analogy:
        "When the phone line between two bank branches snaps (Partition P), either freeze withdrawals until lines heal so balances never go wrong (CP), or let branches operate locally on cached numbers and reconcile later (AP).",
      mistake:
        "Saying 'we pick CA (no partition tolerance)' in interviews—distributed networks ALWAYS suffer occasional packet splits!",
      code: `const capChoice = (useCase) => (useCase === "upi_debit" ? "CP (Consistency)" : "AP (Availability)");\nconsole.log("Debit:", capChoice("upi_debit"), "| Catalog:", capChoice("browse"));`,
      out: "Debit: CP (Consistency) | Catalog: AP (Availability)",
      realUse: "deciding whether an outage returns 503 safely or serves stale cached reads",
      kw: ["capChoice", "Consistency"],
      blueprint: [
        "1. Normal Mode | Low Latency Replicas | Both Consistency & Availability feel intact",
        "2. Partition Event | AZ Network Split (P) | Nodes cannot reach each other reliably",
        "3. CP Path | Reject Writes Without Quorum | Protects FinTrack balances & seat locks",
        "4. AP Path | Serve Slightly Stale Reads | Keeps storefront browsing online 99.99%",
      ],
      bugCode: `function pickArchitecture() {\n  return { consistency: true, availability: true, partitionTolerance: false };\n}`,
      bugQ: "Why is `partitionTolerance: false` impossible across multiple networked servers?",
      bugFix: "Networks always drop packets or split eventually, so distributed systems must trade between CP and AP during partitions",
      bugWrongs: [
        "Consistency and Availability are identical terms",
        "DNS prevents network partitions from happening",
      ],
      bugWhy: "In real distributed networks, Partitions (P) happen; architects deliberately choose CP for ledger integrity or AP for availability.",
      flashQ: "In CAP, what does PACELC add?",
      flashA: "If there IS a partition (P), choose A or C; ELSE (E, normal operation), trade Latency (L) vs Consistency (C).",
    },
    {
      name: "Idempotency Keys for Safe Retries",
      analogy:
        "Like putting a unique stamp #882 on a bank check: even if the mail carrier accidentally delivers two copies of Check #882, the bank honors it once and rejects the duplicate.",
      mistake:
        "Charging a user's UPI/card twice because spotty 3G caused the browser to retry `POST /checkout`.",
      code: `const seenKeys = new Map();\nfunction chargeOnce(key, amount) {\n  if (seenKeys.has(key)) return { replayed: true, receipt: seenKeys.get(key) };\n  seenKeys.set(key, "rcpt_" + amount);\n  return { replayed: false, receipt: seenKeys.get(key) };\n}\nconsole.log(chargeOnce("k1", 500).replayed, "->", chargeOnce("k1", 500).replayed);`,
      out: "false -> true",
      realUse: "protecting every ShopFast checkout, FinTrack payout, and webhook consumer",
      kw: ["seenKeys", "replayed"],
      blueprint: [
        "1. Client Key | UUID `Idempotency-Key` | Generated once per user checkout attempt",
        "2. Atomic Guard | Unique Key Check / Insert | Rejects or replays duplicate writes cleanly",
        "3. Payload Check | Compare Request Hash | Returns HTTP 409/422 if body changed on same key",
        "4. Safe Replay | Return Original Receipt | Caller gets identical 201 result safely",
      ],
      bugCode: `app.post("/pay", async (req, res) => {\n  const idempKey = req.headers["idempotency-key"];\n  await db.insertPayment(req.body.amount); // forgot to check idempKey!\n  res.json({ ok: true });\n});`,
      bugQ: "What happens if a mobile phone loses signal mid-response and retries this `/pay` request?",
      bugFix: "Two separate payments are inserted and charged because `idempKey` was never checked/locked in the DB",
      bugWrongs: [
        "HTTP POST requests are automatically idempotent like GET",
        "Headers cannot contain hyphens in JSON HTTP",
      ],
      bugWhy: "Store `(user_id, idempotency_key)` with a UNIQUE database constraint inside the payment transaction.",
      flashQ: "Which HTTP methods are naturally idempotent by spec vs non-idempotent?",
      flashA: "`GET`, `PUT`, and `DELETE` are idempotent by spec; `POST` is not—so `POST` payments/orders need explicit Idempotency Keys.",
    },
    {
      name: "Optimistic Locking with Version Columns",
      analogy:
        "Read Document v5, edit it, and save ONLY IF the database still says v5 (`SET ... WHERE version = 5`). If someone else saved v6 first, retry cleanly instead of overwriting their work.",
      mistake:
        "Blindly overwriting rows by `WHERE id = $1`—allowing Admin B to wipe out Admin A's concurrent edits silently (Lost Update Bug).",
      code: `let dbVer = 3;\nconst saveEdit = (clientVer) => (clientVer === dbVer ? (dbVer++, "200 Saved v" + dbVer) : "409 Conflict");\nconsole.log(saveEdit(3), "|", saveEdit(3));`,
      out: "200 Saved v4 | 409 Conflict",
      realUse: "preventing Jira ticket updates & seat-booking overwrites cleanly",
      kw: ["clientVer", "409 Conflict"],
      blueprint: [
        "1. Read + Tag | Fetch Row With `version: 3` | Embeds snapshot version cleanly",
        "2. Edit Window | Zero Long DB Lock Held | User edits form safely offline/slowly",
        "3. CAS Update | `SET ver = ver+1 WHERE ver=3` | Atomic Compare-And-Swap inside SQL",
        "4. Conflict UX | HTTP 409 Fresh Merge | Alerts caller instead of silent overwrite",
      ],
      bugCode: `UPDATE seats SET owner = 'user_2' WHERE seat_id = 'B12'; -- No status or version guard!`,
      bugQ: "Why can this query let User 2 steal Seat B12 right after User 1 paid?",
      bugFix: "It omits a `WHERE version = $ver` or `AND owner IS NULL` condition, causing a silent Lost Update race",
      bugWrongs: [
        "SQL `WHERE` clauses only check primary keys",
        "Text columns overwrite integers in SQLite",
      ],
      bugWhy: "Compare-And-Swap (`WHERE id = $1 AND version = $2`) makes optimistic concurrency lock-free and 100% race-safe.",
      flashQ: "When do you prefer Optimistic Locking over Pessimistic `SELECT FOR UPDATE`?",
      flashA: "When read/edit conflicts are relatively rare and holding long database row locks would stall concurrent traffic.",
    },
    {
      name: "Pessimistic Locks & Deadlock Ordering",
      analogy:
        "If Person A grabs Fork then Spoon while Person B grabs Spoon then Fork, both freeze forever (Deadlock!). Make EVERYONE grab lower-numbered IDs first so transfers never deadlock.",
      mistake:
        "Locking Account A then Account B in Transfer 1 while simultaneously locking Account B then Account A in Transfer 2.",
      code: `const lockOrder = (a, b) => (a < b ? [a, b] : [b, a]);\nconsole.log("T1:", lockOrder("acc_9", "acc_2"), "| T2:", lockOrder("acc_2", "acc_9"));`,
      out: "T1: [ 'acc_2', 'acc_9' ] | T2: [ 'acc_2', 'acc_9' ]",
      realUse: "making simultaneous mutual wallet transfers 100% deadlock-free in FinTrack",
      kw: ["lockOrder", "acc_2"],
      blueprint: [
        "1. Lock Order | Sort Resource IDs Ascending | Always lock min(a,b) before max(a,b)",
        "2. Short Tx | Do CPU/HTTP Outside Tx | Hold SQL `FOR UPDATE` locks for milliseconds",
        "3. Timeout Guard | `lock_timeout = 2s` | Prevents infinite thread pool hang",
        "4. Retry Loop | Safe Serialization Retry | Re-runs clean transient lock conflict once",
      ],
      bugCode: `// Thread 1 locks userA -> userB; Thread 2 locks userB -> userA concurrently!`,
      bugQ: "What database failure happens when two threads lock the same rows in opposite order?",
      bugFix: "A circular Lock Wait (Deadlock), forcing Postgres to abort one transaction cleanly",
      bugWrongs: [
        "Both transactions double-commit faster",
        "Row locks merge into table truncation automatically",
      ],
      bugWhy: "Consistent ascending ID lock ordering breaks the circular wait condition completely, eliminating deadlocks.",
      flashQ: "Why should you NEVER call external Stripe/HTTP APIs inside a SQL `BEGIN ... COMMIT` transaction?",
      flashA: "Slow 500ms–5s HTTP calls hold database row locks and connection pool slots open, starving every other request.",
    },
  ],
  // Phase 6: Rate Limiting & API Resilience
  [
    {
      name: "Token Bucket Rate Limiter",
      analogy:
        "Imagine a bucket holding max 5 tokens that drips 1 fresh token every second: you can spend a quick burst of 5 calls now, then smooth steady 1 call/sec afterward.",
      mistake:
        "Allowing unlimited retries from buggy mobile scripts—exhausting DB connections and email APIs in seconds.",
      code: `let tokens = 3;\nconst allow = () => (tokens > 0 ? (tokens--, "200 Allowed") : "429 Retry-After");\nconsole.log(allow(), allow(), allow(), allow());`,
      out: "200 Allowed 200 Allowed 200 Allowed 429 Retry-After",
      realUse: "protecting login, OTP, AI summary, and webhook endpoints from abuse",
      kw: ["tokens", "429 Retry-After"],
      blueprint: [
        "1. Capacity Cap | Max Burst `B` Tokens | Absorbs short legitimate UI bursts",
        "2. Refill Rate | `R` Tokens / Second | Controls sustained steady throughput",
        "3. Atomic Check | Redis Lua / Memory Bucket | Computes `(now - last) * R` cleanly",
        "4. HTTP Signal | `429 + Retry-After` | Guides polite clients to back off cleanly",
      ],
      bugCode: `// Fixed minute window resetting at :00:
// Attacker sends 100 req at 12:00:59 and 100 req at 12:01:01 = 200 req in 2s!`,
      bugQ: "Why can Fixed Window counters allow 2× burst spikes across minute boundaries?",
      bugFix: "Requests clustered right before and right after the counter reset window combine into 2× allowed traffic",
      bugWrongs: [
        "Token Buckets reject every request at :00",
        "HTTP 429 crashes browsers without reload",
      ],
      bugWhy: "Sliding-window logs or Token Buckets prevent boundary double-burst exploits cleanly.",
      flashQ: "What HTTP headers should accompany a `429 Too Many Requests` response?",
      flashA: "`Retry-After` (seconds until retry), `X-RateLimit-Limit`, and `X-RateLimit-Remaining`.",
    },
    {
      name: "Sliding Window Counters & Distributed Keying",
      analogy:
        "Instead of resetting a tally at noon cleanly, look at the rolling last 60 seconds from RIGHT NOW—no edge loopholes.",
      mistake:
        "Rate-limiting behind a NAT college proxy purely by IP without user ID—blocking 2,000 campus students together when 1 student hits the limit!",
      code: `const now = 1000, win = 60;\nconst stamps = [910, 950, 980, 995].filter((t) => t > now - win);\nconsole.log("Active in last 60s:", stamps.length);`,
      out: "Active in last 60s: 3",
      realUse: "campus-safe rate limiting on shared college Wi-Fi NAT gateways in RoleLoop",
      kw: ["now - win", "filter"],
      blueprint: [
        "1. Composite Key | `session.id` or `IP+Route` | Prevents shared-WiFi noisy-neighbor bans",
        "2. Prune Old | Drop `t <= now - window` | Keeps only recent timestamps / sorted set",
        "3. Atomic Count | Redis `ZREMRANGEBYSCORE` | O(log N) exact sliding window count",
        "4. Tiered Limits | Stricter `/auth` vs `/read` | Hardens login OTP without hurting UX",
      ],
      bugCode: `// Shared university Wi-Fi has 1 public NAT IP for 1,200 students
const rateKey = "global-ip:" + req.ip; // limit = 60/min`,
      bugQ: "What breaks when deploying `global-ip` limit=60/min at an engineering college campus?",
      bugFix: "All 1,200 students share 1 college NAT IP, triggering false 429 locks during normal lab sessions",
      bugWrongs: [
        "College routers strip TCP ports completely",
        "HTTP cookies never transmit over Wi-Fi NAT",
      ],
      bugWhy: "Scope authenticated routes by verified `session.id` (user ID) and reserve IP limits generously for unauthenticated abuse guards.",
      flashQ: "How do Sliding Window Counters stay memory-cheap compared to storing every timestamp?",
      flashA: "They weight the previous fixed bucket percentage plus the current bucket count in O(1) memory (`prev * overlapPct + cur`).",
    },
    {
      name: "Circuit Breaker State Machine (Closed / Open / Half-Open)",
      analogy:
        "Like a house electrical breaker: if an appliance shorts out 5 times, trip OPEN immediately so you don't burn the house down waiting on timeouts, then test ONE peek (Half-Open) 30 seconds later.",
      mistake:
        "Letting every web worker wait 30 seconds for a dead downstream API—exhausting all threads in 3 seconds (Cascading Failure).",
      code: `let failures = 5, state = failures >= 5 ? "OPEN" : "CLOSED";\nconst callApi = () => (state === "OPEN" ? "Fast Fallback (0ms)" : "Live Call");\nconsole.log("Breaker:", state, "->", callApi());`,
      out: "Breaker: OPEN -> Fast Fallback (0ms)",
      realUse: "isolating GitHub/SMTP/LLM outages without bringing down RoleLoop's core app",
      kw: ["OPEN", "Fast Fallback"],
      blueprint: [
        "1. CLOSED State | Normal Flow + Counter | Passes traffic while tracking error rate",
        "2. OPEN Trip | Fail Fast (< 1ms) | Returns cached fallback without calling dead host",
        "3. Cooldown Timer | Wait 30s Before Probe | Gives failing downstream service breathing room",
        "4. HALF-OPEN | Allow 1–3 Canary Probes | Closes if healthy; trips OPEN again if failing",
      ],
      bugCode: `await fetch("https://slow-email-api.example/send", { method: "POST" }); // no timeout, no breaker`,
      bugQ: "If `slow-email-api.example` stalls packets for 90s, what happens to the Node/Python app calling it?",
      bugFix: "Pending sockets pile up, stalling user checkouts and starving server concurrency cleanly",
      bugWrongs: [
        "`fetch` automatically cancels after 100ms by default",
        "HTTP POST retries fix hung TCP sockets instantly",
      ],
      bugWhy: "Always wrap external HTTP calls with strict `AbortSignal.timeout(3000)` + Circuit Breaker fail-fast fallbacks.",
      flashQ: "What triggers a Circuit Breaker to go from OPEN to HALF-OPEN?",
      flashA: "An elapsed cooldown timeout (e.g. 30s), allowing a few test requests through to check whether the downstream dependency recovered.",
    },
    {
      name: "Exponential Backoff, Jitter & Bulkhead Isolation",
      analogy:
        "Ships use watertight bulkheads so 1 flooded compartment doesn't sink the entire ship; retries wait `1s -> 2s -> 4s + random jitter` so failed workers don't slam a recovering server together.",
      mistake:
        "Retrying failed calls immediately in a tight `while` loop (`delay = 0`), multiplying load 10× during an outage.",
      code: `const backoffMs = (attempt, rand) => Math.min(16000, 1000 * 2 ** attempt) + Math.floor(rand * 300);\nconsole.log("Attempt 0:", backoffMs(0, 0.5), "| Attempt 2:", backoffMs(2, 0.5));`,
      out: "Attempt 0: 1150 | Attempt 2: 4150",
      realUse: "safe webhook delivery retries and DB connection pool separation (bulkheads)",
      kw: ["backoffMs", "2 ** attempt"],
      blueprint: [
        "1. Retry Guard | Retry Only 5xx / 429 / Net | NEVER retry non-idempotent 400 validation",
        "2. Expo + Jitter | `base * 2^n + rand()` | Desynchronizes thundering-herd retries",
        "3. Max Cap + Stop | Limit 3–5 Attempts -> DLQ | Prevents infinite retry zombie loops",
        "4. Bulkhead Pool | Separate DB Pools by Route | Reporting queries can't starve Checkout pool",
      ],
      bugCode: `for (let i = 0; i < 10; i++) {\n  const ok = await callDownstream();\n  if (ok) break; // Zero delay + retries HTTP 400 Bad Request!\n}`,
      bugQ: "Name two bugs in this retry loop.",
      bugFix: "1) Zero exponential backoff/jitter slams the server, 2) Retrying 400 Bad Request errors wastes calls forever",
      bugWrongs: [
        "`break` exits the function instead of loop",
        "10 iterations exceeds JavaScript call stack size",
      ],
      bugWhy: "Only retry transient faults (`429`, `502`, `503`, timeouts) with bounded exponential backoff + jitter.",
      flashQ: "What is a Thread/Connection Bulkhead in microservices?",
      flashA: "Isolating connection pools per dependency (e.g. Payments Pool vs Analytics Pool) so one slow service cannot exhaust all resources.",
    },
  ],
  // Phase 7: Asynchronous Queues & Event Systems
  [
    {
      name: "Sync HTTP vs Async Producer-Consumer Queue",
      analogy:
        "At a busy cafe, the cashier hands you Order Token #42 in 50ms (HTTP 202 Accepted) instead of making the line wait 5 minutes while your coffee brews.",
      mistake:
        "Generating 20-page PDF certificates, OCR scans, or SMTP emails synchronously inside `POST /signup`—causing 504 Gateway Timeouts.",
      code: `const queue = [];\nfunction enqueue(job) { queue.push(job); return { status: 202, queued: queue.length }; }\nconsole.log(enqueue({ type: "email_cert", user: "u1" }));`,
      out: "{ status: 202, queued: 1 }",
      realUse: "offloading welcome emails, PDF generation, and OCR processing off critical requests",
      kw: ["enqueue", "202"],
      blueprint: [
        "1. Fast Enqueue | Persist Job -> Return 202 | Keeps API P99 latency under ~40ms",
        "2. Message Broker | Kafka / SQS / Redis Queue | Buffers sudden 10x traffic bursts safely",
        "3. Worker Pool | Autoscale Consumer Pods | Processes heavy CPU/I/O tasks asynchronously",
        "4. Status UI | Job ID Poll / WebSocket | Shows clean Live Progress -> Done",
      ],
      bugCode: `app.post("/apply-batch", async (req, res) => {\n  for (const student of req.body.students1000) await sendEmail(student);\n  res.json({ ok: true });\n});`,
      bugQ: "Why will `/apply-batch` fail with HTTP 504 Gateway Timeout on Vercel/Nginx?",
      bugFix: "Sending 1,000 sequential SMTP emails blocks longer than the ~30–60s HTTP timeout instead of queuing async background jobs",
      bugWrongs: [
        "`for..of` loops ignore `await` keywords",
        "HTTP requests only support arrays under 50 elements",
      ],
      bugWhy: "Enqueue work rapidly and respond `202 Accepted` so background workers process heavy jobs independently of HTTP timeouts.",
      flashQ: "When should an operation stay Synchronous instead of going into an Async Queue?",
      flashA: "When the user needs the final answer immediately to proceed (e.g., Login verification, Auth check, Coupon price validation).",
    },
    {
      name: "Delivery Guarantees & Consumer Deduplication",
      analogy:
        "Even reliable postal workers deliver a duplicate letter once in a while ('At-Least-Once'); the receiver checks the letter's serial ID so they don't pay twice.",
      mistake:
        "Assuming message brokers deliver every event strictly once automatically—causing duplicate welcome emails or double balance credits.",
      code: `const processed = new Set(["evt_10"]);\nconst handleEvent = (id) => (processed.has(id) ? "Skip Duplicate" : (processed.add(id), "Processed " + id));\nconsole.log(handleEvent("evt_10"), "|", handleEvent("evt_11"));`,
      out: "Skip Duplicate | Processed evt_11",
      realUse: "handling GitHub/Razorpay/Stripe webhook retries idempotently",
      kw: ["processed.has", "Skip Duplicate"],
      blueprint: [
        "1. Broker Model | At-Least-Once Delivery | Retries if worker crashes before ACK",
        "2. Event ID | Unique `eventId` Envelope | Travels inside every message payload",
        "3. Idempotent Sink | DB Unique Constraint / Set | Inserts `processed_events(id)` atomically",
        "4. Ack After Commit | ACK Only Post-Commit | Prevents lost jobs on mid-work crashes",
      ],
      bugCode: `consumer.onMessage(async (msg) => {\n  consumer.ack(msg); // ACK BEFORE running DB update!\n  await db.creditWallet(msg.userId, msg.amount);\n});`,
      bugQ: "What catastrophic bug occurs if the worker container crashes right after `ack(msg)`?",
      bugFix: "The broker considers the job finished and deletes it before `creditWallet` ran, losing money permanently",
      bugWrongs: [
        "Calling `ack()` locks the database row forever",
        "Acknowledged messages automatically double-credit",
      ],
      bugWhy: "Always commit work to durable storage FIRST, then ACK the message to the broker (and guard against duplicates idempotently).",
      flashQ: "Why is 'At-Least-Once + Idempotent Consumer' the industry standard?",
      flashA: "True distributed 'Exactly-Once' across networks is slow/impossible cleanly; At-Least-Once + Idempotent receivers achieves equivalent safety fast.",
    },
    {
      name: "Dead Letter Queues (DLQ) & Poison Pills",
      analogy:
        "If one jammed broken parcel blocks the main warehouse conveyor belt forever, push it into a side quarantine bin (DLQ) after 3 retries so healthy parcels keep moving.",
      mistake:
        "Re-queuing malformed JSON payloads (`poison pills`) at the head of the queue infinitely—freezing 100% of healthy worker pods.",
      code: `const dlq = [];\nfunction processJob(job) {\n  if (job.attempts >= 3) { dlq.push(job.id); return "Moved to DLQ"; }\n  return "Retry #" + (job.attempts + 1);\n}\nconsole.log(processJob({ id: "j_9", attempts: 3 }), "| DLQ count:", dlq.length);`,
      out: "Moved to DLQ | DLQ count: 1",
      realUse: "quarantining corrupted webhooks or malformed batch records without outage",
      kw: ["dlq.push", "Moved to DLQ"],
      blueprint: [
        "1. Poison Job | Corrupt Input / Bug | Fails parsing on every consumer attempt",
        "2. Retry Cap | `maxReceiveCount = 3..5` | Gives transient errors limited retries",
        "3. DLQ Quarantine | Separate Dead Letter Topic | Keeps main worker pipeline clear",
        "4. Replay Tool | Fix Deploy -> Re-drive DLQ | Replays quarantined jobs cleanly post-fix",
      ],
      bugCode: `try { parseBadJson(job); } catch { mainQueue.unshift(job); } // infinite poison loop!`,
      bugQ: "What happens to queue throughput when corrupt `job` is put back at index 0 forever?",
      bugFix: "Every worker picks up and crashes on the same poison pill endlessly, starving all healthy jobs behind it",
      bugWrongs: [
        "`unshift()` converts JSON automatically",
        "Workers ignore `try/catch` blocks",
      ],
      bugWhy: "Increment `attempts` and route exhausted jobs to a Dead Letter Queue + alert engineers.",
      flashQ: "What is the biggest operational benefit of a DLQ after fixing a production bug?",
      flashA: "Zero lost work—engineers fix the parser/bug and replay the quarantined DLQ messages cleanly.",
    },
    {
      name: "Transactional Outbox Pattern",
      analogy:
        "Write the order AND the 'Email to send' note inside the SAME locked ledger binder; a quiet courier picks up notes from the binder reliably even if Wi-Fi blinked right when saving.",
      mistake:
        "Updating Postgres (`COMMIT`), then failing while publishing to Kafka/Webhook—leaving DB and downstream search/billing permanently out of sync (Dual-Write Problem).",
      code: `const txOutbox = (orderId) => ({ dbRow: orderId, outboxEvent: "EVENT_" + orderId, atomic: true });\nconsole.log(txOutbox("ord_77"));`,
      out: "{ dbRow: 'ord_77', outboxEvent: 'EVENT_ord_77', atomic: true }",
      realUse: "keeping FinTrack payments, email receipts, and analytics 100% consistent without 2PC",
      kw: ["outboxEvent", "atomic"],
      blueprint: [
        "1. Single ACID Tx | Insert Order + Insert Outbox | Both succeed or roll back cleanly together",
        "2. CDC / Poller | Relay Reads Outbox Table | Publishes unsent rows to Kafka/Queue",
        "3. Mark Sent | Update `published_at` | At-least-once handoff cleanly to downstream",
        "4. Zero Split | No Orphaned Ghost Events | Rolled-back orders NEVER trigger emails",
      ],
      bugCode: `await queue.publish("ORDER_CREATED", order);\nawait db.insertOrder(order); // Fails SQL constraint AFTER email queued!`,
      bugQ: "What inconsistency hits customers when `db.insertOrder` fails right after `queue.publish`?",
      bugFix: "Users receive an 'Order Confirmed!' email/webhook even though the order rolled back and doesn't exist in the DB",
      bugWrongs: [
        "Message brokers wait for SQL rollback signals natively",
        "`await` runs both lines inside one SQL transaction automatically",
      ],
      bugWhy: "Writing an `outbox` row inside the exact same Postgres transaction makes DB state and emitted events atomic.",
      flashQ: "How is Outbox Relay usually implemented in Postgres production stacks?",
      flashA: "Either a periodic polling worker (`SELECT ... FOR UPDATE SKIP LOCKED`) or Debezium reading Postgres WAL CDC.",
    },
  ],
  // Phase 8: Search, Realtime & Streaming
  [
    {
      name: "Inverted Index & Autocomplete Trie",
      analogy:
        "A book's back index jumps straight from the word `'Redis'` to pages `[14, 88]` in O(1) without reading all 400 pages (`LIKE '%Redis%'`).",
      mistake:
        "Running `WHERE description ILIKE '%keyboard%'` across 500,000 rows—forcing a full sequential table scan every keystroke.",
      code: `const inv = { redis: [1, 4], cache: [1, 9] };\nconst hits = inv.redis.filter((id) => inv.cache.includes(id));\nconsole.log("Docs matching BOTH 'redis' & 'cache':", hits);`,
      out: "Docs matching BOTH 'redis' & 'cache': [ 1 ]",
      realUse: "powering RoleLoop 400-lesson search and ShopFast catalog lookups",
      kw: ["inv.redis", "filter"],
      blueprint: [
        "1. Tokenize + Stem | Lowercase & Strip Stops | Normalizes `'Caching'` -> `'cache'`",
        "2. Inverted Map | `token -> [docIds]` | Replaces O(N) full scan with O(1) lookup",
        "3. GIN / FTS Index | Postgres `tsvector` + GIN | Native full-text speed inside Postgres",
        "4. Autocomplete | Prefix Trie + Debounce | Avoids wasted search queries while typing",
      ],
      bugCode: `<input onChange={(e) => fetch("/api/search?q=" + e.target.value)} /> // fires per keystroke without debounce or abort!`,
      bugQ: "What UX/race bug hits fast typists without debounce + `AbortController`?",
      bugFix: "An older slower response (`q=re`) can return AFTER a faster newer response (`q=red`) and overwrite the UI with stale hits",
      bugWrongs: [
        "Browsers abort older `fetch` calls automatically on `onChange`",
        "Query strings cannot update React state",
      ],
      bugWhy: "Combine 200ms debounce, `AbortController` cancellation, and server-side GIN / inverted indexing cleanly.",
      flashQ: "Why is `LIKE '%word%'` slow in SQL B-Tree indexes?",
      flashA: "Leading wildcards (`%word`) prevent sorted prefix binary search in a B-Tree, forcing a full scan unless a trigram/GIN index is used.",
    },
    {
      name: "WebSockets vs SSE vs Long Polling",
      analogy:
        "Polling calls the waiter every 10s ('Ready yet?'); SSE keeps a 1-way kitchen loudspeaker open; WebSockets open a 2-way walkie-talkie.",
      mistake:
        "Spinning up heavy stateful WebSocket servers just to stream 1-way LLM text or status progress when lightweight SSE HTTP streams work over standard proxies.",
      code: `const pickProto = (twoWay) => (twoWay ? "WebSocket" : "Server-Sent Events (SSE)");\nconsole.log("Chat:", pickProto(true), "| AI Stream:", pickProto(false));`,
      out: "Chat: WebSocket | AI Stream: Server-Sent Events (SSE)",
      realUse: "streaming AI responses cleanly via SSE vs squad chat & collaborative boards via WS",
      kw: ["pickProto", "SSE"],
      blueprint: [
        "1. Simple Poll | Every 5–10s GET | Easiest for non-urgent notifications",
        "2. Server Events | 1-Way HTTP `text/event-stream` | Built-in auto-reconnect for LLM streams",
        "3. WebSockets | Full-Duplex Frame Socket | Multiplayer cursors, live chat, trading",
        "4. Scale Plane | Redis Pub/Sub Backplane | Bridges WebSocket messages across servers",
      ],
      bugCode: `setInterval(() => fetch("/api/notifications"), 100); // 10 polls/sec per idle open tab!`,
      bugQ: "If 5,000 students leave tabs open with `100ms` polling, how much QPS hits the API?",
      bugFix: "50,000 QPS of wasted empty polls even when zero notifications arrived!",
      bugWrongs: [
        "`setInterval` pauses automatically when `fetch` runs",
        "HTTP GET requests bypass backend servers",
      ],
      bugWhy: "Use SSE or WebSockets for real-time pushes, or gentle 15–30s visibility-aware polling for low-urgency feeds.",
      flashQ: "Why do Serverless platforms (like Vercel Edge) love SSE over persistent WebSockets?",
      flashA: "SSE streams cleanly over standard HTTP responses without requiring persistent stateful socket registries.",
    },
    {
      name: "Fan-Out on Write vs Read for Feeds",
      analogy:
        "When an everyday student posts, drop copies into all 50 friends' inboxes immediately (Fan-Out on Write); when a celebrity with 20M followers posts, let followers merge it when opening their feed (Fan-Out on Read) so you don't write 20M rows at once!",
      mistake:
        "Using pure Fan-Out on Write for celebrity accounts—jamming queues for 20 minutes after every post.",
      code: `const fanoutStrategy = (followers) => (followers > 100000 ? "Fan-Out on Read" : "Fan-Out on Write");\nconsole.log("Student:", fanoutStrategy(120), "| Celebrity:", fanoutStrategy(5000000));`,
      out: "Student: Fan-Out on Write | Celebrity: Fan-Out on Read",
      realUse: "designing Cohort activity feeds and Campus announcement streams",
      kw: ["fanoutStrategy", "Fan-Out"],
      blueprint: [
        "1. Regular User | < 10K Followers -> Push | Pre-computes sub-5ms home timelines",
        "2. Celebrity | > 100K Followers -> Pull | Avoids millions of wasted queue writes",
        "3. Hybrid Merge | Precomputed + Celeb Merge | Best of speed and write protection",
        "4. Pagination | Cursor `(ts, postId)` | Zero duplicate posts when feed updates live",
      ],
      bugCode: `// Pure Pull on Read for a user following 3,000 people:\n// SELECT * FROM posts WHERE author_id IN (...3000 IDs...) ORDER BY created_at DESC LIMIT 20;`,
      bugQ: "Why does pure Pull (Fan-Out on Read) slow down home feed loads for power users?",
      bugFix: "Joining/scanning 3,000 authors' timelines at request time makes every feed refresh slow",
      bugWrongs: [
        "SQL `IN` rejects arrays over 10 items",
        "`ORDER BY DESC` sorts randomly in Postgres",
      ],
      bugWhy: "Hybrid Push for normal authors + Pull-merge for mega-celebrities keeps both writes and reads fast.",
      flashQ: "Why do social feeds prefer Cursor Pagination over `OFFSET 100`?",
      flashA: "When new posts arrive, `OFFSET` shifts indices and shows duplicate items, and large offsets scan/discard skipped rows.",
    },
    {
      name: "Direct Presigned S3/R2 Uploads (Bypass App)",
      analogy:
        "Don't carry heavy luggage inside the tiny reception desk just to put it in the warehouse—hand the guest a verified 5-minute warehouse pass (Presigned URL) so they drop files straight into storage!",
      mistake:
        "Proxying 25MB PDF/video uploads through Node.js API routes—hitting 4.5MB serverless body limits and OOM errors.",
      code: `const createPass = (mime, bytes) => (bytes > 5e6 || mime !== "application/pdf" ? "400 Rejected" : "200 Signed Put URL (60s)");\nconsole.log(createPass("application/pdf", 1200000), "|", createPass("application/x-msdownload", 500));`,
      out: "200 Signed Put URL (60s) | 400 Rejected",
      realUse: "scalable resume, certificate, and DocVault lab PDF uploads at ₹0 API proxy load",
      kw: ["createPass", "400 Rejected"],
      blueprint: [
        "1. Preflight Auth | Validate Size + MIME Type | API verifies auth before signing URL",
        "2. Short Exp Sign | 60-Second HMAC Put Policy | Pins exact bucket path + max bytes",
        "3. Direct PUT | Browser -> S3 / Cloudflare R2 | Zero app memory or bandwidth wasted",
        "4. Confirm Hook | Verify Blob Exists -> Commit | Saves clean metadata inside Postgres",
      ],
      bugCode: `// Issuing wildcard presigned URL without content-length limit:\nconst url = s3.getSignedUrl("putObject", { Bucket: "vault", Key: userFilename });`,
      bugQ: "What two security risks occur if you don't sanitize `Key` and sign `Content-Length` bounds?",
      bugFix: "Path traversal (`../../other-user.pdf`) and attackers uploading 50GB junk files on your cloud storage bill",
      bugWrongs: [
        "S3 rejects `Key` strings over 10 characters",
        "Signed PUT URLs decrypt client browsers",
      ],
      bugWhy: "Always generate server-controlled UUID keys (`uploads/${userId}/${uuid}.pdf`) and enforce strict size/MIME conditions.",
      flashQ: "Why use Presigned URLs instead of Next.js `/api/upload` multipart handlers?",
      flashA: "Next.js/serverless hosts cap request payloads (often 4.5MB) and charge compute time during slow client uploads.",
    },
  ],
  // Phase 9: Real-World LLD Case Studies
  [
    {
      name: "LLD: Collision-Safe URL Shortener",
      analogy:
        "Turning integer DB ID `1000000` into short Base62 string `'4c92'` gives billions of unique links with zero collision retries.",
      mistake:
        "Hashing URLs with random 4-letter codes without collision handling or custom alias validation (allowing `admin` or open redirects to `javascript:`).",
      code: `const alpha = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";\nconst toBase62 = (n) => { let s = ""; do { s = alpha[n % 62] + s; n = Math.floor(n / 62); } while (n > 0); return s; };\nconsole.log("ID 1000000 ->", toBase62(1000000));`,
      out: "ID 1000000 -> 4c92",
      realUse: "designing clean shareable recruiter/portfolio short links safely",
      kw: ["toBase62", "alpha"],
      blueprint: [
        "1. URL Guard | Enforce `https://` Only | Blocks `javascript:` XSS & SSRF targets",
        "2. Unique Counter | Sequence / Snowflake ID | Converts numeric ID -> 6–7 char Base62",
        "3. Fast Redirect | Redis Cache -> `302 Found` | `302` lets click analytics stay accurate",
        "4. Rate Shield | Limit Link Creation API | Prevents bot storage spam cleanly",
      ],
      bugCode: `app.get("/:code", async (req, res) => {\n  const target = await db.getUrl(req.params.code);\n  res.redirect(301, target); // Permanent browser cache!\n});`,
      bugQ: "Why might an interviewer question using HTTP `301 Moved Permanently` instead of `302 Found` for a tracked shortener?",
      bugFix: "Browsers cache `301` permanently and stop hitting your backend—breaking click analytics and target updates",
      bugWrongs: [
        "`301` only supports HTTP without TLS",
        "Base62 requires HTTP `301` to decode strings",
      ],
      bugWhy: "Use `302` when click analytics or destination edits matter; use `301` only when maximum CDN edge offloading outweighs tracking.",
      flashQ: "How many unique URLs can a 7-character Base62 string represent?",
      flashA: "`62^7 ≈ 3.5 trillion` unique short links—easily enough for years of global scale.",
    },
    {
      name: "LLD: EventPass Seat Hold & Checkout Lock",
      analogy:
        "Putting concert tickets in your cart puts a 10-minute timer sticker on Seat A12; if you don't pay cleanly before 10:00 ends, Seat A12 goes right back on sale automatically.",
      mistake:
        "Using background cron cleanup alone—letting buyers grab expired seats cleanly? No, letting carts hold seats forever or paying after expiry!",
      code: `const seat = { id: "A12", status: "HELD", heldBy: "u1", expiresAt: 1000 };\nconst canHold = (s, now) => s.status === "AVAILABLE" || (s.status === "HELD" && now > s.expiresAt);\nconsole.log("At 900:", canHold(seat, 900), "| At 1100 (Expired):", canHold(seat, 1100));`,
      out: "At 900: false | At 1100 (Expired): true",
      realUse: "building race-free Movie / Concert / Clinic appointment holds",
      kw: ["expiresAt", "canHold"],
      blueprint: [
        "1. Seat Schema | `status`, `held_by`, `expires_at` | Source of truth in Postgres",
        "2. Atomic Claim | `WHERE status='AVAILABLE' OR exp < NOW()` | Handles abandoned expired holds cleanly",
        "3. Pay Confirm | Verify `held_by = user AND exp >= NOW()` | Blocks paying for expired seat",
        "4. Fast Filter | Redis Bitmask / Set | Serves live seat map state cleanly",
      ],
      bugCode: `// Confirm booking without re-checking hold ownership & expiry:\nawait db.query("UPDATE seats SET status = 'BOOKED' WHERE id = $1", [seatId]);`,
      bugQ: "What double-booking bug happens if User A's hold expired while typing UPI PIN, User B held the seat, and User A's confirm runs?",
      bugFix: "User A overwrites Seat as BOOKED cleanly without verifying `held_by = 'userA' AND expires_at >= NOW()`",
      bugWrongs: [
        "SQL timestamps cannot compare `< NOW()` inside UPDATE",
        "Seat maps must reload browser windows every 5 seconds",
      ],
      bugWhy: "Include full ownership, status, and expiration assertions directly inside the atomic `UPDATE ... WHERE` confirmation clause.",
      flashQ: "Why check `expires_at < NOW()` inside SQL even if a cron job releases stale holds?",
      flashA: "Because crons have up to 60s delay; checking `expires_at` right inside the atomic SQL guard gives exact second-level accuracy.",
    },
    {
      name: "LLD: Coupon & Promo Budget Cap Engine",
      analogy:
        "If only the first 500 students get ₹200 off (`FIRST500`), don't read `500` in JS and increment later—deduct atomically right inside the counter!",
      mistake:
        "Checking `if (usedCount < 500)` in app code before saving orders—giving away 750 coupons cleanly during concurrent rushes.",
      code: `let remainingBudget = 2;\nconst claimCoupon = () => (remainingBudget > 0 ? (remainingBudget--, "Claimed") : "409 Exhausted");\nconsole.log(claimCoupon(), "|", claimCoupon(), "|", claimCoupon());`,
      out: "Claimed | Claimed | 409 Exhausted",
      realUse: "protecting flash promo budgets & college limited-seat coupon caps",
      kw: ["remainingBudget", "409 Exhausted"],
      blueprint: [
        "1. Coupon Rules | Min Cart, Expiry, Max Uses | Validated purely on server (never client price)",
        "2. Per-User Cap | `UNIQUE(coupon_id, user_id)` | Blocks claiming same promo twice cleanly",
        "3. Budget Guard | `SET used=used+1 WHERE used < max` | Atomic conditional counter in SQL",
        "4. Refund / Undo | Decrement Only Inside Tx | Clean ledger reversal on failed pay",
      ],
      bugCode: `const c = await db.getCoupon("FIRST500");\nif (c.used < c.limit) { await db.incrementUsed("FIRST500"); }`,
      bugQ: "When 50 users run this check simultaneously at `used = 499, limit = 500`, what happens?",
      bugFix: "All 50 read `499 < 500` and increment, exceeding the budget cap by 49 coupons (TOCTOU race)",
      bugWrongs: [
        "Async `if` statements lock database tables globally",
        "JSON numbers cap at 500",
      ],
      bugWhy: "Combine check + increment inside one atomic SQL `UPDATE coupons SET used = used + 1 WHERE code = $1 AND used < limit RETURNING *`.",
      flashQ: "What does TOCTOU stand for, and how did we fix it above?",
      flashA: "Time-Of-Check to Time-Of-Use race condition; fixed by collapsing check + update into one atomic conditional SQL/Redis operation.",
    },
    {
      name: "LLD: Thread-Safe LRU + TTL Cache Design",
      analogy:
        "A smart desk holding at most 3 books (`capacity = 3`), automatically moving any book you just opened to the front and tossing the dustiest unopened book off the back shelf when full.",
      mistake:
        "Implementing LRU with a flat array `indexOf` (O(N) eviction) instead of `Map`/Hash + Doubly Linked List (O(1) get + put).",
      code: `const lru = new Map();\nconst put = (k, v, cap = 2) => { if (lru.has(k)) lru.delete(k); lru.set(k, v); if (lru.size > cap) lru.delete(lru.keys().next().value); };\nput("a", 1); put("b", 2); put("c", 3);\nconsole.log("Keys after cap=2:", Array.from(lru.keys()).join(","));`,
      out: "Keys after cap=2: b,c",
      realUse: "writing O(1) bounded in-memory caches cleanly without memory leaks",
      kw: ["lru.keys()", "lru.delete"],
      blueprint: [
        "1. Hash Table | `key -> Node` Pointer | Instant O(1) presence & position lookup",
        "2. Linked Order | Head (MRU) <-> Tail (LRU) | Instant O(1) promote & tail eviction",
        "3. Hard Memory | Max `capacity` Guard | Guarantees process RAM never hits OOM",
        "4. TTL Envelope | `{ value, expiresAt }` | Lazy expiry check on `get(key)` cleanly",
      ],
      bugCode: `const memo = new Map();\nfunction cachedQuery(sql, run) { if (!memo.has(sql)) memo.set(sql, run()); return memo.get(sql); }`,
      bugQ: "What production failure eventually crashes this unbounded `memo` cache?",
      bugFix: "Unbounded growth without max capacity eviction or TTL eventually causes Out-Of-Memory (OOM) crash",
      bugWrongs: [
        "JavaScript `Map` auto-evicts keys after 100 entries",
        "Memory leaks only happen with arrays, never Maps",
      ],
      bugWhy: "Every production in-memory cache needs BOTH a bounded `maxEntries` (LRU eviction) and `expiresAt` TTL.",
      flashQ: "What is the time complexity of `get` and `put` in a proper HashMap + Doubly Linked List LRU cache?",
      flashA: "Strictly `O(1)` time for both `get` and `put`.",
    },
  ],
  // Phase 10: High-Scale HLD Blueprints
  [
    {
      name: "HLD: FinTrack UPI Wallet (Strong Consistency)",
      analogy:
        "Think of designing a digital bank: zero rounding errors (integer paise), unique idempotency checks, ascending lock order for transfers, and outbox receipts so money and messages never diverge.",
      mistake:
        "Designing payment HLD around eventual-consistency queues BEFORE committing the ACID ledger balance check.",
      code: `const transfer = (bal, amt) => (amt <= 0 ? 400 : bal < amt ? 409 : 200);\nconsole.log("Neg:", transfer(1000, -5), "| Over:", transfer(100, 500), "| Valid:", transfer(1000, 400));`,
      out: "Neg: 400 | Over: 409 | Valid: 200",
      realUse: "end-to-end FinTech system design interviews at PayTM, Razorpay, and PhonePe",
      kw: ["transfer", "409"],
      blueprint: [
        "1. API Gateway | Auth + Idempotency + Rate Cap | Rejects replays & invalid decimals first",
        "2. ACID Ledger | Double-Entry Int Paise Tx | Ascending lock order stops deadlocks",
        "3. Outbox Relay | Receipt Email + Analytics | Zero lost/phantom alerts on rollback",
        "4. Reconcile | Automated Bank Checksum Job | Flags settlement mismatch within seconds",
      ],
      bugCode: `// Deduction pipeline:\n// 1. Publish "PAYMENT_DONE" email\n// 2. Credit receiver in NoSQL\n// 3. Check sender balance >= amount at step 3!`,
      bugQ: "Why is this FinTech HLD flow backwards and vulnerable?",
      bugFix: "Balance validation and atomic deduction MUST run inside the first ACID transaction before emitting confirmations",
      bugWrongs: [
        "NoSQL increments decimals automatically",
        "Receivers must approve emails before ledger updates",
      ],
      bugWhy: "Always authorize & atomically debit sender inside the ACID core FIRST, then emit outbox events cleanly.",
      flashQ: "Why store `ledger_entries (tx_id, account_id, delta_paise)` alongside `accounts.balance`?",
      flashA: "Double-entry ledger entries provide a complete, immutable audit log explaining every single paise change for compliance and reconciliation.",
    },
    {
      name: "HLD: EventPass 50K RPS Ticket Launch",
      analogy:
        "When 50,000 concert fans click 'Buy' at 12:00 PM sharp, seat them politely in a numbered virtual waiting room and let steady batches enter the stadium checkout cleanly instead of crashing the gate.",
      mistake:
        "Sending 50,000 live checkout browsers directly onto PostgreSQL seat locks at once without queue throttling or caching.",
      code: `const queueCap = 500;\nconst admit = (pos) => (pos <= queueCap ? "Enter Checkout" : "Queue Token #" + pos);\nconsole.log(admit(120), "|", admit(42000));`,
      out: "Enter Checkout | Queue Token #42000",
      realUse: "architecting BookMyShow / District-scale live concert & exam portal surges",
      kw: ["admit", "Queue Token"],
      blueprint: [
        "1. Edge + Queue | CDN Static Map + Wait Room | Absorbs 50K RPS outside origin DB",
        "2. Metered Pass | Issue Signed Short Queue Token | Lets sustainable 500 RPS enter checkout",
        "3. Atomic Hold | 10-Min Redis/SQL Seat Lock | Guarantees 0 double-sold seats cleanly",
        "4. Auto Release | Lazy Expiry + Dead Hold Sweep | Recycles abandoned carts immediately",
      ],
      bugCode: `// Seat booking page runs SELECT COUNT(*) on 10M rows every 1 second per fan!`,
      bugQ: "What happens to Postgres CPU when 50,000 waiting fans poll uncached `SELECT COUNT(*)` queries every second?",
      bugFix: "50,000 full counts/sec instantly saturates DB CPU; serve cached edge/Redis seat availability instead",
      bugWrongs: [
        "`SELECT COUNT(*)` skips database locks on reads",
        "Browsers cache POST requests cleanly by default",
      ],
      bugWhy: "Static assets & live seat-map availability snapshots belong on CDN/Redis caches—never uncached Postgres queries.",
      flashQ: "Why use a Virtual Waiting Room in front of Ticket Checkout?",
      flashA: "It shapes a violent 50,000 RPS spike into a flat, predictable checkout rate your payment gateway and DB can handle cleanly.",
    },
    {
      name: "HLD: ShopFast Flash-Sale Checkout Architecture",
      analogy:
        "Serve product pictures & descriptions from CDN cache (reads = 99% of traffic), lock inventory atomically in SQL/Redis only when pressing 'Buy', and send order emails asynchronously.",
      mistake:
        "Treating browse traffic and checkout write traffic identically inside one un-cached monolithic loop.",
      code: `const flashBudget = { edgeReadCache: "98% traffic", atomicDbLock: "1.5% buy", asyncEmail: "outbox" };\nconsole.log("Flash Architecture:", flashBudget.edgeReadCache, "->", flashBudget.atomicDbLock);`,
      out: "Flash Architecture: 98% traffic -> 1.5% buy",
      realUse: "full-stack E-Commerce HLD walkthroughs in product company interviews",
      kw: ["flashBudget", "atomicDbLock"],
      blueprint: [
        "1. Read Shield | CDN + Redis + Read Replicas | Handles 98% storefront reads off primary",
        "2. Buy Guard | `stock >= qty` Atomic SQL/Lua | Eliminates overselling cleanly",
        "3. Idempotency | Client Key + Gateway Webhook | Safe against 3G retries & double pay",
        "4. Post-Order | Async Queue Emails + Analytics | Keeps checkout P99 below 200ms",
      ],
      bugCode: `// Monolithic /checkout calls:\n// DB read -> external GST API -> SMTP email -> PDF invoice -> DB update`,
      bugQ: "Why is calling external GST/SMTP/PDF synchronously before committing checkout flawed?",
      bugFix: "A slow email server blocks checkout, risks timeouts after payment, and drops inventory consistency",
      bugWrongs: [
        "PDF generation uses UDP multicast",
        "SMTP requires database write locks",
      ],
      bugWhy: "Keep checkout critical path minimal (Validate -> Atomic Lock -> Payment Intent -> Commit + Outbox) and move notifications async.",
      flashQ: "How should inventory be restored if a payment webhook returns `FAILED` 3 minutes later?",
      flashA: "Via an idempotent compensation transition (`RESERVED -> RELEASED`, `stock = stock + qty`) keyed cleanly by `order_id`.",
    },
    {
      name: "HLD: FleetOps Real-Time GPS & Alerting",
      analogy:
        "10,000 delivery scooters sending GPS every 5 seconds equals 2,000 location pings/sec: buffer fast writes in Redis/stream, store latest position in fast KV lookup, and archive trails in partitioned storage.",
      mistake:
        "Writing an unindexed SQL `UPDATE` + `HISTORY JOIN` on 1 giant table for 2,000 GPS pings every single second.",
      code: `const riders = 10000, intervalSec = 5;\nconsole.log("Write QPS:", riders / intervalSec, "| 1h records:", (riders / intervalSec) * 3600);`,
      out: "Write QPS: 2000 | 1h records: 7200000",
      realUse: "Swiggy/Zomato/Uber-style live location tracking HLD interviews",
      kw: ["Write QPS:", "intervalSec"],
      blueprint: [
        "1. Batch Ingest | Mobile Offline Sync + Sequence | Handles spotty cell dead-zones smoothly",
        "2. Hot Lookup | Redis GEO / Latest Map (`O(1)`) | Powers customer 'Rider 3 mins away' UI",
        "3. Cold Archive | Partitioned Append Log by Day | Fast cleanup without vacuum bloat",
        "4. SLA Stream | Anomaly Detector -> Ops P1 Alert | Flags frozen/stalled deliveries fast",
      ],
      bugCode: `// Every 5s mobile ping overwrites history AND runs full-table radius distance scan across all users`,
      bugQ: "What causes query latency to climb hourly in location systems lacking hot KV separation & geospatial indexing?",
      bugFix: "Unbounded location history rows bloat indexes and force full spatial scans instead of hot Redis GEO lookups",
      bugWrongs: [
        "Latitude/longitude floats double every hour",
        "SQL prohibits timestamps inside partition keys",
      ],
      bugWhy: "Separate the tiny 'current rider position' hot index (Redis GEO) from append-only daily partitioned trajectory logs.",
      flashQ: "Why use Redis GEO / Geohashing for 'Find nearest 5 delivery partners'?",
      flashA: "Geohashing encodes 2D coordinates into 1D prefix strings so nearby riders cluster together for instant range lookups.",
    },
  ],
];
