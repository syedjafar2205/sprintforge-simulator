import type {
  AppliedStep,
  AppliedVisualLesson,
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

type SimpleStepInput = {
  tag?: AppliedStep["tag"];
  title: string;
  explanation: string;
  notice?: string;
  code: string;
  packet: string;
  stages: AppliedStep["stages"];
  telemetry: TelemetryCardSpec[];
  inspect?: Array<{ key: string; val: string; highlight?: boolean }>;
};

function makeCoreLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  steps: [SimpleStepInput, SimpleStepInput, SimpleStepInput]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "core_cs",
    id,
    moduleNumber,
    title,
    codeLang,
    steps: steps.map((s, idx) => ({
      tag: s.tag ?? (idx === 0 ? "CONCEPT" : idx === 1 ? "FLOW" : "WATCH OUT"),
      title: s.title,
      explanation: s.explanation,
      ...(s.notice ? { notice: s.notice } : {}),
      code: s.code,
      activeLines: s.code.includes("\n") ? [1, 2] : [1],
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect ?? [
        kv("stage", s.stages[1]?.label ?? "Active", true),
        kv("interview_focus", "Verified ✓"),
      ],
    })),
  };
}

export const CORE_CS_VISUAL_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "core_cs",
  name: "Core CS (OS, DBMS, CN & OOPs)",
  tagline:
    "Master the 4 subjects every placement interview tests: Operating Systems, DBMS, Networks & OOPs visually",
  color: "lavender",
  modules: [
    {
      moduleNumber: 1,
      title: "Operating Systems (Processes, Scheduling, Deadlocks & Paging)",
      lessons: [
        makeCoreLesson("cs-00-what-are-os-dbms-cn-oop", 1, "What Are Operating Systems, Databases, Networks & OOP?", "javascript", [
          {
            title: "1. The 4 Core CS Pillars Behind Every Real Software Application",
            explanation:
              "Every time a user taps Buy on ShopFast, four systems work together: the Operating System (OS) runs programs on CPU/RAM, Computer Networks (CN) carry packets safely over HTTPS, the DBMS saves orders permanently, and OOP organizes application code cleanly.",
            notice: "Placement interviews test these 4 pillars because every real backend outage touches at least one of them!",
            code: `// 1. OS: Gives CPU & RAM to running app processes
// 2. CN: Routes browser HTTPS request to server IP
// 3. DBMS: Saves order safely on disk (ACID)
// 4. OOP: Models Order, Cart & Payment cleanly`,
            packet: "4 Core Pillars",
            stages: [
              st("cn", "Network (CN)", "Carries HTTPS request", "done"),
              st("os", "OS Kernel", "Schedules CPU & RAM", "active", "Runtime"),
              st("db", "DBMS + OOP", "Clean code + safe disk", "done"),
            ],
            telemetry: [tm("OS", "CPU & RAM"), tm("DBMS", "Safe Disk Data"), tm("CN + OOP", "Packets & Design")],
          },
          {
            title: "2. How OS, DBMS, Networks & OOP Fit Into One Request",
            explanation:
              "When StudentPortal opens a lesson: Network (DNS + TCP) delivers the request -> OS wakes a worker thread -> OOP service objects validate rules -> DBMS fetches stored records safely without losing data even if power cuts.",
            code: `class OrderService { // OOP: bundles data + validation logic
  checkout(cart) { return db.saveAtomic(cart); } // DBMS + OS
}`,
            packet: "End-to-End Flow",
            stages: [
              st("net", "DNS + TCP", "Finds & connects server", "done"),
              st("oop", "OOP Service", "Encapsulates app rules", "active"),
              st("dbms", "ACID DBMS", "Persists safely", "done"),
            ],
            telemetry: [tm("Latency", "~25 ms"), tm("Data Safety", "ACID"), tm("Code Reuse", "OOP Modular")],
          },
          {
            title: "3. Watch Out: Never Treat Core CS as Memorized Definitions Alone",
            explanation:
              "Memorizing 'ACID' or 'Deadlock' word-for-word fails follow-up questions. Connect every concept to a real bug: why double-charging needs DBMS locks, why infinite loops freeze OS threads, and why TCP prevents dropped packets.",
            code: `// Always tie theory -> real failure mode:
// OS Deadlock = two workers stuck waiting on each other forever`,
            packet: "Theory -> Real Bug",
            stages: [
              st("th", "Concept", "Deadlock / Index / TCP", "done"),
              st("bg", "Real Bug", "Hung API / Slow Page", "active"),
              st("fx", "Root Fix", "Lock order / Index ✓", "done"),
            ],
            telemetry: [tm("Interview Mode", "Problem Solving"), tm("Memorize Only", "Avoid"), tm("Readiness", "High ✓")],
          },
        ]),
        makeCoreLesson("cs-01-process-vs-thread", 1, "Process vs Thread & Context Switch", "javascript", [
          {
            title: "1. Process Isolation vs Shared Heap",
            explanation:
              "A Process gets its own isolated virtual memory space. Threads inside the same process share Heap & Globals but keep separate Stacks & Registers.",
            notice: "Interview line: 'Processes crash independently; threads share memory safely only with locks.'",
            code: `Process A [PID 101]: Heap 0x1000.. | Thread1(Stack) + Thread2(Stack)\nProcess B [PID 202]: Separate Virtual Address Space`,
            packet: "Isolated Memory",
            stages: [
              st("p", "Process PCB", "Own Memory + File Table", "done"),
              st("t", "Worker Threads", "Share Heap · Own Stack", "active", "Shared"),
              st("s", "Context Switch", "Save PC + Registers", "idle"),
            ],
            telemetry: [tm("Switch Cost", "~100us vs ~5us"), tm("Memory", "Shared Heap"), tm("Crash Scope", "Process")],
          },
          {
            title: "2. Context Switch & PCB Save",
            explanation:
              "Switching processes flushes the TLB cache and reloads page tables; switching threads inside one process keeps the memory map hot.",
            code: `save_registers(curr_pcb);\nload_registers(next_pcb); // same CR3 page root if thread!`,
            packet: "PCB Swap",
            stages: [
              st("p", "Pause Thread 1", "Push Registers to TCB", "done"),
              st("t", "CPU Scheduler", "Pick Next Ready Thread", "active", "Hot TLB"),
              st("s", "Resume Thread 2", "Restore Stack Pointer", "done"),
            ],
            telemetry: [tm("TLB Flush", "Avoided!"), tm("Speedup", "10x-20x"), tm("Overhead", "Minimal")],
          },
          {
            title: "3. Watch Out: Unbounded Thread Spawning",
            explanation:
              "Creating 10,000 raw OS threads burns GBs in stack memory and thrashes CPU time on context switches. Production APIs use fixed Thread Pools or Event Loops.",
            code: `Executors.newFixedThreadPool(16); // Bounded workers`,
            packet: "Thread Pool Guard",
            stages: [
              st("p", "Task Queue", "10,000 Incoming Jobs", "active"),
              st("t", "Bounded Pool", "16 Active Threads", "done", "~1 MB/thread"),
              st("s", "Throughput", "Zero CPU Thrashing", "done"),
            ],
            telemetry: [tm("Stack Used", "16 MB total"), tm("Context Thrash", "0%", "ok"), tm("Latency", "Stable")],
          },
        ]),
        makeCoreLesson("cs-02-cpu-scheduling", 1, "CPU Scheduling (FCFS, SJF & Round Robin)", "javascript", [
          {
            title: "1. Convoy Effect in FCFS",
            explanation:
              "First-Come-First-Served stalls tiny 2ms API requests behind one heavy 200ms video job, spiking average wait time.",
            code: `ReadyQueue = [Job_200ms, Job_2ms, Job_2ms]\nAvg Wait (FCFS) = (0 + 200 + 202)/3 = 134ms`,
            packet: "Convoy Delay",
            stages: [
              st("q", "Heavy Job First", "Holds CPU 200ms", "error", "Convoy!"),
              st("w", "2ms Requests Wait", "Stuck Behind Long Task", "idle"),
              st("d", "Avg Wait Time", "134 ms High Wait", "error"),
            ],
            telemetry: [tm("Algo", "FCFS"), tm("Preemptive", "No"), tm("Avg Wait", "134 ms", "warn")],
          },
          {
            title: "2. Round Robin Time Quantum",
            explanation:
              "Round Robin gives every ready task a fair slice (quantum q=10ms). If unfinished, it goes to the back of the Ready Queue so UI/APIs stay snappy.",
            code: `quantum = 10ms;\nwhile (ready) { run(p, 10); if (rem > 0) ready.push(p); }`,
            packet: "10ms Quantum",
            stages: [
              st("q", "Ready Queue", "Interactive + Batch", "done"),
              st("w", "CPU Time Slice", "10ms Preempt Timer", "active", "Fair"),
              st("d", "Tail Re-Queue", "Zero Starvation ✓", "done"),
            ],
            telemetry: [tm("Quantum", "10 ms"), tm("Starvation", "None"), tm("Response", "Fast")],
          },
          {
            title: "3. Watch Out: Choosing Quantum Too Small",
            explanation:
              "If time quantum is 0.1ms while context switch takes 0.05ms, 33% of your CPU is wasted purely swapping tasks! Always tune quantum >> switch time.",
            code: `if (quantum <= switchOverhead) cpuEfficiencyDrops();`,
            packet: "Quantum Tuning",
            stages: [
              st("q", "q = 10ms Ideal", "Low Context Waste", "done", "Healthy"),
              st("w", "q = 0.1ms Trap", "High Switch Overhead", "error", "Waste"),
              st("d", "Multi-Level", "OS Boosts Interactive", "done"),
            ],
            telemetry: [tm("Switch Ratio", "< 2%"), tm("Policy", "MLFQ"), tm("Throughput", "98%")],
          },
        ]),
        makeCoreLesson("cs-03-deadlocks-coffman", 1, "Deadlocks & The 4 Coffman Conditions", "javascript", [
          {
            title: "1. Classic Circular Lock Deadlock",
            explanation:
              "Thread 1 holds Lock A and waits for Lock B. Thread 2 holds Lock B and waits for Lock A. Neither ever moves again!",
            code: `T1: lock(A); -> wants lock(B)\nT2: lock(B); -> wants lock(A) // DEADLOCK!`,
            packet: "Circular Wait",
            stages: [
              st("t1", "Thread 1", "Holds A · Needs B", "error", "Blocked"),
              st("t2", "Thread 2", "Holds B · Needs A", "error", "Blocked"),
              st("dl", "Cycle Detected", "4/4 Conditions Met", "error"),
            ],
            telemetry: [tm("Mutual Excl", "True"), tm("Hold & Wait", "True"), tm("Circular Wait", "Deadlock!", "bad")],
          },
          {
            title: "2. Break 1 Condition to Prevent Deadlock",
            explanation:
              "All 4 Coffman conditions (Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait) must hold simultaneously. Enforce global Lock Ordering (always lock lower ID first) to break Circular Wait!",
            code: `const [first, second] = idA < idB ? [A, B] : [B, A];\nlock(first); lock(second); // Zero cycles!`,
            packet: "Ordered Locks",
            stages: [
              st("t1", "Thread 1", "Locks A -> then B", "done"),
              st("t2", "Thread 2", "Locks A -> then B", "active", "Same Order"),
              st("dl", "Cycle Broken", "Zero Deadlocks ✓", "done"),
            ],
            telemetry: [tm("Lock Order", "Ascending"), tm("Circular Wait", "Broken", "ok"), tm("Safe", "100%")],
          },
          {
            title: "3. Watch Out: Banker's & Lock Timeouts",
            explanation:
              "In databases & microservices, always pair lock ordering with tryLock timeouts so transient contention rolls back instead of hanging connections forever.",
            code: `if (!lock.tryAcquire(500)) throw new RetryLaterException();`,
            packet: "Timeout Guard",
            stages: [
              st("t1", "Acquire Lock", "500ms Budget", "active"),
              st("t2", "Conflict?", "Abort & Backoff cleanly", "done"),
              st("dl", "DB Pool Healthy", "Zero Hung Workers", "done"),
            ],
            telemetry: [tm("Timeout", "500 ms"), tm("Recovery", "Auto-Retry"), tm("Uptime", "100%")],
          },
        ]),
        makeCoreLesson("cs-04-paging-virtual-memory", 1, "Paging, TLB Cache & Page Faults", "javascript", [
          {
            title: "1. Virtual Address -> Frame Translation",
            explanation:
              "Programs see contiguous Virtual Addresses. The MMU splits addresses into [Page # | Offset] and translates Page # -> Physical RAM Frame # using the Page Table.",
            code: `VirtualAddr = (Page 7, Offset 0x40)\nMMU PageTable[7] -> Physical Frame 19 -> RAM[19 * 4KB + 0x40]`,
            packet: "Page -> Frame",
            stages: [
              st("va", "Virtual Address", "Page 7 | Offset 40", "done"),
              st("tlb", "TLB Fast Cache", "Checks Recent Pages", "active", "1ns Hit"),
              st("ram", "Physical RAM", "Frame 19 Read", "done"),
            ],
            telemetry: [tm("Page Size", "4 KB"), tm("TLB Lookup", "~1 ns"), tm("Fragmentation", "0 External")],
          },
          {
            title: "2. Page Fault: RAM Miss -> Disk Swap",
            explanation:
              "When valid bit = 0 (page isn't in RAM yet), the CPU triggers a Page Fault trap, loads the 4KB page from SSD into a free RAM frame, updates the table, and retries.",
            code: `if (!pte.present) { loadPageFromDisk(vpn); pte.present = 1; retry(); }`,
            packet: "Page Fault Trap",
            stages: [
              st("va", "MMU Check", "Present Bit = 0!", "error", "Trap"),
              st("tlb", "OS Page Handler", "Read 4KB from SSD", "active"),
              st("ram", "Resume App", "Bit=1 · Retry Ok", "done"),
            ],
            telemetry: [tm("RAM Hit", "~100 ns"), tm("Disk Fault", "~100 us", "warn"), tm("Policy", "LRU Evict")],
          },
          {
            title: "3. Watch Out: Memory Thrashing",
            explanation:
              "If active apps need more pages than physical RAM holds, the OS spends 99% of time swapping pages to disk (thrashing). Keep working sets inside RAM!",
            code: `WorkingSet > PhysicalRAM => CPU Utilization drops near 0%`,
            packet: "Thrashing Alert",
            stages: [
              st("va", "Heavy Swap", "Disk I/O 100% Busy", "error", "Thrash"),
              st("tlb", "CPU Stalled", "Waiting on Page Faults", "error"),
              st("ram", "Cap Concurrency", "Fit Working Set in RAM", "done"),
            ],
            telemetry: [tm("Fault Rate", "Low < 1%"), tm("CPU Usage", "Optimal"), tm("Health", "Stable")],
          },
        ]),
      ],
    },
    {
      moduleNumber: 2,
      title: "DBMS Internals (Normalization, ACID, B+ Trees & Isolation)",
      lessons: [
        makeCoreLesson("cs-05-normalization", 2, "1NF, 2NF, 3NF & BCNF Normalization", "javascript", [
          {
            title: "1. 1NF & 2NF: Remove Comma Lists & Partial Keys",
            explanation:
              "1NF requires atomic columns (no 'Java,SQL' CSV in one cell). 2NF removes partial dependencies on composite primary keys.",
            code: `-- Bad 1NF: (order_id, items='Shirt,Shoes')\n-- Good 1NF: order_items(order_id, item_id, qty)`,
            packet: "Atomic Columns",
            stages: [
              st("n1", "Unnormalized", "Comma CSV & Repeats", "error"),
              st("n2", "1NF & 2NF", "Atomic + Full Key Dep", "active", "Clean"),
              st("n3", "Update Anomaly", "Eliminated ✓", "done"),
            ],
            telemetry: [tm("Form", "1NF -> 2NF"), tm("Repeats", "Removed"), tm("Integrity", "High")],
          },
          {
            title: "2. 3NF & BCNF: Zero Transitive Dependencies",
            explanation:
              "In 3NF, every non-key attribute depends ONLY on the Primary Key ('the key, the whole key, and nothing but the key' — no city depending on pincode inside Users).",
            code: `-- Users(id, name, pincode)\n-- PinLocations(pincode PK, city, state) // 3NF clean!`,
            packet: "3NF Split",
            stages: [
              st("n1", "Transitive Trap", "id -> pincode -> city", "error"),
              st("n2", "Extract Lookup", "PinLocations(pincode)", "active", "3NF"),
              st("n3", "Consistent", "Update City in 1 Row", "done"),
            ],
            telemetry: [tm("Form", "3NF / BCNF"), tm("Duplicate City", "None"), tm("Storage", "Compact")],
          },
          {
            title: "3. Watch Out: Intentional Read Denormalization",
            explanation:
              "Over-normalizing analytics tables into 10 JOINs hurts read latency. Companies normalize OLTP write tables to 3NF, then denormalize read snapshots (like storing price_at_purchase).",
            code: `order_items(..., price_paise_snapshot INT NOT NULL);`,
            packet: "OLTP vs Read",
            stages: [
              st("n1", "Core Write DB", "3NF Zero Anomalies", "done"),
              st("n2", "Price Snapshot", "Historical Audit Safe", "done", "Smart"),
              st("n3", "Zero Extra Joins", "Fast Receipt Read", "done"),
            ],
            telemetry: [tm("Writes", "3NF Safe"), tm("Receipts", "Immutable"), tm("Reads", "< 2 ms")],
          },
        ]),
        makeCoreLesson("cs-06-acid-transactions", 2, "ACID Transactions & Write-Ahead Logs", "javascript", [
          {
            title: "1. Atomicity: All Steps Succeed or Rollback",
            explanation:
              "A UPI transfer debits Sender and credits Receiver. If credit fails mid-way, Atomicity rolls back the debit so ₹0 disappears.",
            code: `BEGIN;\nUPDATE wallets SET paise = paise - 500 WHERE id = 1;\nUPDATE wallets SET paise = paise + 500 WHERE id = 2;\nCOMMIT;`,
            packet: "All-or-Nothing",
            stages: [
              st("tx", "BEGIN TX", "Lock Sender & Receiver", "done"),
              st("wal", "Write-Ahead Log", "Flush WAL to Disk First", "active", "Durable"),
              st("db", "COMMIT", "Both Rows Atomic ✓", "done"),
            ],
            telemetry: [tm("Atomicity", "All or 0"), tm("Durability", "WAL fsync"), tm("Consistency", "₹ Preserved")],
          },
          {
            title: "2. Durability via Write-Ahead Log (WAL)",
            explanation:
              "Before modifying data pages on disk, PostgreSQL appends changes sequentially to the WAL. Even on sudden power loss, reboot replays WAL cleanly.",
            code: `-- Crash right after COMMIT?\n-- On restart, DB replays committed LSN records from WAL!`,
            packet: "WAL Replay",
            stages: [
              st("tx", "Append WAL", "Fast Sequential Write", "done"),
              st("wal", "Power Crash!", "RAM Cache Lost", "error", "Recovery"),
              st("db", "WAL Replay", "Zero Data Loss ✓", "done"),
            ],
            telemetry: [tm("Disk I/O", "Sequential"), tm("Crash Safety", "100%"), tm("Lost Commits", "0")],
          },
          {
            title: "3. Watch Out: Partial Updates Outside Transactions",
            explanation:
              "Sending two separate auto-committed SQL queries from Node/Java without BEGIN/COMMIT breaks Atomicity if your server restarts between query 1 and query 2.",
            code: `await db.transaction(async (tx) => { await debit(tx); await credit(tx); });`,
            packet: "TX Boundary",
            stages: [
              st("tx", "Auto-Commit", "Risk Half-Transfer!", "error"),
              st("wal", "Wrap BEGIN", "Single TX Boundary", "active"),
              st("db", "Safe Commit", "Invariant Enforced", "done"),
            ],
            telemetry: [tm("Double Spend", "Blocked"), tm("Partial Write", "Rolled Back"), tm("Audit", "Clean")],
          },
        ]),
        makeCoreLesson("cs-07-btree-indexes", 2, "B+ Tree Indexes vs Full Table Scan", "javascript", [
          {
            title: "1. Sequential Scan O(N) vs B+ Tree O(log N)",
            explanation:
              "Without an index, finding email='a@x.com' scans all 1,000,000 rows one by one. A B+ Tree jumps from Root -> Branch -> Leaf in just 3–4 hops!",
            code: `CREATE INDEX idx_users_email ON users(email);\n-- Scans ~3 tree nodes instead of 1,000,000 rows!`,
            packet: "3-Hop Lookup",
            stages: [
              st("r", "B+ Tree Root", "Compare Key Range", "done"),
              st("b", "Internal Node", "Pick Child Pointer", "active", "3 Hops"),
              st("l", "Leaf Node", "Direct Heap Row Ptr", "done"),
            ],
            telemetry: [tm("Tree Height", "3 Levels"), tm("Latency", "1.4 ms"), tm("Rows Read", "1 vs 1M")],
          },
          {
            title: "2. Composite Index Left-Prefix Rule",
            explanation:
              "An index on (user_id, created_at) speeds up WHERE user_id = 7 ORDER BY created_at DESC, AND WHERE user_id = 7 — but CANNOT use the index for WHERE created_at > ... alone!",
            code: `CREATE INDEX idx_orders_user_date ON orders(user_id, created_at);`,
            packet: "Leftmost Prefix",
            stages: [
              st("r", "user_id = 7", "Uses Index Leading Col", "done", "Fast"),
              st("b", "+ created_at", "Sorted Range Scan", "done"),
              st("l", "created_at Only", "Falls Back to SeqScan!", "error"),
            ],
            telemetry: [tm("Column Order", "High Card First"), tm("Range Sort", "Free"), tm("Miss Case", "Skip Col 1")],
          },
          {
            title: "3. Watch Out: Too Many Indexes Slow Down INSERTs",
            explanation:
              "Every INSERT/UPDATE/DELETE must update EVERY index on that table. Only index columns actually queried in hot WHERE / JOIN / ORDER BY clauses.",
            code: `-- Balance: 3-4 targeted indexes per busy table, not 15!`,
            packet: "Write Overhead",
            stages: [
              st("r", "INSERT Row", "Write Heap Tuple", "done"),
              st("b", "Update Indexes", "Must Touch B+ Trees", "active", "Cost"),
              st("l", "Prune Unused", "Keep Hot Indexes Only", "done"),
            ],
            telemetry: [tm("Read Gain", "500x"), tm("Write Cost", "+1 hop/idx"), tm("Best Practice", "Minimal")],
          },
        ]),
        makeCoreLesson("cs-08-isolation-levels", 2, "Isolation Levels, Dirty & Phantom Reads", "javascript", [
          {
            title: "1. Dirty Read vs Non-Repeatable vs Phantom",
            explanation:
              "Dirty Read sees uncommitted data that rolls back. Non-Repeatable sees a row change mid-TX. Phantom sees brand-new rows appear for the same WHERE filter.",
            code: `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;`,
            packet: "Snapshot Guard",
            stages: [
              st("d", "Read Uncommitted", "SQL-92 Allows Dirty (PG: no dirty)", "error"),
              st("rc", "Read Committed", "Default · Fresh Snapshot/Stmt", "active", "PG Default"),
              st("rr", "Repeatable/Serial", "PG RR: Snapshot (write skew possible) | Serial: SSI", "done"),
            ],
            telemetry: [tm("Dirty Read", "Blocked"), tm("PG Default", "Read Comm"), tm("MVCC", "Lock-Free Reads")],
          },
          {
            title: "2. MVCC: Readers Don't Block Writers",
            explanation:
              "PostgreSQL uses Multi-Version Concurrency Control (MVCC): each row tracks xmin/xmax TX versions so SELECT reads a clean snapshot while UPDATE writes a new row version.",
            code: `-- Reader sees tuple version valid at snapshot TX=100\n-- Writer creates new tuple version TX=101`,
            packet: "MVCC Versions",
            stages: [
              st("d", "TX 100 Read", "Reads Version v1", "done", "No Lock"),
              st("rc", "TX 101 Write", "Appends Version v2", "done"),
              st("rr", "Zero Blocking", "High Read Concurrency", "done"),
            ],
            telemetry: [tm("Read Locks", "0"), tm("Version Meta", "xmin / xmax"), tm("GC", "VACUUM")],
          },
          {
            title: "3. Watch Out: Lost Update on Wallet Balance",
            explanation:
              "Two checkouts reading balance=500 under Read Committed both calculate 500-200=300! Fix financial counters using atomic SQL `balance = balance - 200` or `SELECT FOR UPDATE`.",
            code: `UPDATE wallets SET paise = paise - 200 WHERE id = 1 AND paise >= 200;`,
            packet: "Atomic Guard",
            stages: [
              st("d", "Read-Then-Write", "Race Condition Trap!", "error"),
              st("rc", "Atomic WHERE", "Single Row Lock Guard", "done", "Safe"),
              st("rr", "Balance Exact", "Zero Negative Debt ✓", "done"),
            ],
            telemetry: [tm("Race Bug", "Prevented"), tm("Constraint", "CHECK >= 0"), tm("Safety", "Bank-Grade")],
          },
        ]),
      ],
    },
    {
      moduleNumber: 3,
      title: "Computer Networks (OSI/TCP, Handshake, DNS/TLS & Load Balancing)",
      lessons: [
        makeCoreLesson("cs-09-osi-tcp-ip", 3, "OSI 7 Layers & Packet Encapsulation", "javascript", [
          {
            title: "1. Top-Down Encapsulation Across Layers",
            explanation:
              "Your JSON payload gains headers at each layer going down: App (HTTP) -> Transport (TCP Port) -> Network (IP Src/Dst) -> Data Link (MAC) -> Physical wire.",
            code: `[MAC Hdr | [IP Hdr | [TCP Port 443 | HTTP GET /api/items]]]`,
            packet: "Encapsulate",
            stages: [
              st("app", "L7 App (HTTP)", "JSON + Headers", "done"),
              st("trn", "L4 Transport", "TCP Src/Dst Ports", "active", "Ports"),
              st("net", "L3 Network (IP)", "Src/Dst IP Routing", "done"),
            ],
            telemetry: [tm("L7 Protocol", "HTTPS"), tm("L4 Header", "TCP/UDP"), tm("L3 Route", "IPv4/IPv6")],
          },
          {
            title: "2. Router (L3) vs Switch (L2) Forwarding",
            explanation:
              "A Switch forwards frames inside a LAN using MAC addresses (Layer 2). A Router forwards packets across networks/internet using IP tables (Layer 3).",
            code: `LAN Hop: Switch checks MAC Table (L2)\nInternet Hop: Router checks IP Prefix (L3)`,
            packet: "L2 vs L3 Hop",
            stages: [
              st("app", "MAC Hop (L2)", "Inside Local LAN", "done"),
              st("trn", "Gateway Router", "L3 IP Longest Prefix", "active"),
              st("net", "Target Server", "Decapsulates Up L3->L7", "done"),
            ],
            telemetry: [tm("Switch Layer", "Layer 2 MAC"), tm("Router Layer", "Layer 3 IP"), tm("NAT", "L3+L4 Port")],
          },
          {
            title: "3. Watch Out: Confusing Ports & Protocols",
            explanation:
              "Know default interview ports cold: HTTP=80, HTTPS=443, SSH=22, DNS=53, PostgreSQL=5432, Redis=6379.",
            code: `HTTPS:443 (TLS) | DNS:53 (UDP/TCP) | Postgres:5432 | SSH:22`,
            packet: "Port Cheat",
            stages: [
              st("app", "443 / 80 Web", "TLS Encrypted Web", "done"),
              st("trn", "53 DNS Lookup", "Fast UDP Queries", "done"),
              st("net", "5432 Postgres", "Private Subnet Only!", "done", "Firewalled"),
            ],
            telemetry: [tm("HTTPS", "Port 443"), tm("DNS", "Port 53"), tm("DB Exposure", "Private Only")],
          },
        ]),
        makeCoreLesson("cs-10-tcp-handshake-udp", 3, "TCP 3-Way Handshake vs UDP", "javascript", [
          {
            title: "1. SYN -> SYN-ACK -> ACK Connection Setup",
            explanation:
              "Before sending 1 byte of HTTP, TCP confirms both sides can send and receive sequence numbers across 1 full Round-Trip Time (RTT).",
            code: `Client -> SYN (seq=x) -> Server\nServer -> SYN-ACK (seq=y, ack=x+1) -> Client\nClient -> ACK (ack=y+1) -> Connected!`,
            packet: "3-Way Sync",
            stages: [
              st("c", "1. Client SYN", "Seq = 100", "done"),
              st("s", "2. Server SYN-ACK", "Seq=500, Ack=101", "active", "1 RTT"),
              st("a", "3. Client ACK", "Established · Send Data", "done"),
            ],
            telemetry: [tm("Setup Cost", "1 RTT"), tm("Reliable", "ACK + Retry"), tm("Order", "Guaranteed")],
          },
          {
            title: "2. Reliable TCP vs Low-Latency UDP",
            explanation:
              "TCP retransmits dropped packets and enforces strict order (great for APIs/payments). UDP sends datagrams immediately with no handshake (ideal for DNS, Zoom, Gaming, QUIC).",
            code: `API/Payments -> TCP (Zero dropped bytes)\nVideo Call/DNS -> UDP (Skip head-of-line stall)`,
            packet: "TCP vs UDP",
            stages: [
              st("c", "TCP Stream", "ACK + Congestion Ctrl", "done"),
              st("s", "UDP Datagram", "Zero Handshake Latency", "done", "Fast"),
              st("a", "HTTP/3 QUIC", "Best of Both on UDP!", "done"),
            ],
            telemetry: [tm("TCP Header", "20 bytes"), tm("UDP Header", "8 bytes"), tm("Head-of-Line", "UDP Avoids")],
          },
          {
            title: "3. Watch Out: TIME_WAIT & Connection Exhaustion",
            explanation:
              "Opening a brand-new TCP + TLS socket per API call stalls latency and exhausts ephemeral ports (TIME_WAIT). Use HTTP Keep-Alive & DB Connection Pooling!",
            code: `Keep-Alive: Reuse open TCP+TLS socket across 100s of requests`,
            packet: "Reuse Socket",
            stages: [
              st("c", "New Socket/Req", "3-Way + TLS Each Time", "error"),
              st("s", "Keep-Alive Pool", "0 RTT Setup on Reuse", "done", "Pooled"),
              st("a", "p99 Latency", "Drops 65% Immediately", "done"),
            ],
            telemetry: [tm("Reuse RTT", "0 ms"), tm("Sockets Saved", "99%"), tm("Pattern", "Keep-Alive")],
          },
        ]),
        makeCoreLesson("cs-11-dns-http-tls", 3, "DNS Resolution, HTTP Status & TLS", "javascript", [
          {
            title: "1. Recursive DNS Hierarchy",
            explanation:
              "Browser checks OS/Edge DNS cache first. On miss, Resolver queries Root (.) -> TLD (.in) -> Authoritative NS (roleloop.in) -> caches A record for TTL seconds.",
            code: `Browser -> Recursive Resolver -> Root(.) -> .in TLD -> Authoritative NS -> IP`,
            packet: "DNS Chain",
            stages: [
              st("d1", "Local/Edge Cache", "Instant Hit if Cached", "done"),
              st("d2", "Root -> .in TLD", "Finds Name Server", "active", "Cache Miss"),
              st("d3", "Authoritative", "Returns IP + TTL 300s", "done"),
            ],
            telemetry: [tm("Cached Hit", "~5 ms"), tm("Cold Lookup", "~45 ms"), tm("Record", "A / AAAA / CNAME")],
          },
          {
            title: "2. TLS Handshake & Symmetric Session Key",
            explanation:
              "TLS verifies the server's X.509 certificate, exchanges keys safely using asymmetric ECDHE, then encrypts all traffic fast with symmetric AES-GCM.",
            code: `1. Verify Server Cert Chain -> 2. Key Exchange -> 3. AES-GCM Encrypted Data`,
            packet: "TLS Encrypted",
            stages: [
              st("d1", "Cert Verify", "Trusted CA Signature", "done"),
              st("d2", "ECDHE Key Share", "Derive Shared Secret", "active", "Forward Secrecy"),
              st("d3", "AES-256 Tunnel", "Tamper-Proof HTTPS", "done"),
            ],
            telemetry: [tm("TLS Version", "TLS 1.3 (1 RTT)"), tm("Cipher", "AES-GCM"), tm("Privacy", "End-to-End")],
          },
          {
            title: "3. Watch Out: Interview HTTP Status Codes",
            explanation:
              "Never return 200 OK for errors! Know 201 Created, 400 Bad Input, 401 Unauthenticated, 403 Forbidden, 404 Missing, 429 Rate Limited, 502/504 Gateway/Timeout.",
            code: `401 = Who are you? (No token)\n403 = I know you, not allowed!`,
            packet: "Status Codes",
            stages: [
              st("d1", "401 Unauth", "Missing/Expired Session", "error"),
              st("d2", "403 Forbidden", "Valid User, No Access", "error"),
              st("d3", "429 Rate Limit", "Throttle Retry-After", "done"),
            ],
            telemetry: [tm("Create", "201"), tm("Validation", "400 / 422"), tm("Throttle", "429")],
          },
        ]),
        makeCoreLesson("cs-12-subnet-nat-lb", 3, "CIDR Subnets, NAT & Reverse Proxies", "javascript", [
          {
            title: "1. Private Subnets & CIDR Masking",
            explanation:
              "`10.0.1.0/24` fixes the first 24 bits as network prefix and leaves 8 bits (`2^8 - 2 = 254` usable private hosts) isolated from the public internet.",
            code: `10.0.1.0/24 -> Network: 24 bits | Host: 8 bits -> 254 hosts`,
            packet: "CIDR /24",
            stages: [
              st("n1", "Public Subnet", "Load Balancer Only", "done"),
              st("n2", "Private Subnet", "App Servers (No Pub IP)", "active", "/24 = 254"),
              st("n3", "DB Subnet", "Locked to App SecGroup", "done"),
            ],
            telemetry: [tm("/24 Hosts", "254"), tm("DB Public IP", "None"), tm("Security", "Defense Depth")],
          },
          {
            title: "2. Reverse Proxy & L7 Load Balancer",
            explanation:
              "A Forward Proxy hides clients (VPN/Campus NAT); a Reverse Proxy/LB (Nginx/ALB) sits in front of your servers to terminate TLS, route paths, and spread traffic.",
            code: `Client -> Reverse Proxy (TLS + Health Check) -> [App1, App2, App3]`,
            packet: "Reverse Proxy",
            stages: [
              st("n1", "SSL Termination", "Decrypt at Edge LB", "done"),
              st("n2", "Health Checks", "Skip Dead App Node", "active", "Round-Robin"),
              st("n3", "Balanced Load", "3x Healthy Servers", "done"),
            ],
            telemetry: [tm("SSL Offload", "Edge"), tm("Failover", "Auto-Drain"), tm("Algorithm", "Least Conn")],
          },
          {
            title: "3. Watch Out: Shared Campus NAT & Rate Limits",
            explanation:
              "2,000 college students behind 1 campus Wi-Fi share ONE public NAT IP! Never ban whole IPs blindly — rate-limit per verified session or exempt Campus NAT.",
            code: `rateLimitKey = session?.id ?? (campusCode ? null : clientIp);`,
            packet: "Campus NAT Safe",
            stages: [
              st("n1", "2000 Students", "1 Shared Campus IP", "active"),
              st("n2", "IP-Only Limit", "Blocks Whole College!", "error"),
              st("n3", "Session Key", "Fair Per-User Quota ✓", "done"),
            ],
            telemetry: [tm("Key", "User Session"), tm("Campus False Bans", "0"), tm("Scale", "2,000+ Safe")],
          },
        ]),
      ],
    },
    {
      moduleNumber: 4,
      title: "OOPs & Clean Design (Encapsulation, Polymorphism, Composition & SOLID)",
      lessons: [
        makeCoreLesson("cs-13-encapsulation-abstraction", 4, "Encapsulation & Invariant Guards", "javascript", [
          {
            title: "1. Hide Mutable State Behind Validated Methods",
            explanation:
              "Making fields `private` prevents callers from writing `wallet.balance = -500`. Public methods enforce business rules before changing internal state.",
            code: `class Wallet {\n  #paise = 0;\n  debit(amt) { if (amt <= 0 || amt > this.#paise) throw Error("Invalid"); this.#paise -= amt; }\n}`,
            packet: "Invariant Guard",
            stages: [
              st("c", "External Caller", "Calls wallet.debit(200)", "done"),
              st("g", "Private Guard", "Checks amt > 0 & Funds", "active", "#paise Hidden"),
              st("s", "Valid State", "Never Negative ✓", "done"),
            ],
            telemetry: [tm("Access", "Private #paise"), tm("Invariant", "paise >= 0"), tm("Corrupt State", "Blocked")],
          },
          {
            title: "2. Abstraction: Expose 'What', Hide 'How'",
            explanation:
              "Callers use `paymentGateway.charge(order)` without caring whether Card, UPI, or a test mock runs underneath — swapping providers touches 1 class.",
            code: `interface PaymentGateway { charge(orderId: string, paise: number): Promise<Receipt>; }`,
            packet: "Clean Contract",
            stages: [
              st("c", "Checkout Flow", "Calls interface charge()", "done"),
              st("g", "Gateway Adapter", "Real Payment Details", "active"),
              st("s", "Test Mock Swap", "Easy Unit Testing ✓", "done"),
            ],
            telemetry: [tm("Coupling", "Loose"), tm("Mockable", "100%"), tm("Refactor Risk", "Low")],
          },
          {
            title: "3. Watch Out: Anemic Classes with Public Setters",
            explanation:
              "Adding blind `getBalance()` + `setBalance()` on every private field gives fake encapsulation — put the actual domain check (`debit`, `refund`) inside the class.",
            code: `// Avoid: user.setBalance(user.getBalance() - 10)\n// Prefer: user.debitPaise(10)`,
            packet: "Domain Logic",
            stages: [
              st("c", "Blind Setter", "Bypassed Domain Rules", "error"),
              st("g", "Rich Method", "debitPaise() Guards All", "done"),
              st("s", "Audit Clean", "Single Source of Truth", "done"),
            ],
            telemetry: [tm("Pattern", "Rich Domain"), tm("Safety", "Enforced"), tm("Bugs", "Fewer")],
          },
        ]),
        makeCoreLesson("cs-14-polymorphism", 4, "Compile-Time vs Runtime Polymorphism", "javascript", [
          {
            title: "1. Method Overloading (Compile-Time Binding)",
            explanation:
              "Same method name with different parameter counts/types (`search(id)` vs `search(query, limit)`). The compiler picks the exact target before the app even starts.",
            code: `Receipt refund(String orderId);\nReceipt refund(String orderId, int partialPaise); // Overloaded`,
            packet: "Overloading",
            stages: [
              st("a", "Same Name", "refund(...) x2 Signatures", "done"),
              st("b", "Compiler Check", "Matches Param Types", "active", "Static"),
              st("c", "Fast Direct Call", "Zero Runtime Lookup", "done"),
            ],
            telemetry: [tm("Binding", "Compile-Time"), tm("Distinguished By", "Param List"), tm("Overhead", "0 ns")],
          },
          {
            title: "2. Method Overriding & vtable (Runtime Binding)",
            explanation:
              "A subclass overrides `notify()` (`EmailNotifier`, `SmsNotifier`). At runtime, the JVM checks the actual object's class via its vtable and invokes the right version.",
            code: `Notifier n = useSms ? new SmsNotifier() : new EmailNotifier();\nn.send(alert); // Runtime dynamic dispatch!`,
            packet: "vtable Dispatch",
            stages: [
              st("a", "Base Type Ref", "Notifier n", "done"),
              st("b", "Runtime vtable", "Inspects Actual Object", "active", "Dynamic"),
              st("c", "SmsNotifier.send", "Extensible Without Ifs", "done"),
            ],
            telemetry: [tm("Binding", "Runtime"), tm("Dispatch", "vtable"), tm("Static Methods", "Not Overridden")],
          },
          {
            title: "3. Watch Out: Overriding Static or Private Methods",
            explanation:
              "Java `static` and `private` methods use static binding at compile time — writing the same signature in a child class only HIDES it, never overrides polymorphically!",
            code: `// Static methods belong to the Class, not the runtime Instance!`,
            packet: "Method Hiding",
            stages: [
              st("a", "static fn()", "Binds to Reference Type", "error"),
              st("b", "Use @Override", "Compiler Catches Bugs!", "done", "Safe Guard"),
              st("c", "Instance Method", "True Polymorphism ✓", "done"),
            ],
            telemetry: [tm("Static", "Hidden Only"), tm("Annotation", "@Override"), tm("Safety", "Verified")],
          },
        ]),
        makeCoreLesson("cs-15-composition-over-inheritance", 4, "Favor Composition Over Deep Inheritance", "javascript", [
          {
            title: "1. Fragile Base Class Trap",
            explanation:
              "Deep 5-level inheritance chains (`Animal -> Bird -> FlyingBird -> Duck`) break horribly when a `Penguin` inherits `fly()` or a parent method mutates assumptions.",
            code: `// Brittle: class CachingLoggedRateLimitedRepo extends LoggedRepo extends BaseRepo`,
            packet: "Deep Tree Trap",
            stages: [
              st("b", "4-Level Parent", "Tightly Coupled Subclasses", "error", "Brittle"),
              st("f", "Change Base Class", "Breaks Distant Children", "error"),
              st("c", "Switch Composition", "Has-A Small Modules", "done"),
            ],
            telemetry: [tm("IS-A Chain", "Rigid"), tm("HAS-A Modules", "Flexible"), tm("Coupling", "High -> Low")],
          },
          {
            title: "2. Composition: Assemble Small Parts Cleanly",
            explanation:
              "Give `OrderService` a `TaxCalculator` and `PaymentClient` via constructor injection. You can swap tax rules or mock payments in tests in 2 lines!",
            code: `class OrderService {\n  constructor(private tax: TaxCalc, private pay: PaymentClient) {}\n}`,
            packet: "Has-A Inject",
            stages: [
              st("b", "TaxCalc Interface", "Swappable GST Module", "done"),
              st("f", "OrderService", "Delegates Tax + Pay", "active", "Composable"),
              st("c", "Easy Unit Test", "Inject Mock in 1 Line", "done"),
            ],
            telemetry: [tm("Relationship", "Has-A"), tm("Swappable", "Runtime"), tm("Tests", "Fast & Isolated")],
          },
          {
            title: "3. Watch Out: Mixin/Diamond Multiple Inheritance",
            explanation:
              "Java/TypeScript forbid multiple class inheritance (`extends A, B`) to avoid the Diamond Ambiguity problem — implement multiple Interfaces + compose helpers instead. (In Java 8+, if two interfaces share a `default` method, override it and resolve explicitly with `A.super.foo()`.)",
            code: `class SmartReport implements Exportable, Shareable { /* clean! */ }`,
            packet: "No Diamond",
            stages: [
              st("b", "2 Parent Classes", "Which super.run() Wins?", "error"),
              st("f", "Interfaces Only", "Contracts (override default conflicts via A.super.foo())", "done", "Clean"),
              st("c", "Compose Helpers", "Zero Ambiguity ✓", "done"),
            ],
            telemetry: [tm("Interfaces", "Multiple OK"), tm("Diamond Default", "A.super.foo()"), tm("Design", "Modular")],
          },
        ]),
        makeCoreLesson("cs-16-solid-principles", 4, "SOLID Principles in Real Company Code", "javascript", [
          {
            title: "1. S & O: Single Responsibility & Open-Closed",
            explanation:
              "S: One class, one reason to change (don't mix SQL queries, PDF rendering, and email sending in 1 file). O: Add a new payment type via a new class without editing giant `if/else` chains.",
            code: `const handlers = { upi: handleUpi, card: handleCard, wallet: handleWallet };`,
            packet: "Map Not If-Else",
            stages: [
              st("s", "Single Purpose", "Split Auth / DB / Email", "done"),
              st("o", "Strategy Map", "Add New Rail Without Edits", "active", "Open-Closed"),
              st("d", "Zero Regressions", "Existing Code Untouched", "done"),
            ],
            telemetry: [tm("SRP", "Focused Files"), tm("OCP", "Table/Map Driven"), tm("Risk", "Low")],
          },
          {
            title: "2. L & I: Liskov Substitution & Small Interfaces",
            explanation:
              "L: Subclasses must work anywhere a parent is expected without throwing surprises. I: Split fat 20-method interfaces into focused ones (`Readable`, `Writable`).",
            code: `// Good I: interface Reader { read(): Data } + interface Writer { write(d): void }`,
            packet: "Clean Contracts",
            stages: [
              st("s", "Fat Interface", "Forces Dummy Throws", "error"),
              st("o", "Segregated (ISP)", "Small Focused Contracts", "done", "Clean"),
              st("d", "Liskov Safe", "Subtypes Always Honest", "done"),
            ],
            telemetry: [tm("LSP", "No Surprise Throws"), tm("ISP", "Small Interfaces"), tm("Clarity", "High")],
          },
          {
            title: "3. D: Dependency Inversion (Tests Stay Fast)",
            explanation:
              "High-level business logic depends on abstract interfaces (`Repo`), NOT concrete Postgres/SMTP drivers — so unit tests run in 5ms in memory without live network calls.",
            code: `async function shipOrder(repo: OrderRepo) { /* works with PG OR InMemory! */ }`,
            packet: "Invert Deps",
            stages: [
              st("s", "Order Logic", "Depends on OrderRepo IFace", "done"),
              st("o", "Prod: Postgres", "Real Encrypted DB Store", "done", "Live"),
              st("d", "Test: InMemory", "213 Tests Run in 5s!", "done"),
            ],
            telemetry: [tm("DIP", "Interface Boundary"), tm("Test Speed", "5 ms"), tm("Deploy", "Swappable")],
          },
        ]),
      ],
    },
  ],
};
