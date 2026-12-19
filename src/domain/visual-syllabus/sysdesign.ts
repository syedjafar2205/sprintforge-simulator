import type {
  PacketKind,
  SysDesignStep,
  SysDesignVisualLesson,
  SysNodeSpec,
  SysPacketSpec,
  TelemetryCardSpec,
  VisualTrack,
} from "./types";

const n = (
  id: string,
  x: number,
  y: number,
  label: string,
  sub: string,
  state: SysNodeSpec["state"],
  loadPill?: string
): SysNodeSpec => ({
  id,
  x,
  y,
  label,
  sub,
  state,
  ...(loadPill ? { loadPill } : {}),
});

const p = (
  fromId: string,
  toId: string,
  kind: PacketKind,
  label: string
): SysPacketSpec => ({
  fromId,
  toId,
  kind,
  label,
});

const t = (
  label: string,
  value: string,
  status: TelemetryCardSpec["status"] = "ok"
): TelemetryCardSpec => ({
  label,
  value,
  status,
});

const step = (data: SysDesignStep): SysDesignStep => data;

export const SYSDESIGN_VISUAL_TRACK: VisualTrack<SysDesignVisualLesson> = {
  id: "sysdesign",
  name: "System Design",
  tagline:
    "Live packet flows, millisecond telemetry, server load meters & whole-system architectures",
  color: "cyan",
  modules: [
    {
      moduleNumber: 1,
      title: "Foundations",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-00-what-is-system-design",
          moduleNumber: 1,
          title: "What Is System Design? Single Server vs Scaling to Millions",
          duration: "5 min",
          difficulty: "Beginner",
          goals: [
            "Understand why apps start on 1 simple server + 1 database before scaling out",
            "See the exact moment a single machine saturates CPU, RAM, or disk during a traffic spike",
            "Learn how Load Balancers, Caching, and Replicas grow capacity step-by-step",
          ],
          packetLegend: [
            { kind: "request", label: "User Request" },
            { kind: "response", label: "Fast Response" },
            { kind: "heavy", label: "Overloaded Server" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Day 1 Architecture: One Web Server + One Database",
              explanation:
                "Every startup like ShopFast begins simple: users connect over the internet to ONE application server talking to ONE database. At 100 users a day, this is cheap, fast, and easy to debug.",
              calloutTitle: "Good to know",
              callout:
                "Never start with 20 complex microservices on Day 1—one clean server handles thousands of early users easily.",
              whatChanged: [
                "+ Browser sends GET /products to single ShopFast server",
                "+ Server reads PostgreSQL and replies in 35ms",
              ],
              telemetry: [
                t("Users", "100 / min", "ok"),
                t("Server CPU", "12%", "ok"),
                t("Latency", "35 ms", "ok"),
                t("Servers", "1 Box", "ok"),
              ],
              nodes: [
                n("users", 14, 50, "100 Users", "Laptop & Phone", "active", "Normal"),
                n("srv", 50, 50, "App Server", "1 Machine", "active", "CPU 12%"),
                n("db", 86, 50, "Database", "Primary DB", "idle", "20% Load"),
              ],
              packets: [
                p("users", "srv", "request", "GET /products"),
                p("srv", "db", "request", "Fetch Items"),
                p("srv", "users", "response", "35ms JSON"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Traffic Spikes to 50,000 Users -> Single Server Overheats!",
              explanation:
                "During a FoodDash dinner rush or ShopFast flash sale, 50,000 people click at once. One server hits 100% CPU, queues pile up, and if that one machine crashes, the entire site goes dark (Single Point of Failure).",
              calloutTitle: "Watch out",
              callout:
                "Buying a bigger machine (Vertical Scaling) eventually hits hardware price ceilings and still leaves zero backup if it crashes.",
              whatChanged: [
                "~ Traffic jumps 500x -> single server CPU spikes to 99%",
                "! Requests time out after 4,200ms in waiting queue",
              ],
              telemetry: [
                t("Users", "50,000 / min", "bad"),
                t("Server CPU", "99% Saturated", "bad"),
                t("Latency", "4,200 ms", "bad"),
                t("Backup", "0 (SPOF)", "bad"),
              ],
              nodes: [
                n("users", 14, 50, "50k Users", "Flash Sale Rush", "hot", "Spike!"),
                n("srv", 50, 50, "App Server", "Queue Overflow", "hot", "CPU 99%"),
                n("db", 86, 50, "Database", "Too Many Conns", "hot", "94% Load"),
              ],
              packets: [
                p("users", "srv", "heavy", "50k Requests/min"),
                p("srv", "db", "heavy", "Slow Queries"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. System Design Fix: Load Balancer + Multiple Servers + Cache",
              explanation:
                "System Design is choosing the right building blocks as load grows: add a Load Balancer to spread traffic across 3+ servers, plus a fast Cache (Redis) for hot reads so the database stays calm.",
              calloutTitle: "Key idea",
              callout:
                "Scale only the real bottleneck: add stateless App Servers for CPU, a Cache for repeated reads, and DB Replicas when reads overwhelm storage.",
              whatChanged: [
                "+ Added Load Balancer routing across 3 App Servers",
                "+ Added Redis Cache serving 85% of product reads in 2ms",
              ],
              telemetry: [
                t("Users", "50,000 / min", "ok"),
                t("Server CPU", "34% Each", "ok"),
                t("Latency", "22 ms", "ok"),
                t("Uptime", "No SPOF ✓", "ok"),
              ],
              nodes: [
                n("users", 10, 50, "50k Users", "Flash Sale", "active", "Smooth"),
                n("lb", 36, 50, "Load Balancer", "Splits Traffic", "added", "Healthy"),
                n("srv", 64, 24, "3x App Servers", "Horizontal Scale", "active", "CPU 34%"),
                n("cache", 64, 78, "Redis Cache", "Hot Reads 2ms", "cached", "85% Hit"),
                n("db", 90, 50, "Primary DB", "Writes + Misses", "idle", "30% Load"),
              ],
              packets: [
                p("users", "lb", "request", "HTTPS Traffic"),
                p("lb", "srv", "request", "Even Split"),
                p("srv", "cache", "response", "2ms Cache Hit"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-01-how-request-travels",
          moduleNumber: 1,
          title: "How a Request Travels",
          duration: "6 min",
          difficulty: "Beginner",
          goals: [
            "Trace every hop from a student's browser click to PostgreSQL and back",
            "Separate one-time DNS + TCP/TLS setup cost from server query time",
            "Spot how an unindexed query turns a 44ms click into a 418ms stall",
          ],
          packetLegend: [
            { kind: "handshake", label: "DNS / TCP / TLS" },
            { kind: "request", label: "HTTPS / SQL Request" },
            { kind: "response", label: "JSON Payload" },
            { kind: "heavy", label: "Slow Table Scan" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Finding the Server Address (DNS Lookup)",
              explanation:
                "Before any screen data loads, your browser asks the internet's phonebook (DNS) for the server address behind roleloop.in.",
              calloutTitle: "Good to know",
              callout:
                "When a nearby DNS server already remembers the address (cached for 5 minutes), it replies in ~12ms instead of asking across the internet.",
              whatChanged: [
                "+ Browser sends UDP query to DNS Resolver",
                "~ IP 203.0.113.42 returned from edge cache",
              ],
              telemetry: [
                t("DNS", "12 ms", "ok"),
                t("Connect", "0 ms", "ok"),
                t("Server", "0 ms", "ok"),
                t("Total", "12 ms", "ok"),
              ],
              nodes: [
                n("browser", 12, 52, "Student Browser", "Laptop Client", "active", "Waiting"),
                n("dns", 42, 16, "DNS Resolver", "Edge Cache 5m", "cached", "12ms Hit"),
                n("api", 56, 78, "RoleLoop API", "Next.js Server", "idle", "CPU 4%"),
                n("db", 88, 50, "PostgreSQL", "Sprint DB", "idle", "Idle"),
              ],
              packets: [
                p("browser", "dns", "handshake", "DNS ? roleloop.in"),
                p("dns", "browser", "response", "A 203.0.113.42"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Locking the Connection Safely (TCP + HTTPS)",
              explanation:
                "Once the browser knows the server's address, it opens a secure lock (HTTPS / TLS 1.3) and asks the server for your sprint data.",
              calloutTitle: "Key idea",
              callout:
                "Modern browsers keep this encrypted tunnel open so your next clicks happen right away without locking again.",
              whatChanged: [
                "+ TCP SYN/ACK + TLS 1.3 key exchange (18 ms)",
                "+ GET /api/sprints/active sent over HTTPS",
              ],
              telemetry: [
                t("DNS", "12 ms", "ok"),
                t("Connect", "18 ms", "ok"),
                t("Server", "14 ms", "ok"),
                t("Total", "44 ms", "ok"),
              ],
              nodes: [
                n("browser", 12, 52, "Student Browser", "TLS Tunnel Ready", "active", "44ms"),
                n("dns", 42, 16, "DNS Resolver", "TTL 298s left", "idle", "Cached"),
                n("api", 56, 78, "RoleLoop API", "Auth + Router", "active", "CPU 19%"),
                n("db", 88, 50, "PostgreSQL", "Waiting for SQL", "idle", "Pool 2/20"),
              ],
              packets: [
                p("browser", "api", "handshake", "TLS 1.3 Handshake"),
                p("browser", "api", "request", "GET /api/sprints"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "3. Fast Database Shortcut vs Slow Row-by-Row Scan",
              explanation:
                "When PostgreSQL uses an index (like a book's index page), it finds rows in 9ms. Without an index during a 500-student rush, it scans every row and slows to 410ms.",
              calloutTitle: "Watch out",
              callout:
                "Internet cables are usually fast — slow database searches inside the server are what cause loading spinners.",
              whatChanged: [
                "+ SELECT * FROM stories WHERE sprint_id = $1",
                "~ Missing index pushes Server time 14ms -> 410ms",
              ],
              telemetry: [
                t("DNS", "0 ms (reused)", "ok"),
                t("Connect", "0 ms (reused)", "ok"),
                t("Network", "8 ms", "ok"),
                t("Server", "410 ms", "bad"),
                t("Total", "418 ms", "bad"),
              ],
              nodes: [
                n("browser", 12, 52, "Student Browser", "Spinner visible", "hot", "418ms"),
                n("dns", 42, 16, "DNS Resolver", "OS Cache", "idle", "0ms"),
                n("api", 56, 78, "RoleLoop API", "Blocked on DB", "hot", "CPU 62%"),
                n("db", 88, 50, "PostgreSQL", "Seq Scan 50k rows", "hot", "91% HOT"),
              ],
              packets: [
                p("api", "db", "heavy", "Seq Scan stories"),
                p("db", "api", "response", "410ms Rows"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-02-latency-throughput",
          moduleNumber: 1,
          title: "Latency & Throughput",
          duration: "7 min",
          difficulty: "Beginner",
          goals: [
            "Distinguish single-request Latency (ms) from system Throughput (RPS)",
            "See why p95 and p99 tail latency expose pain that averages hide",
            "Observe queuing delay spiking as server utilization crosses 80%",
          ],
          packetLegend: [
            { kind: "request", label: "Incoming Submission" },
            { kind: "response", label: "Fast Response" },
            { kind: "heavy", label: "Queued Wait" },
            { kind: "failed", label: "Timeout (>2s)" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Quiet Morning: Fast Responses & No Waiting Line",
              explanation:
                "Think of a coffee shop at 8 AM with 2 baristas and only 1 customer every second. Everyone gets served right away in 28ms with zero queue waiting.",
              calloutTitle: "Good to know",
              callout:
                "Latency is how fast ONE request finishes (like 28ms). Throughput is how many total requests finish per second (like 40/sec).",
              whatChanged: [
                "+ Baseline traffic: 40 RPS across 2 workers",
                "~ Queue depth stays at 0 requests",
              ],
              telemetry: [
                t("Users", "120", "ok"),
                t("RPS", "40 req/s", "ok"),
                t("Avg / p95", "18 / 28ms", "ok"),
                t("Errors", "0.0%", "ok"),
                t("Healthy", "2 / 2", "ok"),
              ],
              nodes: [
                n("clients", 15, 50, "Campus Cohort", "40 req/s", "active", "Steady"),
                n("queue", 48, 50, "Request Queue", "0 waiting", "idle", "0ms Wait"),
                n("worker", 82, 50, "API Workers", "2 Threads", "active", "CPU 22%"),
              ],
              packets: [
                p("clients", "queue", "request", "POST /run (40/s)"),
                p("queue", "worker", "response", "Immediate Dispatch"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Busy Rush: Averages Look Okay, Unlucky Users Wait Long",
              explanation:
                "During an exam rush (420 requests/sec), most simple pages still finish in 58ms, but heavy code runs pile up in the queue so 1 in 20 users waits 640ms. For example: if your API makes 20 sub-calls, almost every visitor feels that slow wait.",
              calloutTitle: "Key idea",
              callout:
                "Check slow requests (p95 / p99), not just the average—averages hide real user frustration during traffic spikes.",
              whatChanged: [
                "+ Traffic jumps 40 -> 420 RPS",
                "~ Average looks calm (58ms), p95 spikes to 640ms",
              ],
              telemetry: [
                t("Users", "1,850", "warn"),
                t("RPS", "420 req/s", "warn"),
                t("p50 / p95", "58 / 640ms", "bad"),
                t("Errors", "0.4%", "warn"),
                t("Healthy", "2 / 2", "ok"),
              ],
              nodes: [
                n("clients", 15, 50, "Campus Cohort", "420 req/s burst", "active", "Burst"),
                n("queue", 48, 50, "Request Queue", "64 queued", "hot", "Wait 580ms"),
                n("worker", 82, 50, "API Workers", "86% Saturated", "hot", "CPU 86%"),
              ],
              packets: [
                p("clients", "queue", "heavy", "420 req/s Burst"),
                p("queue", "worker", "request", "Queue Drain"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Overloaded Queue: Requests Back Up Until Timeouts",
              explanation:
                "When 550 users click every second but servers only finish 450, the waiting line grows nonstop until browsers give up after 2 seconds (HTTP 504 Timeout).",
              calloutTitle: "Watch out",
              callout:
                "Keep normal server usage under 65% so sudden exam or sale bursts are absorbed smoothly without timeouts.",
              whatChanged: [
                "~ Arrival rate 550 RPS > max drain 450 RPS",
                "- Unbounded queue triggers 11% HTTP 504 errors",
              ],
              telemetry: [
                t("Users", "2,400", "bad"),
                t("RPS", "550 req/s", "bad"),
                t("p95", "2,000+ ms", "bad"),
                t("Errors", "11.2%", "bad"),
                t("Healthy", "0 / 2", "bad"),
              ],
              nodes: [
                n("clients", 15, 50, "Campus Cohort", "Retrying!", "hot", "504 Errors"),
                n("queue", 48, 50, "Request Queue", "410 Overflow", "hot", "FULL"),
                n("worker", 82, 50, "API Workers", "100% Thrashed", "hot", "CPU 100%"),
              ],
              packets: [
                p("clients", "queue", "heavy", "550 req/s"),
                p("queue", "clients", "failed", "504 Timeout"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-03-napkin-math",
          moduleNumber: 1,
          title: "Napkin Math",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Convert Daily Active Users (DAU) into Average and Peak RPS in 15 seconds",
            "Estimate 5-year storage for text rows vs media uploads cleanly",
            "Size bandwidth and RAM caches using powers-of-ten approximations",
          ],
          packetLegend: [
            { kind: "request", label: "DAU -> RPS Estimate" },
            { kind: "response", label: "Storage Sizing" },
            { kind: "heavy", label: "Peak 3x Traffic" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Turn 100k Daily Students Into Average & Peak RPS",
              explanation:
                "Suppose 100,000 students open RoleLoop daily and make 20 API calls each = 2,000,000 requests/day. Dividing by ~100,000 seconds/day gives 20 avg RPS.",
              calloutTitle: "Good to know",
              callout:
                "1 day has 86,400 seconds—round to 100,000 (10^5) for mental math, then multiply average RPS by 3x–5x for exam peaks.",
              whatChanged: [
                "+ Daily requests: 100k DAU * 20 = 2M / day",
                "~ Avg RPS = 2M / 10^5 = 20 RPS (Peak ~100 RPS)",
              ],
              telemetry: [
                t("DAU", "100,000", "ok"),
                t("Avg RPS", "20 req/s", "ok"),
                t("Peak (5x)", "100 req/s", "ok"),
                t("Read:Write", "10 : 1", "ok"),
              ],
              nodes: [
                n("dau", 16, 50, "100k DAU", "20 calls/user", "active", "2M/day"),
                n("calc", 50, 50, "10^5 Sec/Day", "Avg 20 RPS", "added", "5x Peak"),
                n("peak", 84, 50, "100 Peak RPS", "1 App Server OK", "cached", "Fits 1 Box"),
              ],
              packets: [
                p("dau", "calc", "request", "2M req / 10^5 s"),
                p("calc", "peak", "heavy", "x5 Peak = 100 RPS"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Estimate Row Storage vs Media Bandwidth",
              explanation:
                "Each sprint submission JSON is ~2 KB. At 200k submissions/day, 200k * 2 KB = 400 MB/day (~150 GB/year)—tiny for PostgreSQL.",
              calloutTitle: "Key idea",
              callout:
                "Text records are megabytes; user-uploaded screen recordings (5 MB each) jump to terabytes and require object storage + CDN.",
              whatChanged: [
                "+ Text writes: 200k * 2 KB = 400 MB/day",
                "~ 5-year DB footprint: ~730 GB (fits 1 SSD)",
              ],
              telemetry: [
                t("Row Size", "2 KB", "ok"),
                t("Daily Text", "400 MB/day", "ok"),
                t("5-Yr Text", "730 GB", "ok"),
                t("Video 5MB", "1 TB/day", "warn"),
              ],
              nodes: [
                n("writes", 16, 50, "200k Writes/d", "2 KB payload", "active", "400 MB/d"),
                n("pg", 50, 26, "PostgreSQL SSD", "730 GB / 5 yrs", "cached", "Fits 1 DB"),
                n("s3", 50, 74, "Object Store", "5 MB Videos", "added", "1 TB/day"),
                n("cdn", 84, 74, "CDN Egress", "Offloads Origin", "active", "92% Hit"),
              ],
              packets: [
                p("writes", "pg", "response", "400 MB/day"),
                p("writes", "s3", "heavy", "1 TB/day Media"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Memory Bandwidth & Network Egress Limits",
              explanation:
                "100 RPS returning a 500 KB uncached bundle needs 50 MB/s (400 Mbps) constantly. Always check egress Mbps alongside CPU!",
              calloutTitle: "Watch out",
              callout:
                "A single 1 Gbps NIC caps out around ~120 MB/s—big payloads saturate network cards long before CPU reaches 50%.",
              whatChanged: [
                "~ 100 RPS * 500 KB = 50 MB/s (400 Mbps)",
                "+ Gzip + CDN cuts origin egress by 85%",
              ],
              telemetry: [
                t("Payload", "500 KB -> 75 KB", "ok"),
                t("Raw Egress", "400 Mbps", "warn"),
                t("Gzip Egress", "60 Mbps", "ok"),
                t("NIC Limit", "1,000 Mbps", "ok"),
              ],
              nodes: [
                n("api", 18, 50, "Origin Server", "1 Gbps NIC", "active", "400 Mbps"),
                n("gzip", 50, 50, "Gzip + CDN", "6.5x Smaller", "added", "75 KB"),
                n("users", 84, 50, "100k Students", "Fast Loads", "cached", "60 Mbps"),
              ],
              packets: [
                p("api", "gzip", "heavy", "500 KB raw"),
                p("gzip", "users", "response", "75 KB gzip"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 2,
      title: "Scaling",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-04-vertical-vs-horizontal",
          moduleNumber: 2,
          title: "Vertical vs Horizontal",
          duration: "7 min",
          difficulty: "Beginner",
          goals: [
            "Compare scaling UP (bigger CPU/RAM machine) vs scaling OUT (more boxes)",
            "See where vertical scaling hits hard hardware ceilings and single points of failure",
            "Identify when a single big box is actually simpler and faster than 5 small ones",
          ],
          packetLegend: [
            { kind: "request", label: "User Traffic" },
            { kind: "response", label: "Processed OK" },
            { kind: "failed", label: "Single-Box Crash" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Start Simple: One 4-vCPU Box Serves Early Cohorts",
              explanation:
                "For RoleLoop's first 500 students, one 4-vCPU / 8 GB VM runs smoothly with zero network hops between services.",
              calloutTitle: "Good to know",
              callout:
                "Don't over-engineer Day 1—in-memory function calls beat distributed RPC every time until one machine hits limits.",
              whatChanged: [
                "+ Single 4-vCPU node handles 150 RPS",
                "~ Simple deploy, 0 distributed complexity",
              ],
              telemetry: [
                t("Nodes", "1 x 4 vCPU", "ok"),
                t("RPS", "150 req/s", "ok"),
                t("p95", "22 ms", "ok"),
                t("SPOF Risk", "High", "warn"),
              ],
              nodes: [
                n("users", 18, 50, "500 Students", "150 RPS", "active", "Normal"),
                n("vm", 58, 50, "Single App VM", "4 vCPU · 8 GB", "active", "CPU 38%"),
              ],
              packets: [
                p("users", "vm", "request", "150 RPS"),
                p("vm", "users", "response", "22ms OK"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Vertical Scale (32-vCPU) Buys Time, Still Leaves 1 SPOF",
              explanation:
                "Upgrading to a 32-vCPU / 128 GB server requires zero code changes, yet costs surge exponentially and a single kernel panic kills 100% of users.",
              calloutTitle: "Watch out",
              callout:
                "Vertical scaling has a hard ceiling—and zero redundancy during OS reboots or hardware failures.",
              whatChanged: [
                "+ Upgraded VM: 4 vCPU -> 32 vCPU (reboot outage!)",
                "- Single Point of Failure remains 100% fatal",
              ],
              telemetry: [
                t("Nodes", "1 x 32 vCPU", "warn"),
                t("RPS", "1,400 req/s", "ok"),
                t("Cost", "8x Higher", "warn"),
                t("Availability", "0% on reboot", "bad"),
              ],
              nodes: [
                n("users", 18, 50, "5,000 Students", "1,400 RPS", "hot", "Blocked!"),
                n("vm", 58, 50, "Mega Box 32-vCPU", "Rebooting Kernel", "hot", "DOWN 100%"),
              ],
              packets: [
                p("users", "vm", "request", "1,400 RPS"),
                p("vm", "users", "failed", "502 Down"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Horizontal Scale Adds Commodity Nodes Behind a Router",
              explanation:
                "Splitting traffic across four 8-vCPU instances eliminates the single point of failure: if Node 2 crashes, Nodes 1, 3, and 4 absorb traffic seamlessly.",
              calloutTitle: "Key idea",
              callout:
                "Horizontal scaling lets you add or replace cheap servers on demand—and survive hardware failures automatically.",
              whatChanged: [
                "+ Added 4 stateless app nodes (8 vCPU each)",
                "+ Node failure only drops 25% capacity temporarily",
              ],
              telemetry: [
                t("Nodes", "4 x 8 vCPU", "ok"),
                t("RPS", "2,400 req/s", "ok"),
                t("p95", "24 ms", "ok"),
                t("Healthy", "3 / 4 OK", "ok"),
              ],
              nodes: [
                n("users", 14, 50, "8,000 Students", "2,400 RPS", "active", "Smooth"),
                n("lb", 42, 50, "Router / LB", "Distributes Load", "added", "2,400/s"),
                n("n1", 78, 24, "App Node 1", "8 vCPU", "active", "CPU 52%"),
                n("n2", 78, 50, "App Node 2", "Rebooting", "hot", "Drained"),
                n("n3", 78, 76, "App Node 3", "8 vCPU", "active", "CPU 54%"),
              ],
              packets: [
                p("users", "lb", "request", "2,400 RPS"),
                p("lb", "n1", "response", "Healthy"),
                p("lb", "n3", "response", "Healthy"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-05-load-balancing",
          moduleNumber: 2,
          title: "Load Balancing",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Compare Round Robin, Least Connections, and Weighted routing strategies",
            "Use active `/health` probes to pull crashing nodes out of rotation automatically",
            "Understand L4 (TCP packet) vs L7 (HTTP path/header) load balancing",
          ],
          packetLegend: [
            { kind: "request", label: "HTTP Request" },
            { kind: "health", label: "GET /health Probe" },
            { kind: "response", label: "200 OK" },
            { kind: "failed", label: "Unhealthy Node" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Round Robin Rotates Requests Evenly Across 3 Nodes",
              explanation:
                "With identical stateless RoleLoop servers, Round Robin cycles req #1 -> Node A, #2 -> Node B, #3 -> Node C.",
              calloutTitle: "Good to know",
              callout:
                "Round Robin works great when every request takes roughly the same CPU time (like reading JSON feeds).",
              whatChanged: [
                "+ L7 Load Balancer routes 1 -> A, 2 -> B, 3 -> C",
                "~ Even 33% CPU across all 3 healthy targets",
              ],
              telemetry: [
                t("Users", "900", "ok"),
                t("RPS", "600 req/s", "ok"),
                t("p95", "19 ms", "ok"),
                t("Errors", "0.0%", "ok"),
                t("Healthy", "3 / 3", "ok"),
              ],
              nodes: [
                n("client", 14, 50, "Clients", "600 RPS", "active", "TLS Term"),
                n("lb", 44, 50, "Nginx / ALB", "Round Robin L7", "added", "600/s"),
                n("a", 82, 22, "API Node A", "200 RPS", "active", "CPU 31%"),
                n("b", 82, 50, "API Node B", "200 RPS", "active", "CPU 32%"),
                n("c", 82, 78, "API Node C", "200 RPS", "active", "CPU 30%"),
              ],
              packets: [
                p("client", "lb", "request", "HTTPS /api"),
                p("lb", "a", "request", "#1"),
                p("lb", "b", "request", "#2"),
                p("lb", "c", "request", "#3"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Least Connections Protects Nodes Holding Slow WebSockets",
              explanation:
                "Some students hold slow code-grading streams open for 4s while others make 10ms reads. Least Connections steers new traffic to the node with fewest active sockets.",
              calloutTitle: "Key idea",
              callout:
                "When request durations vary widely, Round Robin can accidentally pile slow jobs onto one overloaded node.",
              whatChanged: [
                "~ Switched LB policy: Round Robin -> Least Connections",
                "+ Node A (14 busy streams) skipped in favor of Node C (2 open)",
              ],
              telemetry: [
                t("Policy", "Least Conn", "ok"),
                t("Node A Conn", "14 busy", "warn"),
                t("Node C Conn", "2 free", "ok"),
                t("p95", "26 ms", "ok"),
                t("Healthy", "3 / 3", "ok"),
              ],
              nodes: [
                n("client", 14, 50, "Clients", "Mixed Fast+Slow", "active", "600 RPS"),
                n("lb", 44, 50, "L7 Load Balancer", "Least Connections", "active", "Smart Route"),
                n("a", 82, 22, "API Node A", "14 slow streams", "hot", "14 Conn"),
                n("b", 82, 50, "API Node B", "6 active", "active", "6 Conn"),
                n("c", 82, 78, "API Node C", "2 active (Picked!)", "cached", "2 Conn"),
              ],
              packets: [
                p("client", "lb", "request", "New Request"),
                p("lb", "c", "response", "Route to C (2 conn)"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Health Probes Eject Dead Node B Within 5 Seconds",
              explanation:
                "The load balancer pings `GET /health` every 2 seconds. After 2 failed checks from Node B, traffic drains cleanly to A and C with near-zero user impact.",
              calloutTitle: "Watch out",
              callout:
                "Ensure `/health` checks DB pool connectivity—a process returning 200 OK while disconnected from PostgreSQL acts as a black hole!",
              whatChanged: [
                "~ Node B failed 2 consecutive /health checks",
                "- LB removed Node B from target pool automatically",
              ],
              telemetry: [
                t("RPS", "600 req/s", "ok"),
                t("p95", "29 ms", "ok"),
                t("Errors", "0.1% (brief)", "ok"),
                t("Healthy", "2 / 3", "warn"),
              ],
              nodes: [
                n("client", 14, 50, "Clients", "600 RPS", "active", "Protected"),
                n("lb", 44, 50, "L7 Load Balancer", "Health Probe 2s", "active", "2 Healthy"),
                n("a", 82, 24, "API Node A", "300 RPS", "active", "CPU 48%"),
                n("b", 82, 52, "API Node B", "OOM / Failed", "hot", "EJECTED"),
                n("c", 82, 78, "API Node C", "300 RPS", "active", "CPU 49%"),
              ],
              packets: [
                p("lb", "b", "health", "GET /health -> 500"),
                p("lb", "a", "request", "300 RPS"),
                p("lb", "c", "request", "300 RPS"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-06-stateless-services",
          moduleNumber: 2,
          title: "Stateless Services",
          duration: "7 min",
          difficulty: "Beginner",
          goals: [
            "Spot why in-memory sessions break horizontal scaling across multiple servers",
            "Externalize session & sprint state into shared Redis + PostgreSQL",
            "Replace sticky sessions with stateless JWT or shared session lookup",
          ],
          packetLegend: [
            { kind: "request", label: "Login / API Request" },
            { kind: "response", label: "Verified State" },
            { kind: "heavy", label: "Pinned Sticky Load" },
            { kind: "failed", label: "401 Lost Session!" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. In-Memory Session Map Breaks on the Second Request!",
              explanation:
                "Student Priya logs into Node A, which stores `session_42` in Node A's RAM. Her next click hits Node B—which has never heard of `session_42` and forces a 401 logout.",
              calloutTitle: "Watch out",
              callout:
                "Any local file upload, cron lock, or in-memory map turns a multi-server fleet into a roulette wheel.",
              whatChanged: [
                "~ Node A holds Priya's session in local RAM",
                "- Node B misses local RAM -> HTTP 401 Logout",
              ],
              telemetry: [
                t("Nodes", "2", "ok"),
                t("Session Store", "Local RAM", "bad"),
                t("401 Rate", "50%", "bad"),
                t("Healthy", "Broken UX", "bad"),
              ],
              nodes: [
                n("user", 14, 50, "Priya's Browser", "Cookie: sid=42", "hot", "401 Error!"),
                n("lb", 42, 50, "Load Balancer", "Round Robin", "active", "Routes to B"),
                n("a", 80, 28, "Node A", "RAM: {sid_42}", "idle", "Has State"),
                n("b", 80, 72, "Node B", "RAM: {} empty", "hot", "401 Unknown"),
              ],
              packets: [
                p("user", "lb", "request", "GET /sprint (sid=42)"),
                p("lb", "b", "request", "Forward to Node B"),
                p("b", "user", "failed", "401 Unauthorized"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Sticky Sessions Work Temporarily—Until Autoscaling Runs",
              explanation:
                "Sticky cookies pin Priya to Node A, masking the bug—until Node A deploys or crashes and logs out 50% of active students simultaneously.",
              calloutTitle: "Good to know",
              callout:
                "Sticky sessions also break load balancing when one cohort of heavy users pins to a single hot instance.",
              whatChanged: [
                "+ Sticky cookie pins Priya -> Node A",
                "~ Fragile: deploy/restart wipes all pinned sessions",
              ],
              telemetry: [
                t("Sticky Cookie", "Enabled", "warn"),
                t("Node A Load", "78% Skewed", "warn"),
                t("Deploy Impact", "Drops 50%", "bad"),
                t("Autoscaling", "Blocked", "warn"),
              ],
              nodes: [
                n("user", 14, 50, "Priya's Browser", "Pinned to Node A", "active", "Fragile"),
                n("lb", 42, 50, "Load Balancer", "Cookie Affinity", "active", "Skewed"),
                n("a", 80, 28, "Node A", "78% Pinned Users", "hot", "CPU 78%"),
                n("b", 80, 72, "Node B", "Mostly Idle", "idle", "CPU 12%"),
              ],
              packets: [
                p("user", "lb", "request", "Pinned Cookie"),
                p("lb", "a", "heavy", "Always Node A"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Shared Redis / Signed JWT Makes Every Node Interchangeable",
              explanation:
                "Moving session state to Redis (or verifying signed stateless JWTs) lets ANY node serve ANY user identically—so rolling deploys drop 0 users.",
              calloutTitle: "Key idea",
              callout:
                "Stateless compute + stateful data tier is the golden rule of cloud autoscaling.",
              whatChanged: [
                "+ Shared Redis cluster stores active sessions (1ms lookup)",
                "+ Nodes A, B, C now 100% stateless & replaceable",
              ],
              telemetry: [
                t("Auth Latency", "1.2 ms", "ok"),
                t("401 Rate", "0.0%", "ok"),
                t("Deploy Drops", "0 users", "ok"),
                t("Healthy", "3 / 3 OK", "ok"),
              ],
              nodes: [
                n("user", 14, 50, "Priya's Browser", "Bearer JWT / sid", "cached", "200 OK"),
                n("a", 46, 28, "Stateless Node A", "No Local State", "active", "CPU 30%"),
                n("b", 46, 72, "Stateless Node B", "No Local State", "active", "CPU 31%"),
                n("redis", 84, 50, "Shared Redis", "Session + Role Cache", "added", "1.2ms Hit"),
              ],
              packets: [
                p("user", "b", "request", "GET /sprint"),
                p("b", "redis", "request", "GET sess:42"),
                p("redis", "b", "response", "Priya OK"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-07-caching",
          moduleNumber: 2,
          title: "Caching",
          duration: "9 min",
          difficulty: "Beginner",
          goals: [
            "Compare Cache-Aside (Lazy) vs Write-Through vs Write-Behind patterns",
            "Pick eviction rules (LRU) and TTL expiration cleanly",
            "Prevent Cache Stampede when a viral key expires under heavy concurrency",
          ],
          packetLegend: [
            { kind: "request", label: "Cache Check" },
            { kind: "response", label: "Cache HIT (2ms)" },
            { kind: "miss", label: "Cache MISS -> DB" },
            { kind: "heavy", label: "Stampede Burst" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Cold Cache: 3,000 Students Hammer PostgreSQL Directly",
              explanation:
                "During placement kickoff, 3,000 students fetch the identical sprint catalog simultaneously. Without caching, PostgreSQL hits 94% CPU answering the exact same query.",
              calloutTitle: "Good to know",
              callout:
                "Cache-Aside checks Redis first; only misses fall through to PostgreSQL.",
              whatChanged: [
                "~ All 3,000 reads hit PostgreSQL disk/buffer",
                "~ DB latency climbs to 190ms under 94% CPU",
              ],
              telemetry: [
                t("Cache Hit", "0%", "bad"),
                t("RPS", "3,000 req/s", "warn"),
                t("p95", "190 ms", "bad"),
                t("DB CPU", "94% HOT", "bad"),
              ],
              nodes: [
                n("clients", 14, 50, "3,000 Students", "Catalog Load", "active", "3k RPS"),
                n("api", 42, 50, "API Fleet", "Cache Empty", "active", "CPU 35%"),
                n("redis", 62, 24, "Redis RAM", "0 Keys (Cold)", "idle", "0% Hit"),
                n("db", 84, 65, "PostgreSQL", "Same Query x3000", "hot", "94% HOT"),
              ],
              packets: [
                p("clients", "api", "request", "GET /catalog"),
                p("api", "db", "miss", "3,000x SQL Read"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Cache-Aside + 60s TTL Cuts DB Load by 98%",
              explanation:
                "Request #1 misses Redis, fetches from PostgreSQL, and runs `SETEX catalog:top 60 json`. The next 2,999 reads return from RAM in ~2ms!",
              calloutTitle: "Key idea",
              callout:
                "Combine TTL expiration with explicit `DEL` invalidation on admin edits so stale data never lingers long.",
              whatChanged: [
                "+ Redis caches catalog:top with 60s TTL",
                "- DB CPU drops 94% -> 8%",
                "~ Read p95 drops 190ms -> 6ms",
              ],
              telemetry: [
                t("Cache Hit", "99.4%", "ok"),
                t("Redis p95", "2 ms", "ok"),
                t("Total p95", "6 ms", "ok"),
                t("DB CPU", "8%", "ok"),
              ],
              nodes: [
                n("clients", 14, 50, "3,000 Students", "Instant Load", "cached", "6ms p95"),
                n("api", 42, 50, "API Fleet", "Reads Redis First", "active", "CPU 24%"),
                n("redis", 66, 26, "Redis RAM", "LRU · TTL 60s", "cached", "99.4% Hit"),
                n("db", 84, 72, "PostgreSQL", "1 query / min", "idle", "CPU 8%"),
              ],
              packets: [
                p("api", "redis", "request", "GET catalog:top"),
                p("redis", "api", "response", "HIT 2ms ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Hot Key Expiration Causes a Cache Stampede",
              explanation:
                "At 12:00:00, `catalog:top` expires. 800 concurrent requests miss in the same 5ms window and stampede PostgreSQL unless gated by single-flight locking + TTL jitter.",
              calloutTitle: "Watch out",
              callout:
                "Use randomized TTL jitter (55–70s) plus a single-flight mutex so only ONE worker recomputes the expired key.",
              whatChanged: [
                "~ Hot key expired at exact 60s boundary",
                "+ Single-flight lock lets only 1 refill query hit DB",
              ],
              telemetry: [
                t("Miss Storm", "1 Refill / 800", "ok"),
                t("Lock Wait", "14 ms", "ok"),
                t("DB CPU", "19%", "ok"),
                t("Stampede", "Blocked ✓", "ok"),
              ],
              nodes: [
                n("clients", 14, 50, "800 Concurrent", "Expiry Tick", "active", "Wait 14ms"),
                n("api", 44, 50, "Single-Flight", "1 Mutex Winner", "added", "Coalesced"),
                n("redis", 70, 26, "Redis RAM", "TTL + Jitter", "cached", "Refilled"),
                n("db", 84, 72, "PostgreSQL", "Only 1 Query ✓", "active", "CPU 19%"),
              ],
              packets: [
                p("clients", "api", "heavy", "800x Miss"),
                p("api", "db", "miss", "1 Single-Flight SQL"),
                p("db", "redis", "response", "Warm Key"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-08-content-delivery",
          moduleNumber: 2,
          title: "Content Delivery",
          duration: "7 min",
          difficulty: "Beginner",
          goals: [
            "Cache static JS bundles, images, and videos at Edge PoPs near students",
            "Use content-hashed filenames (`app.9a3f.js`) for safe infinite caching",
            "Compare Pull CDN vs Push CDN and cache-control headers",
          ],
          packetLegend: [
            { kind: "request", label: "Asset Request" },
            { kind: "response", label: "Edge Hit (14ms)" },
            { kind: "miss", label: "Origin Pull" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Students in Bengaluru Fetch Static Assets from Virginia Origin",
              explanation:
                "Every 2 MB JS bundle and walkthrough screenshot travels 14,000 km round-trip across undersea cables, taking 280ms per file.",
              calloutTitle: "Good to know",
              callout:
                "Speed of light in fiber limits long-distance RTT to ~150–250ms—no amount of server CPU can beat physics!",
              whatChanged: [
                "~ 14,000 km round-trip to origin datacenter",
                "~ Static bundle load takes 280ms + saturates origin NIC",
              ],
              telemetry: [
                t("Distance", "14,000 km", "bad"),
                t("Edge Hit", "0%", "bad"),
                t("Asset RTT", "280 ms", "bad"),
                t("Origin Egress", "100%", "warn"),
              ],
              nodes: [
                n("blr", 15, 50, "Bengaluru Student", "Fetching 2 MB JS", "hot", "280ms"),
                n("edge", 48, 50, "No CDN Yet", "Direct Pass-Thru", "idle", "0% Hit"),
                n("origin", 84, 50, "US-East Origin", "Serving Static Files", "hot", "Heavy Egress"),
              ],
              packets: [
                p("blr", "origin", "request", "GET /app.js (14,000km)"),
                p("origin", "blr", "response", "280ms Transfer"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Edge PoP Serves Cached Assets 20x Closer in 14ms",
              explanation:
                "On the first visit in a region, the Mumbai/Bengaluru CDN PoP pulls `app.9a3f.js` once and caches it locally with `Cache-Control: public, max-age=31536000, immutable`.",
              calloutTitle: "Key idea",
              callout:
                "Content-hashed filenames let browsers and CDNs cache assets for 1 year while shipping new releases instantly via a new hash.",
              whatChanged: [
                "+ CDN PoP added 25km from campus",
                "+ Immutable Cache-Control on hashed JS/CSS",
                "- Latency drops 280ms -> 14ms",
              ],
              telemetry: [
                t("Edge Distance", "25 km", "ok"),
                t("Edge Hit", "96%", "ok"),
                t("Asset RTT", "14 ms", "ok"),
                t("Origin Load", "-96%", "ok"),
              ],
              nodes: [
                n("blr", 15, 50, "Bengaluru Student", "Instant Load", "cached", "14ms"),
                n("edge", 48, 50, "Edge PoP (BLR)", "Hashed Bundles", "added", "96% Hit"),
                n("origin", 84, 50, "US-East Origin", "Only API + Misses", "idle", "4% Egress"),
              ],
              packets: [
                p("blr", "edge", "request", "GET /app.9a3f.js"),
                p("edge", "blr", "response", "Edge HIT 14ms ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Cache Private HTML or Unhashed URLs Long-Term",
              explanation:
                "Caching `index.html` for 1 year traps users on deleted JS hashes (`404 ChunkLoadError`), and caching private `/api/me` at the CDN leaks one user's data to another!",
              calloutTitle: "Watch out",
              callout:
                "Set `Cache-Control: no-store` on authenticated API responses and `max-age=0, must-revalidate` on HTML entrypoints.",
              whatChanged: [
                "+ /api/* & HTML marked private / no-store",
                "~ Hashed /_next/static/* stays immutable 1 yr",
              ],
              telemetry: [
                t("HTML Policy", "must-revalidate", "ok"),
                t("Static Policy", "immutable 1y", "ok"),
                t("API Policy", "no-store", "ok"),
                t("Data Leak", "0%", "ok"),
              ],
              nodes: [
                n("blr", 15, 50, "Student Browser", "Safe Separation", "active", "Clean"),
                n("edge", 48, 28, "CDN Edge PoP", "Caches /static/* only", "cached", "Bypass /api"),
                n("origin", 84, 68, "Origin API", "Auth /api/me private", "active", "no-store"),
              ],
              packets: [
                p("blr", "edge", "response", "/static -> Edge Hit"),
                p("blr", "origin", "request", "/api/me -> Origin"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 3,
      title: "Data & Storage",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-09-sql-vs-nosql",
          moduleNumber: 3,
          title: "SQL vs NoSQL",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Pick SQL (PostgreSQL) when relational joins and ACID transactions matter",
            "Pick NoSQL (Key-Value / Document / Wide-Column) for flexible schemas & massive write scale",
            "Combine both cleanly using polyglot persistence without duplicating source of truth",
          ],
          packetLegend: [
            { kind: "request", label: "Query / Write" },
            { kind: "response", label: "Result Rows" },
            { kind: "heavy", label: "Cross-Table Join" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Relational Sprint Data Demands Foreign Keys & ACID",
              explanation:
                "RoleLoop stores Users, Cohorts, Sprints, and Payments where orphaned records or partial wallet updates are unacceptable. PostgreSQL enforces constraints at write time.",
              calloutTitle: "Good to know",
              callout:
                "Start with PostgreSQL unless a proven bottleneck demands specialized storage—SQL handles 90% of apps effortlessly.",
              whatChanged: [
                "+ Normalized tables: users -> memberships -> sprints",
                "~ Foreign keys guarantee referential integrity",
              ],
              telemetry: [
                t("Consistency", "ACID Strict", "ok"),
                t("Schema", "Enforced SQL", "ok"),
                t("Join Cost", "4 ms", "ok"),
                t("Write TPS", "1,800/s", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "Billing + Sprint API", "Transactional", "active", "1.8k TPS"),
                n("pg", 55, 50, "PostgreSQL", "FK + ACID Locks", "cached", "4ms Join"),
                n("ledger", 85, 50, "Audit Ledger", "Zero Orphans", "active", "Consistent"),
              ],
              packets: [
                p("api", "pg", "request", "BEGIN + INSERT"),
                p("pg", "ledger", "response", "COMMIT ✓"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. High-Volume Telemetry Logs Overflow Rigid Relational Tables",
              explanation:
                "Every student keystroke and IDE test-run emits semi-structured telemetry JSON at 40,000 events/sec—forcing heavy index updates on relational B-Trees.",
              calloutTitle: "Watch out",
              callout:
                "Streaming raw clickstream blobs into transactional SQL tables bloats WAL logs and slows down user checkout queries.",
              whatChanged: [
                "~ 40,000 raw IDE events/sec hit primary SQL",
                "- Index maintenance pushes billing p95 to 310ms",
              ],
              telemetry: [
                t("Event Writes", "40k / sec", "bad"),
                t("SQL WAL Load", "93% HOT", "bad"),
                t("Checkout p95", "310 ms", "bad"),
                t("Schema Fit", "Variable JSON", "warn"),
              ],
              nodes: [
                n("ide", 15, 50, "IDE Telemetry", "40k events/s", "hot", "Variable JSON"),
                n("pg", 52, 50, "Primary PostgreSQL", "WAL Saturated!", "hot", "93% HOT"),
                n("pay", 85, 50, "Checkout Flow", "Starved by Logs", "hot", "310ms p95"),
              ],
              packets: [
                p("ide", "pg", "heavy", "40k/s JSON Blobs"),
                p("pay", "pg", "request", "Slow Checkout"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Polyglot Split: PostgreSQL for Core, Document/Wide-Column for Logs",
              explanation:
                "Keep Orders, Cohorts, and Users in PostgreSQL while routing 40k/s append-only IDE telemetry into DynamoDB/Cassandra partitioned by `studentId + day`.",
              calloutTitle: "Key idea",
              callout:
                "Match storage engine to access pattern: relational integrity -> SQL; append-heavy key/partition lookups -> NoSQL.",
              whatChanged: [
                "+ Added DynamoDB/Cassandra for 40k/s telemetry writes",
                "- Checkout SQL p95 restored 310ms -> 6ms",
              ],
              telemetry: [
                t("SQL p95", "6 ms", "ok"),
                t("NoSQL Writes", "40k / sec", "ok"),
                t("SQL Load", "18%", "ok"),
                t("Healthy", "2 / 2 Stores", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "RoleLoop Router", "Splits by Domain", "active", "Clean"),
                n("pg", 55, 26, "PostgreSQL", "Users & Billing", "cached", "6ms p95"),
                n("nosql", 55, 74, "NoSQL Store", "Partitioned Events", "added", "40k/s OK"),
                n("dash", 86, 74, "Analytics View", "Fast Partition Read", "active", "11ms"),
              ],
              packets: [
                p("api", "pg", "response", "ACID Orders"),
                p("api", "nosql", "request", "PutItem Batch"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-10-indexes",
          moduleNumber: 3,
          title: "Indexes",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Visualize how B-Tree indexes turn O(N) table scans into O(log N) seeks",
            "Order composite index columns cleanly using leftmost-prefix rules",
            "Balance faster SELECT reads against write amplification on INSERT/UPDATE",
          ],
          packetLegend: [
            { kind: "request", label: "Query Lookup" },
            { kind: "heavy", label: "Full Seq Scan" },
            { kind: "response", label: "B-Tree Seek (3 hops)" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Unindexed Filter Scans 2 Million Submission Rows",
              explanation:
                "Searching `WHERE user_id = 'u-42' AND status = 'passed'` without an index forces PostgreSQL to inspect all 2M heap pages sequentially.",
              calloutTitle: "Watch out",
              callout:
                "A missing index looks invisible with 50 test rows in dev—and explodes in production at 2M rows.",
              whatChanged: [
                "~ Sequential Scan reads 2,000,000 heap rows",
                "~ Query latency jumps to 620ms per request",
              ],
              telemetry: [
                t("Rows Scanned", "2,000,000", "bad"),
                t("Index Hops", "None (Seq)", "bad"),
                t("Query Time", "620 ms", "bad"),
                t("Disk IOPS", "92%", "bad"),
              ],
              nodes: [
                n("api", 15, 50, "Progress API", "WHERE user_id=?", "active", "Waiting"),
                n("planner", 46, 50, "Query Planner", "No Index Found", "hot", "Seq Scan"),
                n("heap", 83, 50, "2M Heap Pages", "Scanning All Rows", "hot", "620ms I/O"),
              ],
              packets: [
                p("api", "planner", "request", "SELECT submissions"),
                p("planner", "heap", "heavy", "Scan 2M Rows"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Composite B-Tree (user_id, status) Seeks in 3 Hops",
              explanation:
                "Adding `CREATE INDEX idx_sub_user_status ON submissions(user_id, status)` builds a shallow 3-level sorted B-Tree that pinpoints Maya's 14 rows in 1.4ms.",
              calloutTitle: "Key idea",
              callout:
                "Put equality columns first (`user_id = ?`) and range columns (`created_at > ?`) after them in composite indexes.",
              whatChanged: [
                "+ Added B-Tree index (user_id, status)",
                "- Rows read: 2,000,000 -> 14",
                "- Latency drops 620ms -> 1.4ms",
              ],
              telemetry: [
                t("Rows Read", "14 rows", "ok"),
                t("B-Tree Depth", "3 hops", "ok"),
                t("Query Time", "1.4 ms", "ok"),
                t("Disk IOPS", "6%", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "Progress API", "Fast Read", "cached", "1.4ms"),
                n("btree", 50, 30, "B-Tree Index", "3-Level Sorted Keys", "added", "3 Hops"),
                n("heap", 84, 68, "Heap Table", "Fetch 14 Matching", "active", "6% IOPS"),
              ],
              packets: [
                p("api", "btree", "request", "Seek (u-42, passed)"),
                p("btree", "heap", "response", "14 Row Pointers"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Over-Indexing Slows Every INSERT and UPDATE",
              explanation:
                "Adding 12 speculative indexes on a write-heavy table forces PostgreSQL to update all 12 B-Trees on every single submission, cutting write throughput in half.",
              calloutTitle: "Good to know",
              callout:
                "Use covering indexes (`INCLUDE`) sparingly and drop unused indexes spotted in `pg_stat_user_indexes`.",
              whatChanged: [
                "~ 12 indexes updated synchronously per INSERT",
                "- Write TPS drops 4,000 -> 1,400/s",
              ],
              telemetry: [
                t("Read p95", "1.5 ms", "ok"),
                t("Index Count", "12 (Too Many)", "warn"),
                t("Write TPS", "1,400 / s", "warn"),
                t("Storage Bloat", "+180%", "warn"),
              ],
              nodes: [
                n("writer", 15, 50, "Submit Worker", "INSERT row", "active", "Slowed"),
                n("wal", 48, 50, "Storage Engine", "Updates 12 B-Trees", "hot", "Write Amp"),
                n("trees", 84, 50, "12 Index Trees", "Extra Page Splits", "hot", "+180% Disk"),
              ],
              packets: [
                p("writer", "wal", "request", "INSERT 1 row"),
                p("wal", "trees", "heavy", "12x B-Tree Updates"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-11-storage-engines",
          moduleNumber: 3,
          title: "Storage Engines",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "Compare B-Tree (in-place page updates) vs LSM-Tree (append log + SSTables)",
            "Trace how Write-Ahead Logs (WAL) guarantee crash recovery without random disk writes",
            "Understand why compaction causes periodic tail latency spikes on LSM stores",
          ],
          packetLegend: [
            { kind: "request", label: "Write Operation" },
            { kind: "response", label: "MemTable / Page Flush" },
            { kind: "heavy", label: "Compaction / Random I/O" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. WAL + Buffer Pool Protects Crash Safety Before Disk Flush",
              explanation:
                "Every write first appends sequentially to the Write-Ahead Log (WAL) and updates an in-memory page or MemTable—returning ACK in sub-milliseconds.",
              calloutTitle: "Good to know",
              callout:
                "Sequential appends are orders of magnitude faster than updating scattered 8 KB B-Tree pages directly on disk.",
              whatChanged: [
                "+ Sequential WAL append ensures durability",
                "+ Dirty page buffered in RAM for batched flush",
              ],
              telemetry: [
                t("WAL Append", "0.3 ms", "ok"),
                t("Durability", "fsync Safe", "ok"),
                t("Write p95", "1.1 ms", "ok"),
                t("Crash Loss", "0 rows", "ok"),
              ],
              nodes: [
                n("client", 15, 50, "App Write", "PUT /metric", "active", "1.1ms"),
                n("wal", 50, 26, "Append WAL", "Sequential Disk Log", "added", "0.3ms"),
                n("mem", 50, 74, "RAM Buffer/MemTable", "Fast In-Memory", "cached", "0.1ms"),
                n("disk", 84, 50, "SSD Pages", "Async Checkpoint", "idle", "Batched"),
              ],
              packets: [
                p("client", "wal", "request", "1. Append WAL"),
                p("client", "mem", "response", "2. Update RAM ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. B-Tree (Reads) vs LSM-Tree (High-Speed Writes)",
              explanation:
                "PostgreSQL's B-Tree mutates fixed 8 KB pages in place (great for fast predictable reads); RocksDB/Cassandra's LSM-Tree flushes immutable sorted SSTables sequentially (great for 10x write bursts).",
              calloutTitle: "Key idea",
              callout:
                "LSM reads may check MemTable + several SSTable levels unless Bloom Filters rule out missing keys in RAM.",
              whatChanged: [
                "~ B-Tree: 1 index seek per read, random page writes",
                "+ LSM-Tree: sequential SSTable writes + Bloom Filter reads",
              ],
              telemetry: [
                t("B-Tree Read", "1.2 ms", "ok"),
                t("LSM Write", "0.4 ms", "ok"),
                t("Bloom Filter", "99% Skip", "ok"),
                t("Engine Match", "Workload Fit", "ok"),
              ],
              nodes: [
                n("router", 15, 50, "Workload Choice", "Read vs Write Heavy", "active", "Compare"),
                n("btree", 55, 26, "B-Tree Engine", "In-Place 8KB Pages", "cached", "Predictable Read"),
                n("lsm", 55, 74, "LSM + MemTable", "Immutable SSTables", "added", "10x Write Speed"),
                n("bloom", 85, 74, "Bloom Filters", "Skip Empty Files", "active", "RAM Check"),
              ],
              packets: [
                p("router", "btree", "response", "Point Read 1.2ms"),
                p("router", "lsm", "request", "Stream Write 0.4ms"),
                p("lsm", "bloom", "response", "Skip 99% SSTables"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Background Compaction Spikes Tail Latency",
              explanation:
                "LSM-Trees periodically merge overlapping SSTables to reclaim deleted space. Without I/O rate limits, compaction steals SSD bandwidth and spikes p99 latency.",
              calloutTitle: "Watch out",
              callout:
                "Leave 30% SSD headroom and throttle compaction IOPS so user reads don't stall behind background merges.",
              whatChanged: [
                "~ Level-2 SSTable compaction merges 40 GB",
                "~ p99 read latency briefly climbs 3ms -> 48ms",
              ],
              telemetry: [
                t("SSTables", "Merging L1->L2", "warn"),
                t("SSD Bandwidth", "82% Busy", "warn"),
                t("p50 Read", "2 ms", "ok"),
                t("p99 Read", "48 ms", "warn"),
              ],
              nodes: [
                n("reads", 15, 50, "Live Reads", "Competing for SSD", "active", "48ms p99"),
                n("lsm", 50, 50, "Compactor Thread", "Merging Tombstones", "hot", "82% I/O"),
                n("ssd", 84, 50, "NVMe Disk", "Throttle Needed", "hot", "Busy"),
              ],
              packets: [
                p("lsm", "ssd", "heavy", "Compact 40 GB"),
                p("reads", "ssd", "request", "Delayed Read"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-12-replication",
          moduleNumber: 3,
          title: "Replication",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Scale read-heavy workloads cleanly with Primary + Read Replicas",
            "Observe asynchronous replication lag causing read-your-own-writes bugs",
            "Compare synchronous vs asynchronous vs semi-sync replication tradeoffs",
          ],
          packetLegend: [
            { kind: "request", label: "Write / Read" },
            { kind: "response", label: "WAL Stream" },
            { kind: "heavy", label: "Delayed WAL Stream" },
            { kind: "miss", label: "Stale Replica Read" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Route Writes to Primary, Scale Reads Across Replicas",
              explanation:
                "RoleLoop sees 15 dashboard reads for every 1 sprint update. One Primary handles all INSERT/UPDATE writes while two Read Replicas absorb 93% of SELECT traffic.",
              calloutTitle: "Good to know",
              callout:
                "Primary streams committed WAL records continuously to replicas to keep copies warm for reads and disaster recovery.",
              whatChanged: [
                "+ Added 2 Read Replicas streaming WAL from Primary",
                "- Primary DB CPU drops 88% -> 21%",
              ],
              telemetry: [
                t("Write TPS", "400 / s", "ok"),
                t("Read QPS", "6,000 / s", "ok"),
                t("Repl Lag", "15 ms", "ok"),
                t("Primary CPU", "21%", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "RoleLoop API", "R/W Split Pool", "active", "6.4k QPS"),
                n("pri", 52, 26, "Primary DB", "All Writes Only", "active", "CPU 21%"),
                n("rep1", 84, 34, "Read Replica 1", "3,000 SELECT/s", "cached", "Lag 15ms"),
                n("rep2", 84, 72, "Read Replica 2", "3,000 SELECT/s", "cached", "Lag 18ms"),
              ],
              packets: [
                p("api", "pri", "request", "UPDATE task"),
                p("pri", "rep1", "response", "WAL Stream"),
                p("api", "rep2", "request", "SELECT board"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Replication Lag Breaks 'Read Your Own Writes'",
              explanation:
                "Aarav submits his PR link to Primary, immediately redirects to the sprint page, and queries Replica 2—before the 250ms WAL lag arrives. His PR appears vanished!",
              calloutTitle: "Watch out",
              callout:
                "Async replication improves speed and availability, but readers can temporarily see old snapshots.",
              whatChanged: [
                "~ Network spike raises WAL lag 15ms -> 250ms",
                "- User redirect reads stale Replica 2 -> missing row!",
              ],
              telemetry: [
                t("Repl Lag", "250 ms", "bad"),
                t("Stale Reads", "Visible Bug", "bad"),
                t("Primary Status", "Committed ✓", "ok"),
                t("UX Impact", "Confusing", "bad"),
              ],
              nodes: [
                n("aarav", 15, 50, "Aarav Browser", "Saved -> Reloads", "hot", "Missing PR!"),
                n("pri", 54, 24, "Primary DB", "Has Row #99 ✓", "active", "Committed"),
                n("rep2", 84, 72, "Read Replica 2", "Lagging 250ms", "hot", "Row #99 Absent"),
              ],
              packets: [
                p("pri", "rep2", "heavy", "WAL Delayed 250ms"),
                p("rep2", "aarav", "miss", "Stale Empty List"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "3. Fix: Pin User's Own Reads to Primary for 2 Seconds (or LSN)",
              explanation:
                "After Aarav writes, store a `read_primary_until = now + 2s` cookie (or compare WAL LSN) so his own follow-up reads hit Primary while everyone else reads replicas.",
              calloutTitle: "Key idea",
              callout:
                "Routing only the author's immediate post-write reads to Primary gives instant consistency without paying synchronous quorum latency on every click.",
              whatChanged: [
                "+ Added 2s read-your-writes cookie -> Primary",
                "~ 98% of global reads stay fast on Read Replicas",
              ],
              telemetry: [
                t("Author Reads", "100% Fresh", "ok"),
                t("Replica Offload", "98%", "ok"),
                t("p95 Latency", "14 ms", "ok"),
                t("Healthy", "3 / 3 Nodes", "ok"),
              ],
              nodes: [
                n("aarav", 15, 50, "Aarav (Author)", "LSN Token Set", "cached", "Fresh ✓"),
                n("pri", 54, 24, "Primary DB", "Serves Author 2s", "active", "Fresh Row"),
                n("rep2", 84, 72, "Read Replica 2", "Serves Rest 98%", "cached", "Lag 18ms"),
              ],
              packets: [
                p("aarav", "pri", "response", "Read-Own-Write ✓"),
                p("pri", "rep2", "response", "WAL Synced"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-13-sharding",
          moduleNumber: 3,
          title: "Sharding",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "Partition massive tables horizontally when a single Primary hits write/disk limits",
            "Choose a shard key that balances writes and keeps queries single-shard",
            "Avoid hot shards and expensive cross-shard fan-out joins",
          ],
          packetLegend: [
            { kind: "request", label: "Shard Route" },
            { kind: "response", label: "Single-Shard Fast" },
            { kind: "heavy", label: "Hot Shard / Fan-Out" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Single Primary Write Bottleneck at 12 TB & 25k Writes/s",
              explanation:
                "Read replicas cannot scale writes—every INSERT still lands on one Primary disk and WAL. At 12 TB and 25k TPS, vertical upgrades run out.",
              calloutTitle: "Good to know",
              callout:
                "Always exhaust indexes, caching, read replicas, and archiving before sharding—sharding adds serious operational weight.",
              whatChanged: [
                "~ Single Primary saturated at 25,000 writes/sec",
                "- Index size exceeds RAM, causing random disk stalls",
              ],
              telemetry: [
                t("DB Size", "12 TB", "bad"),
                t("Write TPS", "25k / sec", "bad"),
                t("RAM Hit", "48%", "bad"),
                t("Write p95", "185 ms", "bad"),
              ],
              nodes: [
                n("api", 15, 50, "API Fleet", "25k Writes/sec", "active", "Blocked"),
                n("single", 62, 50, "1 Mega Primary", "12 TB · Full I/O", "hot", "97% HOT"),
              ],
              packets: [
                p("api", "single", "heavy", "25k Writes/sec"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Shard Horizontally by tenant_id / user_id Across 4 Nodes",
              explanation:
                "Routing `hash(institution_id) % 4` splits data into four independent 3 TB primaries—each holding hot indexes comfortably in RAM.",
              calloutTitle: "Key idea",
              callout:
                "Every query containing `institution_id` hits exactly 1 shard in 3ms with zero cross-node locks.",
              whatChanged: [
                "+ Split into 4 independent write shards (3 TB each)",
                "- Per-shard write load drops 4x -> 6.2k TPS",
                "- Write p95 drops 185ms -> 4ms",
              ],
              telemetry: [
                t("Shards", "4 x 3 TB", "ok"),
                t("Per-Shard TPS", "6.2k / s", "ok"),
                t("RAM Hit", "98%", "ok"),
                t("Write p95", "4 ms", "ok"),
              ],
              nodes: [
                n("router", 18, 50, "Shard Router", "hash(inst_id) % 4", "added", "O(1) Route"),
                n("s0", 78, 22, "Shard 0", "3 TB · 6.2k TPS", "cached", "CPU 28%"),
                n("s1", 78, 42, "Shard 1", "3 TB · 6.2k TPS", "cached", "CPU 29%"),
                n("s2", 78, 62, "Shard 2", "3 TB · 6.2k TPS", "cached", "CPU 27%"),
                n("s3", 78, 82, "Shard 3", "3 TB · 6.2k TPS", "cached", "CPU 28%"),
              ],
              packets: [
                p("router", "s1", "response", "inst_104 -> Shard 1"),
                p("router", "s3", "request", "inst_882 -> Shard 3"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Mega-Tenant Hot Shard & Cross-Shard Joins",
              explanation:
                "If one university has 40% of all students, `hash(institution_id)` melts Shard 1 while Shards 0/2/3 sit idle. Meanwhile `ORDER BY score` without shard key fans out to all 4 shards!",
              calloutTitle: "Watch out",
              callout:
                "Pick high-cardinality keys (`user_id` or composite `inst_id:bucket`) and pre-aggregate global leaderboards outside shards.",
              whatChanged: [
                "~ Mega-campus traffic pins 40% load onto Shard 1",
                "+ Sub-sharding or composite key rebalances writes evenly",
              ],
              telemetry: [
                t("Shard 1 Load", "89% Skewed", "bad"),
                t("Fan-Out Query", "4x Shards", "warn"),
                t("Fix", "Compound Key", "ok"),
                t("Balance", "Restored", "ok"),
              ],
              nodes: [
                n("router", 18, 50, "Shard Router", "Skew Detected", "active", "Hot Key!"),
                n("s0", 78, 26, "Shard 0", "12% Load", "idle", "CPU 12%"),
                n("s1", 78, 52, "Shard 1 (Hot!)", "40% Campus Burst", "hot", "89% HOT"),
                n("s2", 78, 78, "Shard 2", "14% Load", "idle", "CPU 14%"),
              ],
              packets: [
                p("router", "s1", "heavy", "Mega-Campus Skew"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-14-consistent-hashing",
          moduleNumber: 3,
          title: "Consistent Hashing",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "See why naive `hash(k) % N` triggers a catastrophic cache miss storm on resize",
            "Place nodes and keys on a 0..2^32 hash ring to move only ~1/N keys",
            "Use virtual nodes (vnodes) so small clusters balance load evenly",
          ],
          packetLegend: [
            { kind: "request", label: "Key Lookup" },
            { kind: "response", label: "Ring Hit" },
            { kind: "miss", label: "Remapped Key" },
            { kind: "heavy", label: "Cache Stampede" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Naive `hash(key) % 3 -> % 4` Invalidates 75% of Cache Keys!",
              explanation:
                "When you add a 4th Redis node to a 3-node cluster using `% N`, almost every key changes bucket (`% 3` != `% 4`), flooding PostgreSQL with cache misses.",
              calloutTitle: "Watch out",
              callout:
                "Modulo hashing works only when the server count never changes—useless for elastic clusters.",
              whatChanged: [
                "+ Added Cache Node 4 (N: 3 -> 4)",
                "- 75% of cached keys map to wrong server immediately",
              ],
              telemetry: [
                t("Cache Hit", "25% (Drop!)", "bad"),
                t("Keys Moved", "75%", "bad"),
                t("DB Misses", "45k / sec", "bad"),
                t("Ring Mode", "Modulo % N", "bad"),
              ],
              nodes: [
                n("api", 15, 50, "API Router", "hash(k) % 4", "hot", "75% Miss!"),
                n("c1", 55, 22, "Redis 1", "Lost Keys", "hot", "Misses"),
                n("c2", 55, 50, "Redis 2", "Lost Keys", "hot", "Misses"),
                n("c4", 55, 78, "Redis 4 (New)", "Empty Cold", "added", "0% Hit"),
                n("db", 86, 50, "PostgreSQL", "Slammed!", "hot", "96% HOT"),
              ],
              packets: [
                p("api", "c4", "miss", "Key Moved -> Miss"),
                p("api", "db", "heavy", "Stampede!"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Hash Ring Moves Only Keys Between New Node and Predecessor",
              explanation:
                "Mapping both servers and keys onto a circular `0..2^32` hash ring lets each key walk clockwise to the next node. Adding Node 4 moves only its slice (~25%)!",
              calloutTitle: "Key idea",
              callout:
                "Consistent hashing bounds key movement to ~K/N instead of ~K*(N-1)/N during scale-out or node failure.",
              whatChanged: [
                "+ Switched to 0..2^32 Consistent Hash Ring",
                "- Keys invalidated on scale-out: 75% -> 25%",
              ],
              telemetry: [
                t("Cache Hit", "75% -> 99%", "ok"),
                t("Keys Moved", "25% (~1/N)", "ok"),
                t("DB Load", "22%", "ok"),
                t("Ring Mode", "Consistent", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "Ring Lookup", "Clockwise Walk", "active", "O(log N)"),
                n("n1", 52, 22, "Node A @ 90°", "Keeps Own Keys", "cached", "33% -> 25%"),
                n("n4", 82, 42, "Node D @ 160°", "Takes 90°..160°", "added", "Only 1 Slice"),
                n("n2", 52, 78, "Node B @ 270°", "Untouched ✓", "cached", "100% Warm"),
              ],
              packets: [
                p("api", "n2", "response", "Untouched Hit ✓"),
                p("api", "n4", "request", "Only Slice Moved"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Virtual Nodes Smooth Skew Across Hardware Capacities",
              explanation:
                "With only 3 physical nodes on a ring, random hashing can give one box 55% of keys. Assigning 100 virtual tokens (`A#1..A#100`) per server evens variance under 3%!",
              calloutTitle: "Good to know",
              callout:
                "You can give a 64 GB node 200 vnodes and a 32 GB node 100 vnodes to balance load proportionally.",
              whatChanged: [
                "+ 100 Virtual Nodes per physical cache instance",
                "~ Key distribution variance drops 25% -> <3%",
              ],
              telemetry: [
                t("VNodes / Box", "100", "ok"),
                t("Load Skew", "< 3%", "ok"),
                t("Cache Hit", "99.1%", "ok"),
                t("Healthy", "4 / 4 Nodes", "ok"),
              ],
              nodes: [
                n("ring", 18, 50, "VNode Ring Map", "400 Ring Tokens", "cached", "<3% Skew"),
                n("a", 78, 22, "Redis A (100 vn)", "25.1% Keys", "active", "Balanced"),
                n("b", 78, 42, "Redis B (100 vn)", "24.8% Keys", "active", "Balanced"),
                n("c", 78, 62, "Redis C (100 vn)", "25.2% Keys", "active", "Balanced"),
                n("d", 78, 82, "Redis D (100 vn)", "24.9% Keys", "active", "Balanced"),
              ],
              packets: [
                p("ring", "a", "response", "25%"),
                p("ring", "c", "response", "25%"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-15-unique-ids",
          moduleNumber: 3,
          title: "Unique IDs at Scale",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Compare Auto-Increment INT, UUIDv4, ULID, and Time-Ordered 64-Bit IDs",
            "See why random UUIDv4 hurts B-Tree insert locality and cache hit rates",
            "Generate time-sortable, collision-free 64-bit IDs across distributed workers",
          ],
          packetLegend: [
            { kind: "request", label: "Generate ID" },
            { kind: "response", label: "Sorted ID Write" },
            { kind: "heavy", label: "Random Page Split" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Single DB Auto-Increment Fails Multi-Shard; UUIDv4 Fragments B-Trees",
              explanation:
                "Auto-increment requires one central counter (SPOF across shards). Random UUIDv4 solves collisions—but inserts into random B-Tree leaves, thrashing SSD pages!",
              calloutTitle: "Watch out",
              callout:
                "Random 128-bit UUIDv4 keys destroy InnoDB/PostgreSQL page cache locality once tables exceed RAM.",
              whatChanged: [
                "~ Auto-increment leaks total user count & blocks multi-writer",
                "- Random UUIDv4 triggers random B-Tree page splits",
              ],
              telemetry: [
                t("ID Type", "UUIDv4 (Random)", "warn"),
                t("Page Splits", "High", "bad"),
                t("Index Cache", "42% Hit", "bad"),
                t("Sort Order", "None", "warn"),
              ],
              nodes: [
                n("w1", 16, 30, "Worker East", "uuid4() random", "active", "No Coord"),
                n("w2", 16, 70, "Worker West", "uuid4() random", "active", "No Coord"),
                n("btree", 72, 50, "B-Tree Index", "Random Leaf Jumps", "hot", "42% Cache"),
              ],
              packets: [
                p("w1", "btree", "heavy", "Insert 0xf9a2..."),
                p("w2", "btree", "heavy", "Insert 0x11bc..."),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Time-Ordered 64-Bit ID: Sorted Writes Without Central Lock",
              explanation:
                "Each worker packs `[1b sign | 41b timestamp ms | 10b workerId | 12b sequence]` locally—generating 4,096 unique sortable IDs per millisecond with zero network calls!",
              calloutTitle: "Key idea",
              callout:
                "Putting timestamp in the high bits keeps new inserts appending cleanly to the rightmost B-Tree leaf.",
              whatChanged: [
                "+ Switched to Time-Ordered 64-bit Epoch ID (or ULID/UUIDv7)",
                "+ Sequential B-Tree appends restore 99% buffer hit",
              ],
              telemetry: [
                t("ID Size", "64 bits", "ok"),
                t("Rate / Node", "4,096 / ms", "ok"),
                t("Network Hops", "0 (Local)", "ok"),
                t("B-Tree Cache", "99% Hit", "ok"),
              ],
              nodes: [
                n("w1", 16, 30, "Worker #07", "41b ms | id=7 | seq", "added", "4M IDs/s"),
                n("w2", 16, 70, "Worker #12", "41b ms | id=12 | seq", "added", "4M IDs/s"),
                n("btree", 74, 50, "Rightmost Leaf", "Monotonic Append", "cached", "99% Hit"),
              ],
              packets: [
                p("w1", "btree", "response", "Append Sorted ✓"),
                p("w2", "btree", "response", "Append Sorted ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: NTP Clock Drift Can Duplicate or Stall Sequences",
              explanation:
                "If an OS clock jumps backward by 5ms via NTP, a naive Epoch64 generator could re-emit an older timestamp! Guard against backward drift before signing IDs.",
              calloutTitle: "Good to know",
              callout:
                "If `now < last_ms`, wait out tiny (<5ms) drifts or refuse/shift to a backup worker ID—never silently emit duplicates.",
              whatChanged: [
                "~ NTP stepped clock backward by -4ms",
                "+ Clock-drift guard pauses 4ms before minting",
              ],
              telemetry: [
                t("Clock Drift", "-4 ms Guarded", "warn"),
                t("Duplicates", "0", "ok"),
                t("Fallback", "Wait / Fail Fast", "ok"),
                t("Healthy", "Safe ✓", "ok"),
              ],
              nodes: [
                n("ntp", 18, 50, "OS NTP Clock", "Stepped -4ms", "hot", "Drift Alert"),
                n("guard", 52, 50, "Epoch64 Guard", "now < last_ms!", "active", "Wait 4ms"),
                n("out", 84, 50, "Unique ID Stream", "Zero Collisions", "cached", "Safe ✓"),
              ],
              packets: [
                p("ntp", "guard", "heavy", "Clock -4ms"),
                p("guard", "out", "response", "Monotonic ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-16-cap-consistency",
          moduleNumber: 3,
          title: "CAP & Consistency",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "Understand why Partition Tolerance (P) is mandatory in real networks",
            "Compare CP (reject writes on split) vs AP (accept writes, reconcile later)",
            "Choose Strong vs Eventual Consistency per product feature (Wallet vs Likes)",
          ],
          packetLegend: [
            { kind: "request", label: "Client Write" },
            { kind: "response", label: "Synced ACK" },
            { kind: "failed", label: "Partition / 503 Reject" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Healthy Network: Both Consistency and Availability Hold",
              explanation:
                "When datacenter links between Mumbai and Singapore are healthy, every write replicates before returning—giving users both C and A simultaneously.",
              calloutTitle: "Good to know",
              callout:
                "CAP only forces a choice between Consistency and Availability WHEN a network Partition occurs (PACELC extends this to normal latency tradeoffs too!).",
              whatChanged: [
                "+ Cross-region link healthy (28ms RTT)",
                "~ Both Consistency & Availability satisfied",
              ],
              telemetry: [
                t("Link Status", "Connected", "ok"),
                t("Consistency", "Strong", "ok"),
                t("Availability", "100%", "ok"),
                t("Write RTT", "28 ms", "ok"),
              ],
              nodes: [
                n("user", 15, 50, "Client Write", "Update Balance", "active", "28ms"),
                n("n1", 52, 26, "Node Mumbai", "Leader", "cached", "Synced"),
                n("n2", 52, 74, "Node Singapore", "Follower", "cached", "Synced"),
              ],
              packets: [
                p("user", "n1", "request", "Write $50"),
                p("n1", "n2", "response", "Replicate OK"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Undersea Fiber Cut Splits Cluster: Pick CP or AP!",
              explanation:
                "Now Mumbai and Singapore cannot talk. A CP bank ledger refuses writes on the isolated minority (503 Unavailable) so two users don't double-spend; an AP social feed accepts writes on both sides.",
              calloutTitle: "Key idea",
              callout:
                "Pick CP for payments, inventory, and locks; pick AP for likes, view counts, and shopping carts with conflict merge.",
              whatChanged: [
                "- Network Partition severs Mumbai <-> Singapore",
                "~ CP rejects minority writes; AP stays writable (diverges)",
              ],
              telemetry: [
                t("Partition", "ACTIVE CUT", "bad"),
                t("CP Minority", "503 Rejected", "warn"),
                t("AP Sides", "Both Writable", "ok"),
                t("Divergence", "AP Needs Merge", "warn"),
              ],
              nodes: [
                n("cp", 18, 28, "CP Wallet Node", "No Quorum -> 503", "hot", "Safe, Down"),
                n("ap", 18, 72, "AP Feed Node", "Accepts Writes", "active", "Up, Stale"),
                n("cut", 52, 50, "Fiber Partition", "Packets Dropped", "hot", "SPLIT!"),
                n("sg", 84, 50, "Singapore Peer", "Unreachable", "hot", "Isolated"),
              ],
              packets: [
                p("cp", "cut", "failed", "503 Protect Balance"),
                p("ap", "sg", "failed", "Writes Diverge"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "3. Link Heals: AP Resolves Conflicts via LWW or CRDTs",
              explanation:
                "Once connectivity returns, AP nodes reconcile divergent writes using Last-Write-Wins timestamps, vector clocks, or conflict-free CRDT counters.",
              calloutTitle: "Watch out",
              callout:
                "Last-Write-Wins silently discards concurrent edits if clocks skew—use CRDTs or domain merge rules for collaborative docs or carts.",
              whatChanged: [
                "+ Partition healed, anti-entropy sync runs",
                "+ CRDT counters sum increments cleanly with 0 lost votes",
              ],
              telemetry: [
                t("Partition", "Healed ✓", "ok"),
                t("Merge Mode", "CRDT Counter", "ok"),
                t("Lost Writes", "0", "ok"),
                t("Healthy", "2 / 2 Synced", "ok"),
              ],
              nodes: [
                n("n1", 22, 50, "Mumbai (+4 likes)", "CRDT: {M:4, S:0}", "active", "Merging"),
                n("sync", 52, 50, "Anti-Entropy Sync", "Max per Node", "added", "{M:4, S:3}"),
                n("n2", 82, 50, "Singapore (+3 likes)", "CRDT: {M:4, S:3}", "cached", "Total = 7 ✓"),
              ],
              packets: [
                p("n1", "sync", "response", "Gossip {M:4}"),
                p("n2", "sync", "response", "Gossip {S:3}"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-17-consensus-leaders",
          moduleNumber: 3,
          title: "Consensus & Leaders",
          duration: "10 min",
          difficulty: "Advanced",
          goals: [
            "Trace Raft leader election using randomized timeouts and majority quorums",
            "Prevent split-brain dual leaders using term numbers and quorum writes",
            "Understand why consensus runs best on 3 or 5 odd-numbered nodes",
          ],
          packetLegend: [
            { kind: "health", label: "Heartbeat / Vote" },
            { kind: "request", label: "Log Append" },
            { kind: "response", label: "Quorum Commit" },
            { kind: "failed", label: "Stale Term Rejected" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Term 1: Leader Sends Heartbeats & Replicates Logs to Quorum",
              explanation:
                "In a 5-node Raft cluster (`etcd` / `ZooKeeper`), Leader A sends heartbeats every 50ms. A write commits as soon as 3 of 5 nodes (majority quorum) append it.",
              calloutTitle: "Good to know",
              callout:
                "Odd cluster sizes (3 or 5) give maximum fault tolerance per node: 5 nodes survive 2 crashes, whereas 4 nodes only survive 1!",
              whatChanged: [
                "+ Node A elected Leader in Term 1",
                "~ Writes commit at 3/5 quorum (survives 2 node losses)",
              ],
              telemetry: [
                t("Cluster", "5 Nodes", "ok"),
                t("Quorum", "3 / 5", "ok"),
                t("Term", "Term 1", "ok"),
                t("Heartbeat", "50 ms", "ok"),
              ],
              nodes: [
                n("a", 20, 50, "Node A (Leader)", "Term 1 · Primary", "cached", "Healthy"),
                n("b", 55, 22, "Follower B", "Log idx 104", "active", "Ack ✓"),
                n("c", 55, 50, "Follower C", "Log idx 104", "active", "Ack ✓"),
                n("d", 55, 78, "Follower D", "Log idx 103", "idle", "Catching Up"),
                n("e", 84, 50, "Follower E", "Log idx 104", "active", "Ack ✓"),
              ],
              packets: [
                p("a", "b", "request", "AppendEntries #104"),
                p("a", "c", "health", "Heartbeat T1"),
                p("b", "a", "response", "Quorum 3/5 ✓"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Leader Crashes -> Randomized Election Timeout Prevents Ties",
              explanation:
                "When Leader A goes silent for 200ms, Follower B's randomized timer (e.g., 180ms vs C's 290ms) fires first. B increments to Term 2 and requests votes.",
              calloutTitle: "Key idea",
              callout:
                "Randomized election timeouts stop all followers from becoming candidates simultaneously and splitting the vote forever.",
              whatChanged: [
                "- Leader A crashed (missed heartbeats)",
                "+ Node B promotes to Candidate for Term 2",
              ],
              telemetry: [
                t("Old Leader", "DEAD", "bad"),
                t("Candidate", "Node B (T2)", "warn"),
                t("Votes", "3 / 5 Needed", "warn"),
                t("Failover", "~220 ms", "ok"),
              ],
              nodes: [
                n("a", 20, 50, "Node A (Down)", "Crashed", "hot", "OFFLINE"),
                n("b", 55, 22, "Candidate B", "Term 2 · Timeout 180ms", "added", "3 Votes ✓"),
                n("c", 55, 50, "Follower C", "Votes Yes (T2)", "active", "Voted B"),
                n("d", 55, 78, "Follower D", "Votes Yes (T2)", "active", "Voted B"),
              ],
              packets: [
                p("b", "c", "health", "RequestVote Term 2"),
                p("c", "b", "response", "VoteGranted ✓"),
                p("d", "b", "response", "VoteGranted ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Stale Zombie Leader Rejected by Higher Term Number",
              explanation:
                "If old Leader A wakes up from a GC pause still thinking it's in Term 1, any follower seeing `Term 1 < Term 2` rejects it immediately—stopping split-brain writes!",
              calloutTitle: "Watch out",
              callout:
                "Increasing turn numbers (fencing tokens) must also be checked by storage layers so old disconnected leaders never overwrite newer data.",
              whatChanged: [
                "~ Zombie Leader A sends stale Term 1 packet",
                "+ Quorum rejects Term 1 and steps A down to Follower",
              ],
              telemetry: [
                t("Active Leader", "Node B (T2)", "ok"),
                t("Zombie Node A", "Stepped Down", "ok"),
                t("Split-Brain", "Blocked ✓", "ok"),
                t("Healthy", "4 / 5 Ready", "ok"),
              ],
              nodes: [
                n("a", 20, 50, "Node A (Zombie)", "Stale Term 1", "hot", "Demoted!"),
                n("b", 56, 30, "Leader B (Term 2)", "Valid Quorum", "cached", "Leader ✓"),
                n("c", 56, 70, "Follower C", "Knows Term 2", "active", "Rejects T1"),
              ],
              packets: [
                p("a", "c", "failed", "Stale Term 1 Rejected"),
                p("b", "c", "response", "Term 2 Commit ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-18-transactions-isolation",
          moduleNumber: 3,
          title: "Transactions & Isolation",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "Trace All-or-Nothing saves (ACID) and clean snapshot views so readers never see half-finished edits",
            "Fix lost updates & double-booking under heavy clicks using `SELECT FOR UPDATE` or version checks",
            "Choose between Read Committed, Repeatable Read, and Serializable isolation levels safely",
          ],
          packetLegend: [
            { kind: "request", label: "Tx A / B Query" },
            { kind: "response", label: "MVCC / Lock Granted" },
            { kind: "failed", label: "Serialization Conflict" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Read-Modify-Write Race Oversells Last Mentor Seat!",
              explanation:
                "Only 1 seat remains in a cohort. Both Aarav and Priya read `seats_left = 1` at the exact same millisecond under Read Committed—and both run `seats_left = seats_left - 1`, driving it to -1 and double-booking the seat!",
              calloutTitle: "Watch out",
              callout:
                "Fetching a value into app memory, checking `if (seats > 0)`, and writing back is NEVER safe without a row lock or conditional UPDATE.",
              whatChanged: [
                "~ Tx A and Tx B both read seats_left = 1",
                "- Both commit -> 2 students booked into 1 seat!",
              ],
              telemetry: [
                t("Isolation", "Read Committed", "warn"),
                t("Seats Left", "1 -> Double Book!", "bad"),
                t("Locking", "None", "bad"),
                t("Integrity", "Broken", "bad"),
              ],
              nodes: [
                n("txa", 16, 28, "Tx A (Aarav)", "Reads seats=1", "hot", "Race!"),
                n("txb", 16, 72, "Tx B (Priya)", "Reads seats=1", "hot", "Race!"),
                n("row", 76, 50, "Cohort Row #42", "seats_left: 1 -> -1", "hot", "CORRUPTED"),
              ],
              packets: [
                p("txa", "row", "request", "UPDATE seats = seats - 1"),
                p("txb", "row", "request", "UPDATE seats = seats - 1"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Pessimistic `SELECT FOR UPDATE` or Atomic Conditional `WHERE seats > 0`",
              explanation:
                "Using `UPDATE cohorts SET seats_left = seats_left - 1 WHERE id = 42 AND seats_left > 0` takes a row lock: Tx A claims the seat while Tx B sees 0 rows updated and fails cleanly.",
              calloutTitle: "Key idea",
              callout:
                "Atomic conditional UPDATEs (or `version = version + 1` optimistic locking) block races cleanly without holding long locks across HTTP calls.",
              whatChanged: [
                "+ Added atomic predicate: AND seats_left > 0",
                "+ Tx A wins 1 row; Tx B gets 0 rows -> 409 Conflict",
              ],
              telemetry: [
                t("Tx A Result", "201 Booked ✓", "ok"),
                t("Tx B Result", "409 Full ✓", "ok"),
                t("Seats Left", "0 (Exact)", "ok"),
                t("Lock Wait", "2 ms", "ok"),
              ],
              nodes: [
                n("txa", 16, 28, "Tx A (Winner)", "Acquires Row Lock", "cached", "Booked ✓"),
                n("txb", 16, 72, "Tx B (Loser)", "Sees seats_left=0", "active", "409 Full"),
                n("row", 76, 50, "Cohort Row #42", "seats_left = 0", "added", "Locked Atomic"),
              ],
              packets: [
                p("txa", "row", "response", "Claimed Seat #1 ✓"),
                p("txb", "row", "failed", "0 rows -> 409"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. MVCC Lets Readers Never Block Writers (And Vice Versa)",
              explanation:
                "PostgreSQL's Multi-Version Concurrency Control (MVCC) keeps older row snapshots so analytics dashboards read consistent snapshots at 2ms while active checkouts write concurrently.",
              calloutTitle: "Good to know",
              callout:
                "Serializable isolation catches subtle multi-row write skews too—just wrap callers in a retry loop for `40001 serialization_failure`.",
              whatChanged: [
                "+ MVCC snapshots separate dashboard reads from checkout locks",
                "~ Long transactions paused? Vacuum cleans dead tuple versions",
              ],
              telemetry: [
                t("Read Blocking", "0 ms", "ok"),
                t("Snapshot", "Repeatable Read", "ok"),
                t("Write Safety", "ACID Strict", "ok"),
                t("Healthy", "Optimal ✓", "ok"),
              ],
              nodes: [
                n("dash", 16, 28, "Analytics Query", "Snapshot t=100", "cached", "Non-Blocking"),
                n("pay", 16, 72, "Checkout Writer", "Creates Tuple t=101", "active", "Row Lock"),
                n("mvcc", 76, 50, "PostgreSQL MVCC", "v100 + v101 Tuples", "added", "Zero Contention"),
              ],
              packets: [
                p("dash", "mvcc", "response", "Read v100 ✓"),
                p("pay", "mvcc", "request", "Write v101 ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-19-files-media",
          moduleNumber: 3,
          title: "Files & Media",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Keep binary blobs out of PostgreSQL using Cloud Object Storage",
            "Upload directly from browser to Object Bucket via Presigned URLs so API servers never proxy gigabytes",
            "Process thumbnails and video transcodes asynchronously via upload events",
          ],
          packetLegend: [
            { kind: "request", label: "Presign / Upload" },
            { kind: "response", label: "Direct Bucket Put" },
            { kind: "heavy", label: "Proxy Bottleneck" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Proxying 50 MB Demo Videos Through API Servers Exhausts RAM",
              explanation:
                "When 200 students upload sprint demo recordings at demo-day through Node/Python API endpoints, web threads saturate buffering 10 GB of binary streams!",
              calloutTitle: "Watch out",
              callout:
                "Never store `BYTEA` video files inside PostgreSQL or stream large uploads through your stateless app fleet.",
              whatChanged: [
                "~ 200 concurrent 50 MB uploads hit API server memory",
                "- API event loop stalls; non-upload endpoints time out",
              ],
              telemetry: [
                t("API RAM", "96% OOM Risk", "bad"),
                t("Proxy Egress", "10 GB", "bad"),
                t("API p95", "3,200 ms", "bad"),
                t("Healthy", "Degraded", "bad"),
              ],
              nodes: [
                n("client", 15, 50, "200 Students", "50 MB Video Demo", "active", "Uploading"),
                n("api", 50, 50, "API Server", "Buffering 50MB x 200!", "hot", "96% OOM"),
                n("db", 85, 50, "PostgreSQL", "Bloated BLOBs", "hot", "Slow Backups"),
              ],
              packets: [
                p("client", "api", "heavy", "50 MB Binary Proxy"),
                p("api", "db", "heavy", "Write BLOB"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Presigned URLs Let Browsers Upload Directly to Object Storage",
              explanation:
                "The API verifies auth + file size in 4ms, signs a 5-minute Object Bucket `PUT` URL, and returns it. The browser streams all 50 MB straight into storage without touching the API again!",
              calloutTitle: "Key idea",
              callout:
                "Your API only touches a tiny 300-byte JSON signature and the final object key stored in PostgreSQL.",
              whatChanged: [
                "+ API issues 5-min signed Object PUT URL (4ms)",
                "+ Browser uploads 50 MB directly to Bucket + CDN serves downloads",
                "- API bandwidth drops by 99.9%",
              ],
              telemetry: [
                t("API Payload", "300 bytes", "ok"),
                t("API RAM", "14%", "ok"),
                t("Upload Speed", "Direct Edge Bucket", "ok"),
                t("CDN Delivery", "22 ms", "ok"),
              ],
              nodes: [
                n("client", 14, 50, "Student Browser", "Uploads Direct", "active", "2-Step Flow"),
                n("api", 48, 24, "RoleLoop API", "Signs Presigned URL", "cached", "4ms · 14% RAM"),
                n("s3", 52, 74, "Object Bucket", "Receives 50 MB PUT", "added", "Multipart OK"),
                n("cdn", 85, 74, "Edge CDN", "Streams Playback", "cached", "Global Edge"),
              ],
              packets: [
                p("client", "api", "request", "1. POST /upload-url"),
                p("api", "client", "response", "2. Signed PUT URL"),
                p("client", "s3", "response", "3. Direct PUT 50MB ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "3. Bucket Event Triggers Async Video Transcode + Content Scan",
              explanation:
                "Once upload finishes, Object Storage emits an event onto a worker queue to generate WebP thumbnails, transcode 720p HLS chunks, and verify MIME magic bytes safely.",
              calloutTitle: "Good to know",
              callout:
                "Always inspect magic bytes and enforce `Content-Length` bounds in the presigned policy so attackers cannot spoof `.exe` files or upload 50 GB.",
              whatChanged: [
                "+ Bucket PutObject triggers async transcode worker",
                "+ Magic-byte & max-size policy enforced on bucket",
              ],
              telemetry: [
                t("Upload Ack", "Instant", "ok"),
                t("Transcode", "Async Worker", "ok"),
                t("Security", "Size + MIME Checked", "ok"),
                t("Healthy", "All Clear ✓", "ok"),
              ],
              nodes: [
                n("s3", 18, 50, "Raw Bucket", "Upload Complete", "active", "Event Fired"),
                n("worker", 52, 50, "Media Worker", "FFmpeg + Magic Check", "added", "Async"),
                n("pub", 85, 50, "CDN Bucket", "Ready 720p + Thumb", "cached", "Served Fast"),
              ],
              packets: [
                p("s3", "worker", "request", "ObjectCreated Event"),
                p("worker", "pub", "response", "720p + Thumb ✓"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 4,
      title: "Communication",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-20-rest-rpc-graphql",
          moduleNumber: 4,
          title: "REST, RPC & GraphQL",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Match REST (public resources), gRPC (fast internal RPC), and GraphQL (flexible client UI) to the right boundary",
            "Spot REST over-fetching / N+1 waterfall problems on complex dashboards",
            "Protect GraphQL endpoints against deep nested query DoS attacks",
          ],
          packetLegend: [
            { kind: "request", label: "API Call" },
            { kind: "response", label: "Typed Payload" },
            { kind: "heavy", label: "Waterfall / Deep Graph" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. REST Fits Public Resources, HTTP Caching & Clear Verbs",
              explanation:
                "RoleLoop's public endpoints (`/api/sprints/42`) use standard REST GET/POST verbs, status codes, and CDN-friendly URL caching.",
              calloutTitle: "Good to know",
              callout:
                "REST shines at public boundaries because browsers, CDNs, curl, and API clients understand HTTP verbs natively.",
              whatChanged: [
                "+ REST GET /api/sprints/42 returns cacheable JSON",
                "~ Mobile page needs 3 chained calls (sprint -> stories -> authors)",
              ],
              telemetry: [
                t("Protocol", "REST HTTP/2", "ok"),
                t("CDN Cacheable", "Yes (GET)", "ok"),
                t("Calls / Page", "3 Waterfall", "warn"),
                t("Payload", "18 KB (Extra fields)", "warn"),
              ],
              nodes: [
                n("web", 15, 50, "Sprint UI", "Needs 3 Resources", "active", "3 Calls"),
                n("rest", 52, 50, "REST Gateway", "/sprints + /stories", "active", "JSON Verb"),
                n("svc", 85, 50, "Core Services", "3 Sequential Reads", "idle", "42ms Total"),
              ],
              packets: [
                p("web", "rest", "request", "3x REST GETs"),
                p("rest", "web", "response", "18 KB Full Objects"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. GraphQL for Flexible UI Shapes; gRPC for Microservice Speed",
              explanation:
                "A GraphQL BFF lets mobile fetch only `{ sprint { title stories { key } } }` in 1 request, while internal grading calls speak binary Protobuf over gRPC HTTP/2 in 2ms!",
              calloutTitle: "Key idea",
              callout:
                "External clients love GraphQL/REST flexibility; internal service-to-service hops love gRPC's compact binary contracts and codegen.",
              whatChanged: [
                "+ GraphQL BFF trims payload 18 KB -> 2.4 KB (1 round-trip)",
                "+ gRPC Protobuf slashes internal serialize time 6x",
              ],
              telemetry: [
                t("External Calls", "1 Query", "ok"),
                t("Payload Size", "2.4 KB", "ok"),
                t("Internal RPC", "gRPC Binary 2ms", "ok"),
                t("Schema Typed", "Strict ✓", "ok"),
              ],
              nodes: [
                n("mobile", 14, 50, "Mobile Client", "1 GraphQL Query", "cached", "2.4 KB"),
                n("gql", 48, 50, "GraphQL BFF", "Resolves Exact Fields", "added", "12ms"),
                n("grpc", 84, 28, "gRPC Sprint Svc", "Protobuf HTTP/2", "active", "2ms"),
                n("grade", 84, 72, "gRPC Grader", "Strict .proto", "active", "3ms"),
              ],
              packets: [
                p("mobile", "gql", "request", "query { sprint { key } }"),
                p("gql", "grpc", "response", "gRPC Binary 2ms"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Unbounded GraphQL Depth & N+1 Resolvers",
              explanation:
                "A malicious query asking `user { friends { friends { friends ... } } }` 10 levels deep triggers exponential DB queries unless you cap query depth + batch via DataLoader.",
              calloutTitle: "Watch out",
              callout:
                "Enforce max query depth/complexity scoring, persisted queries, and DataLoader batching on every GraphQL server.",
              whatChanged: [
                "+ Added depth limit (max 5) & DataLoader batching",
                "- Deep recursive query rejected in 1ms (400 Bad Query)",
              ],
              telemetry: [
                t("Depth Limit", "Max 5 Levels", "ok"),
                t("Resolver Batch", "DataLoader IN()", "ok"),
                t("Abuse Query", "Blocked 400", "ok"),
                t("Healthy", "Protected ✓", "ok"),
              ],
              nodes: [
                n("attacker", 15, 50, "10-Level Query", "Nested Graph Abuse", "hot", "Blocked"),
                n("guard", 50, 50, "Complexity Gate", "Depth > 5 -> Reject", "added", "400 Safe"),
                n("dl", 84, 50, "DataLoader", "1 Batched SQL", "cached", "3ms"),
              ],
              packets: [
                p("attacker", "guard", "heavy", "Depth 10 Query"),
                p("guard", "attacker", "response", "400 Depth Limit"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-21-message-queues",
          moduleNumber: 4,
          title: "Message Queues",
          duration: "8 min",
          difficulty: "Beginner",
          goals: [
            "Decouple slow work (PDF reports, emails, code grading) behind HTTP 202 Accepted",
            "Buffer burst traffic without crashing downstream workers",
            "Use visibility timeouts, retries with backoff, and Dead-Letter Queues (DLQ)",
          ],
          packetLegend: [
            { kind: "request", label: "Enqueue Job" },
            { kind: "response", label: "202 / Worker ACK" },
            { kind: "heavy", label: "Sync Thread Block" },
            { kind: "failed", label: "Poison Msg -> DLQ" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Synchronous Portfolio PDF + Email Blocks Request for 2.4 Seconds",
              explanation:
                "When a student completes a sprint, generating their PDF certificate and calling SMTP inline holds the API worker hostage for 2,400ms!",
              calloutTitle: "Watch out",
              callout:
                "If SMTP slows down during a campus spike, thread pools saturate and even basic login pages fail.",
              whatChanged: [
                "~ API executes PDF render + SMTP synchronously",
                "- Request p95 climbs to 2,400ms under burst",
              ],
              telemetry: [
                t("API p95", "2,400 ms", "bad"),
                t("Thread Pool", "95% Blocked", "bad"),
                t("SMTP Failure", "Drops Request", "bad"),
                t("Queue Depth", "None", "warn"),
              ],
              nodes: [
                n("user", 15, 50, "Student Browser", "Spinner 2.4s", "hot", "Waiting"),
                n("api", 50, 50, "API Server", "Blocked on SMTP", "hot", "95% Busy"),
                n("smtp", 85, 50, "PDF + SMTP", "Slow 2.4s I/O", "hot", "Timeout Risk"),
              ],
              packets: [
                p("user", "api", "request", "POST /complete"),
                p("api", "smtp", "heavy", "Inline 2.4s Block"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Push Job to Queue -> Respond 202 Accepted in 14ms",
              explanation:
                "The API writes one compact `{ jobId, userId }` message to SQS/RabbitMQ in 4ms and returns HTTP 202 immediately. Background workers drain jobs at their own steady pace.",
              calloutTitle: "Key idea",
              callout:
                "Message queues act as shock absorbers: traffic can spike 10x while workers process smoothly at safe concurrency.",
              whatChanged: [
                "+ Added durable Queue + autoscaling Worker pool",
                "- API latency drops 2,400ms -> 14ms",
              ],
              telemetry: [
                t("API p95", "14 ms", "ok"),
                t("Queue Depth", "48 buffered", "ok"),
                t("Worker Pace", "50 jobs/sec", "ok"),
                t("Lost Jobs", "0", "ok"),
              ],
              nodes: [
                n("user", 14, 50, "Student Browser", "Instant 202 ✓", "cached", "14ms"),
                n("api", 40, 50, "API Server", "Pushes Job", "active", "CPU 16%"),
                n("q", 66, 50, "SQS / RabbitMQ", "Durable Buffer", "added", "48 Queued"),
                n("w", 86, 50, "Async Workers", "Render + Mail", "active", "50/s Steady"),
              ],
              packets: [
                p("api", "q", "request", "Enqueue CertJob"),
                p("api", "user", "response", "202 Accepted ✓"),
                p("q", "w", "response", "Poll + ACK"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Poison Messages & At-Least-Once Delivery Duplicates",
              explanation:
                "A malformed job crashing workers repeatedly gets re-delivered forever unless moved to a Dead-Letter Queue (DLQ) after 3 tries—and workers must be idempotent for duplicate deliveries!",
              calloutTitle: "Good to know",
              callout:
                "Check `processed_jobs(job_id)` before sending emails so at-least-once retries never double-email a student.",
              whatChanged: [
                "+ Max receive count = 3 moves poison jobs to DLQ",
                "+ Idempotency key guards duplicate worker retries",
              ],
              telemetry: [
                t("Max Retries", "3 + Backoff", "ok"),
                t("Poison Msg", "Moved to DLQ", "warn"),
                t("Duplicate Mail", "0 (Idempotent)", "ok"),
                t("Healthy", "Queue Flowing ✓", "ok"),
              ],
              nodes: [
                n("q", 16, 50, "Main Queue", "Retry Count = 3", "active", "Flowing"),
                n("w", 52, 26, "Worker Pool", "Idempotent Check", "cached", "Safe Retry"),
                n("dlq", 52, 76, "Dead-Letter Queue", "Isolates Bad Msg", "added", "1 Inspect"),
                n("alert", 85, 76, "On-Call Alert", "Inspect Poison Job", "active", "Unblocked"),
              ],
              packets: [
                p("q", "w", "response", "Valid Jobs OK"),
                p("q", "dlq", "failed", "3 Fails -> DLQ"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-22-pubsub-events",
          moduleNumber: 4,
          title: "Pub/Sub & Events",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Broadcast one domain event (`SprintCompleted`) to many independent subscribers cleanly",
            "Compare Queue (1 worker consumes) vs Pub/Sub Topic (every group gets a copy)",
            "Avoid lost events between DB commit and broker publish using the Outbox Pattern",
          ],
          packetLegend: [
            { kind: "request", label: "Publish Event" },
            { kind: "response", label: "Fan-Out Delivery" },
            { kind: "failed", label: "Dual-Write Gap" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Tight Coupling: Sprint Service Calls 4 Downstream APIs Inline",
              explanation:
                "When a student closes a sprint, `SprintSvc` calls Badges, Analytics, Notifications, and Recruiter Index sequentially. If Badges goes down, closing a sprint fails!",
              calloutTitle: "Watch out",
              callout:
                "Synchronous fan-out couples your core transaction's uptime to the weakest downstream service.",
              whatChanged: [
                "~ 1 action chains 4 synchronous HTTP calls",
                "- Badges outage blocks Sprint closure 100%",
              ],
              telemetry: [
                t("Coupling", "4 Sync Calls", "bad"),
                t("Failure Blast", "100% Blocked", "bad"),
                t("p95", "410 ms", "warn"),
                t("Extensibility", "Needs Deploy", "warn"),
              ],
              nodes: [
                n("sprint", 18, 50, "Sprint Service", "Calls All 4 Inline", "hot", "Coupled"),
                n("badge", 78, 20, "Badges Svc", "DOWN 503!", "hot", "Blocks All!"),
                n("notif", 78, 42, "Notifications", "Waiting", "idle", "Blocked"),
                n("stats", 78, 64, "Analytics", "Waiting", "idle", "Blocked"),
                n("search", 78, 82, "Recruiter Index", "Waiting", "idle", "Blocked"),
              ],
              packets: [
                p("sprint", "badge", "failed", "503 Blocks Sprint!"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Pub/Sub Topic Fans Out `SprintCompleted` Independently",
              explanation:
                "Publishing one `SprintCompleted` event to Kafka / SNS+SQS decouples everything: Badges, Analytics, Email, and Search each subscribe with independent consumer groups and lag tracking.",
              calloutTitle: "Key idea",
              callout:
                "Adding a 5th subscriber (e.g., Certificate Generator) requires zero code changes in `SprintService`!",
              whatChanged: [
                "+ Published SprintCompleted event to Topic",
                "+ 4 independent subscriber consumer groups added",
              ],
              telemetry: [
                t("Publish p95", "4 ms", "ok"),
                t("Subscribers", "4 Isolated", "ok"),
                t("Badges Down?", "Sprint Still OK", "ok"),
                t("Replayable", "Kafka Retention", "ok"),
              ],
              nodes: [
                n("sprint", 15, 50, "Sprint Service", "Emits 1 Event", "cached", "4ms ✓"),
                n("topic", 46, 50, "Pub/Sub Topic", "sprint.completed", "added", "Fan-Out x4"),
                n("badge", 82, 22, "Badges Group", "Retries Alone", "active", "Isolated"),
                n("notif", 82, 50, "Notify Group", "Sends Email", "cached", "OK ✓"),
                n("stats", 82, 78, "Analytics Group", "Updates Funnel", "cached", "OK ✓"),
              ],
              packets: [
                p("sprint", "topic", "request", "SprintCompleted"),
                p("topic", "badge", "response", "Copy #1"),
                p("topic", "notif", "response", "Copy #2"),
                p("topic", "stats", "response", "Copy #3"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Transactional Outbox Prevents Ghost or Lost Events",
              explanation:
                "If your code commits PostgreSQL and crashes 1ms before publishing to Kafka, Badges never fires! Write the event into an `outbox` table inside the SAME SQL transaction, then relay it reliably.",
              calloutTitle: "Good to know",
              callout:
                "Transactional Outbox guarantees every committed DB change eventually publishes to the event bus—zero dual-write holes.",
              whatChanged: [
                "+ INSERT INTO outbox inside same ACID transaction",
                "+ Relay / CDC worker publishes and marks sent",
              ],
              telemetry: [
                t("Dual-Write Gap", "0% (Atomic)", "ok"),
                t("Relay Lag", "12 ms", "ok"),
                t("Event Order", "Partition Key", "ok"),
                t("Healthy", "Guaranteed ✓", "ok"),
              ],
              nodes: [
                n("svc", 15, 50, "Sprint API", "1 SQL Transaction", "active", "ACID"),
                n("pg", 48, 50, "PostgreSQL + Outbox", "Commit Row + Event", "cached", "Atomic ✓"),
                n("relay", 82, 50, "Outbox Relay", "Pushes to Kafka", "added", "12ms Lag"),
              ],
              packets: [
                p("svc", "pg", "request", "COMMIT sprint + outbox"),
                p("pg", "relay", "response", "Relay Publish ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-23-realtime-updates",
          moduleNumber: 4,
          title: "Real-time Updates",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Compare Short Polling, Long Polling, Server-Sent Events (SSE), and WebSockets",
            "Scale stateful WebSocket gateways horizontally using Redis Pub/Sub backplanes",
            "Add heartbeats and jittered exponential reconnects so servers survive mobile Wi-Fi drops",
          ],
          packetLegend: [
            { kind: "request", label: "Poll / Upgrade" },
            { kind: "response", label: "Push Frame" },
            { kind: "heavy", label: "Wasted Empty Polls" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. 2-Second Short Polling Wastes 95% of Server Bandwidth",
              explanation:
                "If 5,000 squad members poll `GET /squad-chat` every 2 seconds, servers absorb 2,500 req/s even when nobody typed a single message!",
              calloutTitle: "Watch out",
              callout:
                "Short polling burns HTTP headers, TLS overhead, and DB connections returning `{ messages: [] }` 95% of the time.",
              whatChanged: [
                "~ 5,000 browsers poll every 2s = 2,500 QPS",
                "- 95% of responses return empty arrays",
              ],
              telemetry: [
                t("Poll RPS", "2,500 req/s", "bad"),
                t("Empty Polls", "95%", "bad"),
                t("Msg Delay", "0–2,000 ms", "warn"),
                t("API CPU", "79%", "bad"),
              ],
              nodes: [
                n("clients", 15, 50, "5,000 Browsers", "setInterval 2s", "hot", "2,500 RPS"),
                n("api", 52, 50, "API Fleet", "95% Empty Work", "hot", "CPU 79%"),
                n("db", 84, 50, "PostgreSQL", "Constant SELECTs", "hot", "Wasted I/O"),
              ],
              packets: [
                p("clients", "api", "heavy", "Poll ? (Empty)"),
                p("api", "clients", "response", "200 []"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. SSE for One-Way Live Feeds; WebSockets for Bi-Directional Chat",
              explanation:
                "Use lightweight HTTP Server-Sent Events (SSE) for one-way CI logs or AI token streaming, and full-duplex WebSockets for RoleLoop Squad Chat + collaborative presence.",
              calloutTitle: "Key idea",
              callout:
                "SSE works over plain HTTP with auto-reconnect built into `EventSource`; pick WebSockets only when the browser also streams rapid client-to-server events.",
              whatChanged: [
                "+ Replaced 2s polling with persistent WebSocket / SSE",
                "- Idle QPS drops 2,500 -> 0; message latency drops to 18ms",
              ],
              telemetry: [
                t("Idle QPS", "0 req/s", "ok"),
                t("Push Latency", "18 ms", "ok"),
                t("SSE Use", "AI / CI Logs", "ok"),
                t("WS Use", "Bi-Dir Chat", "ok"),
              ],
              nodes: [
                n("sse", 18, 28, "CI / AI Stream", "EventSource SSE", "cached", "1-Way Push"),
                n("ws", 18, 72, "Squad Chat UI", "WebSocket Duplex", "cached", "18ms Chat"),
                n("gw", 74, 50, "Realtime Gateway", "Open Connections", "added", "Zero Polling"),
              ],
              packets: [
                p("gw", "sse", "response", "SSE Log Chunk"),
                p("ws", "gw", "request", "WS Chat Frame"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Multi-Server WebSockets Bridge via Redis Pub/Sub Backplane",
              explanation:
                "Aarav connects to WS Gateway 1 while Priya connects to WS Gateway 2. Publishing Aarav's message to `Redis Pub/Sub channel:squad-7` delivers it across gateways in 2ms!",
              calloutTitle: "Good to know",
              callout:
                "Add a 25s ping/pong heartbeat to prune zombie mobile sockets and jittered backoff so 10,000 clients don't reconnect in the same millisecond after a deploy.",
              whatChanged: [
                "+ Redis Pub/Sub links WS Gateway 1 <-> Gateway 2",
                "+ Jittered reconnect prevents thundering herd on restart",
              ],
              telemetry: [
                t("Cross-Node Hop", "2 ms", "ok"),
                t("Active Sockets", "5,000", "ok"),
                t("Reconnect", "Jittered", "ok"),
                t("Healthy", "2 / 2 Gateways", "ok"),
              ],
              nodes: [
                n("aarav", 14, 26, "Aarav", "On Gateway 1", "active", "Sends Hi"),
                n("gw1", 46, 26, "WS Gateway 1", "2,500 Sockets", "active", "Publishes"),
                n("redis", 78, 50, "Redis Pub/Sub", "room:squad-7", "added", "2ms Fanout"),
                n("gw2", 46, 74, "WS Gateway 2", "2,500 Sockets", "active", "Delivers"),
                n("priya", 14, 74, "Priya", "On Gateway 2", "cached", "Gets Hi ✓"),
              ],
              packets: [
                p("aarav", "gw1", "request", "Chat Msg"),
                p("gw1", "redis", "request", "PUBLISH squad-7"),
                p("redis", "gw2", "response", "Forward Msg"),
                p("gw2", "priya", "response", "Delivered 20ms ✓"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 5,
      title: "Reliability",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-24-redundancy-failover",
          moduleNumber: 5,
          title: "Redundancy & Failover",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Eliminate Single Points of Failure (SPOFs) across Multi-AZ Active-Passive and Active-Active setups",
            "Compute true availability (99.9% = 8.7 hrs/yr downtime vs 99.99% = 52 min/yr)",
            "Test automated failover drills safely before a real Availability Zone outage hits",
          ],
          packetLegend: [
            { kind: "request", label: "Live Traffic" },
            { kind: "health", label: "Heartbeat / Standby" },
            { kind: "response", label: "Failover Verified" },
            { kind: "failed", label: "AZ Outage" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Single-AZ Stack Fails Completely When One Datacenter Loses Power",
              explanation:
                "Running 3 app nodes inside the same Availability Zone (`ap-south-1a`) still leaves a single power/network failure capable of taking down 100% of RoleLoop.",
              calloutTitle: "Watch out",
              callout:
                "Serial dependencies multiply unavailability: two 99% components in series yield `0.99 * 0.99 = 98.0%`!",
              whatChanged: [
                "~ All app + DB nodes sit in single AZ ap-south-1a",
                "- Switch outage takes 100% of students offline",
              ],
              telemetry: [
                t("Availability", "0% (Outage)", "bad"),
                t("AZ Redundancy", "1 Zone Only", "bad"),
                t("RTO", "45+ min Manual", "bad"),
                t("Healthy", "0 / 3", "bad"),
              ],
              nodes: [
                n("users", 16, 50, "Students", "HTTP 502/504", "hot", "Blocked"),
                n("az1", 62, 50, "AZ-1a (Power Loss!)", "App + DB Together", "hot", "OFFLINE"),
              ],
              packets: [
                p("users", "az1", "failed", "Zone Unreachable"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Multi-AZ Active-Active Apps + Synchronous Standby DB",
              explanation:
                "Spreading stateless nodes across AZ-1a and AZ-1b with a synchronous Multi-AZ DB Standby lets DNS/LB drain AZ-1a and promote Standby DB in <30 seconds automatically.",
              calloutTitle: "Key idea",
              callout:
                "Know your RTO (Recovery Time Objective: max downtime) and RPO (Recovery Point Objective: max data loss—0 seconds with sync Multi-AZ).",
              whatChanged: [
                "+ Stateless fleet split across AZ-1a & AZ-1b",
                "+ Synchronous DB Standby in AZ-1b promotes on failure",
              ],
              telemetry: [
                t("Target SLA", "99.99%", "ok"),
                t("RPO (Data Loss)", "0 sec", "ok"),
                t("Failover RTO", "22 sec", "ok"),
                t("Healthy", "AZ-1b Active ✓", "ok"),
              ],
              nodes: [
                n("lb", 16, 50, "Multi-AZ LB", "Routes to AZ-1b", "active", "Healthy"),
                n("aza", 52, 26, "AZ-1a (Down)", "Drained Cleanly", "hot", "Outage"),
                n("azb", 52, 74, "AZ-1b Apps", "Absorbs 100% Load", "cached", "CPU 58%"),
                n("db", 84, 74, "Promoted DB", "Zero Data Loss", "added", "Primary ✓"),
              ],
              packets: [
                p("lb", "azb", "request", "100% Traffic -> AZ-1b"),
                p("azb", "db", "health", "Promoted Sync ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Untested Failover Drills & Cold Capacity Traps",
              explanation:
                "If AZ-1b only runs 20% headroom or your DB promotion DNS TTL is 1 hour, traffic either crashes AZ-1b on failover or keeps hitting the dead IP!",
              calloutTitle: "Good to know",
              callout:
                "Keep >=50% spare capacity across surviving zones (N+1) and verify short 30s DNS/connection pool reconnects via quarterly GameDays.",
              whatChanged: [
                "+ Verified N+1 headroom in surviving AZ-1b",
                "+ Short 15s pool recycle picks up new Primary IP fast",
              ],
              telemetry: [
                t("Headroom", "N+1 Ready", "ok"),
                t("DNS / Pool TTL", "15 sec", "ok"),
                t("GameDay Test", "Passed ✓", "ok"),
                t("Healthy", "Resilient", "ok"),
              ],
              nodes: [
                n("drill", 16, 50, "Chaos Drill", "Simulated AZ Loss", "active", "Verified"),
                n("pool", 50, 50, "App Pool (15s TTL)", "Drops Dead Socket", "added", "Fast Switch"),
                n("standby", 84, 50, "AZ-1b Cluster", "Handles 100% Peak", "cached", "CPU 58%"),
              ],
              packets: [
                p("drill", "pool", "health", "Failover Test"),
                p("pool", "standby", "response", "Switched < 22s ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-25-rate-limiting",
          moduleNumber: 5,
          title: "Rate Limiting",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Compare Token Bucket, Leaky Bucket, Fixed Window, and Sliding Window Log/Counter",
            "Run distributed atomic rate checks in Redis (`INCR` + Lua) at API Gateways",
            "Return helpful HTTP 429 headers (`Retry-After`, `X-RateLimit-Remaining`)",
          ],
          packetLegend: [
            { kind: "request", label: "Incoming Req" },
            { kind: "response", label: "Allowed (Tokens Left)" },
            { kind: "heavy", label: "Abusive Burst Flood" },
            { kind: "failed", label: "429 Throttled" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Misconfigured Bot Script Floods `/api/run` With 4,000 req/min",
              explanation:
                "One student's infinite `while(true) fetch('/api/run')` loop starves the code sandbox for an entire 300-student exam room.",
              calloutTitle: "Watch out",
              callout:
                "Without per-user & per-IP limits at the edge, one buggy client script causes a self-inflicted DoS.",
              whatChanged: [
                "~ Single client sends 4,000 req/min",
                "- Sandbox CPU hits 100%; honest students get timeouts",
              ],
              telemetry: [
                t("Abusive Rate", "4,000 / min", "bad"),
                t("Honest p95", "1,800 ms", "bad"),
                t("429 Guard", "None", "bad"),
                t("Healthy", "Starved", "bad"),
              ],
              nodes: [
                n("bot", 15, 28, "Buggy Loop Client", "66 req/s flood", "hot", "Spamming"),
                n("honest", 15, 72, "Honest Cohort", "1 req/10s", "active", "Starved"),
                n("api", 68, 50, "Sandbox API", "No Rate Guard", "hot", "100% CPU"),
              ],
              packets: [
                p("bot", "api", "heavy", "66 req/s Flood"),
                p("honest", "api", "failed", "Timeout 504"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Redis Token Bucket Allows Healthy Bursts, Caps Sustained Spam",
              explanation:
                "An atomic Redis Lua script gives each user a bucket of 20 tokens refilling at 2 tokens/sec. Legitimate short bursts pass; spam past 0 tokens gets fast HTTP `429 Too Many Requests` at the gateway!",
              calloutTitle: "Key idea",
              callout:
                "Token Bucket handles natural user click bursts gracefully while keeping average load strictly bounded.",
              whatChanged: [
                "+ Added Redis atomic Token Bucket at API Gateway",
                "+ Returns HTTP 429 + Retry-After: 4s in 1ms without hitting app DB",
              ],
              telemetry: [
                t("Bucket Cap", "20 tokens", "ok"),
                t("Refill Rate", "2 / sec", "ok"),
                t("Bot Blocked", "HTTP 429 (1ms)", "ok"),
                t("Honest p95", "22 ms ✓", "ok"),
              ],
              nodes: [
                n("bot", 14, 28, "Buggy Client", "Tokens = 0", "hot", "429 Blocked"),
                n("honest", 14, 72, "Honest Student", "Tokens = 18", "cached", "200 OK"),
                n("gw", 48, 50, "API Gateway", "Token Bucket Check", "added", "1ms Gate"),
                n("redis", 82, 26, "Redis Lua", "Atomic Decrement", "cached", "1ms"),
                n("api", 82, 74, "Sandbox Workers", "Protected & Calm", "active", "CPU 21%"),
              ],
              packets: [
                p("bot", "gw", "request", "Burst #21"),
                p("gw", "bot", "failed", "429 Retry-After: 4"),
                p("gw", "api", "response", "Honest Pass ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Fixed Window Boundary Spike & Multi-Key Design",
              explanation:
                "Fixed-minute counters allow 100 requests at `12:00:59` and 100 more at `12:01:01` (2x spike in 2 seconds!). Sliding Window Counter or Token Bucket eliminates that boundary surge.",
              calloutTitle: "Good to know",
              callout:
                "Key limits by `userId` when authenticated and `ip` for anonymous login routes—beware shared campus NAT IPs where 500 students share 1 public IP!",
              whatChanged: [
                "~ Fixed window edge spike avoided via Sliding Window / Token Bucket",
                "+ Authenticated routes key by userId so campus NAT isn't banned",
              ],
              telemetry: [
                t("Boundary Burst", "Eliminated ✓", "ok"),
                t("Auth Key", "userId", "ok"),
                t("Anon Key", "IP + Route", "ok"),
                t("NAT False Ban", "0%", "ok"),
              ],
              nodes: [
                n("campus", 15, 50, "500 Campus Users", "1 Shared NAT IP", "active", "Safe"),
                n("key", 50, 50, "Composite Key", "auth ? userId : ip", "added", "Fair Limits"),
                n("redis", 84, 50, "Sliding / Bucket", "Smooth Cap", "cached", "0 False 429s"),
              ],
              packets: [
                p("campus", "key", "request", "500x userId Tokens"),
                p("key", "redis", "response", "All Allowed ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-26-timeouts-retries",
          moduleNumber: 5,
          title: "Timeouts & Retries",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Bound every outbound HTTP/DB call with connect + read timeouts",
            "Prevent retry storms using Exponential Backoff + Full Jitter",
            "Trip Circuit Breakers fast when a downstream dependency is confirmed down",
          ],
          packetLegend: [
            { kind: "request", label: "Outbound Call" },
            { kind: "response", label: "Fast Fallback" },
            { kind: "heavy", label: "Retry Storm" },
            { kind: "failed", label: "Timeout / Hung Socket" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Missing Timeout + Blind Retries Trigger a Cascading Meltdown",
              explanation:
                "Payment provider hangs for 30s. API workers wait indefinitely, clients refresh and retry immediately x3—multiplying load 4x onto an already dying dependency!",
              calloutTitle: "Watch out",
              callout:
                "Fixed-interval retries (`sleep(1s)`) synchronize 1,000 failing clients into synchronized thundering-herd spikes.",
              whatChanged: [
                "~ Outbound HTTP client has no read timeout (waits 30s)",
                "- Synchronized retries amplify failing load 4x",
              ],
              telemetry: [
                t("Wait Time", "30,000 ms", "bad"),
                t("Retry Factor", "4x Amplification", "bad"),
                t("Worker Threads", "100% Hung", "bad"),
                t("Healthy", "Cascading Fail", "bad"),
              ],
              nodes: [
                n("clients", 14, 50, "1,000 Clients", "Immediate Retries", "hot", "4x Load!"),
                n("api", 50, 50, "API Workers", "Hung Waiting 30s", "hot", "Threads Full"),
                n("ext", 85, 50, "External Service", "Slow / Hung", "hot", "Overloaded"),
              ],
              packets: [
                p("clients", "api", "heavy", "4x Retry Storm"),
                p("api", "ext", "failed", "30s Hung Socket"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Strict 2s Timeouts + Exponential Backoff With Full Jitter",
              explanation:
                "Set explicit `timeout: 2000ms`, retry ONLY idempotent/safe errors up to 3 times, and spread delays randomly (`rand(0, base * 2^attempt)`) so retries smooth out cleanly.",
              calloutTitle: "Key idea",
              callout:
                "Never retry `400 Bad Request` or non-idempotent POST charges without an idempotency key!",
              whatChanged: [
                "+ Added 2s connect/read timeout budget",
                "+ Added Exponential Backoff + Full Jitter (200ms..1.6s)",
              ],
              telemetry: [
                t("Max Timeout", "2,000 ms", "ok"),
                t("Backoff", "Exp + Jitter", "ok"),
                t("Retry Spike", "Smoothed ✓", "ok"),
                t("Thread Hung", "0%", "ok"),
              ],
              nodes: [
                n("api", 18, 50, "API Client", "Timeout 2s + Jitter", "added", "Bounded"),
                n("spread", 52, 50, "Jittered Queue", "Random 200–1600ms", "active", "Smooth Flow"),
                n("ext", 84, 50, "External Service", "Recovers Cleanly", "cached", "Healthy"),
              ],
              packets: [
                p("api", "spread", "request", "Spread Attempts"),
                p("spread", "ext", "response", "Recovers ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Circuit Breaker Trips Open in 0.5ms to Serve Graceful Fallback",
              explanation:
                "If >50% of calls to Recruiter Enrichment fail in 10 seconds, the Circuit Breaker opens: new calls immediately return cached/partial UI in 0.5ms instead of burning threads, then test 1 half-open probe after 15s.",
              calloutTitle: "Good to know",
              callout:
                "Closed (normal) -> Open (fail fast + fallback) -> Half-Open (probe 1 request to see if dependency healed).",
              whatChanged: [
                "+ Circuit Breaker opens when error rate > 50%",
                "+ Half-open probe automatically restores traffic once healthy",
              ],
              telemetry: [
                t("Circuit State", "OPEN (Fast Fail)", "warn"),
                t("Fail Latency", "0.5 ms", "ok"),
                t("Core UX", "Graceful Fallback", "ok"),
                t("Threads Free", "92%", "ok"),
              ],
              nodes: [
                n("api", 15, 50, "Sprint API", "Stays Responsive", "cached", "0.5ms Fallback"),
                n("cb", 50, 50, "Circuit Breaker", "OPEN -> Half-Open 15s", "added", "Fails Fast"),
                n("ext", 85, 50, "Down Dependency", "Given Breathing Room", "hot", "Isolated"),
              ],
              packets: [
                p("api", "cb", "request", "Check State"),
                p("cb", "api", "response", "Cached Fallback ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-27-observability",
          moduleNumber: 5,
          title: "Observability",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Combine the 3 pillars: Structured Logs, Time-Series Metrics, and Distributed Traces",
            "Propagate a `traceparent` / `X-Request-Id` across every microservice hop",
            "Monitor RED metrics (Rate, Errors, Duration) and page only on user-visible SLO burn",
          ],
          packetLegend: [
            { kind: "request", label: "Trace Span" },
            { kind: "response", label: "Metrics / Logs" },
            { kind: "heavy", label: "Slow Bottleneck Span" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. 'It Feels Slow' Without Trace IDs Leaves Engineers Guessing Blindly",
              explanation:
                "Unstructured `console.log('error!')` scattered across 4 servers cannot tell you whether a 900ms checkout delay came from Auth, DB, or an external webhook.",
              calloutTitle: "Watch out",
              callout:
                "Metrics tell you WHAT broke ('p95 > 800ms'); traces tell you WHERE ('Redis miss -> N+1 SQL'); logs tell you WHY ('deadlock on row #42').",
              whatChanged: [
                "~ Plain text logs lack requestId or latency breakdown",
                "- Mean time to diagnose (MTTR) stretches to 45 minutes",
              ],
              telemetry: [
                t("Trace Visibility", "0%", "bad"),
                t("Log Format", "Unstructured", "bad"),
                t("MTTR", "45 min", "bad"),
                t("Alerts", "Noisy CPU", "warn"),
              ],
              nodes: [
                n("gw", 15, 50, "Gateway", "Slow 920ms", "hot", "No ID"),
                n("api", 50, 50, "Sprint API", "console.log('fail')", "hot", "Blind"),
                n("db", 85, 50, "PostgreSQL", "Which Caller?", "idle", "Unknown"),
              ],
              packets: [
                p("gw", "api", "heavy", "920ms Unexplained"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. OpenTelemetry Trace ID Links Every Hop & Span Duration",
              explanation:
                "Gateway injects `trace_id=tr_89ab`. Now one waterfall timeline shows Gateway (4ms) -> Auth (12ms) -> GradeSvc (840ms SQL lock!) -> Response—pinpointing the root span in 10 seconds.",
              calloutTitle: "Key idea",
              callout:
                "Log structured JSON (`{ ts, level, trace_id, user_id, duration_ms }`) so clicking any Bug Monitor alert jumps directly to its distributed trace.",
              whatChanged: [
                "+ Propagated trace_id across HTTP + Queue headers",
                "+ Structured JSON logs + Prometheus RED histogram exported",
              ],
              telemetry: [
                t("Trace Coverage", "100% Errors + 5%", "ok"),
                t("Bottleneck", "GradeSvc SQL 840ms", "warn"),
                t("MTTR", "< 3 min", "ok"),
                t("Logs", "JSON Indexed", "ok"),
              ],
              nodes: [
                n("gw", 14, 50, "Gateway [tr_89ab]", "Span 1: 4ms", "active", "4ms"),
                n("svc", 48, 28, "GradeSvc [tr_89ab]", "Span 2: 840ms SQL!", "hot", "840ms Found"),
                n("otel", 48, 74, "OTel Collector", "Logs + Metrics + Traces", "added", "Correlated"),
                n("dash", 84, 50, "Metrics / Trace", "Waterfall Pinpoints DB", "cached", "MTTR 3m ✓"),
              ],
              packets: [
                p("gw", "svc", "request", "traceparent: tr_89ab"),
                p("svc", "otel", "heavy", "Span 840ms"),
                p("otel", "dash", "response", "Waterfall Ready ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: High-Cardinality Metric Labels & Alert Fatigue",
              explanation:
                "Never put `user_id` or `url_with_uuid` as a Prometheus metric label—100k unique users explode time-series RAM! Put high-cardinality IDs in Logs/Traces and aggregate Metrics by `route` + `status`.",
              calloutTitle: "Good to know",
              callout:
                "Page engineers on error-budget SLO burns ('5xx > 1% for 5m'), not transient 65% CPU blips that self-heal.",
              whatChanged: [
                "- Removed user_id from Prometheus metric labels",
                "+ Bounded labels to {route, method, status_code}",
              ],
              telemetry: [
                t("Cardinality", "Bounded (<500)", "ok"),
                t("SLO Alert", "5xx Error Budget", "ok"),
                t("PII Scrubbed", "Yes ✓", "ok"),
                t("Healthy", "Clean Telemetry", "ok"),
              ],
              nodes: [
                n("metrics", 20, 28, "Metrics (Low Card)", "route + status only", "cached", "Fast RAM"),
                n("traces", 20, 72, "Logs/Traces (High)", "trace_id + user_id", "active", "Sampled"),
                n("alert", 78, 50, "SLO Burn Alert", "Zero False Pages", "added", "Signal Only"),
              ],
              packets: [
                p("metrics", "alert", "response", "p95 + 5xx Rate"),
                p("traces", "alert", "request", "Root Cause Link"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 6,
      title: "Architecture",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-28-monolith-microservices",
          moduleNumber: 6,
          title: "Monolith vs Microservices",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Start with a Modular Monolith for fast iteration, ACID joins, and zero RPC tax",
            "Identify real extraction triggers: independent scale spikes, team autonomy, or runtime isolation",
            "Avoid the 'Distributed Monolith' anti-pattern where services deploy lockstep",
          ],
          packetLegend: [
            { kind: "request", label: "In-Process / RPC" },
            { kind: "response", label: "Clean Response" },
            { kind: "heavy", label: "Network Hop Tax" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Modular Monolith: Clean Boundaries Inside 1 Deployable",
              explanation:
                "RoleLoop keeps `auth`, `sprints`, `grading`, and `billing` in separate typed modules inside one codebase. Function calls take 0.001ms and share one PostgreSQL transaction cleanly.",
              calloutTitle: "Key idea",
              callout:
                "A well-structured Modular Monolith beats premature microservices for small-to-medium teams every single time.",
              whatChanged: [
                "+ Single deployable with clean module interfaces",
                "~ Cross-module calls run in RAM at 0.001ms",
              ],
              telemetry: [
                t("Deploy Units", "1 Repo / App", "ok"),
                t("Call Cost", "0.001 ms (RAM)", "ok"),
                t("ACID Joins", "Native SQL", "ok"),
                t("Team Speed", "Very High", "ok"),
              ],
              nodes: [
                n("gw", 15, 50, "Next.js / API", "Single Process", "active", "Fast"),
                n("mod", 52, 50, "Modular Monolith", "Auth | Sprints | Billing", "cached", "0.001ms Calls"),
                n("pg", 85, 50, "PostgreSQL", "Schema per Module", "active", "1 DB ACID"),
              ],
              packets: [
                p("gw", "mod", "request", "In-Process Call"),
                p("mod", "pg", "response", "Single Tx ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "2. Extract ONLY What Scales or Breaks Differently (Code Runner)",
              explanation:
                "Untrusted student Python/JS code sandboxes need isolated CPU cgroups, different container images, and bursty autoscaling. Extracting `SandboxRunner` into its own service isolates security and scaling cleanly.",
              calloutTitle: "Good to know",
              callout:
                "Extract services along real operational boundaries—security isolation, GPU/ML dependencies, or 10x traffic asymmetry.",
              whatChanged: [
                "+ Extracted untrusted Code Sandbox into isolated microservice",
                "~ Core Auth/Sprints/Billing stay cohesive in Modular Monolith",
              ],
              telemetry: [
                t("Core Monolith", "3 Modules", "ok"),
                t("Extracted", "Sandbox Svc", "ok"),
                t("Blast Radius", "Isolated ✓", "ok"),
                t("RPC Overhead", "Only Sandbox", "ok"),
              ],
              nodes: [
                n("core", 24, 34, "Core Monolith", "Auth + Sprints + Billing", "cached", "Fast Core"),
                n("pg", 24, 72, "Core PostgreSQL", "ACID Intact", "active", "Clean"),
                n("sb", 80, 50, "Sandbox Microservice", "Isolated Containers", "added", "Burst Scale"),
              ],
              packets: [
                p("core", "sb", "request", "gRPC RunCode"),
                p("sb", "core", "response", "Isolated Result ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: The Distributed Monolith Trap",
              explanation:
                "Splitting 12 tables into 12 services that all share one database—or chain synchronous REST calls on every click—gives you the network latency of microservices with the coupling of a monolith!",
              calloutTitle: "Watch out",
              callout:
                "Each microservice must own its private data and deploy independently; never reach directly into another service's SQL tables.",
              whatChanged: [
                "~ 6 chained sync RPC calls turn 15ms into 320ms",
                "+ Database-per-service + async events break lockstep deploys",
              ],
              telemetry: [
                t("Chained Hops", "6 Sync -> 1 Async", "warn"),
                t("Shared DB?", "Forbidden", "ok"),
                t("Indep. Deploy", "Yes ✓", "ok"),
                t("Healthy", "Clean Boundaries", "ok"),
              ],
              nodes: [
                n("a", 16, 50, "Service A", "Owns DB A", "active", "Independent"),
                n("b", 50, 50, "Shared DB Anti-Pattern", "Avoid Coupling!", "hot", "Danger"),
                n("c", 84, 50, "Service C", "Owns DB C + Events", "cached", "Decoupled ✓"),
              ],
              packets: [
                p("a", "b", "heavy", "Never Share Tables"),
                p("a", "c", "response", "API / Event Contract ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-29-service-discovery",
          moduleNumber: 6,
          title: "Service Discovery",
          duration: "7 min",
          difficulty: "Intermediate",
          goals: [
            "Route between dynamic container IPs that rotate on every deploy and scale-out",
            "Compare Client-Side Discovery vs Server-Side Discovery (Kubernetes DNS / ALB)",
            "Avoid stale DNS caches hitting terminated pod IPs during rollouts",
          ],
          packetLegend: [
            { kind: "request", label: "Lookup / Call" },
            { kind: "health", label: "Register / Heartbeat" },
            { kind: "response", label: "Live Pod IP" },
            { kind: "failed", label: "Dead Pod Dial Fail" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Hardcoded IPs Break the Moment Containers Autoscale",
              explanation:
                "In container clusters, Pod #1 (`10.0.1.14`) dies during a deploy and Pod #2 boots at `10.0.4.88`. Hardcoded `GRADING_URL=10.0.1.14` fails immediately!",
              calloutTitle: "Watch out",
              callout:
                "Container IPs are ephemeral—services must look up healthy targets dynamically by logical service name.",
              whatChanged: [
                "~ Grading pod replaced: 10.0.1.14 -> 10.0.4.88",
                "- Hardcoded IP config causes 100% ECONNREFUSED",
              ],
              telemetry: [
                t("Old IP", "10.0.1.14 (Dead)", "bad"),
                t("New IP", "10.0.4.88", "ok"),
                t("Discovery", "Hardcoded", "bad"),
                t("Errors", "100%", "bad"),
              ],
              nodes: [
                n("caller", 16, 50, "Sprint API", "Calls 10.0.1.14", "hot", "ECONNREFUSED"),
                n("dead", 68, 28, "Old Pod (.1.14)", "Terminated", "hot", "GONE"),
                n("new", 68, 72, "New Pod (.4.88)", "Healthy, Unknown", "idle", "Idle"),
              ],
              packets: [
                p("caller", "dead", "failed", "Dial 10.0.1.14 Err"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Service Registry + DNS/Proxy Resolves Live Healthy Endpoints",
              explanation:
                "New pods register in the Service Registry (`Consul` / `etcd` / `K8s Endpoints`) and send health heartbeats. `Sprint API` simply calls `http://grading.internal` and reaches `.4.88` automatically.",
              calloutTitle: "Key idea",
              callout:
                "Server-side discovery (Kubernetes Service / Envoy sidecar) keeps discovery logic out of application code.",
              whatChanged: [
                "+ Pods register IP + port on startup with TTL healthcheck",
                "+ Caller resolves logical name grading.internal cleanly",
              ],
              telemetry: [
                t("Registry", "K8s / Consul", "ok"),
                t("Active Pods", "2 / 2 Healthy", "ok"),
                t("Lookup Time", "0.4 ms", "ok"),
                t("Errors", "0.0%", "ok"),
              ],
              nodes: [
                n("caller", 14, 50, "Sprint API", "Calls grading.internal", "active", "Clean"),
                n("reg", 48, 24, "Service Registry", "etcd / Consul", "added", "Live Map"),
                n("proxy", 48, 72, "K8s Proxy / Envoy", "Routes Live IPs", "active", "0.4ms"),
                n("p1", 84, 34, "Pod 1 (.4.88)", "Heartbeat OK", "cached", "Healthy"),
                n("p2", 84, 72, "Pod 2 (.4.91)", "Heartbeat OK", "cached", "Healthy"),
              ],
              packets: [
                p("p1", "reg", "health", "Ready .4.88"),
                p("caller", "proxy", "request", "grading.internal"),
                p("proxy", "p1", "response", "200 OK ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: JVM / Node DNS Caching Ignores Replaced Pod IPs",
              explanation:
                "Some HTTP clients cache DNS forever by default! When a rolling deploy swaps IPs behind a DNS name, stale client DNS pools keep dialing dead containers.",
              calloutTitle: "Good to know",
              callout:
                "Use short DNS TTLs (`5–30s`), refresh connection pools periodically, or route through an L7 Envoy/Nginx proxy that watches live endpoints.",
              whatChanged: [
                "+ Disabled infinite JVM/HTTP DNS cache (TTL = 10s)",
                "+ Graceful SIGTERM drains active sockets for 15s",
              ],
              telemetry: [
                t("DNS Cache TTL", "10 sec", "ok"),
                t("Graceful Drain", "15 sec", "ok"),
                t("Deploy Drops", "0%", "ok"),
                t("Healthy", "Zero Downtime", "ok"),
              ],
              nodes: [
                n("pool", 18, 50, "HTTP Client Pool", "DNS TTL = 10s", "cached", "Fresh IPs"),
                n("envoy", 52, 50, "Sidecar / Proxy", "Watches Endpoints", "added", "Instant Sync"),
                n("pods", 84, 50, "Rotating Pods", "Graceful Drain", "active", "0 Drops ✓"),
              ],
              packets: [
                p("envoy", "pool", "health", "Endpoint Update"),
                p("pool", "pods", "response", "Zero-Drop Rollout ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-30-sagas-distributed-tx",
          moduleNumber: 6,
          title: "Sagas & Distributed Tx",
          duration: "10 min",
          difficulty: "Advanced",
          goals: [
            "Understand why 2-Phase Commit (2PC) blocks availability across microservices",
            "Orchestrate multi-service workflows as a sequence of local transactions (Saga)",
            "Trigger compensating actions (`RefundPayment`, `ReleaseSeat`) cleanly when step 3 fails",
          ],
          packetLegend: [
            { kind: "request", label: "Forward Step" },
            { kind: "response", label: "Step Confirmed" },
            { kind: "failed", label: "Fail -> Compensate" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Multi-Service Cohort Enrollment Needs Atomic Outcome",
              explanation:
                "Enrolling in a paid bootcamp touches 3 separate databases: `Billing` charges ₹999, `Cohorts` reserves Seat #12, and `Access` grants repo permissions—no single SQL `COMMIT` spans all three!",
              calloutTitle: "Good to know",
              callout:
                "Distributed 2-Phase Commit (2PC) locks all 3 databases simultaneously; if 1 node stalls, all 3 hold locks indefinitely.",
              whatChanged: [
                "+ Defined 3-step Saga: Charge -> ReserveSeat -> GrantRepo",
                "~ Each step commits locally without global DB locks",
              ],
              telemetry: [
                t("Pattern", "Orchestrated Saga", "ok"),
                t("Global Locks", "0 (Fast)", "ok"),
                t("Steps", "3 Local Tx", "ok"),
                t("Idempotent", "Required ✓", "ok"),
              ],
              nodes: [
                n("orch", 16, 50, "Saga Orchestrator", "Tracks State Machine", "added", "Running"),
                n("bill", 52, 22, "Billing Svc", "1. Charge ₹999", "cached", "Committed"),
                n("seat", 52, 50, "Cohort Svc", "2. Reserve Seat", "cached", "Committed"),
                n("git", 52, 78, "GitHub Access", "3. Add Repo Invite", "active", "Pending"),
              ],
              packets: [
                p("orch", "bill", "response", "1. Charged ✓"),
                p("orch", "seat", "response", "2. Reserved ✓"),
                p("orch", "git", "request", "3. GrantRepo"),
              ],
            }),
            step({
              tag: "PROBLEM",
              title: "2. Step 3 Fails! Compensating Transactions Roll Back Steps 2 & 1",
              explanation:
                "GitHub API rejects the repo invite (invalid username). You can't SQL-ROLLBACK a committed payment—so the Saga automatically runs backward: `ReleaseSeat` -> `RefundPayment`!",
              calloutTitle: "Key idea",
              callout:
                "Every forward step `Ti` in a Saga MUST pair with an idempotent compensating action `Ci` that undoes its business effect.",
              whatChanged: [
                "- Step 3 (GrantRepo) failed with 422 Invalid User",
                "+ Saga fired C2 (ReleaseSeat) and C1 (Refund ₹999)",
              ],
              telemetry: [
                t("Step 3", "Failed 422", "bad"),
                t("C2 ReleaseSeat", "Undone ✓", "ok"),
                t("C1 Refund", "Issued ✓", "ok"),
                t("Consistency", "Restored", "ok"),
              ],
              nodes: [
                n("orch", 16, 50, "Saga Orchestrator", "Compensating...", "hot", "Rolling Back"),
                n("bill", 58, 22, "Billing Svc", "C1: Refund ₹999 ✓", "added", "Refunded"),
                n("seat", 58, 50, "Cohort Svc", "C2: Release Seat ✓", "added", "Seat Freed"),
                n("git", 58, 78, "GitHub Access", "Failed 422", "hot", "Rejected"),
              ],
              packets: [
                p("git", "orch", "failed", "422 GitHub Err"),
                p("orch", "seat", "request", "Compensate: Free Seat"),
                p("orch", "bill", "request", "Compensate: Refund"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Eventual In-Flight Visibility & Idempotent Compensations",
              explanation:
                "For 200ms between `Charge` and `Refund`, a student could inspect their order! Mark order status `PENDING` until Step 3 succeeds, and ensure `Refund` retries safely without issuing double refunds.",
              calloutTitle: "Watch out",
              callout:
                "Sagas give Atomicity eventually—never Isolation! Always design explicit `PENDING / CONFIRMED / CANCELLED` states (Semantic Lock).",
              whatChanged: [
                "+ Order stays PENDING until all 3 steps confirm",
                "+ Refund endpoint guarded by saga_id idempotency key",
              ],
              telemetry: [
                t("Order State", "PENDING -> CANCELLED", "ok"),
                t("Double Refund", "0 (Idempotent)", "ok"),
                t("Pivot Step", "GrantRepo", "ok"),
                t("Healthy", "Consistent ✓", "ok"),
              ],
              nodes: [
                n("ui", 16, 50, "Order Status UI", "Shows 'Processing...'", "active", "Semantic Lock"),
                n("orch", 52, 50, "Saga Log (DB)", "saga_id=sg_88", "cached", "Durable State"),
                n("bill", 84, 50, "Billing Ledger", "Idempotent Refund", "added", "Exact Once ✓"),
              ],
              packets: [
                p("orch", "bill", "response", "Refund key=sg_88"),
                p("orch", "ui", "response", "Status: Cancelled"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-31-batch-stream-processing",
          moduleNumber: 6,
          title: "Batch & Stream Processing",
          duration: "9 min",
          difficulty: "Intermediate",
          goals: [
            "Compare scheduled Batch pipelines (nightly warehouses) vs continuous Stream processing (real-time fraud/leaderboards)",
            "Aggregate tumbling & sliding event windows cleanly with watermarks for late arrivals",
            "Use idempotent sinks or Kappa unified log replay to fix bugs without corrupting counts",
          ],
          packetLegend: [
            { kind: "request", label: "Event Stream" },
            { kind: "heavy", label: "Nightly Batch Scan" },
            { kind: "response", label: "Window Output" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Nightly Batch Computes Invoices; Too Slow for Live Fraud & Streaks",
              explanation:
                "A nightly Spark/SQL batch job summarizes yesterday's 50M events accurately at 02:00 AM—perfect for monthly college billing, but 24 hours too stale for live exam proctoring or campus leaderboards!",
              calloutTitle: "Good to know",
              callout:
                "Batch excels at huge historical joins and billing reports; Streaming excels when answers lose value after seconds.",
              whatChanged: [
                "+ Nightly 02:00 Batch updates college analytics warehouse",
                "~ Live leaderboard stays stale up to 24 hours",
              ],
              telemetry: [
                t("Batch Latency", "24 hrs", "warn"),
                t("Compute Cost", "High Peak 2am", "warn"),
                t("Accuracy", "100% Complete", "ok"),
                t("Use Case", "Billing / Reports", "ok"),
              ],
              nodes: [
                n("s3", 15, 50, "Event Archive Bucket", "50M Rows / Day", "active", "24h Bucket"),
                n("spark", 50, 50, "02:00 Batch Job", "Scans Full Day", "hot", "42 min Run"),
                n("dw", 84, 50, "Data Warehouse", "Updated Once/Day", "idle", "24h Stale"),
              ],
              packets: [
                p("s3", "spark", "heavy", "50M Rows @ 02:00"),
                p("spark", "dw", "response", "Daily Summary"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Stream Processor Updates Live Windows Every 5 Seconds",
              explanation:
                "Kafka + Flink/Stream Workers read continuous submission events into 1-minute tumbling windows, emitting live campus leaderboard scores and anomaly alerts within 2 seconds!",
              calloutTitle: "Key idea",
              callout:
                "Event-time processing groups records by when the action happened, not when a delayed mobile packet arrived.",
              whatChanged: [
                "+ Added Kafka -> Flink 1-min windowed aggregator",
                "- Leaderboard freshness improves 24 hrs -> 2 sec",
              ],
              telemetry: [
                t("Freshness", "2 sec", "ok"),
                t("Throughput", "15k events/s", "ok"),
                t("Window", "1m Tumbling", "ok"),
                t("Healthy", "Lag 180ms ✓", "ok"),
              ],
              nodes: [
                n("kafka", 15, 50, "Kafka Event Log", "15k events/s", "active", "Partitioned"),
                n("flink", 50, 50, "Stream Window", "1-Min Event Window", "added", "2s Fresh"),
                n("redis", 84, 26, "Live Leaderboard", "Sorted Set Update", "cached", "Instant UI"),
                n("alert", 84, 74, "Anomaly Detector", "Flags Cheating Fast", "active", "< 2s"),
              ],
              packets: [
                p("kafka", "flink", "request", "Submission Stream"),
                p("flink", "redis", "response", "Top-50 Score ✓"),
                p("flink", "alert", "response", "Spike Check"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Late Mobile Events & Watermarks",
              explanation:
                "A student loses subway Wi-Fi for 90 seconds, so their `12:00:45` event arrives at `12:02:15`. Watermarks define how long a window stays open for stragglers before finalizing (or emitting late-update corrections).",
              calloutTitle: "Watch out",
              callout:
                "Pair Kafka replayable offsets with idempotent upserts (`ON CONFLICT DO UPDATE`) so reprocessing historical data after a bugfix never double-counts!",
              whatChanged: [
                "+ Added 2-min Watermark + allowed lateness window",
                "+ Sink uses idempotent UPSERT keyed by (window_ts, user_id)",
              ],
              telemetry: [
                t("Watermark", "2 min Grace", "ok"),
                t("Late Events", "Captured ✓", "ok"),
                t("Reprocess Safe", "Idempotent", "ok"),
                t("Double Counts", "0", "ok"),
              ],
              nodes: [
                n("late", 15, 50, "Offline Mobile", "Arrives +90s Late", "active", "ts=12:00:45"),
                n("wm", 50, 50, "Watermark Guard", "Holds 2m Grace", "added", "Allowed"),
                n("sink", 84, 50, "Warehouse Sink", "Idempotent UPSERT", "cached", "Exact Count ✓"),
              ],
              packets: [
                p("late", "wm", "request", "Delayed ts=12:00:45"),
                p("wm", "sink", "response", "UPSERT Window ✓"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 7,
      title: "Security",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-32-authentication",
          moduleNumber: 7,
          title: "Authentication",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Verify identity with Password Hashing (Argon2/bcrypt), Stateful Sessions, and Short-Lived JWTs",
            "Use Access Token (15m) + Refresh Token Rotation inside HttpOnly Secure Cookies",
            "Integrate OAuth2 / OIDC PKCE flows cleanly without storing GitHub passwords",
          ],
          packetLegend: [
            { kind: "handshake", label: "Login / OAuth PKCE" },
            { kind: "request", label: "Authenticated Call" },
            { kind: "response", label: "Token Verified" },
            { kind: "failed", label: "Revoked / Stolen Token" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Login Checks Argon2 Hash & Issues HttpOnly Session / Token",
              explanation:
                "RoleLoop never compares plaintext passwords: login computes a slow salted Argon2id / bcrypt hash, then issues an `HttpOnly; Secure; SameSite=Lax` cookie so JavaScript XSS cannot steal it.",
              calloutTitle: "Good to know",
              callout:
                "Storing JWTs in `localStorage` exposes tokens to any compromised npm package via XSS; prefer HttpOnly cookies.",
              whatChanged: [
                "+ Argon2id verifies salted password hash safely",
                "+ HttpOnly + SameSite=Lax cookie issued to browser",
              ],
              telemetry: [
                t("Hash Algo", "Argon2id", "ok"),
                t("Cookie Flags", "HttpOnly+Secure", "ok"),
                t("XSS Theft", "Blocked ✓", "ok"),
                t("Login p95", "65 ms", "ok"),
              ],
              nodes: [
                n("user", 15, 50, "Student Browser", "Posts Credentials", "active", "HTTPS"),
                n("auth", 50, 50, "Auth Service", "Argon2id + Cookie", "added", "65ms"),
                n("db", 84, 50, "Users Table", "Salted Hash Only", "cached", "Zero Plaintext"),
              ],
              packets: [
                p("user", "auth", "handshake", "POST /auth/login"),
                p("auth", "db", "request", "Verify Hash"),
                p("auth", "user", "response", "Set-Cookie HttpOnly ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Short 15-Min Access Token + Rotating Refresh Token",
              explanation:
                "Every API gateway verifies the 15-minute JWT signature locally in 0.2ms without hitting DB. When it expires, `/auth/refresh` exchanges a one-time Refresh Token tracked in Redis.",
              calloutTitle: "Key idea",
              callout:
                "Short access TTL limits damage if leaked; refresh rotation detects stolen token reuse and revokes the entire family immediately.",
              whatChanged: [
                "+ 15m Stateless JWT verified at Gateway (0.2ms)",
                "+ Refresh token rotates once per use via Redis allowlist",
              ],
              telemetry: [
                t("Access TTL", "15 min", "ok"),
                t("Verify Cost", "0.2 ms Local", "ok"),
                t("Revocation", "Refresh Family", "ok"),
                t("Healthy", "Stateless + Safe", "ok"),
              ],
              nodes: [
                n("user", 15, 50, "Student Browser", "Bearer 15m JWT", "cached", "Auto Refresh"),
                n("gw", 50, 28, "API Gateway", "Verifies JWKS PubKey", "active", "0.2ms"),
                n("redis", 50, 74, "Refresh Store", "One-Time Rotation", "added", "Revocable"),
                n("api", 84, 28, "Sprint API", "Trusts Verified Claims", "active", "Fast"),
              ],
              packets: [
                p("user", "gw", "request", "JWT (15m)"),
                p("gw", "api", "response", "Verified sub=u_42 ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Reused Refresh Token Signals Theft — Revoke Family!",
              explanation:
                "If attacker replays Refresh Token R1 after the student already rotated R1 -> R2, the auth server flags replay immediately and revokes R2 too, forcing clean re-login.",
              calloutTitle: "Watch out",
              callout:
                "Also enforce PKCE (`code_verifier`) on GitHub/OIDC OAuth callbacks so authorization codes cannot be hijacked in transit.",
              whatChanged: [
                "~ Replay of spent Refresh Token R1 detected",
                "+ Entire session family revoked & user alerted",
              ],
              telemetry: [
                t("Replay Check", "Triggered!", "warn"),
                t("Session R2", "Revoked ✓", "ok"),
                t("OAuth Mode", "OIDC + PKCE", "ok"),
                t("Account Safe", "Protected ✓", "ok"),
              ],
              nodes: [
                n("thief", 15, 30, "Attacker", "Replays Old R1", "hot", "Detected!"),
                n("auth", 52, 50, "Refresh Guard", "R1 Already Spent!", "added", "Revoke All"),
                n("redis", 84, 50, "Token Family", "R1 + R2 Invalidated", "cached", "Session Killed"),
              ],
              packets: [
                p("thief", "auth", "failed", "Replay R1 -> 401"),
                p("auth", "redis", "request", "DEL family:u_42"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-33-authorization",
          moduleNumber: 7,
          title: "Authorization",
          duration: "7 min",
          difficulty: "Intermediate",
          goals: [
            "Separate Authentication ('Who are you?') from Authorization ('Can you edit Story #99?')",
            "Combine RBAC (Student / Mentor / Admin roles) with ownership checks against IDOR leaks",
            "Enforce multi-tenant `institution_id` scoping at the database query layer",
          ],
          packetLegend: [
            { kind: "request", label: "Resource Request" },
            { kind: "response", label: "Authorized 200" },
            { kind: "failed", label: "403 Forbidden (IDOR Blocked)" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. IDOR Vulnerability: Checking Login Without Checking Ownership",
              explanation:
                "Aarav changes `/api/submissions/101` to `/api/submissions/102` in DevTools. Because the handler only checked `if (!user) return 401` and forgot ownership, he views Priya's private feedback!",
              calloutTitle: "Watch out",
              callout:
                "Broken Object Level Authorization (BOLA / IDOR) is the #1 API security flaw in production apps.",
              whatChanged: [
                "~ Endpoint checked valid JWT, skipped owner/tenant check",
                "- Cross-student private data leaked via sequential ID",
              ],
              telemetry: [
                t("AuthN", "Passed (401 OK)", "ok"),
                t("AuthZ Check", "Missing!", "bad"),
                t("Tenant Leak", "CRITICAL", "bad"),
                t("OWASP Rank", "#1 API Risk", "bad"),
              ],
              nodes: [
                n("aarav", 15, 50, "Aarav (Student A)", "Requests /sub/102", "hot", "ID Tamper"),
                n("api", 50, 50, "Naive Handler", "SELECT * WHERE id=102", "hot", "No Owner Guard"),
                n("db", 84, 50, "PostgreSQL", "Returns Priya's Row!", "hot", "DATA LEAK"),
              ],
              packets: [
                p("aarav", "api", "request", "GET /sub/102"),
                p("db", "aarav", "failed", "Leaked Priya Data!"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Enforce RBAC + Tenant + Resource Ownership Guard Together",
              explanation:
                "Every query scopes explicitly by `institution_id = session.institutionId` AND verifies role (`mentor` of that cohort OR `owner_id === session.userId`), returning `403 Forbidden` otherwise.",
              calloutTitle: "Key idea",
              callout:
                "Put tenant/owner filters directly inside repository queries (and PostgreSQL Row-Level Security) so a missed `if` statement cannot leak rows.",
              whatChanged: [
                "+ Added RBAC role matrix + owner/institution predicate",
                "+ Cross-tenant / foreign ID access blocked with HTTP 403",
              ],
              telemetry: [
                t("RBAC Policy", "Enforced", "ok"),
                t("Tenant Scope", "institution_id", "ok"),
                t("Foreign Probe", "403 Blocked ✓", "ok"),
                t("DB RLS", "Defense-in-Depth", "ok"),
              ],
              nodes: [
                n("aarav", 15, 50, "Aarav (Student A)", "Probes /sub/102", "active", "Blocked 403"),
                n("authz", 50, 50, "Policy + Repo Guard", "role || owner && tenant", "added", "Strict Gate"),
                n("db", 84, 50, "PostgreSQL RLS", "WHERE inst_id=$1", "cached", "Zero Leaks ✓"),
              ],
              packets: [
                p("aarav", "authz", "request", "GET /sub/102"),
                p("authz", "aarav", "failed", "403 Forbidden ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Central Policy Engine (ReBAC / OPA) Scales Complex Permissions",
              explanation:
                "When permissions grow beyond roles ('Mentor of Group 3 OR Recruiter invited to Institution X'), centralize rules in a fast policy engine or relationship graph so microservices never duplicate logic.",
              calloutTitle: "Good to know",
              callout:
                "Default-deny every new route (`allow = false`) so unconfigured endpoints never silently open to public callers.",
              whatChanged: [
                "+ Centralized ReBAC/OPA decision check (<1ms)",
                "+ Default-deny policy enforced in route middleware",
              ],
              telemetry: [
                t("Eval Latency", "0.8 ms", "ok"),
                t("Default Rule", "DENY ALL", "ok"),
                t("Audit Log", "Every 403 Logged", "ok"),
                t("Healthy", "Zero Trust ✓", "ok"),
              ],
              nodes: [
                n("gw", 15, 50, "API Gateway", "Default Deny", "active", "Safe"),
                n("opa", 50, 50, "Policy Engine", "RBAC + ABAC/ReBAC", "added", "0.8ms Eval"),
                n("svc", 84, 50, "Domain Services", "Clean Business Code", "cached", "Protected ✓"),
              ],
              packets: [
                p("gw", "opa", "request", "Check(user, edit, story)"),
                p("opa", "gw", "response", "Allow ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-34-encryption-secrets",
          moduleNumber: 7,
          title: "Encryption & Secrets",
          duration: "7 min",
          difficulty: "Intermediate",
          goals: [
            "Protect data in transit (TLS 1.3) and at rest (AES-256 KMS envelope encryption)",
            "Keep API keys out of Git commits using Secrets Managers & short-lived OIDC IAM roles",
            "Rotate compromised credentials with zero downtime via dual-key grace windows",
          ],
          packetLegend: [
            { kind: "handshake", label: "TLS / KMS Key" },
            { kind: "request", label: "Encrypted Channel" },
            { kind: "response", label: "Seamless Verify" },
            { kind: "failed", label: "Leaked .env Key" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Hardcoded DB & JWT Keys in Git Expose Every Customer Record",
              explanation:
                "Committing `.env` secrets once into Git history lets automated scanners scrape your database credentials within 60 seconds of a public push—even if deleted in the next commit!",
              calloutTitle: "Watch out",
              callout:
                "Deleting a secret in a second commit leaves it permanently readable in `git log`—compromised keys must be rotated immediately.",
              whatChanged: [
                "~ Developer pushed DATABASE_URL in config.ts",
                "- Secret scanner alerted within 30s; DB exposed",
              ],
              telemetry: [
                t("Git Exposure", "LEAKED!", "bad"),
                t("Secret Rotation", "Manual Panic", "bad"),
                t("Transit", "Plain HTTP Internal", "warn"),
                t("At-Rest KMS", "Unencrypted", "warn"),
              ],
              nodes: [
                n("git", 15, 50, "Git Commit", "Hardcoded Secret!", "hot", "Exposed!"),
                n("bot", 50, 50, "Scraper Bot", "Finds Key in 30s", "hot", "BREACH"),
                n("db", 84, 50, "Prod Database", "Direct Access!", "hot", "Compromised"),
              ],
              packets: [
                p("git", "bot", "failed", "Scraped Secret Key"),
                p("bot", "db", "failed", "Unauthorized Dump"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. TLS Everywhere + Envelope Encryption + Vault / OIDC Injection",
              explanation:
                "Secrets live in KMS/Secrets Manager and inject into container RAM at boot via short-lived OIDC IAM roles. Data moves over TLS 1.3 and encrypts on disk with AES-256 envelope keys.",
              calloutTitle: "Key idea",
              callout:
                "Envelope encryption wraps fast local Data Encryption Keys (DEKs) inside a cloud KMS Master Key that never leaves HSM hardware.",
              whatChanged: [
                "+ Pre-commit secret scan blocks accidental .env commits",
                "+ Runtime fetches secrets from KMS/Vault via IAM OIDC",
                "+ TLS 1.3 in transit + AES-256 KMS at rest",
              ],
              telemetry: [
                t("In Transit", "TLS 1.3", "ok"),
                t("At Rest", "AES-256 KMS", "ok"),
                t("Git Secrets", "0 (Gated)", "ok"),
                t("IAM Creds", "Short-Lived OIDC", "ok"),
              ],
              nodes: [
                n("git", 14, 50, "Git Repo", "Pre-Commit Blocked", "cached", "Zero Secrets"),
                n("vault", 48, 26, "Secrets / KMS", "Master Key in HSM", "added", "OIDC Auth"),
                n("app", 50, 74, "Runtime Pod", "Injected in RAM Only", "active", "TLS 1.3"),
                n("db", 84, 74, "Encrypted DB", "AES-256 Disk + TLS", "cached", "Protected ✓"),
              ],
              packets: [
                p("vault", "app", "handshake", "OIDC Short-Lived Key"),
                p("app", "db", "request", "TLS 1.3 + AES-256"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Zero-Downtime Key Rotation Using Dual-Key (`kid`) Verification",
              explanation:
                "To rotate a JWT signing key safely, sign new tokens with `kid: v2` while Auth gateways accept BOTH `v1` and `v2` from JWKS until all 15-minute `v1` tokens expire naturally.",
              calloutTitle: "Good to know",
              callout:
                "Dual-key overlapping windows let security teams rotate keys weekly without logging out active users.",
              whatChanged: [
                "+ Published JWKS containing active v1 + new v2 keys",
                "+ Zero user disruptions during automated key rotation",
              ],
              telemetry: [
                t("Active Keys", "v1 + v2 Overlap", "ok"),
                t("Forced Logouts", "0", "ok"),
                t("Rotation Freq", "Automated 30d", "ok"),
                t("Healthy", "Compliant ✓", "ok"),
              ],
              nodes: [
                n("kms", 16, 50, "Key Rotator", "Mints kid=v2", "added", "Automated"),
                n("jwks", 52, 50, "JWKS Endpoint", "Accepts v1 & v2", "cached", "Grace Window"),
                n("users", 84, 50, "Active Sessions", "0 Dropped Logins", "active", "Smooth ✓"),
              ],
              packets: [
                p("kms", "jwks", "handshake", "Publish v2 + Keep v1"),
                p("jwks", "users", "response", "Seamless Verify ✓"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 8,
      title: "Shipping",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-35-testing",
          moduleNumber: 8,
          title: "Testing",
          duration: "7 min",
          difficulty: "Beginner",
          goals: [
            "Balance the Testing Pyramid: fast Unit tests, real-DB Integration tests, and slim E2E smoke flows",
            "Use Testcontainers / Ephemeral DBs and deterministic mocks for flaky third-party webhooks",
            "Catch N+1 queries, race conditions, and schema regressions before code merges",
          ],
          packetLegend: [
            { kind: "request", label: "Test Suite Run" },
            { kind: "response", label: "Green Pass" },
            { kind: "failed", label: "Flaky / Slow Ice Cream Cone" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Inverted Pyramid: 120 Slow E2E Browser Tests Take 40 Minutes",
              explanation:
                "Relying only on giant browser E2E suites without fast unit/domain tests turns CI into a 40-minute lottery where random network hiccups cause false failures.",
              calloutTitle: "Watch out",
              callout:
                "Never mock out your own SQL/ORM layer inside integration tests—mocking SQL hides missing indexes and constraint bugs!",
              whatChanged: [
                "~ 120 UI E2E tests test every edge branch through browser",
                "- CI runs 40 min with 14% flaky retry rate",
              ],
              telemetry: [
                t("CI Duration", "40 min", "bad"),
                t("Flake Rate", "14%", "bad"),
                t("Unit Tests", "Too Few", "warn"),
                t("PR Velocity", "Blocked", "bad"),
              ],
              nodes: [
                n("pr", 15, 50, "Student PR", "Pushed Fix", "active", "Waiting"),
                n("e2e", 52, 50, "Giant E2E Suite", "120 Browser Specs", "hot", "40m Flaky!"),
                n("prod", 85, 50, "Main Branch", "Stalled Queue", "idle", "Slow"),
              ],
              packets: [
                p("pr", "e2e", "failed", "40m Timeout / Flake"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Fast Pyramid: 200 Unit (2s) + 40 Real-DB Integration (12s) + 8 E2E",
              explanation:
                "Test pure pricing/scoring logic in milliseconds with Vitest/pytest, hit an ephemeral PostgreSQL Testcontainer for API/SQL routes, and keep 8 crisp Playwright E2E checks for critical user journeys.",
              calloutTitle: "Key idea",
              callout:
                "Stub external third parties (Payment Gateway/GitHub OAuth) at the boundary while running real PostgreSQL + migrations locally in CI.",
              whatChanged: [
                "+ Split into Unit (2s) + Real-PG Integration (12s) + 8 E2E (45s)",
                "- Total CI pipeline drops 40 min -> 60 sec",
              ],
              telemetry: [
                t("Unit (200)", "2 sec", "ok"),
                t("Integration (40)", "12 sec", "ok"),
                t("E2E Smoke (8)", "45 sec", "ok"),
                t("Flake Rate", "< 0.5%", "ok"),
              ],
              nodes: [
                n("unit", 20, 26, "200 Unit Tests", "Pure Logic (2s)", "cached", "2s ✓"),
                n("int", 20, 74, "40 Real-DB Tests", "Postgres Container", "added", "12s ✓"),
                n("e2e", 58, 50, "8 Critical E2E", "Login -> Submit -> Grade", "active", "45s ✓"),
                n("merge", 86, 50, "Fast Merge Gate", "Total ~60s", "cached", "High Confidence"),
              ],
              packets: [
                p("unit", "merge", "response", "200 Passed ✓"),
                p("int", "merge", "response", "40 Passed ✓"),
                p("e2e", "merge", "response", "8 Passed ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Load & Chaos Tests Validate Scale Before Demo Day",
              explanation:
                "Run k6 load scripts against staging (e.g., 500 concurrent virtual students) to catch connection pool leaks and verify p95 latency stays under 100ms before real campus launch.",
              calloutTitle: "Good to know",
              callout:
                "Contract tests (OpenAPI / Pact) catch breaking JSON field renames between frontend and backend PRs automatically.",
              whatChanged: [
                "+ k6 load test simulates 500 concurrent exam users",
                "+ API contract check blocks breaking JSON changes",
              ],
              telemetry: [
                t("Staging Load", "500 VUs", "ok"),
                t("p95 Under Load", "68 ms", "ok"),
                t("Contract Check", "Passed ✓", "ok"),
                t("Healthy", "Release Ready", "ok"),
              ],
              nodes: [
                n("k6", 16, 50, "k6 Load Runner", "500 Virtual Users", "active", "Burst Sim"),
                n("stage", 52, 50, "Staging Cluster", "Mirrors Prod Config", "added", "68ms p95"),
                n("pass", 85, 50, "Go / No-Go Gate", "Zero Pool Leaks", "cached", "Approved ✓"),
              ],
              packets: [
                p("k6", "stage", "request", "500 VUs Burst"),
                p("stage", "pass", "response", "68ms p95 OK ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-36-cicd-deployments",
          moduleNumber: 8,
          title: "CI/CD & Deployments",
          duration: "8 min",
          difficulty: "Intermediate",
          goals: [
            "Automate Build -> Lint -> Typecheck -> Test -> Immutable Container Publish in CI",
            "Compare Rolling, Blue-Green, and Canary (1% -> 10% -> 100%) deploy strategies",
            "Design backward-compatible Expand-Contract DB migrations so instant rollback never breaks",
          ],
          packetLegend: [
            { kind: "request", label: "Deploy / Canary Traffic" },
            { kind: "response", label: "Healthy Shift" },
            { kind: "failed", label: "Canary Error -> Auto Rollback" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Big-Bang In-Place Deploy Drops Live Connections & Traps Rollback",
              explanation:
                "Stopping the server to `git pull && npm run build` takes the site down for 3 minutes—and dropping an old DB column in the same deploy crashes any rollback attempt!",
              calloutTitle: "Watch out",
              callout:
                "Always decouple destructive schema drops from code deploys using Expand-and-Contract migrations.",
              whatChanged: [
                "~ Stop-the-world deploy causes 3-min outage",
                "- Destructive ALTER DROP COLUMN breaks instant rollback",
              ],
              telemetry: [
                t("Downtime", "3m 10s", "bad"),
                t("Rollback Safe", "NO (Broken DB)", "bad"),
                t("Blast Radius", "100% Users", "bad"),
                t("Healthy", "0 / 2", "bad"),
              ],
              nodes: [
                n("users", 15, 50, "Live Students", "502 Bad Gateway", "hot", "Dropped!"),
                n("box", 55, 50, "Single Server", "Rebuilding Live...", "hot", "DOWN 3m"),
              ],
              packets: [
                p("users", "box", "failed", "502 During Rebuild"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Canary Rollout Sends 5% Traffic First & Watches Error Metrics",
              explanation:
                "CI builds an immutable Docker digest (`sha-9f2a`). CD spins up v2 alongside v1, shifts 5% of traffic to v2, checks HTTP 5xx and p95 latency for 3 minutes, then promotes to 100%.",
              calloutTitle: "Key idea",
              callout:
                "Feature flags let you deploy dark code safely at 0% exposure and flip features on per campus cohort without redeploying.",
              whatChanged: [
                "+ Immutable artifact built once in CI",
                "+ Canary v2 validates on 5% traffic with zero errors",
              ],
              telemetry: [
                t("Downtime", "0 sec", "ok"),
                t("Canary Slice", "5% -> 100%", "ok"),
                t("v2 5xx Rate", "0.00%", "ok"),
                t("Healthy", "v2 Promoted ✓", "ok"),
              ],
              nodes: [
                n("lb", 15, 50, "Load Balancer", "Weighted Split", "active", "Zero Drops"),
                n("v1", 55, 28, "Stable v1 Fleet", "95% Traffic", "idle", "Ready Backup"),
                n("v2", 55, 72, "Canary v2 Pod", "5% -> 100%", "added", "0.00% Err"),
                n("prom", 86, 72, "Auto Gate", "Checks 5xx & p95", "cached", "Passed ✓"),
              ],
              packets: [
                p("lb", "v1", "response", "95% Safe"),
                p("lb", "v2", "request", "5% Canary"),
                p("v2", "prom", "response", "Metrics Green ✓"),
              ],
            }),
            step({
              tag: "WATCH OUT",
              title: "3. Watch Out: Canary Spikes 5xx -> Instant Automated Rollback in 8s",
              explanation:
                "If v2 canary throws 3% HTTP 500s, the controller immediately drains v2 back to 0% in 8 seconds while v1 (already warm!) keeps serving 100% of users seamlessly.",
              calloutTitle: "Good to know",
              callout:
                "Because DB migrations used Expand-Contract (adding nullable `new_col` without deleting `old_col` yet), v1 continues running cleanly after rollback!",
              whatChanged: [
                "~ Canary v2 triggered 3.2% HTTP 500 spike",
                "+ Auto-rollback shifted 100% back to warm v1 in 8s",
              ],
              telemetry: [
                t("v2 Error Spike", "3.2% (Aborted)", "bad"),
                t("Rollback Time", "8 sec", "ok"),
                t("Users Impacted", "< 0.1%", "ok"),
                t("Healthy", "v1 Serving 100%", "ok"),
              ],
              nodes: [
                n("lb", 15, 50, "Load Balancer", "Drains v2 -> 0%", "active", "Auto Guard"),
                n("v1", 58, 28, "Warm v1 Fleet", "Takes 100% Back", "cached", "0% Err ✓"),
                n("v2", 58, 72, "Bad Canary v2", "3.2% 500s — Halted", "hot", "ROLLED BACK"),
              ],
              packets: [
                p("v2", "lb", "failed", "500 Spike -> Abort"),
                p("lb", "v1", "response", "100% Back to v1 ✓"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 9,
      title: "Whole Systems",
      lessons: [
        {
          kind: "sysdesign",
          id: "sd-37-hld-lld",
          moduleNumber: 9,
          title: "HLD & LLD",
          duration: "10 min",
          difficulty: "Intermediate",
          goals: [
            "Structure any 45-minute System Design interview cleanly in 4 steps (Scope -> Math -> HLD -> Deep Dive)",
            "Separate High-Level Architecture (HLD boxes, queues, DBs) from Low-Level Design (interfaces, schemas, patterns)",
            "Justify every tradeoff numerically using read/write ratios and failure modes",
          ],
          packetLegend: [
            { kind: "request", label: "Design Flow" },
            { kind: "response", label: "Verified Contract" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Clarify Functional Scope, Non-Functional SLAs & Napkin Math First",
              explanation:
                "Never jump straight to drawing Kubernetes boxes! Spend 5 minutes locking core features, read:write ratio, latency SLO (`p95 < 100ms`), and 5-year storage math.",
              calloutTitle: "Good to know",
              callout:
                "Interviewers grade whether your design fits the stated constraints—100 RPS needs a very different HLD than 100k RPS.",
              whatChanged: [
                "+ Locked 3 core APIs + p95 < 100ms SLA",
                "+ Sized peak QPS and 5-year storage upfront",
              ],
              telemetry: [
                t("Phase 1", "Requirements", "ok"),
                t("Phase 2", "Capacity Math", "ok"),
                t("Read:Write", "100 : 1", "ok"),
                t("Target p95", "< 100 ms", "ok"),
              ],
              nodes: [
                n("scope", 16, 50, "1. Scope & SLAs", "3 Core Flows", "active", "5 min"),
                n("math", 50, 50, "2. Napkin Math", "RPS + Storage + RAM", "added", "5 min"),
                n("hld", 84, 50, "3. HLD Blueprint", "Boxes Follow Math", "cached", "15 min"),
              ],
              packets: [
                p("scope", "math", "request", "Constraints"),
                p("math", "hld", "response", "Right-Sized Stack ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. HLD Draws Data Flow Across Gateways, Services, Caches & Stores",
              explanation:
                "Trace the happy read path AND write path end-to-end across CDN -> LB -> API -> Cache -> DB / Queue, annotating exact protocols and schemas.",
              calloutTitle: "Key idea",
              callout:
                "Walk a concrete packet from user tap to DB write and back—gaps in your HLD jump out immediately when you trace real payloads.",
              whatChanged: [
                "+ Traced Read path (CDN -> Redis -> Replica)",
                "+ Traced Write path (API -> Primary -> Async Queue)",
              ],
              telemetry: [
                t("Read Path", "CDN + Redis", "ok"),
                t("Write Path", "Primary + Queue", "ok"),
                t("DB Schema", "Indexed Keys", "ok"),
                t("SPOFs", "Eliminated ✓", "ok"),
              ],
              nodes: [
                n("gw", 14, 50, "Gateway / LB", "Auth + Rate Limit", "active", "HLD Entry"),
                n("api", 48, 28, "Domain Service", "Stateless Compute", "active", "API"),
                n("cache", 48, 72, "Redis Cache", "Hot Reads 2ms", "cached", "98% Hit"),
                n("db", 84, 50, "Sharded DB + Queue", "Durable Storage", "added", "ACID + Async"),
              ],
              packets: [
                p("gw", "api", "request", "Write Path"),
                p("api", "cache", "response", "Hot Read ✓"),
                p("api", "db", "request", "Persist + Enqueue"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. LLD Zooms Into Classes, State Machines, Locking & Failure Recovery",
              explanation:
                "Low-Level Design defines clean interfaces (`RateLimiter`, `StorageRepo`), database tables with composite indexes, concurrency guards (`version` / idempotency keys), and bottlenecks at 10x scale.",
              calloutTitle: "Watch out",
              callout:
                "Always reserve the final 10 minutes to address hot keys, failover, monitoring, and schema evolution—that separates senior answers from textbook diagrams.",
              whatChanged: [
                "+ Defined clean LLD Strategy interfaces & SQL indexes",
                "+ Added 10x bottleneck checks (hot shard, DLQ, circuit breaker)",
              ],
              telemetry: [
                t("LLD Contracts", "Interfaces + SQL", "ok"),
                t("Concurrency", "Idempotent + Lock", "ok"),
                t("Bottlenecks", "Mitigated ✓", "ok"),
                t("Interview Ready", "4 / 4 Phases ✓", "ok"),
              ],
              nodes: [
                n("hld", 16, 50, "HLD Boxes", "System Topology", "active", "Macro"),
                n("lld", 52, 50, "LLD Contracts", "Classes + Indexes + Locks", "added", "Micro"),
                n("edge", 84, 50, "10x Deep Dive", "Hot Keys + Failover", "cached", "Senior Level ✓"),
              ],
              packets: [
                p("hld", "lld", "request", "Zoom Into Service"),
                p("lld", "edge", "response", "Production Hardened ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-38-url-shortener",
          moduleNumber: 9,
          title: "Design a URL Shortener",
          duration: "12 min",
          difficulty: "Intermediate",
          goals: [
            "Size 100M monthly shortened URLs into Base62 short codes (`role.lp/k9X2mQ`)",
            "Deliver sub-15ms `301`/`302` redirects using Redis cache + Read Replicas",
            "Mint collision-free short codes without database locks using pre-allocated key ranges",
          ],
          packetLegend: [
            { kind: "request", label: "Shorten / Redirect" },
            { kind: "response", label: "302 + Cache Hit" },
            { kind: "miss", label: "Cache Miss -> DB" },
            { kind: "heavy", label: "Async Analytics Click" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. Capacity Math & Base62 7-Char Namespace (3.5 Trillion Codes)",
              explanation:
                "With 100M new URLs/month and 100:1 read-to-write ratio (~4,000 redirects/sec peak), 7 Base62 chars (`[a-zA-Z0-9]^7`) yield 3.5 trillion unique codes—lasting >1,000 years!",
              calloutTitle: "Good to know",
              callout:
                "Use HTTP `302 Found` if you need accurate click analytics (browser always hits your redirector), or `301 Moved Permanently` when minimizing server load matters most.",
              whatChanged: [
                "+ Chose 7-char Base62 keyspace (3.52T unique codes)",
                "~ 5-year row storage: 6B URLs * 500B = ~3 TB",
              ],
              telemetry: [
                t("Redirect", "302 Analytics", "ok"),
                t("Lookups", "4,000 / sec", "ok"),
                t("Codes", "Base62 (3.5T)", "ok"),
                t("Storage", "3 TB / 5 yrs", "ok"),
              ],
              nodes: [
                n("user", 15, 50, "Link Creator", "POST /shorten", "active", "40 write/s"),
                n("api", 50, 50, "Shortener API", "Base62 Encoder", "added", "7 Chars"),
                n("db", 84, 50, "URL Store", "code PK -> long_url", "cached", "3 TB / 5y"),
              ],
              packets: [
                p("user", "api", "request", "POST /shorten"),
                p("api", "db", "response", "Save k9X2mQ1 ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Pre-Allocated Key Range Service Avoids Random Hash Collisions",
              explanation:
                "Hashing + checking `EXISTS` wastes DB round trips and collides under concurrency. Instead, a lightweight Key Generation Service (KGS) assigns disjoint counter blocks (e.g., `10M..11M`) into each app node's local RAM!",
              calloutTitle: "Key idea",
              callout:
                "Encoding sequential range counters via Base62 (optionally XOR-scrambled so URLs look unpredictable) gives 0 collisions and 0 network hops per mint!",
              whatChanged: [
                "+ Added Key Range Allocator handing 100k-ID blocks to workers",
                "- Eliminated collision-retry DB queries completely",
              ],
              telemetry: [
                t("Redirect", "Ready", "ok"),
                t("Lookups", "0 Collisions", "ok"),
                t("Codes", "Local Block RAM", "ok"),
                t("Write p95", "4 ms", "ok"),
              ],
              nodes: [
                n("kgs", 16, 26, "Key Range Svc", "Hands 100k Blocks", "added", "Zero Collide"),
                n("w1", 52, 26, "API Node 1", "Block [1M..1.1M]", "active", "0.01ms Mint"),
                n("w2", 52, 74, "API Node 2", "Block [1.1M..1.2M]", "active", "0.01ms Mint"),
                n("db", 85, 50, "Sharded DB", "Shard by code", "cached", "4ms Insert"),
              ],
              packets: [
                p("kgs", "w1", "response", "Lease 1M..1.1M"),
                p("w1", "db", "request", "INSERT unique code"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Redis Cache + Edge Redirects Serve Viral Links in 6ms",
              explanation:
                "Top 20% of viral links drive 80% of clicks (Zipf distribution). Caching hot `code -> long_url` mappings in Redis answers 4,000+ redirects/sec in 2ms while async Kafka clicks count analytics off-path!",
              calloutTitle: "Watch out",
              callout:
                "Protect DB against random 404 brute-force cache misses with a Bloom Filter or negative-cache TTL (`NOT_FOUND` cached for 60s).",
              whatChanged: [
                "+ Redis caches hot 20% codes (95% redirect cache hit)",
                "+ Click telemetry emitted asynchronously via Kafka",
                "+ Bloom filter / negative cache blocks 404 DB floods",
              ],
              telemetry: [
                t("Redirect", "6 ms p95 ✓", "ok"),
                t("Lookups", "95% Redis Hit", "ok"),
                t("Codes", "Bloom Guarded", "ok"),
                t("Storage", "Async Analytics", "ok"),
              ],
              nodes: [
                n("clicker", 14, 50, "4k Clicks/sec", "GET /k9X2mQ1", "active", "6ms Redirect"),
                n("api", 42, 50, "Redirector", "Bloom + Redis Check", "cached", "302 Found"),
                n("redis", 76, 24, "Redis Cluster", "Hot URLs in RAM", "added", "95% Hit (2ms)"),
                n("kafka", 76, 76, "Click Stream", "Async Counter", "active", "Off Critical Path"),
              ],
              packets: [
                p("clicker", "api", "request", "GET /k9X2mQ1"),
                p("api", "redis", "response", "HIT long_url 2ms"),
                p("api", "kafka", "heavy", "Async ClickEvent"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-39-news-feed",
          moduleNumber: 9,
          title: "Design a News Feed",
          duration: "14 min",
          difficulty: "Advanced",
          goals: [
            "Compare Fan-out-on-Write (Push) vs Fan-out-on-Read (Pull) for social & cohort feeds",
            "Solve the 'Celebrity / Dean Broadcast' problem with a Hybrid Push + Pull feed",
            "Use cursor-based pagination and Redis sorted-set timelines for fast infinite scroll",
          ],
          packetLegend: [
            { kind: "request", label: "Publish / Fetch Feed" },
            { kind: "response", label: "Timeline Push / Merge" },
            { kind: "heavy", label: "Celebrity Fan-Out Storm" },
          ],
          steps: [
            step({
              tag: "PROBLEM",
              title: "1. Fan-Out-on-Read (SQL JOIN) Dies When Users Follow 500 People",
              explanation:
                "Querying `SELECT * FROM posts WHERE author_id IN (SELECT followee_id FROM follows...) ORDER BY created_at DESC` joins millions of rows on every single feed refresh!",
              calloutTitle: "Watch out",
              callout:
                "Computing timelines dynamically on read burns DB CPU whenever 10k students open the feed together.",
              whatChanged: [
                "~ Feed refresh executes expensive multi-author SQL JOIN",
                "- Read p95 spikes to 850ms under 5,000 concurrent users",
              ],
              telemetry: [
                t("Users", "5,000 Active", "warn"),
                t("Read RPS", "2,000 / s", "warn"),
                t("Feed p95", "850 ms", "bad"),
                t("DB CPU", "93% HOT", "bad"),
              ],
              nodes: [
                n("reader", 15, 50, "5k Feed Readers", "Pull Refresh", "active", "850ms Wait"),
                n("api", 48, 50, "Feed API", "Heavy IN() Query", "hot", "Blocked"),
                n("db", 84, 50, "PostgreSQL", "Joins 500 Authors", "hot", "93% HOT"),
              ],
              packets: [
                p("reader", "api", "request", "GET /feed"),
                p("api", "db", "heavy", "Expensive Fan-Out Join"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Fan-Out-on-Write Precomputes Redis Inbox Timelines",
              explanation:
                "When Aarav posts a sprint update to his 40 squadmates, async workers push `(post_id, timestamp)` into those 40 Redis Sorted Sets (`ZADD feed:uid ts post_id`). Reading `/feed` takes 4ms!",
              calloutTitle: "Key idea",
              callout:
                "Pre-materializing lightweight post IDs into Redis per-user feeds trades cheap async background writes for instant 4ms reads.",
              whatChanged: [
                "+ Added Async Fan-Out Worker pushing post_ids to Redis ZSETs",
                "- Feed read p95 drops 850ms -> 4ms (cursor paginated)",
              ],
              telemetry: [
                t("Feed Read p95", "4 ms", "ok"),
                t("Redis Feed", "Top 500 IDs/user", "ok"),
                t("Hydration", "Batch MGET Posts", "ok"),
                t("DB CPU", "14%", "ok"),
              ],
              nodes: [
                n("author", 14, 30, "Aarav Posts", "40 Followers", "active", "202 Accepted"),
                n("worker", 46, 30, "Fan-Out Worker", "ZADD 40 Timelines", "added", "Async 12ms"),
                n("redis", 82, 50, "Redis Feed ZSETs", "Precomputed IDs", "cached", "4ms Read ✓"),
                n("reader", 14, 74, "Follower Reads", "GET /feed?cursor=...", "cached", "Instant 4ms"),
              ],
              packets: [
                p("author", "worker", "request", "PostCreated"),
                p("worker", "redis", "response", "ZADD 40 Inboxes"),
                p("reader", "redis", "response", "ZREVRANGE 20 IDs ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Hybrid Push + Pull Tames Mega-Creators (1M Followers)",
              explanation:
                "If a university Dean or celebrity with 1,000,000 followers posts, pushing 1M Redis writes takes minutes and wastes RAM for inactive users. Keep Push for normal users, and Pull celebrities at read time!",
              calloutTitle: "Good to know",
              callout:
                "Hybrid Fan-Out merges the user's pushed Redis inbox with top 2 followed celebrity timelines on read—fast writes AND fast reads.",
              whatChanged: [
                "+ Accounts > 10k followers marked pull-only (0 write fan-out)",
                "+ Feed API merges prebuilt inbox + cached celebrity posts at read",
              ],
              telemetry: [
                t("Normal Post", "Push Async", "ok"),
                t("Mega-Author", "Pull + Merge", "ok"),
                t("Write Lag", "< 50 ms", "ok"),
                t("Read p95", "18 ms ✓", "ok"),
              ],
              nodes: [
                n("norm", 15, 28, "Normal Authors", "Push to Redis ZSET", "active", "Fast Push"),
                n("celeb", 15, 72, "Dean (1M Users)", "Skip 1M Writes!", "added", "Pull Only"),
                n("merger", 55, 50, "Feed Merger", "K-Way Merge + Cursor", "cached", "18ms Total"),
                n("ui", 86, 50, "Student Feed", "Unified Ranked List", "cached", "Fresh ✓"),
              ],
              packets: [
                p("norm", "merger", "response", "Prebuilt Inbox"),
                p("celeb", "merger", "request", "Hot Celeb Cache"),
                p("merger", "ui", "response", "Merged Feed ✓"),
              ],
            }),
          ],
        },
        {
          kind: "sysdesign",
          id: "sd-40-chat-system",
          moduleNumber: 9,
          title: "Design a Chat System",
          duration: "14 min",
          difficulty: "Advanced",
          goals: [
            "Route 1-on-1 and group squad messages over persistent stateful WebSocket gateways",
            "Guarantee strict per-conversation ordering and offline catch-up via monotonic sequence IDs",
            "Scale presence heartbeats ('Online / Typing') without drowning the main message bus",
          ],
          packetLegend: [
            { kind: "handshake", label: "WS Connect / Presence" },
            { kind: "request", label: "Send Chat Msg" },
            { kind: "response", label: "Ack + Deliver" },
            { kind: "miss", label: "Offline -> Push Notif" },
          ],
          steps: [
            step({
              tag: "SETUP",
              title: "1. WebSocket Gateways Hold Persistent Connections + Route via Registry",
              explanation:
                "Each mobile/web client holds 1 WebSocket connection to an Edge Chat Gateway. A lightweight Redis session map (`user_id -> gateway_node`) lets Chat Service route messages to the recipient's live socket.",
              calloutTitle: "Good to know",
              callout:
                "Separate stateless Auth/History REST APIs from stateful WebSocket Gateways so each scales independently.",
              whatChanged: [
                "+ Added stateful WebSocket Gateway pool",
                "+ Redis tracks user_id -> active gateway_id mapping",
              ],
              telemetry: [
                t("Open Sockets", "100,000", "ok"),
                t("Delivery p95", "22 ms", "ok"),
                t("Presence Map", "Redis TTL 45s", "ok"),
                t("Healthy", "10 / 10 GWs", "ok"),
              ],
              nodes: [
                n("alice", 14, 28, "Alice Browser", "WS Connected", "active", "Online"),
                n("gw1", 44, 28, "WS Gateway 1", "Holds Alice", "active", "10k Conn"),
                n("svc", 76, 50, "Chat Router + Redis", "Finds Bob -> GW2", "added", "2ms Lookup"),
                n("gw2", 44, 72, "WS Gateway 2", "Holds Bob", "active", "10k Conn"),
                n("bob", 14, 72, "Bob Mobile", "Receives Live", "cached", "22ms ✓"),
              ],
              packets: [
                p("alice", "gw1", "request", "Send 'Ship PR?'"),
                p("gw1", "svc", "request", "Route to Bob"),
                p("svc", "gw2", "response", "Forward to GW2"),
                p("gw2", "bob", "response", "Delivered 22ms ✓"),
              ],
            }),
            step({
              tag: "TECHNIQUE",
              title: "2. Persist Messages Partitioned by `channel_id` With Monotonic Sequence IDs",
              explanation:
                "Before forwarding, Chat Service persists the message to a partitioned store (partition key `channel_id`, clustering key `message_id` Epoch64/ULID) and ACKs Alice (`✓ Sent`). Client retries carry a client UUID to deduplicate!",
              calloutTitle: "Key idea",
              callout:
                "Partitioning by `(channel_id, bucket_month)` keeps every chat scrollback as one sequential disk read—and prevents mega-channels from overflowing a single partition.",
              whatChanged: [
                "+ Durable write to partitioned message store before ACK",
                "+ Client idempotency_key prevents duplicate messages on shaky 4G",
              ],
              telemetry: [
                t("Partition Key", "channel_id:month", "ok"),
                t("Sort Order", "Monotonic ID", "ok"),
                t("Duplicates", "0 (Deduped)", "ok"),
                t("Write p95", "6 ms", "ok"),
              ],
              nodes: [
                n("svc", 16, 50, "Chat Service", "Dedupes client_msg_id", "active", "Ordered"),
                n("db", 54, 50, "Message Store", "PK(channel, month), CK(id)", "added", "6ms Append"),
                n("ack", 85, 50, "Delivery Receipt", "Sent ✓ -> Delivered ✓✓", "cached", "Synced"),
              ],
              packets: [
                p("svc", "db", "request", "Append Msg #8841"),
                p("db", "ack", "response", "ACK Sent ✓"),
              ],
            }),
            step({
              tag: "SCALE",
              title: "3. Offline Catch-Up, Push Notifications & Presence Throttling",
              explanation:
                "If Bob's socket is absent from Redis, Chat Service publishes an APNs/FCM Mobile Push notification; when Bob reconnects, his app fetches `GET /messages?after=last_seen_id`. Presence heartbeats run on a separate throttled pipeline so 'Online' flips never flood chat!",
              calloutTitle: "Watch out",
              callout:
                "For large 500-member channels, fetch roster lazily and broadcast via Fan-out worker—and throttle 'Alice is typing...' events to once every 3 seconds!",
              whatChanged: [
                "+ Offline users fall back to APNs / FCM push queue",
                "+ Reconnect syncs delta messages via after=last_seen_id",
                "+ Presence heartbeats isolated & debounced (30s TTL)",
              ],
              telemetry: [
                t("Offline Push", "APNs / FCM", "ok"),
                t("Sync Catch-Up", "Delta Cursor", "ok"),
                t("Presence Fanout", "Lazy Fetch", "ok"),
                t("Healthy", "Production Ready ✓", "ok"),
              ],
              nodes: [
                n("svc", 15, 50, "Chat Router", "Bob Offline in Redis", "active", "Fallback"),
                n("push", 52, 26, "Push Worker", "FCM / APNs Alert", "added", "Mobile Wake"),
                n("sync", 52, 74, "Sync Inbox API", "after=last_seen_id", "cached", "Zero Missed"),
                n("bob", 85, 50, "Bob Reconnects", "Gets Missed + Live", "cached", "Caught Up ✓"),
              ],
              packets: [
                p("svc", "push", "miss", "Bob Offline -> Push"),
                p("sync", "bob", "response", "Delta Catch-Up ✓"),
              ],
            }),
          ],
        },
      ],
    },
  ],
};
