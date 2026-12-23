import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
  TelemetryCardSpec,
  VisualTrack,
} from "./types";

const st = (
  id: string,
  label: string,
  sub: string,
  state: AppliedStep["stages"][number]["state"],
  badge?: string
): AppliedStep["stages"][number] => ({
  id,
  label,
  sub,
  state,
  ...(badge ? { badge } : {}),
});

const tm = (
  label: string,
  value: string,
  status: TelemetryCardSpec["status"] = "ok"
): TelemetryCardSpec => ({ label, value, status });

const kv = (
  key: string,
  val: string,
  highlight = false
): AppliedStep["stateInspect"][number] => ({
  key,
  val,
  ...(highlight ? { highlight: true } : {}),
});

const aStep = (s: AppliedStep): AppliedStep => s;

type StepSpec = {
  tag: AppliedStep["tag"];
  title: string;
  explanation: string;
  caption?: string;
  keyIdea?: string;
  whatChanged?: string[];
  notice?: string;
  zones?: IsoFloorZone[];
  noteCard?: StageNoteCard;
  code: string;
  codeLang?: AppliedVisualLesson["codeLang"];
  activeLines: number[];
  packet: string;
  telemetry: TelemetryCardSpec[];
  stages: AppliedStep["stages"];
  inspect: Array<{ key: string; val: string; highlight?: boolean }>;
};

function makeBackendLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string | undefined,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "backend",
    id,
    moduleNumber,
    title,
    codeLang,
    ...(runnableSnippet ? { runnableSnippet } : {}),
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      ...(s.caption ? { caption: s.caption } : {}),
      ...(s.keyIdea ? { keyIdea: s.keyIdea } : {}),
      ...(s.whatChanged ? { whatChanged: s.whatChanged } : {}),
      ...(s.notice ? { notice: s.notice } : {}),
      ...(s.zones ? { zones: s.zones } : {}),
      ...(s.noteCard ? { noteCard: s.noteCard } : {}),
      code: s.code,
      ...(s.codeLang ? { codeLang: s.codeLang } : {}),
      activeLines: s.activeLines,
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect,
    })),
  };
}

function makeDevopsLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string | undefined,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "devops",
    id,
    moduleNumber,
    title,
    codeLang,
    ...(runnableSnippet ? { runnableSnippet } : {}),
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      ...(s.caption ? { caption: s.caption } : {}),
      ...(s.keyIdea ? { keyIdea: s.keyIdea } : {}),
      ...(s.whatChanged ? { whatChanged: s.whatChanged } : {}),
      ...(s.notice ? { notice: s.notice } : {}),
      ...(s.zones ? { zones: s.zones } : {}),
      ...(s.noteCard ? { noteCard: s.noteCard } : {}),
      code: s.code,
      ...(s.codeLang ? { codeLang: s.codeLang } : {}),
      activeLines: s.activeLines,
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect,
    })),
  };
}

const BACKEND_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "backend",
  name: "Backend Networking, APIs & Architecture",
  tagline:
    "TCP/UDP, HTTP/3, REST contracts, Microservices, Sagas, Resilience, OWASP & Data Center BGP/EVPN",
  color: "orange",
  modules: [
    {
      moduleNumber: 1,
      title: "Transport TCP & UDP",
      lessons: [
        makeBackendLesson(
          "be-00-what-is-backend-api-db",
          1,
          "What Is a Backend Server, API Request/Response & Database?",
          "python",
          `orders_db = {"SF-101": {"item": "Desk Lamp", "total": 799}}

def handle_get_order(order_id):
    order = orders_db.get(order_id)
    if not order:
        return {"status": 404, "error": "Order not found"}
    return {"status": 200, "data": order}

print(handle_get_order("SF-101"))
print(handle_get_order("SF-999"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Frontend Shows Screens; Backend Runs Secret Logic & Checks Permissions",
              explanation:
                "Your browser or phone app (Frontend) displays buttons and forms, but anyone can edit frontend code in DevTools! The Backend is a trusted server running 24/7 that checks login cookies, validates rules, and protects prices.",
              caption: "Frontend (Browser UI) -> HTTPS API Request -> Trusted Backend Server",
              keyIdea: "Never trust browser inputs—the Backend server is the single source of truth for rules and security.",
              whatChanged: [
                "Separated untrusted browser UI from trusted backend validation",
                "Verified user session and item price on the server before saving",
              ],
              notice: "Even if a user alters a button price in Chrome DevTools, the Backend recalculates the real total.",
              zones: [
                { id: "fe", label: "Browser Client", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "be", label: "Backend + DB", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              code: `# Frontend asks Backend over HTTPS:
# POST /api/orders  body: {"item_id": 103, "qty": 2}
def create_order(user, item_id, qty):
    if qty <= 0:
        return 400, {"error": "Quantity must be positive"}
    return 201, {"total": lookup_price(item_id) * qty}`,
              activeLines: [3, 4, 6],
              packet: "Request -> Validate -> Reply",
              telemetry: [
                tm("Frontend", "Draws UI", "ok"),
                tm("Backend", "Checks Rules", "ok"),
                tm("Trust", "Server-Side", "ok"),
              ],
              stages: [
                st("ui", "Browser UI", "Sends JSON request", "done"),
                st("api", "Backend API", "Checks auth & qty", "active", "Server"),
                st("res", "HTTP 201", "Returns verified order", "done"),
              ],
              inspect: [
                kv("client_role", "Display UI & send requests"),
                kv("server_role", "Auth, rules, price truth", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. API Request/Response Cycle + Permanent Storage in a Database",
              explanation:
                "An API is a clear menu of URLs (`GET /orders`, `POST /orders`) with JSON payloads. Because server RAM resets on restart, the Backend reads and writes permanent records inside a Database (like PostgreSQL or Redis).",
              keyIdea: "APIs carry structured JSON messages; Databases persist records safely across restarts.",
              whatChanged: [
                "Matched HTTP method + URL route to a backend handler function",
                "Fetched permanent order record from persistent database storage",
              ],
              notice: "2xx status codes mean success (200 OK, 201 Created); 4xx means client mistake (400, 404); 5xx means server crash.",
              code: `# API Route: GET /api/orders/SF-101
def get_order(order_id):
    record = db.find_by_id("orders", order_id)
    return (200, record) if record else (404, {"error": "Not found"})`,
              activeLines: [2, 3, 4],
              packet: "API Route -> DB Read -> 200 JSON",
              telemetry: [
                tm("Request", "GET /orders/SF-101", "ok"),
                tm("Storage", "Persistent DB", "ok"),
                tm("Response", "200 JSON", "ok"),
              ],
              stages: [
                st("req", "HTTP Request", "GET /orders/SF-101", "done"),
                st("srv", "API Handler", "Queries database", "active", "200 OK"),
                st("db", "Database", "Durable disk storage", "done"),
              ],
              inspect: [
                kv("status_200", "Found & returned JSON", true),
                kv("status_404", "Record missing"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Store State Only in Server Memory or Skip Timeouts!",
              explanation:
                "If you save carts in a plain Python dict on one server, restarting or adding a second server loses everyone's carts! Put shared state in a Database/Cache, and always set timeouts on outgoing calls.",
              keyIdea: "Keep Backend servers stateless by storing durable data in shared Databases.",
              whatChanged: [
                "Moved user session/cart data out of local RAM into shared database",
                "Added 3-second timeout guard on payment gateway call",
              ],
              notice: "Stateless backends let you scale from 1 server to 10 servers cleanly behind a load balancer.",
              code: `# Stateless Backend: store shared data in DB/Redis, not local RAM!
order = db.save_order(user_id=u.id, items=cart)
payment = gateway.charge(order.id, timeout_sec=3.0)`,
              activeLines: [2, 3],
              packet: "Stateless Server + Timeout",
              telemetry: [
                tm("Local RAM", "0 Shared State", "ok"),
                tm("Scale Out", "Multi-Server Ready", "ok"),
                tm("Timeout", "3.0s Guarded", "ok"),
              ],
              stages: [
                st("lb", "Any Server", "Stateless worker", "done"),
                st("db", "Shared DB", "Survives restarts", "active", "Durable"),
                st("gw", "Timeout 3s", "Never hangs forever", "done"),
              ],
              inspect: [
                kv("stateless_api", "true", true),
                kv("rpc_timeout", "3.0s"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-01-tcp-handshake-teardown",
          1,
          "TCP 3-Way Handshake & Teardown",
          "python",
          `seq_cli, seq_srv = 1000, 5000
print(f"1. Client -> SYN(seq={seq_cli})")
print(f"2. Server -> SYN-ACK(seq={seq_srv}, ack={seq_cli + 1})")
print(f"3. Client -> ACK(ack={seq_srv + 1}) => ESTABLISHED")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why TCP Needs a 3-Way Handshake (SYN -> SYN-ACK -> ACK)",
              explanation:
                "Before a single HTTP byte leaves your browser, TCP must verify both sides can hear each other AND agree on random starting sequence numbers (`ISN`). Client sends `SYN`, server replies `SYN-ACK`, client confirms `ACK`—establishing a reliable full-duplex pipe in 1 RTT.",
              caption: "SYN (Client ISN) -> SYN-ACK (Server ISN + Ack) -> ACK (ESTABLISHED Socket)",
              keyIdea: "The 3-way handshake synchronizes sequence numbers in both directions before application data flows.",
              whatChanged: [
                "Client picked random ISN=1000; server picked ISN=5000",
                "Both kernels allocated receive buffers and entered ESTABLISHED",
              ],
              notice: "With TCP Fast Open or HTTP/3 QUIC, initial app bytes can piggyback earlier to save handshake latency!",
              zones: [
                { id: "cli", label: "Client Socket", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "srv", label: "Server Accept Queue", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "TCP Handshake & Teardown States",
                kind: "cheatsheet",
                rows: [
                  { label: "SYN -> SYN-ACK", value: "Half-Open (SYN Backlog)", badge: "1 RTT" },
                  { label: "ESTABLISHED", value: "Full-Duplex Stream", badge: "Data" },
                  { label: "TIME_WAIT (60s)", value: "Active Closer Holds", badge: "Late Pkts" },
                ],
              },
              code: `# 3-Way TCP Handshake over the wire:
Client -> Server : SYN     seq=1000
Server -> Client : SYN-ACK seq=5000, ack=1001
Client -> Server : ACK     seq=1001, ack=5001  # ESTABLISHED!`,
              activeLines: [2, 3, 4],
              packet: "SYN -> SYN-ACK -> ACK",
              telemetry: [
                tm("Handshake", "1 RTT", "ok"),
                tm("State", "ESTABLISHED", "ok"),
                tm("Duplex", "2-Way Stream", "ok"),
              ],
              stages: [
                st("syn", "Client SYN", "seq=1000", "done"),
                st("sak", "Server SYN-ACK", "seq=5000 ack=1001", "active", "1 RTT"),
                st("est", "ESTABLISHED", "Ready for Data", "done"),
              ],
              inspect: [
                kv("client_isn", "1000", true),
                kv("server_isn", "5000"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. 4-Way FIN Teardown & Why `TIME_WAIT` Exists",
              explanation:
                "Because TCP is full-duplex, each direction closes independently (`FIN` -> `ACK`, then `FIN` -> `ACK`). The side that initiates the close enters `TIME_WAIT` for ~60 seconds (`2*MSL`) so stray delayed packets from the old connection don't corrupt a brand-new connection reusing the same port!",
              keyIdea: "`TIME_WAIT` prevents stale delayed packets from hijacking recycled TCP 4-tuples.",
              whatChanged: [
                "Client closed write side with `FIN`; server drained remaining bytes then sent `FIN`",
                "Initiator held `(srcPort, dstPort)` in `TIME_WAIT` for 60s safely",
              ],
              notice: "Let clients close connections—or reuse HTTP keepalive pools—so servers don't pile up 60,000 `TIME_WAIT` sockets!",
              code: `# 4-Way TCP Teardown:
Client -> Server : FIN          # Client done sending
Server -> Client : ACK          # CLOSE_WAIT while app flushes
Server -> Client : FIN -> ACK   # Initiator enters TIME_WAIT (2*MSL)`,
              activeLines: [2, 3, 4],
              packet: "FIN -> TIME_WAIT",
              telemetry: [
                tm("Teardown", "4-Way Clean", "ok"),
                tm("TIME_WAIT", "60s Guard", "ok"),
                tm("Stale Mixup", "0%", "ok"),
              ],
              stages: [
                st("f1", "FIN -> ACK", "Half-Closed", "done"),
                st("f2", "Server FIN", "Flush Buffers", "active", "Clean Close"),
                st("tw", "TIME_WAIT", "Protects Port", "done"),
              ],
              inspect: [
                kv("time_wait_sec", "60 (2*MSL)", true),
                kv("socket_reuse", "Protected"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: SYN Flood Exhaustion & Ephemeral Port Starvation",
              explanation:
                "Sending millions of spoofed `SYN` packets fills the server's `SYN_RECV` backlog queue unless SYN Cookies are enabled. And opening a fresh TCP socket per internal API call exhausts all 28,000 ephemeral ports (`TIME_WAIT` exhaustion)!",
              keyIdea: "Enable Linux SYN Cookies and reuse persistent HTTP keepalive connection pools between microservices.",
              whatChanged: [
                "Enabled HTTP/1.1 keepalive pooling between API and downstream service",
                "Active `TIME_WAIT` sockets dropped from 26,000 to 120",
              ],
              notice: "Also tune `somaxconn` and `tcp_max_syn_backlog` on high-RPS gateways so legitimate bursts aren't dropped.",
              code: `# Reuse persistent keepalive connections instead of 1 TCP handshake per RPC!
http_client = httpx.Client(limits=httpx.Limits(max_keepalive_connections=50))`,
              activeLines: [2],
              packet: "Keepalive Pool",
              telemetry: [
                tm("TIME_WAIT", "26k -> 120", "ok"),
                tm("SYN Cookies", "Enabled", "ok"),
                tm("RTT Saved", "100% Reuse", "ok"),
              ],
              stages: [
                st("bad", "1 Conn / Req", "26k TIME_WAIT!", "error", "Port Exhaust"),
                st("pol", "Keepalive Pool", "50 Warm Sockets", "active", "Reused"),
                st("ok", "Sub-ms RPC", "Zero Handshake", "done"),
              ],
              inspect: [
                kv("keepalive_pool", "50 sockets", true),
                kv("syn_cookies", "1 (Enabled)"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-02-tcp-reliability-flow-control",
          1,
          "Reliability & Flow Control",
          "python",
          `rwnd = 64000
in_flight = 48000
can_send = max(0, rwnd - in_flight)
print(f"Receiver window={rwnd}B | In-flight={in_flight}B | Allowed now={can_send}B")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Sequence Numbers, Cumulative ACKs & Retransmission",
              explanation:
                "IP networks drop and reorder packets freely. TCP numbers every byte (`seq`) so the receiver reassembles segments in exact order, sends cumulative `ACK`s, and triggers fast retransmission when 3 duplicate ACKs arrive (before the RTO timer even expires!).",
              keyIdea: "Sequence numbers + cumulative/selective ACKs turn an unreliable packet network into an ordered byte stream.",
              whatChanged: [
                "Packet #3 dropped in router; receiver buffered #4 and sent Dup ACK #2",
                "3 duplicate ACKs triggered Fast Retransmit in 1 RTT without waiting for timeout",
              ],
              notice: "Selective Acknowledgment (`SACK`) lets the receiver report exact received ranges so only the 1 lost packet resends!",
              code: `# Fast Retransmit + SACK recovery:
# Receiver gets seq 1, 2, [3 LOST], 4, 5 -> sends Dup ACK + SACK(4..5)
# Sender resends ONLY packet 3 immediately!`,
              activeLines: [2, 3],
              packet: "Fast Retransmit",
              telemetry: [
                tm("Loss Recovery", "Fast (3 Dup)", "ok"),
                tm("SACK", "Enabled", "ok"),
                tm("App Order", "100% Exact", "ok"),
              ],
              stages: [
                st("tx", "Send Pkt 1..5", "Pkt 3 Dropped", "done"),
                st("dup", "3x Dup ACK", "SACK(4..5)", "active", "Fast Trigger"),
                st("rx", "Resend Pkt 3", "Stream Ordered", "done"),
              ],
              inspect: [
                kv("recovery_mode", "Fast Retransmit + SACK", true),
                kv("byte_order", "Guaranteed"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Sliding Window & Receiver Flow Control (`rwnd`)",
              explanation:
                "If a fast 10 Gbps server blasts bytes faster than a slow mobile client can `read()` from its socket buffer, packets overflow and drop! TCP's Sliding Window lets the receiver advertise its free buffer space (`rwnd`) on every ACK so the sender never overwhelms the receiver.",
              keyIdea: "Flow control (`rwnd`) protects a slow receiver from being flooded by a fast sender.",
              whatChanged: [
                "Receiver buffer dropped to 8 KB -> advertised `rwnd = 8192` in ACK",
                "Sender automatically throttled in-flight window to <= 8 KB",
              ],
              notice: "On high-latency cross-ocean links (100ms RTT), Window Scaling (RFC 7323) expands `rwnd` beyond 64 KB up to megabytes!",
              code: `# Bandwidth-Delay Product (BDP): window needed to fill a 100ms pipe!
# 100 Mbps * 0.100s = 1.25 MB -> requires TCP Window Scaling (> 64KB)!`,
              activeLines: [2],
              packet: "Sliding rwnd",
              telemetry: [
                tm("Buffer Drop", "0%", "ok"),
                tm("Window Scale", "RFC 7323", "ok"),
                tm("Flow Guard", "rwnd Active", "ok"),
              ],
              stages: [
                st("snd", "10G Sender", "Checks rwnd", "done"),
                st("win", "Sliding Window", "In-Flight <= rwnd", "active", "Flow Safe"),
                st("rcv", "Mobile Client", "Zero Overflow", "done"),
              ],
              inspect: [
                kv("flow_control", "rwnd Sliding Window", true),
                kv("window_scaling", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Nagle + Delayed ACK 40ms Micro-Stalls & HoL Blocking",
              explanation:
                "Combining Nagle's algorithm (waiting to batch tiny writes) with Delayed ACK (waiting 40ms to ACK) causes mysterious 40ms stalls on every API/Redis call! Set `TCP_NODELAY` on latency-sensitive sockets—and remember TCP delivers 1 ordered stream, so 1 lost packet stalls ALL multiplexed HTTP/2 streams (Head-of-Line blocking).",
              keyIdea: "Enable `TCP_NODELAY` on API/DB sockets to kill 40ms Nagle stalls.",
              whatChanged: [
                "Set `TCP_NODELAY = 1` on backend RPC and Redis sockets",
                "Eliminated deterministic 40ms tail-latency pauses on small writes",
              ],
              notice: "Use `TCP_NODELAY` for interactive RPCs/APIs; leave Nagle only for unbuffered byte-at-a-time terminals.",
              code: `sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)  # Kill 40ms stalls!`,
              activeLines: [1],
              packet: "TCP_NODELAY",
              telemetry: [
                tm("40ms Stalls", "Eliminated", "ok"),
                tm("TCP_NODELAY", "1 (Active)", "ok"),
                tm("p99 Latency", "-38 ms", "ok"),
              ],
              stages: [
                st("bad", "Nagle + DelACK", "40ms Freeze!", "error", "Stall Bug"),
                st("nod", "TCP_NODELAY", "Flush Instant", "active", "Zero Wait"),
                st("ok", "Fast RPC", "Sub-ms Wire", "done"),
              ],
              inspect: [
                kv("tcp_nodelay", "1", true),
                kv("stall_eliminated_ms", "40"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-03-tcp-congestion-control",
          1,
          "Congestion Control (Slow Start, AIMD & BBR)",
          "python",
          `cwnd = 10  # Initial congestion window (segments)
ssthresh = 64
history = []
for rtt in range(1, 7):
    history.append((rtt, cwnd))
    cwnd = cwnd * 2 if cwnd < ssthresh else cwnd + 1
print("Slow Start -> AIMD cwnd growth:", history)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Flow Control (`rwnd`) vs Congestion Control (`cwnd`)",
              explanation:
                "Flow control (`rwnd`) prevents overwhelming the RECEIVER; Congestion control (`cwnd`) prevents overwhelming intermediate ROUTERS in the internet! Effective send window is `min(rwnd, cwnd)`.",
              keyIdea: "Senders probe network capacity via `cwnd` and cap in-flight bytes at `min(rwnd, cwnd)`.",
              whatChanged: [
                "Sender capped in-flight bytes to `min(rwnd, cwnd)`",
                "Protected congested core router queues from packet meltdown",
              ],
              notice: "Modern servers start with `IW10` (Initial Congestion Window = 10 segments ≈ 14.6 KB) so small JSON payloads finish in 1 RTT!",
              code: `# Effective TCP sending window:
max_in_flight = min(receiver_rwnd, congestion_cwnd)
# Initial window IW10 (~14.6 KB) fits most API JSON replies in 1 RTT!`,
              activeLines: [2, 3],
              packet: "min(rwnd, cwnd)",
              telemetry: [
                tm("Init Window", "IW10 (14.6KB)", "ok"),
                tm("Effective Cap", "min(rwnd,cwnd)", "ok"),
                tm("Router Collapse", "Prevented", "ok"),
              ],
              stages: [
                st("iw", "Start IW10", "14.6 KB Burst", "done"),
                st("cwn", "Probe cwnd", "min(rwnd,cwnd)", "active", "Adaptive"),
                st("net", "Core Routers", "No Meltdown", "done"),
              ],
              inspect: [
                kv("initial_cwnd", "10 segments", true),
                kv("effective_win", "min(rwnd, cwnd)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Slow Start, AIMD & Modern BBR Bottleneck Probing",
              explanation:
                "Loss-based algorithms (CUBIC) double `cwnd` each RTT during Slow Start, creep up linearly (+1/RTT), and slash `cwnd` on packet loss—which fills router buffers first (Bufferbloat!). BBR measures actual bottleneck bandwidth and min-RTT directly, keeping queues empty and throughput high.",
              keyIdea: "CUBIC reacts after buffers overflow; BBR paces sends at true bottleneck rate for low latency + high throughput.",
              whatChanged: [
                "Switched Linux servers from CUBIC to BBR (`tcp_congestion_control=bbr`)",
                "Video/API tail latency under lossy mobile networks dropped 35%",
              ],
              notice: "BBR requires `fq` (Fair Queue) pacing qdisc on Linux to smooth packet bursts cleanly!",
              code: `# Enable BBR congestion control on Linux edge servers:
sysctl -w net.core.default_qdisc=fq
sysctl -w net.ipv4.tcp_congestion_control=bbr`,
              activeLines: [2, 3],
              packet: "BBR Pacing",
              telemetry: [
                tm("Algorithm", "TCP BBR", "ok"),
                tm("Bufferbloat", "Minimized", "ok"),
                tm("Lossy Mobile", "+35% Faster", "ok"),
              ],
              stages: [
                st("cub", "Loss-Based", "Fills Buffers", "done"),
                st("bbr", "BBR Probe", "BW x minRTT", "active", "Empty Queue"),
                st("ok", "Smooth Stream", "Low Tail p99", "done"),
              ],
              inspect: [
                kv("congestion_algo", "bbr", true),
                kv("qdisc", "fq"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Idle Connection `cwnd` Reset (`slow_start_after_idle`)",
              explanation:
                "By default, Linux resets a warm keepalive socket's `cwnd` back down to `IW10` after sitting idle for 1 RTO! For long-lived CDN/API connections, disabling `tcp_slow_start_after_idle` preserves high throughput on bursty traffic.",
              keyIdea: "Disable `tcp_slow_start_after_idle` on persistent backend pools when traffic is bursty.",
              whatChanged: [
                "Set `net.ipv4.tcp_slow_start_after_idle = 0` on edge proxies",
                "Large burst responses stayed fast on reused keepalive pools",
              ],
              notice: "Never blindly disable congestion control—only tune idle decay after measuring real p99 latency!",
              code: `# Keep learned cwnd warm across brief idle gaps on keepalive pools
sysctl -w net.ipv4.tcp_slow_start_after_idle=0`,
              activeLines: [2],
              packet: "Warm cwnd",
              telemetry: [
                tm("Idle Reset", "Disabled", "ok"),
                tm("Burst TTFB", "Fast Warm", "ok"),
                tm("Keepalive", "High Thruput", "ok"),
              ],
              stages: [
                st("bad", "Idle Reset=1", "Drops to IW10", "error", "Slow Burst"),
                st("fix", "Reset=0", "Keeps cwnd", "active", "Warm Pipe"),
                st("ok", "Fast Burst", "1-RTT Send", "done"),
              ],
              inspect: [
                kv("slow_start_after_idle", "0", true),
                kv("pool_efficiency", "High"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-04-ports-multiplexing-tcp-vs-udp",
          1,
          "Ports, Multiplexing & TCP vs UDP",
          "python",
          `sockets = [
    ("203.0.113.5", 51001, "10.0.1.10", 443, "TCP"),
    ("203.0.113.5", 51002, "10.0.1.10", 443, "TCP"),
]
print("Same server port 443 serves multiple clients via unique 5-tuple:", len(set(sockets)))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Ports & 5-Tuple Socket Demultiplexing",
              explanation:
                "How does ONE server IP listening on port `443` handle 50,000 simultaneous browsers? Every connection is uniquely identified by a 5-tuple: `(protocol, srcIP, srcPort, dstIP, dstPort)`. Because each client tab picks a unique ephemeral `srcPort`, the OS kernel demultiplexes packets cleanly to the right socket.",
              caption: "Unique 5-Tuple Demultiplexing -> TCP (Ordered Reliable) vs UDP (Low-Latency Datagrams)",
              keyIdea: "A server can accept millions of connections on port 443 because each client brings a unique `(srcIP, srcPort)`.",
              whatChanged: [
                "Mapped two browser tabs (`51001`, `51002`) simultaneously to `:443`",
                "Kernel socket table routed each segment by exact 5-tuple match",
              ],
              notice: "Linux hits a ~28k–60k ephemeral port limit ONLY per single `(srcIP -> dstIP:dstPort)` target!",
              zones: [
                { id: "mux", label: "5-Tuple Socket Mux", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "trp", label: "TCP vs UDP Engines", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "TCP vs UDP Comparison",
                kind: "cheatsheet",
                rows: [
                  { label: "TCP", value: "Ordered · Reliable · Conn", badge: "APIs / DB" },
                  { label: "UDP", value: "Unordered · Zero Handshake", badge: "DNS / Video" },
                  { label: "QUIC (HTTP/3)", value: "Reliable Streams on UDP", badge: "Modern Web" },
                ],
              },
              code: `# 5-Tuple uniquely identifies every socket on the OS:
tuple_a = ("TCP", "203.0.113.5", 51001, "10.0.1.10", 443)
tuple_b = ("TCP", "203.0.113.5", 51002, "10.0.1.10", 443)`,
              activeLines: [2, 3],
              packet: "5-Tuple Demux",
              telemetry: [
                tm("Listen Port", "Single :443", "ok"),
                tm("Socket Key", "5-Tuple", "ok"),
                tm("Max Conns", "Millions", "ok"),
              ],
              stages: [
                st("tab", "2 Browser Tabs", "Ports 51001/2", "done"),
                st("tcp", "TCP Engine", "Reliable Order", "active", "APIs / SQL"),
                st("udp", "UDP Engine", "Zero Stall", "done", "DNS / WebRTC"),
              ],
              inspect: [
                kv("demux_key", "5-Tuple", true),
                kv("server_port", "443"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Choosing TCP vs UDP (and Why QUIC Uses UDP!)",
              explanation:
                "TCP guarantees ordered, lossless byte delivery—perfect for REST APIs, SQL, and file downloads. UDP fires independent datagrams with zero handshake or retransmission delay—ideal for DNS, VoIP/WebRTC video, and online games where an old lost frame shouldn't freeze the live stream!",
              keyIdea: "Use TCP when every byte must arrive in order; use UDP when freshness beats replaying old packets.",
              whatChanged: [
                "Kept REST/SQL on reliable ordered TCP",
                "Routed live voice/video telemetry over UDP (and HTTP/3 over QUIC/UDP)",
              ],
              notice: "Modern HTTP/3 runs QUIC on top of UDP so it can implement independent streams in user space without TCP HoL blocking!",
              code: `transport_pick = {
    "rest_sql_files": "TCP (Lossless & Ordered)",
    "dns_voip_games": "UDP (Minimal Jitter, No HoL Stall)",
    "http3_web":      "QUIC over UDP (Independent Streams)",
}`,
              activeLines: [2, 3, 4],
              packet: "TCP vs UDP Fit",
              telemetry: [
                tm("TCP Fit", "APIs & DBs", "ok"),
                tm("UDP Fit", "Media & DNS", "ok"),
                tm("QUIC Fit", "HTTP/3", "ok"),
              ],
              stages: [
                st("api", "REST / SQL", "TCP Lossless", "done"),
                st("med", "Live Video", "UDP Freshness", "active", "Low Jitter"),
                st("h3", "HTTP/3 Web", "QUIC / UDP", "done"),
              ],
              inspect: [
                kv("reliable_needed", "TCP / QUIC", true),
                kv("realtime_media", "UDP"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: UDP Amplification Risk & MTU Fragmentation",
              explanation:
                "Because UDP has no handshake to verify sender IP, attackers spoof a victim's IP on tiny UDP requests to open DNS/NTP servers (Amplification DDoS!). Also, sending UDP packets > 1,200 bytes risks IP fragmentation and silent drops.",
              keyIdea: "Keep UDP payloads <= 1,200 bytes (below path MTU) and restrict/rate-limit unauthenticated UDP responders.",
              whatChanged: [
                "Capped QUIC/UDP datagrams at 1,200 bytes with Path MTU Discovery",
                "Disabled open recursive UDP amplification endpoints",
              ],
              notice: "Always bind internal admin/metrics UDP ports to `127.0.0.1` or private VPC subnets, never `0.0.0.0`!",
              code: `# Guard against UDP IP fragmentation & amplification abuse:
MAX_UDP_PAYLOAD_BYTES = 1200  # Safe below 1500B Ethernet / VPN MTUs`,
              activeLines: [2],
              packet: "UDP MTU Safe",
              telemetry: [
                tm("MTU Cap", "1200 Bytes", "ok"),
                tm("Fragmentation", "0%", "ok"),
                tm("Amp Risk", "Mitigated", "ok"),
              ],
              stages: [
                st("bad", "3KB UDP Pkt", "IP Fragmented!", "error", "Silent Drop"),
                st("cap", "1200B Cap", "No Fragment", "active", "PMTUD"),
                st("ok", "Clean Delivery", "Zero Loss", "done"),
              ],
              inspect: [
                kv("safe_udp_bytes", "1200", true),
                kv("amp_guard", "Rate Limited"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "HTTP & HTTPS",
      lessons: [
        makeBackendLesson(
          "be-05-http-requests-responses-methods",
          2,
          "HTTP Requests, Responses & Methods",
          "python",
          `methods = [
    ("GET",    "Safe + Idempotent", "Read resource"),
    ("POST",   "Not Idempotent",    "Create / trigger action"),
    ("PUT",    "Idempotent",        "Full replace"),
    ("PATCH",  "Partial Update",    "Modify specific fields"),
    ("DELETE", "Idempotent",        "Remove resource"),
]
for m, prop, desc in methods:
    print(f"{m:6s} | {prop:18s} | {desc}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Anatomy of an HTTP Request & Response",
              explanation:
                "Every HTTP call is a structured text/binary envelope: a Request Line (`POST /v1/orders HTTP/1.1`), Headers (`Host`, `Authorization`, `Content-Type`), and an optional Body. The server answers with a Status Line (`201 Created`), Response Headers, and Body.",
              caption: "Method + Path + Headers + Body -> Server Handler -> Status Code + Headers + JSON",
              keyIdea: "HTTP is a stateless request-response protocol where headers carry metadata and verbs convey intent.",
              whatChanged: [
                "Client sent `POST /v1/orders` with `Content-Type: application/json`",
                "Server parsed body and returned `201 Created` with `Location` header",
              ],
              notice: "Never attach request bodies to `GET` requests—proxies and CDNs frequently strip or ignore `GET` bodies!",
              zones: [
                { id: "req", label: "HTTP Request", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "srv", label: "API Handler", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "res", label: "HTTP Response", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "HTTP Method Guarantees",
                kind: "cheatsheet",
                rows: [
                  { label: "GET / HEAD", value: "Safe + Idempotent", badge: "Cacheable" },
                  { label: "PUT / DELETE", value: "Idempotent (Retry OK)", badge: "Replace" },
                  { label: "POST", value: "Not Idempotent!", badge: "Needs Key" },
                ],
              },
              code: `POST /v1/orders HTTP/1.1
Host: api.example.com
Content-Type: application/json

{"item_id": "sku_42", "qty": 2}`,
              activeLines: [1, 3, 5],
              packet: "HTTP POST -> 201",
              telemetry: [
                tm("Protocol", "HTTP", "ok"),
                tm("Stateless", "Yes", "ok"),
                tm("Content-Type", "JSON", "ok"),
              ],
              stages: [
                st("req", "POST /orders", "Headers + JSON", "done"),
                st("srv", "API Router", "Parse & Save", "active", "201 Created"),
                st("res", "HTTP Response", "Location + Body", "done"),
              ],
              inspect: [
                kv("method", "POST", true),
                kv("content_type", "application/json"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Safe vs Idempotent Methods (Why Browsers Retry GET, Not POST)",
              explanation:
                "A method is Safe if it never mutates server state (`GET`, `HEAD`). A method is Idempotent if calling it 1 time or 10 times produces the exact same end state (`PUT`, `DELETE`, `GET`). Because `POST` isn't idempotent, clients/proxies won't blindly retry a timed-out `POST`!",
              keyIdea: "Understanding Safe vs Idempotent explains what CDNs cache and what clients can safely retry.",
              whatChanged: [
                "Used `GET` for read-only search (safe & cacheable)",
                "Used `PUT /users/42/settings` for full idempotent settings updates",
              ],
              notice: "Never mutate state inside a `GET` endpoint (like `/api/logout` or `/unsubscribe?id=1`)—email link scanners prefetch `GET` links!",
              code: `# BAD: GET /api/orders/42/cancel  (link-prefetchers trigger cancel!)
# GOOD: POST or DELETE mutates state intentionally
@app.post("/api/orders/{order_id}/cancel")
def cancel_order(order_id: str): ...`,
              activeLines: [3, 4],
              packet: "Verb Semantics",
              telemetry: [
                tm("GET Safe", "Read-Only", "ok"),
                tm("PUT/DELETE", "Idempotent", "ok"),
                tm("Prefetch Bug", "Prevented", "ok"),
              ],
              stages: [
                st("get", "GET /orders", "Safe & Cache", "done"),
                st("put", "PUT /settings", "Idempotent", "active", "Retry Safe"),
                st("pst", "POST /orders", "Mutates State", "done"),
              ],
              inspect: [
                kv("safe_methods", "GET, HEAD, OPTIONS", true),
                kv("idempotent", "GET, PUT, DELETE"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Missing `Content-Type` & `PUT` vs `PATCH` Traps",
              explanation:
                "Sending `PUT` with only `{ email }` when the handler expects a full object can accidentally wipe `name` and `phone` to `null`! Use `PATCH` for partial updates—and always check `Content-Type` strictly to block CSRF tricks.",
              keyIdea: "Use `PUT` for full replacement, `PATCH` for partial updates, and enforce strict `Content-Type: application/json`.",
              whatChanged: [
                "Switched partial profile update from `PUT` to `PATCH`",
                "Rejected non-JSON `text/plain` POSTs with `415 Unsupported Media Type`",
              ],
              notice: "Always set explicit client timeouts on outgoing HTTP requests—never wait infinitely!",
              code: `if request.headers.get("content-type") != "application/json":
    raise HTTPException(415, "Unsupported Media Type")`,
              activeLines: [1, 2],
              packet: "415 Type Guard",
              telemetry: [
                tm("Partial Edit", "PATCH Safe", "ok"),
                tm("415 Guard", "JSON Only", "ok"),
                tm("Null Wipes", "0", "ok"),
              ],
              stages: [
                st("bad", "PUT Partial", "Wipes Fields!", "error", "Overwrites"),
                st("ptc", "PATCH Fields", "Keeps Rest", "active", "Safe Edit"),
                st("ok", "Strict 415", "JSON Verified", "done"),
              ],
              inspect: [
                kv("partial_verb", "PATCH", true),
                kv("strict_media", "application/json"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-06-http-status-headers-caching",
          2,
          "Status Codes, Headers & Caching",
          "python",
          `etag = '"v2-9f8a"'
client_if_none_match = '"v2-9f8a"'
if client_if_none_match == etag:
    print("HTTP 304 Not Modified (0 body bytes sent!)")
else:
    print("HTTP 200 OK (Send full payload)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Status Code Families: 2xx, 3xx, 4xx (Client) vs 5xx (Server)",
              explanation:
                "Status codes tell browsers, CDNs, and monitoring tools what happened at a glance: `2xx` Success (`200/201/204`), `3xx` Redirect/Cache (`301/304/307`), `4xx` Client Mistake (`400/401/403/404/409/422/429`), and `5xx` Server Fault (`500/502/503/504`).",
              keyIdea: "Only `5xx` errors should page backend on-call; `4xx` means the client sent bad input or lacked auth.",
              whatChanged: [
                "Mapped validation errors to `422` and conflicts to `409`",
                "Monitoring pages strictly on `5xx` rate, never `404` typos",
              ],
              notice: "Never return `200 OK` with `{ error: '...' }`—every HTTP client and monitor relies on real status codes!",
              code: `# Clean HTTP status mapping:
# 201 Created | 204 No Content | 304 Not Modified
# 400 Bad JSON | 401 Unauth | 403 Forbidden | 409 Conflict | 429 Rate Limit
# 500 Bug | 502 Bad Gateway | 503 Unavailable | 504 Timeout`,
              activeLines: [2, 3, 4],
              packet: "HTTP Semantics",
              telemetry: [
                tm("4xx vs 5xx", "Clean Split", "ok"),
                tm("200 Errors", "0", "ok"),
                tm("Monitor Signal", "Accurate", "ok"),
              ],
              stages: [
                st("c2", "2xx / 3xx", "OK & Redirect", "done"),
                st("c4", "4xx Client", "401/403/422/429", "active", "No Page"),
                st("c5", "5xx Server", "500/502/504", "error", "Page On-Call"),
              ],
              inspect: [
                kv("client_error", "4xx", true),
                kv("server_error", "5xx"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. HTTP Caching With `Cache-Control`, `ETag` & `304 Not Modified`",
              explanation:
                "HTTP caching works in two layers: Freshness (`Cache-Control: max-age=60` lets clients skip network calls entirely for 60s) and Revalidation (`ETag` + `If-None-Match` returns an empty `304 Not Modified` when data hasn't changed—saving 95% bandwidth!).",
              keyIdea: "Use `immutable` long `max-age` for hashed JS/CSS bundles and `ETag` revalidation for dynamic feeds.",
              whatChanged: [
                "Hashed `app.9f3a.js` cached 1 year with `immutable`",
                "Catalog API returns `304 Not Modified` when `If-None-Match` matches `ETag`",
              ],
              notice: "Always include `Vary: Accept-Encoding` (and `Authorization` if scoped) so caches don't serve gzipped bytes to raw clients!",
              code: `# Static hashed bundle: cache 1 year without rechecking
Cache-Control: public, max-age=31536000, immutable
# Dynamic API with ETag revalidation:
Cache-Control: public, max-age=60, stale-while-revalidate=300
ETag: "catalog-v42"`,
              activeLines: [2, 4, 5],
              packet: "ETag 304 Cache",
              telemetry: [
                tm("304 Body", "0 Bytes", "ok"),
                tm("Static TTL", "1 Year", "ok"),
                tm("Bandwidth", "-82%", "ok"),
              ],
              stages: [
                st("cli", "If-None-Match", "ETag v42", "done"),
                st("cdn", "Edge / API", "Hash Matches!", "active", "304 Empty"),
                st("out", "Reuse Local", "0 Bytes Sent", "done"),
              ],
              inspect: [
                kv("status_returned", "304 Not Modified", true),
                kv("swr_sec", "300"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: `301` Permanent Redirect Caching & Private Data Leaks",
              explanation:
                "Browsers cache `301 Moved Permanently` aggressively—a wrong `301` can trap users for months! Use `302/307` for temporary redirects. And NEVER omit `private, no-store` on authenticated user JSON!",
              keyIdea: "Use `307/302` while testing redirects and `Cache-Control: private, no-store` on user-specific responses.",
              whatChanged: [
                "Used `307 Temporary Redirect` during A/B launch before committing `301`",
                "Enforced `Cache-Control: private, no-store` on `/api/me`",
              ],
              notice: "Note `307`/`308` preserve the original HTTP `POST` method, whereas `301`/`302` historically converted `POST` into `GET`!",
              code: `# Authenticated user endpoints: NEVER store in shared CDN caches!
Cache-Control: private, no-store`,
              activeLines: [2],
              packet: "Private No-Store",
              telemetry: [
                tm("User Leak", "0%", "ok"),
                tm("Temp Redirect", "307 Safe", "ok"),
                tm("POST Keep", "307 / 308", "ok"),
              ],
              stages: [
                st("bad", "Wrong 301", "Stuck Forever!", "error", "Cached"),
                st("tmp", "307 Preserve", "Keeps POST", "done"),
                st("prv", "no-store", "Zero CDN Leak", "done"),
              ],
              inspect: [
                kv("user_endpoint_cache", "private, no-store", true),
                kv("preserve_post_redir", "307 / 308"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-07-http11-vs-http2-vs-http3",
          2,
          "HTTP/1.1 vs HTTP/2 vs HTTP/3",
          "yaml",
          `versions = [
    {"ver": "HTTP/1.1", "transport": "TCP", "mux": "6 Parallel Conns", "hol": "HTTP + TCP HoL"},
    {"ver": "HTTP/2",   "transport": "TCP", "mux": "1 Conn N Streams", "hol": "TCP HoL Only"},
    {"ver": "HTTP/3",   "transport": "QUIC/UDP", "mux": "1 Conn Independent", "hol": "Zero HoL!"},
]
for v in versions:
    print(f"{v['ver']:8s} | {v['transport']:8s} | {v['mux']:18s} | {v['hol']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. HTTP/1.1 Head-of-Line Blocking & 6-Connection Workaround",
              explanation:
                "HTTP/1.1 runs one request-response at a time per TCP connection. To load 40 images/JS files in parallel, browsers open 6 simultaneous TCP connections per domain—paying 6x TLS handshakes and still stalling behind slow requests.",
              caption: "HTTP/1.1 (6 TCP Conns) -> HTTP/2 (1 Multiplexed TCP) -> HTTP/3 (QUIC/UDP Independent Streams)",
              keyIdea: "HTTP/1.1 lacks request multiplexing, forcing browsers into multi-connection overhead.",
              whatChanged: [
                "Visualized 40 page assets queued across 6 HTTP/1.1 TCP sockets",
                "Measured 6x TCP+TLS handshake overhead on cold page load",
              ],
              notice: "Domain sharding (`cdn1.`, `cdn2.`) was an old HTTP/1.1 hack that actually HURTS HTTP/2 coalescing today!",
              zones: [
                { id: "h1", label: "HTTP/1.1 Serial", fromIdx: 0, toIdx: 0, tone: "amber" },
                { id: "h23", label: "HTTP/2 & HTTP/3 Mux", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "HTTP Evolution Benchmark",
                kind: "cheatsheet",
                rows: [
                  { label: "HTTP/1.1", value: "Text · 6 TCP Conns", badge: "Serial HoL" },
                  { label: "HTTP/2", value: "Binary Frames · HPACK", badge: "1 TCP Mux" },
                  { label: "HTTP/3", value: "QUIC/UDP · 0-RTT", badge: "No TCP HoL" },
                ],
              },
              code: `# HTTP/1.1: 1 active request per TCP socket
GET /app.js HTTP/1.1  -> waits for response before /style.css starts!`,
              activeLines: [2],
              packet: "HTTP/1.1 Serial",
              telemetry: [
                tm("Sockets/Host", "6 TCP", "warn"),
                tm("Multiplexing", "None", "bad"),
                tm("Header Comp", "None", "warn"),
              ],
              stages: [
                st("h1", "HTTP/1.1", "6 Serial Sockets", "error", "HoL Stall"),
                st("h2", "HTTP/2", "1 TCP N Streams", "done"),
                st("h3", "HTTP/3 QUIC", "Zero TCP HoL", "active", "Fastest"),
              ],
              inspect: [
                kv("http1_conns", "6 per domain", true),
                kv("multiplexing", "HTTP/2 & HTTP/3"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. HTTP/2 Binary Framing & HPACK Header Compression",
              explanation:
                "HTTP/2 multiplexes dozens of parallel request/response streams simultaneously as interleaved binary frames over ONE TCP+TLS connection, compressing repetitive headers (`Cookie`, `User-Agent`) via HPACK—greatly speeding up web loads and powering gRPC!",
              keyIdea: "HTTP/2 multiplexes many parallel streams on 1 TCP socket with HPACK header compression.",
              whatChanged: [
                "Collapsed 6 TCP connections into 1 multiplexed HTTP/2 socket",
                "HPACK compressed repeated headers by 85%",
              ],
              notice: "Because HTTP/2 still runs on ONE TCP stream underneath, 1 lost packet stalls ALL HTTP/2 streams briefly!",
              code: `# HTTP/2: Stream 1 (HTML), Stream 3 (JS), Stream 5 (API) interleave on 1 TCP!
Alt-Svc: h2=":443"  # Server negotiates h2 via ALPN during TLS handshake`,
              activeLines: [2],
              packet: "HTTP/2 Mux",
              telemetry: [
                tm("TCP Sockets", "1 Shared", "ok"),
                tm("Header Size", "-85% HPACK", "ok"),
                tm("TCP HoL", "Still Possible", "warn"),
              ],
              stages: [
                st("s1", "Stream 1/3/5", "Interleaved", "done"),
                st("hpk", "HPACK Comp", "85% Smaller", "active", "Binary"),
                st("tcp", "1 TCP Pipe", "Loss Stalls All", "error"),
              ],
              inspect: [
                kv("framing", "Binary Streams", true),
                kv("negotiation", "TLS ALPN h2"),
              ],
            },
            {
              tag: "STATE",
              title: "3. HTTP/3 (QUIC over UDP): Zero TCP HoL & Connection Migration",
              explanation:
                "HTTP/3 replaces TCP with QUIC on top of UDP, integrating TLS 1.3 directly into a 1-RTT (or 0-RTT resume) handshake. Streams are independent—losing a packet in Stream 3 NEVER stalls Stream 1—and Connection IDs survive switching Wi-Fi -> 5G seamlessly!",
              keyIdea: "HTTP/3 eliminates TCP Head-of-Line blocking and keeps mobile sessions alive across Wi-Fi/5G handoffs.",
              whatChanged: [
                "Enabled `Alt-Svc: h3=\":443\"` on edge CDN/Gateway",
                "Mobile video/checkout latency on 2% packet-loss 4G dropped 28%",
              ],
              notice: "Keep HTTP/2 fallback active alongside HTTP/3 because strict corporate firewalls occasionally block UDP 443!",
              code: `# Advertise HTTP/3 cleanly while keeping HTTP/2 fallback:
Alt-Svc: h3=":443"; ma=86400`,
              activeLines: [2],
              packet: "HTTP/3 QUIC",
              telemetry: [
                tm("TCP HoL", "0% (Eliminated)", "ok"),
                tm("Wi-Fi->5G", "Seamless CID", "ok"),
                tm("Fallback", "HTTP/2 Auto", "ok"),
              ],
              stages: [
                st("q1", "QUIC Stream 1", "Keeps Flowing", "done"),
                st("q3", "QUIC Stream 3", "1 Pkt Lost Only", "active", "Isolated"),
                st("cid", "Conn ID", "Wi-Fi -> 5G OK", "done"),
              ],
              inspect: [
                kv("transport", "QUIC / UDP 443", true),
                kv("wifi_5g_handoff", "Zero Drop"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-08-https-tls-handshake",
          2,
          "HTTPS & TLS Handshake",
          "yaml",
          `tls13_steps = [
    "1. ClientHello + Supported Ciphers + X25519 KeyShare",
    "2. ServerHello + KeyShare + X.509 Cert + Finished",
    "3. Client Verifies Cert + Finished -> Encrypted HTTP Flows!",
]
for s in tls13_steps:
    print(s)`,
          [
            {
              tag: "CONCEPT",
              title: "1. What HTTPS Guarantees: Confidentiality, Integrity & Authenticity",
              explanation:
                "Plain HTTP lets coffee-shop Wi-Fi sniff passwords and inject malicious `<script>` tags. HTTPS wraps HTTP inside TLS, delivering Confidentiality (AES-GCM), Integrity (AEAD tamper tag), and Authenticity (CA-signed X.509 certificate).",
              keyIdea: "HTTPS guarantees nobody can read, modify, or impersonate traffic between client and server.",
              whatChanged: [
                "Upgraded all HTTP endpoints to strict HTTPS + HSTS redirect",
                "Verified server identity via CA-signed leaf certificate",
              ],
              notice: "Always terminate TLS 1.3 at your edge gateway/load balancer and encrypt internal backend hops too where compliance requires!",
              code: `# Enforce HTTPS-only everywhere via HSTS response header:
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`,
              activeLines: [2],
              packet: "HTTPS Guarantees",
              telemetry: [
                tm("Secrecy", "AES-256-GCM", "ok"),
                tm("Integrity", "AEAD Tag", "ok"),
                tm("Identity", "X.509 Cert", "ok"),
              ],
              stages: [
                st("cli", "Browser", "Checks Cert SAN", "done"),
                st("tls", "TLS 1.3 Pipe", "Encrypted AEAD", "active", "HSTS On"),
                st("srv", "Origin GW", "Authentic Host", "done"),
              ],
              inspect: [
                kv("hsts_max_age", "1 year", true),
                kv("downgrade_risk", "Blocked"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Inside the TLS 1.3 1-RTT Handshake & Session Resumption",
              explanation:
                "TLS 1.2 needed 2 round-trips before HTTP flowed. TLS 1.3 sends the client's X25519 key share right inside `ClientHello`—completing key agreement, certificate verification, and Forward Secrecy in a single round trip (1-RTT), and supporting 0-RTT resumption for repeat visits!",
              keyIdea: "TLS 1.3 halves handshake latency to 1-RTT and mandates Perfect Forward Secrecy.",
              whatChanged: [
                "Disabled legacy TLS 1.0/1.1 and static RSA key exchange",
                "Enabled TLS 1.3 1-RTT + OCSP stapling for fast cert revocation checks",
              ],
              notice: "Only allow 0-RTT early data on idempotent `GET` requests—0-RTT packets can be replayed by network attackers!",
              code: `# TLS 1.3 1-RTT Handshake:
Client -> Server: ClientHello + X25519 KeyShare
Server -> Client: ServerHello + KeyShare + Cert + Verify + Finished
Client -> Server: Finished + Encrypted HTTP GET /api/catalog`,
              activeLines: [2, 3, 4],
              packet: "TLS 1.3 1-RTT",
              telemetry: [
                tm("Handshake", "1-RTT Fast", "ok"),
                tm("Forward Sec", "Mandatory", "ok"),
                tm("0-RTT Guard", "GET Only", "ok"),
              ],
              stages: [
                st("ch", "ClientHello", "KeyShare Sent", "done"),
                st("sh", "ServerHello", "Cert + Verify", "active", "1-RTT"),
                st("ht", "Encrypted GET", "AES-GCM Live", "done"),
              ],
              inspect: [
                kv("tls_version", "1.3", true),
                kv("rtt_count", "1"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Weak Cipher Suites & Unverified Internal TLS",
              explanation:
                "Leaving TLS 1.0/1.1 or RC4/3DES/CBC ciphers enabled fails security audits immediately—and disabling certificate checks (`rejectUnauthorized: false`) inside backend services re-opens MITM attacks inside your cloud!",
              keyIdea: "Pin TLS 1.2/1.3 modern AEAD suites on all gateways and keep strict certificate validation enabled everywhere.",
              whatChanged: [
                "Locked edge gateway cipher policy to TLS 1.3 + modern ECDHE-AEAD",
                "Removed `rejectUnauthorized: false` from all service HTTP clients",
              ],
              notice: "Automate ACME/managed TLS certificate renewal so certs never expire silently in production.",
              code: `# Modern TLS Policy:
min_tls_version: "1.2"
prefer_tls_1_3:  true
ciphers: ["TLS_AES_256_GCM_SHA384", "TLS_CHACHA20_POLY1305_SHA256"]`,
              activeLines: [2, 3, 4],
              packet: "Modern Ciphers",
              telemetry: [
                tm("TLS 1.0/1.1", "Disabled", "ok"),
                tm("SSL Verify", "Strict True", "ok"),
                tm("Audit Grade", "A+", "ok"),
              ],
              stages: [
                st("bad", "TLS 1.0 / Skip", "Weak & MITM!", "error", "Failed Audit"),
                st("pol", "TLS 1.3 AEAD", "Strict Verify", "active", "Grade A+"),
                st("ok", "Auto-Renew", "Zero Expiry", "done"),
              ],
              inspect: [
                kv("min_tls", "1.2 (Prefer 1.3)", true),
                kv("verify_certs", "Strict"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "REST APIs",
      lessons: [
        makeBackendLesson(
          "be-09-rest-constraints-contracts",
          3,
          "REST Constraints & Contracts",
          "python",
          `def validate_order_dto(payload: dict):
    allowed = {"product_id", "qty"}
    extra = set(payload) - allowed
    if extra:
        return {"status": 422, "error": f"Unexpected fields: {sorted(extra)}"}
    qty = payload.get("qty")
    if isinstance(qty, bool) or not isinstance(qty, int) or qty <= 0:
        return {"status": 422, "error": "qty must be positive int"}
    return {"status": 201, "order": payload}

print("Valid:", validate_order_dto({"product_id": "sku_9", "qty": 2}))
print("Mass-assign:", validate_order_dto({"product_id": "sku_9", "qty": 2, "is_admin": True}))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Resource Nouns, Statelessness & Uniform HTTP Contracts",
              explanation:
                "REST models business entities as noun URLs (`/sprints/3/tasks`), uses HTTP verbs (`GET/POST/PATCH/DELETE`) for actions, stays stateless across requests, and enforces strict Input/Output DTO schemas + uniform JSON error envelopes (`{ error: { code, message } }`).",
              caption: "Noun URI + Verb -> Strict Input DTO -> Domain Service -> Safe Output DTO + OpenAPI Spec",
              keyIdea: "Strict DTOs block mass-assignment attacks and keep frontend/backend API contracts locked via OpenAPI.",
              whatChanged: [
                "Replaced verb URLs like `/getOrders` with `/v1/orders`",
                "Added `extra='forbid'` DTO validation rejecting spoofed `is_admin` fields",
              ],
              notice: "Never return raw ORM DB rows directly—always project through an explicit Output DTO so `password_hash` never leaks!",
              zones: [
                { id: "in", label: "Contract Gate", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "out", label: "Safe Projection", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "REST API Contract Checklist",
                kind: "cheatsheet",
                rows: [
                  { label: "Resource URIs", value: "Plural Nouns + IDs", badge: "/v1/orders" },
                  { label: "Input DTO", value: "extra='forbid' + Types", badge: "422 Guard" },
                  { label: "Output DTO", value: "Separate From ORM", badge: "No PII Leak" },
                ],
              },
              code: `class CreateOrderDTO(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: str = Field(min_length=3, max_length=64)
    qty: int = Field(ge=1, le=50)`,
              activeLines: [2, 3, 4],
              packet: "DTO Contract",
              telemetry: [
                tm("Mass Assign", "Blocked", "ok"),
                tm("Schema Sync", "OpenAPI 3.1", "ok"),
                tm("Error Shape", "Uniform JSON", "ok"),
              ],
              stages: [
                st("raw", "Raw JSON", "POST /orders", "done"),
                st("dto", "Input DTO", "Strip & Check", "active", "422 Guard"),
                st("out", "Output DTO", "Safe Fields Only", "done"),
              ],
              inspect: [
                kv("extra_fields", "forbid", true),
                kv("openapi_spec", "Generated"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. 400 vs 422 vs 409 Errors & Zero-Stack-Trace 500s",
              explanation:
                "A global exception handler turns domain failures into one predictable JSON error envelope: `400` for malformed JSON syntax, `422` for valid JSON failing field rules, `409` for state conflicts, and generic `500 INTERNAL_ERROR` (logging full tracebacks only to server/error logs).",
              keyIdea: "Return accurate HTTP status codes with a consistent JSON error structure—and never leak stack traces to clients.",
              whatChanged: [
                "Wired global `@app.exception_handler` for uniform `{ error: { code, requestId } }`",
                "Masked internal SQL/Python tracebacks behind `INTERNAL_ERROR` on 500s",
              ],
              notice: "Include a `requestId` in every error envelope so users can share one short ID for instant log lookup!",
              code: `@app.exception_handler(AppError)
def handle_app_error(req: Request, exc: AppError):
    return JSONResponse(status_code=exc.status, content={"error": {"code": exc.code}})`,
              activeLines: [2, 3],
              packet: "Uniform Error",
              telemetry: [
                tm("Error Shape", "Consistent", "ok"),
                tm("Trace Leak", "0%", "ok"),
                tm("Request ID", "Attached", "ok"),
              ],
              stages: [
                st("err", "Domain Error", "422 / 409", "error", "Caught"),
                st("hdl", "Global Advice", "Format JSON", "active", "Safe"),
                st("log", "Error Log", "Full Stack Kept", "done"),
              ],
              inspect: [
                kv("stack_exposed", "False", true),
                kv("error_envelope", "{code, message, requestId}"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Breaking Mobile Clients With Field Renames",
              explanation:
                "Renaming `totalCents` to `amountCents` in `/v1/orders` breaks every mobile app still running last month's build! Add new fields additively and generate TypeScript/Python clients directly from your OpenAPI schema.",
              keyIdea: "Evolve APIs additively; reserve `/v2/` only for major breaking contract overhauls.",
              whatChanged: [
                "Added optional `discountNote` without removing existing `totalCents`",
                "Added OpenAPI breaking-change diff check in PR CI",
              ],
              notice: "Published OpenAPI specs also let frontend teams mock and build UIs in parallel before backend finishes!",
              code: `# Additive change (Safe for v1 mobile apps):
# { "totalCents": 4900, "discountNote": "LAUNCH20" }
# OpenAPI CI check blocks deleting or renaming existing v1 fields!`,
              activeLines: [2, 3],
              packet: "Backward Safe",
              telemetry: [
                tm("v1 Clients", "100% Happy", "ok"),
                tm("Schema Drift", "0 (OpenAPI)", "ok"),
                tm("CI Diff Gate", "Active", "ok"),
              ],
              stages: [
                st("spec", "OpenAPI CI", "Checks Diff", "done"),
                st("add", "Additive Field", "Old Apps Ignore", "active", "Backward OK"),
                st("ok", "Zero Outages", "Safe Release", "done"),
              ],
              inspect: [
                kv("breaking_changes", "Blocked in CI", true),
                kv("client_sdk", "Auto-Generated"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-10-pagination-filtering-versioning",
          3,
          "Pagination, Filtering & Versioning",
          "python",
          `rows = [{"id": i, "score": 100 - i} for i in range(1, 13)]
def keyset_page(after_id: int = 0, limit: int = 4):
    sliced = [r for r in rows if r["id"] > after_id][:limit + 1]
    has_more = len(sliced) > limit
    items = sliced[:limit]
    return {"items": items, "next_cursor": items[-1]["id"] if has_more else None, "has_more": has_more}

p1 = keyset_page(0, 4)
print("Page 1:", p1)
print("Page 2:", keyset_page(p1["next_cursor"], 4))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Keyset (Cursor) Pagination vs Slow `OFFSET 10000`",
              explanation:
                "`OFFSET 10000 LIMIT 20` forces Postgres to scan and throw away 10,000 rows AND duplicates items if a new row inserts mid-scroll! Keyset pagination seeks straight via an index (`WHERE id > :cursor LIMIT 21`) in O(log N) constant time.",
              keyIdea: "Cursor pagination seeks directly to the last seen key, keeping page 500 as fast as page 1.",
              whatChanged: [
                "Replaced `OFFSET` with `WHERE (created_at, id) < (:ts, :id)` seek",
                "Fetched `limit + 1` rows to compute `has_more` without an expensive `COUNT(*)`",
              ],
              notice: "Always include a unique tie-breaker column (`id`) in cursor sorting so rows with identical timestamps never skip!",
              code: `-- O(log N) constant-time seek + limit+1 avoids COUNT(*):
SELECT id, title FROM orders
WHERE id > :cursor
ORDER BY id ASC LIMIT :limit_plus_one;`,
              activeLines: [2, 3, 4],
              packet: "Cursor Seek 1.5ms",
              telemetry: [
                tm("Page 500 p95", "1.5 ms", "ok"),
                tm("Extra COUNT", "Eliminated", "ok"),
                tm("Scroll Drift", "0%", "ok"),
              ],
              stages: [
                st("req", "cursor=40", "Ask 21 Rows", "done"),
                st("idx", "B-Tree Seek", "Jump id > 40", "active", "1.5ms"),
                st("out", "Return 20", "next_cursor=60", "done"),
              ],
              inspect: [
                kv("pagination", "Keyset Cursor", true),
                kv("rows_fetched", "limit + 1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Safe Filtering, Allowlisted Sorting & Field Projection",
              explanation:
                "Allowing `?sort=created_at` via string interpolation (`ORDER BY {sort}`) opens an instant SQL injection hole! Map user sort keys through a strict allowlist dictionary, cap `limit <= 100`, and support clean URI (`/v2/`) or header versioning.",
              keyIdea: "Whitelist sort columns via a static lookup map and enforce strict max page limits.",
              whatChanged: [
                "Mapped `?sort=` strictly through `SORT_MAP` dictionary (else 422)",
                "Enforced `1 <= limit <= 100` so `?limit=999999` cannot OOM servers",
              ],
              notice: "URL path versioning (`/api/v1/`, `/api/v2/`) is the clearest, most cache-friendly versioning strategy for public REST APIs.",
              code: `SORT_MAP = {"newest": "created_at DESC, id DESC", "price": "cents ASC, id ASC"}
order_sql = SORT_MAP.get(sort)
if not order_sql:
    raise HTTPException(422, "Invalid sort key")`,
              activeLines: [1, 2, 4],
              packet: "Allowlist Sort",
              telemetry: [
                tm("SQL Injection", "Blocked", "ok"),
                tm("Max Limit", "100 Capped", "ok"),
                tm("Versioning", "/api/v1 & v2", "ok"),
              ],
              stages: [
                st("in", "?sort=id;DROP", "Untrusted", "error"),
                st("map", "SORT_MAP", "Allowlist Check", "active", "422 Reject"),
                st("ver", "/api/v2/", "Clean Sunset", "done"),
              ],
              inspect: [
                kv("sort_allowlist", "Enforced", true),
                kv("max_limit", "100"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Route Ordering Shadowing & Deprecation Sunsets",
              explanation:
                "Declaring `/orders/{order_id}` ABOVE `/orders/summary` causes `'summary'` to match `{order_id}` and fail with 422! And when retiring `/api/v1/`, announce an explicit `Sunset` HTTP header date well in advance.",
              keyIdea: "Register static paths before parameterized paths and publish `Deprecation` + `Sunset` headers on retiring APIs.",
              whatChanged: [
                "Ordered `/orders/summary` before `/orders/{order_id}` in router",
                "Attached `Sunset: Sat, 31 Dec 2027 23:59:59 GMT` header on v1",
              ],
              notice: "Track v1 endpoint traffic metrics before shutting off a deprecated API version!",
              code: `@app.get("/orders/summary")   # Static route MUST come first!
def orders_summary(): ...
@app.get("/orders/{order_id}")
def get_order(order_id: int): ...`,
              activeLines: [1, 3],
              packet: "Static-First Route",
              telemetry: [
                tm("Shadow Bugs", "0", "ok"),
                tm("Sunset Header", "RFC 8594", "ok"),
                tm("v1 Visibility", "Tracked", "ok"),
              ],
              stages: [
                st("st", "/summary", "Matched #1", "done"),
                st("pr", "/{order_id}", "Skipped Safely", "active", "No Clash"),
                st("sn", "Sunset Header", "Clean Migration", "done"),
              ],
              inspect: [
                kv("route_order", "Static First", true),
                kv("sunset_header", "Enabled"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-11-api-auth-rate-limits-idempotency",
          3,
          "API Auth, Rate Limits & Idempotency",
          "python",
          `seen_keys = {}
def charge_once(idem_key: str, amount: int):
    if idem_key in seen_keys:
        return {"replayed": True, **seen_keys[idem_key]}
    res = {"tx_id": f"tx_{len(seen_keys)+1}", "charged": amount}
    seen_keys[idem_key] = res
    return {"replayed": False, **res}

print("1st try:", charge_once("k-101", 5000))
print("Retry:",   charge_once("k-101", 5000))`,
          [
            {
              tag: "CONCEPT",
              title: "1. JWT Verification, RBAC & Anti-IDOR Ownership Guards",
              explanation:
                "Authenticate callers via signed JWTs (`algorithms=['RS256']` explicitly pinned to block `alg: none`!), then authorize EVERY endpoint with BOTH role checks AND resource/tenant ownership (`WHERE id = :id AND tenant_id = :jwt_tenant`).",
              keyIdea: "401 = unauthenticated; 403 = forbidden; ALWAYS scope queries to the verified JWT's `tenant_id`.",
              whatChanged: [
                "Pinned allowed JWT algorithms explicitly on token verification",
                "Enforced tenant ownership in SQL `WHERE` clause to prevent IDOR",
              ],
              notice: "Never trust client-supplied `user_id` or `tenant_id` inside a POST JSON body—derive them strictly from the verified JWT!",
              code: `claims = jwt.decode(token, PUBLIC_KEY, algorithms=["RS256"])  # Pin alg!
row = db.find_order(order_id=id, tenant_id=claims["tenant_id"])`,
              activeLines: [1, 2],
              packet: "JWT + Tenant Scope",
              telemetry: [
                tm("alg:none", "Rejected 401", "ok"),
                tm("IDOR Risk", "Blocked", "ok"),
                tm("Identity", "Verified JWT", "ok"),
              ],
              stages: [
                st("jwt", "Verify RS256", "Pin Alg + exp", "done"),
                st("rbc", "Role + Tenant", "Anti-IDOR", "active", "Scoped SQL"),
                st("ok", "Authorized", "200 Safe", "done"),
              ],
              inspect: [
                kv("alg_pinned", "RS256", true),
                kv("idor_guard", "tenant_id in SQL"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Token Bucket Rate Limiting & `Idempotency-Key` Retries",
              explanation:
                "Protect APIs from bursts using Redis Token Bucket / Sliding Window rate limits (`429 Too Many Requests` + `Retry-After`). For payment/order `POST` mutations, require an `Idempotency-Key` UUID header so mobile network retries return the saved first result instead of double-charging!",
              keyIdea: "Rate limiting protects server capacity; `Idempotency-Key` makes `POST` retries 100% safe.",
              whatChanged: [
                "Stored `(idem_key, request_hash) -> saved_response` in Redis/DB",
                "Returned cached `201` on duplicate mobile retry with zero double-charge",
              ],
              notice: "Hash the request body alongside `Idempotency-Key`—if a client reuses the same key with a DIFFERENT amount, return `422`!",
              code: `if saved := idem_store.get(f"{user.id}:{idem_key}"):
    if saved.body_hash != sha256(raw_body):
        raise HTTPException(422, "Idempotency-Key reused with different body")
    return saved.response`,
              activeLines: [1, 2, 4],
              packet: "Idempotency Safe",
              telemetry: [
                tm("Double Charge", "0", "ok"),
                tm("Rate Limit", "429 + Header", "ok"),
                tm("Body Match", "SHA-256", "ok"),
              ],
              stages: [
                st("rl", "Rate Limit", "Token Bucket", "done"),
                st("idm", "Idem-Key Hit", "Return Cached", "active", "Zero Double"),
                st("ok", "Consistent", "Same 201 JSON", "done"),
              ],
              inspect: [
                kv("idempotency_ttl", "24 hours", true),
                kv("body_hash_check", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Non-Atomic Check-Then-Write & Missing Rate Headers",
              explanation:
                "Checking `if balance >= 50` in Python and subtracting later causes race-condition double-spends under concurrent requests! Wrap balance/inventory updates in `UPDATE ... WHERE stock >= :qty` or `SELECT ... FOR UPDATE`, and include `X-RateLimit-Remaining` headers.",
              keyIdea: "Enforce concurrency invariants atomically inside SQL (`WHERE stock >= qty`), never in app memory.",
              whatChanged: [
                "Replaced read-modify-write Python math with atomic conditional SQL `UPDATE`",
                "Blocked concurrent double-spend race test cleanly with `409 Conflict`",
              ],
              notice: "Return `Retry-After` on all 429s so SDKs know exactly how many seconds to pause.",
              code: `UPDATE inventory SET stock = stock - :qty
WHERE sku = :sku AND stock >= :qty
RETURNING stock;  -- Empty result -> 409 Out of Stock!`,
              activeLines: [1, 2, 3],
              packet: "Atomic SQL Guard",
              telemetry: [
                tm("Race Condition", "0%", "ok"),
                tm("Locking", "Atomic WHERE", "ok"),
                tm("429 Headers", "Retry-After", "ok"),
              ],
              stages: [
                st("bad", "Read-Then-Write", "Double Spend!", "error", "Race Bug"),
                st("sql", "Atomic UPDATE", "stock >= qty", "active", "1-Step Safe"),
                st("ok", "Zero Oversell", "Exact Stock", "done"),
              ],
              inspect: [
                kv("concurrency_guard", "Atomic SQL WHERE", true),
                kv("oversell_count", "0"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "Microservices",
      lessons: [
        makeBackendLesson(
          "be-12-service-boundaries",
          4,
          "Service Boundaries & Data Ownership",
          "yaml",
          `services = {
    "orders_svc":   {"owns": ["orders", "order_items"], "exposes": "REST / gRPC / Events"},
    "payments_svc": {"owns": ["ledger", "refunds"],     "exposes": "REST / Events"},
}
print("Strict DB-per-service ownership:", services)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Domain Boundaries & Database-per-Service Ownership",
              explanation:
                "If Service A and Service B both query and mutate the exact same SQL tables directly, they are a Distributed Monolith—a schema tweak in Service A breaks Service B! Each microservice owns its private database exclusively; other services interact ONLY through APIs or domain events.",
              caption: "Bounded Context -> Private Service Database -> Explicit API / Event Interface",
              keyIdea: "Never share database tables across microservice boundaries—share APIs and events instead.",
              whatChanged: [
                "Split `orders` and `payments` into separate private schemas/databases",
                "Billing queries `orders_svc` API or consumes `OrderPaid` events instead of joining `orders` table",
              ],
              notice: "Don't split into microservices on Day 1 for a 4-person startup—start with a clean Modular Monolith!",
              zones: [
                { id: "s1", label: "Orders Bounded Ctx", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "s2", label: "Payments Bounded Ctx", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Healthy Service Boundary Rules",
                kind: "cheatsheet",
                rows: [
                  { label: "Data Ownership", value: "Private DB per Service", badge: "No Shared SQL" },
                  { label: "Split Trigger", value: "Scale / Team / SLA", badge: "DDD Context" },
                  { label: "Anti-Pattern", value: "Distributed Monolith", badge: "Lockstep Depl" },
                ],
              },
              code: `service_boundaries:
  orders_svc:   { db: orders_pg,   public_interface: "/v1/orders + order.events" }
  payments_svc: { db: ledger_pg,   public_interface: "/v1/charges + payment.events" }`,
              activeLines: [2, 3],
              packet: "Private DB Boundary",
              telemetry: [
                tm("Shared Tables", "0", "ok"),
                tm("Deploy Coupling", "Independent", "ok"),
                tm("Boundary", "DDD Context", "ok"),
              ],
              stages: [
                st("ord", "Orders Svc", "Owns orders_pg", "done"),
                st("api", "API / Events", "Contract Only", "active", "Decoupled"),
                st("pay", "Payments Svc", "Owns ledger_pg", "done"),
              ],
              inspect: [
                kv("db_per_service", "Enforced", true),
                kv("cross_db_joins", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Handling Cross-Service Joins via Read Projections",
              explanation:
                "Without cross-database SQL `JOIN`s, how does `OrdersUI` show customer names? Either enrich on the read path via a fast cached lookup, or subscribe to `CustomerUpdated` events to keep a lightweight local read projection inside `orders_svc`!",
              keyIdea: "Maintain local read-only projections via domain events so services stay fast and autonomous even when neighbors slow down.",
              whatChanged: [
                "`orders_svc` caches `{ customer_id -> display_name }` from `CustomerUpdated` events",
                "`GET /orders` stays fast (8ms) even if `customers_svc` is rebooting",
              ],
              notice: "Local projections only store the tiny fields needed by that service—not a full replica of the owner's database.",
              code: `# Local read projection updated asynchronously by CustomerUpdated event:
on_event("customer.updated", lambda ev: local_cache.upsert(ev.id, ev.name))`,
              activeLines: [2],
              packet: "Local Projection",
              telemetry: [
                tm("Runtime Deps", "0 Sync Hops", "ok"),
                tm("Order GET p95", "8 ms", "ok"),
                tm("Availability", "Decoupled", "ok"),
              ],
              stages: [
                st("cus", "Customer Svc", "Emits Event", "done"),
                st("prj", "Local ReadView", "Stores Name", "active", "Autonomous"),
                st("ord", "GET /orders", "8ms No Hop", "done"),
              ],
              inspect: [
                kv("sync_dependencies", "0 on read", true),
                kv("projection_sync", "Async Event"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Nano-Services & Distributed Monolith Lockstep Deploys",
              explanation:
                "Splitting every 200-line CRUD entity into its own microservice creates 'nano-services' where adding 1 field forces coordinated deployments across 6 repos (`Distributed Monolith`)!",
              keyIdea: "If two services always deploy together and call each other synchronously in loops, merge them back together!",
              whatChanged: [
                "Merged tightly-coupled `cart_svc` and `pricing_svc` into one Commerce service",
                "Eliminated 5 internal network hops per checkout",
              ],
              notice: "Good microservices align with independent scaling needs, security isolation, or autonomous team boundaries.",
              code: `# Refactor rule: if Service A and B always deploy in lockstep -> MERGE!
# Checkout + Pricing + Promo -> single cohesive Commerce Service`,
              activeLines: [2],
              packet: "Right-Sized Svc",
              telemetry: [
                tm("Network Hops", "-5 Hops", "ok"),
                tm("Lockstep Deploys", "0", "ok"),
                tm("Latency", "4x Faster", "ok"),
              ],
              stages: [
                st("bad", "6 Nano-Svcs", "5 Hops / Req!", "error", "Dist Monolith"),
                st("mrg", "Cohesive Svc", "In-Process Call", "active", "Merged"),
                st("ok", "Clean Mesh", "Fast & Simple", "done"),
              ],
              inspect: [
                kv("nano_services", "Avoided", true),
                kv("hops_saved", "5"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-13-sync-rest-grpc-vs-async",
          4,
          "Sync REST/gRPC vs Async Messaging",
          "yaml",
          `patterns = [
    {"style": "REST (JSON/HTTP)", "speed": "Fast", "best": "Public Web & Browser APIs"},
    {"style": "gRPC (Protobuf/H2)", "speed": "Ultra-Fast", "best": "Internal Service-to-Service"},
    {"style": "Async Queue/Broker", "speed": "Decoupled", "best": "Emails, PDFs, Spiky Work"},
]
for p in patterns:
    print(f"{p['style']:20s} | {p['speed']:10s} | {p['best']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Synchronous REST/gRPC vs Asynchronous Queue/Event Brokers",
              explanation:
                "Synchronous REST/gRPC waits immediately for an answer (`Check Inventory -> 200 OK`). Asynchronous messaging (`Publish OrderCreated -> 202 Accepted`) hands work to a durable broker so slow email/PDF/webhook tasks never block checkout!",
              caption: "REST (Public JSON) vs gRPC (Binary Internal) vs Async Broker (Durable Decoupling)",
              keyIdea: "Use Sync calls ONLY when the caller needs the answer right now; push side-effects to Async queues.",
              whatChanged: [
                "Kept synchronous gRPC check strictly for real-time inventory lock",
                "Moved PDF receipt + email + analytics onto async event broker",
              ],
              notice: "Chaining 6 synchronous microservices degrades availability exponentially (`0.99^6 = 94%` uptime!).",
              zones: [
                { id: "syn", label: "Sync RPC Path", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "asy", label: "Async Event Broker", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "REST vs gRPC vs Async Messaging",
                kind: "cheatsheet",
                rows: [
                  { label: "REST JSON", value: "Human-Readable · Web", badge: "External" },
                  { label: "gRPC Protobuf", value: "Binary · HTTP/2 · 5x Small", badge: "Internal RPC" },
                  { label: "Async Broker", value: "Buffered · Retryable", badge: "Side-Effects" },
                ],
              },
              code: `# Checkout: Sync ONLY for critical stock lock; Async for everything else!
stock_ok = grpc_inventory.Reserve(sku=item.sku, qty=item.qty, timeout=0.5)
event_bus.publish("order.confirmed", {"order_id": order.id})`,
              activeLines: [2, 3],
              packet: "Sync + Async Split",
              telemetry: [
                tm("Checkout p95", "45 ms", "ok"),
                tm("Email Failure", "Isolated", "ok"),
                tm("gRPC Payload", "5x Smaller", "ok"),
              ],
              stages: [
                st("rst", "Public REST", "POST /checkout", "done"),
                st("grp", "Internal gRPC", "Reserve Stock", "active", "Binary H2"),
                st("bus", "Async Broker", "Email + Invoice", "done"),
              ],
              inspect: [
                kv("sync_scope", "Inventory Reserve", true),
                kv("async_scope", "Email, Invoice, BI"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. gRPC + Protobuf Contracts for High-Throughput Internal RPC",
              explanation:
                "Unlike JSON text parsing, gRPC compiles strict `.proto` schemas into binary Protobuf payloads multiplexed over HTTP/2—cutting CPU serialization overhead 5x–10x and supporting bidirectional streaming + built-in deadline propagation.",
              keyIdea: "gRPC gives strongly typed contracts, compact binary frames, and automatic deadline propagation.",
              whatChanged: [
                "Replaced internal JSON REST hop with `.proto` gRPC service",
                "Serialization CPU dropped 78% with zero field-name mismatch bugs",
              ],
              notice: "Browsers cannot speak raw HTTP/2 gRPC directly without gRPC-Web or an API Gateway translator—use REST at the public edge!",
              code: `syntax = "proto3";
service InventoryService {
  rpc ReserveStock (ReserveRequest) returns (ReserveReply);
}
message ReserveRequest { string sku = 1; int32 qty = 2; }`,
              activeLines: [2, 3, 5],
              packet: "gRPC Protobuf",
              telemetry: [
                tm("CPU Save", "78% Less", "ok"),
                tm("Contract", "Typed .proto", "ok"),
                tm("Deadlines", "Propagated", "ok"),
              ],
              stages: [
                st("prt", ".proto Schema", "Typed Codegen", "done"),
                st("bin", "Protobuf Bin", "5x Compact", "active", "HTTP/2 Mux"),
                st("srv", "gRPC Handler", "Deadline Guard", "done"),
              ],
              inspect: [
                kv("protocol", "gRPC / HTTP2", true),
                kv("encoding", "Protobuf Binary"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Distributed Sync Call Chains & Missing Deadlines",
              explanation:
                "If Service A calls B -> C -> D synchronously without propagating a strict remaining deadline (`context deadline`), an upstream timeout leaves D burning DB CPU for a user who already hung up 10 seconds ago!",
              keyIdea: "Propagate remaining request deadlines across every internal RPC and cap sync chain depth <= 3.",
              whatChanged: [
                "Enforced 800ms total request budget propagated via `grpc-timeout`",
                "Downstream services abort stale work the instant remaining budget hits 0",
              ],
              notice: "Never turn a reliable async queue into synchronous RPC polling!",
              code: `# Propagate remaining timeout budget across RPC hops:
remaining_ms = max(50, ctx.deadline_ms - elapsed_ms)
grpc_client.call(req, timeout_ms=remaining_ms)`,
              activeLines: [2, 3],
              packet: "Deadline Budget",
              telemetry: [
                tm("Zombie Work", "0%", "ok"),
                tm("Max Depth", "<= 3 Hops", "ok"),
                tm("Cascade Stall", "Prevented", "ok"),
              ],
              stages: [
                st("bad", "No Timeout", "D Runs Forever!", "error", "Cascading"),
                st("dl", "Budget 800ms", "Propagated", "active", "Aborts Fast"),
                st("ok", "Clean Shed", "Resources Free", "done"),
              ],
              inspect: [
                kv("deadline_prop", "Enabled", true),
                kv("max_sync_depth", "3"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-14-api-gateways-service-mesh",
          4,
          "API Gateways & Service Mesh",
          "yaml",
          `traffic_split = {
    "north_south": "Client -> API Gateway (Auth, Rate Limit, Routing)",
    "east_west":   "Service A -> Envoy Sidecar (mTLS) -> Envoy Sidecar -> Service B",
}
print("Edge vs Mesh separation:", traffic_split)`,
          [
            {
              tag: "CONCEPT",
              title: "1. API Gateway (North-South) vs Service Mesh (East-West)",
              explanation:
                "An API Gateway sits at the front door (North-South) handling client JWT auth, public rate limiting, WAF, and path routing (`/orders`, `/auth`). A Service Mesh operates internally (East-West) via sidecar proxies handling automatic mTLS, retries, and canary splits between microservices.",
              keyIdea: "API Gateway secures external client-to-cluster traffic; Service Mesh manages internal service-to-service traffic.",
              whatChanged: [
                "Centralized OAuth/JWT verification and 429 rate limits in API Gateway",
                "Offloaded mTLS rotation and circuit breaking to Service Mesh sidecars",
              ],
              notice: "Don't copy-paste JWT validation, CORS, and rate-limiting middleware into 15 separate microservices—put them in the Gateway!",
              code: `gateway_north_south:
  verify_jwt:   true
  rate_limit:   "100 req/min per tenant"
service_mesh_east_west:
  mtls_mode:    STRICT
  auto_retries: { attempts: 2, per_try_timeout: "500ms" }`,
              activeLines: [2, 3, 5, 6],
              packet: "Gateway + Mesh",
              telemetry: [
                tm("Edge Auth", "1 Gateway", "ok"),
                tm("Internal mTLS", "STRICT", "ok"),
                tm("App Crypto", "0 Code Needed", "ok"),
              ],
              stages: [
                st("ext", "Public Client", "HTTPS -> GW", "done"),
                st("gw", "API Gateway", "JWT + Rate Lim", "active", "North-South"),
                st("msh", "Service Mesh", "mTLS Sidecars", "done", "East-West"),
              ],
              inspect: [
                kv("north_south", "API Gateway", true),
                kv("east_west", "Service Mesh mTLS", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Sidecar Proxies & Ambient/eBPF Meshes Without App Changes",
              explanation:
                "With a Service Mesh, your Python/Go container sends plain fast `localhost` HTTP while an adjacent Envoy sidecar (or node-level eBPF ztunnel) upgrades the hop to rotated mTLS, collects Prometheus latency histograms, and splits canary weights cleanly.",
              keyIdea: "Service Mesh proxies inject observability, mTLS, and traffic shifting without touching application code.",
              whatChanged: [
                "Rolled out 10% canary split `payments-v2` via mesh VirtualService",
                "Collected uniform golden signals (RPS, errors, p99) across all languages",
              ],
              notice: "Only adopt a full Service Mesh once you run enough microservices (typically 10+) that mTLS and uniform telemetry outweigh proxy overhead!",
              code: `# Mesh Traffic Shift: 90% v1 / 10% v2 canary without redeploying!
http_route:
  - destination: payments-v1, weight: 90
  - destination: payments-v2, weight: 10`,
              activeLines: [3, 4],
              packet: "Mesh Canary 10%",
              telemetry: [
                tm("v1 Weight", "90%", "ok"),
                tm("v2 Canary", "10%", "ok"),
                tm("App Changes", "0 Lines", "ok"),
              ],
              stages: [
                st("app", "App Container", "Plain HTTP Local", "done"),
                st("pxy", "Mesh Proxy", "mTLS + 90/10", "active", "Canary"),
                st("dst", "v1 / v2 Pods", "Auto Observed", "done"),
              ],
              inspect: [
                kv("canary_split", "90 / 10", true),
                kv("telemetry", "Uniform Golden"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Putting Heavy Business Logic Inside the API Gateway",
              explanation:
                "Turning an API Gateway into a bloated script engine performing multi-service DB lookups makes the Gateway a fragile Single Point of Failure! Keep Gateways thin (routing, auth, limits) and avoid double-retrying across both Mesh AND App code (Retry Storm!).",
              keyIdea: "Keep Gateways thin and configure retries at ONE layer only so retries don't multiply exponentially.",
              whatChanged: [
                "Removed custom database calls from API Gateway plugins",
                "Disabled app-level HTTP retries where Mesh sidecar already retries idempotent GETs",
              ],
              notice: "3 app retries x 3 mesh retries x 3 gateway retries = 27x amplification during an outage!",
              code: `# Prevent 27x Retry Storm: retry ONLY at one layer (and ONLY idempotent calls!)
app_client_retries: 0
mesh_sidecar_retries: { attempts: 2, retry_on: "503,reset", methods: ["GET"] }`,
              activeLines: [2, 3],
              packet: "No Retry Storm",
              telemetry: [
                tm("Gateway Mode", "Thin Proxy", "ok"),
                tm("Retry Amp", "2x Bounded", "ok"),
                tm("SPOF Logic", "Removed", "ok"),
              ],
              stages: [
                st("bad", "3x3x3 Retries", "27x Flood!", "error", "Retry Storm"),
                st("one", "1 Retry Layer", "GET Only (2x)", "active", "Bounded"),
                st("ok", "Thin Gateway", "Fast & Safe", "done"),
              ],
              inspect: [
                kv("retry_layer", "Mesh Only (2x)", true),
                kv("gateway_db_calls", "0"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-15-distributed-tracing-telemetry",
          4,
          "Distributed Tracing & Telemetry",
          "python",
          `trace_id = "4bf92f3577b34da6a3ce929d0e0e4736"
spans = [
    {"svc": "gateway",  "span": "s1", "parent": None, "ms": 48},
    {"svc": "orders",   "span": "s2", "parent": "s1", "ms": 41},
    {"svc": "postgres", "span": "s3", "parent": "s2", "ms": 34},
]
for sp in spans:
    print(f"trace={trace_id[:8]}.. | {sp['svc']:8s} | parent={str(sp['parent']):4s} | {sp['ms']}ms")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Traces, Spans & W3C `traceparent` Context Propagation",
              explanation:
                "When 1 user click hits 6 microservices, single-server logs are useless. Distributed Tracing assigns ONE global `trace_id` propagated via the W3C `traceparent` HTTP/queue header, recording each hop as a child `span` with start time, duration, and tags—forming a visual Waterfall!",
              keyIdea: "One `trace_id` + parent-child `span_id` links turns scattered logs into a single millisecond waterfall.",
              whatChanged: [
                "Gateway minted W3C `traceparent` header on incoming request",
                "OpenTelemetry SDK linked `gateway -> orders -> postgres` spans automatically",
              ],
              notice: "Always pass `traceparent` inside async message queue headers too—not just HTTP calls!",
              code: `# W3C Trace Context header injected across every HTTP & queue hop:
headers["traceparent"] = f"00-{trace_id}-{span_id}-01"`,
              activeLines: [2],
              packet: "W3C traceparent",
              telemetry: [
                tm("Standard", "OpenTelemetry", "ok"),
                tm("Hops Linked", "3 / 3 Spans", "ok"),
                tm("Slow Span", "PG 34ms (71%)", "ok"),
              ],
              stages: [
                st("gw", "Gateway s1", "48 ms Total", "done"),
                st("ord", "Orders s2", "41 ms Child", "done"),
                st("pg", "Postgres s3", "34 ms Bottleneck", "active", "71% Time"),
              ],
              inspect: [
                kv("trace_id", "4bf92f35...", true),
                kv("bottleneck_span", "postgres (34ms)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Exemplars Connect Metrics Alerts Directly to Slow Traces",
              explanation:
                "Metrics tell you p99 latency jumped to 2.1s; Traces tell you WHY. With OpenTelemetry Exemplars, clicking the spike dot on your Grafana p99 latency chart opens the exact slow `trace_id` waterfall in 1 second!",
              keyIdea: "Correlate Metrics (Exemplars), Traces (`trace_id`), and Structured JSON Logs into one unified workflow.",
              whatChanged: [
                "Attached `trace_id` exemplars to Prometheus HTTP latency histograms",
                "Injected `trace_id` into every JSON log line emitted during that span",
              ],
              notice: "Scrub sensitive headers (`Authorization`, `Cookie`, passwords) inside OpenTelemetry Collector before storing traces!",
              code: `{"ts":"2026-05-01T10:12Z","level":"ERROR","trace_id":"4bf92f35","msg":"lock_wait_timeout"}`,
              activeLines: [1],
              packet: "Log + Trace Link",
              telemetry: [
                tm("MTTR", "40m -> 3m", "ok"),
                tm("Exemplars", "Enabled", "ok"),
                tm("PII Scrub", "OTel Collector", "ok"),
              ],
              stages: [
                st("met", "p99 Alert", "Click Exemplar", "done"),
                st("trc", "Waterfall", "Pinpoint Span", "active", "1-Click"),
                st("log", "JSON Logs", "Filtered by ID", "done"),
              ],
              inspect: [
                kv("correlated_pillars", "Metrics+Traces+Logs", true),
                kv("mttr_min", "3"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: 100% Head Sampling Dropping Errors & High Collector Cost",
              explanation:
                "Sampling 100% of traces at 50,000 RPS bankrupts storage—while naive 1% Head Sampling at the gateway throws away 99% of your rare `500` crash traces! Use Tail-Based Sampling in the OTel Collector: keep 100% of errors & slow traces (`>500ms`), sample 5% of fast `200 OK`s.",
              keyIdea: "Use Tail-Based Sampling so every error and slow outlier trace is kept while fast 200 OKs stay cheap.",
              whatChanged: [
                "Configured OTel Collector tail_sampling policy",
                "Retained 100% of 5xx/slow traces while cutting trace storage bills 88%",
              ],
              notice: "Tail sampling requires routing all spans of the same `trace_id` to the same OTel Collector instance (load-balancing exporter).",
              code: `tail_sampling_policies:
  - { name: keep_errors, type: status_code, status_codes: [ERROR] }
  - { name: keep_slow,   type: latency, threshold_ms: 500 }
  - { name: sample_fast, type: probabilistic, sampling_percentage: 5 }`,
              activeLines: [2, 3, 4],
              packet: "Tail Sampling",
              telemetry: [
                tm("Errors Kept", "100%", "ok"),
                tm("Slow >500ms", "100%", "ok"),
                tm("Storage Cost", "-88%", "ok"),
              ],
              stages: [
                st("bad", "1% Head Sample", "Drops 99% Bugs!", "error", "Blind"),
                st("col", "OTel Collector", "Tail-Based Rule", "active", "100% Errors"),
                st("ok", "88% Cheaper", "Full Bug Signal", "done"),
              ],
              inspect: [
                kv("error_retention", "100%", true),
                kv("fast_200_sample", "5%"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "Structural Patterns",
      lessons: [
        makeBackendLesson(
          "be-16-modular-monolith-hexagonal",
          5,
          "Modular Monoliths & Hexagonal Architecture",
          "typescript",
          `// Hexagonal Port (Interface) + Pure Domain Logic:
type PaymentPort = { charge: (cents: number) => boolean };
function placeOrder(cents: number, gw: PaymentPort) {
  if (cents <= 0) return { ok: false, reason: "Invalid amount" };
  return gw.charge(cents) ? { ok: true } : { ok: false, reason: "Declined" };
}
console.log("Mocked unit test (0ms):", placeOrder(2500, { charge: () => true }));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Modular Monolith: Clean Boundaries Without Network Tax",
              explanation:
                "A Modular Monolith deploys as ONE fast binary while organizing code into strict domain modules (`orders/`, `billing/`, `inventory/`) that communicate ONLY through typed public module interfaces—never importing another module's internal database models!",
              caption: "HTTP/Queue Adapters -> Application Domain Core (Ports) -> DB/Gateway Adapters",
              keyIdea: "Get 90% of microservice modularity with 0% network latency, 0% distributed transactions, and 1 deploy.",
              whatChanged: [
                "Blocked cross-module private repository imports via ESLint/ArchUnit",
                "Modules call each other via clean typed facade interfaces in RAM",
              ],
              notice: "A Modular Monolith also gives you clean seams if one module ever genuinely needs extraction into a microservice later!",
              zones: [
                { id: "in", label: "Driving Adapters", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "dom", label: "Pure Domain Core", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "out", label: "Driven Adapters", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Hexagonal (Ports & Adapters)",
                kind: "cheatsheet",
                rows: [
                  { label: "Domain Core", value: "Zero SQL / HTTP Imports", badge: "Pure Logic" },
                  { label: "Ports", value: "TypeScript/Py Interfaces", badge: "Contracts" },
                  { label: "Adapters", value: "FastAPI, Postgres, Redis", badge: "Swappable" },
                ],
              },
              code: `// ArchUnit / ESLint boundary: Billing CANNOT import Orders internal tables!
import { getOrderSummary } from "@/modules/orders/public-api";`,
              activeLines: [2],
              packet: "Module Boundary",
              telemetry: [
                tm("Deploy Unit", "1 Clean App", "ok"),
                tm("Cross-Imports", "Blocked in CI", "ok"),
                tm("Call Latency", "0.01 ms RAM", "ok"),
              ],
              stages: [
                st("http", "HTTP Adapter", "REST / GraphQL", "done"),
                st("core", "Domain Core", "Pure Business", "active", "Hexagonal"),
                st("db", "DB Adapter", "Postgres / Mock", "done"),
              ],
              inspect: [
                kv("architecture", "Modular Monolith", true),
                kv("core_deps", "Zero Framework Imports"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Ports & Adapters (Hexagonal) Make Testing Instant & Swappable",
              explanation:
                "In Hexagonal Architecture, the Domain Core defines abstract Ports (`PaymentGatewayPort`, `OrderRepoPort`). Postgres, Payment Gateway, or FastAPI live on the outside as Adapters implementing those Ports—so domain unit tests run in 2ms with zero Docker or network!",
              keyIdea: "Depend on abstractions (Ports) inside your core; swap real Postgres/HTTP adapters at the edges.",
              whatChanged: [
                "Extracted `PaymentGatewayPort` interface out of checkout business logic",
                "Unit test suite runs 200 domain rules in 40ms using in-memory fakes",
              ],
              notice: "Dependencies always point INWARD: Adapters depend on the Domain Core; the Core NEVER imports Express, Django, or SQLAlchemy!",
              code: `interface OrderRepositoryPort {
  save(order: Order): Promise<void>;
}
// PostgresOrderRepo & InMemoryFakeRepo both implement OrderRepositoryPort!`,
              activeLines: [1, 2, 4],
              packet: "Port & Adapter",
              telemetry: [
                tm("Unit Suite", "40 ms", "ok"),
                tm("Framework Lock", "0%", "ok"),
                tm("DB Swap", "1 Adapter", "ok"),
              ],
              stages: [
                st("prt", "Port Interface", "OrderRepoPort", "done"),
                st("tst", "In-Memory Fake", "40ms Unit Test", "active", "Zero Docker"),
                st("prd", "Postgres Adpt", "Prod SQL", "done"),
              ],
              inspect: [
                kv("dependency_rule", "Inward Only", true),
                kv("test_runtime_ms", "40"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Over-Abstracting Simple CRUD With 8 Boilerplate Layers",
              explanation:
                "Adding `Port -> Adapter -> Mapper -> Factory -> Impl` for a simple 10-line health-check or read-only admin table slows teams down for zero gain! Apply Hexagonal Ports around rich business logic and external third-party integrations.",
              keyIdea: "Use Hexagonal Ports where business rules or external vendors live; keep simple read queries lean.",
              whatChanged: [
                "Applied strict Ports on Checkout, Billing, and Ledger domains",
                "Kept simple admin read-views direct and concise",
              ],
              notice: "Beware the 'Big Ball of Mud' monolith where modules reach straight into each other's tables—enforce module boundaries in CI!",
              code: `// Pragmatic balance:
// Rich Domain (Checkout/Billing) -> Hexagonal Ports & Adapters
// Simple Read View (Admin list)  -> Direct Read Query`,
              activeLines: [2, 3],
              packet: "Pragmatic Layers",
              telemetry: [
                tm("Boilerplate", "Minimal", "ok"),
                tm("Core Protection", "Strict", "ok"),
                tm("Dev Velocity", "High", "ok"),
              ],
              stages: [
                st("bad", "8-Layer CRUD", "Over-Engineered", "error", "Slow Dev"),
                st("dom", "Rich Domains", "Hexagonal Core", "active", "Tested"),
                st("ok", "CI Boundary", "Zero Mud", "done"),
              ],
              inspect: [
                kv("hexagonal_scope", "Rich Domains + External", true),
                kv("ci_lint", "Enforced"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-17-event-driven-plugin-architectures",
          5,
          "Event-Driven & Plugin Architectures",
          "typescript",
          `const handlers = new Map<string, Array<(ev: { id: string }) => void>>();
const on = (topic: string, fn: (ev: { id: string }) => void) =>
  handlers.set(topic, [...(handlers.get(topic) ?? []), fn]);

on("order.paid", (e) => console.log("Email receipt ->", e.id));
on("order.paid", (e) => console.log("Loyalty points ->", e.id));
for (const fn of handlers.get("order.paid") ?? []) fn({ id: "ORD-77" });`,
          [
            {
              tag: "CONCEPT",
              title: "1. Decoupled Pub/Sub Events vs Hardcoded Imperative Chains",
              explanation:
                "Instead of `checkout()` directly calling `email.send()`, `loyalty.add()`, `analytics.track()`, and `warehouse.notify()`, Checkout emits ONE `order.paid` event. New subscribers attach without ever editing checkout code!",
              keyIdea: "Event-Driven Architecture obeys the Open-Closed Principle: add new reactions without modifying the producer.",
              whatChanged: [
                "Checkout emits `order.paid` once and returns `201` immediately",
                "Email, Loyalty, and Fraud subscribers react independently",
              ],
              notice: "Distinguish Domain Notifications (tiny `{ id }` events) from Event-Carried State Transfer (carrying full `{ items, total }` snapshot).",
              code: `// Producer knows ZERO downstream consumers:
await eventBus.publish("order.paid", { orderId: "ORD-77", userId: "u_9", cents: 4900 });`,
              activeLines: [2],
              packet: "Pub/Sub Fanout",
              telemetry: [
                tm("Coupling", "Zero to Sinks", "ok"),
                tm("New Feature", "Add Subscriber", "ok"),
                tm("Blast Radius", "Isolated", "ok"),
              ],
              stages: [
                st("pub", "Checkout Svc", "Emit order.paid", "done"),
                st("bus", "Event Bus", "Fan-Out Async", "active", "Decoupled"),
                st("sub", "3 Subscribers", "Mail/Pts/BI", "done"),
              ],
              inspect: [
                kv("producer_coupled", "False", true),
                kv("subscribers", "3 independent"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Microkernel / Plugin Architecture for Extensible Platforms",
              explanation:
                "Platforms like IDEs, bundlers, and payment gateways keep a tiny Core Kernel (`lifecycle hooks` + `Registry`) while features ship as isolated Plugins (`CardPlugin`, `WebhookPlugin`, `TaxPlugin`) implementing a stable SDK contract.",
              keyIdea: "Plugin architectures isolate third-party or feature extensions behind a strict Core SDK contract.",
              whatChanged: [
                "Defined `TaxCalculatorPlugin` interface loaded from registry",
                "Added EU VAT plugin with zero edits to core checkout engine",
              ],
              notice: "Run untrusted third-party plugins inside sandboxed WebAssembly (Wasm) or isolated containers with strict timeouts and memory limits!",
              code: `interface PaymentPlugin {
  name: string;
  supports(currency: string): boolean;
  authorize(cents: number): Promise<AuthResult>;
}`,
              activeLines: [1, 3, 4],
              packet: "Plugin Registry",
              telemetry: [
                tm("Core Size", "Minimal", "ok"),
                tm("Extensibility", "Hot-Plug", "ok"),
                tm("Isolation", "Typed SDK", "ok"),
              ],
              stages: [
                st("krn", "Core Kernel", "Hook Lifecycle", "done"),
                st("reg", "Plugin Reg", "Loads Tax/Pay", "active", "SDK Contract"),
                st("snd", "Sandboxed", "Timeout Guard", "done"),
              ],
              inspect: [
                kv("pattern", "Microkernel Plugin", true),
                kv("sandbox", "Wasm / Isolate"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Event Ping-Pong Loops & Invisible Event Spaghetti",
              explanation:
                "When Event A triggers Service 2 which emits Event B which triggers Service 1 to emit Event A again, you get an infinite cloud-bill loop! Also, without a central event catalog and correlation IDs, debugging multi-hop flows becomes guesswork.",
              keyIdea: "Carry `correlation_id` + `causation_id` on every event, document schemas in an Event Catalog, and guard against cycles.",
              whatChanged: [
                "Enforced `correlation_id` + `hop_count <= 8` loop breaker on every event",
                "Published AsyncAPI event catalog mapping producers and consumers",
              ],
              notice: "Never use blind pub/sub when you actually need a strict tracked multi-step workflow—use an orchestrated Saga instead!",
              code: `event_envelope = {
    "event_type": "order.paid",
    "correlation_id": trace_id,
    "causation_id": parent_event_id,
    "hop_count": prev_hop + 1,  # Reject if > 8!
}`,
              activeLines: [3, 4, 5],
              packet: "Loop + Trace Guard",
              telemetry: [
                tm("Ping-Pong", "Blocked >8", "ok"),
                tm("Traceable", "correlation_id", "ok"),
                tm("Catalog", "AsyncAPI", "ok"),
              ],
              stages: [
                st("bad", "A -> B -> A", "Infinite Loop!", "error", "Storm"),
                st("hop", "hop_count <= 8", "Cycle Breaker", "active", "Guarded"),
                st("ok", "AsyncAPI Doc", "Clear Graph", "done"),
              ],
              inspect: [
                kv("max_hops", "8", true),
                kv("tracing_ids", "correlation + causation"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 6,
      title: "Distributed Data Patterns",
      lessons: [
        makeBackendLesson(
          "be-18-saga-pattern",
          6,
          "The Saga Pattern",
          "python",
          `steps = ["reserve_inventory", "charge_card", "book_shipping"]
completed = []
for s in steps:
    if s == "book_shipping":
        print("FAIL at", s, "-> Running compensations:", list(reversed(completed)))
        break
    completed.append("refund_card" if s == "charge_card" else "release_inventory")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Distributed Two-Phase Commit (2PC) Fails Microservices",
              explanation:
                "You can't wrap `Orders DB`, `Inventory DB`, and `PaymentGateway` inside one SQL `BEGIN; ... COMMIT;`. Two-Phase Commit holds cross-network locks that freeze everything if one service hiccups! The Saga Pattern breaks a distributed workflow into local ACID transactions paired with Compensating Actions on failure.",
              caption: "Local TX 1 -> Local TX 2 -> Failure at TX 3 -> Compensate TX 2 -> Compensate TX 1",
              keyIdea: "Sagas trade strict global locking for Eventual Consistency + explicit Compensating Rollback steps.",
              whatChanged: [
                "Replaced distributed locking with 3 sequential local ACID steps",
                "Failed `book_shipping` triggered `refund_card` then `release_inventory`",
              ],
              notice: "Compensating actions are semantic undos (`Refund` / `Restock`), NOT database rollbacks—the original charge still appears in audit history!",
              zones: [
                { id: "fwd", label: "Forward Local TXs", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "cmp", label: "Compensate Rollback", fromIdx: 2, toIdx: 2, tone: "rose" },
              ],
              noteCard: {
                title: "Choreography vs Orchestration Saga",
                kind: "cheatsheet",
                rows: [
                  { label: "Choreography", value: "Services Emit Events", badge: "2-3 Steps" },
                  { label: "Orchestration", value: "Central State Machine", badge: "4+ Complex" },
                  { label: "Rule #1", value: "Compensations Idempotent", badge: "Retry Safe" },
                ],
              },
              code: `# Saga Forward vs Compensating Actions:
# T1: ReserveStock   <-> C1: ReleaseStock
# T2: ChargePayment  <-> C2: RefundPayment
# T3: BookCourier    <-> C3: CancelCourier`,
              activeLines: [2, 3, 4],
              packet: "Saga Compensate",
              telemetry: [
                tm("Global Locks", "0", "ok"),
                tm("Undo Mode", "Compensate", "ok"),
                tm("Consistency", "Eventual", "ok"),
              ],
              stages: [
                st("t1", "T1: Reserve", "Committed Local", "done"),
                st("t2", "T2: Charge", "Committed Local", "done"),
                st("t3", "T3: Courier", "Fail -> Undo T2,T1", "error", "Compensate"),
              ],
              inspect: [
                kv("saga_state", "COMPENSATING", true),
                kv("global_2pc_locks", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Choreography vs Orchestration State Machine",
              explanation:
                "In Choreography, services react to each other's events (`OrderCreated -> StockReserved -> Paid`). Great for 2–3 steps, messy at 6+! In Orchestration (Temporal / Step Functions), ONE durable Orchestrator tracks the state machine and commands each step cleanly.",
              keyIdea: "Use Choreography for tiny 2–3 step flows; use a durable Orchestrator for multi-step business workflows.",
              whatChanged: [
                "Moved 6-step order fulfillment workflow into a durable Orchestrator",
                "Gained 1-place visibility into every in-flight order's exact step",
              ],
              notice: "Put a Pivot Transaction (like `ChargeCard`) cleanly in your Saga: steps before it are retryable/compensatable; steps after it MUST retry forward until done!",
              code: `# Durable Saga Orchestrator state machine:
state = saga_db.load(order_id)  # Survives orchestrator crashes!
# PENDING -> STOCK_RESERVED -> CHARGED -> SHIPPED (or COMPENSATED)`,
              activeLines: [2, 3],
              packet: "Saga Orchestrator",
              telemetry: [
                tm("Visibility", "1 Dashboard", "ok"),
                tm("Crash Safe", "Durable Log", "ok"),
                tm("Cycles", "0", "ok"),
              ],
              stages: [
                st("orc", "Orchestrator", "Durable State", "active", "Controls Flow"),
                st("pay", "Payment Svc", "Command: Charge", "done"),
                st("shp", "Shipping Svc", "Command: Book", "done"),
              ],
              inspect: [
                kv("saga_style", "Orchestration", true),
                kv("durable_state", "Persisted"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Non-Idempotent Compensations & Dirty Saga Reads",
              explanation:
                "If a network glitch retries `RefundPayment` twice, you lose money twice unless every forward AND compensating step is idempotent! Also, another user reading the order mid-Saga sees `PENDING`—design UIs explicitly for `Processing / Pending` intermediate states.",
              keyIdea: "Make every forward and compensating step idempotent, and expose explicit `PENDING` states to handle lack of isolation.",
              whatChanged: [
                "Keyed every `Refund` and `ReleaseStock` by `(saga_id, step_name)`",
                "Showed clear `'Confirming payment...'` state in UI until Saga finalizes",
              ],
              notice: "Never skip testing partial failure paths (e.g. kill Step 3 in staging) to prove compensations actually run!",
              code: `# Idempotent compensation keyed by saga_id:
refund_payment(saga_id=order_id, idempotency_key=f"refund:{order_id}")`,
              activeLines: [2],
              packet: "Idempotent Undo",
              telemetry: [
                tm("Double Refund", "0", "ok"),
                tm("Pending State", "UI Handled", "ok"),
                tm("Chaos Tested", "Step 3 Fail", "ok"),
              ],
              stages: [
                st("cmp", "Undo Retry", "idem=refund:42", "done"),
                st("ded", "Dedup Check", "Already Refunded", "active", "Safe"),
                st("ok", "Clean State", "Zero Drift", "done"),
              ],
              inspect: [
                kv("idem_undo", "True", true),
                kv("isolation_note", "Semantic Lock / Pending"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-19-cqrs-event-sourcing",
          6,
          "CQRS & Event Sourcing",
          "python",
          `events = [
    {"type": "Deposited", "usd": 100},
    {"type": "Withdrawn", "usd": 35},
    {"type": "Deposited", "usd": 20},
]
balance = sum(e["usd"] if e["type"] == "Deposited" else -e["usd"] for e in events)
print(f"Replayed {len(events)} immutable events -> Current Balance: \${balance}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. CQRS: Separate Optimized Write Models From Read Models",
              explanation:
                "Command Query Responsibility Segregation (CQRS) splits Writes (`Commands` into normalized ACID Postgres) from Reads (`Queries` against pre-joined Redis/Elasticsearch projections)—letting reads and writes scale and model independently.",
              keyIdea: "CQRS separates write-side validation consistency from fast read-side denormalized queries.",
              whatChanged: [
                "Writes commit cleanly to normalized `orders` Postgres tables",
                "Reads hit pre-flattened search & dashboard views in <5ms",
              ],
              notice: "You can adopt CQRS (separate Read/Write models) WITHOUT using Event Sourcing—they are two separate patterns!",
              code: `# CQRS Split:
# Command (Write): POST /orders -> Normalized Postgres ACID
# Query   (Read):  GET  /search -> Pre-Joined Read Projection (5ms)`,
              activeLines: [2, 3],
              packet: "Write / Read Split",
              telemetry: [
                tm("Write Model", "Normalized ACID", "ok"),
                tm("Read Model", "5ms Denorm", "ok"),
                tm("Read Scale", "Independent", "ok"),
              ],
              stages: [
                st("cmd", "Write Command", "Postgres ACID", "done"),
                st("prj", "Async Sync", "Build Read View", "active", "CQRS"),
                st("qry", "Fast Query", "5ms Read Store", "done"),
              ],
              inspect: [
                kv("pattern", "CQRS", true),
                kv("read_latency_ms", "5"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Event Sourcing: Append-Only Event Log as Source of Truth",
              explanation:
                "Instead of overwriting `balance = 85` in place (forgetting HOW it became 85), Event Sourcing stores an immutable append-only log (`AccountOpened`, `Deposited $100`, `Withdrawn $35`). Current state is simply a fold over those events—giving a 100% audit trail and time-travel debugging!",
              keyIdea: "Event Sourcing persists every state transition as an immutable fact, making audit trails and replay native.",
              whatChanged: [
                "Ledger stores immutable domain events with optimistic `version` check",
                "Replaying events reproduces exact account balance at any historical date",
              ],
              notice: "Use optimistic concurrency (`expected_version = N`) when appending events so two concurrent withdrawals never conflict!",
              code: `-- Append with Optimistic Concurrency Check (no lost updates!):
INSERT INTO ledger_events (stream_id, version, event_type, payload)
VALUES ('acct_42', 4, 'Withdrawn', '{"usd": 35}');
-- Unique index on (stream_id, version) rejects concurrent v4 collision!`,
              activeLines: [2, 3, 4],
              packet: "Event Log Fold",
              telemetry: [
                tm("Audit Trail", "100% Complete", "ok"),
                tm("Concurrency", "Version Lock", "ok"),
                tm("Time Travel", "Native Replay", "ok"),
              ],
              stages: [
                st("ev1", "Deposited +100", "v1 Appended", "done"),
                st("ev2", "Withdrawn -35", "v2 Appended", "done"),
                st("fld", "Fold State", "Balance = $65", "active", "Derived"),
              ],
              inspect: [
                kv("source_of_truth", "Append Event Log", true),
                kv("version_lock", "Unique(stream, ver)"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Long Replay Times & Immutable Schema Evolution",
              explanation:
                "Replaying 200,000 events every time a user opens an account is too slow—save periodic Snapshots (`every 100 events`)! And because old events are immutable forever, use Upcasters to upgrade old `v1` event shapes on read (and crypto-shredding for GDPR).",
              keyIdea: "Snapshot long event streams every N events and handle old event versions with Upcasters.",
              whatChanged: [
                "Saved state snapshot every 100 events (replay capped at <10ms)",
                "Added v1->v2 event upcaster and per-user encryption key for GDPR erasure",
              ],
              notice: "Only use full Event Sourcing on domains that truly need auditability/replay (ledgers, carts, workflows)—not basic user profiles!",
              code: `# Fast load: start from Snapshot v200 + replay only events 201..212!
snap = snapshot_store.latest(stream_id)
state = fold(snap.state, event_store.since(stream_id, snap.version))`,
              activeLines: [2, 3],
              packet: "Snapshot + Upcast",
              telemetry: [
                tm("Load Time", "< 10 ms", "ok"),
                tm("Schema Evol", "Upcasters", "ok"),
                tm("GDPR Delete", "Crypto-Shred", "ok"),
              ],
              stages: [
                st("bad", "200k Replay", "Slow 4s Load!", "error", "No Snap"),
                st("snp", "Snap v200", "+ 12 Events", "active", "< 10ms"),
                st("ok", "Upcast + Shred", "Prod Safe", "done"),
              ],
              inspect: [
                kv("snapshot_every", "100 events", true),
                kv("gdpr_strategy", "Crypto-Shredding"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-20-transactional-outbox-pattern",
          6,
          "Transactional Outbox Pattern",
          "python",
          `def create_order_atomic(db, order):
    # Single local ACID transaction writes BOTH business row AND outbox event!
    db["orders"].append(order)
    db["outbox"].append({"event": "order.created", "id": order["id"], "sent": False})
    return "COMMITTED_BOTH"

db = {"orders": [], "outbox": []}
print(create_order_atomic(db, {"id": "ORD-99", "usd": 45}))
print("Pending outbox:", db["outbox"])`,
          [
            {
              tag: "WATCH OUT",
              title: "1. The Dual-Write Bug: DB Commits, Kafka Crashes (Silent Drift!)",
              explanation:
                "Writing to Postgres and THEN calling `kafka.publish()` is a ticking bomb: if the pod crashes or Kafka blips right after `COMMIT`, the order exists in Postgres forever while Billing/Shipping NEVER hear about it! Conversely, publishing first then failing `COMMIT` sends phantom events.",
              keyIdea: "You cannot atomically commit to TWO separate systems (Postgres + Kafka) with plain imperative calls.",
              whatChanged: [
                "Demonstrated silent data divergence when Pod dies between DB commit and Broker send",
                "Zero retry can recover an unlogged in-memory event after process crash",
              ],
              notice: "Even wrapping `kafka.send()` inside a DB transaction is dangerous—slow broker timeouts hold DB locks open!",
              code: `# DUAL-WRITE BUG:
db.commit(order)            # Succeeds!
kafka.publish("order.paid") # Pod OOMs right here -> Event LOST forever!`,
              activeLines: [2, 3],
              packet: "Dual-Write Bug",
              telemetry: [
                tm("DB State", "Order Saved", "warn"),
                tm("Kafka Event", "LOST!", "bad"),
                tm("Drift", "Silent Split", "bad"),
              ],
              stages: [
                st("db", "Postgres Commit", "Order Saved", "done"),
                st("oom", "Pod Crashes!", "Before Publish", "error", "Event Lost!"),
                st("kaf", "Downstream", "Never Notified", "error"),
              ],
              inspect: [
                kv("bug_pattern", "Dual Write", true),
                kv("consistency", "Broken"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Transactional Outbox: Save Row + Event in ONE DB Transaction",
              explanation:
                "Create an `outbox_events` table inside the SAME Postgres database. Your checkout transaction inserts BOTH the `orders` row AND the `outbox_events` row atomically—all or nothing! Then an async Relay (Polling or Debezium WAL CDC) publishes `outbox_events` reliably to the broker.",
              keyIdea: "Single-DB ACID commit guarantees zero lost events without distributed 2PC locks.",
              whatChanged: [
                "Inserted `orders` + `outbox_events` inside one local Postgres transaction",
                "Outbox relay streams committed events to Kafka with at-least-once guarantee",
              ],
              notice: "Tailing the `outbox_events` table via Postgres WAL CDC (Debezium) eliminates polling load and publishes in milliseconds!",
              code: `BEGIN;
  INSERT INTO orders (id, user_id, cents) VALUES ('ORD-99', 'u_1', 4500);
  INSERT INTO outbox_events (id, topic, payload)
  VALUES ('ev_99', 'order.created', '{"order_id":"ORD-99"}');
COMMIT;  -- Atomic: order & event live or die together!`,
              activeLines: [1, 2, 3, 5],
              packet: "Atomic Outbox",
              telemetry: [
                tm("Lost Events", "0", "ok"),
                tm("DB Locks", "Minimal Local", "ok"),
                tm("Delivery", "At-Least-Once", "ok"),
              ],
              stages: [
                st("tx", "1 Local ACID TX", "Order + Outbox", "done"),
                st("rly", "CDC / Relay", "Reads Outbox", "active", "Guaranteed"),
                st("kaf", "Event Broker", "Delivered Safe", "done"),
              ],
              inspect: [
                kv("atomicity", "Single DB TX", true),
                kv("relay_mode", "WAL CDC / Poller"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Idempotent Consumers + Outbox Table Cleanup",
              explanation:
                "Because the Outbox Relay guarantees At-Least-Once delivery (it may resend an event if it crashes right before marking `sent=true`), consumers MUST deduplicate by `event_id` in an `inbox_processed` table—and a cron job prunes published outbox rows older than 7 days.",
              keyIdea: "Transactional Outbox + Idempotent Inbox Consumers = rock-solid Effective Exactly-Once messaging.",
              whatChanged: [
                "Consumers track `event_id` inside their own local transaction (`processed_events`)",
                "Scheduled cleanup deletes published outbox rows >7 days old",
              ],
              notice: "Partition `outbox_events` by day or delete in small batches so Postgres autovacuum stays fast!",
              code: `-- Consumer deduplicates inside its own local DB transaction:
INSERT INTO processed_events (event_id) VALUES (:ev_id) ON CONFLICT DO NOTHING;`,
              activeLines: [2],
              packet: "Outbox + Inbox",
              telemetry: [
                tm("Duplicates", "0 Applied", "ok"),
                tm("Outbox Size", "Pruned 7d", "ok"),
                tm("End-to-End", "Reliable", "ok"),
              ],
              stages: [
                st("out", "Outbox Relay", "May Retry Ev", "done"),
                st("inb", "Inbox Dedup", "ON CONFLICT", "active", "Exactly-Once"),
                st("cln", "7d Prune", "Lean Table", "done"),
              ],
              inspect: [
                kv("consumer_dedup", "processed_events", true),
                kv("outbox_ttl", "7 days"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-21-strangler-fig-bff",
          6,
          "Strangler Fig & BFF",
          "yaml",
          `routes = {
    "/api/catalog": "new_catalog_service (migrated!)",
    "/api/legacy":  "monolith_v1 (shrinking safely)",
}
bff_targets = {
    "mobile_bff": "Compact 4-field JSON for 3G phones",
    "web_bff":    "Rich 18-field dashboard payload",
}
print("Strangler routes:", routes)
print("BFFs:", bff_targets)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Strangler Fig Pattern: Migrate Legacy Monoliths Incrementally",
              explanation:
                "Big-bang rewrites almost always fail: freezing features for 18 months while rebuilding everything from scratch risks disaster. The Strangler Fig puts a routing proxy in front of the monolith and extracts ONE domain slice at a time (`/catalog`, then `/checkout`), shrinking the monolith safely!",
              keyIdea: "Strangler Fig migrates legacy systems slice-by-slice in production with zero big-bang cutover risk.",
              whatChanged: [
                "Placed thin routing proxy in front of legacy monolith",
                "Migrated `/catalog` to new service with instant 1-line rollback to monolith",
              ],
              notice: "Shadow-mirror live read traffic to the new service first and compare diffs before flipping live responses!",
              code: `strangler_proxy:
  - path: "/api/catalog/*"  -> new_catalog_svc   # Migrated slice!
  - path: "/api/*"          -> legacy_monolith   # Everything else safe`,
              activeLines: [2, 3],
              packet: "Strangler Slice",
              telemetry: [
                tm("Rewrite Risk", "Minimal", "ok"),
                tm("Rollback", "1-Line Route", "ok"),
                tm("Big-Bang", "Avoided", "ok"),
              ],
              stages: [
                st("prx", "Routing Proxy", "Splits by Path", "done"),
                st("new", "New Catalog", "Live Traffic", "active", "Migrated"),
                st("old", "Legacy Core", "Shrinking", "done"),
              ],
              inspect: [
                kv("migration_style", "Strangler Fig", true),
                kv("shadow_diff", "Verified"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Backend-for-Frontend (BFF): Tailored APIs per Client Type",
              explanation:
                "A Mobile App on cellular data wants a tiny 4-field JSON summary in 1 request, while a Desktop Web Dashboard wants 18 rich columns and charts. Instead of bloating one universal API with 40 `?include=` flags, build a thin BFF per experience (`mobile-bff`, `web-bff`).",
              keyIdea: "A BFF aggregates downstream microservices into the exact payload shape each client UI needs.",
              whatChanged: [
                "Built `mobile-bff` aggregating Profile + Orders + Promo in 1 parallel hop",
                "Cut mobile home-screen payload size 78% and round-trips from 4 to 1",
              ],
              notice: "Keep BFFs strictly as presentation/aggregation glue—NEVER put core business rules or pricing math inside a BFF!",
              code: `// Mobile BFF aggregates 3 microservices in parallel -> 1 tiny JSON!
const [user, orders] = await Promise.all([userSvc.get(id), orderSvc.recent(id)]);
return { name: user.firstName, activeCount: orders.length };`,
              codeLang: "typescript",
              activeLines: [2, 3],
              packet: "BFF Aggregation",
              telemetry: [
                tm("Mobile Calls", "4 -> 1 Req", "ok"),
                tm("Payload Size", "-78%", "ok"),
                tm("Core Rules", "In Domain Svc", "ok"),
              ],
              stages: [
                st("mob", "Mobile App", "1 Compact Req", "done"),
                st("bff", "Mobile BFF", "Parallel Fanout", "active", "-78% Bytes"),
                st("svc", "Domain Svcs", "Orders + User", "done"),
              ],
              inspect: [
                kv("bff_role", "Aggregate & Shape", true),
                kv("business_logic_in_bff", "Never"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Duplicating Business Logic Across Multiple BFFs",
              explanation:
                "When `mobile-bff` and `web-bff` each implement their own discount calculation or tax rounding, mobile users see a different total than web users! Keep BFFs ultra-thin and delegate all domain rules to shared backend services.",
              keyIdea: "Share domain calculations in backend services; keep each BFF strictly focused on view shaping and fan-out.",
              whatChanged: [
                "Removed tax/discount math from `mobile-bff` and `web-bff`",
                "Both BFFs fetch canonical totals from `pricing-service`",
              ],
              notice: "Anti-Corruption Layer (ACL) adapters inside Strangler Fig also stop legacy messy DB schemas from polluting your clean new service!",
              code: `# Anti-Corruption Layer + Thin BFF rule:
# BFF = UI shaping + auth cookie translation ONLY
# Domain Service = pricing, taxes, inventory invariants`,
              activeLines: [2, 3],
              packet: "Thin BFF Guard",
              telemetry: [
                tm("Price Drift", "0%", "ok"),
                tm("Legacy Leak", "Blocked ACL", "ok"),
                tm("UI Teams", "Autonomous", "ok"),
              ],
              stages: [
                st("bad", "Fat BFFs", "2 Tax Formulas!", "error", "Drift Bug"),
                st("acl", "Thin BFF + ACL", "Calls Domain", "active", "1 Truth"),
                st("ok", "Consistent", "Web == Mobile", "done"),
              ],
              inspect: [
                kv("single_pricing_truth", "pricing-service", true),
                kv("acl_enabled", "True"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 7,
      title: "Resilience Patterns",
      lessons: [
        makeBackendLesson(
          "be-22-circuit-breakers-bulkheads",
          7,
          "Circuit Breakers & Bulkheads",
          "python",
          `failures = 5
state = "CLOSED"
if failures >= 5:
    state = "OPEN (Fail-Fast in 0ms + Return Fallback)"
print("Circuit state:", state)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Circuit Breaker States: Closed -> Open -> Half-Open",
              explanation:
                "When a downstream Fraud API hangs for 30s, every incoming checkout thread piles up waiting—crashing your entire API! A Circuit Breaker trips `OPEN` after e.g. 50% failures, failing fast in <1ms with a fallback for 30s, then tests 1 probe in `HALF-OPEN` before closing.",
              caption: "Healthy (CLOSED) -> Fault Threshold (OPEN Fail-Fast) -> Probe (HALF-OPEN) + Bulkhead Pools",
              keyIdea: "Circuit Breakers stop failing dependencies from exhausting your own threads and crashing healthy endpoints.",
              whatChanged: [
                "Fraud API 5xx spike tripped breaker OPEN in 3 seconds",
                "Checkout returned cached/fallback response in 1ms instead of hanging 30s",
              ],
              notice: "Never trip a Circuit Breaker on `400 Bad Request` or `404`—only trip on `5xx`, timeouts, and network resets!",
              zones: [
                { id: "cb", label: "Circuit State", fromIdx: 0, toIdx: 1, tone: "amber" },
                { id: "bh", label: "Bulkhead Isolation", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Circuit Breaker & Bulkhead",
                kind: "cheatsheet",
                rows: [
                  { label: "CLOSED", value: "Normal · Track Error %", badge: "Healthy" },
                  { label: "OPEN", value: "Fail-Fast 0ms + Fallback", badge: "Protected" },
                  { label: "HALF-OPEN", value: "Allow 1-3 Test Probes", badge: "Recovering" },
                ],
              },
              code: `circuit_breaker:
  failure_rate_threshold: 50%
  open_cooldown_sec:      30
  half_open_probes:       3`,
              activeLines: [2, 3, 4],
              packet: "Breaker OPEN 0ms",
              telemetry: [
                tm("Fail Latency", "30s -> 1ms", "ok"),
                tm("Breaker", "OPEN -> Probe", "warn"),
                tm("Threads Free", "98%", "ok"),
              ],
              stages: [
                st("cls", "CLOSED", "50% Timeouts!", "error", "Trips"),
                st("opn", "OPEN (30s)", "Fail-Fast 1ms", "active", "Fallback"),
                st("hlf", "HALF-OPEN", "Test 3 Probes", "idle"),
              ],
              inspect: [
                kv("breaker_state", "OPEN", true),
                kv("fallback_ms", "1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Bulkheads Isolate Thread & Connection Pools Per Dependency",
              explanation:
                "Named after watertight ship compartments: if your slow PDF Report Service shares one 100-thread pool with Checkout, a PDF hang sinks Checkout too! Bulkheads give each dependency its own bounded semaphore/pool (`pdf_max=10`, `checkout_max=80`).",
              keyIdea: "Bulkheads prevent one slow dependency from starving threads or DB connections needed by critical paths.",
              whatChanged: [
                "Capped slow `recommendations_api` calls to a 10-slot Bulkhead",
                "Even when Recommendations stalled 100%, Checkout served at full speed",
              ],
              notice: "Pair Bulkheads with Load Shedding (reject low-priority requests early with `503` when critical queues near full).",
              code: `bulkhead_pools:
  payments_db:     { max_concurrent: 60 }
  recommendations: { max_concurrent: 10, timeout_ms: 150 }`,
              activeLines: [2, 3],
              packet: "Bulkhead Isolate",
              telemetry: [
                tm("Recs Pool", "10 / 10 Full", "warn"),
                tm("Checkout Pool", "60 Free OK", "ok"),
                tm("Cascade Crash", "0%", "ok"),
              ],
              stages: [
                st("bad", "Slow Recs", "Hits 10 Cap", "error", "Contained"),
                st("bh", "Bulkhead Wall", "Isolates Pool", "active", "Watertight"),
                st("ok", "Checkout API", "100% Healthy", "done"),
              ],
              inspect: [
                kv("recs_pool_cap", "10", true),
                kv("checkout_impact", "0%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Misconfigured Fallbacks & Per-Pod Blind Breakers",
              explanation:
                "A fallback that silently returns `[]` or `0` on a payment authorization check breaks security—only use graceful degradation where safe (like hiding recommendations)! Also, remember each Pod's local breaker only sees its own traffic unless aggregated.",
              keyIdea: "Only degrade non-critical features gracefully; fail closed on auth/payment checks and set tight timeouts first.",
              whatChanged: [
                "Recommendations fail open to curated static top-10 list",
                "Auth and Ledger checks always fail closed with clean `503 Retry-After`",
              ],
              notice: "Timeouts are the #1 prerequisite—a Circuit Breaker without a short timeout still hangs every thread!",
              code: `# Non-critical UI widget -> graceful fallback; Auth/Money -> fail closed!
recs = with_breaker(recs_client.get, fallback=STATIC_TOP_10)`,
              activeLines: [2],
              packet: "Safe Degradation",
              telemetry: [
                tm("Auth Mode", "Fail Closed", "ok"),
                tm("Recs Mode", "Static Fallback", "ok"),
                tm("Timeout Cap", "150 ms", "ok"),
              ],
              stages: [
                st("tmo", "150ms Timeout", "No Hang", "done"),
                st("deg", "Recs Fallback", "Top-10 Cache", "active", "Graceful"),
                st("sec", "Auth Check", "Fail Closed", "done"),
              ],
              inspect: [
                kv("auth_failure_mode", "Fail Closed", true),
                kv("recs_fallback", "Static Top 10"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-23-retries-backoff-jitter-sidecars",
          7,
          "Retries, Exponential Backoff, Jitter & Sidecars",
          "python",
          `import random
random.seed(42)
for attempt in range(1, 5):
    base = 0.1 * (2 ** (attempt - 1))
    wait = random.uniform(0, base)  # Full Jitter!
    print(f"Attempt {attempt}: cap={base:.1f}s -> jittered wait={wait:.3f}s")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Exponential Backoff + Full Jitter Prevents Thundering Herds",
              explanation:
                "If 5,000 clients all get a `503` at `12:00:00` and retry in exact 1s/2s/4s intervals, they slam the recovering server in synchronized waves! Full Jitter (`random(0, min(cap, base * 2^attempt))`) spreads retries smoothly across time so the server recovers cleanly.",
              keyIdea: "Never retry with fixed intervals or deterministic exponential backoff—always add random Full Jitter.",
              whatChanged: [
                "Added Full Jitter to client SDK exponential backoff",
                "Eliminated synchronized retry waves during database failovers",
              ],
              notice: "Cap max retry attempts (`<= 3`) and total retry budget (`<= 10%` of live traffic) so retries never cause a self-DDoS!",
              code: `wait_sec = random.uniform(0, min(max_cap, base_delay * (2 ** attempt)))
time.sleep(wait_sec)`,
              activeLines: [1, 2],
              packet: "Full Jitter",
              telemetry: [
                tm("Retry Waves", "Smoothed", "ok"),
                tm("Max Attempts", "3 Capped", "ok"),
                tm("Jitter Mode", "Full Random", "ok"),
              ],
              stages: [
                st("err", "503 Blip", "5k Clients", "error"),
                st("jit", "Full Jitter", "Spread 0..Base", "active", "No Herd"),
                st("ok", "Clean Recover", "Zero Overload", "done"),
              ],
              inspect: [
                kv("backoff_formula", "random(0, base*2^n)", true),
                kv("max_attempts", "3"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Sidecar Proxies & Hedged Requests for Tail-Latency Resilience",
              explanation:
                "Sidecar proxies (`Envoy`) handle consistent timeouts, retries on `503`/reset, and mTLS across Python, Java, and Go services uniformly. For ultra-low-p99 read-only lookups, Hedged Requests fire a duplicate read to a replica if the first takes >p95 (~20ms) and take whichever returns first.",
              keyIdea: "Sidecars standardize cross-language resilience; Hedged Requests tame tail latency on read-only paths.",
              whatChanged: [
                "Offloaded retry + timeout budgets to language-agnostic Sidecar proxy",
                "Applied strict Retry Budget (max 10% overhead) to avoid overloading backends",
              ],
              notice: "NEVER hedge or retry non-idempotent `POST` requests without an `Idempotency-Key`!",
              code: `sidecar_resilience:
  per_try_timeout_ms: 250
  max_retries:        2
  retry_on:           ["503", "connect-failure"]
  retry_budget_pct:   10  # Never amplify load >10%!`,
              activeLines: [2, 3, 4, 5],
              packet: "Sidecar Budget",
              telemetry: [
                tm("Retry Budget", "Max 10%", "ok"),
                tm("Polyglot", "Py + Go + Java", "ok"),
                tm("Try Timeout", "250 ms", "ok"),
              ],
              stages: [
                st("app", "App Code", "1 Clean Call", "done"),
                st("sdc", "Sidecar Proxy", "Timeout + Budget", "active", "<=10% Retry"),
                st("up", "Upstream Svc", "Protected", "done"),
              ],
              inspect: [
                kv("retry_budget", "10%", true),
                kv("retry_methods", "GET / Idempotent Only"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Retrying `400/401/403` Errors & Missing Idempotency",
              explanation:
                "Retrying a `400 Bad Request` or `401 Unauthorized` wastes 3x quota and will NEVER succeed! Only retry transient errors (`429` honoring `Retry-After`, `502/503/504`, network timeouts), and NEVER retry `POST` without an `Idempotency-Key`.",
              keyIdea: "Retry ONLY transient failures on safe/idempotent operations, and respect `Retry-After` headers.",
              whatChanged: [
                "Whitelisted retryable status codes `{429, 502, 503, 504}`",
                "Disabled retries on `400`, `401`, `403`, `404`, and `422`",
              ],
              notice: "Respecting `Retry-After` on `429` avoids getting your API key IP-banned by upstream SaaS providers!",
              code: `RETRYABLE_STATUSES = {429, 502, 503, 504}
if resp.status_code not in RETRYABLE_STATUSES:
    return resp  # Never retry 400/401/403/422!`,
              activeLines: [1, 2, 3],
              packet: "Transient-Only",
              telemetry: [
                tm("4xx Retries", "0", "ok"),
                tm("429 Header", "Honored", "ok"),
                tm("Wasted Load", "Eliminated", "ok"),
              ],
              stages: [
                st("bad", "Retry 401/400", "3x Waste!", "error", "Pointless"),
                st("flt", "Status Filter", "429/502/503/504", "active", "Smart"),
                st("ok", "Honor Wait", "Retry-After", "done"),
              ],
              inspect: [
                kv("retry_statuses", "429,502,503,504", true),
                kv("retry_400", "Never"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 8,
      title: "App Security & Compliance",
      lessons: [
        makeBackendLesson(
          "be-24-browser-sop-csp-cors",
          8,
          "Browser Same-Origin, CSP & CORS",
          "typescript",
          `const ALLOWED_ORIGINS = new Set(["https://app.example.com"]);
function checkCors(origin: string, creds: boolean) {
  if (!ALLOWED_ORIGINS.has(origin)) return { status: 403, header: null };
  return { status: 200, header: origin, allowCreds: creds };
}
console.log("Trusted origin:", checkCors("https://app.example.com", true));
console.log("Evil origin:", checkCors("https://evil.example.net", true));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Same-Origin Policy (SOP) & Explicit CORS Allowlists",
              explanation:
                "Browsers enforce the Same-Origin Policy (`scheme + host + port`): scripts on `evil.com` cannot read responses from `api.app.com` unless `api.app.com` explicitly opts in via CORS headers. Never use `Access-Control-Allow-Origin: *` alongside credentials—reflect ONLY an exact allowlist!",
              caption: "Browser SOP Isolation -> Explicit CORS Allowlist (APIs) + Strict CSP (Scripts)",
              keyIdea: "SOP is your browser safety net; CORS selectively opens read access ONLY to exact trusted origins.",
              whatChanged: [
                "Checked incoming `Origin` against strict `ALLOWED_ORIGINS` Set",
                "Included `Vary: Origin` so CDNs cache CORS headers per origin safely",
              ],
              notice: "Remember CORS is enforced by BROWSERS—`curl` ignores CORS completely! Always enforce server auth + CSRF protection too!",
              zones: [
                { id: "brw", label: "Browser Sandbox", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "srv", label: "Origin & CSP Policy", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "SOP vs CORS vs CSP",
                kind: "cheatsheet",
                rows: [
                  { label: "Same-Origin (SOP)", value: "Scheme+Host+Port Lock", badge: "Default" },
                  { label: "CORS Headers", value: "Who Can Read My API", badge: "Exact List" },
                  { label: "CSP Header", value: "Which JS Can Run Here", badge: "Stops XSS" },
                ],
              },
              code: `// Exact origin allowlist (NEVER reflect arbitrary Origin or use * with creds!)
if (ALLOWED_ORIGINS.has(origin)) {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Vary", "Origin");
}`,
              activeLines: [2, 3, 4, 5],
              packet: "Exact CORS Gate",
              telemetry: [
                tm("Wildcard *", "Banned", "ok"),
                tm("Vary Origin", "Set", "ok"),
                tm("Evil Read", "Blocked SOP", "ok"),
              ],
              stages: [
                st("sop", "Browser SOP", "Checks Origin", "done"),
                st("crs", "Exact Allow", "app.example.com", "active", "Vary: Origin"),
                st("ok", "Safe Fetch", "Evil Blocked", "done"),
              ],
              inspect: [
                kv("cors_policy", "Exact Allowlist", true),
                kv("vary_origin", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Content Security Policy (CSP) Blocks Injected Scripts & Clickjacking",
              explanation:
                "Even if an XSS bug sneaks `<script>stealCookies()</script>` onto your page, a strict Content Security Policy (`script-src 'self' 'nonce-...'`, `object-src 'none'`, `frame-ancestors 'none'`) stops the browser from executing inline injected JS or embedding your app in a hidden clickjacking `<iframe>`!",
              keyIdea: "CSP provides strong defense-in-depth against XSS execution and UI clickjacking.",
              whatChanged: [
                "Set nonce-based `script-src` without `'unsafe-inline'` or `'unsafe-eval'`",
                "Blocked iframe clickjacking with `frame-ancestors 'none'`",
              ],
              notice: "Deploy new CSP rules with `Content-Security-Policy-Report-Only` first so you catch needed CDN script domains before breaking UI!",
              code: `Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-R8a1'; object-src 'none'; frame-ancestors 'none'`,
              activeLines: [1],
              packet: "Strict Nonce CSP",
              telemetry: [
                tm("unsafe-inline", "Removed", "ok"),
                tm("Clickjacking", "Blocked", "ok"),
                tm("XSS Shield", "Nonce CSP", "ok"),
              ],
              stages: [
                st("inj", "Injected <script>", "No Valid Nonce", "error", "Blocked"),
                st("csp", "Browser CSP", "Verifies Nonce", "active", "Enforced"),
                st("ok", "Clean Script", "Legit Bundle OK", "done"),
              ],
              inspect: [
                kv("csp_script", "'self' + nonce", true),
                kv("frame_ancestors", "'none'"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Naive `origin.endsWith('example.com')` & Preflight Blindness",
              explanation:
                "Checking `origin.endsWith('example.com')` matches `https://attacker-example.com`! Always parse the URL and match exact origins. Also remember browsers still send simple `POST` forms without CORS preflight—always protect cookie auth with `SameSite=Lax` or CSRF tokens!",
              keyIdea: "Match exact origin strings (never `.endsWith()`), and combine `SameSite` cookies with CSRF tokens.",
              whatChanged: [
                "Replaced `.endsWith()` check with exact `Set.has(origin)` lookup",
                "Configured auth cookies with `HttpOnly; Secure; SameSite=Lax`",
              ],
              notice: "Remember `Access-Control-Max-Age: 600` caches `OPTIONS` preflight checks so mobile users don't pay extra round-trips on every request!",
              code: `// BAD: origin.endsWith("app.com") matches "evilapp.com"!
// GOOD: exact allowlist + HttpOnly SameSite cookies
Set-Cookie: session=abc; HttpOnly; Secure; SameSite=Lax; Path=/`,
              activeLines: [3],
              packet: "Cookie + Exact CORS",
              telemetry: [
                tm("Subdomain Bug", "Fixed", "ok"),
                tm("Cookie Flags", "HttpOnly+SameSite", "ok"),
                tm("Preflight", "Cached 600s", "ok"),
              ],
              stages: [
                st("bad", "evilapp.com", "Bypassed endsWith!", "error", "Fixed"),
                st("set", "Set.has()", "Exact Match", "active", "Strict"),
                st("ck", "SameSite=Lax", "CSRF Guarded", "done"),
              ],
              inspect: [
                kv("cookie_flags", "HttpOnly, Secure, SameSite=Lax", true),
                kv("preflight_cache_s", "600"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-25-owasp-injection-broken-access",
          8,
          "OWASP Injection & Broken Access Control",
          "python",
          `# Parameterized SQL safely separates SQL code from user data!
def safe_find_order(order_id: str, tenant_id: str):
    sql = "SELECT id, total_usd FROM orders WHERE id = %s AND tenant_id = %s"
    params = (order_id, tenant_id)
    return sql, params

print(safe_find_order("1 OR 1=1--", "tenant_a"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Broken Access Control (#1 OWASP): Stop IDOR & Privilege Leaks",
              explanation:
                "Broken Access Control is #1 on the OWASP Top 10! Changing `?order_id=1042` to `1043` (IDOR / BOLA) lets an attacker read another customer's invoice if the API checks ONLY 'are you logged in?' without checking 'do you OWN row 1043?'",
              keyIdea: "Enforce server-side authorization + tenant/owner scoping inside every query (`AND tenant_id = :auth_tenant`).",
              whatChanged: [
                "Added `AND tenant_id = :jwt_tenant` inside every single SQL repository query",
                "Blocked unauthenticated admin/internal routes with deny-by-default middleware",
              ],
              notice: "Using random UUIDs hides sequential IDs, but it is NOT authorization—still enforce ownership checks in SQL!",
              code: `# Deny-by-default + tenant ownership enforced in SQL WHERE clause:
order = db.query_one(
    "SELECT * FROM orders WHERE id = %s AND tenant_id = %s",
    (order_id, current_user.tenant_id),
)`,
              activeLines: [2, 3, 4],
              packet: "Anti-IDOR Query",
              telemetry: [
                tm("OWASP #1", "Access Control", "ok"),
                tm("IDOR Check", "SQL Scoped", "ok"),
                tm("Default Mode", "Deny All", "ok"),
              ],
              stages: [
                st("atk", "GET /orders/99", "Other Tenant!", "error", "IDOR Try"),
                st("sql", "Scoped WHERE", "tenant_id = jwt", "active", "Blocked"),
                st("ok", "404 / 403", "Zero Data Leak", "done"),
              ],
              inspect: [
                kv("owasp_rank", "#1 Broken Access", true),
                kv("tenant_filter", "Mandatory SQL"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Parameterized Queries Kill SQL, Command & Template Injection",
              explanation:
                "Concatenating user strings into SQL (`f'WHERE name = \"{q}\"'`) or shell commands (`os.system(f'ping {host}')`) lets user input turn into executable code! Parameterized SQL placeholders (`$1`, `%s`) and array-based `subprocess.run(['ping', host], shell=False)` keep data strictly separated from code.",
              keyIdea: "Never build SQL or shell commands with string concatenation—always use parameterized drivers and `shell=False`.",
              whatChanged: [
                "Converted raw SQL f-strings to parameterized `$1, $2` bindings",
                "Replaced `shell=True` subprocess calls with argument arrays (`shell=False`)",
              ],
              notice: "Remember SQL parameters cannot bind dynamic table/column names—always validate `?sort=` through a static allowlist!",
              code: `# Parameterized SQL + Safe subprocess (shell=False):
cursor.execute("SELECT * FROM users WHERE email = %s", (user_email,))
subprocess.run(["convert", input_path, output_path], shell=False, check=True)`,
              activeLines: [2, 3],
              packet: "Parameterized SQL",
              telemetry: [
                tm("SQL Injection", "Impossible", "ok"),
                tm("Cmd Injection", "shell=False", "ok"),
                tm("Code vs Data", "Separated", "ok"),
              ],
              stages: [
                st("in", "' OR 1=1--", "Treated as Text", "done"),
                st("drv", "DB Driver", "Bind Param $1", "active", "Zero Parse"),
                st("ok", "Safe Result", "0 Rows Matched", "done"),
              ],
              inspect: [
                kv("sql_binding", "Parameterized", true),
                kv("subprocess_shell", "False"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: ORM Raw Queries & Missing Auth Tests in CI",
              explanation:
                "Even if you use Prisma, Hibernate, or SQLAlchemy, dropping down to `db.executeRawUnsafe(...)` re-opens SQL injection! Add automated negative auth tests (`student_a` trying `admin` & `student_b` routes) to every PR test suite.",
              keyIdea: "Ban `executeRawUnsafe` in lint/SAST and verify cross-tenant & role denial in automated tests.",
              whatChanged: [
                "Blocked unsafe raw SQL helpers with Semgrep CI lint rule",
                "Added negative authorization matrix tests for every new endpoint",
              ],
              notice: "Test 401 (no token), 403 (wrong role), AND cross-tenant IDOR for every new API route!",
              code: `# Automated CI Auth Matrix Test:
assert client.get("/admin/metrics", headers=user_hdr).status_code == 403
assert client.get("/orders/tenant_b_1", headers=user_a_hdr).status_code in (403, 404)`,
              activeLines: [2, 3],
              packet: "CI Auth Matrix",
              telemetry: [
                tm("Raw Unsafe", "0 in Repo", "ok"),
                tm("Auth Tests", "Automated CI", "ok"),
                tm("Role Leaks", "Caught Early", "ok"),
              ],
              stages: [
                st("bad", "Raw f-string", "Caught SAST!", "error", "CI Blocked"),
                st("tst", "Auth Matrix", "401/403/IDOR", "active", "Tested"),
                st("ok", "Clean Merge", "Verified Safe", "done"),
              ],
              inspect: [
                kv("sast_rule", "No Unsafe Raw SQL", true),
                kv("auth_matrix_ci", "Passing"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-26-xss-ssrf-crypto-failures",
          8,
          "XSS, SSRF & Crypto Failures",
          "python",
          `import ipaddress
def is_safe_webhook_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast

print("Public IP 93.184.216.34:", is_safe_webhook_ip("93.184.216.34"))
print("Metadata 169.254.169.254:", is_safe_webhook_ip("169.254.169.254"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Cross-Site Scripting (XSS): Auto-Escaping & `HttpOnly` Cookies",
              explanation:
                "Stored or Reflected XSS happens when user input renders as raw HTML (`dangerouslySetInnerHTML`, `innerHTML`)—letting `<img onerror=steal()>` run inside victim browsers! Use framework auto-escaping (`{name}` in React/Jinja), sanitize rich HTML with DOMPurify, and store session tokens in `HttpOnly` cookies.",
              keyIdea: "Never pass untrusted input to `innerHTML` / `dangerouslySetInnerHTML`, and lock session cookies with `HttpOnly`.",
              whatChanged: [
                "Removed `innerHTML` sinks and sanitized Markdown HTML via DOMPurify",
                "Moved JWT from `localStorage` into `HttpOnly; Secure; SameSite=Lax` cookie",
              ],
              notice: "Also validate `href` URLs—`javascript:alert(1)` inside `<a href>` still triggers XSS without `<script>` tags!",
              code: `// Safe: validate URL scheme before rendering user links!
const safeHref = /^https?:\\/\\//i.test(userUrl) ? userUrl : "#";`,
              codeLang: "javascript",
              activeLines: [2],
              packet: "XSS + URL Guard",
              telemetry: [
                tm("XSS Sinks", "0 Raw HTML", "ok"),
                tm("Token Store", "HttpOnly", "ok"),
                tm("javascript:", "Blocked", "ok"),
              ],
              stages: [
                st("in", "<img onerror>", "Untrusted Input", "error", "XSS Try"),
                st("esc", "Auto-Escape", "+ DOMPurify", "active", "Neutralized"),
                st("ck", "HttpOnly Cookie", "JS Cannot Read", "done"),
              ],
              inspect: [
                kv("token_storage", "HttpOnly Cookie", true),
                kv("url_scheme_allow", "http/https only"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Server-Side Request Forgery (SSRF): Guarding Webhooks & Fetchers",
              explanation:
                "If your backend fetches user-supplied URLs (webhooks, avatar URLs, PDF renderers), an attacker can pass `http://169.254.169.254/latest/meta-data/` or `http://127.0.0.1:6379/` to steal cloud IAM credentials or scan internal Redis! Resolve DNS, block private/loopback/link-local IPs, and disable HTTP redirects.",
              keyIdea: "Validate resolved IPs against RFC1918/loopback/metadata ranges right at socket connect time and disable redirects.",
              whatChanged: [
                "Blocked `127.0.0.0/8`, `10.0.0.0/8`, `169.254.0.0/16` in webhook fetcher",
                "Required IMDSv2 (session token) on cloud VMs as defense-in-depth",
              ],
              notice: "Watch out for DNS rebinding (TOCTOU): connect directly to the validated resolved IP, not re-resolving the hostname!",
              code: `# SSRF Defense: resolve DNS -> reject non-global IPs -> disable redirects!
for *_, sockaddr in socket.getaddrinfo(hostname, None):
    ip = ipaddress.ip_address(sockaddr[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    if not (ip.is_global and not ip.is_multicast):
        raise HTTPException(400, "Disallowed internal target")`,
              activeLines: [2, 3, 4, 5, 6, 7],
              packet: "SSRF IP Guard",
              telemetry: [
                tm("Metadata Access", "Blocked", "ok"),
                tm("Private CIDR", "Denied", "ok"),
                tm("Redirects", "Disabled", "ok"),
              ],
              stages: [
                st("url", "Webhook URL", "Resolve DNS", "done"),
                st("ip", "IP Range Check", "169.254 Blocked!", "active", "SSRF Guard"),
                st("ext", "Public Host", "Safe Fetch", "done"),
              ],
              inspect: [
                kv("metadata_blocked", "169.254.169.254", true),
                kv("redirects", "Disabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Cryptographic Failures (Plaintext Secrets & Weak Hashes)",
              explanation:
                "Cryptographic Failures (OWASP A02:2021; moved to A04:2025 in OWASP Top 10:2025) include storing passwords with MD5/SHA-1, using AES-ECB mode, hardcoding JWT secrets (`'secret123'`) in repos, or failing to enforce HTTPS/TLS.",
              keyIdea: "Use Argon2id/bcrypt for passwords, AES-256-GCM via KMS/Vault for data, and CSPRNG 256-bit secrets.",
              whatChanged: [
                "Replaced legacy MD5 password hashes with salted Argon2id",
                "Rotated hardcoded dev JWT secret to Vault-managed 256-bit random key",
              ],
              notice: "Never roll your own encryption or random number generator (`Math.random()` is predictable—use `crypto.randomBytes` / `secrets`)!",
              code: `# Cryptographically secure token generation (NEVER random.random()!):
reset_token = secrets.token_urlsafe(32)  # 256 bits of CSPRNG entropy`,
              activeLines: [2],
              packet: "CSPRNG + Argon2",
              telemetry: [
                tm("Password KDF", "Argon2id", "ok"),
                tm("Token RNG", "CSPRNG 256b", "ok"),
                tm("Weak Algos", "0", "ok"),
              ],
              stages: [
                st("bad", "MD5 / ECB", "Broken Crypto!", "error", "A02:2021 / A04:2025"),
                st("arg", "Argon2 + GCM", "Vetted Libs", "active", "Hardened"),
                st("ok", "CSPRNG Keys", "Audit Clean", "done"),
              ],
              inspect: [
                kv("password_kdf", "Argon2id", true),
                kv("token_entropy", "256 bits CSPRNG"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-27-privacy-audit-logging-compliance",
          8,
          "Privacy & Audit Logging Compliance",
          "python",
          `import hashlib, json
def append_audit(prev_hash: str, actor: str, action: str, target: str):
    entry = {"prev": prev_hash, "actor": actor, "action": action, "target": target}
    digest = hashlib.sha256(json.dumps(entry, sort_keys=True).encode()).hexdigest()
    return {**entry, "hash": digest[:16]}

e1 = append_audit("0"*16, "admin_1", "EXPORT_REPORT", "tenant_a")
e2 = append_audit(e1["hash"], "admin_1", "ROTATE_KEY", "kms_prod")
print("Tamper-evident chain:", e1["hash"], "->", e2["hash"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Security Audit Logs vs Debug Application Logs",
              explanation:
                "Application debug logs rotate every 14 days and record stack traces; Compliance Audit Logs record WHO did WHAT to WHICH sensitive record, WHEN, and from WHERE (`actor_id`, `action`, `resource_id`, `ip`, `outcome`)—stored immutably for 1–7 years for SOC 2, HIPAA, and PCI.",
              keyIdea: "Audit logs answer 'who accessed or changed sensitive data?' and must be tamper-evident.",
              whatChanged: [
                "Added structured `audit_event` emission on all auth, role, export, and delete actions",
                "Shipped audit stream to write-once WORM archive separate from app DB",
              ],
              notice: "Always log BOTH allowed access to sensitive records (e.g., patient chart viewed) AND denied `403` attempts!",
              code: `audit_log_entry = {
    "ts": "2026-05-01T14:22:09Z", "actor_id": "u_42", "tenant_id": "t_7",
    "action": "ROLE_GRANTED", "target": "u_99", "outcome": "ALLOW",
}`,
              activeLines: [2, 3],
              packet: "Immutable Audit",
              telemetry: [
                tm("Who/What/When", "100% Captured", "ok"),
                tm("Tamper Proof", "WORM + Hash", "ok"),
                tm("Retention", "1-7 Years", "ok"),
              ],
              stages: [
                st("act", "Sensitive Act", "Role / Export", "done"),
                st("log", "Audit Event", "Actor + Target", "active", "Hash Chain"),
                st("wrm", "WORM Vault", "Append-Only", "done"),
              ],
              inspect: [
                kv("audit_fields", "actor, action, target, ts", true),
                kv("storage", "WORM Append-Only"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Scrubbing PII/Tokens in Logs & Data Minimization (GDPR)",
              explanation:
                "Never log passwords, Bearer JWTs, credit cards, or patient names inside debug logs! Redact sensitive keys automatically at the logger/serializer level, minimize collected fields, and support GDPR deletion via per-tenant crypto-shredding or pseudonymized IDs.",
              keyIdea: "Log pseudonymous `user_id`s—never secrets or raw PII—and apply automated redaction middleware.",
              whatChanged: [
                "Configured structured logger to mask `password`, `authorization`, `cookie`, and `ssn`",
                "Kept audit logs GDPR-compliant by storing pseudonymous `actor_id` instead of raw emails",
              ],
              notice: "Separating pseudonymous `actor_id` from the PII user table lets you delete a user's PII for GDPR without breaking your immutable audit log!",
              code: `REDACT_KEYS = {"authorization", "cookie", "password", "token", "ssn"}
def scrub(obj: dict):
    return {k: ("[REDACTED]" if k.lower() in REDACT_KEYS else v) for k, v in obj.items()}`,
              activeLines: [1, 3],
              packet: "PII Log Scrubber",
              telemetry: [
                tm("Secrets Logged", "0", "ok"),
                tm("GDPR Safe", "Pseudonymous", "ok"),
                tm("PII Scrub", "Auto Filter", "ok"),
              ],
              stages: [
                st("raw", "Request Data", "Has Auth + Email", "error", "PII Risk"),
                st("scb", "Log Scrubber", "Masks Secrets", "active", "Redacted"),
                st("ok", "Clean Log", "Safe actor_id", "done"),
              ],
              inspect: [
                kv("scrubbed_keys", "auth, cookie, pw, ssn", true),
                kv("gdpr_compat", "Pseudonymous ID"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Log Injection & Letting Compromised Admins Wipe Logs",
              explanation:
                "Logging unescaped newlines in user input lets attackers forge fake log lines (Log Injection/CRLF)—always emit single-line JSON! And never store audit logs on the same writable server disk where an intruder with root can `rm` them.",
              keyIdea: "Emit single-line JSON logs to prevent log forging, and ship audit logs immediately to an isolated WORM bucket.",
              whatChanged: [
                "Switched plain-text `printf` logs to single-line JSON serializer",
                "Replicated audit logs cross-account with Object Lock enabled",
              ],
              notice: "Alert P1 immediately if your audit-log shipping pipeline stalls or drops events!",
              code: `# Single-line JSON prevents CRLF log injection; WORM stops admin tampering!
logger.info(json.dumps({"event": "login_failed", "ip": client_ip}))`,
              activeLines: [2],
              packet: "JSON + WORM Lock",
              telemetry: [
                tm("Log Forging", "Blocked JSON", "ok"),
                tm("Admin Wipe", "Impossible", "ok"),
                tm("Ship Health", "Monitored", "ok"),
              ],
              stages: [
                st("bad", "Raw Text Log", "CRLF Forgery!", "error", "Injected"),
                st("jsn", "1-Line JSON", "Escapes Newline", "active", "Safe"),
                st("ok", "Isolated WORM", "Tamper-Proof", "done"),
              ],
              inspect: [
                kv("format", "Single-Line JSON", true),
                kv("worm_isolated", "True"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 9,
      title: "Data Center & Open Networking",
      lessons: [
        makeBackendLesson(
          "be-28-disaggregated-switches-planes",
          9,
          "Disaggregated Switches & Control/Data Planes",
          "yaml",
          `switch_stack = {
    "hardware": "Bare-Metal Whitebox Switch (Broadcom/Marvell ASIC + 32x400G Ports)",
    "os":       "Open Linux Network OS (NOS) booted via ONIE",
    "control":  "CPU runs BGP/OSPF/Management",
    "data":     "Hardware ASIC forwards at Tbps wire speed!",
}
print("Disaggregated Switch Stack:", switch_stack)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Breaking Vendor Lock-In: Bare-Metal Whitebox + Open NOS",
              explanation:
                "Legacy data center switches bundled proprietary hardware, OS, and routing software in one closed box. Disaggregated Open Networking separates bare-metal merchant-silicon switches (booted via ONIE) from open Linux-based Network Operating Systems (NOS)—giving cloud-scale automation and choice.",
              caption: "Open NOS (Linux Control Plane) -> SAI Abstraction -> Merchant ASIC (Tbps Data Plane)",
              keyIdea: "Disaggregation separates switch hardware from the Network OS, just like x86 servers separated hardware from Linux.",
              whatChanged: [
                "Booted bare-metal 400G switch via ONIE open bootloader",
                "Installed open Linux NOS managed with standard Ansible/Terraform",
              ],
              notice: "Management Plane configures the box; Control Plane computes routes; Data Plane forwards packets at line rate!",
              zones: [
                { id: "cp", label: "CPU Control Plane", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "dp", label: "ASIC Data Plane", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Switch 3 Planes Architecture",
                kind: "cheatsheet",
                rows: [
                  { label: "Mgmt Plane", value: "SSH, gNMI, Telemetry", badge: "CPU" },
                  { label: "Control Plane", value: "BGP, OSPF, ARP", badge: "CPU" },
                  { label: "Data Plane", value: "L2/L3 Packet Forward", badge: "25.6 Tbps ASIC" },
                ],
              },
              code: `# Switch Boot & Plane Separation:
ONIE_Boot -> Open_Linux_NOS -> Control_Plane(CPU) -> Data_Plane(25.6T_ASIC)`,
              activeLines: [2],
              packet: "3-Plane Split",
              telemetry: [
                tm("ASIC Speed", "25.6 Tbps", "ok"),
                tm("Control Host", "Linux CPU", "ok"),
                tm("Bootloader", "ONIE Open", "ok"),
              ],
              stages: [
                st("mgt", "Mgmt Plane", "gNMI / Ansible", "done"),
                st("ctl", "Control Plane", "CPU BGP/OSPF", "active", "Computes"),
                st("dat", "Data Plane", "ASIC Wire Speed", "done", "25.6 Tbps"),
              ],
              inspect: [
                kv("hardware", "Whitebox Merchant Silicon", true),
                kv("bootloader", "ONIE"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Fast Path (Hardware ASIC) vs Slow Path (CPU Punt)",
              explanation:
                "Normal packets never touch the switch's x86/ARM CPU—they cross the Silicon ASIC in under 1 microsecond (Fast Path). Only control packets (BGP, OSPF, ARP, TTL=1) get 'punted' up to the Linux CPU (Slow Path) for routing decisions.",
              keyIdea: "Keep 99.99% of user packets in the hardware ASIC Fast Path; punt only control/exception packets to CPU.",
              whatChanged: [
                "Data packets switched across 400G ports inside ASIC in 600ns",
                "BGP keepalives punted via rate-limited CoPP queue to CPU",
              ],
              notice: "Control Plane Policing (CoPP) protects the slow-path CPU from packet floods punted from data ports!",
              code: `# Fast Path vs Slow Path:
# Normal IPv4/VXLAN packet -> Hardware ASIC (600 nanoseconds!)
# BGP / OSPF / TTL=1 packet -> CoPP Queue -> Linux CPU`,
              activeLines: [2, 3],
              packet: "Fast vs Slow Path",
              telemetry: [
                tm("ASIC Latency", "600 ns", "ok"),
                tm("CPU Punt", "Control Only", "ok"),
                tm("CoPP Guard", "Rate-Limited", "ok"),
              ],
              stages: [
                st("pkt", "400G Ingress", "Packet Arrives", "done"),
                st("asc", "ASIC FastPath", "99.99% Forward", "active", "600 ns"),
                st("cpu", "CPU SlowPath", "BGP/OSPF CoPP", "done"),
              ],
              inspect: [
                kv("asic_ns", "600", true),
                kv("copp_enabled", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unprotected Control Plane CPU Floods",
              explanation:
                "If a misbehaving server floods 100,000 packets with `TTL=1` or unknown ARP requests without Control Plane Policing (CoPP), the punted flood overwhelms the switch CPU and drops BGP sessions—taking down the whole leaf switch!",
              keyIdea: "Always configure hardware CoPP rate-limiters per protocol queue before connecting servers.",
              whatChanged: [
                "Applied CoPP rate limits on TTL-expired, ARP, and ICMP punt queues",
                "Protected BGP control plane at 100% availability during traffic storms",
              ],
              notice: "Keep BGP/BFD in the highest-priority CoPP queue so storms never drop routing keepalives!",
              code: `copp_policy:
  bgp_bfd_queue: { priority: highest, cir_pps: 5000 }
  ttl_expired:   { priority: low,     cir_pps: 200  }  # Drop storm floods!`,
              activeLines: [2, 3],
              packet: "CoPP CPU Shield",
              telemetry: [
                tm("BGP Queue", "High Prio", "ok"),
                tm("TTL Flood", "Capped 200pps", "ok"),
                tm("CPU Load", "< 15%", "ok"),
              ],
              stages: [
                st("bad", "TTL=1 Storm", "Starves CPU!", "error", "BGP Drop"),
                st("cop", "CoPP Policer", "Caps Low Queues", "active", "Protected"),
                st("ok", "BGP Stable", "Zero Flap", "done"),
              ],
              inspect: [
                kv("copp_bgp_prio", "Highest", true),
                kv("ttl_storm_cap", "200 pps"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-29-containerized-nos-architecture",
          9,
          "Containerized Network NOS Architecture",
          "yaml",
          `containers = {
    "bgp":     "FRR routing daemons (isolated container)",
    "swss":    "Switch State Service (translates Redis state)",
    "syncd":   "Pushes SAI calls into physical ASIC SDK",
    "database":"Redis State DB (single source of truth)",
}
for c, role in containers.items():
    print(f"{c:8s} -> {role}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Microservices Inside a Switch: Docker + Redis State Bus",
              explanation:
                "Modern open Network Operating Systems (like SONiC-style architectures) split switch functions into independent Docker containers (`bgp`, `swss`, `syncd`, `telemetry`) communicating through a central Redis database—so you can upgrade telemetry or restart BGP without rebooting the switch or dropping ASIC traffic!",
              keyIdea: "Containerized NOS decouples routing, state orchestration, and ASIC drivers via a central Redis DB.",
              whatChanged: [
                "Separated Routing (`bgp`), State (`swss`), and ASIC (`syncd`) into containers",
                "Restarted telemetry container with zero packet loss on data plane",
              ],
              notice: "Because `syncd` and the ASIC keep forwarding tables intact, even a control container restart can achieve hitless forwarding!",
              code: `# Containerized NOS Redis DB Trio:
CONFIG_DB -> User / Ansible intended config
APPL_DB   -> Runtime operational state (routes, ports)
ASIC_DB   -> Hardware-ready SAI objects for syncd -> ASIC`,
              activeLines: [2, 3, 4],
              packet: "Redis State Bus",
              telemetry: [
                tm("Containers", "Isolated", "ok"),
                tm("State Bus", "Redis DBs", "ok"),
                tm("Hitless Upd", "Supported", "ok"),
              ],
              stages: [
                st("bgp", "bgp Container", "FRR Daemons", "done"),
                st("rdb", "Redis DBs", "CONFIG->ASIC_DB", "active", "Pub/Sub Bus"),
                st("snc", "syncd + ASIC", "Hardware Sync", "done"),
              ],
              inspect: [
                kv("state_bus", "Redis (CONFIG/APPL/ASIC)", true),
                kv("container_iso", "Docker"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. State Pipeline: `CONFIG_DB -> APPL_DB -> ASIC_DB -> syncd`",
              explanation:
                "When an operator configures a VLAN or BGP peer, it writes to `CONFIG_DB`. Manager containers validate it into `APPL_DB`; `orchagent` (inside `swss`) resolves dependencies and writes hardware objects into `ASIC_DB`; `syncd` calls the ASIC driver to program silicon.",
              keyIdea: "A reactive pub/sub pipeline through Redis tables turns declarative intent into deterministic silicon programming.",
              whatChanged: [
                "Operator applied declarative JSON config into `CONFIG_DB`",
                "`orchagent` resolved next-hop -> `ASIC_DB` -> `syncd` programmed ASIC",
              ],
              notice: "Inspecting Redis tables (`redis-cli`) lets engineers debug exact switch state transparently using standard Linux tools!",
              code: `# Trace intent flowing through Redis tables:
CONFIG_DB (VLAN 100) -> swss/orchagent -> ASIC_DB -> syncd -> Silicon`,
              activeLines: [2],
              packet: "orchagent Sync",
              telemetry: [
                tm("Pipeline", "Event-Driven", "ok"),
                tm("Debuggable", "Standard Redis", "ok"),
                tm("Sync Lag", "< 5 ms", "ok"),
              ],
              stages: [
                st("cfg", "CONFIG_DB", "Intended State", "done"),
                st("orc", "orchagent", "Resolve Deps", "active", "swss"),
                st("asc", "ASIC_DB", "syncd Program", "done"),
              ],
              inspect: [
                kv("orchestrator", "orchagent (swss)", true),
                kv("asic_driver", "syncd"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Warm-Reboot Timeouts & Redis Memory Pressure",
              explanation:
                "During a hitless Warm-Reboot (upgrading the NOS kernel/containers without dropping live packets), `orchagent` must reconcile millions of routes back into `ASIC_DB` cleanly within the BGP graceful-restart timer—or peers tear down links!",
              keyIdea: "Verify Warm-Reboot reconciliation timers and keep historical telemetry metrics out of the hot Redis state DB.",
              whatChanged: [
                "Separated high-volume streaming counter logs from core Redis state DB",
                "Completed hitless Warm-Reboot within 45s BGP graceful-restart window",
              ],
              notice: "Test warm-reboot drills on a staging leaf-spine pair before rolling NOS upgrades across production racks!",
              code: `# Warm-Reboot safety: freeze ASIC forwarding -> restart NOS -> reconcile state
warm-reboot -v  # Zero packet drops across 400G data ports!`,
              activeLines: [2],
              packet: "Warm-Reboot",
              telemetry: [
                tm("Packet Drop", "0 Packets", "ok"),
                tm("Reconcile", "45 sec", "ok"),
                tm("Graceful BGP", "Preserved", "ok"),
              ],
              stages: [
                st("frz", "Freeze ASIC", "Keep Forwarding", "done"),
                st("upg", "Upgrade NOS", "Restart Dockers", "active", "0 Drops"),
                st("rec", "Reconcile", "State Synced", "done"),
              ],
              inspect: [
                kv("upgrade_mode", "Warm-Reboot", true),
                kv("data_plane_drop", "0"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-30-sai-to-asic",
          9,
          "Switch Abstraction Interface (SAI) to ASIC",
          "yaml",
          `sai_pipeline = [
    "1. NOS orchagent writes generic Route object (10.50.0.0/16 -> NHG_4)",
    "2. SAI C-API standardizes vendor-neutral calls: sai_route_api->create_route_entry()",
    "3. Vendor ASIC SDK translates SAI call into Broadcom/Marvell/Nvidia TCAM/LPM tables",
]
for step in sai_pipeline:
    print(step)`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is SAI? One C API Across Every Switch Silicon Vendor",
              explanation:
                "Every merchant silicon chip (Broadcom, Marvell, Nvidia, Cisco) has a completely different proprietary SDK. The Switch Abstraction Interface (SAI) defines ONE open, vendor-neutral C API for routes, ACLs, VLANs, ECMP groups, and buffers—so the same NOS runs unchanged across different hardware!",
              keyIdea: "SAI is the OpenGL/POSIX of switch hardware: one uniform C interface across diverse ASIC vendors.",
              whatChanged: [
                "Same NOS container image controlled two different ASIC vendor switches",
                "Zero NOS code changes needed when swapping switch hardware generation",
              ],
              notice: "SAI objects use clean CRUD operations (`create`, `remove`, `set`, `get`) across ports, routes, and queues.",
              code: `// Vendor-neutral SAI Route creation (works across any SAI-compliant ASIC!)
sai_route_api->create_route_entry(&route_entry, attr_count, attrs);`,
              codeLang: "c",
              activeLines: [2],
              packet: "SAI C-API",
              telemetry: [
                tm("Silicon Lock", "0% (SAI)", "ok"),
                tm("CRUD API", "Uniform C", "ok"),
                tm("NOS Binary", "Portable", "ok"),
              ],
              stages: [
                st("orc", "NOS orchagent", "Generic Route", "done"),
                st("sai", "SAI Interface", "Standard C API", "active", "Vendor-Neutral"),
                st("sdk", "ASIC SDK", "Programs Silicon", "done"),
              ],
              inspect: [
                kv("abstraction", "SAI (Open C API)", true),
                kv("hardware_portable", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. From SAI Objects (`NextHopGroup`, `Route`) to ASIC Hardware Tables",
              explanation:
                "When `syncd` invokes `sai_create_route_entry`, the vendor SAI adapter compiles it into actual hardware lookups: Longest Prefix Match (LPM) SRAM for IP prefixes, Hash/ECMP group tables for multi-path ports, and TCAM for ACL security filters.",
              keyIdea: "SAI translates logical routing objects into specialized ASIC SRAM LPM, Hash, and TCAM memories.",
              whatChanged: [
                "Created `SAI_OBJECT_TYPE_NEXT_HOP_GROUP` for 4-way spine uplinks",
                "Bound `/24` prefix inside ASIC LPM lookup table via SAI",
              ],
              notice: "ASIC TCAM memory (used for ACLs) is scarce and power-hungry—keep ACL rules compact and aggregated!",
              code: `# SAI Object Dependency Chain:
Port -> RouterInterface (RIF) -> NextHop -> NextHopGroup (ECMP) -> RouteEntry`,
              activeLines: [2],
              packet: "SAI -> ASIC Tables",
              telemetry: [
                tm("LPM Table", "SRAM Fast", "ok"),
                tm("ACL Table", "TCAM Compact", "ok"),
                tm("ECMP Group", "4-Way Linked", "ok"),
              ],
              stages: [
                st("nh", "NextHopGroup", "4 Spine Uplinks", "done"),
                st("rt", "SAI Route", "Bind Prefix->NHG", "active", "LPM Entry"),
                st("hw", "Silicon Mem", "600ns Lookup", "done"),
              ],
              inspect: [
                kv("lpm_memory", "ASIC SRAM", true),
                kv("acl_memory", "ASIC TCAM"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: SAI Dependency Ordering & ASIC Table Exhaustion",
              explanation:
                "Deleting a `NextHop` object in SAI BEFORE removing all `RouteEntry` objects pointing to it fails with `SAI_STATUS_OBJECT_IN_USE`! And overflowing hardware LPM/TCAM tables drops new routes silently or causes CPU software fallback.",
              keyIdea: "Respect strict SAI object reference order and monitor ASIC LPM/TCAM table utilization.",
              whatChanged: [
                "`orchagent` reference counter guarantees Routes delete before NextHopGroups",
                "Added telemetry alert when ASIC LPM/TCAM utilization exceeds 80%",
              ],
              notice: "Never push a full 950k-route internet BGP table onto a top-of-rack leaf switch built for 64k data-center LPM routes!",
              code: `asic_capacity_alerts:
  lpm_table_warn_pct:  80
  tcam_acl_warn_pct:   80
  delete_order:        "Route -> NextHopGroup -> NextHop -> RIF"`,
              activeLines: [2, 3, 4],
              packet: "RefCount + Cap",
              telemetry: [
                tm("Ref Errors", "0", "ok"),
                tm("TCAM Usage", "42% (<80%)", "ok"),
                tm("LPM Overflow", "Alerted", "ok"),
              ],
              stages: [
                st("bad", "Table >100%", "Routes Dropped!", "error", "ASIC Full"),
                st("ref", "Ref Counter", "Clean Teardown", "active", "Ordered"),
                st("ok", "80% Cap Alert", "Safe Headroom", "done"),
              ],
              inspect: [
                kv("tcam_alert_pct", "80%", true),
                kv("ref_count_guard", "Active"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-31-frr-daemons-kernel-asic",
          9,
          "FRR Routing Daemons to Kernel/ASIC",
          "yaml",
          `frr_pipeline = [
    "1. bgpd / ospfd compute best routes from peers",
    "2. zebra daemon collects routes from all protocols -> builds Linux RIB",
    "3. zebra pushes best routes via Netlink -> Linux Kernel Route Table",
    "4. fpmsyncd / netlink listener syncs Kernel routes -> Redis APPL_DB -> ASIC!",
]
for step in frr_pipeline:
    print(step)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Inside FRRouting (FRR): `bgpd` / `ospfd` -> `zebra` -> Netlink",
              explanation:
                "FRRouting (FRR) runs classic routing protocols (`bgpd`, `ospfd`, `bfdd`) as modular Linux daemons. Each protocol daemon sends its candidate routes to `zebra`, FRR's core route manager, which picks winners by Administrative Distance and installs them into the Linux kernel via Netlink.",
              keyIdea: "`zebra` arbitrates routes from BGP, OSPF, and static configs into the Linux kernel routing table.",
              whatChanged: [
                "`bgpd` learned 2,400 spine routes and passed them to `zebra`",
                "`zebra` installed winning routes into Linux kernel via Netlink socket",
              ],
              notice: "Standard Linux tools like `ip route show` and `vtysh` work natively because FRR syncs directly with the kernel!",
              code: `# Check routes inside FRR vtysh vs Linux Kernel:
vtysh -c "show ip bgp summary"
ip route show proto bgp`,
              activeLines: [2, 3],
              packet: "FRR -> Netlink",
              telemetry: [
                tm("Daemons", "bgpd + zebra", "ok"),
                tm("Kernel Sync", "Netlink Socket", "ok"),
                tm("CLI Tool", "vtysh + ip", "ok"),
              ],
              stages: [
                st("bgp", "bgpd / ospfd", "Learn Prefixes", "done"),
                st("zeb", "zebra Core", "Pick Best Route", "active", "AD Tiebreak"),
                st("krn", "Linux Kernel", "Netlink Install", "done"),
              ],
              inspect: [
                kv("route_arbitrator", "zebra", true),
                kv("kernel_ipc", "Netlink"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. How Kernel Routes Reach Hardware Silicon (`fpmsyncd` -> `ASIC_DB`)",
              explanation:
                "Installing a route into the Linux kernel only updates CPU software! On an open switch, `fpmsyncd` (Forwarding Plane Manager) listens to `zebra` FPM/Netlink updates, writes them into Redis `APPL_DB`, and `orchagent -> syncd` programs the physical ASIC.",
              keyIdea: "FRR (`bgpd -> zebra`) -> `fpmsyncd` -> Redis -> `orchagent -> syncd` -> ASIC bridges software routing to hardware.",
              whatChanged: [
                "`fpmsyncd` captured Netlink route update in <2ms",
                "`orchagent` pushed ECMP route down to hardware ASIC via SAI",
              ],
              notice: "If `fpmsyncd` or `swss` stalls, `ip route` (kernel) and hardware ASIC FIB can temporarily diverge—always verify both!",
              code: `# End-to-End Route Propagation on an Open Switch:
bgpd -> zebra -> fpmsyncd -> APPL_DB -> orchagent -> ASIC_DB -> syncd -> ASIC`,
              activeLines: [2],
              packet: "fpmsyncd -> ASIC",
              telemetry: [
                tm("Prog Time", "< 10 ms", "ok"),
                tm("Kernel == HW", "Synced", "ok"),
                tm("Forwarding", "Line Rate", "ok"),
              ],
              stages: [
                st("fpm", "fpmsyncd", "Netlink Listener", "done"),
                st("orc", "orchagent", "APPL -> ASIC_DB", "active", "<10ms Sync"),
                st("hw", "Switch ASIC", "Line-Rate FIB", "done"),
              ],
              inspect: [
                kv("sync_daemon", "fpmsyncd", true),
                kv("hw_programmed", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Netlink Buffer Overflows Under Massive Route Churn",
              explanation:
                "During a massive data-center link flap dumping 100,000 BGP updates in 2 seconds, small default Linux Netlink receive buffers drop messages—leaving the ASIC with stale blackhole routes while FRR thinks it cleaned up!",
              keyIdea: "Increase Netlink socket buffers (`rmem_max`) and enable route-sync reconciliation checks.",
              whatChanged: [
                "Raised `net.core.rmem_max` to 64 MB for Netlink burst absorption",
                "Configured `zebra` FPM batching to smooth massive churn events",
              ],
              notice: "Always verify `show ip route` (FRR) matches `ip route` (Kernel) and hardware FIB counters after big link flaps!",
              code: `# Prevent Netlink message drops during massive BGP route churn:
sysctl -w net.core.rmem_max=67108864`,
              activeLines: [2],
              packet: "Netlink Buffer",
              telemetry: [
                tm("Netlink Drops", "0", "ok"),
                tm("rmem_max", "64 MB", "ok"),
                tm("RIB/FIB Sync", "100% Match", "ok"),
              ],
              stages: [
                st("bad", "100k Flap", "Netlink Drop!", "error", "Stale FIB"),
                st("buf", "64MB Buffer", "Zero Drops", "active", "Absorbed"),
                st("ok", "Clean FIB", "Matched RIB", "done"),
              ],
              inspect: [
                kv("rmem_max_mb", "64", true),
                kv("netlink_drops", "0"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-32-bgp-neighbors-route-exchange",
          9,
          "BGP Neighbors & Route Exchange",
          "yaml",
          `bgp_peers = [
    {"name": "spine-01", "asn": 65101, "type": "eBGP", "state": "Established", "pfx": 1200},
    {"name": "leaf-02",  "asn": 65001, "type": "iBGP", "state": "Established", "pfx": 80},
]
for p in bgp_peers:
    print(f"{p['name']:8s} | AS{p['asn']} ({p['type']}) | state={p['state']} | prefixes={p['pfx']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. eBGP Between Autonomous Systems vs iBGP Inside One AS",
              explanation:
                "Modern Clos data centers run BGP at every layer (RFC 7938): each leaf rack and spine layer uses its own private ASN (`65001..65199`) with eBGP for ultra-simple loop-free path selection (`AS_PATH` check), while iBGP distributes routes inside a single ASN.",
              keyIdea: "eBGP uses `AS_PATH` loop prevention natively and powers massive scale-out leaf-spine fabrics.",
              whatChanged: [
                "Peered Leaf AS65001 to Spine AS65101 over TCP port 179",
                "Exchanged rack `/24` prefixes dynamically via BGP UPDATE messages",
              ],
              notice: "BGP runs over reliable TCP port 179 (never UDP), using `OPEN`, `UPDATE`, `KEEPALIVE`, and `NOTIFICATION` messages.",
              code: `router bgp 65001
  bgp router-id 10.255.0.1
  neighbor 10.1.0.0 remote-as 65101
  address-family ipv4 unicast
    network 10.10.1.0/24`,
              activeLines: [1, 3, 5],
              packet: "eBGP TCP :179",
              telemetry: [
                tm("Session", "Established", "ok"),
                tm("Mode", "eBGP Clos", "ok"),
                tm("Loop Check", "AS_PATH", "ok"),
              ],
              stages: [
                st("opn", "BGP OPEN", "ASN + HoldTime", "done"),
                st("upd", "BGP UPDATE", "10.10.1.0/24", "active", "Established"),
                st("ka", "KEEPALIVE", "Every 3s/9s", "done"),
              ],
              inspect: [
                kv("local_asn", "65001", true),
                kv("peer_asn", "65101"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. BGP Best-Path Selection & Route Maps / Prefix Filters",
              explanation:
                "When multiple paths reach the same prefix, BGP compares attributes in strict order: `Weight -> Local_Pref -> Locally Originated -> Shortest AS_PATH -> Origin -> MED -> eBGP over iBGP`. Route-Maps and Prefix-Lists filter exactly what gets advertised or accepted.",
              keyIdea: "Never run raw eBGP without explicit inbound/outbound Prefix-Lists and Route-Maps!",
              whatChanged: [
                "Applied outbound prefix-list so Leaf advertises ONLY its own `/24` rack subnet",
                "Verified shortest `AS_PATH` ties fall through to ECMP multi-path",
              ],
              notice: "Inbound `route-map` sets `Local_Pref` to steer outbound traffic; `MED` or `AS_PATH` prepend nudges inbound return traffic!",
              code: `ip prefix-list RACK_ONLY seq 5 permit 10.10.1.0/24
neighbor 10.1.0.0 route-map ADVERTISE_RACK out`,
              activeLines: [1, 2],
              packet: "Prefix-List Filter",
              telemetry: [
                tm("Route Leak", "0 (Filtered)", "ok"),
                tm("Best Path", "Shortest AS", "ok"),
                tm("Max Prefix", "Guarded", "ok"),
              ],
              stages: [
                st("fl", "Prefix-List", "Permit /24 Only", "done"),
                st("bp", "Best-Path", "AS_PATH Tie", "active", "ECMP Ready"),
                st("ok", "Clean Adj", "Zero Leaks", "done"),
              ],
              inspect: [
                kv("route_leak_guard", "Prefix-List + MaxPfx", true),
                kv("tie_breaker", "AS_PATH -> ECMP"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Route Leaks & Leaf-to-Spine Transit Loops",
              explanation:
                "If Leaf-1 accidentally re-advertises Spine-A's routes to Spine-B (becoming a transit hop between spines!), all data-center traffic bottlenecks through a single 100G leaf! Always enforce `maximum-prefix` limits and strict export policies.",
              keyIdea: "Lock Leaf outbound advertisements strictly to local rack subnets and set `maximum-prefix` alarms.",
              whatChanged: [
                "Blocked Spine->Leaf->Spine transit via strict outbound rack prefix-list",
                "Set `maximum-prefix 5000` on leaf peers to prevent full-table crashes",
              ],
              notice: "Wait—don't forget `bgp bestpath as-path multipath-relax` if different spine ASNs are used across tiers!",
              code: `neighbor 10.1.0.0 maximum-prefix 5000 80  # Warn at 80%, cut at 5k!`,
              activeLines: [1],
              packet: "Max-Prefix Guard",
              telemetry: [
                tm("Transit Leak", "Blocked", "ok"),
                tm("Max-Pfx Cap", "5,000", "ok"),
                tm("ASIC Safe", "Protected", "ok"),
              ],
              stages: [
                st("bad", "Leaf Transit", "Spine->Leaf->Spn!", "error", "Route Leak"),
                st("cap", "Out Filter", "Local /24 Only", "active", "Blocked"),
                st("ok", "Max-Pfx 5k", "ASIC Safe", "done"),
              ],
              inspect: [
                kv("transit_blocked", "True", true),
                kv("max_prefix", "5000"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-33-ospf-link-state-spf",
          9,
          "OSPF Link-State & SPF Trees",
          "python",
          `import heapq
graph = {"R1": [("R2", 10), ("R3", 50)], "R2": [("R3", 10)], "R3": []}
dist = {"R1": 0, "R2": 999, "R3": 999}
pq = [(0, "R1")]
while pq:
    d, u = heapq.heappop(pq)
    for v, w in graph[u]:
        if d + w < dist[v]:
            dist[v] = d + w
            heapq.heappush(pq, (dist[v], v))
print("OSPF Dijkstra SPF shortest costs from R1:", dist)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Link-State LSAs + Dijkstra Shortest-Path First (SPF)",
              explanation:
                "Unlike BGP (which passes route vectors neighbor-to-neighbor), OSPF is a Link-State IGP: every router floods Link-State Advertisements (LSAs) describing its direct links and bandwidth costs, builds an identical Link-State Database (LSDB) map, and runs Dijkstra's SPF locally to compute loop-free paths.",
              keyIdea: "Every OSPF router holds the exact same network map (LSDB) and computes its own shortest-path tree.",
              whatChanged: [
                "Routers flooded Type-1 Router LSAs across Area 0",
                "Dijkstra selected `R1 -> R2 -> R3` (cost 20) over direct `R1 -> R3` (cost 50)",
              ],
              notice: "OSPF cost defaults to `Reference_Bandwidth / Link_Speed`—always raise `auto-cost reference-bandwidth` above 100G/400G!",
              code: `router ospf
  ospf router-id 10.255.0.1
  auto-cost reference-bandwidth 400000  # Distinguish 100G vs 400G links!
  network 10.0.0.0/16 area 0.0.0.0`,
              activeLines: [2, 3, 4],
              packet: "LSA -> Dijkstra SPF",
              telemetry: [
                tm("Algorithm", "Dijkstra SPF", "ok"),
                tm("Ref BW", "400 Gbps", "ok"),
                tm("Loop Free", "Identical LSDB", "ok"),
              ],
              stages: [
                st("lsa", "Flood LSAs", "Build Map", "done"),
                st("spf", "Dijkstra SPF", "Compute Tree", "active", "Cost 20"),
                st("rib", "Install Best", "To Kernel/FIB", "done"),
              ],
              inspect: [
                kv("ref_bandwidth_mbps", "400000", true),
                kv("area", "0.0.0.0 (Backbone)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Neighbor Adjacency (`2-Way -> ExStart -> Full`) & Point-to-Point Links",
              explanation:
                "OSPF neighbors discover each other via Hello packets (multicast `224.0.0.5`), verify matching Area ID + Timers + MTU, elect a DR/BDR on broadcast LANs (or skip election cleanly with `ip ospf network point-to-point` on switch links!), exchange LSDB summaries, and reach `FULL`.",
              keyIdea: "Set `network point-to-point` on switch-to-switch /30 or /31 links to skip DR election and speed convergence.",
              whatChanged: [
                "Configured `ip ospf network point-to-point` on all leaf-spine interfaces",
                "Adjacency formed in under 1 second with zero DR/BDR overhead",
              ],
              notice: "Use `passive-interface default` and enable OSPF ONLY on inter-switch fabric ports—never on server-facing access ports!",
              code: `interface Ethernet0
  ip ospf network point-to-point  # Skip DR/BDR election -> fast convergence!`,
              activeLines: [2],
              packet: "P2P OSPF Full",
              telemetry: [
                tm("Link Mode", "Point-to-Point", "ok"),
                tm("DR Election", "Skipped Fast", "ok"),
                tm("Server Ports", "Passive Safe", "ok"),
              ],
              stages: [
                st("hel", "Hello Multicast", "Check Area+MTU", "done"),
                st("exg", "LSDB Sync", "Point-to-Point", "active", "No DR Wait"),
                st("ful", "FULL State", "Sub-Sec Ready", "done"),
              ],
              inspect: [
                kv("network_type", "point-to-point", true),
                kv("passive_access", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: MTU Mismatches Stuck in `EXSTART` & Default 100M Cost",
              explanation:
                "Two classic OSPF outages: mismatched interface MTUs (e.g., 1500 vs 9000 jumbo) cause neighbors to freeze forever in `EXSTART/EXCHANGE`! And forgetting to raise default 100 Mbps reference bandwidth makes 1G, 10G, 100G, and 400G links all look like Cost `1`!",
              keyIdea: "Enforce uniform 9000/9100 jumbo MTU across fabric links and set reference bandwidth >= 400G.",
              whatChanged: [
                "Aligned MTU to 9100 on both ends, immediately advancing `EXSTART -> FULL`",
                "Raised reference bandwidth to 400G so 400G links beat 100G links cleanly",
              ],
              notice: "Enable BFD (`ip ospf bfd`) instead of aggressive 1s Hello timers when sub-second failover is needed without CPU spikes!",
              code: `# Fix stuck EXSTART: align MTU on both sides & set 400G ref-bw!
interface Ethernet0
  mtu 9100
  ip ospf bfd`,
              activeLines: [3, 4],
              packet: "MTU + BFD Fix",
              telemetry: [
                tm("EXSTART Stuck", "Resolved", "ok"),
                tm("Fabric MTU", "9100 Uniform", "ok"),
                tm("400G vs 100G", "Cost 1 vs 4", "ok"),
              ],
              stages: [
                st("bad", "MTU 1500/9100", "Stuck EXSTART!", "error", "DBD Drop"),
                st("fix", "Uniform 9100", "+ 400G RefBW", "active", "FULL Sync"),
                st("ok", "BFD Armed", "Fast Failover", "done"),
              ],
              inspect: [
                kv("fabric_mtu", "9100", true),
                kv("bfd_enabled", "True"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-34-ecmp-multipath-flow-hashing",
          9,
          "ECMP Multi-Path Flow Hashing",
          "python",
          `uplinks = ["spine-1", "spine-2", "spine-3", "spine-4"]
def ecmp_pick(src_ip, dst_ip, src_port, dst_port):
    h = hash((src_ip, dst_ip, src_port, dst_port))
    return uplinks[h % len(uplinks)]

for p in [50001, 50002, 50003, 50004]:
    print(f"Flow port {p} -> {ecmp_pick('10.1.1.5', '10.2.2.9', p, 443)}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Equal-Cost Multi-Path (ECMP) Scales Bandwidth Horizontally",
              explanation:
                "A leaf switch with 4 equal-cost 400G uplinks to 4 spines doesn't leave 3 links idle like Spanning Tree! ECMP installs ALL 4 next-hops into the ASIC, letting the fabric achieve 1.6 Tbps active-active bisection bandwidth.",
              keyIdea: "ECMP turns redundant spine uplinks from idle backups into active parallel capacity.",
              whatChanged: [
                "Installed 4 equal-cost next-hops per destination prefix in `NextHopGroup`",
                "Scaled active rack-to-fabric bandwidth from 400G to 1.6 Tbps",
              ],
              notice: "Per-packet round-robin causes out-of-order TCP arrivals—ASICs hash by flow 5-tuple instead!",
              code: `# ECMP Group in ASIC NextHop Table:
10.20.0.0/16 -> ECMP_NHG_12 [spine-1, spine-2, spine-3, spine-4]`,
              activeLines: [2],
              packet: "4-Way ECMP",
              telemetry: [
                tm("Active Links", "4 / 4 (1.6T)", "ok"),
                tm("STP Blocked", "0 Ports", "ok"),
                tm("Hash Basis", "5-Tuple Flow", "ok"),
              ],
              stages: [
                st("flw", "4 TCP Flows", "Ports 50001..4", "done"),
                st("hsh", "ASIC 5-Tuple", "Mod 4 Hash", "active", "In-Order"),
                st("spn", "4 Spines", "1.6T Active", "done"),
              ],
              inspect: [
                kv("ecmp_width", "4 active paths", true),
                kv("hash_fields", "src/dst IP + Ports + Proto"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Consistent Hashing & Resilient ECMP When 1 Spine Fails",
              explanation:
                "With naive `hash % N` modulo hashing, losing Spine #4 changes `N` from 4 to 3—re-hashing 75% of all flows (66.7% of healthy flows) across surviving spines and causing packet reordering! Resilient ECMP (Consistent Hashing) remaps ONLY the 25% of flows that actually used the failed link.",
              keyIdea: "Resilient/Consistent ECMP hashing shields healthy flows when one spine link drops.",
              whatChanged: [
                "Enabled SAI Resilient ECMP group hashing on leaf ASICs",
                "Spine-4 failure disrupted only 25% affected flows; 75% stayed pinned",
              ],
              notice: "Use different hash seeds per Clos tier (Leaf vs Spine) so flows don't suffer hash polarization down the fabric!",
              code: `# Resilient ECMP + Different Hash Seeds per Tier (Leaf != Spine)
sai_ecmp_mode: RESILIENT_CONSISTENT_HASH
leaf_hash_seed:  0xA1B2
spine_hash_seed: 0xC3D4`,
              activeLines: [2, 3, 4],
              packet: "Resilient ECMP",
              telemetry: [
                tm("Healthy Flows", "75% Untouched", "ok"),
                tm("Polarization", "Avoided (Seed)", "ok"),
                tm("Failover", "Sub-ms ASIC", "ok"),
              ],
              stages: [
                st("fl", "Spine-4 Down", "25% Re-Map", "error"),
                st("res", "Consistent Hash", "75% Stay Put", "active", "Resilient"),
                st("ok", "Clean Recovery", "3 Spines Live", "done"),
              ],
              inspect: [
                kv("resilient_ecmp", "Enabled", true),
                kv("polarization_guard", "Unique Tier Seeds"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Elephant Flow Collisions & Single-Flow 1-Link Cap",
              explanation:
                "Because ECMP pins an entire 5-tuple flow to ONE physical link, a single 300G AI training RDMA/TCP flow uses at most 1 uplink—and two elephant flows hashing onto the same uplink saturate 1 link while 3 others sit empty! Split huge transfers across multiple TCP ports or enable Packet Spraying/Adaptive Routing on AI fabrics.",
              keyIdea: "ECMP balances MANY flows well; huge single Elephant Flows need multi-connection striping or adaptive routing.",
              whatChanged: [
                "Striped bulk storage sync across 16 parallel TCP streams (distinct ports)",
                "Balanced utilization evenly across all 4 spine uplinks",
              ],
              notice: "Remember BGP also requires `maximum-paths 64` (and `multipath-relax` if ASNs differ) to install ECMP routes!",
              code: `# BGP ECMP config + multi-stream client transfers:
router bgp 65001
  address-family ipv4 unicast
    maximum-paths 64`,
              activeLines: [4],
              packet: "Multi-Stream Strip",
              telemetry: [
                tm("Max Paths", "64 Configured", "ok"),
                tm("Elephant Split", "16 Streams", "ok"),
                tm("Link Skew", "< 5%", "ok"),
              ],
              stages: [
                st("bad", "1 Big Flow", "Pins 1 Link!", "error", "Collision"),
                st("str", "16 TCP Ports", "Hashes 4 Ways", "active", "Balanced"),
                st("ok", "Full 1.6T", "Even Load", "done"),
              ],
              inspect: [
                kv("bgp_max_paths", "64", true),
                kv("elephant_fix", "Multi-Stream / Adaptive"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-35-rib-vs-fib-route-installation",
          9,
          "RIB vs FIB Route Installation",
          "yaml",
          `rib = [
    {"prefix": "10.20.0.0/16", "source": "BGP",    "ad": 20,  "selected": True},
    {"prefix": "10.20.0.0/16", "source": "OSPF",   "ad": 110, "selected": False},
    {"prefix": "10.20.0.0/16", "source": "Static", "ad": 1,   "selected": False},
]
print("RIB holds all candidates; FIB installs ONLY winning AD/LPM entries:")
print("Winner:", min(rib, key=lambda r: r["ad"]))`,
          [
            {
              tag: "CONCEPT",
              title: "1. RIB (Control Plane Brain) vs FIB (Hardware Forwarding Table)",
              explanation:
                "The Routing Information Base (RIB) lives in CPU RAM and stores ALL learned candidate routes from BGP, OSPF, and Static configs. Only the single best route per prefix (lowest Administrative Distance, then best metric) is compiled into the Forwarding Information Base (FIB) inside the ASIC!",
              caption: "BGP + OSPF + Static -> RIB (Pick Lowest AD) -> Recursive Resolve -> ASIC FIB",
              keyIdea: "RIB = software table of all candidate paths; FIB = compiled hardware lookup table used per packet.",
              whatChanged: [
                "RIB stored both eBGP (AD 20) and OSPF (AD 110) candidates",
                "Installed winning eBGP route + resolved L2 MAC into ASIC FIB",
              ],
              notice: "Static routes have AD 1 (beat BGP AD 20 and OSPF AD 110)—use floating static routes (`AD 250`) for backups!",
              zones: [
                { id: "rib", label: "CPU RIB Selection", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "fib", label: "ASIC FIB Lookup", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "RIB vs FIB Comparison",
                kind: "cheatsheet",
                rows: [
                  { label: "RIB (CPU RAM)", value: "All Candidates (BGP/OSPF)", badge: "AD Tiebreak" },
                  { label: "FIB (ASIC SRAM)", value: "Best LPM + L2 MAC", badge: "600ns Wire" },
                  { label: "Admin Dist", value: "Static 1 < eBGP 20 < OSPF 110", badge: "Priority" },
                ],
              },
              code: `# Administrative Distance decides which protocol wins the RIB -> FIB:
# Connected(0) < Static(1) < eBGP(20) < OSPF(110) < iBGP(200)`,
              activeLines: [2],
              packet: "RIB -> ASIC FIB",
              telemetry: [
                tm("RIB Role", "All Paths", "ok"),
                tm("FIB Role", "Winning LPM", "ok"),
                tm("eBGP vs OSPF", "20 < 110 Wins", "ok"),
              ],
              stages: [
                st("pr", "BGP + OSPF", "Candidates", "done"),
                st("rib", "RIB (CPU)", "Lowest AD Wins", "active", "eBGP AD 20"),
                st("fib", "FIB (ASIC)", "LPM + NextHop", "done", "600ns"),
              ],
              inspect: [
                kv("rib_candidates", "BGP(20), OSPF(110)", true),
                kv("fib_installed", "eBGP Winner"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Recursive Next-Hop Resolution & Longest Prefix Match (LPM)",
              explanation:
                "BGP often learns `10.99.0.0/16 via 10.255.0.2` (a remote loopback IP). Before installing into the FIB, `zebra/orchagent` recursively resolves `10.255.0.2` down to a physical egress port + ARP/neighbor MAC! At forwarding time, the ASIC picks the Longest Prefix Match (`/26` beats `/24` beats `/16`).",
              keyIdea: "FIB entries pre-resolve recursive loopbacks down to exact egress port + MAC so packets never recurse at wire speed.",
              whatChanged: [
                "Resolved BGP loopback next-hop to physical `Ethernet0 + dst_mac`",
                "ASIC matched more specific `/26` route over broader `/16` summary",
              ],
              notice: "LPM specificity ALWAYS overrides Administrative Distance (`OSPF /26` beats `Static /16` because `/26` is more specific!).",
              code: `# Longest Prefix Match (LPM) ALWAYS beats broader prefixes:
# Packet dst: 10.20.1.5
#   10.20.0.0/16 -> Spine A
#   10.20.1.0/24 -> Spine B  <-- WINS (/24 > /16)!`,
              activeLines: [3, 4],
              packet: "LPM + Resolve",
              telemetry: [
                tm("LPM Match", "/24 > /16", "ok"),
                tm("Next-Hop", "Pre-Resolved", "ok"),
                tm("Port + MAC", "Ready in FIB", "ok"),
              ],
              stages: [
                st("rec", "Resolve Loop", "10.255 -> Eth0", "done"),
                st("lpm", "ASIC LPM", "Match /24 > /16", "active", "Longest"),
                st("tx", "Wire Egress", "Rewrite MAC", "done"),
              ],
              inspect: [
                kv("lpm_rule", "Most Specific Prefix", true),
                kv("resolved_egress", "Ethernet0 + MAC"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: RIB/FIB Desync & Unresolved Next-Hop Blackholes",
              explanation:
                "If the RIB holds a valid BGP route (`show ip bgp`), yet packets drop—either the ASIC FIB failed to program (table full / Netlink drop) OR the recursive next-hop lacks an ARP/neighbor MAC, turning the route into a silent blackhole!",
              keyIdea: "When debugging drops, ALWAYS inspect BOTH the RIB (`vtysh`) AND the hardware ASIC FIB + ARP adjacency.",
              whatChanged: [
                "Diagnosed blackhole via `show ip route` (RIB OK) vs ASIC FIB check",
                "Enabled BGP `nexthop-tracking` to invalidate unreachable next-hops in <10ms",
              ],
              notice: "Always verify `fib` entries and `ip neigh` ARP entries—not just `show ip bgp`!",
              code: `# Debug RIB vs FIB mismatch:
vtysh -c "show ip route 10.20.1.0/24"  # Control plane RIB
ip route get 10.20.1.5                 # Kernel view
# Also verify ASIC hardware FIB entry & ARP/neighbor MAC!`,
              activeLines: [2, 3],
              packet: "RIB vs FIB Audit",
              telemetry: [
                tm("RIB == FIB", "Verified", "ok"),
                tm("Blackholes", "0", "ok"),
                tm("NH Tracking", "< 10 ms", "ok"),
              ],
              stages: [
                st("bad", "RIB Only", "Missing in ASIC!", "error", "Blackhole"),
                st("dbg", "RIB vs FIB", "Check Kernel+HW", "active", "Verified"),
                st("ok", "NH Tracking", "Instant Withdraw", "done"),
              ],
              inspect: [
                kv("rib_fib_parity", "Checked", true),
                kv("nexthop_tracking", "Enabled"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-36-bgp-unnumbered-peering",
          9,
          "BGP Unnumbered Peering",
          "yaml",
          `unnumbered_config = {
    "interface": "Ethernet0",
    "ipv4_link_ips": "NONE! (Zero /30 or /31 IPs configured!)",
    "discovery": "IPv6 Link-Local Router Advertisements (fe80::...)",
    "ipv4_routes": "RFC 8950 Extended Next-Hop (IPv4 over IPv6 nexthop)",
}
print("Zero-IP BGP Unnumbered:", unnumbered_config)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Eliminating Thousands of Point-to-Point `/31` IPs (RFC 5549 / 8950)",
              explanation:
                "A 1,000-switch data center has 32,000 inter-switch cables—assigning and auditing 32,000 manual `/31` IPv4 subnets is error-prone toil! BGP Unnumbered peers automatically over link-local IPv6 (`fe80::`) discovered via ICMPv6 Router Advertisements (RAs) on the cable, with zero manual link IPs.",
              keyIdea: "BGP Unnumbered replaces manual `/31` point-to-point IPs with automatic IPv6 link-local neighbor discovery.",
              whatChanged: [
                "Configured `neighbor Ethernet0 interface remote-as external` with zero link IPs",
                "Eliminated 32,000 point-to-point IPv4 link addresses from IPAM",
              ],
              notice: "Only the switch's single `/32` Loopback IP needs manual assignment—every fabric link peers plug-and-play!",
              code: `router bgp 65001
  neighbor Ethernet0 interface remote-as external
  address-family ipv4 unicast
    neighbor Ethernet0 activate`,
              activeLines: [2, 4],
              packet: "Unnumbered Peer",
              telemetry: [
                tm("Link /31 IPs", "0 Needed", "ok"),
                tm("Discovery", "IPv6 RA fe80::", "ok"),
                tm("Plug & Play", "Cable Anywhere", "ok"),
              ],
              stages: [
                st("ra", "ICMPv6 RA", "Discover fe80::", "done"),
                st("bgp", "BGP Session", "remote-as ext", "active", "Zero Link IP"),
                st("ok", "Established", "Routes Flowing", "done"),
              ],
              inspect: [
                kv("link_ips_needed", "0", true),
                kv("discovery_proto", "IPv6 Link-Local RA"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Carrying IPv4 Routes Over IPv6 Next-Hops (RFC 8950)",
              explanation:
                "How do IPv4 rack prefixes (`10.10.1.0/24`) flow when the cable has NO IPv4 address? RFC 8950 (Extended Next-Hop) lets BGP advertise IPv4 prefixes with the neighbor's IPv6 `fe80::` link-local address as the next-hop—and the ASIC resolves it straight to the peer's MAC via NDP!",
              keyIdea: "RFC 8950 carries IPv4 routes over IPv6 link-local next-hops transparently in hardware.",
              whatChanged: [
                "Enabled `extended-nexthop` capability in BGP OPEN negotiation",
                "ASIC programmed IPv4 LPM routes pointing directly to IPv6-resolved peer MACs",
              ],
              notice: "Swapping a failed cable or moving a port (`Ethernet0` -> `Ethernet4`) needs zero IP reconfiguration with `remote-as external`!",
              code: `# Advertised IPv4 prefix with IPv6 link-local Next-Hop (RFC 8950):
# Network: 10.10.1.0/24 -> Next-Hop: fe80::200:5eff:fe00:5301 (Ethernet0)`,
              activeLines: [2],
              packet: "RFC 8950 Ext-NH",
              telemetry: [
                tm("IPv4 Routes", "Over IPv6 NH", "ok"),
                tm("Capability", "RFC 8950", "ok"),
                tm("ASIC Lookup", "1-Step MAC", "ok"),
              ],
              stages: [
                st("cap", "RFC 8950 Cap", "Agreed in OPEN", "done"),
                st("adv", "IPv4 Prefix", "NH = fe80::...", "active", "Ext NextHop"),
                st("ndp", "NDP Resolve", "Peer MAC in FIB", "done"),
              ],
              inspect: [
                kv("rfc_standard", "RFC 8950 / 5549", true),
                kv("ipv4_nexthop", "IPv6 fe80::"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Slow Default RA Intervals & `ipv6 nd ra-interval`",
              explanation:
                "Standard Linux/router ICMPv6 Router Advertisements default to 200–600 seconds! When a switch boots or a link flaps, waiting 5 minutes for the first RA delays BGP peering forever. Set `ipv6 nd ra-interval 10` (or fast initial RAs) on all unnumbered interfaces!",
              keyIdea: "Tune fast ICMPv6 RA intervals (`<= 10s`) and verify ASIC RFC 8950 support on all leaf/spine models.",
              whatChanged: [
                "Set `ipv6 nd ra-interval 10` and `no ipv6 nd suppress-ra` on fabric ports",
                "Cold-boot BGP unnumbered convergence dropped from 4m to 3 seconds",
              ],
              notice: "Also keep `interface EthernetX` link-local IPv6 enabled—disabling IPv6 sysctls on the switch kills BGP Unnumbered instantly!",
              code: `interface Ethernet0
  no ipv6 nd suppress-ra
  ipv6 nd ra-interval 10  # Fast neighbor discovery on link up!`,
              activeLines: [2, 3],
              packet: "Fast 10s RA",
              telemetry: [
                tm("Peer Boot", "4m -> 3s", "ok"),
                tm("RA Interval", "10 sec", "ok"),
                tm("IPv6 LL", "Required On", "ok"),
              ],
              stages: [
                st("bad", "600s Default", "Slow 5m Peer!", "error", "Delayed"),
                st("ra", "ra-interval 10", "Immediate RA", "active", "3s Peer"),
                st("ok", "Clean Fabric", "Zero Link IPs", "done"),
              ],
              inspect: [
                kv("ra_interval_sec", "10", true),
                kv("ipv6_link_local", "Enabled"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-37-evpn-vxlan-overlay-fabrics",
          9,
          "EVPN & VXLAN Overlay Fabrics",
          "yaml",
          `vxlan_encap = {
    "outer_ip":   "VTEP_Leaf1(10.255.0.1) -> VTEP_Leaf2(10.255.0.2)",
    "outer_udp":  4789,
    "vni_tenant": 10400,  # 24-bit Virtual Network ID (16M isolated tenants!)
    "inner_pkt":  "Tenant VM L2/L3 Frame",
}
print("VXLAN Overlay Encap:", vxlan_encap)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Underlay (Pure L3 BGP) vs Overlay (VXLAN Multi-Tenant L2/L3)",
              explanation:
                "Traditional VLANs cap at 4,094 IDs and force Spanning Tree across racks. VXLAN encapsulates tenant Ethernet frames inside standard UDP packets (`port 4789`) with a 24-bit VNI (16 million tenants!), riding cleanly over a pure L3 BGP ECMP Underlay between Leaf VTEPs.",
              keyIdea: "VXLAN decouples tenant virtual networks (16M VNIs) from the physical L3 leaf-spine underlay.",
              whatChanged: [
                "Underlay runs pure L3 eBGP routing between Leaf Loopback VTEPs",
                "Leaf ASICs encapsulate tenant frames in VXLAN UDP:4789 at wire speed",
              ],
              notice: "VXLAN adds 50 bytes of outer header overhead—always set physical Underlay MTU to 9000+ so 1500B/8900B guest packets never fragment!",
              code: `# VXLAN Encapsulation in Leaf ASIC:
# [Outer Eth | Outer IP (VTEP1->VTEP2) | UDP 4789 | VNI 10400 | Inner Tenant Frame]`,
              activeLines: [2],
              packet: "VXLAN VNI 10400",
              telemetry: [
                tm("Tenant Limit", "16 Million", "ok"),
                tm("Underlay", "Pure L3 ECMP", "ok"),
                tm("Overhead", "+50B Header", "ok"),
              ],
              stages: [
                st("vm", "Tenant Frame", "VLAN 100", "done"),
                st("vtp", "Leaf VTEP", "Add VNI 10400", "active", "UDP 4789"),
                st("und", "L3 Spine", "ECMP Underlay", "done"),
              ],
              inspect: [
                kv("vxlan_udp_port", "4789", true),
                kv("vni_bits", "24 (16M tenants)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. BGP EVPN Control Plane: Type-2 MAC/IP, Type-3 & Type-5 Routes",
              explanation:
                "Flood-and-learn VXLAN floods ARP across the entire fabric. BGP EVPN replaces flooding with a smart control plane: Type-2 advertises host MAC+IP locations, Type-3 builds BUM multicast trees, and Type-5 advertises IP subnet prefixes cleanly across tenants (VRFs).",
              keyIdea: "EVPN turns MAC/IP learning into clean BGP route exchanges, stopping ARP flooding and enabling distributed Anycast Gateways.",
              whatChanged: [
                "Leaf-1 advertised VM MAC/IP via EVPN Type-2 route to Spine Route Reflectors",
                "Distributed Anycast Gateway lets every Leaf route locally in 1 hop",
              ],
              notice: "With Anycast Gateways, a VM can live-migrate from Rack 1 to Rack 20 keeping the exact same IP and default gateway MAC!",
              code: `evpn_route_types:
  type_2: "Host MAC + IP (stops BUM ARP flooding via ARP suppression!)"
  type_3: "Inclusive Multicast (BUM replication list per VNI)"
  type_5: "IP Prefix Route (inter-subnet routing across L3 VNIs)"`,
              activeLines: [2, 3, 4],
              packet: "EVPN Type 2/3/5",
              telemetry: [
                tm("ARP Flooding", "Suppressed", "ok"),
                tm("Anycast GW", "All Leaves", "ok"),
                tm("VM Live Move", "Seamless", "ok"),
              ],
              stages: [
                st("t2", "EVPN Type-2", "MAC + IP Sync", "done"),
                st("agw", "Anycast GW", "Local 1st Hop", "active", "Optimal"),
                st("t5", "EVPN Type-5", "L3 VRF Prefix", "done"),
              ],
              inspect: [
                kv("evpn_types", "Type-2, Type-3, Type-5", true),
                kv("arp_suppression", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Overlay MTU Fragmentation & `ebgp multihop` / `retain`",
              explanation:
                "Leaving Underlay MTU at 1500 causes silent blackholes when 1500B tenant frames + 50B VXLAN header exceed 1500B! Also, on eBGP Spine EVPN Route-Servers, disabling `retain route-target all` drops EVPN routes the moment a spine lacks that local VNI!",
              keyIdea: "Set Underlay MTU >= 9100 and configure Spines to retain all EVPN Route-Targets.",
              whatChanged: [
                "Set physical fabric interface MTU to 9100 (while guest MTU stays 1500/8900)",
                "Enabled `bgp route-target retain all` on EVPN Spines",
              ],
              notice: "Verify VXLAN inner/outer entropy (`UDP src_port` hash of inner flow) so VXLAN tunnels still spread across all ECMP spines!",
              code: `underlay_mtu: 9100  # Fits 8900B jumbo guest + 50B VXLAN header!
router bgp 65101
  address-family l2vpn evpn
    neighbor LEAF_PEERS route-map KEEP_NH_UNCHANGED out`,
              activeLines: [1, 3, 4],
              packet: "MTU 9100 + EVPN",
              telemetry: [
                tm("Underlay MTU", "9100 Bytes", "ok"),
                tm("Spine EVPN", "Retain All RTs", "ok"),
                tm("ECMP Hash", "Inner Entropy", "ok"),
              ],
              stages: [
                st("bad", "1500B MTU", "VXLAN Drops!", "error", "Fragment"),
                st("mtu", "9100 Underlay", "50B Headroom", "active", "Clean Encap"),
                st("ok", "EVPN Spines", "All RTs Kept", "done"),
              ],
              inspect: [
                kv("underlay_mtu", "9100", true),
                kv("spine_rt_retain", "All"),
              ],
            },
          ]
        ),
        makeBackendLesson(
          "be-38-bfd-counters-troubleshooting",
          9,
          "Network Troubleshooting with BFD & Counters",
          "yaml",
          `timers = {
    "bgp_default_hold": "180s (3 minutes of blackholed traffic!)",
    "bfd_sub_second":   "50ms tx x 3 = 150ms detection!",
}
print("Failover speed comparison:", timers)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Sub-Second Link Failure Detection With BFD (50ms x 3)",
              explanation:
                "Default BGP hold timers wait 90–180 seconds to declare a silent optical fiber problem dead—blackholing terabytes of traffic! Bidirectional Forwarding Detection (BFD) sends lightweight 50ms UDP probes between neighbors and triggers BGP/OSPF failover in 150 milliseconds.",
              keyIdea: "BFD detects silent data-plane path failures in milliseconds and signals BGP/OSPF to reroute immediately.",
              whatChanged: [
                "Enabled hardware-offloaded BFD (`50ms x 3`) on all BGP/OSPF fabric peers",
                "Failover time on silent optical transceiver degradation dropped from 90s to 150ms",
              ],
              notice: "Offload BFD to switch ASIC/linecards when running dozens of peers so OS CPU scheduler jitter never false-trips BFD!",
              code: `bfd_profile:
  transmit_interval_ms: 50
  receive_interval_ms:  50
  detect_multiplier:    3   # Declares peer dead in 150ms!`,
              activeLines: [2, 3, 4],
              packet: "BFD 150ms Detect",
              telemetry: [
                tm("Failover", "90s -> 150ms", "ok"),
                tm("Probe Rate", "50 ms", "ok"),
                tm("Multiplier", "3x Missed", "ok"),
              ],
              stages: [
                st("bfd", "BFD 50ms Echo", "3x Missed!", "error", "150ms Dead"),
                st("bgp", "Signal BGP", "Withdraw Peer", "active", "Reroute"),
                st("ok", "Surviving Spine", "Traffic Safe", "done"),
              ],
              inspect: [
                kv("bfd_detect_ms", "150", true),
                kv("hw_offload", "Enabled"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Reading Interface, CRC, Buffer Drop & ASIC Counters",
              explanation:
                "Don't guess why an app feels slow—read switch counters bottom-up! `RX_ERR / CRC` points to dirty fiber or bad optics; `TX_DROP / ECN` reveals microburst queue congestion; `WRED` / `PFC` pauses point to lossless RoCE buffer pressure.",
              keyIdea: "Counter forensics pinpoint physical optics (`CRC`), microburst congestion (`TX_DROP`), or routing drops (`L3_DROP`) in minutes.",
              whatChanged: [
                "Identified rising `RX_CRC` errors on `Ethernet12` pointing to failing SFP optic",
                "Swapped dirty patch cable before BGP flapped under load",
              ],
              notice: "Stream switch ASIC buffer watermark & drop counters via gNMI every 10 seconds—microbursts invisible to 5-minute SNMP polls show up clearly!",
              code: `# Triage switch port counters quickly:
show interfaces counters errors   # Check RX_ERR / FCS / CRC (bad cable/optic)
show queue counters Ethernet12    # Check TX_DROP / ECN marks (microbursts)
show drop-counters                # ASIC L2/L3/ACL drop reason buckets`,
              activeLines: [2, 3, 4],
              packet: "Counter Triage",
              telemetry: [
                tm("CRC Errors", "Bad Optic/Cable", "warn"),
                tm("Queue Drops", "Microburst", "warn"),
                tm("Telemetry", "10s gNMI", "ok"),
              ],
              stages: [
                st("crc", "RX_CRC > 0", "Swap Fiber/SFP", "error", "Physical"),
                st("que", "Queue TX_DROP", "Tune ECN/Buffer", "active", "Burst"),
                st("gnm", "gNMI Stream", "10s Granular", "done"),
              ],
              inspect: [
                kv("rx_crc_cause", "Dirty Fiber / Optic", true),
                kv("tx_drop_cause", "Microburst Queue"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: BFD False Flaps on Congested CPUs & Silent Gray Failures",
              explanation:
                "Running aggressive 10ms software BFD without CoPP priority causes false BGP flaps whenever CPU spikes! Conversely, a failing optic dropping 2% of packets ('Gray Failure') passes BGP keepalives while destroying app TCP throughput—alert on ANY non-zero CRC counter.",
              keyIdea: "Protect BFD with CoPP/HW-offload and trigger automated drain alerts on CRC errors to catch gray failures.",
              whatChanged: [
                "Configured automated BGP graceful drain (`graceful-shutdown`) when CRC rate > 10/min",
                "Avoided false BFD flaps by pinning BFD to 50ms+ with high CoPP priority",
              ],
              notice: "BGP `graceful-shutdown` community lowers preference before maintenance so traffic drains with ZERO dropped packets!",
              code: `# Gray-failure auto-remediation: drain degraded link gracefully before replacing!
if port.rx_crc_per_min > 10:
    apply_bgp_graceful_shutdown(port.neighbor)  # Shifts flows cleanly first!`,
              activeLines: [2, 3],
              packet: "Gray-Fail Drain",
              telemetry: [
                tm("False Flaps", "0", "ok"),
                tm("Gray Failure", "Auto-Drained", "ok"),
                tm("Drain Loss", "0 Packets", "ok"),
              ],
              stages: [
                st("gry", "2% CRC Loss", "Gray Failure!", "error", "TCP Hurt"),
                st("drn", "Graceful Drain", "Shift Traffic", "active", "0 Drops"),
                st("ok", "Swap Optic", "Clean Recovery", "done"),
              ],
              inspect: [
                kv("gray_fail_action", "BGP Graceful Drain", true),
                kv("bfd_interval_ms", "50"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};

const DEVOPS_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "devops",
  name: "DevOps, CI/CD & Platform Eng",
  tagline:
    "Trunk-based Git, CI/CD, Terraform IaC, Docker/K8s, DevSecOps, OTel/SLOs & GitOps IDPs",
  color: "acid",
  modules: [
    {
      moduleNumber: 1,
      title: "Version Control & Collaboration",
      lessons: [
        makeDevopsLesson(
          "devops-00-what-is-devops-cicd-containers",
          1,
          "What Is DevOps, CI/CD & Containers?",
          "yaml",
          `pipeline = ["1. Git Push", "2. CI Tests", "3. Build Container", "4. Deploy Live"]
for step in pipeline:
    print("Running stage ->", step)`,
          [
            {
              tag: "CONCEPT",
              title: "1. DevOps Connects Writing Code (Dev) With Running It Reliably (Ops)",
              explanation:
                "Years ago, developers tossed zip files to an operations team and prayed they worked in production. DevOps unites both: engineers automate builds, testing, deployment, and health monitoring so releases happen safely every day instead of twice a year.",
              caption: "Code Change -> Automated Checks -> Reliable Live App -> Monitoring",
              keyIdea: "DevOps replaces risky manual server logins with repeatable automated pipelines.",
              whatChanged: [
                "Replaced manual SSH file uploads with automated release steps",
                "Shared ownership from commit to production uptime metrics",
              ],
              notice: "Good DevOps makes shipping small changes boring, fast, and easy to roll back.",
              zones: [
                { id: "dev", label: "Dev Commit", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "ops", label: "Automated Pipeline", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              code: `# Manual era: SSH into server -> copy files -> hope nothing breaks
# DevOps era: every Git push triggers an automated pipeline:
stages: [lint, unit_test, build_image, deploy_canary]`,
              activeLines: [3],
              packet: "Dev + Ops Automated Loop",
              telemetry: [
                tm("Manual SSH", "Eliminated", "ok"),
                tm("Release Cadence", "Daily Safe", "ok"),
                tm("Rollback", "1-Click", "ok"),
              ],
              stages: [
                st("dev", "Code Commit", "Developer pushes PR", "done"),
                st("auto", "Automation", "Tests & builds app", "active", "DevOps"),
                st("prod", "Live Service", "Monitored 24/7", "done"),
              ],
              inspect: [
                kv("goal", "Fast, safe, repeatable shipping", true),
                kv("manual_steps", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. CI/CD: Automated Guard Dog (CI) + Automated Delivery Truck (CD)",
              explanation:
                "Continuous Integration (CI) automatically runs linters and unit tests on every pull request so broken code never merges. Continuous Delivery/Deployment (CD) takes green builds and ships them smoothly to staging and production.",
              keyIdea: "CI catches bugs before merge; CD ships verified builds without human copy-paste errors.",
              whatChanged: [
                "Blocked broken PR automatically when a unit test failed in CI",
                "Promoted passing container build straight to staging via CD",
              ],
              notice: "Never skip CI checks for 'just a one-line fix'—those are the exact fixes that take down Friday evenings.",
              code: `on: [pull_request]
jobs:
  ci_verify:
    runs-on: ubuntu-latest
    steps: [checkout, npm test, docker build]`,
              activeLines: [1, 3, 5],
              packet: "PR -> CI Green -> CD Ship",
              telemetry: [
                tm("CI Gate", "Tests Pass ✓", "ok"),
                tm("CD Deploy", "Automated", "ok"),
                tm("Broken Merges", "Blocked", "ok"),
              ],
              stages: [
                st("pr", "Open PR", "Code pushed", "done"),
                st("ci", "CI Checks", "Lint + Tests run", "active", "CI Gate"),
                st("cd", "CD Rollout", "Ships green build", "done"),
              ],
              inspect: [
                kv("ci_meaning", "Continuous Integration (Test)"),
                kv("cd_meaning", "Continuous Delivery (Ship)", true),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Containers Fix 'It Works on My Laptop!' Forever",
              explanation:
                "An app often crashes on a server because Python, Node, or OS libraries differ from your laptop. A Container (Docker) packs your code AND exact runtime dependencies into one portable sealed box that runs identically everywhere.",
              keyIdea: "Containers freeze code + runtime + libraries together so dev, CI, and prod match 100%.",
              whatChanged: [
                "Packaged FoodDash API + exact Node 20 runtime into one image",
                "Ran identical container image in local laptop, CI, and prod",
              ],
              notice: "Never put secret API keys inside a Container image—inject secrets safely at runtime via env/vaults.",
              code: `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
CMD ["node", "server.js"]`,
              activeLines: [1, 4, 6],
              packet: "Portable Container Box",
              telemetry: [
                tm("Laptop vs Prod", "100% Identical", "ok"),
                tm("Boot Time", "< 1 sec", "ok"),
                tm("Secrets in Image", "0 (Env Only)", "ok"),
              ],
              stages: [
                st("df", "Dockerfile", "Blueprint recipe", "done"),
                st("img", "Docker Image", "Sealed portable box", "active", "Same Env"),
                st("run", "Runs Anywhere", "Laptop = CI = Prod", "done"),
              ],
              inspect: [
                kv("works_on_my_machine", "Solved by containers", true),
                kv("secret_rule", "Runtime env only"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-01-gitflow-vs-trunk",
          1,
          "GitFlow vs Trunk-Based Development",
          "yaml",
          `models = [
    {"model": "GitFlow", "branches": "main, develop, release/*, feat/*", "merge_lag": "Weeks"},
    {"model": "Trunk-Based", "branches": "main + short-lived feat (<2d)", "merge_lag": "Hours"},
]
for m in models:
    print(f"{m['model']:12s} | branches={m['branches']:32s} | lag={m['merge_lag']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. GitFlow (Release Branches) vs Trunk-Based Development",
              explanation:
                "GitFlow uses long-lived `develop` and `release/*` branches—handy for versioned desktop/mobile binaries with scheduled release trains, but notorious for painful 'merge hell' in SaaS teams. Trunk-Based Development merges small PRs (<2 days) continuously straight into `main`, keeping `main` always deployable.",
              caption: "Short-Lived Branch (<2d) -> Automated CI Gates -> Main Trunk -> Feature Flag Release",
              keyIdea: "Trunk-Based Development eliminates merge conflicts and pairs with Feature Flags for safe daily shipping.",
              whatChanged: [
                "Replaced 3-week `develop` branches with 1-day feature branches off `main`",
                "Hidden unfinished UI behind a `feature_flag` until ready for users",
              ],
              notice: "Trunk-Based only works when automated CI tests run on every PR before merge!",
              zones: [
                { id: "br", label: "Short Feature Branch", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "tr", label: "Always-Green Main", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "GitFlow vs Trunk-Based",
                kind: "cheatsheet",
                rows: [
                  { label: "GitFlow", value: "develop + release/*", badge: "Scheduled" },
                  { label: "Trunk-Based", value: "main + <2d PRs", badge: "SaaS CI/CD" },
                  { label: "Feature Flags", value: "Decouple Deploy/Release", badge: "Safe Dark" },
                ],
              },
              code: `# Trunk-Based Daily Flow:
git switch main && git pull --ff-only
git switch -c feat/checkout-guard
# Merge within 24h behind a feature flag -> main stays green!`,
              activeLines: [2, 3, 4],
              packet: "Trunk-Based Flow",
              telemetry: [
                tm("Branch Age", "< 48 Hours", "ok"),
                tm("Merge Hell", "Eliminated", "ok"),
                tm("Main Status", "Always Ship", "ok"),
              ],
              stages: [
                st("feat", "Short Branch", "< 2 Days Work", "done"),
                st("ci", "PR CI Gate", "Lint + Tests", "active", "Squash Merge"),
                st("main", "Main Trunk", "Feature Flagged", "done"),
              ],
              inspect: [
                kv("branch_model", "Trunk-Based", true),
                kv("max_branch_days", "2"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Feature Flags Decouple Code Deployment From Feature Release",
              explanation:
                "With Feature Flags, engineers deploy dark unfinished code to `main` safely (`flag = false`), turn it on for internal staff first, then ramp to 5% -> 100% of users—and kill a buggy feature in 1 second with ZERO rollback redeploy!",
              keyIdea: "Deploy code continuously behind Feature Flags; control user exposure dynamically at runtime.",
              whatChanged: [
                "Shipped new billing UI behind `new_billing_v2 = false` across 4 small PRs",
                "Enabled flag for internal QA first, then ramped 10% -> 100%",
              ],
              notice: "Clean up old 100%-rolled-out feature flags within 2 sprints so dead flag `if/else` branches don't rot in your codebase!",
              code: `if feature_flags.is_enabled("new_billing_v2", user=current_user):
    return render_billing_v2(current_user)
return render_billing_v1(current_user)`,
              activeLines: [1, 2],
              packet: "Feature Flag Gate",
              telemetry: [
                tm("Kill Switch", "< 1 sec", "ok"),
                tm("PR Size", "Small Daily", "ok"),
                tm("Redeploy", "Not Needed", "ok"),
              ],
              stages: [
                st("dep", "Deploy Dark", "flag = false", "done"),
                st("qa", "Internal Beta", "staff = true", "active", "Canary"),
                st("all", "100% Live", "Cleanup Ticket", "done"),
              ],
              inspect: [
                kv("flag_state", "10% Ramp", true),
                kv("kill_switch_ms", "< 1000"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Rebase vs Merge Conflicts & Rebasing Shared `main`",
              explanation:
                "Squash-and-merge (or rebasing your OWN private branch onto `origin/main` before merging) keeps Git history crisp and bisect-ready. NEVER `git push --force` on `main` or any shared branch—use `--force-with-lease` on private PR branches only!",
              keyIdea: "Rebase private feature branches for clean linear history; never rewrite shared `main`.",
              whatChanged: [
                "Enabled Branch Protection blocking force-pushes to `main`",
                "Regenerated `package-lock.json` via `npm install` instead of hand-editing conflicts",
              ],
              notice: "Always run tests AFTER resolving any merge or rebase conflict before pushing!",
              code: `# Safe private branch sync + safe force push:
git fetch origin && git rebase origin/main
git push --force-with-lease`,
              activeLines: [2, 3],
              packet: "--force-with-lease",
              telemetry: [
                tm("Main History", "Linear Clean", "ok"),
                tm("Force on Main", "Blocked", "ok"),
                tm("Lost Commits", "0", "ok"),
              ],
              stages: [
                st("bad", "Force Push Main", "Wipes Team Work!", "error", "Forbidden"),
                st("rbs", "Private Rebase", "Clean History", "active", "With-Lease"),
                st("ok", "Squash Merge", "1 Commit / PR", "done"),
              ],
              inspect: [
                kv("main_force_push", "Blocked", true),
                kv("merge_strategy", "Squash & Merge"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-02-pr-reviews-branch-checks",
          1,
          "PR Reviews & Automated Branch Checks",
          "yaml",
          `branch_protection = {
    "require_pr": True,
    "min_approvals": 1,
    "require_codeowners": True,
    "required_checks": ["typecheck", "lint", "unit_tests"],
    "dismiss_stale_reviews": True,
}
print("Protected main branch policy:", branch_protection)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Branch Protection & CODEOWNERS Guard Critical Paths",
              explanation:
                "Branch Protection prevents direct pushes to `main`, requiring a Pull Request, green automated CI checks (`tsc`, `lint`, `tests`), and peer approval. A `CODEOWNERS` file automatically requests Security/SRE sign-off whenever PRs touch `terraform/iam/` or `auth/`!",
              keyIdea: "Combine Branch Protection with `CODEOWNERS` so risky auth/infra edits always get domain-expert review.",
              whatChanged: [
                "Blocked direct pushes to `main` even for repository admins",
                "Added `CODEOWNERS` requiring `@secops` approval on `auth/` and `iam/`",
              ],
              notice: "Enable 'Dismiss stale approvals when new commits are pushed' so nobody sneaks untested code in after getting an LGTM!",
              code: `# .github/CODEOWNERS
/terraform/iam/   @platform-security
/src/domain/auth/ @backend-leads
*                 @eng-team`,
              activeLines: [2, 3],
              packet: "CODEOWNERS Gate",
              telemetry: [
                tm("Direct Push", "Blocked", "ok"),
                tm("Stale Approve", "Auto-Dismissed", "ok"),
                tm("Domain Review", "CODEOWNERS", "ok"),
              ],
              stages: [
                st("pr", "PR Opened", "Touches iam/", "done"),
                st("co", "CODEOWNERS", "Tags @security", "active", "Required"),
                st("ci", "All Checks", "Green -> Merge", "done"),
              ],
              inspect: [
                kv("codeowners", "Active", true),
                kv("dismiss_stale", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. High-Signal PR Reviews: Correctness & Security Over Nitpicks",
              explanation:
                "Great PR authors self-review their diff first and attach test proof. Reviewers focus on correctness, null/zero edge cases, auth/IDOR checks, and N+1 loops—leaving formatting 100% to automated Prettier/ESLint CI and prefixing optional ideas with `[nit]`.",
              keyIdea: "Automate formatting in CI so human code reviews focus on architecture, edge cases, and security.",
              whatChanged: [
                "Adopted `[nit]` vs `blocking:` labels to clarify review feedback",
                "Kept PRs under ~300 lines so reviews finish in <4 hours",
              ],
              notice: "Never rubber-stamp 'LGTM' on a 900-line unread PR—ask to split pure refactors from behavior changes!",
              code: `review_focus:
  blocking: ["Auth/tenant checks?", "0/null edge cases?", "Tests added?"]
  automated_ci: ["Prettier", "ESLint", "tsc --noEmit"]
  optional: ["[nit] Minor naming suggestion"]`,
              activeLines: [2, 3],
              packet: "High-Signal Review",
              telemetry: [
                tm("PR Size", "< 300 Lines", "ok"),
                tm("Formatting", "100% Auto CI", "ok"),
                tm("Review SLA", "< 4 Hours", "ok"),
              ],
              stages: [
                st("slf", "Self-Review", "Clean Diff", "done"),
                st("rev", "Edge + Auth", "High-Signal", "active", "No Bikeshed"),
                st("ok", "Fast Merge", "Defect Free", "done"),
              ],
              inspect: [
                kv("max_pr_lines", "300", true),
                kv("style_owner", "CI Formatter"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Merge Queues & Outdated PR Race Conditions",
              explanation:
                "Two green PRs (#101 renames a helper, #102 calls the old helper) can BOTH pass CI against yesterday's `main`, yet break `main` the moment both merge! Enable a Merge Queue so CI re-tests combined changes sequentially/speculatively right before landing.",
              keyIdea: "Use Merge Queues on busy repos so two individually green PRs never break `main` when combined.",
              whatChanged: [
                "Enabled GitHub Merge Queue for `main` branch",
                "Broken `main` incidents dropped from 3/week to 0",
              ],
              notice: "Pair Merge Queues with fast (<4 min) PR checks so queues stay snappy.",
              code: `# Merge Queue guarantees PR #101 + PR #102 pass TOGETHER before hitting main!`,
              activeLines: [1],
              packet: "Merge Queue Safe",
              telemetry: [
                tm("Broken Main", "0 / Week", "ok"),
                tm("Semantic Clash", "Caught Pre-Main", "ok"),
                tm("Queue Time", "3 min", "ok"),
              ],
              stages: [
                st("bad", "PR1 + PR2 Green", "Break Together!", "error", "Merge Race"),
                st("mq", "Merge Queue", "Tests Combined", "active", "Sequential"),
                st("ok", "Main Always", "100% Green", "done"),
              ],
              inspect: [
                kv("merge_queue", "Enabled", true),
                kv("main_breakages", "0"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-03-repo-security-signed-commits",
          1,
          "Repo Security & Signed Commits",
          "yaml",
          `repo_hardening = {
    "push_protection": "Block commits containing API keys before git push completes",
    "signed_commits":  "SSH / GPG / Sigstore commit signatures verified by Git host",
    "token_scope":     "GITHUB_TOKEN defaults to contents: read (least privilege)",
}
print("Zero-trust Git Repo Hardening:", repo_hardening)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Push Protection & Secret Scanning Stop Leaks Before History",
              explanation:
                "Deleting a leaked `.env` API key in a second commit leaves it permanently inside Git history where bots scrape it in 3 seconds! Secret Scanning Push Protection blocks `git push` at the server BEFORE the secret ever enters the repo.",
              keyIdea: "Block secrets pre-commit and at `git push`—and if a key ever hits Git, treat it as compromised and rotate immediately.",
              whatChanged: [
                "Enabled Git Push Protection + pre-commit `gitleaks` hook",
                "Blocked 4 accidental test API key pushes before entering remote history",
              ],
              notice: "Never `git commit` `.env`, private `.pem` keys, or kubeconfigs—list them explicitly in `.gitignore`!",
              code: `# Pre-commit & Push Protection catches secrets before remote history:
# remote: error: GH013: Repository rule violations found (Secret detected!)`,
              activeLines: [2],
              packet: "Push Protection",
              telemetry: [
                tm("Leaked Keys", "0 in Git", "ok"),
                tm("Push Gate", "Active", "ok"),
                tm("Pre-Commit", "gitleaks", "ok"),
              ],
              stages: [
                st("dev", "git push", "Has Secret!", "error", "Detected"),
                st("gth", "Push Guard", "Rejects Push", "active", "Blocked"),
                st("ok", "Rotate & Clean", "Safe History", "done"),
              ],
              inspect: [
                kv("push_protection", "Enabled", true),
                kv("secrets_in_git", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cryptographically Signed Commits (SSH / GPG) & Verified Authors",
              explanation:
                "Anyone can set `git config user.email 'ceo@company.com'` locally and push an unsigned commit! Signing commits with your SSH/hardware key (`gpg.format = ssh`) adds a cryptographic signature verified with a green `Verified` badge.",
              keyIdea: "Require cryptographically signed commits on production branches so commit authorship cannot be spoofed.",
              whatChanged: [
                "Configured SSH commit signing (`git config gpg.format ssh`) across engineering laptops",
                "Enabled Branch Protection rule requiring verified commit signatures on `main`",
              ],
              notice: "SSH commit signing is far simpler than managing expiring GPG keyrings and works natively with hardware keys!",
              code: `# Sign every commit cleanly using your SSH key:
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true`,
              activeLines: [2, 3, 4],
              packet: "SSH Signed Commit",
              telemetry: [
                tm("Author Spoof", "Impossible", "ok"),
                tm("Signing Mode", "SSH Ed25519", "ok"),
                tm("Main Policy", "Signed Only", "ok"),
              ],
              stages: [
                st("cmt", "git commit", "Sign Ed25519", "done"),
                st("vrf", "Git Server", "Matches User Key", "active", "Verified"),
                st("mrg", "Protected Main", "Tamper-Proof", "done"),
              ],
              inspect: [
                kv("commit_signing", "SSH Ed25519", true),
                kv("require_signed_main", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: `pull_request_target` & Unpinned Third-Party Actions",
              explanation:
                "Running `pull_request_target` on untrusted fork PRs exposes repository write tokens and secrets—and referencing `@main` on a third-party GitHub Action lets an upstream compromise hijack your CI! Pin actions to full 40-char commit SHAs and set `permissions: { contents: read }`.",
              keyIdea: "Pin third-party CI Actions to immutable commit SHAs and enforce minimal read-only default `GITHUB_TOKEN` permissions.",
              whatChanged: [
                "Pinned all CI actions to exact commit SHAs (`@b4ffde65... # v4.2.2`)",
                "Set default org `GITHUB_TOKEN` permissions to `read-only`",
              ],
              notice: "Let Dependabot/Renovate open automated weekly PRs to bump SHA-pinned actions safely!",
              code: `permissions:
  contents: read  # Least-privilege default!
steps:
  - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`,
              activeLines: [2, 4],
              packet: "SHA-Pinned CI",
              telemetry: [
                tm("Token Scope", "contents:read", "ok"),
                tm("Action Pin", "Full SHA-1", "ok"),
                tm("Fork Secrets", "Isolated", "ok"),
              ],
              stages: [
                st("bad", "@main + Write", "Supply Hijack!", "error", "CI Risk"),
                st("pin", "40-Char SHA", "+ Read Token", "active", "Pinned"),
                st("ok", "Dependabot", "Auto Bump PRs", "done"),
              ],
              inspect: [
                kv("action_pinning", "Full Commit SHA", true),
                kv("default_token", "Read-Only"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "CI/CD Pipelines",
      lessons: [
        makeDevopsLesson(
          "devops-04-ci-builds-gates",
          2,
          "Continuous Integration Builds & Parallel Gates",
          "yaml",
          `jobs = {
    "typecheck": 35,
    "lint":      20,
    "unit_test": 18,
    "e2e_smoke": 110,
}
print(f"Sequential: {sum(jobs.values())}s | Parallel fan-out: {max(jobs.values())}s!")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Fast Parallel CI Fan-Out & Concurrency Cancellation",
              explanation:
                "Running typecheck, lint, unit tests, and E2E sequentially takes 12 minutes. Fanning them out in parallel (`needs: [typecheck, unit, e2e]` on deploy) + cancelling superseded PR runs (`cancel-in-progress: true`) slashes feedback to ~2 minutes.",
              caption: "PR Push -> Cancel Stale Run -> Parallel Fan-Out (Lint / Type / Test / DB) -> Deploy Gate",
              keyIdea: "Fan out independent CI checks in parallel and auto-cancel stale runs on new commits.",
              whatChanged: [
                "Split 12m serial CI pipeline into 4 parallel jobs finishing in 110s",
                "Added `concurrency` cancellation so rapid follow-up pushes don't queue runners",
              ],
              notice: "Keep required PR checks fast (<3–5 min) and flake-free so engineers never bypass gates!",
              zones: [
                { id: "fan", label: "Parallel PR Gates", fromIdx: 0, toIdx: 2, tone: "sky" },
                { id: "dep", label: "Gated Release", fromIdx: 3, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "CI Pipeline Speed & Integrity",
                kind: "bars",
                rows: [
                  { label: "Serial CI", value: "12m 00s", pct: 95, badge: "Slow" },
                  { label: "Parallel + Cache", value: "1m 50s", pct: 20, badge: "6.5x Faster" },
                  { label: "Flake Tolerance", value: "0% (|| true banned)", pct: 100, badge: "Strict" },
                ],
              },
              code: `concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: \${{ github.ref != 'refs/heads/main' }}
jobs:
  typecheck: { runs-on: ubuntu-latest, steps: [...] }
  unit_test: { runs-on: ubuntu-latest, steps: [...] }
  deploy:    { needs: [typecheck, unit_test], if: github.ref == 'refs/heads/main' }`,
              activeLines: [2, 3, 7],
              packet: "Parallel CI Fan-Out",
              telemetry: [
                tm("Wall Time", "1m 50s", "ok"),
                tm("Stale Runs", "Auto-Cancelled", "ok"),
                tm("Broken Main", "Blocked", "ok"),
              ],
              stages: [
                st("tsc", "tsc --noEmit", "35s Green", "done"),
                st("unt", "Unit + Real DB", "18s Green", "done"),
                st("e2e", "E2E Smoke", "110s Green", "done"),
                st("dep", "Deploy Gate", "Unlocked", "active", "All Pass"),
              ],
              inspect: [
                kv("wall_clock_sec", "110", true),
                kv("cancel_stale", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Ephemeral Service Containers (Real Postgres) & Matrix Tests",
              explanation:
                "Mocking SQL hides real migration and constraint bugs! Spin up ephemeral `services: postgres:16-alpine` right inside CI runners for real database integration tests, and use `strategy.matrix` to test Node 20 & 22 (or Python 3.11 & 3.12) together.",
              keyIdea: "Run real database service containers in CI so migrations and SQL constraints are tested identically to prod.",
              whatChanged: [
                "Wired Postgres 16 health-checked service container in test job",
                "Verified migrations + integration tests across Python 3.11 and 3.12 matrix",
              ],
              notice: "Always pass `--health-cmd pg_isready` so test steps wait cleanly until the CI Postgres container is accepting connections!",
              code: `services:
  postgres:
    image: postgres:16-alpine
    env: { POSTGRES_PASSWORD: test }
    options: --health-cmd pg_isready --health-interval 5s`,
              activeLines: [2, 3, 5],
              packet: "Real CI Postgres",
              telemetry: [
                tm("Test DB", "Real PG 16", "ok"),
                tm("Matrix", "Py 3.11 & 3.12", "ok"),
                tm("Isolation", "Clean Per Run", "ok"),
              ],
              stages: [
                st("pg", "Postgres 16", "pg_isready OK", "done"),
                st("mig", "Migrations", "Schema Applied", "active", "Real SQL"),
                st("mtx", "Matrix Tests", "2 / 2 Green", "done"),
              ],
              inspect: [
                kv("ci_postgres", "16-alpine", true),
                kv("mocked_sql", "False"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Silencing Failures With `|| true` & Flaky Retries",
              explanation:
                "Masking failing tests with `|| true` or `continue-on-error: true` lets broken code merge onto `main`! Fix or quarantine genuinely flaky tests with an owner ticket instead of teaching developers to ignore red CI.",
              keyIdea: "Keep CI gates strictly fail-closed; quarantine and fix flaky tests immediately so teams trust every red X.",
              whatChanged: [
                "Removed `|| true` and `continue-on-error` from all required CI checks",
                "Enabled dependency caching (`npm ci` / `pip`) cutting install time 80%",
              ],
              notice: "Use `--bail=1` or fast-fail flags on unit suites so broken builds alert engineers in seconds.",
              code: `# NEVER mask failures with || true or continue-on-error!
- run: npx tsc --noEmit
- run: npx vitest run --bail=1`,
              activeLines: [2, 3],
              packet: "Strict Exit Codes",
              telemetry: [
                tm("Fail-Open", "Banned", "ok"),
                tm("Dep Cache", "80% Faster", "ok"),
                tm("Gate Trust", "100%", "ok"),
              ],
              stages: [
                st("bad", "|| true Mask", "Ships Bugs!", "error", "Silent Fail"),
                st("str", "Strict Exit 1", "Blocks Merge", "active", "Fail Closed"),
                st("ok", "Clean Green", "Trusted Gate", "done"),
              ],
              inspect: [
                kv("continue_on_error", "False", true),
                kv("bail_fast", "Enabled"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-05-artifact-registries-promotion",
          2,
          "Artifact Registries & Digest Promotion",
          "yaml",
          `artifact = {
    "build_once": "registry.internal/api@sha256:4b825dc642cb...",
    "environments": ["dev -> staging -> production (SAME exact bytes!)"],
    "latest_tag_allowed": False,
}
print("Immutable Build-Once Promotion:", artifact)`,
          [
            {
              tag: "WATCH OUT",
              title: "1. Why Mutable `:latest` Tags Cause Production Drift",
              explanation:
                "Deploying `:latest` means Node 1 and Node 2 can pull DIFFERENT code under the exact same tag—and rolling back `:latest` is impossible! Tag every image immutably with the Git SHA and deploy by cryptographic `@sha256:...` digest.",
              keyIdea: "Never deploy `:latest`—pin deployments by immutable Git SHA and `@sha256:` content digest.",
              whatChanged: [
                "Configured container registry with Tag Immutability enabled",
                "Pinned Kubernetes manifests to exact `@sha256:4b825dc...` digests",
              ],
              notice: "Immutable tags guarantee that every replica across every region runs bit-for-bit identical bytes.",
              code: `# BAD:  image: registry.internal/api:latest  (mutable & ambiguous!)
# GOOD: immutable SHA tag + cryptographic digest pin
image: registry.internal/api:sha-9f3a2c1@sha256:4b825dc642cb`,
              activeLines: [3],
              packet: "Immutable SHA Pin",
              telemetry: [
                tm("Tag Policy", "Immutable", "ok"),
                tm("Node Drift", "0%", "ok"),
                tm("Rollback", "Exact Digest", "ok"),
              ],
              stages: [
                st("bad", ":latest Tag", "Nodes Diverge!", "error", "Mutable"),
                st("sha", "sha-9f3a2c1", "Pinned Digest", "active", "Bit-Exact"),
                st("ok", "All Prod Pods", "Identical", "done"),
              ],
              inspect: [
                kv("image_digest", "sha256:4b825dc...", true),
                kv("mutable_latest", "Banned"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Build Once in CI, Promote Same Digest Staging -> Prod",
              explanation:
                "Never run `npm run build` twice (once for Staging, again for Prod)—a subtle transitive dependency update could make Prod differ from what QA tested! Build ONE artifact, pass Staging tests, and promote that exact digest to Production.",
              keyIdea: "Build once, configure via runtime environment, and promote the exact verified artifact digest across stages.",
              whatChanged: [
                "Built single Docker digest in CI build job",
                "Promoted verified digest from Staging -> Production with zero rebuild",
              ],
              notice: "Keep config (`API_URL`, DB hosts) externalized at runtime—never bake environment URLs into frontend/backend bundles at build time if you promote artifacts!",
              code: `- name: Build & Push Once
  uses: docker/build-push-action@v6
  with:
    push: true
    tags: registry.internal/web:sha-\${{ github.sha }}`,
              activeLines: [4, 5],
              packet: "Build-Once Promote",
              telemetry: [
                tm("Builds / PR", "1 Artifact", "ok"),
                tm("Stg == Prod", "Byte-Identical", "ok"),
                tm("Deploy Speed", "Fast Pull", "ok"),
              ],
              stages: [
                st("ci", "Build Once", "sha-9f3a", "done"),
                st("stg", "Staging QA", "Passed Digest", "active", "Verified"),
                st("prd", "Prod Promote", "Same Bytes", "done"),
              ],
              inspect: [
                kv("rebuilt_for_prod", "False", true),
                kv("promoted_digest", "sha256:4b825dc..."),
              ],
            },
            {
              tag: "STATE",
              title: "3. Registry Retention Policies & Multi-Region Geo-Replication",
              explanation:
                "Pushing 50 PR builds a day fills terabytes of registry storage fast! Set lifecycle rules keeping tagged Prod/Staging releases forever while expiring untagged PR cache layers after 14 days—and replicate Prod images across regions so regional failovers pull locally.",
              keyIdea: "Automate registry garbage collection for PR builds while protecting active Production digests from deletion.",
              whatChanged: [
                "Kept last 30 Prod releases permanently; expired PR previews after 14 days",
                "Enabled geo-replication of Prod registry to secondary DR region",
              ],
              notice: "Never delete an image tag currently running in a live Deployment—a Pod scale-out or node replacement needs to re-pull it!",
              code: `registry_retention:
  prod_releases:  keep_last_30_plus_active
  pr_previews:    expire_after_14_days
  geo_replicate:  [us-east, us-west]`,
              activeLines: [2, 3, 4],
              packet: "Clean + Geo-Sync",
              telemetry: [
                tm("Storage Cost", "-65% Pruned", "ok"),
                tm("Active Guard", "Never Deleted", "ok"),
                tm("DR Pull", "Local Region", "ok"),
              ],
              stages: [
                st("pr", "PR Builds", "Expire 14d", "done"),
                st("prd", "Prod Digests", "Protected", "active", "Geo-Synced"),
                st("dr", "DR Region", "Fast Pull", "done"),
              ],
              inspect: [
                kv("pr_ttl_days", "14", true),
                kv("prod_protection", "Never Delete Active"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-06-deployment-strategies-overview",
          2,
          "Deployment Strategies Overview",
          "yaml",
          `strategies = [
    {"name": "Recreate", "downtime": "Minutes", "extra_cap": "0%", "risk": "High"},
    {"name": "Rolling",  "downtime": "0 sec",   "extra_cap": "10-25%", "risk": "Medium (Mixed v1+v2)"},
    {"name": "Shadow",   "downtime": "0 sec",   "extra_cap": "100%", "risk": "Near Zero (Dark Mirror)"},
]
for s in strategies:
    print(f"{s['name']:10s} | down={s['downtime']:8s} | extra={s['extra_cap']:8s} | {s['risk']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Recreate vs Rolling Update (`maxUnavailable: 0`)",
              explanation:
                "Recreate stops all v1 pods before booting v2 (causes downtime—good only for dev or exclusive hardware). Rolling Update (`maxUnavailable: 0, maxSurge: 1`) boots new v2 pods, waits for `/readyz` 200 OK, and drains old v1 pods incrementally with zero downtime and minimal extra cost.",
              caption: "Recreate (Downtime) vs Rolling (0-Downtime Incremental) vs Shadow (Dark Traffic Mirror)",
              keyIdea: "Use Rolling Updates as your workhorse default with `maxUnavailable: 0` and strict readiness probes.",
              whatChanged: [
                "Configured `maxUnavailable: 0, maxSurge: 1` on Kubernetes Deployment",
                "Maintained 100% serving capacity throughout every deploy",
              ],
              notice: "During a Rolling Update, v1 and v2 serve live traffic simultaneously—never make breaking DB schema drops in the same deploy!",
              zones: [
                { id: "rol", label: "Rolling Replacement", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "shd", label: "Shadow Mirror", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Deployment Strategies Matrix",
                kind: "cheatsheet",
                rows: [
                  { label: "Recreate", value: "Kill v1 -> Start v2", badge: "Downtime" },
                  { label: "Rolling", value: "Swap 1-by-1 Ready", badge: "0-Downtime" },
                  { label: "Shadow / Dark", value: "Mirror Copy -> Discard", badge: "0 User Risk" },
                ],
              },
              code: `strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 0
    maxSurge: 1`,
              activeLines: [2, 4, 5],
              packet: "Rolling Update",
              telemetry: [
                tm("Downtime", "0 sec", "ok"),
                tm("Capacity Min", "100%", "ok"),
                tm("Extra Cost", "1 Pod Surge", "ok"),
              ],
              stages: [
                st("up", "New v2 Pod", "Ready 200 OK", "done"),
                st("swp", "LB Shift", "Drain Old v1", "active", "100% Cap"),
                st("shd", "Shadow Twin", "Dark Compare", "done"),
              ],
              inspect: [
                kv("max_unavailable", "0", true),
                kv("max_surge", "1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Shadow (Traffic Mirroring) Tests v2 With Real Load & 0 Risk",
              explanation:
                "Rewriting a high-risk Pricing Engine? Shadow/Mirroring sends live user requests to v1 (whose response goes to the user) AND asynchronously forks a fire-and-forget copy to v2—comparing latency, errors, and output diffs against real traffic with ZERO impact on real users!",
              keyIdea: "Shadow deployments validate performance and accuracy on real production traffic before a single user relies on v2.",
              whatChanged: [
                "Mirrored 10% of live read traffic asynchronously to `pricing-v2`",
                "Fixed 2 edge-case rounding diffs found in shadow logs before cutover",
              ],
              notice: "Only shadow read-only endpoints—or mock/disable side-effects (emails, payment charges) in the shadow environment!",
              code: `# Service Mesh / Gateway traffic mirror:
mirror:
  destination: pricing-v2
  percentage:  10  # Asynchronous copy; response discarded safely!`,
              activeLines: [2, 3, 4],
              packet: "Dark Shadow 10%",
              telemetry: [
                tm("User Risk", "0%", "ok"),
                tm("Real Traffic", "10% Mirrored", "ok"),
                tm("Bugs Caught", "2 Pre-Launch", "ok"),
              ],
              stages: [
                st("gw", "Edge Proxy", "Serves v1 Live", "done"),
                st("mir", "Async Fork", "10% -> v2", "active", "Zero Risk"),
                st("dif", "Diff Audit", "Compare Results", "done"),
              ],
              inspect: [
                kv("shadow_pct", "10%", true),
                kv("side_effects", "Disabled on v2"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Expand-Contract DB Migrations During Zero-Downtime",
              explanation:
                "In Rolling, Blue-Green, or Canary deploys, v1 and v2 run at the SAME time against the SAME database! Renaming or dropping a column used by v1 crashes half your fleet immediately. Always use Expand -> Migrate -> Contract across separate releases.",
              keyIdea: "Never drop or rename live DB columns in the same release as code changes—use 3-phase Expand-Contract.",
              whatChanged: [
                "Phase 1: Added new nullable column (v1 and v2 both happy)",
                "Phase 2: Deployed v2 writing both; Phase 3: Dropped old column next week",
              ],
              notice: "Pair Expand-Contract with `preStop: sleep 5` + `/readyz` probes so container rollouts never drop in-flight requests.",
              code: `# Expand-Contract Zero-Downtime DB Migration:
# Release 1: ADD COLUMN new_name (nullable)
# Release 2: Code writes BOTH, reads new_name || old_name
# Release 3: DROP COLUMN old_name (only after v1 100% gone!)`,
              activeLines: [2, 3, 4],
              packet: "Expand-Contract",
              telemetry: [
                tm("v1 + v2 Safe", "100%", "ok"),
                tm("Rollback Safe", "Yes", "ok"),
                tm("502 Drops", "0", "ok"),
              ],
              stages: [
                st("p1", "Expand Col", "v1 + v2 Happy", "done"),
                st("p2", "Dual Write", "Zero Errors", "active", "Compat"),
                st("p3", "Drop Old", "Release #3", "done"),
              ],
              inspect: [
                kv("migration_mode", "Expand-Contract", true),
                kv("v1_compatible", "True"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-07-blue-green-vs-canary",
          2,
          "Blue-Green vs Canary Rollouts",
          "yaml",
          `rollout = [
    {"step": 1, "canary_pct": 5,   "wait_min": 3, "check": "5xx < 0.5% and p95 < 300ms"},
    {"step": 2, "canary_pct": 25,  "wait_min": 5, "check": "5xx < 0.5% and p95 < 300ms"},
    {"step": 3, "canary_pct": 100, "wait_min": 0, "check": "Promoted!"},
]
for r in rollout:
    print(f"Step {r['step']}: {r['canary_pct']:3d}% -> {r['check']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Blue-Green: Instant 100% Cutover Between Identical Twins",
              explanation:
                "Blue-Green keeps two full production environments: Blue serves 100% live users while you deploy and smoke-test Green offline. Flipping the Load Balancer shifts 100% to Green in <1 second—and keeping Blue warm makes emergency rollback instant!",
              caption: "Blue-Green (Instant 100% Switch · 2x Capacity) vs Canary (5%->25%->100% · Metric Gated)",
              keyIdea: "Blue-Green optimizes for instant all-at-once cutover and instant rollback, at the cost of temporary 2x capacity.",
              whatChanged: [
                "Deployed & smoke-tested v2 cleanly in idle Green environment",
                "Switched LB target group from Blue -> Green in 0.5 seconds",
              ],
              notice: "Keep Blue alive for 30–60 minutes after cutover for instant rollback, then scale Blue down to save cost!",
              zones: [
                { id: "bg", label: "Blue-Green Twin", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "cn", label: "Progressive Canary", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Blue-Green vs Canary",
                kind: "cheatsheet",
                rows: [
                  { label: "Blue-Green", value: "0% -> 100% Switch", badge: "2x Temp Cost" },
                  { label: "Canary", value: "5% -> 25% -> 100%", badge: "5% Blast Cap" },
                  { label: "Auto-Abort", value: "PromQL 5xx / p95", badge: "11s Rollback" },
                ],
              },
              code: `# Blue-Green Cutover: test Green completely, then flip LB 100%
blue_weight:  0    # Kept warm 30m for instant rollback
green_weight: 100`,
              activeLines: [2, 3],
              packet: "Blue -> Green Flip",
              telemetry: [
                tm("Switch Speed", "< 1 sec", "ok"),
                tm("Rollback", "Instant Flip", "ok"),
                tm("Peak Infra", "2x Temp", "warn"),
              ],
              stages: [
                st("blu", "Blue v1", "Warm Standby", "done"),
                st("grn", "Green v2", "100% Live", "active", "Atomic Swap"),
                st("cn", "Canary Option", "Progressive %", "done"),
              ],
              inspect: [
                kv("blue_green_rto", "< 1s", true),
                kv("standby_keep_min", "30"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Canary Rollouts: Progressive Blast-Radius Containment",
              explanation:
                "If a subtle memory leak or regional bug hits only real user traffic, a Blue-Green switch impacts 100% of users! Canary sends 5% -> 25% -> 100% to v2 while Argo Rollouts / Flagger watches real Prometheus 5xx and p95 metrics—automatically aborting in 15 seconds if errors spike.",
              keyIdea: "Canary caps bad-release blast radius to 5% and automates rollback via live SLO metrics.",
              whatChanged: [
                "Stepped v2 traffic 5% (3m) -> 25% (5m) -> 100% gated by PromQL analysis",
                "Auto-aborted canary within 18 seconds when v2 error rate hit 1.8%",
              ],
              notice: "For low-traffic services (<10 RPS), 5% canary traffic may be too tiny for statistical significance—pair with synthetic smoke probes!",
              code: `strategy:
  canary:
    steps:
      - setWeight: 5
      - pause: { duration: 3m }
      - analysis: { templates: [{ templateName: check-5xx-and-p95 }] }
      - setWeight: 25`,
              activeLines: [4, 5, 6, 7],
              packet: "5%->25% Canary",
              telemetry: [
                tm("Blast Cap", "5% Max", "ok"),
                tm("Auto-Abort", "PromQL Gate", "ok"),
                tm("v2 5xx", "0.0%", "ok"),
              ],
              stages: [
                st("c5", "5% Canary", "3m Clean", "done"),
                st("anl", "PromQL Gate", "5xx < 0.5%", "active", "Auto-Check"),
                st("c25", "25% -> 100%", "Promoted", "done"),
              ],
              inspect: [
                kv("canary_steps", "5% -> 25% -> 100%", true),
                kv("metric_gate", "PromQL 5xx + p95"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Sticky Sessions Breaking Canary Splits & Slow Rollbacks",
              explanation:
                "Using sticky cookies pins users to v1 so v2 never gets 25% real load—or traps 5% of unhappy users on broken v2 even after you notice! Always configure automated rollback triggers (`kubectl rollout undo` / Argo abort) to restore v1 FIRST, then debug calmly.",
              keyIdea: "Roll back to known-good v1 immediately on smoke/SLO failure; never 'fix forward' during an active P0 outage.",
              whatChanged: [
                "Wired post-deploy smoke test + PromQL alarm to trigger instant `rollout undo`",
                "Measured full automated production rollback in 11 seconds",
              ],
              notice: "Disable sticky load-balancer cookies on stateless APIs so canary percentages reflect true uniform traffic.",
              code: `if ! curl -fsS https://api.example.com/readyz; then
  kubectl rollout undo deployment/orders-api  # Restores v1 in 11s!
  exit 1
fi`,
              activeLines: [1, 2],
              packet: "11s Auto-Rollback",
              telemetry: [
                tm("Rollback MTTR", "11 sec", "ok"),
                tm("Sticky Cookie", "Disabled API", "ok"),
                tm("Fix Policy", "Rollback First", "ok"),
              ],
              stages: [
                st("bad", "Smoke 500", "v2 Broken!", "error", "Aborted"),
                st("und", "rollout undo", "Reverts to v1", "active", "11s MTTR"),
                st("ok", "Site Healthy", "200 Restored", "done"),
              ],
              inspect: [
                kv("rollback_sec", "11", true),
                kv("sticky_sessions", "Off for Stateless"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Infrastructure as Code",
      lessons: [
        makeDevopsLesson(
          "devops-08-declarative-terraform-iac",
          3,
          "Declarative Terraform IaC",
          "yaml",
          `desired = {"replicas": 3, "db_backup_days": 14}
actual  = {"replicas": 1, "db_backup_days": 7}
plan = {k: (actual[k], desired[k]) for k in desired if actual[k] != desired[k]}
print("terraform plan diff (actual -> desired):", plan)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Declarative Infrastructure vs Imperative ClickOps",
              explanation:
                "Clicking buttons in a cloud console creates undocumented snowflake servers nobody can reproduce in Staging or Disaster Recovery. Declarative Terraform HCL describes WHAT the final state should be (`replicas = 3`, `encrypted = true`) in Git-reviewed PRs—and Terraform computes the diff!",
              caption: "Git HCL Spec -> terraform plan (Diff Preview) -> Peer PR Review -> terraform apply",
              keyIdea: "Declarative IaC describes desired end-state in Git so Staging and Production stay identical and reviewable.",
              whatChanged: [
                "Replaced manual console provisioning with versioned Terraform modules",
                "Replicated identical Staging & Prod VPC + DB topologies from 1 module",
              ],
              notice: "Dry-run `terraform plan` on every PR and post the plan diff directly as a PR comment for reviewers!",
              zones: [
                { id: "git", label: "Git HCL Source", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "pln", label: "Plan & Apply", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Terraform Core Workflow",
                kind: "cheatsheet",
                rows: [
                  { label: "terraform init", value: "Download Providers/State", badge: "Setup" },
                  { label: "terraform plan", value: "Preview + / ~ / - Diff", badge: "PR Review" },
                  { label: "terraform apply", value: "Converge Cloud State", badge: "Main CI" },
                ],
              },
              code: `resource "cloud_sql_instance" "orders" {
  name                    = "orders-\${var.env}"
  engine                  = "postgres-16"
  backup_retention_days   = 14
  deletion_protection     = true
}`,
              activeLines: [1, 4, 5],
              packet: "Declarative HCL",
              telemetry: [
                tm("Env Parity", "Stg == Prod", "ok"),
                tm("PR Review", "Plan Diff", "ok"),
                tm("DR Rebuild", "1 Command", "ok"),
              ],
              stages: [
                st("hcl", "main.tf in Git", "Desired State", "done"),
                st("pln", "terraform plan", "0 to destroy", "active", "PR Comment"),
                st("app", "Apply in CI", "Converged", "done"),
              ],
              inspect: [
                kv("iac_style", "Declarative HCL", true),
                kv("deletion_protect", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Reusable Modules & Inspecting `plan` Before `apply`",
              explanation:
                "Don't copy-paste 300 lines of VPC/DB HCL across 12 services—wrap hardened defaults (encryption, tags, private subnets) into versioned Terraform Modules. Always inspect `terraform plan` output for red `-/+ forces replacement` lines before applying!",
              keyIdea: "Bake security & tagging defaults into reusable Terraform modules and always verify `0 to destroy` on stateful plans.",
              whatChanged: [
                "Created shared `modules/managed-postgres` enforcing KMS encryption & PITR",
                "Caught accidental DB replacement (`-/+`) during PR `plan` before touching Prod",
              ],
              notice: "Pin provider and module versions (`~> 5.0`) so an upstream release never unexpectedly alters a production plan!",
              code: `module "orders_db" {
  source  = "./modules/managed-postgres"
  env     = "prod"
  size    = "4vcpu_16gb"  # Inherits encryption + 30d PITR automatically!
}`,
              activeLines: [1, 2, 4],
              packet: "Hardened Module",
              telemetry: [
                tm("Defaults", "Encrypted+Tag", "ok"),
                tm("Plan Check", "0 Destroy", "ok"),
                tm("Versions", "Pinned", "ok"),
              ],
              stages: [
                st("mod", "Module v1.4", "Hardened Specs", "done"),
                st("chk", "Plan Output", "1 add, 0 dest", "active", "Verified"),
                st("ok", "Safe Apply", "Provisioned", "done"),
              ],
              inspect: [
                kv("plan_destroy", "0", true),
                kv("module_pinned", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Running `terraform apply` From Laptops & Missing `prevent_destroy`",
              explanation:
                "Applying Terraform from a developer's laptop bypasses peer review and mixes local env vars. Run `apply` strictly from CI after PR approval, and attach `lifecycle { prevent_destroy = true }` to production databases and buckets!",
              keyIdea: "Restrict `terraform apply` to CI pipelines on `main` and guard stateful resources with `prevent_destroy`.",
              whatChanged: [
                "Moved all production `terraform apply` runs into OIDC-authenticated CI",
                "Added `lifecycle { prevent_destroy = true }` on Prod SQL and Object buckets",
              ],
              notice: "Also run `tflint` + `checkov` / `tfsec` in PR CI to catch unencrypted buckets or `0.0.0.0/0` security groups before merge!",
              code: `lifecycle {
  prevent_destroy = true  # Blocks accidental terraform destroy on Prod DB!
}`,
              activeLines: [2],
              packet: "Destroy Guard",
              telemetry: [
                tm("Laptop Apply", "Blocked", "ok"),
                tm("Prod DB Guard", "prevent_destroy", "ok"),
                tm("IaC Security", "Checkov CI", "ok"),
              ],
              stages: [
                st("bad", "Accidental Del", "prevent_destroy", "error", "Blocked!"),
                st("ci", "OIDC CI Runner", "PR Approved", "active", "Only Writer"),
                st("ok", "Prod Safe", "Zero Surprise", "done"),
              ],
              inspect: [
                kv("apply_source", "Main CI Only", true),
                kv("prevent_destroy", "True"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-09-state-files-drift-backends",
          3,
          "State Files, Drift & Remote Backends",
          "yaml",
          `state_lock = {"holder": "ci-run-881", "locked": True}
def try_apply(runner_id):
    if state_lock["locked"]:
        return f"BLOCKED {runner_id}: State locked by {state_lock['holder']}!"
    return "ACQUIRED_LOCK"

print(try_apply("dev-laptop-2"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. What `.tfstate` Tracks & Why It Contains Secrets",
              explanation:
                "Terraform maps your HCL resources (`aws_db.orders`) to real cloud IDs (`db-9f3a...`) inside a `.tfstate` JSON file. Crucial catch: `.tfstate` stores generated passwords and connection strings in PLAINTEXT JSON—so it MUST NEVER be committed to Git!",
              keyIdea: "`.tfstate` is Terraform's memory map of live resources and contains sensitive secrets—encrypt it remotely, never commit to Git.",
              whatChanged: [
                "Added `*.tfstate*` to `.gitignore` and enabled remote encrypted backend",
                "Restricted state bucket read permissions strictly to IaC CI role",
              ],
              notice: "Avoid generating DB passwords inside Terraform resources if possible—let Managed Secrets Vault generate & rotate them!",
              code: `terraform {
  backend "remote_object" {
    bucket  = "org-prod-tfstate-locked"
    key     = "orders/prod.tfstate"
    encrypt = true  # KMS encrypted at rest; versioning enabled!
  }
}`,
              activeLines: [2, 3, 5],
              packet: "Encrypted Remote",
              telemetry: [
                tm("In Git", "0 State Files", "ok"),
                tm("Encryption", "KMS Encrypted", "ok"),
                tm("Versioning", "Enabled", "ok"),
              ],
              stages: [
                st("git", ".gitignore", "Blocks .tfstate", "done"),
                st("rem", "Remote Bucket", "KMS + Versioned", "active", "Encrypted"),
                st("iam", "Strict ACL", "CI Role Only", "done"),
              ],
              inspect: [
                kv("state_in_git", "Never", true),
                kv("state_encrypted", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. State Locking & Blast-Radius Splitting (Per-Env / Per-Layer)",
              explanation:
                "If two CI runs execute `terraform apply` on the same state simultaneously, they corrupt the cloud state! Remote Backends acquire a distributed State Lock first. Also split giant monolith states into small layers (`01-network`, `02-data`, `03-apps`) so a typo in an app tag never touches core VPC networking.",
              keyIdea: "Enable remote state locking and split Terraform state by environment and volatility tier.",
              whatChanged: [
                "Enabled native state locking (`use_lockfile = true` / lock table)",
                "Split 800-resource monolith state into Network, Data, and App states",
              ],
              notice: "Smaller state files also make `terraform plan` 10x faster on every PR!",
              code: `# Split state blast radius by layer & environment:
infra/
  01-vpc-network/   (changes quarterly)
  02-databases/     (changes monthly)
  03-app-services/  (changes daily)`,
              activeLines: [2, 3, 4],
              packet: "Locked + Split State",
              telemetry: [
                tm("Concurrency", "Lock Protected", "ok"),
                tm("Plan Speed", "10x Faster", "ok"),
                tm("Blast Radius", "Layered", "ok"),
              ],
              stages: [
                st("lck", "Acquire Lock", "Blocks 2nd Run", "done"),
                st("splt", "3 State Layers", "Net / DB / App", "active", "Isolated"),
                st("rel", "Release Lock", "Clean State", "done"),
              ],
              inspect: [
                kv("state_locking", "Enabled", true),
                kv("state_layers", "Network, DB, App"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Console ClickOps Drift & `terraform import` / `moved`",
              explanation:
                "When someone manually edits a Firewall rule in the cloud web console during a 3 AM outage, live cloud state drifts from Git! Scheduled nightly `terraform plan` drift detection catches manual changes—and `moved {}` blocks let you refactor HCL names without destroying resources!",
              keyIdea: "Run nightly drift detection (`plan -detailed-exitcode`) and use `moved {}` blocks when refactoring HCL.",
              whatChanged: [
                "Scheduled nightly drift-check workflow alerting on exit code `2` (drift found)",
                "Used `moved {}` block to rename module cleanly with zero resource recreation",
              ],
              notice: "Never edit `.tfstate` JSON by hand—use `terraform state mv` / `moved {}` or `import {}` blocks!",
              code: `# Refactor resource names safely WITHOUT destroying live infra:
moved {
  from = cloud_bucket.legacy_name
  to   = cloud_bucket.orders_archive
}`,
              activeLines: [2, 3, 4],
              packet: "Drift + moved{}",
              telemetry: [
                tm("Drift Check", "Nightly Auto", "ok"),
                tm("Refactor Loss", "0 Recreates", "ok"),
                tm("Hand Edit", "Never", "ok"),
              ],
              stages: [
                st("drf", "Console Click", "Nightly Drift!", "error", "Exit Code 2"),
                st("mvd", "moved {} Block", "Zero Destroy", "active", "Safe Refact"),
                st("ok", "Git == Cloud", "100% Synced", "done"),
              ],
              inspect: [
                kv("drift_monitor", "Nightly Exit 2", true),
                kv("safe_refactor", "moved {} block"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-10-config-mgmt-idempotency",
          3,
          "Configuration Management & Idempotency",
          "yaml",
          `server_pkgs = {"nginx": "1.26", "curl": "8.5"}
def ensure_package(pkg, ver):
    if server_pkgs.get(pkg) == ver:
        return "OK (0 changes - Idempotent!)"
    server_pkgs[pkg] = ver
    return f"CHANGED -> installed {pkg}={ver}"

print("Run 1:", ensure_package("jq", "1.7"))
print("Run 2:", ensure_package("jq", "1.7"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Idempotent Desired-State Config vs Brittle Bash Scripts",
              explanation:
                "Running `echo 'export PORT=8080' >> /etc/profile` twice duplicates lines and breaks servers! Configuration Management tools (Ansible, cloud-init, Chef) check current state first and apply changes ONLY if needed—so running a playbook 1 time or 100 times yields the exact same clean state.",
              keyIdea: "Idempotency means converging safely to desired state no matter how many times automation re-runs.",
              whatChanged: [
                "Replaced imperative `bash` append scripts with declarative Ansible tasks",
                "Re-running playbook against healthy hosts reported `changed=0`",
              ],
              notice: "When using `shell`/`command` escape hatches in Ansible, add `creates:` or `changed_when:` so idempotency stays accurate!",
              code: `# Idempotent Ansible task: converges cleanly whether run 1x or 50x
- name: Ensure nginx config matches template
  ansible.builtin.template:
    src: nginx.conf.j2
    dest: /etc/nginx/nginx.conf
  notify: Reload nginx`,
              activeLines: [2, 3, 6],
              packet: "Idempotent Converge",
              telemetry: [
                tm("Re-Run Safety", "100% Safe", "ok"),
                tm("2nd Run Diff", "changed=0", "ok"),
                tm("Handler", "Notify Reload", "ok"),
              ],
              stages: [
                st("chk", "Check State", "Compare Checksum", "done"),
                st("cnf", "Apply If Diff", "Write Template", "active", "Idempotent"),
                st("rel", "Notify Reload", "Only On Change", "done"),
              ],
              inspect: [
                kv("idempotent", "True", true),
                kv("second_run_changes", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Golden Immutable Images (Packer) vs Mutable SSH Patching",
              explanation:
                "Over months of live SSH `apt upgrade` runs, Server A and Server B drift apart ('Snowflake Servers'). Modern teams bake hardened Golden VM/Container images in CI (via Packer/Docker), test them, and replace old nodes via rolling replacement—zero configuration drift!",
              keyIdea: "Bake configuration into immutable images at build time instead of mutating live production servers.",
              whatChanged: [
                "Moved OS hardening & agent setup into automated Packer build pipeline",
                "Replaced live in-place VM patching with rolling Golden Image replacement",
              ],
              notice: "Immutable nodes don't even need inbound SSH port 22 open!",
              code: `# Immutable Infrastructure Pipeline:
# Git Config -> Packer / Docker Build -> CIS Scan -> Golden Image -> Rolling Replace`,
              activeLines: [2],
              packet: "Immutable Image",
              telemetry: [
                tm("Server Drift", "0% (Immutable)", "ok"),
                tm("Port 22 SSH", "Closed", "ok"),
                tm("Rollback", "Previous Image", "ok"),
              ],
              stages: [
                st("pkr", "Packer Build", "Harden + Agents", "done"),
                st("scn", "CIS / CVE Scan", "Verified Clean", "active", "Golden Img"),
                st("rpl", "Rolling Swap", "Zero Drift", "done"),
              ],
              inspect: [
                kv("server_model", "Immutable Golden", true),
                kv("ssh_patching", "Replaced"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Configuration Drift & Secrets in Playbook Logs",
              explanation:
                "Leaving `no_log: true` off an Ansible task that writes a database password prints the secret straight into CI logs! Always mask sensitive tasks with `no_log: true` and fetch secrets dynamically from Secrets Vault.",
              keyIdea: "Mask sensitive config tasks (`no_log: true`), pull secrets from Vault at runtime, and run `--check` dry-runs first.",
              whatChanged: [
                "Added `no_log: true` on all tasks handling TLS private keys or DB tokens",
                "Ran `--check --diff` dry-run in PR CI before applying to hosts",
              ],
              notice: "Prefer containerized/immutable workloads over long-lived mutable VMs wherever possible!",
              code: `- name: Write runtime TLS private key from Vault
  ansible.builtin.copy:
    content: "{{ vault_tls_key }}"
    dest: /etc/ssl/private/app.key
    mode: "0600"
  no_log: true  # Prevents secret from leaking into CI stdout!`,
              activeLines: [5, 6],
              packet: "no_log Secret Guard",
              telemetry: [
                tm("CI Log Leaks", "0", "ok"),
                tm("File Mode", "0600 Strict", "ok"),
                tm("Dry Run", "--check --diff", "ok"),
              ],
              stages: [
                st("bad", "Printed Secret", "In CI Logs!", "error", "Leak Risk"),
                st("msk", "no_log: true", "+ 0600 Perms", "active", "Masked"),
                st("ok", "Vault Inject", "Clean Audit", "done"),
              ],
              inspect: [
                kv("no_log", "True", true),
                kv("key_mode", "0600"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "Containers & Kubernetes",
      lessons: [
        makeDevopsLesson(
          "devops-11-multistage-docker-images",
          4,
          "Multi-Stage Docker Images & Layer Caching",
          "yaml",
          `layers = [
    ("1. Base node:22-alpine", "Cached"),
    ("2. COPY package*.json + RUN npm ci", "Cached (if deps unchanged!)"),
    ("3. COPY . . + RUN npm run build", "Rebuilt in 12s"),
]
for l, status in layers:
    print(f"{l:36s} -> {status}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Order Dockerfile Layers From Least-Changed to Most-Changed",
              explanation:
                "Docker caches each instruction layer in order; once one layer changes, EVERY layer below it invalidates! Running `COPY . .` BEFORE `npm ci` throws away cached `node_modules` on every 1-line UI edit. Copy `package*.json` first, run `npm ci`, THEN `COPY . .`!",
              caption: "Builder Stage (Compile + Deps) -> COPY --from=builder -> Slim Non-Root Runner (145 MB)",
              keyIdea: "Copy dependency manifests before source code and add `.dockerignore` so builds stay fast and cacheable.",
              whatChanged: [
                "Moved `COPY package*.json` + `RUN npm ci` ahead of `COPY . .`",
                "Added `.dockerignore` excluding `node_modules`, `.git`, and `.env`",
              ],
              notice: "Always combine `apt-get update && install && rm -rf /var/lib/apt/lists/*` in ONE `RUN` so temp caches aren't frozen in an earlier layer!",
              zones: [
                { id: "bld", label: "Stage 1: Builder", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "run", label: "Stage 2: Slim Runner", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Single-Stage vs Multi-Stage",
                kind: "bars",
                rows: [
                  { label: "Single-Stage Full", value: "1,140 MB · 48s pull", pct: 95, badge: "Bloated" },
                  { label: "Multi-Stage Alpine", value: "145 MB · 5s pull", pct: 15, badge: "-87% Size" },
                  { label: "Distroless Non-Root", value: "98 MB · 0 Shells", pct: 10, badge: "Hardened" },
                ],
              },
              code: `FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build`,
              activeLines: [3, 4, 5],
              packet: "Cached Layer Build",
              telemetry: [
                tm("Dep Cache", "HIT (0s)", "ok"),
                tm("Build Time", "118s -> 19s", "ok"),
                tm("Speedup", "6.2x Faster", "ok"),
              ],
              stages: [
                st("pkg", "COPY lockfile", "Hash Match", "done"),
                st("npm", "RUN npm ci", "Layer HIT 0s", "active", "Cached"),
                st("src", "COPY . + Build", "19s Fast", "done"),
              ],
              inspect: [
                kv("layer_order", "Deps Before Source", true),
                kv("dockerignore", "Active"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Multi-Stage Builds Strip Compilers, Tests & DevDeps (-87%)",
              explanation:
                "Stage 1 (`AS builder`) installs compilers and builds TypeScript/Go/Rust binaries. Stage 2 (`AS runner`) starts fresh from slim `alpine` or `distroless`, using `COPY --from=builder` to ship ONLY compiled artifacts—shrinking 1.14 GB -> 145 MB and slashing CVEs!",
              keyIdea: "Multi-stage Dockerfiles keep build tools out of production images, improving pull speed and security.",
              whatChanged: [
                "Copied only compiled `.next/standalone` / binary into slim runner stage",
                "Image size fell 87% (1,140 MB -> 145 MB) with 0 devDependencies",
              ],
              notice: "Use Distroless base images when you don't even need `sh` or `curl` inside production containers!",
              code: `FROM node:22-alpine AS runner
WORKDIR /app
RUN addgroup -S nodejs && adduser -S appuser -G nodejs
COPY --from=builder --chown=appuser:nodejs /app/.next/standalone ./
COPY --from=builder --chown=appuser:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=appuser:nodejs /app/public ./public
USER appuser
CMD ["node", "server.js"]`,
              activeLines: [3, 4, 5, 6],
              packet: "145MB Non-Root",
              telemetry: [
                tm("Image Size", "145 MB (-87%)", "ok"),
                tm("Runtime UID", "Non-Root", "ok"),
                tm("Cold Pull", "5 sec", "ok"),
              ],
              stages: [
                st("s1", "Stage 1: Build", "Compilers Here", "done"),
                st("cpy", "COPY --from", "Artifacts Only", "active", "-87% Size"),
                st("s2", "Stage 2: Run", "Non-Root UID", "done"),
              ],
              inspect: [
                kv("final_size_mb", "145", true),
                kv("non_root_user", "appuser"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Running as Root (UID 0), Shell CMD & Baked Secrets",
              explanation:
                "Running containers as default `UID 0` raises container-escape risk; writing `CMD npm start` wraps Node in a shell that swallows `SIGTERM` shutdown signals! Always switch to `USER appuser`, use JSON exec-form `CMD [\"node\", \"server.js\"]`, and never bake secrets into `ENV`/`ARG`.",
              keyIdea: "Run as non-root `USER`, use exec-form `CMD [...]` so PID 1 catches `SIGTERM`, and inject secrets at runtime.",
              whatChanged: [
                "Converted `CMD node server.js` to exec-form `CMD [\"node\", \"server.js\"]`",
                "Removed build-time `.env` copy and switched to runtime Vault injection",
              ],
              notice: "Check `docker history <image>`—any `ARG` or `ENV` secret stays permanently visible in layer metadata!",
              code: `# Exec form delivers SIGTERM directly to PID 1 for clean drain!
USER appuser
CMD ["node", "server.js"]`,
              activeLines: [2, 3],
              packet: "PID 1 + Non-Root",
              telemetry: [
                tm("PID 1 Signal", "Direct SIGTERM", "ok"),
                tm("Root Shell", "Disabled", "ok"),
                tm("Baked Secrets", "0", "ok"),
              ],
              stages: [
                st("bad", "Root + Shell", "Swallows SIGTERM", "error", "PID 1 Bug"),
                st("usr", "USER appuser", "Non-Root Safe", "done"),
                st("cmd", "Exec CMD []", "Clean Drain", "done"),
              ],
              inspect: [
                kv("exec_form_cmd", "True", true),
                kv("baked_secrets", "0"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-12-k8s-pods-deployments-services",
          4,
          "Kubernetes Pods, Deployments & Services",
          "yaml",
          `pods = [
    {"name": "web-a1", "ip": "10.244.1.4", "ready": True},
    {"name": "web-b2", "ip": "10.244.2.9", "ready": False},
]
endpoints = [p["ip"] for p in pods if p["ready"]]
print("K8s Service Routes ONLY to Ready Pods:", endpoints)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Pods Are Ephemeral; Deployments & Services Stabilize Them",
              explanation:
                "Pods crash, scale, and get brand-new internal IPs constantly. A `Deployment` maintains N healthy Pod replicas across nodes, while a `Service` provides a single unchanging ClusterIP + internal DNS name (`orders-api.prod.svc.cluster.local`) that tracks ONLY Ready Pods.",
              keyIdea: "Deployments keep desired Pod counts alive; Services decouple callers from ever-changing Pod IPs.",
              whatChanged: [
                "Set `replicas: 3` with pod anti-affinity across Availability Zones",
                "Service automatically dropped unready `web-b2` from Endpoints",
              ],
              notice: "Spread replicas across nodes/zones with `topologySpreadConstraints` so 1 node reboot causes zero downtime!",
              code: `apiVersion: v1
kind: Service
metadata: { name: orders-api }
spec:
  selector: { app: orders-api }
  ports: [{ port: 80, targetPort: 3000 }]`,
              activeLines: [2, 5, 6],
              packet: "Service VIP -> Pods",
              telemetry: [
                tm("Healthy Pods", "3 / 3", "ok"),
                tm("Service DNS", "Stable VIP", "ok"),
                tm("Node Reboot", "0s Downtime", "ok"),
              ],
              stages: [
                st("dep", "Deployment", "3 Zone Spread", "done"),
                st("svc", "ClusterIP Svc", "Ready Pods Only", "active", "Stable DNS"),
                st("pod", "Healthy Pods", "Port 3000", "done"),
              ],
              inspect: [
                kv("replicas", "3", true),
                kv("service_dns", "orders-api.prod.svc"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Startup, Readiness & Liveness Probes + HPA Autoscaling",
              explanation:
                "`readinessProbe` (`/readyz`) holds Service traffic back until your app finishes warming DB pools; `livenessProbe` (`/healthz`) restarts deadlocked containers; HPA scales replicas (2 -> 12) when CPU/custom metrics climb.",
              keyIdea: "Readiness protects users during boot; Liveness heals deadlocks; HPA matches capacity to traffic.",
              whatChanged: [
                "Separated `/readyz` (checks DB pool) from lightweight `/healthz`",
                "Configured HPA `minReplicas: 2, maxReplicas: 12` with 5m scale-down stabilization",
              ],
              notice: "Never check an external third-party API inside `livenessProbe`—if that partner goes down, Kubernetes will restart-loop all YOUR healthy pods!",
              code: `readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  periodSeconds: 5
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 15`,
              activeLines: [1, 2, 4, 5],
              packet: "Probes + HPA",
              telemetry: [
                tm("Cold 502s", "0", "ok"),
                tm("HPA Scale", "2 -> 12 Pods", "ok"),
                tm("Liveness Rule", "Local Check", "ok"),
              ],
              stages: [
                st("bt", "Container Boot", "Wait /readyz", "done"),
                st("lb", "Add Endpoint", "200 Ready", "active", "Zero 502"),
                st("hp", "HPA Loop", "Elastic 2..12", "done"),
              ],
              inspect: [
                kv("readiness_path", "/readyz", true),
                kv("hpa_bounds", "2 .. 12"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Missing Memory Limits & Zero `preStop` Drain",
              explanation:
                "Without `resources.requests` and `limits.memory`, one leaky container OOMs neighbors on the same node! And without `preStop: sleep 5`, Load Balancers send traffic to terminating Pods for 2–3s causing deploy 502 errors.",
              keyIdea: "Always set CPU/RAM requests + memory limits and a 5s `preStop` sleep hook.",
              whatChanged: [
                "Set `requests: 256Mi` and `limits.memory: 512Mi` on every container",
                "Added `preStop: sleep 5` + `terminationGracePeriodSeconds: 30`",
              ],
              notice: "Pair critical workloads with a `PodDisruptionBudget` (`minAvailable: 80%`) so cluster upgrades stay safe!",
              code: `resources:
  requests: { cpu: "250m", memory: "256Mi" }
  limits:   { memory: "512Mi" }
lifecycle:
  preStop: { exec: { command: ["sh", "-c", "sleep 5"] } }`,
              activeLines: [2, 3, 5],
              packet: "Limits + preStop",
              telemetry: [
                tm("OOM Neighbors", "Isolated", "ok"),
                tm("Deploy 502s", "0%", "ok"),
                tm("PDB Guard", "80% Min", "ok"),
              ],
              stages: [
                st("req", "Mem Request", "256Mi Reserved", "done"),
                st("drn", "preStop 5s", "Drain In-Flight", "active", "Zero 502"),
                st("ok", "Clean SIGTERM", "Exit 0", "done"),
              ],
              inspect: [
                kv("mem_limit", "512Mi", true),
                kv("prestop_sec", "5"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-13-ingress-networking-helm",
          4,
          "Ingress Networking & Helm Charts",
          "yaml",
          `helm_values = {
    "replicaCount": 3,
    "image": {"repo": "registry.internal/api", "tag": "sha-9f3a2c1"},
    "ingress": {"host": "api.example.com", "tlsSecret": "api-tls-cert"},
}
print("Parameterized Helm release values:", helm_values)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Ingress / Gateway API Terminates TLS & Routes Many Services",
              explanation:
                "Creating a separate Cloud Load Balancer per microservice costs $20–$40 each and scatters TLS certs. An Ingress Controller (or modern Kubernetes Gateway API) shares ONE cloud Load Balancer, auto-renews Let's Encrypt TLS via `cert-manager`, and routes `/orders` vs `/auth` cleanly.",
              keyIdea: "Ingress / Gateway API centralizes TLS termination and L7 host/path routing across all cluster services.",
              whatChanged: [
                "Consolidated 12 microservices behind 1 Ingress controller + cert-manager",
                "Automated ACME TLS cert issuance & 30-day pre-expiry renewal",
              ],
              notice: "Kubernetes Gateway API (`HTTPRoute`) is replacing legacy `Ingress` annotations for clean weighted canary routing!",
              code: `apiVersion: networking.k8s.io/v1
kind: Ingress
spec:
  tls: [{ hosts: ["api.example.com"], secretName: "api-tls" }]
  rules:
    - host: api.example.com
      http:
        paths: [{ path: /orders, pathType: Prefix, backend: { service: { name: orders-api, port: { number: 80 } } } }]`,
              activeLines: [4, 6, 8],
              packet: "Shared TLS Ingress",
              telemetry: [
                tm("Cloud LBs", "1 Shared", "ok"),
                tm("TLS Renewal", "Auto ACME", "ok"),
                tm("Path Routing", "/orders -> Svc", "ok"),
              ],
              stages: [
                st("usr", "HTTPS :443", "api.example.com", "done"),
                st("ing", "Ingress L7", "TLS + Path Map", "active", "Gateway API"),
                st("svc", "orders-api", "ClusterIP :80", "done"),
              ],
              inspect: [
                kv("tls_manager", "cert-manager ACME", true),
                kv("shared_lb", "1 Edge LB"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Packaging Apps With Helm Charts & Environment `values.yaml`",
              explanation:
                "Copy-pasting 6 raw YAML files (`Deployment`, `Service`, `HPA`, `PDB`, `Ingress`) across Dev, Staging, and Prod causes drift! Helm templates your K8s manifests into one versioned Chart parameterized by `values-staging.yaml` vs `values-prod.yaml`, with `helm rollback` built in.",
              keyIdea: "Helm packages multi-resource K8s apps into versioned, parameterized charts with atomic upgrade/rollback.",
              whatChanged: [
                "Packaged app manifests into 1 Helm chart + per-env `values.yaml`",
                "Deployed cleanly with `helm upgrade --install --atomic --wait`",
              ],
              notice: "Always run `helm diff upgrade` (or `helm template`) in PR CI so reviewers see the exact rendered K8s YAML diff!",
              code: `# Safe atomic Helm deploy (auto-rolls back if Pods fail readiness!):
helm upgrade --install orders-api ./charts/app \\
  -f values-prod.yaml --set image.tag=sha-9f3a2c1 --atomic --wait`,
              activeLines: [2, 3],
              packet: "Atomic Helm Deploy",
              telemetry: [
                tm("DRY Config", "1 Chart", "ok"),
                tm("Auto Rollback", "--atomic", "ok"),
                tm("Diff Check", "helm template", "ok"),
              ],
              stages: [
                st("tpl", "Chart + Values", "Render YAML", "done"),
                st("upg", "helm upgrade", "--atomic --wait", "active", "Auto-Rollback"),
                st("ok", "Release v42", "Pods Ready", "done"),
              ],
              inspect: [
                kv("helm_flags", "--atomic --wait", true),
                kv("env_override", "values-prod.yaml"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Missing NetworkPolicies & Over-Permissive Helm Secrets",
              explanation:
                "By default, EVERY Pod in a Kubernetes cluster can talk to EVERY other Pod across namespaces! Apply default-deny `NetworkPolicy` per namespace—and NEVER store plaintext secrets inside Git-committed `values.yaml` (use External Secrets Operator instead).",
              keyIdea: "Lock Pod-to-Pod traffic with NetworkPolicies and fetch secrets via External Secrets Operator, never `values.yaml`.",
              whatChanged: [
                "Applied default-deny ingress/egress NetworkPolicy in `prod` namespace",
                "Synced Secrets Vault values into K8s via External Secrets Operator",
              ],
              notice: "Be sure your CNI plugin (Cilium / Calico) actually enforces NetworkPolicies—some basic CNIs ignore them silently!",
              code: `# Never commit secrets in values.yaml! Sync from Vault via ExternalSecret:
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
spec:
  secretStoreRef: { name: vault-backend, kind: ClusterSecretStore }`,
              activeLines: [2, 3, 5],
              packet: "NetPol + ExtSecret",
              telemetry: [
                tm("East-West", "Default Deny", "ok"),
                tm("Git Secrets", "0 in values", "ok"),
                tm("Vault Sync", "ExternalSecret", "ok"),
              ],
              stages: [
                st("bad", "Flat Cluster", "Any Pod -> DB!", "error", "Open"),
                st("np", "NetPolicy", "Explicit Allow", "active", "Cilium/Calico"),
                st("es", "ExtSecret", "Vault Synced", "done"),
              ],
              inspect: [
                kv("network_policy", "Default Deny", true),
                kv("secrets_sync", "External Secrets Operator"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "Cloud Infra & Serverless",
      lessons: [
        makeDevopsLesson(
          "devops-14-vpc-subnets-lbs-for-devs",
          5,
          "VPC Subnets & Load Balancers for Devs",
          "yaml",
          `network_tiers = {
    "public_subnet":  "Load Balancers + NAT Gateway ONLY",
    "private_subnet": "App Containers & K8s Pods (outbound via NAT/Endpoint)",
    "db_subnet":      "Postgres + Redis (ZERO internet route!)",
}
print("Developer Cloud Network Layout:", network_tiers)`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Developers Need to Know About VPCs, Subnets & NAT",
              explanation:
                "You don't need to be a CCIE to deploy safely: put ONLY Load Balancers and NAT Gateways in Public Subnets. Put your API containers in Private Subnets, and put Postgres/Redis in Isolated DB Subnets that have zero route to the internet.",
              caption: "Public Subnet (Edge LB/NAT) -> Private App Subnet (APIs) -> Isolated DB Subnet (SQL/Redis)",
              keyIdea: "Keep app containers and databases off public IPs—expose ONLY the Load Balancer to the internet.",
              whatChanged: [
                "Placed API Pods in Private Subnets across 2 Availability Zones",
                "Locked Database Security Group to accept traffic ONLY from App Security Group",
              ],
              notice: "Never open `0.0.0.0/0` on Postgres port `5432`, Redis `6379`, or SSH `22`—reference the App Security Group ID instead!",
              zones: [
                { id: "pub", label: "Public LB / NAT", fromIdx: 0, toIdx: 0, tone: "amber" },
                { id: "prv", label: "Private App + DB", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Dev Cloud Security Groups",
                kind: "cheatsheet",
                rows: [
                  { label: "Edge L7 LB", value: "Ingress 443 from 0.0.0.0/0", badge: "Public" },
                  { label: "App Pods/VMs", value: "Ingress 8080 from LB SG", badge: "Private" },
                  { label: "Postgres/Redis", value: "Ingress 5432 from App SG", badge: "Isolated" },
                ],
              },
              code: `security_groups:
  edge_lb: { ingress: "443 from 0.0.0.0/0" }
  app_api: { ingress: "8080 from sg_edge_lb" }
  prod_db: { ingress: "5432 from sg_app_api" }`,
              activeLines: [2, 3, 4],
              packet: "Chained SG Tiers",
              telemetry: [
                tm("Public DBs", "0", "ok"),
                tm("Chained SGs", "LB -> App -> DB", "ok"),
                tm("Multi-AZ", "2+ Zones", "ok"),
              ],
              stages: [
                st("lb", "Public L7 LB", "TLS :443", "done"),
                st("app", "Private App", "Port 8080 Only", "active", "SG Chained"),
                st("db", "Isolated DB", "From App SG", "done"),
              ],
              inspect: [
                kv("db_public_ip", "None", true),
                kv("sg_chain", "LB -> App -> DB"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. L4 vs L7 Load Balancers, Health Checks & `X-Forwarded-For`",
              explanation:
                "Web apps sit behind L7 Application Load Balancers that terminate TLS, forward real client IPs in `X-Forwarded-For`, and poll `/readyz` every 10s. Remember: when a LB terminates HTTPS, your container receives plain HTTP on `8080` and must trust ONLY the proxy's `X-Forwarded-Proto`!",
              keyIdea: "Configure your app to read `X-Forwarded-For`/`X-Forwarded-Proto` safely and keep app keepalive > LB timeout.",
              whatChanged: [
                "Set `proxy_headers=True` (trusted proxy CIDRs only) in FastAPI/Express",
                "Set app keepalive timeout to 65s (> 60s LB idle timeout) to prevent 502s",
              ],
              notice: "Never trust `X-Forwarded-For` blindly from untrusted clients—read the rightmost IP added by your own Load Balancer!",
              code: `# FastAPI / Uvicorn behind Cloud L7 Load Balancer:
uvicorn.run(
    app, host="0.0.0.0", port=8080, timeout_keep_alive=65,
    proxy_headers=True,
    forwarded_allow_ips=os.environ["TRUSTED_PROXY_CIDRS"],  # exact LB subnet/IP, not "*"
)`,
              activeLines: [2, 3, 4, 5, 6],
              packet: "LB Keepalive 65s",
              telemetry: [
                tm("502 Races", "0", "ok"),
                tm("Keepalive", "65s > 60s LB", "ok"),
                tm("Real Client IP", "Trusted Proxy", "ok"),
              ],
              stages: [
                st("lb", "L7 LB (60s)", "Adds XFF IP", "done"),
                st("app", "App (65s)", "No Premature Close", "active", "Zero 502"),
                st("ok", "Clean Logs", "Real Client IP", "done"),
              ],
              inspect: [
                kv("app_keepalive_sec", "65", true),
                kv("lb_idle_sec", "60"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Cross-AZ Data Transfer Fees & NAT Gateway Egress Bills",
              explanation:
                "Cloud providers charge per GB for NAT Gateway traffic AND cross-AZ traffic! Pulling 20 TB/month from Managed Object Storage through a NAT Gateway costs thousands—add a free Private VPC Gateway Endpoint so S3/Object traffic bypasses NAT completely!",
              keyIdea: "Attach free Private VPC Endpoints for Object Storage/Registry traffic to eliminate NAT per-GB charges.",
              whatChanged: [
                "Added Private VPC Gateway Endpoint for Object Storage and Container Registry",
                "Cut monthly NAT Gateway data-processing charges by 78%",
              ],
              notice: "Keep chatty Redis caches and app nodes co-located in the same AZ when latency and cross-AZ egress matter!",
              code: `vpc_endpoints:
  - service: managed_object_storage  # Gateway endpoint = $0/hr + $0 NAT fee!
  - service: container_registry      # Avoids NAT egress on image pulls`,
              activeLines: [2, 3],
              packet: "$0 NAT Bypass",
              telemetry: [
                tm("NAT Bill", "-78%", "ok"),
                tm("Path", "Private Backbone", "ok"),
                tm("Image Pulls", "Fast Internal", "ok"),
              ],
              stages: [
                st("bad", "Via NAT GW", "$0.045/GB Tax!", "error", "Costly"),
                st("ep", "VPC Endpoint", "$0 NAT Fee", "active", "78% Saved"),
                st("ok", "Object + Reg", "Private Link", "done"),
              ],
              inspect: [
                kv("nat_savings_pct", "78%", true),
                kv("vpc_endpoint", "Object + Registry"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-15-least-privilege-iam-serverless",
          5,
          "Least-Privilege IAM & Serverless Triggers",
          "yaml",
          `serverless_guard = {
    "role": "invoice-fn-role",
    "permissions": ["object:Put on obj://invoices/*"], # Zero '*' wildcards!
    "reserved_concurrency": 50,
    "dlq_attached": True,
}
print("Hardened Serverless Trigger:", serverless_guard)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Per-Service IAM Roles Without Static Keys or Wildcards",
              explanation:
                "Give EVERY microservice, function, and CI pipeline its own dedicated IAM Role scoped strictly to the exact bucket prefix, queue, or secret it needs (`object:Put on obj://invoices/*`)—using short-lived OIDC / Workload Identity tokens instead of static keys.",
              keyIdea: "One dedicated least-privilege role per workload ensures a compromise in Billing never touches Auth or Payroll.",
              whatChanged: [
                "Split shared `app-admin-role` into 6 narrow per-service IAM roles",
                "Replaced static CI cloud keys with 15-minute OIDC federation",
              ],
              notice: "Never grant `Action: '*'` or `Resource: '*'`—use IAM Access Analyzer to generate tight policies from actual staging test runs!",
              code: `invoice_worker_iam:
  allow:
    - action: ["object:PutObject"]
      resource: "obj://prod-invoices/*"
    - action: ["secrets:GetSecretValue"]
      resource: "vault://prod/invoices/smtp"`,
              activeLines: [3, 4, 5, 6],
              packet: "Scoped Service Role",
              telemetry: [
                tm("Static Keys", "0", "ok"),
                tm("Wildcard *", "0 Policies", "ok"),
                tm("Blast Radius", "1 Prefix", "ok"),
              ],
              stages: [
                st("fn", "Invoice Fn", "OIDC Attested", "done"),
                st("iam", "Scoped Role", "1 Bucket + 1 Key", "active", "Least Priv"),
                st("res", "Invoices Dir", "Allowed Only", "done"),
              ],
              inspect: [
                kv("role_scope", "prod-invoices/* only", true),
                kv("static_keys", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Safe Serverless Triggers: Idempotency, DLQ & Concurrency Caps",
              explanation:
                "Event triggers (Queue -> Function, Object Upload -> Function) deliver At-Least-Once and auto-scale instantly. Protect downstream systems by setting `reservedConcurrency` caps, checking an idempotency key, routing poison messages to a DLQ, and using a DB Connection Pool Proxy.",
              keyIdea: "Every serverless event trigger needs 4 guardrails: Idempotency, DLQ, Concurrency Cap, and DB Connection Proxy.",
              whatChanged: [
                "Added Dead-Letter Queue + P1 alarm on failed async function events",
                "Capped concurrency at 50 and routed SQL queries through Connection Proxy",
              ],
              notice: "Avoid recursive triggers (Function writes to Bucket A -> triggers the SAME Function!)—filter by prefix like `uploads/` -> `processed/`!",
              code: `trigger_config:
  prefix_filter:        "uploads/"  # Output goes to "processed/" -> no loop!
  reserved_concurrency: 50
  dead_letter_queue:    "queue://invoice-dlq"`,
              activeLines: [2, 3, 4],
              packet: "Safe Trigger Guard",
              telemetry: [
                tm("Recursion Loop", "Blocked Prefix", "ok"),
                tm("DLQ Attached", "Monitored", "ok"),
                tm("DB Conns", "Proxy Pooled", "ok"),
              ],
              stages: [
                st("up", "uploads/ Put", "Prefix Trigger", "done"),
                st("fn", "Fn (Cap 50)", "Idempotent", "active", "No Loop"),
                st("dlq", "DLQ + Proxy", "Safe Finish", "done"),
              ],
              inspect: [
                kv("concurrency_cap", "50", true),
                kv("recursion_safe", "uploads/ -> processed/"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Infinite Trigger Loops Burning Cloud Budgets Overnight",
              explanation:
                "A function triggered on `ObjectCreated` on `my-bucket` that writes its output thumbnail back into `my-bucket` triggers itself exponentially—burning thousands of dollars in minutes! Separate input/output buckets or prefixes and arm billing alerts.",
              keyIdea: "Never read and write to the exact same triggered bucket/prefix, and cap concurrency + forecasted budgets.",
              whatChanged: [
                "Moved thumbnail outputs to a separate `processed-media` bucket",
                "Armed 50/80/100% forecasted billing alarms",
              ],
              notice: "Always test event-driven functions with a single synthetic event first while watching invocation count!",
              code: `# BAD: reads from s3://media -> writes to s3://media (INFINITE LOOP!)
# GOOD: reads from uploads/ -> writes to separate output bucket!`,
              activeLines: [2],
              packet: "Loop Breaker",
              telemetry: [
                tm("Infinite Loop", "Impossible", "ok"),
                tm("Budget Alarm", "50/80/100%", "ok"),
                tm("Invoke Spike", "Throttled", "ok"),
              ],
              stages: [
                st("bad", "Same Bucket", "Exponential!", "error", "$10k Loop"),
                st("sep", "Input != Output", "Clean 1x Run", "active", "Separated"),
                st("ok", "Budget Safe", "Capped 50", "done"),
              ],
              inspect: [
                kv("input_bucket", "raw-uploads", true),
                kv("output_bucket", "processed-media"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 6,
      title: "DevSecOps & Supply Chain",
      lessons: [
        makeDevopsLesson(
          "devops-16-shift-left-sast-dast",
          6,
          "Shift-Left SAST & DAST Gates",
          "yaml",
          `security_gates = [
    {"stage": "Pre-Commit / PR", "tool": "Gitleaks + Semgrep (SAST)", "catches": "Secrets, SQLi, XSS"},
    {"stage": "PR Dependency",   "tool": "SCA + Trivy",               "catches": "Known CVEs in libs/OS"},
    {"stage": "Staging Deploy",  "tool": "OWASP ZAP / Nuclei (DAST)", "catches": "Live headers, CORS, auth"},
]
for g in security_gates:
    print(f"{g['stage']:16s} | {g['tool']:26s} -> {g['catches']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Shift-Left: Catch Bugs in PRs for $1 Instead of Prod for $1,000",
              explanation:
                "Finding an SQL injection or exposed secret during a pre-commit hook or PR takes 2 minutes to fix. Finding it after production launch means emergency hotfixes, incident response, and customer breach notices! DevSecOps weaves SAST, SCA, and DAST directly into CI/CD.",
              caption: "Code SAST + Secrets (PR) -> Dependency/Image SCA (Build) -> Live DAST (Staging)",
              keyIdea: "Automate fast security checks early in PRs (SAST/SCA) and test live running apps in Staging (DAST).",
              whatChanged: [
                "Added fast (<45s) Semgrep SAST + Gitleaks secret checks on every PR",
                "Wired automated DAST scan against ephemeral Staging after deploy",
              ],
              notice: "Keep PR security gates focused on High-Confidence rules so developers aren't buried in noisy false positives!",
              zones: [
                { id: "lft", label: "Shift-Left PR (SAST/SCA)", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "dast", label: "Staging DAST", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "DevSecOps Testing Stack",
                kind: "cheatsheet",
                rows: [
                  { label: "SAST (Static)", value: "Scans Source AST", badge: "PR <45s" },
                  { label: "SCA (Deps)", value: "Lockfile + Container CVE", badge: "Supply Chain" },
                  { label: "DAST (Dynamic)", value: "Probes Running HTTP", badge: "Staging" },
                ],
              },
              code: `ci_security_jobs:
  secrets_and_sast: "gitleaks + semgrep --config p/owasp-top-ten"
  container_sca:    "trivy image --severity CRITICAL,HIGH --exit-code 1"
  staging_dast:     "zap-baseline.py -t https://staging.example.com"`,
              activeLines: [2, 3, 4],
              packet: "SAST + SCA + DAST",
              telemetry: [
                tm("PR Scan Time", "42 sec", "ok"),
                tm("False Pos", "Low Tuned", "ok"),
                tm("Coverage", "Code+Dep+Live", "ok"),
              ],
              stages: [
                st("sas", "PR SAST/Secret", "Code AST 42s", "done"),
                st("sca", "Build Trivy", "OS + Lib CVEs", "active", "Gate"),
                st("dst", "Staging DAST", "Live Headers", "done"),
              ],
              inspect: [
                kv("sast_tool", "Semgrep + Gitleaks", true),
                kv("dast_target", "Staging App"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SAST (White-Box Code) vs DAST (Black-Box Running App)",
              explanation:
                "SAST reads your source code AST to catch `eval()`, raw SQL f-strings, and `verify=False` before the app even compiles. DAST probes the running Staging HTTP server like a real attacker—catching missing `CSP`/`HSTS` headers, permissive CORS, and exposed `/metrics` endpoints!",
              keyIdea: "SAST and DAST are complementary: SAST sees code sinks; DAST sees live runtime misconfigurations.",
              whatChanged: [
                "SAST blocked a `subprocess(..., shell=True)` PR before merge",
                "DAST caught missing `X-Content-Type-Options: nosniff` on Staging Nginx",
              ],
              notice: "Always run DAST against Staging or ephemeral preview environments—never point aggressive active fuzzers at live Production!",
              code: `# SAST catches code-level flaw:  cursor.execute(f"SELECT * FROM t WHERE id={x}")
# DAST catches runtime flaw:     Missing HSTS / Permissive CORS on Nginx!`,
              activeLines: [1, 2],
              packet: "Code + Runtime",
              telemetry: [
                tm("SAST Scope", "Source AST", "ok"),
                tm("DAST Scope", "Live HTTP", "ok"),
                tm("Prod Safe", "Staging Only", "ok"),
              ],
              stages: [
                st("cod", "Source Code", "SAST AST", "done"),
                st("run", "Staging URL", "DAST Probe", "active", "Live HTTP"),
                st("ok", "Clean Build", "Zero Highs", "done"),
              ],
              inspect: [
                kv("sast_catches", "SQLi, XSS, Secrets", true),
                kv("dast_catches", "CORS, CSP, Exposed Paths"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Blocking All Builds on Unfixable Base-OS CVEs",
              explanation:
                "Making `trivy --exit-code 1` fail the build on ANY Medium CVE with `status = will_not_fix` freezes urgent hotfixes! Filter container gates to `--ignore-unfixed --severity CRITICAL,HIGH` and document time-bound exceptions when upstream fixes don't exist yet.",
              keyIdea: "Gate CI strictly on actionable/fixable High & Critical findings so engineers trust and don't bypass the gate.",
              whatChanged: [
                "Added `--ignore-unfixed` to Trivy CI gate so only patchable CVEs block",
                "Added PR SARIF inline code annotations so devs see exact line fixes in GitHub",
              ],
              notice: "Switching to slim Distroless/Alpine bases removes 90% of noisy OS-package CVEs automatically!",
              code: `trivy image --ignore-unfixed --severity CRITICAL,HIGH --exit-code 1 "$IMAGE"`,
              activeLines: [1],
              packet: "Actionable Gate",
              telemetry: [
                tm("Unfixed Noise", "Filtered", "ok"),
                tm("PR Annotations", "SARIF Inline", "ok"),
                tm("Hotfix Speed", "Unblocked", "ok"),
              ],
              stages: [
                st("bad", "Block All Med", "Freezes Hotfix!", "error", "Noise Gate"),
                st("trv", "Ignore Unfixed", "Crit/High Only", "active", "Actionable"),
                st("ok", "SARIF Inline", "1-Click Fix", "done"),
              ],
              inspect: [
                kv("ignore_unfixed", "True", true),
                kv("gate_severity", "CRITICAL, HIGH"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-17-sbom-image-signing-provenance",
          6,
          "SBOM, Image Signing & Provenance",
          "yaml",
          `attestation = {
    "artifact": "registry.internal/api@sha256:4b825dc",
    "sbom_format": "SPDX-2.3 / CycloneDX",
    "signature": "Cosign Keyless OIDC (Fulcio + Rekor Transparency Log)",
    "slsa_level": "SLSA Level 3 (tamper-proof CI builder provenance)",
}
print("Verifiable Software Supply Chain:", attestation)`,
          [
            {
              tag: "CONCEPT",
              title: "1. SBOM: The 'Nutrition Label' for Every Software Artifact",
              explanation:
                "When a major zero-day hits a transitive library like `log4j` or `xz`, panic strikes: 'Which of our 80 microservices ship it?' An SBOM (Software Bill of Materials in SPDX or CycloneDX JSON) generated during CI build lists every exact package and version—answering that question in 3 seconds!",
              keyIdea: "Generate and attach an SBOM to every release image so zero-day impact lookups take seconds, not days.",
              whatChanged: [
                "Generated CycloneDX SBOM automatically during Docker CI build",
                "Indexed SBOMs centrally for instant zero-day dependency search",
              ],
              notice: "Attach SBOMs directly as OCI registry referrers alongside the container image digest!",
              code: `# Generate CycloneDX SBOM from built container image:
syft registry.internal/api@sha256:4b825dc -o cyclonedx-json > sbom.cdx.json`,
              activeLines: [2],
              packet: "CycloneDX SBOM",
              telemetry: [
                tm("Format", "CycloneDX", "ok"),
                tm("0-Day Search", "< 3 sec", "ok"),
                tm("Attached", "OCI Referrer", "ok"),
              ],
              stages: [
                st("bld", "OCI Image", "Built in CI", "done"),
                st("sbm", "Syft SBOM", "All Libs + OS", "active", "Nutrition Tag"),
                st("idx", "Asset Index", "Instant Query", "done"),
              ],
              inspect: [
                kv("sbom_format", "CycloneDX / SPDX", true),
                kv("lookup_sec", "3"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Keyless Image Signing (Cosign) & SLSA Build Provenance",
              explanation:
                "How does Kubernetes know an image genuinely came from YOUR `main` GitHub Actions workflow and wasn't pushed by a hacker? Cosign signs the digest using CI's OIDC identity (recorded in an immutable Rekor log), and SLSA Provenance cryptographically attests the exact source repo, commit, and builder!",
              keyIdea: "Keyless OIDC signing + SLSA provenance bind production containers cryptographically to verified CI builds.",
              whatChanged: [
                "Signed every image digest keyless via Cosign + OIDC in CI",
                "Attached SLSA v1.0 provenance attestation from isolated CI runner",
              ],
              notice: "Keyless Cosign eliminates managing long-lived private signing keys—short-lived ephemeral certs tie directly to your OIDC CI identity!",
              code: `# Keyless Cosign sign + SLSA provenance in CI:
cosign sign --yes registry.internal/api@sha256:4b825dc`,
              activeLines: [2],
              packet: "Cosign + SLSA",
              telemetry: [
                tm("Signature", "Cosign OIDC", "ok"),
                tm("Provenance", "SLSA L3", "ok"),
                tm("Static Key", "0 Managed", "ok"),
              ],
              stages: [
                st("oidc", "CI OIDC", "Attests Builder", "done"),
                st("sgn", "Cosign Sign", "Rekor Log Entry", "active", "SLSA L3"),
                st("reg", "Registry", "Signed Digest", "done"),
              ],
              inspect: [
                kv("cosign_mode", "Keyless OIDC", true),
                kv("slsa_level", "3"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Signing Without Cluster Admission Enforcement",
              explanation:
                "Signing images in CI accomplishes NOTHING if your Kubernetes cluster still blindly runs unsigned images! Deploy an Admission Controller (Kyverno / Sigstore Policy Controller) in `Enforce` mode so unsigned or unverified-repo images are rejected at deploy time.",
              keyIdea: "Close the loop: verify Cosign signatures + trusted CI issuer inside Kubernetes Admission Control.",
              whatChanged: [
                "Deployed Kyverno ClusterPolicy verifying Cosign signature + exact GitHub repo issuer",
                "Cluster blocked test deployment of unsigned/foreign container image",
              ],
              notice: "Start Admission Policy in `Audit` mode first so you verify every existing system image is signed before flipping to `Enforce`!",
              code: `apiVersion: kyverno.io/v1
kind: ClusterPolicy
spec:
  validationFailureAction: Enforce
  rules:
    - name: verify-cosign-oidc-signature
      verifyImages: [{ imageReferences: ["registry.internal/*"], attestors: [...] }]`,
              activeLines: [4, 6, 7],
              packet: "Admission Enforce",
              telemetry: [
                tm("Unsigned Pod", "Rejected!", "ok"),
                tm("Repo Issuer", "Pinned Exact", "ok"),
                tm("Loop Closed", "CI -> K8s", "ok"),
              ],
              stages: [
                st("bad", "Unsigned Pod", "Blocked by K8s!", "error", "Rejected"),
                st("kyv", "Kyverno Gate", "Verify Cosign", "active", "Enforce"),
                st("ok", "Verified Pod", "Running Safe", "done"),
              ],
              inspect: [
                kv("admission_mode", "Enforce", true),
                kv("verified_issuer", "GitHub OIDC Exact"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-18-secrets-rotation-runtime-injection",
          6,
          "Secrets Rotation & Runtime Injection",
          "yaml",
          `secret_flow = {
    "git_repo":   "0 secrets (placeholder refs only)",
    "docker_img": "0 baked secrets (clean layers)",
    "runtime":    "Workload OIDC -> Vault -> tmpfs RAM mount / Env inject",
    "rotation":   "Automated 30d dual-credential rotation",
}
print("Zero-Secret-In-Code Lifecycle:", secret_flow)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Runtime Secret Injection: tmpfs Mounts vs Plain Env Vars",
              explanation:
                "Baking secrets into Docker `ENV` or `NEXT_PUBLIC_` leaks them in `docker history` and browser bundles! Inject secrets strictly at runtime from a Secrets Vault—preferring in-memory `tmpfs` file mounts (`/run/secrets/db_pass`) over OS environment variables (which child processes or crash dumps sometimes print).",
              keyIdea: "Inject secrets at runtime via Vault `tmpfs` mounts or short-lived sidecar CSI drivers, never in Git or Docker images.",
              whatChanged: [
                "Removed all `ENV DB_PASS` and `.env` files from Dockerfiles",
                "Mounted Vault secrets into container RAM via CSI Secrets Store driver",
              ],
              notice: "Never prefix server secrets with `NEXT_PUBLIC_` or `VITE_`—frontend bundlers inline those publicly into client JS!",
              code: `# Kubernetes CSI Secrets Store mounts Vault secret into container RAM (tmpfs):
volumeMounts:
  - name: secrets-store-inline
    mountPath: "/mnt/secrets"
    readOnly: true`,
              activeLines: [2, 3, 4, 5],
              packet: "RAM tmpfs Inject",
              telemetry: [
                tm("Git Secrets", "0", "ok"),
                tm("Docker Layer", "0 Secrets", "ok"),
                tm("Mount Type", "RAM tmpfs", "ok"),
              ],
              stages: [
                st("vlt", "Secrets Vault", "Workload OIDC", "done"),
                st("csi", "CSI Driver", "RAM Mount Only", "active", "tmpfs"),
                st("app", "App Process", "Reads /mnt/sec", "done"),
              ],
              inspect: [
                kv("injection_mode", "tmpfs RAM Mount", true),
                kv("baked_in_image", "False"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Dynamic Short-Lived Credentials & Dual-Key Rotation",
              explanation:
                "Even better than rotating static passwords every 30 days: Dynamic Secrets! When a Pod boots, Vault mints a brand-new temporary Postgres username/password valid ONLY for that Pod's 4-hour lease—auto-revoked when the Pod terminates. For external API keys, automate dual-key rotation!",
              keyIdea: "Dynamic Vault DB leases eliminate shared static passwords completely; dual-key rotation keeps API keys fresh.",
              whatChanged: [
                "Configured Vault Postgres engine to mint unique 4h leases per Pod",
                "Revoked Pod's dynamic DB user automatically upon Pod shutdown",
              ],
              notice: "Ensure your app reloads DB credentials on auth failure or before lease expiration without dropping active requests!",
              code: `# Vault Dynamic Postgres Lease (unique user per Pod, 4h TTL!):
# Lease granted: v-k8s-orders-a81f (expires in 4h -> auto DROP ROLE!)`,
              activeLines: [2],
              packet: "4h Dynamic Lease",
              telemetry: [
                tm("Shared DB PW", "0", "ok"),
                tm("Lease TTL", "4 Hours", "ok"),
                tm("Auto Revoke", "On Pod Exit", "ok"),
              ],
              stages: [
                st("pod", "New Pod", "Requests Lease", "done"),
                st("vlt", "Vault Engine", "CREATE USER 4h", "active", "Dynamic"),
                st("pg", "Postgres DB", "Auto-Drops 4h", "done"),
              ],
              inspect: [
                kv("dynamic_lease_hr", "4", true),
                kv("shared_passwords", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Compromised Secret Blast Radius & Unrotated Keys",
              explanation:
                "If a developer accidentally commits an API key to a public repo, bots find and exploit it within seconds! Have a 1-click secret revocation & rotation runbook ready—and remember `git commit --amend` does NOT erase a pushed secret from GitHub caches!",
              keyIdea: "Treat any pushed secret as permanently compromised: revoke and rotate the secret FIRST, then clean Git history.",
              whatChanged: [
                "Documented 5-minute secret-leak response runbook (Revoke -> Rotate -> Audit -> Scrub)",
                "Automated quarterly rotation alarms for any remaining static third-party webhook keys",
              ],
              notice: "Also check CI build logs—never `echo $SECRET` or run `env` inside debug CI steps!",
              code: `# Emergency Secret Leak Order (ALWAYS Revoke First!):
# 1. Revoke / Rotate leaked credential at provider immediately
# 2. Audit access logs for unauthorized usage during leak window
# 3. Clean Git history & verify pre-commit / push protection active`,
              activeLines: [2, 3, 4],
              packet: "Revoke First!",
              telemetry: [
                tm("Revoke SLA", "< 5 min", "ok"),
                tm("CI Echo Mask", "Active", "ok"),
                tm("Static Alerts", "90d Audit", "ok"),
              ],
              stages: [
                st("lk", "Leak Detected", "Push Alert!", "error", "Urgent"),
                st("rev", "1. Revoke Key", "Kill Old Token", "active", "< 5 min"),
                st("ok", "2. Audit + Clean", "Rotate Safe", "done"),
              ],
              inspect: [
                kv("first_step", "Revoke & Rotate", true),
                kv("ci_masking", "Enabled"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 7,
      title: "Observability & Incidents",
      lessons: [
        makeDevopsLesson(
          "devops-19-metrics-logs-otel-traces",
          7,
          "Metrics, Structured Logs & OpenTelemetry Traces",
          "yaml",
          `golden_signals = {
    "latency":    "histogram_quantile(0.95, sum(rate(http_dur_bucket[5m])) by (le))",
    "traffic":    "sum(rate(http_requests_total[5m]))",
    "errors":     "sum(rate(http_requests_total{status=~'5..'}[5m]))",
    "saturation": "db_pool_active / db_pool_max",
}
print("Four Golden Signals PromQL:", list(golden_signals.keys()))`,
          [
            {
              tag: "CONCEPT",
              title: "1. The Four Golden Signals + Histograms (Never Average p95!)",
              explanation:
                "Track Latency, Traffic, Errors, and Saturation via Prometheus. Crucially, you can NEVER mathematically average pre-computed `p95` across Pods (`avg(p95)`)—export raw histogram buckets (`_bucket`) and aggregate globally via `histogram_quantile(0.95, sum(rate(...)) by (le))`!",
              caption: "Metrics (Golden Signals) + Structured JSON Logs + OTel Traces Linked by trace_id",
              keyIdea: "Export histogram buckets for accurate fleet-wide p95/p99 and alert on sustained symptoms (`for: 3m`).",
              whatChanged: [
                "Replaced per-pod `avg(p95)` lies with true `histogram_quantile(0.95, ...)`",
                "Set `for: 3m` on symptom alerts (`5xx > 1%`) to kill 1-second spike false pages",
              ],
              notice: "Route user-facing symptom alerts to pager; route non-urgent capacity warnings (disk 75%) to tickets!",
              zones: [
                { id: "met", label: "Golden Metrics", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "trc", label: "OTel Logs & Traces", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Three Pillars of Observability",
                kind: "cheatsheet",
                rows: [
                  { label: "Metrics", value: "Numbers over Time · Cheap", badge: "What Broke" },
                  { label: "OTel Traces", value: "Span Waterfall · trace_id", badge: "Where Slow" },
                  { label: "JSON Logs", value: "1-Line Events · Scrubbed", badge: "Why Failed" },
                ],
              },
              code: `alert: HighApi5xxRate
expr: sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.01
for: 3m
labels: { severity: page }`,
              activeLines: [2, 3, 4],
              packet: "Symptom Alert 3m",
              telemetry: [
                tm("Fleet p95", "42 ms True", "ok"),
                tm("5xx Rate", "0.02%", "ok"),
                tm("Hold Window", "for: 3m", "ok"),
              ],
              stages: [
                st("prm", "Prometheus", "Sum Buckets", "done"),
                st("al", "for: 3m Gate", "Sustained Only", "active", "No Flap"),
                st("trc", "OTel Trace", "trace_id Link", "done"),
              ],
              inspect: [
                kv("quantile_agg", "histogram_quantile", true),
                kv("alert_hold", "3 minutes"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Structured Single-Line JSON Logs + `trace_id` Correlation",
              explanation:
                "Containers log single-line JSON to `stdout` (`{ ts, level, trace_id, route, duration_ms }`) instead of local rotating files. Propagating W3C `traceparent` across HTTP & queues lets engineers filter ONE `trace_id` across every service in seconds.",
              keyIdea: "Emit 1-line scrubbed JSON logs to `stdout` carrying `trace_id` so logs and OTel traces link seamlessly.",
              whatChanged: [
                "Replaced multi-line `print()` stack traces with 1-line JSON logger",
                "Returned `X-Request-Id` in HTTP error responses for fast support triage",
              ],
              notice: "Scrub `Authorization`, `Cookie`, passwords, and tokens BEFORE emitting logs to `stdout`!",
              code: `{"ts":"2026-05-01T14:20Z","level":"error","trace_id":"tr_98ab41","route":"POST /orders","ms":842}`,
              activeLines: [1],
              packet: "1-Line JSON Log",
              telemetry: [
                tm("Format", "1-Line JSON", "ok"),
                tm("Correlation", "trace_id", "ok"),
                tm("Auth Scrub", "100% Masked", "ok"),
              ],
              stages: [
                st("app", "App stdout", "1-Line JSON", "done"),
                st("col", "OTel / Fluent", "Scrubs PII", "active", "Correlated"),
                st("ui", "Trace + Logs", "1-Click Jump", "done"),
              ],
              inspect: [
                kv("log_target", "stdout JSON", true),
                kv("trace_header", "traceparent"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: High-Cardinality Metric Labels Crashing Prometheus",
              explanation:
                "Putting `user_id`, `order_id`, or raw URLs (`/users/99412`) into Prometheus metric labels creates millions of unique time series in RAM and crashes your monitoring server! Normalize paths to route templates (`/users/:id`) and keep IDs in traces/logs.",
              keyIdea: "Keep Prometheus labels low-cardinality (`route`, `status`, `method`); put unique IDs strictly in logs and traces.",
              whatChanged: [
                "Normalized metric label `route` from `/users/u_99` to `/users/:id`",
                "Active time series dropped from 4.2M to 420 bounded series",
              ],
              notice: "Watch `scrape_samples_scraped`—sudden jumps warn you someone added an unbounded label in a recent PR!",
              code: `# BAD:  http_dur.labels(route="/users/u_99412") -> OOMs TSDB!
# GOOD: normalized route template only
http_dur.labels(route="/users/:id", status="200").observe(ms)`,
              activeLines: [3],
              packet: "Low-Card Guard",
              telemetry: [
                tm("Series Count", "420 Bounded", "ok"),
                tm("Prom RAM", "18% Calm", "ok"),
                tm("OOM Risk", "0%", "ok"),
              ],
              stages: [
                st("bad", "user_id Label", "4.2M Series!", "error", "TSDB OOM"),
                st("nrm", "Route Template", "/users/:id", "active", "Bounded"),
                st("ok", "Stable Prom", "18% RAM", "done"),
              ],
              inspect: [
                kv("label_route", "/users/:id", true),
                kv("cardinality", "Bounded (<500)"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-20-slos-error-budgets-chaos",
          7,
          "SLOs, Error Budgets, Runbooks & Chaos Drills",
          "python",
          `monthly_requests = 10_000_000
slo_target = 0.999  # 99.9% reliability
error_budget_reqs = int(monthly_requests * (1 - slo_target))
print(f"99.9% SLO gives {error_budget_reqs:,} allowed failed requests/month before release freeze!")`,
          [
            {
              tag: "CONCEPT",
              title: "1. SLIs, SLOs & Error Budgets Balance Speed vs Reliability",
              explanation:
                "Aiming for 100% uptime stalls all feature shipping. Instead, pick user-centric SLIs (`% fast successful checkouts`), set a realistic SLO (`99.9%` over 30 days), and treat the remaining `0.1%` as your Error Budget: spend it shipping features fast—freeze risky launches if the budget burns dry!",
              keyIdea: "SLOs measure user happiness; Error Budgets turn 'reliability vs velocity' debates into objective engineering math.",
              whatChanged: [
                "Defined Checkout SLI: `status < 500 AND latency < 500ms`",
                "Set 30-day SLO = 99.9% (~43 min error budget/month)",
              ],
              notice: "Never aim for 99.999% when 99.9% keeps users happy—each extra 'nine' multiplies infra and on-call cost 10x!",
              code: `service_slo:
  sli: "good_requests / total_requests (status < 500 and duration < 500ms)"
  target_30d:   99.9%
  burn_alert:   "14x burn rate over 1h -> P1 Page!"`,
              activeLines: [2, 3, 4],
              packet: "SLO Error Budget",
              telemetry: [
                tm("30d SLO", "99.9%", "ok"),
                tm("Budget Left", "78% Healthy", "ok"),
                tm("Burn Alert", "Multi-Window", "ok"),
              ],
              stages: [
                st("sli", "Measure SLI", "Good / Total", "done"),
                st("slo", "99.9% Target", "78% Budget OK", "active", "Ship Fast"),
                st("brn", "Burn Rate", "Catch Fast Out", "done"),
              ],
              inspect: [
                kv("slo_target", "99.9%", true),
                kv("error_budget_min", "43.2 / month"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Executable Runbooks, Blameless Postmortems & Chaos Drills",
              explanation:
                "When a P1 page fires at 3 AM, the alert links straight to a 5-step Runbook (`check X, run Y, rollback Z`). Monthly Chaos GameDays intentionally kill a Pod, inject 200ms DB lag, or fail over a zone in Staging to prove alerts, retries, and runbooks actually work!",
              keyIdea: "Link every P1 alert to a concise Runbook and validate resilience regularly with controlled Chaos GameDays.",
              whatChanged: [
                "Attached direct Runbook URL + Grafana dashboard link to every P1 alert",
                "Ran Staging Chaos drill killing primary cache node—verified graceful fallback",
              ],
              notice: "Start Chaos experiments small with an instant abort switch and clear steady-state metrics!",
              code: `chaos_experiment:
  target:       staging-orders-cluster
  fault:        "kill 1 AZ + inject 150ms latency to recs-svc"
  hypothesis:   "Checkout p95 stays < 400ms via Bulkhead & Circuit Breaker"`,
              activeLines: [2, 3, 4],
              packet: "Chaos GameDay",
              telemetry: [
                tm("Runbook Link", "Every P1 Alert", "ok"),
                tm("Chaos Drill", "Passed <400ms", "ok"),
                tm("Postmortem", "Blameless RCA", "ok"),
              ],
              stages: [
                st("hyp", "Hypothesis", "p95 < 400ms", "done"),
                st("inj", "Inject Fault", "Kill AZ + Lag", "active", "Controlled"),
                st("vrf", "Verify SLO", "Circuit Held!", "done"),
              ],
              inspect: [
                kv("chaos_verified", "True", true),
                kv("runbook_coverage", "100% P1"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Alerting on Symptoms vs Noisy Causes & Unchecked Toil",
              explanation:
                "Paging engineers at 3 AM because one replica hit 82% CPU when user latency is completely fine causes burnout! Page ONLY on user-impacting SLO burn rates, and automate any repetitive manual alert action (`toil`) within 2 sprints.",
              keyIdea: "Page on user-facing SLO burn; log/ticket internal resource warnings; eliminate repetitive manual toil.",
              whatChanged: [
                "Demoted single-pod CPU 80% pings from Pager to weekly capacity ticket",
                "Cut after-hours on-call pages by 74% with zero missed user outages",
              ],
              notice: "Follow up every outage with a blameless postmortem shipping 1–2 permanent CI or automation guardrails!",
              code: `# Alert Routing Rule:
# User SLO Burn (5xx / p99 spike) -> Page On-Call Immediately
# Single-Pod CPU / Disk 75%       -> Ticket / Capacity Digest`,
              activeLines: [2, 3],
              packet: "Zero Alert Burnout",
              telemetry: [
                tm("Night Pages", "-74% Noise", "ok"),
                tm("User Misses", "0", "ok"),
                tm("Toil Cap", "< 20% Eng", "ok"),
              ],
              stages: [
                st("bad", "CPU 80% Page", "3AM False Wake!", "error", "Burnout"),
                st("slo", "SLO Burn Gate", "Real Pain Only", "active", "74% Less"),
                st("ok", "Blameless RCA", "Permanent Fix", "done"),
              ],
              inspect: [
                kv("page_criterion", "User SLO Burn", true),
                kv("pages_reduced", "74%"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 8,
      title: "Platform Eng & GitOps",
      lessons: [
        makeDevopsLesson(
          "devops-21-internal-developer-platforms",
          8,
          "Internal Developer Platforms (IDP)",
          "yaml",
          `golden_path = {
    "template": "python-fastapi-service",
    "provisions": ["Git Repo + CI", "Helm Chart", "OTel + Alerts", "Managed PG + Vault"],
    "time_to_prod": "15 minutes (self-serve, zero manual tickets!)",
}
print("IDP Golden Path:", golden_path)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Treating Devs as Customers With Self-Serve Golden Paths",
              explanation:
                "Filing 6 ops tickets just to spin up a new microservice, Postgres DB, CI pipeline, and OTel dashboard slows product teams to a crawl. Platform Engineering builds an Internal Developer Platform (IDP) with paved 'Golden Path' templates so devs self-serve production-ready services in 15 minutes!",
              caption: "Developer Self-Serve Portal -> Paved Golden Path Template -> Compliant Prod Service",
              keyIdea: "An IDP makes the secure, observable, compliant way the EASIEST way for product developers.",
              whatChanged: [
                "Launched Developer Portal scaffolding repo + CI + Helm + OTel + Vault in 1 click",
                "Service onboarding time dropped from 3 weeks of tickets to 15 minutes",
              ],
              notice: "Golden Paths should be paved roads, not rigid cages—let teams eject or customize when rare needs arise!",
              zones: [
                { id: "dev", label: "Dev Self-Serve", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "idp", label: "Golden Path Platform", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Before vs After IDP",
                kind: "bars",
                rows: [
                  { label: "Ticket-Driven Ops", value: "3 Weeks · 6 Handoffs", pct: 95, badge: "Bottleneck" },
                  { label: "Self-Serve IDP", value: "15 Min · Guardrails", pct: 12, badge: "100x Faster" },
                ],
              },
              code: `idp_template:
  name: "backend-service-golden-path"
  includes: [github_ci_sha_pinned, helm_pdb_probes, otel_dashboards, vault_oidc]`,
              activeLines: [2, 3],
              packet: "15m Golden Path",
              telemetry: [
                tm("Lead Time", "3w -> 15m", "ok"),
                tm("Tickets", "0 Handoffs", "ok"),
                tm("Defaults", "Secure + OTel", "ok"),
              ],
              stages: [
                st("dev", "Product Dev", "Picks Template", "done"),
                st("idp", "IDP Portal", "Scaffolds All", "active", "15m Ready"),
                st("prd", "Compliant Svc", "OTel + Vault", "done"),
              ],
              inspect: [
                kv("onboarding_min", "15", true),
                kv("baked_in_defaults", "CI, OTel, Vault, PDB"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Ephemeral PR Preview Environments & Scorecards",
              explanation:
                "Instead of fighting over one broken shared Staging server, IDPs spin up a lightweight Ephemeral Preview Environment per PR (`pr-412.preview.internal`) and destroy it on merge—while Service Scorecards track ownership, SLOs, and CVE posture across all teams.",
              keyIdea: "Ephemeral PR environments kill shared-staging bottlenecks; Scorecards keep fleet standards visible.",
              whatChanged: [
                "Provisioned isolated preview URL + seeded DB per open PR automatically",
                "Published Service Catalog Scorecard tracking owner, on-call, and SLO health",
              ],
              notice: "Auto-reap ephemeral PR environments on PR close (or after 48h idle) so preview costs stay tiny!",
              code: `preview_env:
  trigger:    "pull_request opened"
  url:        "https://pr-\${PR_NUM}.preview.internal"
  auto_reap:  "on_pr_close_or_48h_idle"`,
              activeLines: [2, 3, 4],
              packet: "Ephemeral Preview",
              telemetry: [
                tm("Staging Clash", "0", "ok"),
                tm("QA Speed", "Per-PR Link", "ok"),
                tm("Auto-Cleanup", "On Merge", "ok"),
              ],
              stages: [
                st("pr", "PR #412", "Open / Push", "done"),
                st("env", "Preview Env", "Isolated URL", "active", "QA Ready"),
                st("rep", "Auto Reap", "$0 After Merge", "done"),
              ],
              inspect: [
                kv("preview_url", "pr-412.preview.internal", true),
                kv("auto_reap", "On Close"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Building Platform Tools Nobody Wants to Use",
              explanation:
                "Platform teams fail when they build over-engineered custom DSLs in isolation without talking to product developers! Measure Developer Experience (DORA metrics, onboarding time, DevNPS) and treat internal engineers as real product users.",
              keyIdea: "Measure IDP adoption and DORA metrics; solve real developer bottlenecks rather than inventing custom DSLs.",
              whatChanged: [
                "Replaced custom wrapper DSL with standard Terraform + Helm Golden Templates",
                "Tracked DORA Deployment Frequency and Change Failure Rate quarterly",
              ],
              notice: "Use industry-standard tools (Terraform, Helm, OTel) under your Golden Path so engineers build transferable skills!",
              code: `# DORA 4 Key Metrics tracked by Platform Engineering:
# 1. Deployment Frequency   2. Lead Time for Changes
# 3. Change Failure Rate    4. Mean Time to Recovery (MTTR)`,
              activeLines: [2, 3],
              packet: "DORA Metrics",
              telemetry: [
                tm("Deploy Freq", "Daily+", "ok"),
                tm("Change Fail", "< 5%", "ok"),
                tm("Standards", "Open Tools", "ok"),
              ],
              stages: [
                st("bad", "Custom DSL", "Devs Bypass!", "error", "Low Adopt"),
                st("std", "Open Golden", "Helm + TF", "active", "92% Adopt"),
                st("ok", "Elite DORA", "Fast & Safe", "done"),
              ],
              inspect: [
                kv("metrics", "DORA 4", true),
                kv("adoption_pct", "92%"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-22-declarative-gitops-reconciliation",
          8,
          "Declarative GitOps Reconciliation Loops",
          "yaml",
          `git_desired_tag = "sha-9f3a2c1"
cluster_live_tag = "sha-old-111"
if cluster_live_tag != git_desired_tag:
    print(f"GitOps Agent detected drift: {cluster_live_tag} -> reconciling to {git_desired_tag}!")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Push CI vs Pull-Based GitOps (Argo CD / Flux)",
              explanation:
                "In Push CI, GitHub Actions holds admin `kubeconfig` credentials to push into your cluster. In Pull-Based GitOps, an agent INSIDE the cluster (Argo CD / Flux) watches your Git repo continuously—pulling approved changes and auto-healing any manual `kubectl edit` drift!",
              keyIdea: "GitOps puts cluster credentials inside the cluster agent and makes Git the single source of truth.",
              whatChanged: [
                "Removed admin `kubeconfig` secrets from external CI runners",
                "Argo CD inside cluster reconciles `desired (Git)` == `live (K8s)` every 3 minutes",
              ],
              notice: "Separate your App Source Repo from your GitOps Config Repo (or use a dedicated branch) so CI tag updates don't loop infinitely!",
              code: `apiVersion: argoproj.io/v1alpha1
kind: Application
spec:
  source: { repoURL: "https://git.internal/gitops-prod", path: "apps/orders" }
  syncPolicy:
    automated: { prune: true, selfHeal: true }`,
              activeLines: [4, 6],
              packet: "GitOps Pull Loop",
              telemetry: [
                tm("Ext Kubeconfig", "0 Needed", "ok"),
                tm("Self-Heal", "Auto Drift Fix", "ok"),
                tm("Audit Log", "100% Git Commits", "ok"),
              ],
              stages: [
                st("git", "GitOps Repo", "Commit sha-9f3a", "done"),
                st("arg", "Argo CD Pull", "Reconciles State", "active", "Self-Heal"),
                st("k8s", "Live Cluster", "Synced & Clean", "done"),
              ],
              inspect: [
                kv("sync_policy", "prune + selfHeal", true),
                kv("external_kubeconfig", "Removed"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Git-Driven Environment Promotion & Instant `git revert` Rollbacks",
              explanation:
                "Want to promote `sha-9f3a2c1` from Staging to Prod—or roll back a bad release? Just merge or `git revert` a 1-line image tag commit in the GitOps repo! Every change is peer-reviewed, signed, and reconciled deterministically across 1 or 50 clusters.",
              keyIdea: "GitOps makes multi-cluster promotions and rollbacks simple, auditable `git` commits.",
              whatChanged: [
                "Promoted Staging -> Prod via automated PR bumping `prod/values.yaml` tag",
                "Verified `git revert` rolled back Prod across 3 regional clusters cleanly",
              ],
              notice: "Use `ApplicationSet` (Argo) to roll out changes across regional clusters in waves (`canary-cluster` first, then `prod-us`, `prod-eu`)!",
              code: `# Rollback across 3 clusters = 1 auditable Git revert commit:
# - image: registry.internal/orders:sha-bad-222
# + image: registry.internal/orders:sha-good-111`,
              activeLines: [2, 3],
              packet: "Git Revert Rollback",
              telemetry: [
                tm("Multi-Cluster", "3 Regions Synced", "ok"),
                tm("Rollback", "git revert", "ok"),
                tm("SOC 2 Audit", "Native Git Log", "ok"),
              ],
              stages: [
                st("pr", "Git Tag PR", "Staging -> Prod", "done"),
                st("wv1", "Canary Cluster", "Healthy Sync", "active", "Wave 1"),
                st("wv2", "US + EU Fleet", "Converged", "done"),
              ],
              inspect: [
                kv("promotion_mode", "GitOps PR", true),
                kv("rollout_waves", "Canary -> Fleet"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: `prune: true` Accidents & Plaintext Secrets in GitOps",
              explanation:
                "With `automated.prune: true`, accidentally deleting a YAML file or moving a folder in Git deletes live Production Pods/Services immediately! Enable `DeletionProtection` / `Prune=false` on stateful Databases/PVCs—and NEVER commit raw K8s `Secret` YAML into GitOps repos!",
              keyIdea: "Guard stateful PVCs from `prune: true` deletion and encrypt/reference secrets via External Secrets or SealedSecrets.",
              whatChanged: [
                "Annotated StatefulSets & PVCs with `argocd.argoproj.io/sync-options: Prune=false`",
                "Replaced raw `Secret` manifests with `ExternalSecret` pointers to Vault",
              ],
              notice: "Always run `argocd app diff` in PR CI so reviewers see exactly what resources will be modified or pruned!",
              code: `metadata:
  annotations:
    argocd.argoproj.io/sync-options: Prune=false  # Protect stateful PVCs!`,
              activeLines: [3],
              packet: "Prune=false Guard",
              telemetry: [
                tm("PVC Safe", "Prune=false", "ok"),
                tm("Git Secrets", "0 Raw YAML", "ok"),
                tm("PR Diff", "argocd diff", "ok"),
              ],
              stages: [
                st("bad", "Prune Stateful", "Deletes Data!", "error", "Prune Risk"),
                st("grd", "Prune=false", "PVC Protected", "active", "Safe"),
                st("ok", "ExternalSecret", "Vault Synced", "done"),
              ],
              inspect: [
                kv("pvc_prune", "Disabled (Prune=false)", true),
                kv("git_secrets", "ExternalSecret Refs"),
              ],
            },
          ]
        ),
        makeDevopsLesson(
          "devops-23-ai-assisted-safe-deployments",
          8,
          "AI-Assisted Safe Deployments",
          "yaml",
          `ai_deploy_guard = {
    "risk_score": "AI scores PR blast radius + flaky tests + migration lock risk",
    "canary_analysis": "AI compares v2 vs v1 error logs & latency anomalies",
    "human_gate": "Deterministic policy + human approval required for Prod/Rollback",
}
print("Safe AI-in-the-Loop Deployment:", ai_deploy_guard)`,
          [
            {
              tag: "CONCEPT",
              title: "1. AI Risk Scoring, Log Anomaly Triage & Automated Root-Cause",
              explanation:
                "Before merging a high-risk PR, AI models analyze diff blast radius (touched auth/migration files, historical churn) to recommend extra reviewers or smaller canary steps. During Canary rollouts, AI anomaly detectors spot brand-new exception signatures in v2 logs faster than static 5xx thresholds!",
              caption: "AI PR Risk Score -> Canary Log Anomaly Detector -> Deterministic Guardrails + Human Gate",
              keyIdea: "Use AI to spot subtle anomalies and accelerate triage—while keeping deterministic gates in charge of safety.",
              whatChanged: [
                "AI PR analyzer flagged risky migration lock and recommended 5% canary",
                "Canary log clusterer detected new `NullPointer` pattern at 0.2% before 5xx alarm fired",
              ],
              notice: "Never replace deterministic unit/integration tests or PromQL SLO gates with probabilistic AI guesses—layer AI on top!",
              zones: [
                { id: "pre", label: "AI Pre-Deploy Risk", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "run", label: "Canary & Policy Gate", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "AI Roles vs Deterministic Gates",
                kind: "cheatsheet",
                rows: [
                  { label: "PR Risk Advisor", value: "Suggest Reviewers/Canary", badge: "Advisory" },
                  { label: "Log Clusterer", value: "Catch Novel v2 Errors", badge: "Fast Signal" },
                  { label: "Hard Policy Gate", value: "OPA / Tests / PromQL", badge: "Deterministic" },
                ],
              },
              code: `ai_canary_monitor:
  compare: "v2_logs vs v1_baseline_logs"
  new_error_cluster_detected: true
  recommended_action: "HOLD_CANARY_AND_NOTIFY_ONCALL"`,
              activeLines: [2, 3, 4],
              packet: "AI Anomaly Watch",
              telemetry: [
                tm("Novel Error", "Caught @ 0.2%", "ok"),
                tm("PR Risk", "Scored Auto", "ok"),
                tm("Hard Gate", "Deterministic", "ok"),
              ],
              stages: [
                st("pr", "PR Risk AI", "Flags DB Lock", "done"),
                st("can", "Canary AI", "New Error Trace", "active", "0.2% Caught"),
                st("gat", "Policy Gate", "Halt & Alert", "done"),
              ],
              inspect: [
                kv("ai_role", "Advisory + Anomaly", true),
                kv("hard_gates", "Tests + OPA + PromQL"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. AI-Generated Post-Incident Summaries & Safe Rollback Copilots",
              explanation:
                "During a 3 AM outage, an AI Incident Copilot correlates recent GitOps commits, error stack traces, and OTel slow spans into a 5-bullet hypothesis—and proposes a concrete `git revert` PR for the human Incident Commander to approve in 1 click!",
              keyIdea: "AI Copilots compress incident triage from 30 minutes of tab-hopping to 2 minutes—with human-in-the-loop execution.",
              whatChanged: [
                "Incident Copilot linked `sha-9f3a2c1` to sudden Redis timeout spike",
                "Prepared verified `git revert` PR waiting for 1-click IC approval",
              ],
              notice: "Scrub all PII, customer tokens, and secrets BEFORE sending logs or traces to any LLM summarizer!",
              code: `incident_copilot:
  evidence_correlated: ["commit sha-9f3a2c1", "redis_timeout_span", "sentry_412"]
  proposed_action:     "git revert sha-9f3a2c1 (Awaiting IC Approval)"
  pii_scrubbed:        true`,
              activeLines: [2, 3, 4],
              packet: "1-Click Copilot",
              telemetry: [
                tm("Triage Time", "30m -> 2m", "ok"),
                tm("Human Gate", "1-Click Approve", "ok"),
                tm("PII Scrubbed", "100%", "ok"),
              ],
              stages: [
                st("cor", "Correlate AI", "Git + OTel + Logs", "done"),
                st("pr", "Draft Revert", "Clean PR Ready", "active", "Human Gate"),
                st("ok", "IC Approves", "Safe Rollback", "done"),
              ],
              inspect: [
                kv("execution_mode", "Human-Approved PR", true),
                kv("pii_redacted", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Autonomous AI Prod Writes Without Deterministic Policy",
              explanation:
                "Letting an autonomous AI agent run `kubectl delete`, `terraform apply`, or bypass branch protection straight against Production without OPA/policy guardrails and human approval can turn one hallucination into a multi-region outage!",
              keyIdea: "Keep AI agents read-only or PR-proposing in Production; enforce all mutating actions via OPA + GitOps + Human Gates.",
              whatChanged: [
                "Restricted AI SRE agent IAM strictly to read-only telemetry + draft PR creation",
                "Enforced OPA policy blocking unreviewed automated Prod mutations",
              ],
              notice: "Audit and log every AI agent suggestion and approval just like human change management for SOC 2!",
              code: `ai_agent_guardrails:
  prod_mutations:      "DENY_DIRECT (Must open GitOps PR + Human Approve)"
  opa_policy_enforce:  true
  audit_trail:         "Log prompt, evidence, and human approver"`,
              activeLines: [2, 3, 4],
              packet: "Human-in-the-Loop",
              telemetry: [
                tm("Direct Mutate", "Blocked OPA", "ok"),
                tm("Agent Scope", "Read + Draft PR", "ok"),
                tm("SOC 2 Audit", "100% Logged", "ok"),
              ],
              stages: [
                st("bad", "Auto-Apply AI", "Hallucination!", "error", "Outage Risk"),
                st("opa", "OPA + GitOps", "Draft PR Only", "active", "Human Gate"),
                st("ok", "Safe AI Ops", "Fast & Audited", "done"),
              ],
              inspect: [
                kv("direct_prod_write", "DENIED", true),
                kv("policy_engine", "OPA + GitOps PR"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};

export const APPLIED_INFRA_TRACKS: Record<
  "backend" | "devops",
  VisualTrack<AppliedVisualLesson>
> = {
  backend: BACKEND_TRACK,
  devops: DEVOPS_TRACK,
};
