import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
  TelemetryCardSpec,
  VisualTrack,
} from "../types";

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

type StepSpec = {
  tag: AppliedStep["tag"];
  title: string;
  explanation: string;
  caption?: string;
  keyIdea: string;
  whatChanged: string[];
  notice: string;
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

function makeCloudLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string | undefined,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "cloud",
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
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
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

export const CLOUD_VISUAL_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "cloud",
  name: "Cloud Architecture & FinOps",
  tagline:
    "Compute, Kubernetes, storage tiers, managed DBs, VPC networking, AI/data platforms & IAM",
  color: "cyan",
  modules: [
    {
      moduleNumber: 1,
      title: "Compute & Containers",
      lessons: [
        makeCloudLesson(
          "cl-01-virtual-machines",
          1,
          "Virtual Machines (Start From Zero)",
          "yaml",
          `workloads = [
    {"name": "legacy-erp", "steady": True, "custom_kernel": True},
    {"name": "checkout-api", "steady": True, "custom_kernel": False},
    {"name": "invoice-pdf", "steady": False, "custom_kernel": False},
]
for w in workloads:
    pick = "VM" if w["custom_kernel"] else ("Container" if w["steady"] else "Serverless")
    print(f"{w['name']} -> {pick}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is a Cloud Virtual Machine?",
              explanation:
                "Instead of buying physical servers in a closet, a cloud hypervisor slices bare-metal hardware into isolated Virtual Machines (VMs). Each VM gets its own virtual CPU, RAM, disk, and complete guest OS kernel.",
              caption: "Physical Bare Metal -> Cloud Hypervisor -> Isolated Guest OS VMs",
              keyIdea: "VMs give full OS control and strong hardware isolation, while billing continuously while running.",
              whatChanged: [
                "Hypervisor carved 4 vCPUs and 16 GB RAM from host metal",
                "Guest Linux OS booted independently in ~45 seconds",
              ],
              notice: "Choose VMs when you need custom Linux kernels, licensed OS software, or steady 24/7 legacy workloads.",
              zones: [
                { id: "hw", label: "Physical Host", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "vm", label: "Virtual Machine", fromIdx: 1, toIdx: 2, tone: "indigo" },
              ],
              noteCard: {
                title: "Cloud Compute Spectrum",
                kind: "cheatsheet",
                rows: [
                  { label: "Virtual Machine", value: "Full Guest OS · 45s", badge: "IaaS" },
                  { label: "Container", value: "Shared Kernel · 1s", badge: "Portable" },
                  { label: "Serverless Fn", value: "Scale-to-Zero · ms", badge: "Event" },
                ],
              },
              code: `# Virtual Machine Spec: dedicated guest kernel + virtual disk
vm_profile:
  size: general_purpose_4vcpu_16gb
  os_image: hardened_linux_24_04
  boot_time_sec: 45`,
              activeLines: [2, 3, 4],
              packet: "Guest OS VM",
              telemetry: [
                tm("Boot Time", "~45 sec", "warn"),
                tm("Isolation", "Hypervisor", "ok"),
                tm("Idle Cost", "Full Rate", "warn"),
              ],
              stages: [
                st("hw", "Host Metal", "Hypervisor Layer", "done"),
                st("os", "Guest Kernel", "Full Linux OS", "active", "45s Boot"),
                st("app", "App Process", "24/7 Steady", "done"),
              ],
              inspect: [
                kv("compute_unit", "Virtual Machine", true),
                kv("kernel", "Dedicated Guest"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Availability Zones, VM Scale Sets & Spot Capacity",
              explanation:
                "Never put every VM in one datacenter room! Spread VM Scale Sets across 3 Availability Zones (independent power & fiber), and mix On-Demand baseline VMs with 70%-discounted Spot VMs for fault-tolerant workers.",
              keyIdea: "Multi-AZ VM Scale Sets survive datacenter outages while Spot VMs slash batch compute bills.",
              whatChanged: [
                "Placed VMs evenly across Zone A, Zone B, and Zone C",
                "Added Spot pool for stateless queue workers at 70% discount",
              ],
              notice: "Spot VMs can be reclaimed with a short notice—never run single-node databases on Spot!",
              code: `vm_scale_set:
  zones: [zone-a, zone-b, zone-c]
  min_instances: 3
  spot_worker_pool: { enabled: true, max_discount_pct: 70 }`,
              activeLines: [2, 3, 4],
              packet: "Multi-AZ Scale",
              telemetry: [
                tm("Zones", "3 Independent", "ok"),
                tm("Spot Savings", "-70%", "ok"),
                tm("Failover", "Auto Scale", "ok"),
              ],
              stages: [
                st("za", "Zone A VM", "Healthy Active", "done"),
                st("zb", "Zone B VM", "Healthy Active", "active", "Multi-AZ"),
                st("zc", "Zone C Spot", "-70% Worker", "done"),
              ],
              inspect: [
                kv("zones", "3 AZs", true),
                kv("spot_discount", "70%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Leaving Dev VMs Running 24/7 & Unpatched OS",
              explanation:
                "A VM runs up bills 168 hours/week even when developers only code 45 hours/week—and unlike serverless, YOU own OS security patches! Automate night/weekend shutdown schedules and immutable Golden VM images.",
              keyIdea: "Automate non-prod VM stop schedules and bake security patches into new images rather than SSHing in.",
              whatChanged: [
                "Auto-stop schedule shuts down dev VMs at 20:00 UTC weekdays",
                "Monthly cloud spend on non-prod VMs dropped 68%",
              ],
              notice: "Treat VMs as immutable: rebuild from Packer/image pipelines instead of manual SSH `apt upgrade`.",
              code: `# FinOps + Patch Guardrail for VMs
auto_schedule: "stop 20:00 UTC, start 07:00 UTC Mon-Fri"
ssh_port_22: closed # Use zero-trust session manager instead!`,
              activeLines: [2, 3],
              packet: "FinOps Auto-Stop",
              telemetry: [
                tm("Dev Savings", "68%", "ok"),
                tm("Port 22 SSH", "Closed", "ok"),
                tm("Patching", "Immutable Img", "ok"),
              ],
              stages: [
                st("bad", "24/7 Idle VM", "Burns 3x Cash", "error", "Waste"),
                st("sch", "Auto-Stop", "Nights/Wknds", "active", "68% Saved"),
                st("ok", "Golden Image", "Patched Auto", "done"),
              ],
              inspect: [
                kv("dev_uptime_hr", "50h / 168h", true),
                kv("ssh_exposed", "False"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-02-managed-web-app-hosting",
          1,
          "Managed Web App Hosting (PaaS)",
          "yaml",
          `paas_app = {
    "runtime": "node-22",
    "tls": "auto_managed",
    "autoscale": "1_to_10_instances",
    "deploy_slot": "staging -> swap_to_prod",
}
print("Zero-OS-patching PaaS config:", paas_app)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Push Code, Skip OS Patching & Load Balancer Plumbing",
              explanation:
                "Managed Web App Hosting (PaaS) abstracts VMs, Nginx reverse proxies, TLS certificate renewal, and OS patching away. Developers deploy a Git branch or container image and get an HTTPS endpoint with autoscaling out of the box.",
              keyIdea: "PaaS trades raw infrastructure knobs for rapid shipping and zero OS maintenance.",
              whatChanged: [
                "Removed custom VM Ansible scripts and manual certbot cron jobs",
                "Platform provisions HTTPS, health checks, and autoscaling automatically",
              ],
              notice: "PaaS is the fastest starting point for standard web APIs and dashboards before needing Kubernetes.",
              code: `web_app:
  name: customer-portal
  runtime: python-3.12
  https_only: true
  health_check_path: /healthz`,
              activeLines: [2, 3, 4],
              packet: "PaaS Deploy",
              telemetry: [
                tm("OS Patching", "Managed", "ok"),
                tm("TLS Certs", "Auto-Renew", "ok"),
                tm("Ops Burden", "Very Low", "ok"),
              ],
              stages: [
                st("git", "Git Push", "Build Artifact", "done"),
                st("pas", "Managed PaaS", "TLS + Autoscale", "active", "Zero OS Ops"),
                st("usr", "HTTPS Live", "200 OK", "done"),
              ],
              inspect: [
                kv("platform_tier", "Managed PaaS", true),
                kv("os_patching", "Provider Managed"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Blue-Green Deployment Slots Give Instant Zero-Downtime Swaps",
              explanation:
                "Instead of deploying straight onto live traffic, Managed Web Hosting deploys v2 into a warm `staging` slot, runs smoke tests on it, then flips the router pointer to `production` in milliseconds—keeping `v1` warm for instant 1-click rollback.",
              keyIdea: "Deployment slots eliminate cold-start 502s and make rollbacks instantaneous.",
              whatChanged: [
                "v2 warmed caches inside Staging Slot before serving a single user",
                "Atomic VIP swap promoted v2 with zero dropped connections",
              ],
              notice: "Pin slot-specific env vars (like `APP_ENV`) as 'Slot Settings' so staging never swaps into prod secrets!",
              code: `deployment_slots:
  - name: staging
    auto_warm_path: /readyz
  - name: production
    swap_strategy: atomic_vip_switch`,
              activeLines: [2, 3, 5],
              packet: "Slot Swap",
              telemetry: [
                tm("Swap Time", "< 1 sec", "ok"),
                tm("Cold 502s", "0", "ok"),
                tm("Rollback", "Instant Flip", "ok"),
              ],
              stages: [
                st("stg", "Staging Slot", "Warmed v2", "done"),
                st("smk", "Smoke Probe", "/readyz 200", "active", "Verified"),
                st("prd", "Prod Traffic", "Atomic Swap", "done"),
              ],
              inspect: [
                kv("swap_mode", "Atomic VIP", true),
                kv("downtime_ms", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Local Disk Writes & Shared Plan Noisy Neighbors",
              explanation:
                "Writing uploaded PDFs or SQLite files to a PaaS instance's local filesystem fails the moment autoscaling boots Instance #2 or restarts overnight! Always store uploads in Managed Object Storage and sessions in Managed Redis.",
              keyIdea: "Keep PaaS app instances 100% stateless; offload all files and sessions to external managed services.",
              whatChanged: [
                "Moved user uploads from `/tmp/uploads` to Managed Object Storage",
                "Moved Express/Flask sessions from memory to Managed Redis",
              ],
              notice: "Always upgrade off shared multi-tenant starter tiers before load testing or production launch.",
              code: `# Stateless PaaS rule: never persist uploads on local container disk!
UPLOAD_TARGET = "managed_object_storage://app-uploads/"
SESSION_STORE = "managed_redis://session-cache:6379"`,
              activeLines: [2, 3],
              packet: "Stateless Guard",
              telemetry: [
                tm("Local State", "0 Files", "ok"),
                tm("Scale Safe", "1 -> 10 Nodes", "ok"),
                tm("Session Loss", "0%", "ok"),
              ],
              stages: [
                st("bad", "Local /tmp", "Lost on Scale!", "error", "Stateful Bug"),
                st("obj", "Object Store", "Durable Uploads", "active", "Stateless"),
                st("red", "Managed Redis", "Shared Sessions", "done"),
              ],
              inspect: [
                kv("stateless_app", "True", true),
                kv("file_target", "Object Storage"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-03-managed-kubernetes",
          1,
          "Managed Kubernetes (K8s)",
          "yaml",
          `pods = [
    {"name": "api-a1", "ip": "10.244.1.4", "ready": True},
    {"name": "api-b2", "ip": "10.244.2.9", "ready": False},
    {"name": "api-c3", "ip": "10.244.3.7", "ready": True},
]
endpoints = [p["ip"] for p in pods if p["ready"]]
print("Active Service Endpoints:", endpoints)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Managed Control Plane + Ephemeral Pods",
              explanation:
                "With Managed Kubernetes Service, the cloud provider runs and patches the Control Plane (`etcd`, API Server, Scheduler) across 3 zones for you, while your worker nodes run self-healing Pods managed by Deployments.",
              keyIdea: "Managed K8s offloads tricky `etcd` and API-server operations so teams focus on workloads.",
              whatChanged: [
                "Provider manages multi-AZ `etcd` backups and control-plane HA",
                "Deployment controller auto-replaces crashed Pod `api-b2`",
              ],
              notice: "Always configure `readinessProbe` (traffic gate) and `livenessProbe` (restart stuck pod).",
              code: `apiVersion: apps/v1
kind: Deployment
spec:
  replicas: 3
  selector: { matchLabels: { app: orders-api } }`,
              activeLines: [2, 4, 5],
              packet: "Managed K8s",
              telemetry: [
                tm("Control Plane", "Provider HA", "ok"),
                tm("Desired Pods", "3 Replicas", "ok"),
                tm("Self-Heal", "Auto", "ok"),
              ],
              stages: [
                st("ctl", "Managed CP", "etcd + API Srv", "done"),
                st("dep", "Deployment", "Replicas = 3", "done"),
                st("pod", "Worker Pods", "Replace api-b2", "active", "Self-Heal"),
              ],
              inspect: [
                kv("control_plane", "Provider Managed", true),
                kv("replicas", "3"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Services, Ingress & HPA + Node Autoscaling",
              explanation:
                "A Kubernetes Service gives changing Pods a stable DNS name, Ingress terminates HTTPS once at the edge, HPA scales Pods on CPU/queue depth, and the Node Autoscaler provisions fresh cloud VMs whenever Pods sit `Pending`.",
              keyIdea: "HPA scales Pods inside the cluster; Node Autoscaler scales the underlying cloud VMs.",
              whatChanged: [
                "Ingress routes `api.app.internal/orders` to `orders-api` Service",
                "HPA + Node Autoscaler handle 4x flash-sale traffic seamlessly",
              ],
              notice: "Scale worker queues using queue depth (KEDA) instead of CPU when workers sit I/O-bound.",
              code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 2
  maxReplicas: 20
  metrics: [{ type: Resource, resource: { name: cpu, target: { averageUtilization: 60 } } }]`,
              activeLines: [4, 5, 6],
              packet: "Pod + Node Scale",
              telemetry: [
                tm("Pod Scale", "2 -> 20", "ok"),
                tm("Node Scale", "Auto VM Pool", "ok"),
                tm("TLS Edge", "1 Ingress", "ok"),
              ],
              stages: [
                st("ing", "Ingress L7", "TLS + Path Map", "done"),
                st("svc", "K8s Service", "Stable VIP", "done"),
                st("hpa", "HPA + Nodes", "Elastic Scale", "active", "60% CPU"),
              ],
              inspect: [
                kv("hpa_range", "2 .. 20", true),
                kv("ingress_tls", "Terminated"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Missing Resource Requests & Graceful `preStop` Drain",
              explanation:
                "Without `resources.requests`, K8s overpacks nodes until the Linux OOM-killer murders healthy pods. And without a `preStop: sleep 5` hook, Load Balancers send requests to terminating Pods causing deploy 502s.",
              keyIdea: "Set CPU/RAM requests + memory limits and a 5s `preStop` drain on every production Deployment.",
              whatChanged: [
                "Added guaranteed memory requests and limits on containers",
                "Added `preStop: sleep 5` to eliminate rolling-deploy 502 errors",
              ],
              notice: "Pair every critical Deployment with a PodDisruptionBudget (`minAvailable: 80%`) for safe node upgrades.",
              code: `resources:
  requests: { cpu: "250m", memory: "512Mi" }
  limits:   { memory: "512Mi" }
lifecycle:
  preStop: { exec: { command: ["sh", "-c", "sleep 5"] } }`,
              activeLines: [2, 3, 5],
              packet: "Zero-502 Drain",
              telemetry: [
                tm("OOMKills", "0", "ok"),
                tm("Deploy 502s", "0%", "ok"),
                tm("PDB Guard", "80% Min", "ok"),
              ],
              stages: [
                st("trm", "Rolling Stop", "Cut Endpoint", "done"),
                st("drn", "preStop 5s", "Drain In-Flight", "active", "Zero 502"),
                st("end", "SIGTERM", "Clean Exit", "done"),
              ],
              inspect: [
                kv("mem_request", "512Mi", true),
                kv("prestop_sec", "5"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-04-serverless-functions",
          1,
          "Serverless Functions",
          "python",
          `processed = set()
def handle_payment_event(event):
    key = event["idempotency_key"]
    if key in processed:
        return {"status": "duplicate_skipped", "key": key}
    processed.add(key)
    return {"status": "charged", "key": key, "usd": event["usd"]}

ev = {"idempotency_key": "pay-991", "usd": 49.0}
print("1st delivery:", handle_payment_event(ev))
print("Retry delivery:", handle_payment_event(ev))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Event-Driven Compute That Scales to Zero",
              explanation:
                "Serverless Functions run small handlers in ephemeral microVMs strictly when triggered by HTTP, queue messages, or Object Storage uploads—scaling from 0 to 1,000 parallel runs automatically and costing $0 when idle.",
              keyIdea: "Pay per millisecond of actual execution with zero servers to patch or keep warm.",
              whatChanged: [
                "Object upload trigger invokes thumbnail function asynchronously",
                "Main checkout API returns immediately without waiting for PDF/image work",
              ],
              notice: "Serverless functions excel at spiky, event-driven tasks completing in seconds or under 15 minutes.",
              code: `def on_photo_upload(event, context):
    bucket, key = event["bucket"], event["object_key"]
    for size in (200, 600, 1200):
        create_thumbnail(bucket, key, size)`,
              activeLines: [1, 3, 4],
              packet: "Event Trigger",
              telemetry: [
                tm("Idle Cost", "$0.00", "ok"),
                tm("Concurrency", "0 -> 1000", "ok"),
                tm("Coupling", "Async Loose", "ok"),
              ],
              stages: [
                st("up", "Object Put", "Event Emitted", "done"),
                st("fn", "Serverless Fn", "MicroVM 180ms", "active", "Pay/ms"),
                st("out", "3 Thumbnails", "Saved Async", "done"),
              ],
              inspect: [
                kv("trigger", "ObjectCreated", true),
                kv("idle_cost", "$0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cold Starts vs Warm Reuse & Idempotent DLQs",
              explanation:
                "The first invocation after idle pays a ~350ms Cold Start to boot the runtime; subsequent calls reuse the warm sandbox (~10ms). Because event buses guarantee At-Least-Once delivery, every function must check an idempotency key and send poison events to a DLQ.",
              keyIdea: "Initialize DB/HTTP clients outside the handler for warm reuse, and enforce idempotency + DLQ.",
              whatChanged: [
                "Moved SDK client init to module scope for 30x faster warm calls",
                "Added idempotency store check + Dead-Letter Queue after 3 retries",
              ],
              notice: "Monitor DLQ depth with an immediate alarm so failed events never go unnoticed.",
              code: `db_client = create_http_client()  # Reused across warm invocations!

def handler(event, ctx):
    if idempotency_store.exists(event["idempotency_key"]):
        return {"skipped": True}
    return db_client.write_ledger(event["tx_id"])`,
              activeLines: [1, 4, 5],
              packet: "Warm + Idempotent",
              telemetry: [
                tm("Warm Invoke", "11 ms", "ok"),
                tm("Double Run", "Prevented", "ok"),
                tm("Poison Msg", "Routed DLQ", "ok"),
              ],
              stages: [
                st("wrm", "Warm Sandbox", "Reuses Client", "done"),
                st("idm", "Idem Check", "Dedup Key", "active", "Safe Retry"),
                st("dlq", "DLQ Guard", "Max 3 Tries", "done"),
              ],
              inspect: [
                kv("warm_ms", "11 ms", true),
                kv("dlq_attached", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Steady High-RPS Costs & DB Connection Storms",
              explanation:
                "Running 5,000 steady RPS on Serverless costs 3x–5x more than containers—AND 800 concurrent functions opening direct Postgres connections will exhaust `max_connections` and crash your DB!",
              keyIdea: "Use a managed Connection Proxy in front of SQL DBs, cap concurrency, and move steady high-RPS APIs to containers.",
              whatChanged: [
                "Routed 800 serverless invocations through a Connection Pool Proxy",
                "Postgres active connections stayed flat at 40",
              ],
              notice: "Always run a monthly break-even check: sustained >30% utilization favors containers.",
              code: `# Multiplex 800 serverless functions -> 40 pooled Postgres connections
DB_URL = os.environ["MANAGED_DB_PROXY_ENDPOINT"]`,
              activeLines: [2],
              packet: "Proxy Pool Guard",
              telemetry: [
                tm("Functions", "800 Active", "ok"),
                tm("DB Conns", "40 Pooled", "ok"),
                tm("DB Crashes", "0", "ok"),
              ],
              stages: [
                st("fn", "800 Functions", "Traffic Spike", "done"),
                st("px", "Conn Proxy", "Multiplex 20:1", "active", "40 Conns"),
                st("pg", "Managed PG", "Calm 22% CPU", "done"),
              ],
              inspect: [
                kv("concurrent_fn", "800", true),
                kv("db_connections", "40 (pooled)", true),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-05-serverless-containers",
          1,
          "Serverless Containers",
          "yaml",
          `options = [
    {"model": "Serverless Fn", "packaging": "Zip/Handler", "max_min": 15, "scale_to_zero": True},
    {"model": "Serverless Container", "packaging": "Any OCI Docker", "max_min": 60, "scale_to_zero": True},
    {"model": "Managed K8s", "packaging": "Pods + Helm", "max_min": None, "scale_to_zero": False},
]
for o in options:
    print(f"{o['model']:20s} | pkg={o['packaging']:14s} | scale0={o['scale_to_zero']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Any Docker Container + Scale-to-Zero Elasticity",
              explanation:
                "Serverless Containers bridge the gap between Functions and Kubernetes: package ANY language, system binary (`ffmpeg`, `playwright`), or FastAPI/Spring Boot app as a standard Docker image, and let the platform scale HTTP/queue replicas from 0 to 100 without managing cluster nodes.",
              caption: "Standard OCI Container Image -> Managed Serverless Ingress -> 0-to-N Auto Replicas",
              keyIdea: "Serverless Containers combine full Docker portability with zero node/cluster management.",
              whatChanged: [
                "Deployed custom Python + `ffmpeg` container with zero K8s YAML",
                "Scales to 0 replicas overnight and bursts to 40 replicas on demand",
              ],
              notice: "Choose Serverless Containers over Functions when you exceed zip limits, need custom OS packages, or want multi-concurrency per instance.",
              zones: [
                { id: "pkg", label: "OCI Container", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "rt", label: "Serverless Runtime", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Functions vs Serverless Containers vs K8s",
                kind: "cheatsheet",
                rows: [
                  { label: "Functions", value: "Tiny Event Hooks", badge: "< 15m" },
                  { label: "Serverless Cnt", value: "Any Docker + Scale 0", badge: "Sweet Spot" },
                  { label: "Managed K8s", value: "Service Mesh & Stateful", badge: "Full Control" },
                ],
              },
              code: `serverless_container:
  image: registry.internal/video-transcoder:1.4
  cpu: 2
  memory: 4Gi
  min_replicas: 0
  max_replicas: 50`,
              activeLines: [2, 5, 6],
              packet: "Serverless OCI",
              telemetry: [
                tm("Packaging", "Any Docker", "ok"),
                tm("Min Replicas", "0 (Scale-0)", "ok"),
                tm("Cluster Ops", "Zero Nodes", "ok"),
              ],
              stages: [
                st("img", "Docker Image", "Custom Binaries", "done"),
                st("ing", "Managed Edge", "HTTPS + Concur", "active", "0 -> 50 Pods"),
                st("run", "Container Pool", "Multi-Req/Pod", "done"),
              ],
              inspect: [
                kv("runtime", "Serverless Container", true),
                kv("min_replicas", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Per-Container Concurrency Slashes Cold Starts & Cost",
              explanation:
                "Unlike single-request Functions that spawn 100 separate sandboxes for 100 simultaneous users, one Serverless Container handles 80 concurrent HTTP requests in a single async FastAPI/Node process—cutting cold starts and cost dramatically.",
              keyIdea: "Multi-concurrency per container makes HTTP APIs much cheaper and smoother under bursts.",
              whatChanged: [
                "Set `concurrency: 80` per container replica",
                "100 concurrent requests served by just 2 warm containers",
              ],
              notice: "Use `min_replicas: 1` for latency-critical user APIs to eliminate cold starts completely while keeping burst scaling!",
              code: `scaling:
  concurrency_per_replica: 80
  min_replicas: 1   # Eliminates cold starts on user-facing checkout API
  max_replicas: 30`,
              activeLines: [2, 3],
              packet: "80x Concurrency",
              telemetry: [
                tm("Req / Replica", "80 Concurrent", "ok"),
                tm("Cold Starts", "0 (min=1)", "ok"),
                tm("Burst Cap", "30 Replicas", "ok"),
              ],
              stages: [
                st("req", "100 Live Req", "Burst Spike", "done"),
                st("con", "2 Replicas", "80 Req Each", "active", "Shared RAM"),
                st("out", "Fast 15ms p95", "Zero Cold Hit", "done"),
              ],
              inspect: [
                kv("concurrency", "80", true),
                kv("min_replicas", "1"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Request-Scoped CPU Throttling on Background Threads",
              explanation:
                "Many Serverless Container platforms throttle CPU to ~0% the instant your HTTP response returns! Spawning a fire-and-forget background thread inside an HTTP handler will freeze mid-work unless you enable 'CPU Always On' or offload to a queue.",
              keyIdea: "Never run post-response background threads when CPU is request-allocated; use a queue or worker job.",
              whatChanged: [
                "Replaced post-response thread with Managed Queue -> Worker job",
                "Zero frozen email/webhook tasks after HTTP 202 return",
              ],
              notice: "Keep container images slim (<200 MB multi-stage Alpine/distroless) so cold-start image pulls stay under 2 seconds!",
              code: `# BAD: background thread freezes when HTTP response finishes!
# GOOD: push job to queue -> dedicated Serverless Worker processes it
queue.enqueue("send_receipt", order_id=order.id)`,
              activeLines: [3],
              packet: "Queue Offload",
              telemetry: [
                tm("Dropped Tasks", "0", "ok"),
                tm("Image Size", "145 MB Slim", "ok"),
                tm("CPU Mode", "Queue Safe", "ok"),
              ],
              stages: [
                st("bad", "Bg Thread", "CPU Throttled!", "error", "Frozen"),
                st("que", "Task Queue", "Durable Msg", "active", "Safe Handoff"),
                st("wrk", "Worker Cnt", "Full CPU", "done"),
              ],
              inspect: [
                kv("bg_pattern", "Queue + Worker", true),
                kv("image_mb", "145 MB"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Cloud Storage",
      lessons: [
        makeCloudLesson(
          "cl-06-object-blob-storage",
          2,
          "Object / Blob Storage & Lifecycle Tiers",
          "yaml",
          `gb = 50000
standard_cost = gb * 0.023
tiered_cost = (10000 * 0.023) + (15000 * 0.0125) + (25000 * 0.004)
print(f"All Hot: \${standard_cost:.2f}/mo | Tiered: \${tiered_cost:.2f}/mo (saves {100*(1-tiered_cost/standard_cost):.1f}%)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Flat Key-Value Durability Across 3+ Zones (11 Nines)",
              explanation:
                "Managed Object/Blob Storage stores immutable files by key (`prefix/file.pdf`) replicated across 3+ Availability Zones for 99.999999999% durability—with virtually unlimited scale and direct HTTP/presigned URL access.",
              caption: "Client App -> Presigned Upload URL -> 3-AZ Erasure-Coded Object Storage -> Lifecycle Tiers",
              keyIdea: "Object storage has no real folders (only key prefixes) and scales infinitely with built-in multi-AZ durability.",
              whatChanged: [
                "Client uploads 200 MB video straight to Object Storage via 5-min presigned URL",
                "Backend API servers stay completely unburdened by media bytes",
              ],
              notice: "Always keep buckets private by default and enforce Block Public Access.",
              zones: [
                { id: "cl", label: "Direct Upload", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "obj", label: "Multi-AZ Object Tiers", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Object Storage Lifecycle Tiers",
                kind: "bars",
                rows: [
                  { label: "Hot / Standard", value: "$0.023/GB · Instant", pct: 95, badge: "0-30d" },
                  { label: "Cool / Infrequent", value: "$0.0125/GB · Instant", pct: 55, badge: "30-90d" },
                  { label: "Cold Archive", value: "$0.004/GB · Hours", pct: 18, badge: "90-365d" },
                ],
              },
              code: `upload_url = object_store.create_presigned_put(
    bucket="app-media-private",
    key="videos/demo.mp4",
    expires_sec=300,
)`,
              activeLines: [1, 2, 4],
              packet: "Direct Object Put",
              telemetry: [
                tm("Durability", "11 Nines", "ok"),
                tm("AZ Copies", "3+ Zones", "ok"),
                tm("API Bypass", "Presigned", "ok"),
              ],
              stages: [
                st("cl", "Client App", "Presigned PUT", "done"),
                st("obj", "Object Store", "3-AZ Replicated", "active", "11 Nines"),
                st("api", "Backend API", "Zero Media Load", "done"),
              ],
              inspect: [
                kv("durability", "99.999999999%", true),
                kv("upload_path", "Direct Presigned"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Automated Lifecycle Rules Shift Cold Data to Archive",
              explanation:
                "Over 80% of logs and invoices are never opened after 30 days. Lifecycle policies automatically move objects from Hot Standard -> Cool/Infrequent -> Cold Archive, cutting storage bills by 55%+ automatically.",
              keyIdea: "Automate lifecycle tiering so cold compliance data stops burning hot-tier budget.",
              whatChanged: [
                "Day 30: logs auto-transition to Infrequent Access (-45% cost)",
                "Day 90: logs move to Cold Archive (-82% cost) and expire at Day 365",
              ],
              notice: "Check minimum storage duration rules (30 or 90 days) before tiering short-lived temp files!",
              code: `lifecycle_rules:
  - id: log-auto-tiering
    prefix: "logs/"
    transitions:
      - { days: 30, tier: COOL_INFREQUENT }
      - { days: 90, tier: COLD_ARCHIVE }
    expiration: { days: 365 }`,
              activeLines: [5, 6, 7],
              packet: "Auto Lifecycle",
              telemetry: [
                tm("Storage Bill", "-55%", "ok"),
                tm("Hot Tier", "0-30 Days", "ok"),
                tm("Archive", "90-365d", "ok"),
              ],
              stages: [
                st("hot", "Hot Tier", "0-30d Active", "done"),
                st("ia", "Cool Tier", "30-90d Warm", "active", "-45% Cost"),
                st("arc", "Archive Tier", "90-365d Cold", "done", "-82% Cost"),
              ],
              inspect: [
                kv("day_30", "COOL_INFREQUENT", true),
                kv("day_90", "COLD_ARCHIVE", true),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Public Buckets & Versioning Deleting Budget",
              explanation:
                "Two classic cloud storage mistakes: accidentally setting a bucket policy public (exposing customer PDFs), and turning on Object Versioning WITHOUT a lifecycle rule to expire old noncurrent versions—causing hidden 10x storage bills!",
              keyIdea: "Enforce Block Public Access org-wide and always pair Versioning with a noncurrent-version expiration rule.",
              whatChanged: [
                "Enabled account-wide Block Public Access + bucket-owner encryption",
                "Added 30-day cleanup rule for old noncurrent object versions",
              ],
              notice: "Test restoring an Object Lock / WORM backup so ransomware cannot delete your backups!",
              code: `bucket_hardening:
  block_public_access: true
  versioning: enabled
  noncurrent_version_expiration_days: 30`,
              activeLines: [2, 4],
              packet: "Bucket Hardening",
              telemetry: [
                tm("Public Access", "Blocked Org", "ok"),
                tm("Old Versions", "Pruned 30d", "ok"),
                tm("Ransomware", "Object Lock", "ok"),
              ],
              stages: [
                st("bad", "Open Bucket", "Data Leak!", "error", "Public Risk"),
                st("grd", "Public Block", "Org Guardrail", "active", "Private"),
                st("ok", "Clean Tiers", "30d Version TTL", "done"),
              ],
              inspect: [
                kv("public_access", "BLOCKED", true),
                kv("noncurrent_ttl", "30 days"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-07-managed-shared-file-systems",
          2,
          "Managed Shared File Systems (NFS/SMB)",
          "yaml",
          `mount_config = {
    "protocol": "NFSv4.1",
    "access_mode": "ReadWriteMany",
    "attached_nodes": ["web-pod-1", "web-pod-2", "web-pod-3"],
}
print("Shared POSIX mount across 3 nodes:", mount_config)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Shared POSIX File Systems Across Many Compute Nodes",
              explanation:
                "Sometimes legacy apps, CMS uploads, or ML notebooks need standard directory trees (`fopen`, file locks, `chmod`) shared simultaneously across dozens of VMs or Kubernetes Pods (`ReadWriteMany`). Managed NFS/SMB provides an elastic POSIX filesystem over the network.",
              keyIdea: "Shared File Systems provide concurrent multi-node POSIX files without managing NFS server VMs.",
              whatChanged: [
                "Mounted single `/mnt/shared-models` path across 12 worker Pods",
                "Capacity grows and shrinks elastically without pre-provisioning disks",
              ],
              notice: "Object storage uses HTTP APIs and is much cheaper; use Shared File Systems only when apps require POSIX semantics.",
              code: `apiVersion: v1
kind: PersistentVolumeClaim
spec:
  accessModes: ["ReadWriteMany"] # Multiple Pods mount simultaneously!
  storageClassName: managed-nfs-shared
  resources: { requests: { storage: 500Gi } }`,
              activeLines: [4, 5],
              packet: "RWX POSIX Mount",
              telemetry: [
                tm("Access Mode", "ReadWriteMany", "ok"),
                tm("Protocol", "NFSv4 / SMB", "ok"),
                tm("Capacity", "Elastic", "ok"),
              ],
              stages: [
                st("p1", "Web Pod 1", "/mnt/shared RW", "done"),
                st("nfs", "Managed NFS", "POSIX Locks", "active", "ReadWriteMany"),
                st("p2", "Web Pod 2..N", "/mnt/shared RW", "done"),
              ],
              inspect: [
                kv("access_mode", "ReadWriteMany", true),
                kv("protocol", "NFSv4.1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Throughput Modes, Burst Credits & Encryption in Transit",
              explanation:
                "Managed NFS throughput often scales with stored capacity—or uses explicit Provisioned Throughput for small hot datasets (like ML model weights). Always mount with TLS enabled (`tls` mount option) so NFS packets stay encrypted inside the VPC.",
              keyIdea: "Decouple throughput from capacity on small hot shared directories and enforce TLS mounts.",
              whatChanged: [
                "Enabled Provisioned 500 MB/s throughput for 20 GB ML weights folder",
                "Mounted NFS share with TLS in-transit encryption",
              ],
              notice: "Watching burst credit exhaustion is critical—when credits hit zero, small-capacity shares drop to crawling speeds!",
              code: `# Mount shared filesystem with TLS encryption inside VPC
mount -t nfs4 -o tls,nfsvers=4.1 fs-prod.internal:/ /mnt/shared`,
              activeLines: [2],
              packet: "TLS NFS Mount",
              telemetry: [
                tm("Throughput", "500 MB/s", "ok"),
                tm("In-Transit", "TLS Encrypted", "ok"),
                tm("Burst Risk", "Provisioned", "ok"),
              ],
              stages: [
                st("vm", "Compute Node", "TLS Helper", "done"),
                st("net", "VPC Private", "Encrypted NFS", "active", "500 MB/s"),
                st("fs", "Shared Store", "Multi-AZ Sync", "done"),
              ],
              inspect: [
                kv("tls_mount", "Enabled", true),
                kv("throughput_mode", "Provisioned"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Running High-IOPS Databases Over Network NFS",
              explanation:
                "Every NFS write adds network round-trip latency (~1ms vs 0.1ms local Block NVMe). Running Postgres or heavy `node_modules` builds over network NFS slows I/O down 10x! Keep databases on low-latency Block Storage.",
              keyIdea: "Use Shared File Systems for shared assets and ML weights—never for high-IOPS OLTP databases.",
              whatChanged: [
                "Moved Postgres data directory off NFS onto Provisioned NVMe Block disk",
                "Database commit latency dropped from 4.2ms to 0.3ms",
              ],
              notice: "Also avoid storing millions of tiny 1 KB files in one flat NFS folder—shard into subdirectories!",
              code: `# Storage match rule:
# Shared configs / ML weights -> Managed Shared File System (NFS)
# Postgres / MySQL / Kafka   -> Dedicated Block Storage (NVMe)`,
              activeLines: [2, 3],
              packet: "Right Storage Fit",
              telemetry: [
                tm("DB Latency", "4.2ms -> 0.3ms", "ok"),
                tm("NFS Role", "Shared Assets", "ok"),
                tm("DB Role", "Block NVMe", "ok"),
              ],
              stages: [
                st("bad", "DB on NFS", "4.2ms Net Lag!", "error", "Slow Locks"),
                st("fix", "DB on Block", "0.3ms NVMe", "active", "14x Faster"),
                st("ok", "Clean Split", "Right Tool", "done"),
              ],
              inspect: [
                kv("db_storage", "Block NVMe", true),
                kv("nfs_use_case", "Shared Assets"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-08-block-storage-snapshots",
          2,
          "Block Storage, IOPS & Snapshots",
          "yaml",
          `storage_comparison = [
    {"type": "Block Storage", "attach": "1 VM (or K8s PVC)", "latency": "< 1 ms", "best": "Databases & OS Disks"},
    {"type": "File Storage", "attach": "Many VMs (POSIX)", "latency": "1 - 3 ms", "best": "Shared CMS & Weights"},
    {"type": "Object Storage", "attach": "HTTP API Anywhere", "latency": "10 - 50 ms", "best": "Media, Lakes, Backups"},
]
for s in storage_comparison:
    print(f"{s['type']:14s} | {s['latency']:9s} | {s['best']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Block Storage: Virtual Hard Drives for VMs & Databases",
              explanation:
                "Block Storage attaches directly to a single VM or Kubernetes Pod (`ReadWriteOnce`) as a raw virtual SSD (`/dev/nvme0n1`). It delivers sub-millisecond random read/write latency required by Postgres, MySQL, and OS boot disks.",
              caption: "Block Storage (1 Node · Sub-ms IOPS) vs File (Multi-Node POSIX) vs Object (HTTP Infinite)",
              keyIdea: "Block Storage delivers raw low-latency IOPS for databases and operating systems.",
              whatChanged: [
                "Attached 2 TB NVMe Block Volume to primary Postgres node",
                "Achieved consistent <0.5ms random 4K read/write latency",
              ],
              notice: "Block volumes live inside ONE Availability Zone—always replicate at the DB layer or snapshot across AZs!",
              zones: [
                { id: "blk", label: "Block (Sub-ms)", fromIdx: 0, toIdx: 0, tone: "indigo" },
                { id: "fil", label: "File (POSIX)", fromIdx: 1, toIdx: 1, tone: "amber" },
                { id: "obj", label: "Object (HTTP)", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Block vs File vs Object",
                kind: "cheatsheet",
                rows: [
                  { label: "Block Volume", value: "<1ms · 1 VM RWO", badge: "Databases" },
                  { label: "Shared File", value: "2ms · Multi-VM RWX", badge: "POSIX" },
                  { label: "Object Store", value: "20ms · HTTP Global", badge: "Lakes/Media" },
                ],
              },
              code: `block_volume:
  size_gb: 2000
  iops: 12000
  throughput_mbps: 500
  encrypted: true`,
              activeLines: [2, 3, 4],
              packet: "NVMe Block Disk",
              telemetry: [
                tm("Latency", "< 0.5 ms", "ok"),
                tm("IOPS", "12,000", "ok"),
                tm("Attach Mode", "ReadWriteOnce", "ok"),
              ],
              stages: [
                st("blk", "Block Volume", "12k IOPS NVMe", "active", "<0.5ms"),
                st("fil", "Shared File", "Multi-VM POSIX", "done"),
                st("obj", "Object Store", "Infinite HTTP", "done"),
              ],
              inspect: [
                kv("volume_type", "Block NVMe", true),
                kv("provisioned_iops", "12000"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. IOPS vs Throughput & Incremental Point-in-Time Snapshots",
              explanation:
                "Databases care about IOPS (many small 8 KB random reads/writes); log/analytics workloads care about Throughput (large sequential MB/s). Block Snapshots back up changed blocks incrementally into Managed Object Storage so daily backups take seconds and minimal space.",
              keyIdea: "Tune IOPS for random DB queries, Throughput for sequential scans, and automate incremental snapshots.",
              whatChanged: [
                "Snapshot #2 backed up only the 4 GB of blocks modified since Snapshot #1",
                "Cross-region snapshot copy protects against full-region disasters",
              ],
              notice: "First snapshot copies full used blocks; every later snapshot stores only changed blocks!",
              code: `snapshot_policy:
  cadence: every_6_hours
  incremental: true
  copy_to_dr_region: true
  retention_days: 30`,
              activeLines: [2, 3, 4],
              packet: "Delta Snapshot",
              telemetry: [
                tm("Backup Delta", "4 GB / 2 TB", "ok"),
                tm("DR Copy", "Cross-Region", "ok"),
                tm("DB Pause", "0 ms (Live)", "ok"),
              ],
              stages: [
                st("vol", "Live 2TB Disk", "4GB Changed", "done"),
                st("snp", "Snap Delta", "Copy Diff Only", "active", "Incremental"),
                st("obj", "Object Vault", "DR Replicated", "done"),
              ],
              inspect: [
                kv("snapshot_mode", "Incremental", true),
                kv("dr_copy", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unattached Orphan Volumes & Cold-Restore Lag",
              explanation:
                "Deleting a VM does NOT always delete its attached Block Volumes—leaving hundreds of orphaned disks billing silently forever! Also, restoring a 4 TB database from a snapshot lazy-loads blocks from Object Storage, causing slow first reads unless pre-warmed.",
              keyIdea: "Delete unattached volumes via FinOps automation and enable Fast Snapshot Restore for critical DBs.",
              whatChanged: [
                "Automated weekly check flags unattached disks older than 7 days",
                "Enabled Fast Snapshot Restore on primary ledger volume",
              ],
              notice: "Set `deleteOnTermination: true` ONLY for ephemeral root disks—keep it false + snapshot-protected for stateful DB disks until intentional cleanup!",
              code: `# Orphan disk cleanup policy:
# Snapshot -> archive if unattached > 7 days -> delete volume`,
              activeLines: [2],
              packet: "Orphan Cleanup",
              telemetry: [
                tm("Orphan Disks", "0 Unattached", "ok"),
                tm("Restore Speed", "Pre-Warmed", "ok"),
                tm("Waste Cut", "$1.9k/mo", "ok"),
              ],
              stages: [
                st("bad", "Orphan Disks", "VM Gone, Still Billed", "error", "Waste"),
                st("pol", "7d Cleanup", "Snap & Delete", "active", "Automated"),
                st("ok", "Clean Bill", "Zero Leaks", "done"),
              ],
              inspect: [
                kv("orphan_cleanup", "7d Auto", true),
                kv("fast_restore", "Enabled"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-09-hierarchical-data-lake-storage",
          2,
          "Hierarchical Data Lake Storage",
          "yaml",
          `ops = {
    "flat_object_rename_10k_files": "10,000 PUT + 10,000 DELETE calls (Minutes!)",
    "hierarchical_namespace_rename": "1 atomic metadata pointer flip (< 10ms!)",
}
for k, v in ops.items():
    print(f"{k:32s} -> {v}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Atomic Directory Renames & POSIX ACLs on Object Storage",
              explanation:
                "In flat Object Storage, renaming `/tmp/job_output/` to `/gold/2026-05-01/` forces Spark to copy and delete 10,000 files one by one! Hierarchical Data Lake Storage adds a real directory index on Object Storage so directory renames and POSIX ACLs are instant atomic O(1) operations.",
              keyIdea: "Hierarchical Namespaces give Object Storage true atomic directory renames and fine-grained folder ACLs.",
              whatChanged: [
                "Spark commit renamed staging folder of 10,000 files in 8 milliseconds",
                "Eliminated slow multi-minute copy-and-delete commit phases",
              ],
              notice: "If you don't use Iceberg/Delta metadata commits on flat buckets, Hierarchical Storage prevents messy partial directory moves.",
              code: `data_lake_storage:
  hierarchical_namespace: true  # Enables O(1) atomic directory rename!
  posix_acls: enabled           # Per-folder r/w/x permissions
  encryption: customer_managed_key`,
              activeLines: [2, 3],
              packet: "O(1) Dir Rename",
              telemetry: [
                tm("Rename Time", "8 ms (vs 4m)", "ok"),
                tm("API Calls", "1 Metadata Op", "ok"),
                tm("Folder ACLs", "POSIX Fine", "ok"),
              ],
              stages: [
                st("tmp", "_tmp/batch_1", "10k Part Files", "done"),
                st("hns", "HNS Index", "Atomic Rename", "active", "8ms O(1)"),
                st("gld", "gold/05-01/", "Instantly Live", "done"),
              ],
              inspect: [
                kv("hierarchical_ns", "true", true),
                kv("rename_complexity", "O(1)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Zone Isolation & Fine-Grained Directory Permissions",
              explanation:
                "With Hierarchical Storage, teams organize `/raw`, `/silver`, and `/gold` zones inside one governed lake with folder-level RBAC + POSIX ACLs—blocking raw ingestion service accounts from ever altering curated Gold reports.",
              keyIdea: "Enforce least-privilege directory ACLs across Bronze, Silver, and Gold zones.",
              whatChanged: [
                "Ingest service granted Write-Only on `/raw`; Read-Only blocked on `/gold`",
                "Analysts granted Read-Only on `/gold` with PII folders excluded",
              ],
              notice: "Prefer group-based ACLs rather than individual user IDs so onboarding/offboarding stays automatic.",
              code: `zone_acls:
  "/raw/":    { ingest_spn: "rwx", analysts: "---" }
  "/silver/": { spark_spn:  "rwx", analysts: "r-x" }
  "/gold/":   { dbt_spn:    "rwx", analysts: "r-x" }`,
              activeLines: [2, 3, 4],
              packet: "Zone ACLs",
              telemetry: [
                tm("Raw Isolation", "Locked", "ok"),
                tm("Gold Writes", "Pipeline Only", "ok"),
                tm("Analysts", "Gold Read-Only", "ok"),
              ],
              stages: [
                st("raw", "/raw Zone", "Ingest Only", "done"),
                st("sil", "/silver Zone", "Spark Cleanse", "active", "Scoped ACL"),
                st("gld", "/gold Zone", "BI Read-Only", "done"),
              ],
              inspect: [
                kv("acl_model", "Group POSIX", true),
                kv("analyst_raw_access", "Denied"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Bucket Per-Prefix Throttling & Small-File Metadata Bloat",
              explanation:
                "Even with a Hierarchical Namespace, dumping 500,000 tiny 2 KB JSON files into one folder slows Spark listing and hurts throughput. Use Iceberg/Delta compaction and date-partitioned prefixes (`dt=YYYY-MM-DD/hr=HH`).",
              keyIdea: "Combine Hierarchical Storage with Parquet compaction (128–256 MB files) for peak analytics speed.",
              whatChanged: [
                "Compacted 500,000 tiny JSON files into 80 Parquet files",
                "Lake scan speed improved 35x across Spark and SQL engines",
              ],
              notice: "Always disable Hierarchical Namespace ONLY if a legacy tool strictly expects flat key-value emulation.",
              code: `# Optimal layout: Hierarchical Namespace + Parquet Compaction
path_layout: "obj://datalake/silver/events/dt=2026-05-01/part-*.parquet"
target_file_mb: 256`,
              activeLines: [2, 3],
              packet: "Compacted Lake",
              telemetry: [
                tm("File Size", "256 MB Target", "ok"),
                tm("Scan Speed", "35x Faster", "ok"),
                tm("Meta Load", "Low", "ok"),
              ],
              stages: [
                st("bad", "500k Tiny Files", "Slow Listing", "error", "Small-File Tax"),
                st("cmp", "Compact Job", "256MB Parquet", "active", "35x Faster"),
                st("ok", "Clean Lake", "Sub-Sec Scan", "done"),
              ],
              inspect: [
                kv("target_file_mb", "256", true),
                kv("partition_key", "dt=YYYY-MM-DD"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Managed Databases",
      lessons: [
        makeCloudLesson(
          "cl-10-managed-sql-databases",
          3,
          "Managed SQL Databases & Read Replicas",
          "yaml",
          `db_topology = {
    "primary": {"zone": "az-1", "role": "writes + strong_reads"},
    "standby": {"zone": "az-2", "role": "sync_failover_backup"},
    "replica": {"zone": "az-3", "role": "async_analytics_reads"},
}
print("HA + Read Scaling Topology:", db_topology)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Managed SQL Offloads Backups, Patching & Multi-AZ HA",
              explanation:
                "Running Postgres yourself on a raw VM means waking up at 3 AM for disk failures, point-in-time WAL backups, and minor security patches. A Managed SQL Database automates synchronous Multi-AZ failover, automated PITR backups, and encrypted storage.",
              caption: "Primary Writer (AZ-1) -> Sync Standby (AZ-2 Failover) + Async Read Replicas (BI/Search)",
              keyIdea: "Managed SQL keeps ACID relational guarantees while automating HA failover and PITR backups.",
              whatChanged: [
                "Enabled synchronous Multi-AZ standby in Zone 2 (<60s failover)",
                "Automated continuous WAL archiving for 5-second Point-in-Time Recovery",
              ],
              notice: "Multi-AZ Standby is for High Availability (failover); Read Replicas are for scaling read traffic!",
              zones: [
                { id: "wr", label: "HA Write Pair", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "rd", label: "Read Scaling", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Standby vs Read Replica",
                kind: "cheatsheet",
                rows: [
                  { label: "Multi-AZ Standby", value: "Sync Copy · Failover", badge: "Zero Data Loss" },
                  { label: "Read Replica", value: "Async · Scales Reads", badge: "100ms Lag" },
                  { label: "PITR Backup", value: "Restore Any Second", badge: "30d Window" },
                ],
              },
              code: `managed_sql_db:
  engine: postgres_16
  multi_az_standby: true    # Synchronous failover copy
  read_replicas: 2          # Offload heavy read endpoints
  pitr_retention_days: 30`,
              activeLines: [3, 4, 5],
              packet: "Multi-AZ + PITR",
              telemetry: [
                tm("Failover", "< 45 sec", "ok"),
                tm("RPO Loss", "0 (Sync HA)", "ok"),
                tm("Backups", "30d PITR", "ok"),
              ],
              stages: [
                st("pri", "Primary AZ-1", "Handles Writes", "done"),
                st("stb", "Sync Standby", "AZ-2 Hot Copy", "active", "Auto Failover"),
                st("rep", "Read Replica", "BI + Dashboards", "done"),
              ],
              inspect: [
                kv("ha_mode", "Sync Multi-AZ", true),
                kv("pitr_days", "30"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Routing Read-Heavy Traffic to Async Read Replicas",
              explanation:
                "If 85% of database queries are product catalog searches and reporting exports, sending them to a Read-Only Replica endpoint keeps primary writer CPU calm and responsive for checkout transactions.",
              keyIdea: "Split `WRITE_DB_URL` (primary) and `READ_DB_URL` (read replicas) in your application config.",
              whatChanged: [
                "Routed search and export queries to Read Replica pool",
                "Primary writer CPU dropped from 82% to 24%",
              ],
              notice: "Remember Read Replicas lag by ~20–200ms! Immediately after a user updates their profile, read from Primary ('read-your-own-writes').",
              code: `# Split read vs write pools; read critical post-write steps from Primary!
def get_order_after_checkout(order_id):
    return primary_db.fetch(order_id)  # Avoids 100ms replica lag race!`,
              activeLines: [3],
              packet: "Read/Write Split",
              telemetry: [
                tm("Primary CPU", "82% -> 24%", "ok"),
                tm("Replica Lag", "45 ms", "ok"),
                tm("Read QPS", "4x Scaled", "ok"),
              ],
              stages: [
                st("app", "App Router", "Split R/W", "done"),
                st("pri", "Primary Writer", "Checkout TX", "active", "24% CPU"),
                st("rep", "2 Read Replicas", "Catalog + BI", "done"),
              ],
              inspect: [
                kv("primary_cpu", "24%", true),
                kv("replica_lag_ms", "45"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Read-After-Write Stale Reads & Missing Connection Pool",
              explanation:
                "Sending a user straight to an async Read Replica 5ms after they submit an order can show 'Order not found!' due to replication lag. Also, never let 200 app containers open direct unpooled connections!",
              keyIdea: "Read critical user-mutated records from Primary and sit a Connection Pooler in front of SQL.",
              whatChanged: [
                "Enabled managed Connection Pooler to cap backend Postgres connections",
                "Pinned post-checkout confirmation read to Primary endpoint",
              ],
              notice: "Test failing over your Primary in Staging once a quarter to confirm your app reconnects cleanly!",
              code: `# Guard against replica lag + connection exhaustion
checkout_confirm = primary_pool.query(...)
catalog_browse   = replica_pool.query(...)`,
              activeLines: [2, 3],
              packet: "Lag + Pool Guard",
              telemetry: [
                tm("Stale Read Bug", "0%", "ok"),
                tm("Max Conns", "Pooled Safe", "ok"),
                tm("Failover Drill", "Verified", "ok"),
              ],
              stages: [
                st("bad", "Replica Read", "45ms Too Early!", "error", "Stale 404"),
                st("fix", "Primary Confirm", "Strong Read", "active", "Exact"),
                st("ok", "Pooled Conns", "Zero Exhaust", "done"),
              ],
              inspect: [
                kv("read_your_writes", "Primary Route", true),
                kv("pooler", "Active"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-11-globally-distributed-nosql",
          3,
          "Globally Distributed NoSQL Databases",
          "yaml",
          `nosql_item = {
    "pk": "tenant#t_42",       # Partition Key -> picks physical shard
    "sk": "order#2026-05-01",  # Sort Key -> ordered inside partition
    "total_usd": 149.50,
}
print("O(1) Partition lookup key:", nosql_item["pk"], nosql_item["sk"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Partition Keys, Horizontal Sharding & Single-Digit ms Scale",
              explanation:
                "Relational SQL struggles when one table hits 50 TB and 500,000 writes/sec across continents. Globally Distributed NoSQL hashes a Partition Key (`tenant#42`) to spread items across hundreds of independent storage partitions—guaranteeing <10ms latency at petabyte scale.",
              caption: "Partition Key Hash -> Independent Storage Shards -> Multi-Region Active-Active Replicas",
              keyIdea: "NoSQL trades arbitrary SQL joins for predictable single-digit millisecond horizontal scale.",
              whatChanged: [
                "Designed composite key `(pk = user_id, sk = created_ts)`",
                "Reads and writes stay <8ms even as table scales from 1 GB to 20 TB",
              ],
              notice: "In distributed NoSQL, you model tables around your exact access patterns FIRST, not normalized 3NF!",
              zones: [
                { id: "key", label: "Hash Router", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "shd", label: "Distributed Shards", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Managed SQL vs Distributed NoSQL",
                kind: "cheatsheet",
                rows: [
                  { label: "Managed SQL", value: "Complex Joins + ACID", badge: "Vertical + Replicas" },
                  { label: "Distrib NoSQL", value: "Key-Value/Doc · <10ms", badge: "Infinite Shard" },
                  { label: "Consistency", value: "Tunable (Strong/Event)", badge: "Multi-Region" },
                ],
              },
              code: `nosql_table:
  partition_key: user_id      # High cardinality!
  sort_key:      event_ts     # Range queries within user
  regions:       [us-east, eu-west, ap-south]`,
              activeLines: [2, 3, 4],
              packet: "Consistent Shard",
              telemetry: [
                tm("Read p99", "6 ms", "ok"),
                tm("Write Scale", "500k RPS", "ok"),
                tm("Regions", "3 Active", "ok"),
              ],
              stages: [
                st("pk", "Hash(pk)", "Select Shard", "done"),
                st("shd", "Shard #42", "Sorted B-Tree", "active", "6ms p99"),
                st("rep", "Global Sync", "3 Regions", "done"),
              ],
              inspect: [
                kv("partition_key", "user_id", true),
                kv("p99_ms", "6"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Tunable Consistency & Multi-Region Active-Active Writes",
              explanation:
                "Globally Distributed NoSQL lets you choose consistency per request: Eventual/Session consistency reads cheaply from the nearest local continent (<10ms), while Strong consistency coordinates quorum reads when strict freshness is mandatory.",
              keyIdea: "Session consistency gives users 'read-your-own-writes' locally at <10ms without cross-ocean locks.",
              whatChanged: [
                "User profile reads use Session consistency from local EU region (7ms)",
                "Cross-region async replication syncs updates to US/APAC in <1s",
              ],
              notice: "Multi-region Active-Active writes need deterministic conflict resolution (like Last-Write-Wins or custom merge).",
              code: `consistency_profile:
  catalog_reads:  eventual       # Fastest & cheapest
  user_profile:   session        # Read-your-own-writes locally
  wallet_balance: strong_quorum  # Zero stale reads`,
              activeLines: [2, 3, 4],
              packet: "Tunable Quorum",
              telemetry: [
                tm("Local Read", "7 ms", "ok"),
                tm("Session Sync", "Monotonic", "ok"),
                tm("Global RTO", "< 5 sec", "ok"),
              ],
              stages: [
                st("eu", "EU Edge App", "Session Token", "done"),
                st("loc", "EU Replica", "7ms Local Read", "active", "Session OK"),
                st("glb", "US + APAC", "Async Replicate", "done"),
              ],
              inspect: [
                kv("consistency", "Session", true),
                kv("local_latency", "7 ms"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Hot Partition Keys & Full Table Scans",
              explanation:
                "Using `partition_key = 'country'` puts 60% of writes on `'US'`—throttling that single physical shard even if 99 other shards sit empty! And never run `Scan` queries in production APIs.",
              keyIdea: "Pick high-cardinality Partition Keys (`user_id`, `order_id#shard`) and always `Query` by key—never `Scan`.",
              whatChanged: [
                "Changed `pk` from `status='open'` (5 values) to `order_id` (millions)",
                "Eliminated hot-partition throttling completely",
              ],
              notice: "Enable TTL (Time-To-Live) on NoSQL items like sessions/OTP codes so expired data deletes for free!",
              code: `# BAD PK: status="pending" -> all writes hammer 1 shard!
# GOOD PK: tenant_id + "#" + bucket(0..15) -> spreads load evenly
pk = f"{tenant_id}#{hash(order_id) % 16}"`,
              activeLines: [3],
              packet: "Hot-Key Fix",
              telemetry: [
                tm("Throttles", "0", "ok"),
                tm("Shard Spread", "16x Even", "ok"),
                tm("Table Scans", "Banned", "ok"),
              ],
              stages: [
                st("bad", "Low-Card PK", "Shard Throttled!", "error", "Hot Partition"),
                st("fix", "High-Card PK", "Even Hash", "active", "Balanced"),
                st("ok", "Smooth 500k", "Zero 429s", "done"),
              ],
              inspect: [
                kv("pk_strategy", "tenant#bucket16", true),
                kv("table_scan", "Forbidden"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-12-managed-postgres-mysql",
          3,
          "Managed Postgres & MySQL Operations",
          "yaml",
          `tuning = {
    "pg_max_connections": 200,
    "pgbouncer_pool_size": 40,
    "vacuum_autoscale": True,
    "slow_query_log_ms": 200,
}
print("Healthy Managed Postgres Guardrails:", tuning)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Parameter Groups, Extensions & Minor-Version Auto-Patching",
              explanation:
                "Managed Postgres and MySQL let you customize engine parameters (`work_mem`, `log_min_duration_statement = 200ms`) and enable extensions (`pgvector`, `pg_stat_statements`) declaratively while automating zero-surprise minor security updates in maintenance windows.",
              keyIdea: "Enable `pg_stat_statements` and slow-query logging on Day 1 so performance bottlenecks never hide.",
              whatChanged: [
                "Enabled `pg_stat_statements` + 200ms slow query log threshold",
                "Pinned Sunday 03:00 UTC maintenance window for minor security patches",
              ],
              notice: "Test major engine upgrades (e.g., Postgres 15 -> 16) on a snapshot clone in Staging before touching Production!",
              code: `postgres_parameters:
  shared_preload_libraries: "pg_stat_statements"
  log_min_duration_statement: 200 # Log any SQL slower than 200ms
  wal_level: logical              # Ready for CDC streaming`,
              activeLines: [2, 3, 4],
              packet: "Engine Tuning",
              telemetry: [
                tm("Slow Log", "> 200 ms", "ok"),
                tm("Stats Ext", "Active", "ok"),
                tm("Auto-Patch", "Sun 03:00", "ok"),
              ],
              stages: [
                st("prm", "Param Group", "Slow Log + Stats", "done"),
                st("eng", "Managed PG 16", "Tracks Top SQL", "active", "Observed"),
                st("mnt", "Maint Window", "Safe Minor Fix", "done"),
              ],
              inspect: [
                kv("slow_log_ms", "200", true),
                kv("wal_level", "logical"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Blue-Green Engine Upgrades & Index-Safe Migrations",
              explanation:
                "Upgrading Postgres 14 -> 16 in-place can cause 20 minutes of downtime. Managed Blue-Green Deployments spin up a synchronized Postgres 16 Green twin via logical replication, let you test it, and cut over in under 10 seconds!",
              keyIdea: "Use Managed Blue-Green upgrades and `CREATE INDEX CONCURRENTLY` so schema changes never lock production writes.",
              whatChanged: [
                "Built Postgres 16 Green twin with zero impact on live Postgres 14",
                "Created new lookup index with `CONCURRENTLY` (zero write locks)",
              ],
              notice: "Plain `CREATE INDEX` in Postgres locks ALL table writes until finished—always add `CONCURRENTLY`!",
              code: `-- Zero-downtime index creation in Postgres:
CREATE INDEX CONCURRENTLY idx_orders_tenant_created
ON orders (tenant_id, created_at DESC);`,
              activeLines: [2],
              packet: "Online Index",
              telemetry: [
                tm("Write Lock", "0 ms", "ok"),
                tm("Upgrade Cut", "< 10 sec", "ok"),
                tm("Rollback", "Blue Warm", "ok"),
              ],
              stages: [
                st("blu", "Blue PG 14", "Live Writes", "done"),
                st("grn", "Green PG 16", "Logical Sync", "active", "Blue-Green"),
                st("cut", "10s Cutover", "Zero Downtime", "done"),
              ],
              inspect: [
                kv("index_mode", "CONCURRENTLY", true),
                kv("upgrade_rto", "< 10s"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Autovacuum Bloat & Transaction ID Wraparound",
              explanation:
                "Postgres MVCC keeps old updated/deleted row versions ('dead tuples') until `autovacuum` cleans them. On high-churn tables, default autovacuum thresholds are too lazy—causing table bloat and even emergency read-only shutdown from XID wraparound!",
              keyIdea: "Tune aggressive per-table `autovacuum` settings on high-churn tables and alert on oldest open transactions.",
              whatChanged: [
                "Tuned `autovacuum_vacuum_scale_factor = 0.02` on hot `job_queue` table",
                "Added idle-in-transaction timeout (`30s`) so forgotten locks never stall vacuum",
              ],
              notice: "A single `BEGIN;` transaction left idle for days blocks `autovacuum` across the entire database!",
              code: `ALTER TABLE job_queue SET (autovacuum_vacuum_scale_factor = 0.02);
ALTER DATABASE prod SET idle_in_transaction_session_timeout = '30s';`,
              codeLang: "sql",
              activeLines: [1, 2],
              packet: "Vacuum Guard",
              telemetry: [
                tm("Dead Tuples", "< 2%", "ok"),
                tm("Idle TX Cap", "30 sec", "ok"),
                tm("XID Risk", "Healthy", "ok"),
              ],
              stages: [
                st("bad", "Idle TX 6h", "Blocks Vacuum!", "error", "Table Bloat"),
                st("vac", "Tuned Vacuum", "Scale 0.02", "active", "Clean Pages"),
                st("ok", "Fast Indexes", "Healthy XID", "done"),
              ],
              inspect: [
                kv("vacuum_scale", "0.02", true),
                kv("idle_tx_timeout", "30s"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-13-managed-redis-cache",
          3,
          "Managed Redis In-Memory Cache",
          "python",
          `cache = {}
def get_product(pid, db):
    if pid in cache:
        return cache[pid], "CACHE_HIT (<1ms)"
    val = db[pid]
    cache[pid] = val
    return val, "CACHE_MISS -> POPULATED"

db = {"p1": {"name": "Keyboard", "usd": 99}}
print(get_product("p1", db))
print(get_product("p1", db))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Cache-Aside Pattern Cuts DB Load 90% at Sub-ms Latency",
              explanation:
                "Managed Redis stores hot JSON objects, session tokens, and rate-limit counters entirely in RAM across a clustered service. In Cache-Aside, the app checks Redis first (<1ms); only on a miss does it query SQL and populate Redis with a TTL.",
              keyIdea: "Cache-Aside keeps your relational DB as the source of truth while serving 90%+ of hot reads from RAM.",
              whatChanged: [
                "Hot product detail pages served from Redis in 0.7ms",
                "Postgres read queries dropped by 92% during peak flash sales",
              ],
              notice: "Always attach a `TTL` (`EX 300`) to every cache key so stale data eventually heals itself!",
              code: `def get_catalog_item(item_id: str):
    if cached := redis.get(f"item:{item_id}"):
        return json.loads(cached)
    row = sql_db.fetch_item(item_id)
    redis.set(f"item:{item_id}", json.dumps(row), ex=300)
    return row`,
              activeLines: [2, 5],
              packet: "Cache-Aside",
              telemetry: [
                tm("Hit Latency", "0.7 ms", "ok"),
                tm("DB Load Cut", "-92%", "ok"),
                tm("Key TTL", "300 sec", "ok"),
              ],
              stages: [
                st("app", "API Pod", "Check Redis", "done"),
                st("red", "Managed Redis", "0.7ms RAM Hit", "active", "92% Hits"),
                st("sql", "Managed SQL", "8% Misses Only", "done"),
              ],
              inspect: [
                kv("pattern", "Cache-Aside", true),
                kv("ttl_sec", "300"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Eviction Policies (`allkeys-lru`) & Cluster Replication",
              explanation:
                "Memory is finite! Managed Redis shards keys across nodes with primary + replica failover and applies `allkeys-lru` eviction when caching so least-recently-used keys step aside cleanly—while separate session/rate-limit clusters use `noeviction`.",
              keyIdea: "Use `allkeys-lru` for pure caches and `noeviction` when Redis holds durable session/queue state.",
              whatChanged: [
                "Configured `maxmemory-policy: allkeys-lru` on catalog cache cluster",
                "Enabled Multi-AZ Redis replica for <15s automatic failover",
              ],
              notice: "Keep pure cache and critical session state on separate Redis clusters if eviction policies conflict!",
              code: `managed_redis:
  eviction_policy: allkeys-lru # Safe for pure read cache
  tls_in_transit: required
  multi_az_replica: true`,
              activeLines: [2, 3, 4],
              packet: "LRU + HA Failover",
              telemetry: [
                tm("Eviction", "allkeys-lru", "ok"),
                tm("In-Transit", "TLS", "ok"),
                tm("HA Replica", "Multi-AZ", "ok"),
              ],
              stages: [
                st("pri", "Redis Primary", "Sharded RAM", "done"),
                st("lru", "LRU Policy", "Evicts Cold Key", "active", "No OOM"),
                st("rep", "AZ Replica", "Instant Standby", "done"),
              ],
              inspect: [
                kv("maxmemory_policy", "allkeys-lru", true),
                kv("tls", "Required"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Cache Stampede (Thundering Herd) & `KEYS *`",
              explanation:
                "When a super-hot cache key expires at 12:00:00, 5,000 concurrent requests miss Redis simultaneously and stampede Postgres! Also, running `KEYS *` in prod freezes single-threaded Redis. Use `SCAN` and add random TTL jitter + singleflight locking.",
              keyIdea: "Prevent cache stampedes with TTL jitter + mutex/singleflight, and never run `KEYS *` in production.",
              whatChanged: [
                "Added +/- 20% random jitter to TTLs so keys don't expire together",
                "Added per-key singleflight lock so only 1 worker queries DB on miss",
              ],
              notice: "Also cache negative lookups (`NULL` sentinel for 30s) to stop cache penetration attacks on missing IDs!",
              code: `# Jittered TTL + negative sentinel prevents thundering herd stampedes
ttl = 300 + random.randint(0, 60)
redis.set(key, payload or "__NULL__", ex=ttl if payload else 30)`,
              activeLines: [2, 3],
              packet: "Stampede Guard",
              telemetry: [
                tm("Stampedes", "0", "ok"),
                tm("TTL Jitter", "+0..60s", "ok"),
                tm("KEYS * Banned", "Use SCAN", "ok"),
              ],
              stages: [
                st("bad", "5k Misses", "Slams Postgres!", "error", "Stampede"),
                st("jit", "Jitter + Lock", "1 DB Fetch", "active", "Singleflight"),
                st("ok", "Calm SQL", "Cache Refilled", "done"),
              ],
              inspect: [
                kv("ttl_jitter", "0..60s", true),
                kv("negative_cache", "30s"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "Cloud Networking",
      lessons: [
        makeCloudLesson(
          "cl-14-vpc-subnets-routing",
          4,
          "Virtual Private Clouds (VPC & Subnets)",
          "yaml",
          `vpc_cidr = "10.20.0.0/16"
subnets = [
    {"name": "public-az1",  "cidr": "10.20.1.0/24",  "route": "Internet Gateway", "hosts": 251},
    {"name": "private-az1", "cidr": "10.20.10.0/24", "route": "NAT / Internal",   "hosts": 251},
    {"name": "db-az1",      "cidr": "10.20.20.0/24", "route": "Local VPC Only",   "hosts": 251},
]
for s in subnets:
    print(f"{s['name']:12s} | {s['cidr']:14s} | route={s['route']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Private Virtual Networks Inside Shared Cloud Hardware",
              explanation:
                "A Virtual Private Cloud (VPC) is your isolated private IPv4/IPv6 network (`10.20.0.0/16`) carved into three tiers across Availability Zones: Public Subnets (Load Balancers), Private App Subnets (APIs/Pods), and Isolated DB Subnets (zero internet route).",
              caption: "Internet -> Public Subnet (LB/NAT) -> Private App Subnet -> Isolated DB Subnet",
              keyIdea: "Only Load Balancers belong in Public Subnets; application servers and databases stay in Private Subnets.",
              whatChanged: [
                "Carved `10.20.0.0/16` into non-overlapping Public, Private, and DB subnets",
                "Removed public IP addresses from all application VMs and databases",
              ],
              notice: "Plan non-overlapping VPC CIDRs across environments (`10.20.x` prod vs `10.30.x` staging) so VPC peering never collides!",
              zones: [
                { id: "pub", label: "Public Edge", fromIdx: 0, toIdx: 0, tone: "amber" },
                { id: "prv", label: "Private App Tier", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "db", label: "Isolated Data", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "3-Tier VPC Subnet Layout",
                kind: "cheatsheet",
                rows: [
                  { label: "Public Subnet", value: "LB + NAT Gateway", badge: "0.0.0.0->IGW" },
                  { label: "Private App", value: "APIs + K8s Pods", badge: "No Public IP" },
                  { label: "Isolated DB", value: "SQL + Redis", badge: "Local Route" },
                ],
              },
              code: `vpc:
  cidr: 10.20.0.0/16
  subnets:
    public:   [10.20.1.0/24, 10.20.2.0/24]    # Route -> Internet Gateway
    private:  [10.20.10.0/24, 10.20.11.0/24]  # Route -> NAT Gateway
    database: [10.20.20.0/24, 10.20.21.0/24]  # Route -> Local VPC only`,
              activeLines: [2, 4, 5, 6],
              packet: "3-Tier VPC",
              telemetry: [
                tm("Public DB IPs", "0", "ok"),
                tm("AZ Spread", "2+ Zones", "ok"),
                tm("CIDR Overlap", "None", "ok"),
              ],
              stages: [
                st("pub", "Public Subnet", "LB + NAT GW", "done"),
                st("prv", "Private App", "APIs & Pods", "active", "No Public IP"),
                st("db", "Isolated DB", "Local VPC Only", "done"),
              ],
              inspect: [
                kv("vpc_cidr", "10.20.0.0/16", true),
                kv("db_internet_route", "None"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Route Tables, NAT Gateways & Private Service Endpoints",
              explanation:
                "Private app Pods still need to download OS patches or talk to Object Storage without getting a public IP. Outbound internet traffic flows one-way through a NAT Gateway—or even better, Private Service Endpoints route straight to Object Storage over the cloud backbone at $0 NAT cost!",
              keyIdea: "Use Private Service Endpoints for Object Storage/Vault traffic instead of paying NAT Gateway per-GB fees.",
              whatChanged: [
                "Added Gateway Endpoint for Managed Object Storage inside Private Route Table",
                "Eliminated $1,400/month in NAT Gateway data processing charges",
              ],
              notice: "A NAT Gateway allows private instances to initiate outbound calls while blocking unsolicited inbound internet traffic.",
              code: `private_route_table:
  - dest: 10.20.0.0/16         -> local
  - dest: object_storage_list  -> private_backbone_endpoint # $0 NAT fee!
  - dest: 0.0.0.0/0            -> nat_gateway`,
              activeLines: [3, 4],
              packet: "Private Endpoint",
              telemetry: [
                tm("NAT Fee Saved", "$1.4k/mo", "ok"),
                tm("Backbone Path", "Private", "ok"),
                tm("Inbound Exposed", "0 Ports", "ok"),
              ],
              stages: [
                st("pod", "Private Pod", "Read Lake File", "done"),
                st("ep", "VPC Endpoint", "Backbone Route", "active", "$0 NAT Fee"),
                st("obj", "Object Store", "Never Hits Net", "done"),
              ],
              inspect: [
                kv("object_route", "Private Endpoint", true),
                kv("nat_savings", "$1,400/mo"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Tiny `/28` Subnets Running Out of Pod IPs",
              explanation:
                "Creating a `/28` subnet gives only 11 usable IPs (the cloud reserves 5 IPs per subnet!). When Kubernetes autoscaling boots 20 Pods using VPC-native IPs, deployments stall with `InsufficientFreeAddresses`!",
              keyIdea: "Size private app subnets generously (`/22` or `/21` = 1,000–2,000 IPs) when running Kubernetes.",
              whatChanged: [
                "Expanded K8s private subnet sizing from `/26` to `/21` (2,043 usable IPs)",
                "Cluster autoscaler bursts cleanly without IP exhaustion",
              ],
              notice: "Never assign `10.0.0.0/8` to a single VPC—you will have zero clean CIDR room left for peering or VPNs!",
              code: `# Subnet sizing math: cloud reserves 5 IPs per subnet
# /28 = 11 usable IPs  (TOO SMALL for K8s!)
# /21 = 2,043 usable IPs (Safe for multi-node K8s autoscaling)`,
              activeLines: [2, 3],
              packet: "CIDR Sizing",
              telemetry: [
                tm("Usable IPs", "2,043 / AZ", "ok"),
                tm("K8s Burst", "Unblocked", "ok"),
                tm("Reserved", "5 / Subnet", "ok"),
              ],
              stages: [
                st("bad", "/28 Subnet", "Only 11 IPs!", "error", "IP Exhaust"),
                st("ok", "/21 Subnet", "2,043 Free IPs", "active", "K8s Ready"),
                st("scl", "Autoscale", "Zero IP Errors", "done"),
              ],
              inspect: [
                kv("k8s_subnet_mask", "/21 (2,043 IPs)", true),
                kv("cloud_reserved", "5 per subnet"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-15-layer4-load-balancers",
          4,
          "Layer-4 Load Balancers (TCP/UDP)",
          "yaml",
          `backends = ["10.20.10.5:8443", "10.20.11.8:8443", "10.20.10.9:8443"]
def l4_hash(src_ip, src_port):
    idx = hash((src_ip, src_port)) % len(backends)
    return backends[idx]

print("Flow 1 ->", l4_hash("203.0.113.4", 51002))
print("Flow 2 ->", l4_hash("203.0.113.4", 51003))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Wire-Speed TCP/UDP Forwarding Without Inspecting HTTP",
              explanation:
                "A Layer-4 Load Balancer inspects ONLY the IP + TCP/UDP 5-tuple (`srcIP, srcPort, dstIP, dstPort, proto`) and forwards packets straight to healthy backend targets at millions of packets per second and microsecond latency—without decrypting TLS.",
              keyIdea: "L4 Load Balancers operate at the Transport layer (TCP/UDP), ideal for extreme throughput or non-HTTP protocols.",
              whatChanged: [
                "L4 LB distributes raw TCP 443 and gRPC/MQTT streams across 6 nodes",
                "Preserves client source IP and handles 2M+ concurrent connections",
              ],
              notice: "Because L4 doesn't decrypt TLS, it CANNOT route `/api` vs `/static` paths—use L7 Gateways for path routing!",
              code: `l4_load_balancer:
  protocol: TCP
  port: 443
  health_check: { protocol: TCP, interval_sec: 10 }
  preserve_client_ip: true`,
              activeLines: [2, 4, 5],
              packet: "L4 Pass-Through",
              telemetry: [
                tm("Added Latency", "< 0.2 ms", "ok"),
                tm("TLS Mode", "Pass-Through", "ok"),
                tm("Throughput", "Millions PPS", "ok"),
              ],
              stages: [
                st("cli", "Client TCP", "SYN -> VIP", "done"),
                st("l4", "L4 Balancer", "5-Tuple Hash", "active", "<0.2ms"),
                st("tgt", "Backend Nodes", "TLS End-to-End", "done"),
              ],
              inspect: [
                kv("osi_layer", "Layer 4 (TCP/UDP)", true),
                kv("inspects_http", "False"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. TCP Health Checks, Connection Draining & Static Anycast IPs",
              explanation:
                "L4 Load Balancers expose static IP addresses (unlike L7 DNS names), making them perfect for strict firewall allowlisting by B2B partners. Active TCP probes drop dead nodes in 10s while draining existing connections cleanly.",
              keyIdea: "Use L4 Load Balancers when partners need static IP allowlisting, end-to-end TLS, or raw TCP/UDP speed.",
              whatChanged: [
                "Issued static Elastic IP per AZ for B2B webhook allowlisting",
                "Configured 30s connection draining before target deregistration",
              ],
              notice: "L4 balances per TCP *connection*, not per HTTP request—long-lived HTTP/2 or gRPC connections can stick to 1 backend unless rotated!",
              code: `target_group:
  deregistration_delay_sec: 30
  cross_zone_load_balancing: true
  static_ips: [198.51.100.10, 198.51.100.11]`,
              activeLines: [2, 3, 4],
              packet: "Static VIP Drain",
              telemetry: [
                tm("Static IPs", "2 Anycast/AZ", "ok"),
                tm("Drain Window", "30 sec", "ok"),
                tm("Cross-Zone", "Balanced", "ok"),
              ],
              stages: [
                st("ip", "Static VIP", "Partner Allowed", "done"),
                st("prb", "TCP Probe", "Healthy Check", "active", "10s"),
                st("drn", "30s Drain", "Zero Drop", "done"),
              ],
              inspect: [
                kv("static_ips", "Supported", true),
                kv("drain_sec", "30"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Long-Lived HTTP/2 Connections Pinning to One Pod",
              explanation:
                "Because an L4 LB balances once when the TCP connection opens, a gRPC client keeping one persistent HTTP/2 connection open sends 100% of its 10,000 RPCs to a SINGLE backend Pod—starving the others!",
              keyIdea: "For gRPC/HTTP2 traffic, place an L7 proxy in front or configure client-side `MAX_CONNECTION_AGE`.",
              whatChanged: [
                "Set `max_connection_age: 60s` on gRPC servers so L4 spreads flows evenly",
                "Backend Pod CPU spread balanced within 5% across all replicas",
              ],
              notice: "Enable Cross-Zone Load Balancing when target counts differ across Availability Zones.",
              code: `# Force gRPC clients to reconnect periodically across L4 LB
grpc_server_options:
  max_connection_age_ms: 60000
  max_connection_age_grace_ms: 5000`,
              activeLines: [3, 4],
              packet: "gRPC Rebalance",
              telemetry: [
                tm("Pod Skew", "< 5%", "ok"),
                tm("Conn Age Cap", "60 sec", "ok"),
                tm("Zero Drops", "Graceful GOAWAY", "ok"),
              ],
              stages: [
                st("bad", "1 Sticky TCP", "Pod 1 at 99%!", "error", "gRPC Pin"),
                st("age", "60s Max Age", "Re-Hashes Flow", "active", "Even Spread"),
                st("ok", "All 6 Pods", "Balanced 25%", "done"),
              ],
              inspect: [
                kv("grpc_conn_age", "60s", true),
                kv("skew_fixed", "True"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-16-layer7-application-gateways",
          4,
          "Layer-7 Application Gateways & WAF",
          "yaml",
          `def l7_route(host, path, headers):
    if "UNION SELECT" in path:
        return "403 WAF_BLOCKED"
    if host == "api.app.internal" and path.startswith("/v2/orders"):
        return "-> orders_v2_pool (HTTP/2)"
    if path.startswith("/auth"):
        return "-> auth_pool"
    return "404 NO_MATCH"

print(l7_route("api.app.internal", "/v2/orders/9", {}))
print(l7_route("api.app.internal", "/v2/orders?id=1 UNION SELECT", {}))`,
          [
            {
              tag: "CONCEPT",
              title: "1. TLS Termination + Smart Host, Path & Header Routing",
              explanation:
                "A Layer-7 Application Gateway terminates HTTPS/TLS at the edge, inspects HTTP paths, hosts, cookies, and headers, runs Web Application Firewall (WAF) rules, and routes `/orders` vs `/auth` vs `/v2` to totally different microservices.",
              caption: "HTTPS Client -> L7 Gateway (TLS + WAF + Path Router) -> Specialized Backend Pools",
              keyIdea: "L7 Gateways inspect full HTTP context for smart routing, TLS offload, and WAF security.",
              whatChanged: [
                "Centralized TLS 1.3 certificates on one L7 Application Gateway",
                "Routed `/orders/*` and `/auth/*` to separate microservices cleanly",
              ],
              notice: "L4 Load Balancers forward blind TCP; L7 Gateways understand HTTP paths, canary headers, and OWASP attacks.",
              zones: [
                { id: "gw", label: "L7 TLS + WAF Edge", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "svc", label: "Microservice Pools", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "L4 Load Balancer vs L7 Gateway",
                kind: "cheatsheet",
                rows: [
                  { label: "Layer-4 LB", value: "TCP/UDP · Pass-Through", badge: "Fastest" },
                  { label: "Layer-7 GW", value: "HTTP Path/Host + WAF", badge: "Smartest" },
                  { label: "Best Practice", value: "Edge L7 -> App Pods", badge: "Web APIs" },
                ],
              },
              code: `l7_gateway:
  tls_policy: TLS_1_3_STRICT
  waf_ruleset: OWASP_CORE_3_3
  routes:
    - { path: "/orders/*", backend: orders_svc }
    - { path: "/auth/*",   backend: auth_svc }`,
              activeLines: [2, 3, 5, 6],
              packet: "L7 Path Route",
              telemetry: [
                tm("OSI Layer", "Layer 7 HTTP", "ok"),
                tm("WAF Shield", "OWASP Active", "ok"),
                tm("TLS Policy", "TLS 1.3", "ok"),
              ],
              stages: [
                st("usr", "HTTPS Req", "/orders/42", "done"),
                st("gw", "L7 Gateway", "TLS + WAF Scan", "active", "Path Match"),
                st("svc", "orders_svc", "HTTP/2 Clean", "done"),
              ],
              inspect: [
                kv("osi_layer", "Layer 7", true),
                kv("waf_enabled", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Canary Header Splitting & Weighted Blue-Green Traffic",
              explanation:
                "Because an L7 Gateway reads HTTP headers and weights, you can send 95% of traffic to `orders-v1` and 5% (or QA testers with `X-Beta: true`) to `orders-v2` with zero DNS changes!",
              keyIdea: "L7 traffic splitting enables instant canary rollouts and header-based QA testing.",
              whatChanged: [
                "Split `/orders/*` traffic 95% v1 / 5% v2 canary",
                "Routed `X-Beta: true` internal QA requests 100% to v2",
              ],
              notice: "Always attach `X-Forwarded-For` and `X-Forwarded-Proto` so backend logs record real client IPs and HTTPS scheme.",
              code: `traffic_split:
  - match_header: { X-Beta: "true" } -> orders_v2 (100%)
  - default:
      - { target: orders_v1, weight: 95 }
      - { target: orders_v2, weight: 5 }`,
              activeLines: [2, 4, 5],
              packet: "Canary Split",
              telemetry: [
                tm("v1 Weight", "95%", "ok"),
                tm("v2 Canary", "5% + QA", "ok"),
                tm("Cutover", "Zero DNS Wait", "ok"),
              ],
              stages: [
                st("hdr", "Inspect Req", "Weight + Header", "done"),
                st("v1", "orders_v1", "95% Traffic", "done"),
                st("v2", "orders_v2", "5% + X-Beta", "active", "Canary"),
              ],
              inspect: [
                kv("canary_pct", "5%", true),
                kv("qa_header", "X-Beta: true"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Bypassing L7 WAF via Direct Origin IP & Timeout Mismatch",
              explanation:
                "If your backend instances sit on public IPs, attackers bypass your L7 WAF completely! Restrict backend Security Groups to accept traffic ONLY from the Gateway, and keep backend keepalive timeouts LONGER than the Gateway timeout to prevent random `502 Bad Gateway` races.",
              keyIdea: "Lock origin ingress strictly to the L7 Gateway and set `app_keepalive > gateway_idle_timeout`.",
              whatChanged: [
                "Blocked direct public internet access to origin servers",
                "Set app HTTP keepalive to 65s (> Gateway 60s idle timeout)",
              ],
              notice: "If the app closes an idle connection at 60.0s right as the Gateway reuses it, users get intermittent 502s!",
              code: `# Prevent 502 keepalive race: Backend timeout MUST exceed L7 Gateway!
gateway_idle_timeout_sec: 60
app_keepalive_timeout_sec: 65`,
              activeLines: [2, 3],
              packet: "502 Keepalive Fix",
              telemetry: [
                tm("Direct Bypass", "Blocked", "ok"),
                tm("502 Races", "0", "ok"),
                tm("App Timeout", "65s > 60s", "ok"),
              ],
              stages: [
                st("bad", "Direct Hit", "Bypasses WAF!", "error", "Blocked"),
                st("gw", "L7 GW (60s)", "Only Allowed Src", "done"),
                st("app", "App (65s)", "Zero 502 Race", "done"),
              ],
              inspect: [
                kv("app_keepalive", "65s > 60s", true),
                kv("waf_bypass", "Closed"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-17-global-edge-cdn-front-door",
          4,
          "Global Edge CDN & Front Door Routing",
          "yaml",
          `regions = ["us-east", "eu-west", "ap-south"]
def edge_route(user_region, is_static_asset):
    if is_static_asset:
        return f"EDGE_POP_CACHE_HIT ({user_region} · 12ms)"
    return f"ANYCAST_EDGE -> FASTEST_HEALTHY_ORIGIN ({user_region})"

print(edge_route("ap-south", True))
print(edge_route("ap-south", False))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Edge PoPs Serve Static Assets & Terminate TLS Near Users",
              explanation:
                "A user in Mumbai hitting a server in Virginia waits ~220ms per round trip just for light speed in fiber! A Global Edge CDN & Front Door puts 300+ Anycast PoPs within 15ms of users—terminating TLS locally and caching images/JS/HTML at the edge.",
              keyIdea: "Global Edge CDNs slash TTFB by terminating TLS and serving cached assets at the nearest PoP.",
              whatChanged: [
                "TLS handshake dropped from 440ms cross-ocean to 14ms at Mumbai PoP",
                "94% of static JS/CSS/images served from edge cache with zero origin hit",
              ],
              notice: "Anycast routes users to the nearest healthy PoP via BGP automatically—no manual GeoDNS maintenance!",
              code: `# Edge Caching Policy for Static Fingerprinted Assets
Cache-Control: public, max-age=31536000, immutable
# Dynamic API routes bypass cache but still ride fast Anycast backbone!`,
              activeLines: [2, 3],
              packet: "Edge PoP 14ms",
              telemetry: [
                tm("Edge TTFB", "14 ms", "ok"),
                tm("Cache Hit", "94%", "ok"),
                tm("Origin Egress", "-90%", "ok"),
              ],
              stages: [
                st("usr", "Mumbai User", "14ms to PoP", "done"),
                st("pop", "Anycast PoP", "TLS + Cache Hit", "active", "94% Edge"),
                st("org", "Origin Server", "6% Misses Only", "done"),
              ],
              inspect: [
                kv("edge_ttfb", "14 ms", true),
                kv("cache_ratio", "94%"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Front Door Multi-Region Acceleration & Failover",
              explanation:
                "Even for uncacheable `POST /checkout` APIs, a Global Front Door accepts the user's TLS connection at the nearest PoP, keeps warm multiplexed TCP pools over the provider's private fiber backbone to the fastest healthy origin, and auto-reroutes in seconds if one region goes down.",
              keyIdea: "Front Door accelerates dynamic APIs via edge TLS termination + private backbone routing + instant regional failover.",
              whatChanged: [
                "Dynamic API calls ride warm edge-to-origin connections over private fiber",
                "Health probes automatically drain an unhealthy region in <15s",
              ],
              notice: "Short-circuiting the 3-way TCP + TLS handshake locally at the edge cuts dynamic API latency by 40%+.",
              code: `front_door_backend_pool:
  - { region: us-east, priority: 1, weight: 50, health: "/healthz" }
  - { region: eu-west, priority: 1, weight: 50, health: "/healthz" }
  failover_mode: automatic_latency_weighted`,
              activeLines: [2, 3, 4],
              packet: "Backbone Route",
              telemetry: [
                tm("API Latency", "-42%", "ok"),
                tm("Failover", "< 15 sec", "ok"),
                tm("Warm Conns", "Edge->Origin", "ok"),
              ],
              stages: [
                st("pop", "Edge TLS", "14ms Handshake", "done"),
                st("fib", "Private Fiber", "Warm Multiplex", "active", "42% Faster"),
                st("org", "Fastest Region", "US or EU Live", "done"),
              ],
              inspect: [
                kv("dynamic_accel", "Private Fiber", true),
                kv("failover_sec", "15"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Caching Authenticated `/api/me` Data at the Edge!",
              explanation:
                "Misconfiguring a wildcard CDN rule (`/*`) to cache `/api/me` or `/checkout` causes User B in the same city to receive User A's private profile from the PoP cache—a catastrophic security breach!",
              keyIdea: "Send `Cache-Control: private, no-store` on all personalized/authenticated responses.",
              whatChanged: [
                "Enforced `Cache-Control: private, no-store` on all `/api/*` routes",
                "Pinned `Vary: Authorization, Cookie` on semi-dynamic endpoints",
              ],
              notice: "Never rely on query strings alone to bypass CDN cache—explicit `no-store` headers are mandatory.",
              code: `# Mandatory on all authenticated responses:
Cache-Control: private, no-store
Vary: Authorization, Cookie`,
              activeLines: [2, 3],
              packet: "No-Store Guard",
              telemetry: [
                tm("Data Leak", "0%", "ok"),
                tm("Private Guard", "no-store", "ok"),
                tm("Static Cache", "Immutable", "ok"),
              ],
              stages: [
                st("bad", "Cached /me", "Leaks User A!", "error", "P0 Breach"),
                st("hdr", "no-store Hdr", "Never Cached", "active", "Private"),
                st("ok", "Origin Auth", "Safe Per-User", "done"),
              ],
              inspect: [
                kv("cache_control", "private, no-store", true),
                kv("edge_cached", "Never"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-18-firewalls-vpn-interconnects",
          4,
          "Firewalls, VPN & Private Interconnects",
          "yaml",
          `connectivity = [
    {"link": "IPsec VPN", "transport": "Public Internet", "speed": "1-5 Gbps", "setup": "Minutes"},
    {"link": "Private Interconnect", "transport": "Dedicated Fiber", "speed": "10-100 Gbps", "setup": "Weeks"},
]
for c in connectivity:
    print(f"{c['link']:20s} | {c['transport']:16s} | {c['speed']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Stateful Firewalls, Hub-and-Spoke Inspection & Egress Filter",
              explanation:
                "Security Groups protect individual VMs/Pods (stateful allowlists), while a central Cloud Firewall in a Hub VPC inspects cross-VPC and outbound egress traffic—blocking malware callbacks to unauthorized domains.",
              keyIdea: "Layer Security Groups at the workload with a central Hub Firewall for egress domain filtering.",
              whatChanged: [
                "Routed all Spoke VPC egress through central Hub Cloud Firewall",
                "Replaced wide `0.0.0.0/0` outbound access with FQDN allowlists",
              ],
              notice: "Blocking unrestricted internet egress from database and app subnets stops 90% of reverse shells and data exfil!",
              code: `egress_firewall_policy:
  db_subnets:  DENY_ALL_INTERNET
  app_subnets: ALLOW_FQDN [api.payments.example, pkg.registry.internal]`,
              activeLines: [2, 3],
              packet: "Egress Filter",
              telemetry: [
                tm("DB Egress", "Blocked 100%", "ok"),
                tm("App Egress", "FQDN Allowed", "ok"),
                tm("Exfil Risk", "Minimized", "ok"),
              ],
              stages: [
                st("spk", "App Spoke VPC", "Outbound Req", "done"),
                st("fw", "Hub Firewall", "FQDN Allowlist", "active", "L7 Inspect"),
                st("ext", "Trusted APIs", "Safe Egress", "done"),
              ],
              inspect: [
                kv("hub_firewall", "Active", true),
                kv("db_egress", "DENY ALL"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Site-to-Site IPsec VPN vs Dedicated Private Interconnect",
              explanation:
                "Connecting an on-premise datacenter to your cloud VPC uses either an encrypted IPsec VPN over the public internet (fast to deploy, 1–5 Gbps) or a Dedicated Private Interconnect fiber link (10–100 Gbps, deterministic low latency, bypasses public internet).",
              keyIdea: "Use IPsec VPN for quick setup or backup failover; use Private Interconnect for steady high-bandwidth hybrid traffic.",
              whatChanged: [
                "Provisioned dual-redundant BGP Private Interconnect links (10 Gbps each)",
                "Configured encrypted IPsec VPN over internet as automatic BGP backup",
              ],
              notice: "Private Interconnect is NOT encrypted at L3 by default—run MACsec or IPsec over it if compliance requires wire encryption!",
              code: `hybrid_link:
  primary:  private_interconnect_10gbps (BGP MED=100)
  backup:   ipsec_vpn_tunnel            (BGP MED=200)
  wire_enc: macsec_256gcm`,
              activeLines: [2, 3, 4],
              packet: "Hybrid BGP Link",
              telemetry: [
                tm("Primary Link", "10G Fiber", "ok"),
                tm("Backup Link", "IPsec VPN", "ok"),
                tm("Wire Crypto", "MACsec", "ok"),
              ],
              stages: [
                st("onp", "On-Prem DC", "10.10.0.0/16", "done"),
                st("int", "Private Fiber", "10G MACsec", "active", "Primary"),
                st("vpc", "Cloud Hub", "10.20.0.0/16", "done"),
              ],
              inspect: [
                kv("primary_link", "Private Interconnect", true),
                kv("backup_link", "IPsec VPN"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Overlapping CIDRs & Single-Link Interconnect SPOF",
              explanation:
                "If both your on-prem office and cloud VPC picked `10.0.0.0/16`, BGP routing breaks completely! And terminating a Private Interconnect at a single colocation router leaves a Single Point of Failure.",
              keyIdea: "Reserve unique IP ranges in an IPAM registry and deploy redundant links across two physical locations.",
              whatChanged: [
                "Allocated disjoint CIDRs (`10.10/16` on-prem, `10.20/16` cloud)",
                "Dual interconnect circuits terminated at two separate edge facilities",
              ],
              notice: "Always test BGP failover by shutting down Tunnel A during a scheduled window.",
              code: `# Non-overlapping IPAM plan + Dual-Location Redundancy
on_prem_cidr: "10.10.0.0/16"
cloud_vpc:    "10.20.0.0/16"
redundancy:   "2 circuits x 2 edge locations"`,
              activeLines: [2, 3, 4],
              packet: "Redundant IPAM",
              telemetry: [
                tm("CIDR Clash", "0", "ok"),
                tm("Redundancy", "Dual Location", "ok"),
                tm("BGP Failover", "< 3 sec", "ok"),
              ],
              stages: [
                st("bad", "10.0 Overlap", "Routing Broken!", "error", "CIDR Clash"),
                st("ipm", "IPAM Clean", "10.10 vs 10.20", "active", "Disjoint"),
                st("ok", "Dual Fiber", "99.99% SLA", "done"),
              ],
              inspect: [
                kv("ipam_conflict", "None", true),
                kv("edge_diversity", "2 Locations"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "AI, Data & Streaming Platform",
      lessons: [
        makeCloudLesson(
          "cl-19-unified-ai-model-foundry",
          5,
          "Unified AI Model Foundry",
          "yaml",
          `foundry_router = {
    "classification_task": {"model": "fast-mini", "cost_1m": 0.15},
    "complex_coding_task": {"model": "frontier-pro", "cost_1m": 3.00},
}
for task, cfg in foundry_router.items():
    print(f"{task:20s} -> {cfg['model']:12s} (\${cfg['cost_1m']}/1M tok)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. One Governed Endpoint for Foundation Models & Guardrails",
              explanation:
                "Instead of every microservice hardcoding separate external AI keys, a Unified AI Model Foundry provides a single private-VPC gateway to cataloged LLMs, embedding models, and multimodal models—complete with PII redaction, safety filters, and token quotas.",
              caption: "App Pod -> Private AI Foundry Gateway (Guardrails + Routing) -> Model Endpoints",
              keyIdea: "A Unified Model Foundry centralizes auth, content safety, fallback routing, and FinOps token budgets.",
              whatChanged: [
                "Replaced scattered external API keys with IAM-authenticated private Foundry endpoint",
                "Enabled built-in prompt-injection & PII redaction guardrails at gateway",
              ],
              notice: "Never send raw customer SSNs or payment card numbers to unvetted public endpoints—keep inference inside private VPC endpoints!",
              zones: [
                { id: "app", label: "Private App", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "fnd", label: "Model Foundry GW", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "mdl", label: "Model Pool", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Model Foundry Capabilities",
                kind: "cheatsheet",
                rows: [
                  { label: "Model Catalog", value: "Chat, Embed, Vision", badge: "1 API" },
                  { label: "Safety Layer", value: "PII + Jailbreak Guard", badge: "Gateway" },
                  { label: "Deploy Mode", value: "Pay/Token or PTU", badge: "Elastic" },
                ],
              },
              code: `ai_foundry_gateway:
  auth: workload_iam_private_endpoint
  guardrails: [pii_redact, prompt_injection_block]
  routing:
    fast_tier: compact_flash_model
    deep_tier: frontier_reasoning_model`,
              activeLines: [2, 3, 5, 6],
              packet: "Foundry Gateway",
              telemetry: [
                tm("Traffic Path", "Private VPC", "ok"),
                tm("Safety Guard", "PII Redacted", "ok"),
                tm("Failover", "Multi-Region", "ok"),
              ],
              stages: [
                st("app", "App Service", "IAM Token Auth", "done"),
                st("fnd", "AI Foundry", "Safety + Router", "active", "Private"),
                st("mdl", "Model Pool", "Fast / Pro LLM", "done"),
              ],
              inspect: [
                kv("gateway", "AI Model Foundry", true),
                kv("pii_guard", "Enabled"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Pay-Per-Token vs Provisioned Throughput (PTU) & Eval Gates",
              explanation:
                "Start on Pay-Per-Token serverless inference during prototyping. Once traffic stabilizes at steady high volume (or needs strict latency SLAs), reserve Provisioned Throughput Units (PTUs)—and run automated prompt evaluation benchmarks in CI before swapping model versions!",
              keyIdea: "Use Pay-Per-Token for bursty traffic, PTUs for steady high volume, and CI evals before model upgrades.",
              whatChanged: [
                "Reserved 50 PTUs for steady baseline + overflow to Pay-Per-Token",
                "Automated eval suite tests 200 golden prompts before promoting model v2",
              ],
              notice: "Prompt caching on long shared system prompts can cut input token cost and latency by 50–75%!",
              code: `deployment_policy:
  baseline_capacity: provisioned_throughput_50_ptu
  overflow_mode:     pay_per_token_spillover
  eval_gate:         "accuracy >= 0.92 on golden_eval_200"`,
              activeLines: [2, 3, 4],
              packet: "PTU + Eval Gate",
              telemetry: [
                tm("p99 TTFT", "240 ms SLA", "ok"),
                tm("Overflow", "Zero 429s", "ok"),
                tm("Eval Score", "94% Pass", "ok"),
              ],
              stages: [
                st("ptu", "PTU Baseline", "Guaranteed SLA", "done"),
                st("ovf", "Token Spillover", "Handles Spikes", "active", "Zero 429"),
                st("evl", "CI Eval Gate", "94% >= 92%", "done"),
              ],
              inspect: [
                kv("capacity_mode", "PTU + Spillover", true),
                kv("eval_score", "94%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Uncapped Token Loops & Single-Region Rate Limits",
              explanation:
                "A runaway agent loop calling a frontier model 10,000 times/hour can burn thousands of dollars overnight—and hitting 429 TPM quotas in one region breaks customer chat!",
              keyIdea: "Enforce per-tenant token budgets, max agent step limits, and multi-region failover routing in the Foundry.",
              whatChanged: [
                "Set hard per-user daily token quota + 8-step agent loop cap",
                "Configured automatic failover to Secondary Region on HTTP 429",
              ],
              notice: "Always route simple classification/extraction tasks to compact fast models instead of expensive reasoning models.",
              code: `budget_guardrails:
  max_tokens_per_req: 4096
  tenant_daily_cap:   500_000
  on_429_failover:    secondary_region_endpoint`,
              activeLines: [2, 3, 4],
              packet: "Token Quota Cap",
              telemetry: [
                tm("Runaway Cost", "Capped", "ok"),
                tm("429 Recovery", "Auto Failover", "ok"),
                tm("Cost/Task", "-70% Routed", "ok"),
              ],
              stages: [
                st("bad", "Looping Agent", "Burns $$$!", "error", "Uncapped"),
                st("cap", "Token Cap", "Max 4k / 500k", "active", "Protected"),
                st("ok", "429 Failover", "Region B Live", "done"),
              ],
              inspect: [
                kv("daily_cap", "500k tokens", true),
                kv("failover_429", "Enabled"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-20-hybrid-vector-search-service",
          5,
          "Hybrid Vector Search Service",
          "python",
          `docs = [
    {"id": "d1", "bm25": 0.95, "vec": 0.60, "tenant": "t1"},  # Exact SKU match!
    {"id": "d2", "bm25": 0.20, "vec": 0.92, "tenant": "t1"},  # Semantic match!
]
# Reciprocal Rank Fusion combines keyword precision + semantic recall
for d in docs:
    hybrid = 0.5 * d["bm25"] + 0.5 * d["vec"]
    print(d["id"], "hybrid_score:", round(hybrid, 3))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Pure Vector Search Fails Exact Codes & SKUs",
              explanation:
                "Vector embeddings excel at meaning ('chest pain' matches 'cardiac discomfort'), but fail miserably on exact product SKUs (`ERR-4092` or `SKU-991A`). A Hybrid Vector Search Service runs BM25 keyword search AND HNSW vector similarity in parallel, fusing both rankings!",
              keyIdea: "Hybrid Search = Keyword BM25 (exact IDs/names) + Vector HNSW (semantic meaning) + Reranker.",
              whatChanged: [
                "Added BM25 inverted index alongside 1536-dim HNSW vector index",
                "Exact error code lookups jumped from 38% to 97% precision",
              ],
              notice: "Reciprocal Rank Fusion (RRF) merges keyword and vector scores cleanly without manual score normalization!",
              code: `search_query = {
    "keyword_bm25": "ERR-4092 timeout",
    "vector_knn":   embed("ERR-4092 timeout"),
    "fusion":       "reciprocal_rank_fusion",
    "filter":       "tenant_id == 't_42'",
}`,
              activeLines: [2, 3, 4, 5],
              packet: "Hybrid BM25+Vec",
              telemetry: [
                tm("Exact Codes", "97% Hit", "ok"),
                tm("Semantic Hit", "94% Recall", "ok"),
                tm("Query p95", "28 ms", "ok"),
              ],
              stages: [
                st("bm", "BM25 Keyword", "Exact SKU Match", "done"),
                st("vec", "HNSW Vector", "Meaning Match", "done"),
                st("rrf", "RRF + Filter", "Top-5 Clean", "active", "28ms p95"),
              ],
              inspect: [
                kv("fusion_algo", "RRF", true),
                kv("exact_precision", "97%"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Pre-Filtering Tenant ACLs Inside HNSW Graph Traversal",
              explanation:
                "Post-filtering after fetching Top-10 global vectors leaks nothing only if you discard rows—leaving you with 0 results if all Top-10 belonged to another tenant! Managed Hybrid Search applies `tenant_id` and ACL filters DURING index traversal.",
              keyIdea: "Always use index-integrated pre-filtering for multi-tenant RBAC so security never starves recall.",
              whatChanged: [
                "Applied `tenant_id == 't_42'` bitset filter inside HNSW search",
                "Returned full 10 authorized results with zero cross-tenant leakage",
              ],
              notice: "Never trust an LLM prompt ('only show docs for Alice') for access control—enforce tenant ACLs in the search engine!",
              code: `# Security boundary enforced inside search index, NEVER in LLM prompt!
results = search_client.hybrid_query(
    text=user_q, vector=q_vec,
    security_filter=f"tenant_id eq '{session.tenant_id}'", top=5,
)`,
              activeLines: [4],
              packet: "ACL Pre-Filter",
              telemetry: [
                tm("Cross-Tenant", "0% Leak", "ok"),
                tm("Top-5 Recall", "Full 5/5", "ok"),
                tm("Enforcement", "Index Filter", "ok"),
              ],
              stages: [
                st("acl", "Tenant Bitset", "t_42 Allowed", "done"),
                st("hns", "HNSW Pre-Flt", "Skip Other Docs", "active", "Secure"),
                st("rag", "Grounded Ctx", "5 Valid Chunks", "done"),
              ],
              inspect: [
                kv("filter_stage", "Pre-Filter HNSW", true),
                kv("cross_tenant", "Blocked"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Stale Index Sync & Giant Unchunked PDFs",
              explanation:
                "Indexing whole 40-page PDFs as single vectors blurs every topic into mud, and forgetting to delete revoked docs leaves stale secrets searchable! Chunk documents (300–500 tokens with overlap) and sync deletes via CDC.",
              keyIdea: "Chunk documents cleanly with metadata headers and wire delete/update sync from your source store.",
              whatChanged: [
                "Split 40-page manuals into 400-token chunks with section titles",
                "Wired Object Delete events to purge stale vectors within 30s",
              ],
              notice: "Add a lightweight cross-encoder reranker on Top-30 hybrid candidates -> Top-5 for maximum RAG accuracy!",
              code: `ingestion_pipeline:
  chunk_tokens: 400
  overlap_tokens: 50
  sync_deletes: true # Purge vector immediately when source doc removed`,
              activeLines: [2, 3, 4],
              packet: "Chunk + Delete Sync",
              telemetry: [
                tm("Chunk Size", "400 Tokens", "ok"),
                tm("Delete Lag", "< 30 sec", "ok"),
                tm("RAG Faith", "+24%", "ok"),
              ],
              stages: [
                st("bad", "40p Whole PDF", "Blurry Vector!", "error", "Low Recall"),
                st("chk", "400-Tok Chunk", "+ Section Title", "active", "+24% Hit"),
                st("del", "CDC Delete", "Purges Stale", "done"),
              ],
              inspect: [
                kv("chunk_tokens", "400", true),
                kv("delete_sync", "Active"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-21-cloud-etl-pipelines",
          5,
          "Cloud ETL Pipelines",
          "yaml",
          `etl_pipeline = {
    "source": "saas_crm + postgres_oltp",
    "copy_mode": "serverless_managed_workers",
    "sink": "object_lake_parquet",
    "schedule": "hourly_watermark",
}
print("Zero-server Cloud ETL:", etl_pipeline)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Managed Connectors & Serverless Copy Pipelines",
              explanation:
                "Writing custom pagination, OAuth refresh, and retry boilerplate for 30 SaaS APIs (CRM, billing, support tickets) wastes months. Cloud ETL Services provide pre-built managed connectors and serverless copy workers that land raw tables cleanly into your Lakehouse.",
              keyIdea: "Use managed connectors for commodity SaaS ingestion; save custom code for core product logic.",
              whatChanged: [
                "Configured managed connectors for CRM, Billing, and Postgres sync",
                "Saved 4 months of brittle custom API-scraper maintenance",
              ],
              notice: "Always land managed ETL outputs into an immutable Raw/Bronze zone before applying business transforms.",
              code: `cloud_etl_job:
  source_connector: managed_crm_v2
  watermark_column: updated_at
  sink: object_lake_bronze_parquet
  parallel_copy_workers: auto`,
              activeLines: [2, 3, 4],
              packet: "Managed Ingest",
              telemetry: [
                tm("Boilerplate", "0 Lines", "ok"),
                tm("Workers", "Serverless", "ok"),
                tm("Landing", "Bronze Parquet", "ok"),
              ],
              stages: [
                st("crm", "SaaS / DB", "Managed Pull", "done"),
                st("etl", "Cloud ETL", "Auto Parallel", "active", "Serverless"),
                st("brz", "Bronze Lake", "Parquet Ready", "done"),
              ],
              inspect: [
                kv("connector", "managed_crm_v2", true),
                kv("target_zone", "Bronze Parquet"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Private Network Runners & Mapping Data Flows",
              explanation:
                "Databases inside private VPCs cannot be reached from public internet SaaS workers! Deploy Self-Hosted / Private-VNet Integration Runtimes inside your private subnet so ETL pulls cross private links safely.",
              keyIdea: "Place ETL integration runtimes inside private subnets to reach internal DBs without exposing ports publicly.",
              whatChanged: [
                "Deployed private VPC ETL runner with zero public ingress",
                "Synced internal ERP tables securely over private link",
              ],
              notice: "Always enable column-level PII hashing inside the ETL staging step if raw PII shouldn't hit the data lake.",
              code: `private_runner:
  subnet: private_data_az1
  outbound_only: true
  pii_transform: sha256_hash_email`,
              activeLines: [2, 3, 4],
              packet: "Private ETL Net",
              telemetry: [
                tm("Public DB", "0 Exposed", "ok"),
                tm("PII Masked", "Pre-Lake", "ok"),
                tm("Link", "Private VPC", "ok"),
              ],
              stages: [
                st("db", "Private ERP", "No Public IP", "done"),
                st("run", "VPC Runner", "Hash PII", "active", "Private"),
                st("lk", "Data Lake", "Safe Parquet", "done"),
              ],
              inspect: [
                kv("runner_subnet", "private_data_az1", true),
                kv("pii_masked", "Pre-Write"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Visual Spaghetti Pipelines & Missing Schema Drift Alerts",
              explanation:
                "Clicking together 50 drag-and-drop visual ETL boxes without Git code review or CI testing turns pipelines into unmaintainable spaghetti! Store pipeline definitions as declarative JSON/YAML/Terraform in Git.",
              keyIdea: "Export Cloud ETL definitions as code in Git and alert loudly on upstream schema drift.",
              whatChanged: [
                "Checked all Cloud ETL JSON definitions into Git with PR review",
                "Added schema-drift gate alerting owners when source columns drop",
              ],
              notice: "Keep heavy SQL transformations in dbt/Spark rather than slow proprietary GUI transform boxes.",
              code: `# Cloud ETL Best Practice:
# 1. Store pipeline specs in Git (Terraform / JSON)
# 2. Use Cloud ETL for E+L (Extract & Load), dbt/Spark for T (Transform)`,
              activeLines: [2, 3],
              packet: "GitOps ETL",
              telemetry: [
                tm("Git Tracked", "100% IaC", "ok"),
                tm("Transform Host", "dbt / Spark", "ok"),
                tm("Schema Drift", "Alerted", "ok"),
              ],
              stages: [
                st("bad", "GUI Spaghetti", "No Git History!", "error", "Fragile"),
                st("git", "IaC Spec PR", "Reviewed Diff", "active", "Versioned"),
                st("ok", "Clean E+L", "dbt Transforms", "done"),
              ],
              inspect: [
                kv("iac_tracked", "True", true),
                kv("transform_engine", "dbt / Spark"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-22-spark-lakehouse-clusters",
          5,
          "Spark Lakehouse Clusters",
          "yaml",
          `cluster_pool = {
    "driver": "on_demand_4vcpu",
    "executors": {"min": 2, "max": 24, "spot_pct": 80},
    "auto_terminate_min": 15,
    "storage": "managed_object_lakehouse",
}
print("Elastic Spark Lakehouse Cluster:", cluster_pool)`,
          [
            {
              tag: "CONCEPT",
              title: "1. Ephemeral Job Clusters vs Always-On Interactive Clusters",
              explanation:
                "Never run scheduled nightly Spark jobs on an expensive shared interactive cluster that stays on 24/7! Ephemeral Job Clusters spin up strictly for one DAG task, autoscale workers using Spot VMs, and terminate the instant the job completes.",
              keyIdea: "Use ephemeral job clusters for scheduled pipelines and auto-terminating pools for interactive notebooks.",
              whatChanged: [
                "Moved 14 nightly jobs from 1 giant 24/7 cluster to ephemeral job clusters",
                "Monthly Spark compute bill dropped 62% with zero noisy-neighbor interference",
              ],
              notice: "Keep the Spark Driver on an On-Demand VM while running 80%+ of Executors on discounted Spot VMs!",
              code: `spark_job_cluster:
  ephemeral: true           # Destroyed automatically on job finish
  driver_type: on_demand    # Never let Spot reclaim kill the Driver!
  executor_pool: { min: 2, max: 20, spot_fallback_on_demand: true }`,
              activeLines: [2, 3, 4],
              packet: "Ephemeral Spark",
              telemetry: [
                tm("Idle Waste", "0 min", "ok"),
                tm("Driver", "On-Demand Safe", "ok"),
                tm("Cost Drop", "-62%", "ok"),
              ],
              stages: [
                st("boot", "Boot Cluster", "90s Warm Pool", "done"),
                st("exec", "Spot Workers", "2 -> 20 Scale", "active", "-70% Cost"),
                st("term", "Auto Destroy", "$0 After Job", "done"),
              ],
              inspect: [
                kv("driver_pool", "On-Demand", true),
                kv("executor_pool", "Spot + Fallback"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Warm Node Pools & Lakehouse Catalog Integration",
              explanation:
                "Waiting 5 minutes for cloud VMs to boot before a 2-minute Spark job runs slows pipelines down. Warm Instance Pools keep pre-initialized containers ready to launch Spark clusters in <30 seconds while connecting straight to the unified Lakehouse Catalog.",
              keyIdea: "Pre-warmed node pools cut ephemeral cluster startup from 5 minutes to 30 seconds.",
              whatChanged: [
                "Attached warm pool of 4 pre-pulled Spark runtime nodes",
                "Job startup overhead dropped from 300s to 28s",
              ],
              notice: "Only keep warm pools sized for frequent jobs—idle pool VMs still incur VM instance charges.",
              code: `warm_pool:
  min_idle_nodes: 2
  preloaded_image: spark_3_5_iceberg_runtime
  idle_auto_release_min: 30`,
              activeLines: [2, 3, 4],
              packet: "30s Warm Start",
              telemetry: [
                tm("Boot Time", "5m -> 28s", "ok"),
                tm("Runtime", "Pre-Cached", "ok"),
                tm("Catalog", "Iceberg/Delta", "ok"),
              ],
              stages: [
                st("pl", "Warm Pool", "Image Cached", "done"),
                st("spk", "Spark Job", "28s Ready!", "active", "Fast Start"),
                st("cat", "Lake Catalog", "ACID Write", "done"),
              ],
              inspect: [
                kv("startup_sec", "28", true),
                kv("runtime", "Spark 3.5 + Iceberg"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Putting All Executors on Spot Without Shuffle Service",
              explanation:
                "If Spot reclaims an Executor holding 40 GB of intermediate shuffle blocks, Spark has to recompute earlier Stages from scratch! Enable External Shuffle Service (or Decommissioning / Remote Shuffle) so Spot reclaims migrate shuffle files gracefully.",
              keyIdea: "Enable Spark node decommissioning so Spot interruption warnings copy shuffle state before shutdown.",
              whatChanged: [
                "Enabled `spark.decommission.enabled=true` and shuffle migration",
                "Zero full-DAG recomputations during Spot worker interruptions",
              ],
              notice: "Also isolate Spark logs to Managed Object Storage so you can inspect the Spark UI after an ephemeral cluster terminates!",
              code: `spark.decommission.enabled=true
spark.storage.decommission.shuffleBlocks.enabled=true
spark.eventLog.dir=obj://spark-history-logs/`,
              activeLines: [1, 2, 3],
              packet: "Shuffle Migrate",
              telemetry: [
                tm("Spot Safe", "Decommission", "ok"),
                tm("Recompute", "0 Stages", "ok"),
                tm("History UI", "Persisted", "ok"),
              ],
              stages: [
                st("wrn", "Spot Notice", "120s Warning", "error"),
                st("mig", "Shuffle Copy", "Move Blocks", "active", "Graceful"),
                st("ok", "Job Finishes", "Logs Saved", "done"),
              ],
              inspect: [
                kv("decommission", "true", true),
                kv("event_log", "Object Storage"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-23-high-throughput-event-streams",
          5,
          "High-Throughput Event Streams",
          "python",
          `partitions = 8
def route_event(tenant_id):
    return hash(tenant_id) % partitions

events = ["t_alpha", "t_beta", "t_alpha", "t_gamma"]
for ev in events:
    print(f"Event({ev}) -> Partition #{route_event(ev)} (strict order kept!)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Append-Only Distributed Log vs Traditional Message Queues",
              explanation:
                "A simple task queue deletes each message once processed. A High-Throughput Event Stream (Kafka-compatible / Cloud Event Hub) persists an immutable, partitioned append-only log for days—allowing 10 independent consumer groups (Billing, Fraud, Lakehouse) to read the exact same stream at their own pace.",
              keyIdea: "Event Streams decouple producers from multiple independent consumers with durable replay.",
              whatChanged: [
                "Published `order_events` once to 16-partition Event Stream",
                "Fraud Engine (real-time) and Lakehouse Sink (batch) read independently",
              ],
              notice: "Total parallel consumer throughput scales up to the number of partitions—you can't have more active readers in one group than partitions!",
              code: `event_stream_topic:
  name: orders.lifecycle.v1
  partitions: 16
  retention_hours: 168  # 7-day replay window!
  partition_key: tenant_id`,
              activeLines: [3, 4, 5],
              packet: "Partitioned Log",
              telemetry: [
                tm("Throughput", "1M+ msg/s", "ok"),
                tm("Replay", "7 Days", "ok"),
                tm("Consumer Grps", "Multi-Read", "ok"),
              ],
              stages: [
                st("prd", "Order API", "Key=tenant_id", "done"),
                st("str", "16 Partitions", "Append Log", "active", "7d Replay"),
                st("cns", "Fraud + Lake", "Own Offsets", "done"),
              ],
              inspect: [
                kv("partitions", "16", true),
                kv("retention_hrs", "168"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Consumer Groups, Offsets, Ordering & Backpressure",
              explanation:
                "Ordering is guaranteed ONLY within a single partition (via `partition_key = order_id`). Each Consumer Group tracks its own integer `offset` per partition. If the Lakehouse sinks slows down, lag grows safely in the stream without crashing producers!",
              keyIdea: "Use entity ID as the partition key to guarantee per-entity order while scaling horizontally.",
              whatChanged: [
                "Keyed stream by `order_id` so `created -> paid -> shipped` stay ordered",
                "Autoscale triggers on Consumer Group Lag > 10,000 messages",
              ],
              notice: "Always compress batches (`lz4` or `zstd`) and batch small messages (`linger.ms=10`) for 5x higher network efficiency!",
              code: `# Producer batching + per-order ordering key
producer.send(
    topic="orders.lifecycle.v1",
    key=order_id.encode(),
    value=payload_bytes,
)`,
              activeLines: [3, 4],
              packet: "Ordered Key",
              telemetry: [
                tm("Per-Key Order", "Guaranteed", "ok"),
                tm("Compression", "zstd 4x", "ok"),
                tm("Consumer Lag", "Monitored", "ok"),
              ],
              stages: [
                st("key", "Key=order_id", "Hash -> Part 3", "done"),
                st("off", "Offset #8821", "Strict Order", "active", "Sequential"),
                st("grp", "Group Commit", "Save Checkpoint", "done"),
              ],
              inspect: [
                kv("ordering_scope", "Per Partition", true),
                kv("compression", "zstd"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Rebalance Storms & Poison Pills Blocking a Partition",
              explanation:
                "If one malformed JSON message crashes a consumer, restarting the consumer reads that exact same offset forever (Poison Pill)—stalling the entire partition! Catch deserialization errors and push them to a Dead-Letter Topic.",
              keyIdea: "Never block a partition on one bad message—validate, retry briefly, and route poison pills to a DLT.",
              whatChanged: [
                "Wrapped consumer deserialization with try/catch -> Dead-Letter Topic",
                "Used Cooperative Sticky Assignor to prevent full stop-the-world rebalances",
              ],
              notice: "Also alert on Consumer Lag growth—if lag exceeds retention (`168h`), unconsumed messages expire permanently!",
              code: `try:
    process_event(parse_schema(msg.value))
except SchemaValidationError as err:
    dlt_producer.send("orders.dlt", value=msg.value, headers={"err": str(err)})`,
              activeLines: [3, 4],
              packet: "Poison Pill DLT",
              telemetry: [
                tm("Partition Stall", "0", "ok"),
                tm("Poison Pill", "Routed DLT", "ok"),
                tm("Rebalance", "Cooperative", "ok"),
              ],
              stages: [
                st("bad", "Malformed Msg", "Crashes Loop!", "error", "Poison Pill"),
                st("dlt", "Dead-Letter", "Side-Step Safe", "active", "Unblocked"),
                st("ok", "Stream Flows", "Offset Advances", "done"),
              ],
              inspect: [
                kv("dlt_topic", "orders.dlt", true),
                kv("partition_blocked", "False"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 6,
      title: "Identity, Security & Operations",
      lessons: [
        makeCloudLesson(
          "cl-24-cloud-identity-rbac",
          6,
          "Cloud Identity & RBAC",
          "yaml",
          `def evaluate_rbac(policy, action, resource):
    if any(r["effect"] == "Deny" and action in r["actions"] for r in policy):
        return "EXPLICIT_DENY"
    if any(r["effect"] == "Allow" and action in r["actions"] and resource.startswith(r["prefix"]) for r in policy):
        return "ALLOW"
    return "IMPLICIT_DENY"

policy = [
    {"effect": "Allow", "actions": ["object:Get"], "prefix": "obj://invoices/"},
    {"effect": "Deny",  "actions": ["object:DeleteBucket"], "prefix": "obj://"},
]
print("Read invoice:", evaluate_rbac(policy, "object:Get", "obj://invoices/1.pdf"))
print("Read payroll:", evaluate_rbac(policy, "object:Get", "obj://payroll/1.csv"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Default Deny, Explicit Deny Wins & Least Privilege RBAC",
              explanation:
                "Cloud IAM evaluates every API request with one strict order: everything begins as Implicit Deny. An Explicit Allow grants scoped permission—unless ANY Explicit Deny matches, which ALWAYS wins.",
              caption: "Request -> Check Explicit Deny -> Check Explicit Allow -> Default Implicit Deny",
              keyIdea: "Scope every service role to exact actions and exact resource prefixes—never `*`.",
              whatChanged: [
                "Invoice worker granted `object:Get` strictly on `obj://invoices/*`",
                "Org-level guardrail denies deleting audit buckets even for admins",
              ],
              notice: "Never assign `Owner` or `AdministratorAccess` to application runtime identities!",
              zones: [
                { id: "id", label: "Identity + OIDC", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "ev", label: "Policy Evaluation", fromIdx: 1, toIdx: 2, tone: "indigo" },
              ],
              noteCard: {
                title: "Cloud RBAC Evaluation Order",
                kind: "cheatsheet",
                rows: [
                  { label: "1. Explicit Deny", value: "Always Overrides All", badge: "Highest" },
                  { label: "2. Explicit Allow", value: "Scoped Resource Match", badge: "Least Priv" },
                  { label: "3. Default", value: "Implicit Deny", badge: "Zero Trust" },
                ],
              },
              code: `role_policy:
  effect: Allow
  actions: ["object:Get", "object:Put"]
  resource: "obj://app-invoices/*"   # Scoped prefix, NEVER '*'!`,
              activeLines: [2, 3, 4],
              packet: "RBAC Evaluation",
              telemetry: [
                tm("Default", "Implicit Deny", "ok"),
                tm("Wildcard *", "0 Roles", "ok"),
                tm("Blast Radius", "1 Bucket", "ok"),
              ],
              stages: [
                st("req", "Service Call", "object:Get", "done"),
                st("den", "Explicit Deny", "None Matched", "done"),
                st("alw", "Scoped Allow", "Bucket Match", "active", "ALLOW"),
              ],
              inspect: [
                kv("decision", "ALLOW", true),
                kv("override_rule", "Deny > Allow"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Workload Identity (OIDC Federation) Replaces Static Keys",
              explanation:
                "Instead of pasting long-lived API keys into `.env` files or CI secrets, Kubernetes Pods and CI pipelines trade a short-lived signed OIDC token for temporary 15-minute cloud credentials automatically.",
              keyIdea: "Zero static cloud keys in Git or CI means nothing permanent can ever leak.",
              whatChanged: [
                "CI pipeline exchanges OIDC JWT with Cloud STS for 15-min deploy role",
                "Deleted all long-lived static service-account keys",
              ],
              notice: "Enforce hardware-backed MFA on every human cloud console login and lock the root account in a vault.",
              code: `permissions:
  id-token: write
  contents: read
steps:
  - uses: cloud-actions/oidc-assume-role@v4
    with: { role: "role/prod-ci-deployer", ttl_minutes: 15 }`,
              activeLines: [2, 5, 6],
              packet: "OIDC 15m Token",
              telemetry: [
                tm("Static Keys", "0", "ok"),
                tm("Token TTL", "15 min", "ok"),
                tm("Human Auth", "SSO + MFA", "ok"),
              ],
              stages: [
                st("ci", "CI / K8s Pod", "Signed OIDC", "done"),
                st("sts", "Cloud STS", "Verify & Issue", "active", "15m Token"),
                st("dep", "Cloud API", "Scoped Role", "done"),
              ],
              inspect: [
                kv("auth_flow", "OIDC -> STS", true),
                kv("static_keys", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Privilege Escalation via Role-Passing & Stale Admins",
              explanation:
                "Granting a user permission to attach ANY admin role to a new VM (`iam:PassRole` on `*`) lets them escalate to full account admin! Separate Dev/Staging/Prod into isolated accounts and prune unused permissions quarterly.",
              keyIdea: "Isolate Dev/Prod accounts with Org Guardrails and prune unused RBAC permissions automatically.",
              whatChanged: [
                "Access analyzer trimmed 42 unused actions from worker role",
                "Restricted `PassRole` strictly to `role/app-worker-*`",
              ],
              notice: "Always apply Org-wide Service Control Policies to block disabling audit logs or launching unapproved regions.",
              code: `# Restrict role-passing strictly to non-privileged workload roles
action: "iam:PassRole"
resource: "role/app-worker-*"`,
              activeLines: [2, 3],
              packet: "Escalation Guard",
              telemetry: [
                tm("Unused Perms", "42 Pruned", "ok"),
                tm("Account Split", "Dev/Stg/Prod", "ok"),
                tm("Audit Logs", "Locked", "ok"),
              ],
              stages: [
                st("bad", "PassRole *", "Admin Escalate!", "error", "Risk"),
                st("ana", "Access Audit", "Trim 42 Perms", "active", "Least Priv"),
                st("ok", "Scoped Role", "Exact Actions", "done"),
              ],
              inspect: [
                kv("pass_role_scope", "app-worker-*", true),
                kv("pruned_actions", "42"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-25-secrets-vault-key-rotation",
          6,
          "Secrets Vault & Automatic Key Rotation",
          "python",
          `versions = {"v1": "pw_old_881", "v2": "pw_new_994"}
def verify_db_login(pw):
    # Dual-version grace window allows zero-downtime rotation!
    return pw in (versions["v1"], versions["v2"])

print("Active v2 login:", verify_db_login("pw_new_994"))
print("In-flight v1 login:", verify_db_login("pw_old_881"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Runtime Secrets Vault + KMS Envelope Encryption",
              explanation:
                "Hardcoding DB passwords in `application.yml` or Docker layers exposes them forever in Git history. Store secrets in a KMS-encrypted Secrets Vault fetched at runtime via Workload Identity—using Envelope Encryption (HSM Master Key wraps per-object Data Keys).",
              keyIdea: "Keep secrets out of code and images; fetch from a KMS-backed Vault at runtime with full audit logs.",
              whatChanged: [
                "Moved DB & API credentials out of `.env` into Secrets Vault",
                "HSM-backed Master Key wraps per-secret Data Encryption Keys",
              ],
              notice: "Run `gitleaks` in pre-commit and CI so accidental secret commits get blocked before merge.",
              code: `# Fetch secret at runtime via Workload Identity (never in Git!)
creds = secrets_vault.get_json("prod/orders/db_credentials")`,
              activeLines: [2],
              packet: "Runtime Vault",
              telemetry: [
                tm("Secrets in Git", "0", "ok"),
                tm("HSM Backing", "FIPS 140-3", "ok"),
                tm("Audit Trail", "Every Read", "ok"),
              ],
              stages: [
                st("app", "App Pod", "Workload Auth", "done"),
                st("vlt", "Secrets Vault", "KMS Decrypt", "active", "Audited"),
                st("db", "Managed SQL", "Secure Login", "done"),
              ],
              inspect: [
                kv("secret_id", "prod/orders/db", true),
                kv("git_exposure", "Zero"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Zero-Downtime Dual-Credential Rotation Every 30 Days",
              explanation:
                "Changing a live database password naively drops all active app pods! Alternating dual-user rotation creates a new password (`v2`), updates the Vault, lets apps roll over smoothly during a grace window, and only then disables `v1`.",
              keyIdea: "Dual-version rotation keeps two credentials valid during rollout so zero requests fail.",
              whatChanged: [
                "Automated 30-day rotation worker tested `v2` DB login before promoting",
                "Zero dropped connections across 24 running API Pods",
              ],
              notice: "Automated rotation shrinks the blast radius of any leaked credential from 'forever' to days.",
              code: `# 4-step zero-downtime rotation lifecycle:
# 1. Create v2 credential   2. Apply v2 on DB
# 3. Verify v2 login OK     4. Promote v2 & retire v1 after grace`,
              activeLines: [2, 3],
              packet: "Dual-Key Rotate",
              telemetry: [
                tm("Rotation", "Every 30d", "ok"),
                tm("Downtime", "0 ms", "ok"),
                tm("Active Ver", "v2 Promoted", "ok"),
              ],
              stages: [
                st("v1", "Old Key v1", "Grace Window", "done"),
                st("v2", "New Key v2", "Tested & Live", "active", "Promoted"),
                st("rt", "Retire v1", "Zero Errors", "done"),
              ],
              inspect: [
                kv("rotation_cycle", "30 days", true),
                kv("failed_logins", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Calling Vault Per HTTP Request & Key Deletion Risk",
              explanation:
                "Fetching Vault secrets inside every incoming HTTP request adds 40ms latency and hits API throttling—cache secrets in RAM with a 5-min TTL + auto-reload on auth error. Also enforce a 30-day pending deletion lock on Master KMS keys!",
              keyIdea: "Cache Vault secrets in process memory with short TTL and lock Master KMS keys with a 30-day deletion cooldown.",
              whatChanged: [
                "Added 5-minute TTL memory cache reducing Vault API calls 99.9%",
                "Enabled 30-day deletion cooldown + 2-person approval on KMS Master Keys",
              ],
              notice: "Never log exception messages that accidentally echo full connection strings containing passwords!",
              code: `@ttl_cache(seconds=300)
def get_db_creds():
    return secrets_vault.get_json("prod/orders/db_credentials")`,
              activeLines: [1, 2, 3],
              packet: "Cached + Locked",
              telemetry: [
                tm("Vault Calls", "-99.9%", "ok"),
                tm("Key Delete Lock", "30 Days", "ok"),
                tm("Log Scrubbing", "Active", "ok"),
              ],
              stages: [
                st("bad", "Per-Req Fetch", "429 Throttled!", "error", "Anti-Pattern"),
                st("ch", "5m RAM Cache", "0ms Lookup", "active", "99.9% Less"),
                st("ok", "30d Key Lock", "Safe KMS", "done"),
              ],
              inspect: [
                kv("cache_ttl_s", "300", true),
                kv("kms_cooldown_days", "30"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-26-threat-protection-siem-alerts",
          6,
          "Threat Protection & SIEM Alerts",
          "yaml",
          `signals = [
    {"src": "cloud_audit", "event": "DisableAuditLogs", "severity": "CRITICAL"},
    {"src": "workload_edr", "event": "CryptoMinerBinary", "severity": "HIGH"},
    {"src": "object_store", "event": "MassDownload_40GB_2AM", "severity": "HIGH"},
]
for s in signals:
    print(f"[{s['severity']:8s}] {s['src']:12s} -> {s['event']} -> SIEM + Auto-Contain")`,
          [
            {
              tag: "CONCEPT",
              title: "1. CSPM, Workload Threat Detection & Centralized SIEM",
              explanation:
                "Cloud security combines Posture Management (CSPM scanning for public buckets or open SSH ports), Runtime Threat Protection (detecting crypto-miners or unusual KMS decrypt spikes), and a SIEM aggregating all Cloud Audit, VPC Flow, and IdP logs.",
              keyIdea: "Stream immutable Cloud Audit, DNS, Flow, and Runtime logs into a central SIEM for real-time correlation.",
              whatChanged: [
                "CSPM auto-flagged open security group rule within 60 seconds",
                "SIEM correlated anomalous 2 AM bulk object download with new access key",
              ],
              notice: "Write Cloud Audit logs to an immutable, separate Security Archive account so an attacker cannot wipe their tracks!",
              code: `siem_ingestion_sources:
  - cloud_control_plane_audit_logs
  - vpc_flow_and_dns_logs
  - container_runtime_ebpf_alerts
  - identity_provider_sso_events`,
              activeLines: [2, 3, 4],
              packet: "SIEM Telemetry",
              telemetry: [
                tm("CSPM Scan", "Continuous", "ok"),
                tm("Audit Archive", "Immutable", "ok"),
                tm("Log Sources", "4 Correlated", "ok"),
              ],
              stages: [
                st("cspm", "Cloud Posture", "Config Drift", "done"),
                st("ebpf", "Runtime Sensor", "Host/Pod Threats", "done"),
                st("siem", "Central SIEM", "Correlate & Page", "active", "Real-Time"),
              ],
              inspect: [
                kv("siem_sources", "4", true),
                kv("audit_archive", "Immutable Separate"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Automated SOAR Containment Playbooks in Seconds",
              explanation:
                "Waiting 30 minutes for a human to wake up at 3 AM while an attacker exfiltrates data is too slow. Automated SOAR playbooks immediately quarantine a compromised Pod/VM security group, disable the leaked token, and snapshot memory/disk for forensics.",
              keyIdea: "Automate reversible containment (quarantine SG, revoke session) immediately; preserve forensic snapshots.",
              whatChanged: [
                "Crypto-miner alert triggered SOAR isolation in 11 seconds",
                "Disk snapshot captured automatically before terminating compromised node",
              ],
              notice: "Ensure SOAR playbooks exclude critical Break-Glass accounts so a false positive cannot lock out admins!",
              code: `soar_containment:
  trigger: "Cryptomining or Unusual Bulk Exfil"
  actions:
    - "isolate_instance_security_group()"
    - "revoke_workload_session_tokens()"
    - "snapshot_disk_for_forensics()"`,
              activeLines: [3, 4, 5],
              packet: "11s Auto-Contain",
              telemetry: [
                tm("Contain Time", "11 sec", "ok"),
                tm("Forensics", "Snapshotted", "ok"),
                tm("Blast Radius", "1 Pod/VM", "ok"),
              ],
              stages: [
                st("det", "Threat Alert", "Miner Detected", "error", "P1 High"),
                st("sor", "SOAR Playbook", "Isolate & Snap", "active", "11s Act"),
                st("soc", "SOC Analyst", "Investigates", "done"),
              ],
              inspect: [
                kv("mttc_sec", "11", true),
                kv("forensic_snap", "Preserved"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unmonitored Audit Logs & Alert Fatigue",
              explanation:
                "Collecting terabytes of Cloud Audit logs without tested detection rules—or flooding Team Chat with 500 noisy low-severity pings/day—leaves real breaches buried in noise.",
              keyIdea: "Treat SIEM detections as tested code (Detection-as-Code) and route only high-fidelity P1s to pagers.",
              whatChanged: [
                "Pruned noisy informational alerts into weekly posture digests",
                "Added CI unit tests validating top 20 critical SIEM correlation rules",
              ],
              notice: "Run quarterly Purple Team simulations to verify your SIEM alerts actually fire end-to-end.",
              code: `# High-signal P1 alert rules (tested monthly):
# 1. Root account console login
# 2. Cloud audit logging disabled or tampered
# 3. Public access enabled on production data bucket`,
              activeLines: [2, 3, 4],
              packet: "High-Signal P1",
              telemetry: [
                tm("Alert Noise", "-85%", "ok"),
                tm("P1 Rules", "Tested Auto", "ok"),
                tm("True Pos", "High", "ok"),
              ],
              stages: [
                st("bad", "500 Pings/Day", "Ignored Noise!", "error", "Fatigue"),
                st("tun", "Tuned Rules", "Tested in CI", "active", "High Signal"),
                st("ok", "Crisp P1s", "Fast Response", "done"),
              ],
              inspect: [
                kv("detection_ci", "Tested", true),
                kv("noise_cut", "85%"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-27-monitoring-budgets-backups",
          6,
          "Cloud Monitoring, Budgets & Backup Policies",
          "yaml",
          `monthly_budget = 10000
current_spend = 8400
day_of_month = 18
projected = (current_spend / day_of_month) * 30
status = "BUDGET_ALERT" if projected > monthly_budget else "ON_TRACK"
print(f"Projected: \${projected:.0f} vs Budget \${monthly_budget} -> {status}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Unified Metrics, Traces & Logs With Mandatory FinOps Tags",
              explanation:
                "OpenTelemetry links Metrics (WHAT broke: p99 spiked), Distributed Traces (WHERE: slow DB call), and JSON Logs (WHY: pool exhausted) via `trace_id`—while mandatory IaC tags (`env`, `service`, `owner`) track unit cost per 1,000 orders.",
              keyIdea: "Correlate telemetry via `trace_id` and track unit cloud economics via mandatory resource tags.",
              whatChanged: [
                "CI blocks Terraform PRs missing `env`, `service`, or `owner` tags",
                "OpenTelemetry cut incident root-cause triage from 45m to 4m",
              ],
              notice: "Never put unbounded `user_id` values in Prometheus metric labels—put high-cardinality IDs in traces/logs only!",
              code: `default_tags:
  env:         prod
  service:     orders-checkout
  owner:       team-commerce
  cost_center: cc-204`,
              activeLines: [2, 3, 4],
              packet: "OTel + FinOps Tags",
              telemetry: [
                tm("MTTR", "45m -> 4m", "ok"),
                tm("Tagged Spend", "99.4%", "ok"),
                tm("Unit Cost", "$0.19 / 1k", "ok"),
              ],
              stages: [
                st("met", "Metrics p99", "Alert > 500ms", "done"),
                st("trc", "OTel Trace", "Pinpoint Span", "active", "trace_id"),
                st("fin", "FinOps Tags", "99.4% Tracked", "done"),
              ],
              inspect: [
                kv("trace_standard", "OpenTelemetry", true),
                kv("tagged_pct", "99.4%"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Forecasted Budget Alarms & Automated Backup Policies (RPO/RTO)",
              explanation:
                "Set forecasted spend alerts at 50%, 80%, and 100% of monthly budget so runaway loops get caught mid-month—not on invoice day. Pair with automated Backup Policies matching each workload's RPO (max data loss) and RTO (max downtime).",
              keyIdea: "Define explicit RPO/RTO targets per tier and trigger budget alarms on forecasted burn, not just actuals.",
              whatChanged: [
                "Configured 50/80/100% forecasted budget webhooks to engineering chat",
                "Enforced encrypted cross-region backup vault with immutable WORM lock",
              ],
              notice: "Match DR cost to business criticality: internal tools use Backup & Restore ($), core ledgers use Warm Standby ($$$).",
              code: `backup_and_budget_policy:
  budget_alerts_pct: [50, 80, 100_forecasted]
  tier1_db_backup:   { frequency: hourly_pitr, cross_region: true, worm_lock: true }`,
              activeLines: [2, 3],
              packet: "Budget + WORM Bkp",
              telemetry: [
                tm("Budget Guard", "Forecasted", "ok"),
                tm("Tier-1 RPO", "< 1 min", "ok"),
                tm("Ransomware", "WORM Locked", "ok"),
              ],
              stages: [
                st("bud", "Forecast Alert", "80% Ping Early", "done"),
                st("bkp", "Backup Vault", "Cross-Region", "active", "WORM Lock"),
                st("rto", "Tiered DR", "RPO/RTO Met", "done"),
              ],
              inspect: [
                kv("forecast_alerts", "50/80/100%", true),
                kv("backup_worm", "Locked"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Untested Backups & High-Cardinality Observability Bills",
              explanation:
                "An untested backup script can fail silently for 6 months! Run automated monthly restore drills into an isolated Staging account—and use tail-based trace sampling so debug logs don't cost more than your servers.",
              keyIdea: "Test restoring backups every month automatically and sample healthy traces while keeping 100% of errors.",
              whatChanged: [
                "Automated monthly backup restore drill verifies row counts in 8 minutes",
                "Tail sampling keeps 100% of error/slow traces and 5% of fast 200 OKs",
              ],
              notice: "Always verify secondary-region vCPU and IP quotas BEFORE a real regional failover happens!",
              code: `# Quarterly & Monthly Operational Drills:
# 1. Restore encrypted snapshot -> verify schema & row counts
# 2. Sample 100% errors / 5% healthy traces to cap observability spend`,
              activeLines: [2, 3],
              packet: "Restore Verified",
              telemetry: [
                tm("Restore Drill", "Monthly Pass", "ok"),
                tm("Obs Spend", "-75% Sampled", "ok"),
                tm("DR Quotas", "Verified", "ok"),
              ],
              stages: [
                st("bad", "Untested Bkp", "Fails in Crisis!", "error", "Silent Lie"),
                st("drl", "Restore Drill", "Boot & Verify", "active", "8m RTO"),
                st("ok", "Tail Sample", "100% Errors", "done"),
              ],
              inspect: [
                kv("restore_tested", "Monthly", true),
                kv("trace_sampling", "100% err / 5% ok"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
