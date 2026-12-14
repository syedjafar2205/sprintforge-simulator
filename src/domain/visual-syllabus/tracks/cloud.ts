import type {
  AppliedStep,
  AppliedVisualLesson,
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
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  code: string;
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
  runnableSnippet: string,
  steps: [StepSpec, StepSpec, StepSpec, StepSpec]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "cloud",
    id,
    moduleNumber,
    title,
    codeLang,
    runnableSnippet,
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      code: s.code,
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
    "Compute, Kubernetes, VPC networking, storage tiers, CDN edge, IAM least privilege & multi-region DR",
  color: "cyan",
  modules: [
    {
      moduleNumber: 1,
      title: "Compute, Containers & Serverless",
      lessons: [
        makeCloudLesson(
          "cl-01-vms-containers-serverless",
          1,
          "What Is Cloud Computing? (VMs, Containers & Serverless)",
          "yaml",
          `workloads = [
    {"name": "legacy-erp", "steady": True, "custom_kernel": True},
    {"name": "shopfast-api", "steady": True, "custom_kernel": False},
    {"name": "invoice-pdf", "steady": False, "custom_kernel": False},
]
for w in workloads:
    pick = "VM" if w["custom_kernel"] else ("Container" if w["steady"] else "Serverless")
    print(f"{w['name']} -> {pick}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Virtual Machines: Full Guest OS Isolation",
              explanation:
                "A cloud VM (EC2 / Compute Engine) boots a complete guest OS kernel on top of a hypervisor. PulseHealth uses VMs for legacy regulated workloads needing custom kernel modules, paying for full idle capacity.",
              keyIdea: "VMs give the strongest OS isolation, but boot in tens of seconds and bill even when idle.",
              whatChanged: [
                "Hypervisor slices physical host into isolated guest VMs",
                "Each VM carries 1-2 GB of guest OS memory overhead",
              ],
              notice: "Use VMs when you need custom Linux kernels, full OS control, or steady 24/7 database hosts.",
              code: `# VM Spec: full guest OS + hypervisor isolation
instance_type: m6i.large
ami: pulsehealth-hardened-linux-24.04
boot_time_sec: 45
billing: per_second_while_running`,
              activeLines: [2, 4, 5],
              packet: "Guest OS VM",
              telemetry: [
                tm("Boot Time", "~45 sec", "warn"),
                tm("Isolation", "Hardware VM", "ok"),
                tm("Idle Cost", "Full Rate", "warn"),
              ],
              stages: [
                st("hw", "Host Metal", "Hypervisor Layer", "done"),
                st("os", "Guest Kernel", "Full Linux OS", "active", "1.5GB RAM"),
                st("app", "PulseHealth", "Steady Workload", "done"),
              ],
              inspect: [
                kv("compute_unit", "Virtual Machine", true),
                kv("kernel", "Dedicated Guest"),
                kv("idle_billing", "Yes"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Containers: Shared Host Kernel, Fast Portability",
              explanation:
                "Containers share the host Linux kernel while isolating processes via namespaces and cgroups. ShopFast packs 12 stateless microservices onto one node with <2s startup.",
              keyIdea: "Containers eliminate 'works on my machine' drift while keeping startup near-instant.",
              whatChanged: [
                "OCI image layers mount read-only without booting a guest OS",
                "Startup drops from 45s to 1.2s with 4x higher packing density",
              ],
              notice: "Containers are ideal for steady APIs, long-lived WebSockets, and multi-cloud portability.",
              code: `# Container: shares host kernel, isolates via namespaces/cgroups
image: registry.roleloop.dev/shopfast-api:2.4
cpu: "500m"
memory: "512Mi"
startup_time_sec: 1.2`,
              activeLines: [2, 3, 4],
              packet: "OCI Container",
              telemetry: [
                tm("Boot Time", "1.2 sec", "ok"),
                tm("Density", "4x vs VM", "ok"),
                tm("Portability", "OCI Standard", "ok"),
              ],
              stages: [
                st("krn", "Shared Kernel", "Linux cgroups", "done"),
                st("cnt", "ShopFast Pod", "512Mi Isolated", "active", "1.2s Start"),
                st("svc", "API Traffic", "24/7 Serving", "done"),
              ],
              inspect: [
                kv("compute_unit", "Container", true),
                kv("kernel", "Shared Host"),
                kv("packing", "High Density"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Serverless Functions: Scale-to-Zero Event Compute",
              explanation:
                "When ShopFast generates PDF receipts only after checkout, Serverless (Lambda / Cloud Functions) runs code per event, scales to 1,000 parallel invocations instantly, and bills $0 at 3 AM.",
              keyIdea: "Serverless trades persistent memory for zero idle cost and automatic event concurrency.",
              whatChanged: [
                "Checkout event invokes ephemeral microVM sandbox",
                "Function scales to zero 15 minutes after traffic ends",
              ],
              notice: "Serverless shines for spiky, event-driven jobs under 15 minutes.",
              code: `# Serverless function: pay strictly per 1ms execution
def handle_receipt_event(event, ctx):
    pdf = render_invoice(event["order_id"])
    upload_to_bucket(f"invoices/{event['order_id']}.pdf", pdf)
    return {"status": 200}`,
              activeLines: [2, 3, 4],
              packet: "Event Invoke",
              telemetry: [
                tm("Idle Cost", "$0.00", "ok"),
                tm("Auto Scale", "0 -> 1000", "ok"),
                tm("Ops Burden", "Minimal", "ok"),
              ],
              stages: [
                st("ev", "Order Event", "Queue Trigger", "done"),
                st("fn", "Lambda Fn", "MicroVM 180ms", "active", "Pay/ms"),
                st("s3", "PDF Bucket", "Saved Receipt", "done"),
              ],
              inspect: [
                kv("compute_unit", "Serverless", true),
                kv("idle_cost", "$0"),
                kv("max_timeout", "15 min"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Serverless Bills Explode on Steady High RPS",
              explanation:
                "Running a steady 5,000 RPS FinPay payment API on Serverless costs 3x–5x more than reserved containers—and adds cold-start tail latency spikes.",
              keyIdea: "Match compute to traffic shape: Serverless for spiky/cron, Containers for steady high RPS.",
              whatChanged: [
                "Moved steady 5,000 RPS FinPay core API to reserved containers",
                "Monthly compute bill drops 68% and p99 latency drops 240ms",
              ],
              notice: "Always run a quick break-even calculation: steady >30% utilization usually favors containers.",
              code: `# Cost rule of thumb at 5,000 steady RPS:
# Serverless: ~$4,200/mo + cold starts
# Reserved Containers: ~$1,350/mo + steady 12ms p99`,
              activeLines: [2, 3],
              packet: "Right-Size Check",
              telemetry: [
                tm("Monthly Cost", "-68%", "ok"),
                tm("Cold Starts", "0", "ok"),
                tm("p99 Latency", "12 ms", "ok"),
              ],
              stages: [
                st("bad", "Steady Lambda", "$4.2k + Cold", "error", "Overpaying"),
                st("fit", "Traffic Audit", "5,000 RPS Flat", "active", "Right-Size"),
                st("ok", "Container Pool", "$1.35k Steady", "done", "68% Saved"),
              ],
              inspect: [
                kv("traffic_shape", "Steady 5k RPS", true),
                kv("best_fit", "Containers"),
                kv("savings", "68%"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-02-k8s-pods-services-ingress",
          1,
          "Kubernetes Pods, Services & Ingress",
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
              title: "1. Pods Are Ephemeral; Deployments Keep Replicas Alive",
              explanation:
                "In Kubernetes, a Pod gets a temporary internal IP. If a ShopFast Pod crashes, the Deployment controller immediately spins up a replacement Pod with a brand-new IP.",
              keyIdea: "Never hardcode Pod IPs—treat Pods like disposable cattle managed by a Deployment.",
              whatChanged: [
                "Pod `api-b2` fails liveness probe and is terminated",
                "ReplicaSet spawns `api-d4` with new IP `10.244.4.2`",
              ],
              notice: "Always configure both `readinessProbe` (stop sending traffic) and `livenessProbe` (restart stuck pod).",
              code: `apiVersion: apps/v1
kind: Deployment
spec:
  replicas: 3
  selector: { matchLabels: { app: shopfast-api } }`,
              activeLines: [2, 4, 5],
              packet: "Replica Self-Heal",
              telemetry: [
                tm("Desired", "3 Pods", "ok"),
                tm("Self-Heal", "Auto", "ok"),
                tm("Pod IPs", "Ephemeral", "warn"),
              ],
              stages: [
                st("dep", "Deployment", "Desired = 3", "done"),
                st("p1", "Pod api-a1", "10.244.1.4 OK", "done"),
                st("p2", "Pod api-b2", "Crash -> New!", "active", "Replacing"),
              ],
              inspect: [
                kv("controller", "Deployment", true),
                kv("replicas", "3"),
                kv("label", "app=shopfast-api"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Services Provide a Stable DNS Name & Virtual IP",
              explanation:
                "A Kubernetes Service watches Pods matching `app: shopfast-api` and maintains a stable virtual ClusterIP + DNS name (`shopfast-api.prod.svc.cluster.local`), routing traffic only to Ready Pods.",
              keyIdea: "Services decouple callers from ever-changing Pod IPs using label selectors.",
              whatChanged: [
                "Unready Pod `api-b2` removed from Service Endpoints automatically",
                "ClusterIP load-balances cleanly across healthy Pods `a1` and `c3`",
              ],
              notice: "ClusterIP is internal-only; use Ingress or Gateway API to expose HTTP/HTTPS externally.",
              code: `apiVersion: v1
kind: Service
metadata: { name: shopfast-api }
spec:
  selector: { app: shopfast-api }
  ports: [{ port: 80, targetPort: 8080 }]`,
              activeLines: [2, 5, 6],
              packet: "ClusterIP Route",
              telemetry: [
                tm("DNS Name", "Stable", "ok"),
                tm("Healthy EPs", "2 / 2", "ok"),
                tm("Dropped Req", "0", "ok"),
              ],
              stages: [
                st("cl", "Caller Pod", "shopfast-api:80", "done"),
                st("sv", "K8s Service", "Stable VIP", "active", "Ready Only"),
                st("ep", "Healthy Pods", "a1 + c3", "done"),
              ],
              inspect: [
                kv("service_type", "ClusterIP", true),
                kv("endpoints", "10.244.1.4, .3.7"),
                kv("unready_skipped", "api-b2"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Ingress & TLS Termination at the Cluster Edge",
              explanation:
                "Instead of paying for 20 separate cloud Load Balancers (one per microservice), a single Ingress controller terminates HTTPS and routes `/api/orders` vs `/api/pay` to the right internal Service.",
              keyIdea: "One Ingress controller handles TLS certs, host/path routing, and rate limits for the whole cluster.",
              whatChanged: [
                "HTTPS request for `api.shopfast.io/pay` terminates TLS at Ingress",
                "Path rule forwards cleanly to `finpay-svc:80`",
              ],
              notice: "Modern clusters are adopting the Kubernetes Gateway API for richer traffic splitting and canary weights.",
              code: `apiVersion: networking.k8s.io/v1
kind: Ingress
spec:
  rules:
    - host: api.shopfast.io
      http:
        paths:
          - path: /orders
            backend: { service: { name: shopfast-api, port: { number: 80 } } }`,
              activeLines: [5, 8, 9],
              packet: "HTTPS Ingress",
              telemetry: [
                tm("TLS", "Terminated", "ok"),
                tm("Cloud LBs", "1 Shared", "ok"),
                tm("Path Rules", "L7 HTTP", "ok"),
              ],
              stages: [
                st("usr", "Browser TLS", "api.shopfast.io", "done"),
                st("ing", "Ingress L7", "TLS + Path Map", "active", "/orders"),
                st("svc", "ClusterIP", "shopfast-api", "done"),
                st("pod", "App Pods", "200 OK", "done"),
              ],
              inspect: [
                kv("host", "api.shopfast.io", true),
                kv("path", "/orders"),
                kv("target_svc", "shopfast-api:80"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Missing Resource Requests & Graceful Shutdown",
              explanation:
                "Without `resources.requests`, the K8s scheduler overpacks a node until the Linux OOM-killer murders healthy FinPay pods. Also add a `preStop` sleep so in-flight requests drain before SIGTERM.",
              keyIdea: "Always set CPU/memory requests + limits and a 5s `preStop` hook for zero-downtime deploys.",
              whatChanged: [
                "Added `requests: 512Mi` so scheduler guarantees RAM on nodes",
                "Added `preStop: sleep 5` to eliminate 502s during rolling updates",
              ],
              notice: "Avoid overly tight CPU limits on latency-sensitive APIs—CFS throttling can spike p99!",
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
                tm("QoS Class", "Guaranteed", "ok"),
              ],
              stages: [
                st("trm", "Rolling Stop", "Endpoint Cut", "done"),
                st("drn", "preStop 5s", "Drain In-Flight", "active", "Zero 502"),
                st("end", "Clean Exit", "SIGTERM Done", "done"),
              ],
              inspect: [
                kv("mem_request", "512Mi", true),
                kv("prestop_sec", "5"),
                kv("deploy_errors", "0"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-03-autoscaling-spot-compute",
          1,
          "Autoscaling & Spot/Preemptible Compute",
          "yaml",
          `current_pods = 4
avg_cpu_pct = 84
target_cpu_pct = 60
import math
desired = math.ceil(current_pods * (avg_cpu_pct / target_cpu_pct))
desired = max(2, min(20, desired))
print(f"HPA scales from {current_pods} -> {desired} pods")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Horizontal Pod Autoscaler (HPA) Scales Replicas",
              explanation:
                "During ShopFast's flash sale, CPU climbs to 84% (above the 60% target). HPA computes `ceil(4 * 84/60) = 6` Pods and expands the Deployment automatically.",
              keyIdea: "HPA scales Pods horizontally using CPU, memory, or custom queue-depth metrics.",
              whatChanged: [
                "Metrics server reports 84% average CPU across 4 Pods",
                "HPA raises replica count from 4 -> 6 within 15 seconds",
              ],
              notice: "For worker queues, scale on queue depth (KEDA) rather than CPU—workers often sit I/O-bound!",
              code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 2
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }`,
              activeLines: [4, 5, 8],
              packet: "HPA Scale Out",
              telemetry: [
                tm("CPU Avg", "84% -> 56%", "ok"),
                tm("Replicas", "4 -> 6", "ok"),
                tm("Max Cap", "20 Pods", "ok"),
              ],
              stages: [
                st("met", "Metrics Srv", "CPU = 84%", "done"),
                st("hpa", "HPA Loop", "4 -> 6 Pods", "active", "Scale Out"),
                st("dep", "ShopFast API", "Load Balanced", "done"),
              ],
              inspect: [
                kv("formula", "ceil(4*84/60)=6", true),
                kv("min_max", "2 .. 20"),
                kv("target_cpu", "60%"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cluster Autoscaler / Karpenter Adds Underlying Nodes",
              explanation:
                "HPA can request 6 Pods, but if existing cloud VMs are full, new Pods sit `Pending`. Karpenter detects the Pending Pods and provisions a right-sized cloud node in ~45 seconds.",
              keyIdea: "HPA scales Pods; Cluster Autoscaler / Karpenter scales the underlying cloud VMs.",
              whatChanged: [
                "2 new Pods enter `Pending` due to insufficient node CPU",
                "Karpenter launches a fresh `c7g.2xlarge` node and binds Pods",
              ],
              notice: "Keep small 'pause-pod' headroom buffers if your app cannot wait 45s for a new node.",
              code: `# Karpenter NodePool: right-size nodes dynamically
spec:
  template:
    spec:
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]`,
              activeLines: [6, 8],
              packet: "Node Provision",
              telemetry: [
                tm("Pending Pods", "2 -> 0", "ok"),
                tm("Node Boot", "42 sec", "ok"),
                tm("Consolidation", "Auto", "ok"),
              ],
              stages: [
                st("pnd", "2 Pending", "No Node Room", "error", "Unscheduled"),
                st("krp", "Karpenter", "Launch VM 42s", "active", "Provision"),
                st("run", "Pods Running", "All 6 Healthy", "done"),
              ],
              inspect: [
                kv("scaler", "Karpenter", true),
                kv("node_type", "c7g.2xlarge"),
                kv("pending", "0"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Spot / Preemptible Instances Cut Compute Bills 70%",
              explanation:
                "Cloud providers sell spare capacity as Spot VMs at 60–80% off—with one catch: they can reclaim a node with a 2-minute interruption warning. StreamOps runs stateless batch workers on Spot across 6 instance families.",
              keyIdea: "Diversify across multiple Spot instance types and keep a baseline of On-Demand nodes for critical APIs.",
              whatChanged: [
                "2-minute Spot notice triggers graceful drain before reclaim",
                "Karpenter immediately shifts replacement Pod to another Spot family",
              ],
              notice: "Never pin Spot pools to a single instance type—diversify across 4+ families to slash interruptions.",
              code: `# Graceful Spot mix: 30% On-Demand baseline + 70% Spot burst
baseline_on_demand: 30%
burst_spot_families: [c7i, c6i, m7i, m6a]
interruption_notice_sec: 120`,
              activeLines: [2, 3, 4],
              packet: "Spot Diversify",
              telemetry: [
                tm("Spot Discount", "-72%", "ok"),
                tm("Drain Notice", "120 sec", "ok"),
                tm("Downtime", "0 sec", "ok"),
              ],
              stages: [
                st("wrn", "2m Notice", "c6i Reclaimed", "active", "Drain Now"),
                st("rep", "Spot Fallback", "Launch m7i", "done", "Diversified"),
                st("fin", "Bill Impact", "72% Cheaper", "done"),
              ],
              inspect: [
                kv("savings", "72%", true),
                kv("on_demand_base", "30%"),
                kv("spot_families", "4 families"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Autoscaler Flapping & Thundering Scale-Down",
              explanation:
                "If HPA scales down immediately after a 1-minute dip, Pods thrash up and down constantly, dropping caches and spiking latency. Configure a 5-minute `stabilizationWindowSeconds` for scale-down.",
              keyIdea: "Scale OUT fast to protect users; scale IN slowly to prevent flapping.",
              whatChanged: [
                "Set `scaleDown.stabilizationWindowSeconds: 300`",
                "Replica count stays smooth across bursty ShopFast traffic",
              ],
              notice: "Always pair autoscaling with a PodDisruptionBudget (`minAvailable: 80%`) so node drains stay safe.",
              code: `behavior:
  scaleUp:
    stabilizationWindowSeconds: 15
  scaleDown:
    stabilizationWindowSeconds: 300 # Wait 5m before shrinking`,
              activeLines: [3, 5],
              packet: "Anti-Flap Guard",
              telemetry: [
                tm("Scale-Out", "Fast (15s)", "ok"),
                tm("Scale-In", "Smooth (5m)", "ok"),
                tm("Flapping", "Eliminated", "ok"),
              ],
              stages: [
                st("bad", "No Cooldown", "Pods Thrash!", "error", "Flapping"),
                st("stb", "5m Window", "Smooth Shrink", "active", "Damped"),
                st("ok", "Stable p99", "Warm Caches", "done"),
              ],
              inspect: [
                kv("scale_up_win", "15s", true),
                kv("scale_down_win", "300s", true),
                kv("pdb_min", "80%"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-04-serverless-event-driven",
          1,
          "Serverless Event-Driven Functions",
          "python",
          `processed = set()
def handle_payment_event(event):
    key = event["idempotency_key"]
    if key in processed:
        return {"status": "duplicate_skipped", "key": key}
    processed.add(key)
    return {"status": "charged", "key": key, "usd": event["usd"]}

ev = {"idempotency_key": "fp-991", "usd": 49.0}
print("1st delivery:", handle_payment_event(ev))
print("Retry delivery:", handle_payment_event(ev))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Event-Driven Triggers Decouple Producers & Consumers",
              explanation:
                "When a ShopFast shopper uploads a product photo, Object Storage emits an event straight to a Serverless function that generates 3 thumbnails—without the checkout API ever waiting.",
              keyIdea: "Events let services react asynchronously instead of chaining brittle synchronous HTTP calls.",
              whatChanged: [
                "`s3:ObjectCreated` fires automatically on upload",
                "Thumbnail function runs in parallel with zero API coupling",
              ],
              notice: "Event buses (EventBridge / PubSub) let you add new consumers later without touching the producer.",
              code: `def on_photo_upload(event, context):
    bucket = event["bucket"]
    key = event["object_key"]
    for size in (200, 600, 1200):
        create_thumbnail(bucket, key, size)`,
              activeLines: [1, 4, 5],
              packet: "S3 Event Trigger",
              telemetry: [
                tm("Coupling", "Loose", "ok"),
                tm("API Latency", "Unaffected", "ok"),
                tm("Parallelism", "Automatic", "ok"),
              ],
              stages: [
                st("up", "Photo Upload", "ShopFast S3", "done"),
                st("ev", "Event Bus", "ObjectCreated", "active", "Async"),
                st("fn", "Resize Fn", "3 Thumbnails", "done"),
              ],
              inspect: [
                kv("trigger", "s3:ObjectCreated", true),
                kv("sync_wait", "0 ms"),
                kv("outputs", "3 sizes"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cold Starts vs Warm Reuse & Provisioned Concurrency",
              explanation:
                "The first invocation after idle boots a fresh microVM and loads dependencies (Cold Start: ~400ms). Subsequent requests reuse the warm runtime (~8ms). For FinPay's checkout webhook, Provisioned Concurrency keeps 5 warm sandboxes ready.",
              keyIdea: "Initialize DB/SDK clients OUTSIDE the handler so warm invocations reuse connections.",
              whatChanged: [
                "Moved SDK client init to module scope outside `handler()`",
                "Warm invocation latency drops from 380ms to 11ms",
              ],
              notice: "Lean runtimes (Node/Python/Go) and smaller zip bundles cut cold starts by 3x–5x.",
              code: `# Module scope: runs ONCE per cold start, reused while warm!
db_client = create_http_client()

def handler(event, ctx):
    return db_client.write_ledger(event["tx_id"])`,
              activeLines: [2, 4, 5],
              packet: "Warm Reuse",
              telemetry: [
                tm("Cold Start", "380 ms", "warn"),
                tm("Warm Invoke", "11 ms", "ok"),
                tm("Client Reuse", "Enabled", "ok"),
              ],
              stages: [
                st("cld", "Cold Init", "Load SDK Once", "done"),
                st("wrm", "Warm Sandbox", "Reuse Client", "active", "11ms"),
                st("out", "Fast Reply", "Zero Re-Init", "done"),
              ],
              inspect: [
                kv("warm_ms", "11 ms", true),
                kv("client_scope", "Module Global"),
                kv("provisioned", "5 warm"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Idempotency & Dead-Letter Queues (DLQ) for Retries",
              explanation:
                "Cloud event buses guarantee At-Least-Once delivery—so FinPay's webhook function WILL receive the same event twice occasionally. Checking an idempotency key prevents double-charging, and poison events route to a DLQ after 3 retries.",
              keyIdea: "Every serverless consumer MUST be idempotent and attached to a Dead-Letter Queue.",
              whatChanged: [
                "Duplicate `fp-991` detected in DynamoDB/Redis and skipped cleanly",
                "Unparseable poison JSON routed to DLQ after 3 failed attempts",
              ],
              notice: "Monitor DLQ message count with a P1 alarm so failed events never rot silently.",
              code: `def handler(event, ctx):
    if idempotency_store.exists(event["idempotency_key"]):
        return {"skipped": True}
    process_finpay_payout(event)
    idempotency_store.put(event["idempotency_key"], ttl=86400)`,
              activeLines: [2, 3, 5],
              packet: "Idempotent DLQ",
              telemetry: [
                tm("Double Charge", "0", "ok"),
                tm("Retry Limit", "3x -> DLQ", "ok"),
                tm("Delivery", "At-Least-Once", "ok"),
              ],
              stages: [
                st("ev", "Retry Event", "key=fp-991", "done"),
                st("id", "Idem Check", "Already Seen!", "active", "Skip Safe"),
                st("dlq", "DLQ Guard", "Poison Only", "done"),
              ],
              inspect: [
                kv("idempotency_key", "fp-991", true),
                kv("double_charge", "Prevented"),
                kv("dlq_depth", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Serverless Concurrency Exhausting Postgres Connections",
              explanation:
                "If a traffic spike launches 800 concurrent Lambda functions and each opens a direct Postgres connection, your database hits `max_connections` and crashes the entire site!",
              keyIdea: "Put RDS Proxy / PgBouncer in front of SQL databases and cap reserved concurrency.",
              whatChanged: [
                "Routed all 800 Lambda instances through managed Connection Proxy",
                "Postgres active connections stay flat at 40 with zero errors",
              ],
              notice: "Set `reservedConcurrency` on non-critical functions so a buggy loop cannot starve your account quota.",
              code: `# Route Lambda -> Connection Pooler -> Postgres
DB_URL = os.environ["RDS_PROXY_ENDPOINT"] # Multiplexes 800 -> 40 conns
# Also set reserved_concurrency: 100 per function`,
              activeLines: [2, 3],
              packet: "Proxy Pool Guard",
              telemetry: [
                tm("Lambdas", "800 Active", "ok"),
                tm("DB Conns", "40 Pooled", "ok"),
                tm("DB Crashes", "0", "ok"),
              ],
              stages: [
                st("fn", "800 Lambdas", "Traffic Spike", "done"),
                st("px", "DB Pool Proxy", "Multiplex 20:1", "active", "40 Conns"),
                st("pg", "Postgres DB", "Healthy 22% CPU", "done"),
              ],
              inspect: [
                kv("concurrent_fn", "800", true),
                kv("db_connections", "40 (pooled)", true),
                kv("pooler", "RDS Proxy"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Storage, Data & Edge Networking",
      lessons: [
        makeCloudLesson(
          "cl-05-object-storage-lifecycle",
          2,
          "Object Storage & Lifecycle Tiers",
          "yaml",
          `gb = 50000
standard_cost = gb * 0.023
tiered_cost = (10000 * 0.023) + (15000 * 0.0125) + (25000 * 0.004)
print(f"All Standard: \${standard_cost:.2f}/mo | Tiered: \${tiered_cost:.2f}/mo (saves {100*(1-tiered_cost/standard_cost):.1f}%)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Object Storage: Flat Key-Value Durability (11 Nines)",
              explanation:
                "Cloud Object Storage (S3 / GCS) stores immutable blobs by key (`prefix/file.parquet`) replicated across >=3 Availability Zones for 99.999999999% durability—virtually infinite capacity.",
              keyIdea: "Folders in object storage are just key prefixes; durability is built-in across 3+ AZs.",
              whatChanged: [
                "PulseHealth medical scans written to `s3://pulse-scans/2026/...`",
                "Erasure coding replicates shards across 3 AZs automatically",
              ],
              notice: "Use presigned URLs so browsers upload directly to Object Storage instead of proxying through your API.",
              code: `# Presigned URL: client uploads 200MB video direct to S3
url = s3.generate_presigned_url(
    "put_object",
    Params={"Bucket": "shopfast-media", "Key": "v/demo.mp4"},
    ExpiresIn=300,
)`,
              activeLines: [2, 4, 5],
              packet: "Direct Object Put",
              telemetry: [
                tm("Durability", "11 Nines", "ok"),
                tm("AZ Copies", "3+ Zones", "ok"),
                tm("API Bypass", "Presigned", "ok"),
              ],
              stages: [
                st("cl", "Client App", "Presigned PUT", "done"),
                st("s3", "Object Store", "3-AZ Replicated", "active", "99.999999999%"),
                st("api", "Backend API", "Zero Media Load", "done"),
              ],
              inspect: [
                kv("durability", "11 nines", true),
                kv("upload_path", "Direct to S3"),
                kv("ttl_sec", "300"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Automated Lifecycle Rules Shift Cold Data to Archive",
              explanation:
                "80% of StreamOps log files are never read after 30 days. Lifecycle policies automatically move objects from Standard ($0.023/GB) -> Infrequent Access ($0.0125/GB) -> Glacier Archive ($0.004/GB).",
              keyIdea: "Automate storage tiering with lifecycle rules so cold data stops burning hot-tier budget.",
              whatChanged: [
                "Day 30: objects transition automatically to Infrequent Access",
                "Day 90: compliance logs move to Cold Archive, cutting bill 55%",
              ],
              notice: "Check minimum storage duration fees (e.g., 30 or 90 days) before moving short-lived temp files to IA/Archive!",
              code: `lifecycle_rules:
  - id: streamops-log-tiering
    prefix: "logs/"
    transitions:
      - { days: 30, storage_class: STANDARD_IA }
      - { days: 90, storage_class: GLACIER_ARCHIVE }
    expiration: { days: 365 }`,
              activeLines: [5, 6, 7],
              packet: "Auto Tiering",
              telemetry: [
                tm("Storage Bill", "-55%", "ok"),
                tm("Hot Tier", "0-30 Days", "ok"),
                tm("Archive Tier", "90-365d", "ok"),
              ],
              stages: [
                st("hot", "Standard", "0-30d Hot", "done"),
                st("ia", "Infrequent", "30-90d Warm", "active", "-45% Cost"),
                st("arc", "Archive", "90-365d Cold", "done", "-82% Cost"),
              ],
              inspect: [
                kv("day_30", "STANDARD_IA", true),
                kv("day_90", "GLACIER_ARCHIVE", true),
                kv("day_365", "Auto-Expire"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Versioning & Object Lock (WORM) Defeat Ransomware",
              explanation:
                "Enabling Bucket Versioning keeps prior versions on overwrite or delete. Adding Object Lock in Compliance mode makes FinPay audit logs truly immutable—even a compromised root key cannot delete them before expiry.",
              keyIdea: "WORM (Write-Once-Read-Many) Object Lock is your last line of defense against ransomware.",
              whatChanged: [
                "Accidental `DELETE` writes a delete marker while preserving v1",
                "Object Lock blocks deletion of FinPay tax records for 7 years",
              ],
              notice: "Pair versioning with a lifecycle rule to expire non-current versions after 30–90 days to control cost.",
              code: `# Immutable FinPay audit bucket (WORM)
versioning: Enabled
object_lock:
  mode: COMPLIANCE
  retain_days: 2555 # 7-year financial audit lock`,
              activeLines: [2, 4, 5],
              packet: "WORM Immutable",
              telemetry: [
                tm("Ransomware", "Blocked", "ok"),
                tm("Versioning", "Enabled", "ok"),
                tm("Retention", "7 Years", "ok"),
              ],
              stages: [
                st("del", "Delete Attempt", "Malicious Call", "error", "Blocked"),
                st("lck", "Object Lock", "WORM Enforced", "active", "Immutable"),
                st("aud", "FinPay Audit", "100% Intact", "done"),
              ],
              inspect: [
                kv("lock_mode", "COMPLIANCE", true),
                kv("deletable", "False"),
                kv("versions_kept", "Yes"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Public Buckets & Orphaned Multipart Uploads",
              explanation:
                "Two classic cloud blunders: accidentally leaving a bucket world-readable (`Block Public Access` off), and paying for terabytes of invisible failed multipart uploads forever.",
              keyIdea: "Enforce Account-Level Block Public Access and auto-abort incomplete multipart uploads after 7 days.",
              whatChanged: [
                "Account-wide `BlockPublicAcls` prevents accidental data leaks",
                "Lifecycle rule deletes abandoned multipart chunks after 7 days",
              ],
              notice: "Failed multipart uploads don't even show up in `aws s3 ls`—only a lifecycle rule cleans them!",
              code: `public_access_block:
  block_public_acls: true
  block_public_policy: true
abort_incomplete_multipart_upload:
  days_after_initiation: 7`,
              activeLines: [2, 3, 5],
              packet: "Bucket Hygiene",
              telemetry: [
                tm("Public Leak", "Blocked", "ok"),
                tm("Ghost Chunks", "Cleaned 7d", "ok"),
                tm("Audit Score", "100%", "ok"),
              ],
              stages: [
                st("pub", "Public ACL", "Blocked Org-Wide", "done", "Safe"),
                st("mp", "Failed Parts", "Purged at Day 7", "active", "No Waste"),
                st("ok", "Clean Bucket", "Private & Lean", "done"),
              ],
              inspect: [
                kv("public_access", "Blocked", true),
                kv("abort_multipart", "7 days"),
                kv("ghost_gb", "0 GB"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-06-managed-sql-nosql-redis",
          2,
          "Managed SQL vs NoSQL vs Redis Cache",
          "python",
          `cache = {"sku:42": {"price": 29.99, "stock": 14}}
db = {"sku:42": {"price": 29.99, "stock": 14}, "sku:99": {"price": 89.00, "stock": 3}}
def get_product(sku):
    if sku in cache:
        return "REDIS_HIT (1ms)", cache[sku]
    row = db[sku]
    cache[sku] = row
    return "DB_FALLBACK (18ms) -> CACHED", row

print(get_product("sku:42"))
print(get_product("sku:99"))
print(get_product("sku:99"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Managed SQL (RDS / Cloud SQL): ACID & Complex Joins",
              explanation:
                "FinPay stores account balances and ledger entries in Managed PostgreSQL because double-entry transfers require strict ACID transactions, foreign keys, and automated Multi-AZ failover.",
              keyIdea: "Default to Managed SQL for relational data, financial ledgers, and ad-hoc querying.",
              whatChanged: [
                "Managed control plane handles patching, backups, and standby sync",
                "ACID transaction guarantees debit + credit commit atomically",
              ],
              notice: "Add Read Replicas to offload heavy reporting queries from your primary SQL writer.",
              code: `BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 'A';
UPDATE accounts SET balance = balance + 100 WHERE id = 'B';
COMMIT; -- ACID guaranteed across Multi-AZ standby`,
              activeLines: [1, 2, 3, 4],
              packet: "ACID Ledger",
              telemetry: [
                tm("Consistency", "Strong ACID", "ok"),
                tm("Failover", "Multi-AZ", "ok"),
                tm("Backups", "Automated", "ok"),
              ],
              stages: [
                st("tx", "FinPay API", "BEGIN Transfer", "done"),
                st("pri", "SQL Primary", "Atomic Commit", "active", "ACID"),
                st("stb", "Sync Standby", "AZ-2 Mirror", "done"),
              ],
              inspect: [
                kv("engine", "Managed Postgres", true),
                kv("acid", "Strict"),
                kv("best_for", "Ledgers & Joins"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Managed NoSQL (DynamoDB / Firestore): Massive Key-Value Scale",
              explanation:
                "ShopFast shopping carts and user session profiles need single-digit millisecond reads at 100,000+ RPS with flexible JSON attributes—perfect for partitioned NoSQL tables keyed by `user_id`.",
              keyIdea: "Design NoSQL tables around known access patterns (`PK` + `SK`), not ad-hoc joins.",
              whatChanged: [
                "Partition key `user_id` spreads 100k RPS evenly across storage shards",
                "Single-key `GetItem` returns full cart JSON in 4ms p99",
              ],
              notice: "Avoid full-table `Scan` operations in DynamoDB—they burn provisioned RCU and cost a fortune.",
              code: `# DynamoDB / NoSQL: O(1) partition lookup by user_id
cart = dynamodb.get_item(
    TableName="shopfast_carts",
    Key={"PK": f"USER#{user_id}", "SK": "ACTIVE_CART"},
)`,
              activeLines: [2, 3, 4],
              packet: "Key Partition O(1)",
              telemetry: [
                tm("p99 Read", "4 ms", "ok"),
                tm("Scale", "100k+ RPS", "ok"),
                tm("Joins", "Pre-Modeled", "ok"),
              ],
              stages: [
                st("api", "Cart API", "PK=USER#42", "done"),
                st("hsh", "Hash Router", "Pick Shard #7", "active", "O(1) Lookup"),
                st("shd", "NoSQL Shard", "4ms Cart JSON", "done"),
              ],
              inspect: [
                kv("engine", "Managed NoSQL", true),
                kv("partition_key", "USER#42"),
                kv("p99_ms", "4 ms"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Managed Redis: Sub-Millisecond Cache-Aside & Rate Limits",
              explanation:
                "Reading the same ShopFast homepage product catalog from Postgres 50,000 times/sec wastes DB CPU. Cache-Aside with Managed Redis serves 96% of reads from RAM in <1ms.",
              keyIdea: "Check Redis first; on miss, read DB, populate Redis with a TTL, and return.",
              whatChanged: [
                "96% of catalog reads return straight from Redis RAM in 0.8ms",
                "Postgres CPU drops from 88% to 12% immediately",
              ],
              notice: "Always set a TTL with slight random jitter so 10,000 keys don't expire at the exact same second.",
              code: `val = redis.get(f"sku:{sku_id}")
if not val:
    val = db.fetch_sku(sku_id)
    redis.setex(f"sku:{sku_id}", 300 + random.randint(0, 30), val)`,
              activeLines: [1, 3, 4],
              packet: "Redis 0.8ms Hit",
              telemetry: [
                tm("Hit Ratio", "96.4%", "ok"),
                tm("Latency", "0.8 ms", "ok"),
                tm("DB CPU", "88% -> 12%", "ok"),
              ],
              stages: [
                st("req", "Product Read", "sku:42", "done"),
                st("red", "Redis RAM", "96% Cache Hit", "active", "0.8ms"),
                st("db", "SQL Fallback", "4% Miss Only", "done"),
              ],
              inspect: [
                kv("pattern", "Cache-Aside", true),
                kv("ttl_jitter", "300-330s"),
                kv("hit_rate", "96.4%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Cache Stampede & Treating Redis as Primary DB",
              explanation:
                "When a hot flash-sale key expires at 12:00:00, 5,000 concurrent requests miss Redis simultaneously and hammer Postgres at once (Cache Stampede). Use singleflight locking or probabilistic early refresh.",
              keyIdea: "Protect cold misses with request coalescing, and never store irreplaceable financial state only in RAM.",
              whatChanged: [
                "Singleflight mutex lets 1 worker refresh DB while 4,999 wait 15ms",
                "Postgres stays calm under flash-sale key expiration",
              ],
              notice: "Set `maxmemory-policy allkeys-lru` on cache Redis clusters so writes don't fail when RAM fills.",
              code: `# Singleflight lock prevents 5,000 duplicate DB queries on expiry
with redis.lock(f"lock:sku:{sku_id}", timeout=5):
    if not redis.exists(f"sku:{sku_id}"):
        redis.setex(f"sku:{sku_id}", 300, db.fetch_sku(sku_id))`,
              activeLines: [2, 3, 4],
              packet: "Stampede Shield",
              telemetry: [
                tm("DB Queries", "5000 -> 1", "ok"),
                tm("Eviction", "allkeys-lru", "ok"),
                tm("Outage", "Prevented", "ok"),
              ],
              stages: [
                st("exp", "Hot Key Exp", "5,000 Misses", "error", "Stampede"),
                st("lck", "Singleflight", "1 Leader Query", "active", "Coalesced"),
                st("ok", "Redis Filled", "4,999 Served", "done"),
              ],
              inspect: [
                kv("db_hits", "1 (not 5000)", true),
                kv("eviction_policy", "allkeys-lru"),
                kv("durable_truth", "Postgres"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-07-vpc-subnets-load-balancers",
          2,
          "VPCs, Subnets & Load Balancers",
          "yaml",
          `import ipaddress
vpc = ipaddress.ip_network("10.20.0.0/16")
subnets = list(vpc.subnets(new_prefix=24))[:4]
for name, net in zip(["pub-az1", "pub-az2", "priv-az1", "priv-az2"], subnets):
    print(f"{name:10s} -> {net} ({net.num_addresses - 5} usable IPs)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. VPC CIDR Blocks & Public vs Private Subnets",
              explanation:
                "A Virtual Private Cloud (`10.20.0.0/16`) is your isolated cloud network. Public subnets have a route to an Internet Gateway (for Load Balancers); Private subnets have NO direct internet ingress (for App & DB servers).",
              keyIdea: "Only Load Balancers and NAT Gateways belong in Public Subnets—never app servers or databases.",
              whatChanged: [
                "VPC carved into 2 Public + 2 Private subnets across AZ-1 and AZ-2",
                "Database subnet has zero public IP and zero internet route",
              ],
              notice: "Plan non-overlapping VPC CIDRs (`10.20.0.0/16` vs `10.21.0.0/16`) so future VPC peering works cleanly.",
              code: `vpc_cidr: 10.20.0.0/16
subnets:
  public_az1:  10.20.0.0/24  # Route -> Internet Gateway (ALB)
  private_az1: 10.20.2.0/24  # Route -> NAT Gateway (App Pods)
  db_az1:      10.20.4.0/24  # Isolated (Postgres Only)`,
              activeLines: [3, 4, 5],
              packet: "Subnet Isolation",
              telemetry: [
                tm("Public DBs", "0", "ok"),
                tm("AZ Spread", "2+ Zones", "ok"),
                tm("CIDR", "10.20.0.0/16", "ok"),
              ],
              stages: [
                st("igw", "Internet GW", "Public Edge", "done"),
                st("pub", "Public Subnet", "ALB + NAT GW", "active", "10.20.0/24"),
                st("prv", "Private Sub", "App Containers", "done", "No Pub IP"),
                st("db", "DB Subnet", "Isolated PG", "done"),
              ],
              inspect: [
                kv("vpc_cidr", "10.20.0.0/16", true),
                kv("db_public_ip", "False"),
                kv("az_count", "2+"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. L7 ALB vs L4 NLB & Security Group Chaining",
              explanation:
                "ShopFast uses an L7 Application Load Balancer (ALB) for HTTP path routing and TLS, while StreamOps uses an L4 Network Load Balancer (NLB) for ultra-low-latency TCP/gRPC streams. Security Groups chain by SG ID, not brittle IPs.",
              keyIdea: "Allow DB port 5432 ONLY from the App Security Group ID—never from `0.0.0.0/0`.",
              whatChanged: [
                "ALB accepts HTTPS 443 from internet and forwards to App SG",
                "Postgres SG accepts 5432 strictly from `sg-shopfast-app`",
              ],
              notice: "Security Groups are stateful: if inbound 443 is allowed, the return response is automatically permitted.",
              code: `security_groups:
  alb_sg: { ingress: "0.0.0.0/0:443" }
  app_sg: { ingress: "from: alb_sg port 8080" }
  db_sg:  { ingress: "from: app_sg port 5432" }`,
              activeLines: [2, 3, 4],
              packet: "SG Chaining",
              telemetry: [
                tm("LB Layer", "L7 HTTP / L4", "ok"),
                tm("SG Mode", "Stateful", "ok"),
                tm("Open 5432", "None", "ok"),
              ],
              stages: [
                st("alb", "L7 ALB", "443 -> 8080", "done"),
                st("app", "App SG", "Only From ALB", "active", "SG Chained"),
                st("db", "DB SG", "Only From App", "done", "Locked 5432"),
              ],
              inspect: [
                kv("db_ingress", "app_sg:5432", true),
                kv("stateful", "True"),
                kv("zero_open_db", "Verified"),
              ],
            },
            {
              tag: "STATE",
              title: "3. NAT Gateway vs VPC Endpoints for Private Outbound",
              explanation:
                "Private subnets need outbound access to fetch packages or call S3. Routing 50 TB/month of S3 traffic through a NAT Gateway incurs huge per-GB data processing charges—whereas a Gateway VPC Endpoint is 100% free and stays private!",
              keyIdea: "Add VPC Gateway Endpoints for S3/DynamoDB to bypass NAT Gateway data fees completely.",
              whatChanged: [
                "Attached S3 Gateway Endpoint to Private Subnet route table",
                "50 TB/month lakehouse traffic skips NAT, saving $2,250/month",
              ],
              notice: "Deploy one NAT Gateway per AZ in production so an AZ outage doesn't break outbound traffic in other AZs.",
              code: `# Route table for private_az1
routes:
  - destination: s3-prefix-list   -> vpce-s3-gateway   # $0.00/GB!
  - destination: 0.0.0.0/0        -> nat-gw-az1        # External APIs`,
              activeLines: [3, 4],
              packet: "Zero-Fee VPCE",
              telemetry: [
                tm("S3 NAT Fee", "$2250 -> $0", "ok"),
                tm("Traffic Path", "Private Backbone", "ok"),
                tm("NAT Redund", "1 per AZ", "ok"),
              ],
              stages: [
                st("app", "Spark Private", "Writes 50TB", "done"),
                st("vpce", "S3 Endpoint", "$0.00 Private", "active", "Bypass NAT"),
                st("s3", "S3 Lake", "Fast Backbone", "done"),
              ],
              inspect: [
                kv("s3_route", "vpce-s3-gateway", true),
                kv("nat_savings", "$2,250/mo"),
                kv("internet_hop", "None"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Cross-AZ Chatty Traffic & Tiny Subnets",
              explanation:
                "Sending high-volume Kafka/Redis traffic across Availability Zones costs ~$0.01–$0.02/GB each way. And creating `/28` subnets in Kubernetes quickly runs out of pod IPs during autoscaling!",
              keyIdea: "Enable topology-aware routing to keep chatter in-AZ, and size K8s subnets at `/22` or larger.",
              whatChanged: [
                "Enabled AZ-local read preference for StreamOps Redis & Kafka",
                "Cross-AZ data transfer bill drops 74% overnight",
              ],
              notice: "Always check `Cross-AZ Data Transfer` in your cloud billing dashboard—it's a top hidden cost.",
              code: `# Keep high-volume reads inside the same Availability Zone
service:
  annotations:
    service.kubernetes.io/topology-mode: Auto`,
              activeLines: [4],
              packet: "In-AZ Locality",
              telemetry: [
                tm("Cross-AZ Cost", "-74%", "ok"),
                tm("Latency", "-1.2 ms", "ok"),
                tm("Subnet Size", "/22 (1019 IP)", "ok"),
              ],
              stages: [
                st("bad", "Cross-AZ Hop", "$0.02/GB Tax", "error", "Chatty"),
                st("loc", "AZ-1 Local", "Same-Zone Hit", "active", "Free Hop"),
                st("ok", "FinOps Win", "74% Lower Net", "done"),
              ],
              inspect: [
                kv("topology_mode", "Auto (In-AZ)", true),
                kv("cross_az_drop", "74%"),
                kv("subnet_cidr", "/22"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-08-global-cdn-edge-routing",
          2,
          "Global CDN & Edge Routing",
          "yaml",
          `edge_cache = {"/assets/app.8f2a.js": ("HIT", 14)}
def fetch(path):
    if path in edge_cache:
        return edge_cache[path]
    edge_cache[path] = ("HIT", 14)
    return ("MISS -> ORIGIN", 210)

print("1st Mumbai user:", fetch("/img/hero.webp"))
print("2nd Mumbai user:", fetch("/img/hero.webp"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Anycast Edge PoPs Bring Content Within 20ms of Users",
              explanation:
                "Instead of a Mumbai shopper waiting 240ms for a round-trip to ShopFast's Virginia origin, Anycast DNS routes them to the nearest Edge Point of Presence (PoP) 14ms away.",
              keyIdea: "A CDN terminates TLS and serves cached assets at the edge, slashing global RTT by 10x.",
              whatChanged: [
                "BGP Anycast routes Mumbai user to Mumbai Edge PoP",
                "TCP + TLS handshake finishes in 18ms instead of 240ms",
              ],
              notice: "Even for uncacheable dynamic APIs, CDN edge TLS termination + warm origin connections speed up p95!",
              code: `# Response headers from ShopFast Edge PoP
HTTP/2 200 OK
x-cache: HIT from pop-bom-04
cache-control: public, max-age=31536000, immutable
age: 4821`,
              activeLines: [3, 4],
              packet: "Edge PoP Hit",
              telemetry: [
                tm("Edge RTT", "14 ms", "ok"),
                tm("Origin RTT", "240 ms", "warn"),
                tm("Cache Status", "HIT", "ok"),
              ],
              stages: [
                st("usr", "Mumbai User", "HTTPS GET", "done"),
                st("pop", "Edge PoP BOM", "Cache HIT 14ms", "active", "Anycast"),
                st("org", "US Origin", "Untouched!", "idle"),
              ],
              inspect: [
                kv("pop", "pop-bom-04", true),
                kv("x_cache", "HIT"),
                kv("origin_shield", "Saved"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cache-Control, Content Hashes & Origin Shield",
              explanation:
                "Immutable assets (`app.8f2a.js`) get `max-age=31536000, immutable` for instant browser + edge caching. On cache miss, an Origin Shield layer collapses requests from 100 global PoPs into 1 origin fetch.",
              keyIdea: "Fingerprint static filenames for 1-year caching; use Origin Shield to protect origin from global misses.",
              whatChanged: [
                "Fingerprinted JS/CSS cached for 1 year with zero stale deploys",
                "Origin Shield collapses 80 regional misses into 1 origin call",
              ],
              notice: "For HTML pages, use `s-maxage=60, stale-while-revalidate=300` so users never wait on revalidation.",
              code: `# Static assets: cache 1 year (filename hash changes on deploy)
Cache-Control: public, max-age=31536000, immutable
# Dynamic catalog page: edge caches 60s, serves stale while refreshing
Cache-Control: public, s-maxage=60, stale-while-revalidate=300`,
              activeLines: [2, 4],
              packet: "Origin Shield",
              telemetry: [
                tm("Origin Load", "-94%", "ok"),
                tm("Stale Deploy", "0%", "ok"),
                tm("SWR Mode", "Active", "ok"),
              ],
              stages: [
                st("p1", "80 Edge PoPs", "Cache Miss", "done"),
                st("sh", "Origin Shield", "Coalesce 80->1", "active", "1 Fetch"),
                st("org", "ShopFast S3", "Minimal Egress", "done"),
              ],
              inspect: [
                kv("swr_seconds", "300", true),
                kv("shield_ratio", "80:1"),
                kv("egress_saved", "94%"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Edge Compute (Workers) for Auth, Geo-Routing & A/B Tests",
              explanation:
                "Lightweight Edge Functions run directly inside the PoP in <2ms to redirect EU users to the EU data residency cluster, check JWT signatures, or assign A/B experiment buckets before hitting origin.",
              keyIdea: "Run stateless routing, redirects, and token checks at the edge—keep heavy DB writes at origin.",
              whatChanged: [
                "Edge Worker inspects `cf-ipcountry` header in 1.1ms",
                "EU PulseHealth traffic routed strictly to Frankfurt origin",
              ],
              notice: "Don't make 5 sequential database calls from an Edge Worker—cross-region DB RTT defeats the edge benefit!",
              code: `export default {
  async fetch(req) {
    const country = req.headers.get("x-geo-country");
    const origin = country === "DE" ? "eu-central.pulsehealth.io" : "us-east.pulsehealth.io";
    return fetch(\`https://\${origin}\${new URL(req.url).pathname}\`, req);
  }
};`,
              activeLines: [3, 4, 5],
              packet: "Edge Geo-Route",
              telemetry: [
                tm("Worker CPU", "1.1 ms", "ok"),
                tm("Residency", "EU Enforced", "ok"),
                tm("Cold Start", "0 ms (V8)", "ok"),
              ],
              stages: [
                st("req", "Berlin User", "GET /records", "done"),
                st("wrk", "Edge Worker", "Geo = DE (1ms)", "active", "V8 Isolate"),
                st("eu", "EU-Central", "GDPR Compliant", "done"),
              ],
              inspect: [
                kv("geo_country", "DE", true),
                kv("origin_routed", "eu-central"),
                kv("isolate_ms", "1.1 ms"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Caching Authenticated Responses at the Edge",
              explanation:
                "If a misconfigured CDN caches `/api/profile` without respecting `Cache-Control: private, no-store` or `Vary: Cookie`, User B could receive User A's private FinPay account page!",
              keyIdea: "Always send `Cache-Control: private, no-store` on personalized or authenticated endpoints.",
              whatChanged: [
                "Added `private, no-store` middleware on all `/api/account/*` routes",
                "CDN configured to bypass cache whenever `Authorization` header exists",
              ],
              notice: "Audit CDN cache keys carefully: query strings like `?utm_source=` can also fragment cache hit rates.",
              code: `# Mandatory header for every authenticated API response
Cache-Control: private, no-store
Vary: Authorization, Cookie`,
              activeLines: [2, 3],
              packet: "Private No-Store",
              telemetry: [
                tm("Data Leak", "0%", "ok"),
                tm("Private Guard", "Enforced", "ok"),
                tm("Cache Key", "Clean", "ok"),
              ],
              stages: [
                st("bad", "Cached /me", "Leaks User A!", "error", "Critical Bug"),
                st("hdr", "no-store Hdr", "Bypass Edge", "active", "Private"),
                st("ok", "Origin Auth", "User-Specific", "done"),
              ],
              inspect: [
                kv("cache_control", "private, no-store", true),
                kv("edge_cached", "Never"),
                kv("security_audit", "Pass"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Identity, Resilience & FinOps",
      lessons: [
        makeCloudLesson(
          "cl-09-cloud-iam-least-privilege",
          3,
          "Cloud IAM & Least Privilege",
          "yaml",
          `def evaluate_iam(policy, action, resource):
    if any(r["effect"] == "Deny" and action in r["actions"] for r in policy):
        return "EXPLICIT_DENY"
    if any(r["effect"] == "Allow" and action in r["actions"] and resource.startswith(r["prefix"]) for r in policy):
        return "ALLOW"
    return "IMPLICIT_DENY"

policy = [
    {"effect": "Allow", "actions": ["s3:GetObject"], "prefix": "s3://shopfast-invoices/"},
    {"effect": "Deny", "actions": ["s3:DeleteBucket"], "prefix": "s3://"},
]
print("Read invoice:", evaluate_iam(policy, "s3:GetObject", "s3://shopfast-invoices/1.pdf"))
print("Read payroll:", evaluate_iam(policy, "s3:GetObject", "s3://finpay-payroll/1.csv"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Default Deny & Explicit Deny Always Wins",
              explanation:
                "Cloud IAM evaluates every API call with one golden rule: everything starts as Implicit Deny. An Explicit Allow grants access—unless ANY Explicit Deny matches, which ALWAYS wins.",
              keyIdea: "Implicit Deny -> Explicit Allow -> Explicit Deny (highest priority).",
              whatChanged: [
                "ShopFast invoice service granted `s3:GetObject` only on its own bucket",
                "Org-wide SCP Explicit Deny blocks `s3:DeleteBucket` even for admins",
              ],
              notice: "Never use `Action: '*'` and `Resource: '*'` in production service roles!",
              code: `{
  "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject"],
  "Resource": "arn:aws:s3:::shopfast-invoices/*"
}`,
              activeLines: [2, 3, 4],
              packet: "IAM Eval",
              telemetry: [
                tm("Default", "Implicit Deny", "ok"),
                tm("Wildcard *", "0 Policies", "ok"),
                tm("Blast Radius", "1 Bucket", "ok"),
              ],
              stages: [
                st("req", "API Call", "s3:GetObject", "done"),
                st("den", "Explicit Deny", "None Matched", "done"),
                st("alw", "Explicit Allow", "Bucket Match", "active", "ALLOW"),
              ],
              inspect: [
                kv("decision", "ALLOW", true),
                kv("resource", "shopfast-invoices/*"),
                kv("override_rule", "Deny > Allow"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Short-Lived IAM Roles (IRSA / OIDC) Replace Static Keys",
              explanation:
                "Instead of pasting permanent `AKIA...` access keys into `.env` files, Kubernetes Pods and GitHub Actions exchange a short-lived OIDC token for temporary 1-hour cloud credentials automatically.",
              keyIdea: "Zero long-lived static cloud keys means nothing to leak in Git commits.",
              whatChanged: [
                "GitHub Actions exchanges OIDC JWT with STS for 15-min deploy role",
                "Zero static IAM user access keys exist in CI secrets",
              ],
              notice: "Delete or disable static IAM access keys wherever workload identity (IRSA / Workload Identity) is supported.",
              code: `# GitHub Actions OIDC -> Temporary 15m STS Role (No static keys!)
permissions: { id-token: write, contents: read }
steps:
  - uses: aws-actions/configure-aws-credentials@v4
    with: { role-to-assume: arn:aws:iam::111:role/shopfast-ci }`,
              activeLines: [2, 4, 5],
              packet: "OIDC Short-Lived",
              telemetry: [
                tm("Static Keys", "0", "ok"),
                tm("Token TTL", "15 min", "ok"),
                tm("Git Leak Risk", "Eliminated", "ok"),
              ],
              stages: [
                st("ci", "CI Runner", "Signed OIDC JWT", "done"),
                st("sts", "Cloud STS", "Verify & Issue", "active", "15m Token"),
                st("dep", "Prod Deploy", "Scoped Role", "done"),
              ],
              inspect: [
                kv("auth_flow", "OIDC -> STS", true),
                kv("credential_ttl", "15 minutes"),
                kv("static_keys", "0"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Org Guardrails (SCPs) & Permission Boundaries",
              explanation:
                "FinPay separates Dev, Staging, and Prod into distinct cloud accounts under an Organization. Service Control Policies (SCPs) enforce unbreakable guardrails—like blocking regions outside US/EU or disabling CloudTrail.",
              keyIdea: "Account isolation + SCPs prevent a compromised dev account from ever touching production.",
              whatChanged: [
                "SCP denies launching resources outside approved EU/US regions",
                "Dev engineers experiment freely without risking prod blast radius",
              ],
              notice: "Never share one cloud account between Production and Developer sandboxes.",
              code: `{
  "Effect": "Deny",
  "Action": "*",
  "Resource": "*",
  "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["us-east-1", "eu-central-1"] } }
}`,
              activeLines: [2, 5],
              packet: "SCP Guardrail",
              telemetry: [
                tm("Accounts", "Dev/Stg/Prod", "ok"),
                tm("SCP Active", "Org-Wide", "ok"),
                tm("Rogue Region", "Blocked", "ok"),
              ],
              stages: [
                st("dev", "Dev Account", "Isolated Box", "done"),
                st("scp", "Org SCP", "Region & Audit", "active", "Hard Guard"),
                st("prd", "Prod Account", "Zero Cross-Hit", "done"),
              ],
              inspect: [
                kv("guardrail", "Org SCP", true),
                kv("allowed_regions", "us-east-1, eu-central-1"),
                kv("audit_tamper", "Denied"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Privilege Escalation via iam:PassRole & Stale Admins",
              explanation:
                "Giving a developer `iam:PassRole` on `*` plus `ec2:RunInstances` lets them boot a VM with an Admin role and escalate to full account admin! Audit unused permissions every 90 days with Access Analyzer.",
              keyIdea: "Scope `iam:PassRole` to specific role ARNs and generate least-privilege policies from real audit logs.",
              whatChanged: [
                "Access Analyzer trimmed 42 unused actions from `shopfast-worker` role",
                "`iam:PassRole` restricted strictly to `role/shopfast-task-*`",
              ],
              notice: "Enable MFA on every human console login and lock the root account hardware key in a safe.",
              code: `# Restrict PassRole strictly to intended workload roles
"Action": "iam:PassRole",
"Resource": "arn:aws:iam::111:role/shopfast-task-*"`,
              activeLines: [2, 3],
              packet: "Escalation Guard",
              telemetry: [
                tm("Unused Perms", "42 Pruned", "ok"),
                tm("PassRole", "Scoped ARN", "ok"),
                tm("Root MFA", "Hardware Key", "ok"),
              ],
              stages: [
                st("bad", "PassRole *", "Admin Escalate!", "error", "Risk"),
                st("ana", "Access Audit", "Trim 42 Perms", "active", "Least Priv"),
                st("ok", "Scoped Role", "Exact Actions", "done"),
              ],
              inspect: [
                kv("pass_role_scope", "shopfast-task-*", true),
                kv("pruned_actions", "42"),
                kv("human_mfa", "Required"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-10-secrets-vault-key-rotation",
          3,
          "Secrets Vault & Automatic Key Rotation",
          "python",
          `versions = {"v1": "pw_old_881", "v2": "pw_new_994"}
active = "v2"
def verify_db_login(pw):
    # Dual-version grace window allows zero-downtime rotation!
    return pw in (versions["v1"], versions["v2"])

print("Active v2 login:", verify_db_login("pw_new_994"))
print("In-flight v1 login:", verify_db_login("pw_old_881"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Secrets Never Belong in Git, Images, or Plain Env Vars",
              explanation:
                "Hardcoding FinPay's database password in `application.yml` or baking it into a Docker image layer leaks it to every CI log, developer laptop, and container registry viewer forever.",
              keyIdea: "Fetch secrets at runtime from a dedicated Secrets Vault encrypted by KMS.",
              whatChanged: [
                "Removed all static DB passwords from repo and Docker layers",
                "App fetches secret from Vault at startup using its IAM Role",
              ],
              notice: "Run secret scanners (`gitleaks` / `trufflehog`) in pre-commit and CI to catch leaks before merge.",
              code: `# Fetch secret at runtime via IAM Role (never in Git!)
secret = secrets_client.get_secret_value(SecretId="prod/finpay/db")
creds = json.loads(secret["SecretString"])`,
              activeLines: [2, 3],
              packet: "Runtime Vault",
              telemetry: [
                tm("Secrets in Git", "0", "ok"),
                tm("Encrypted", "KMS AES-256", "ok"),
                tm("Audit Log", "Every Read", "ok"),
              ],
              stages: [
                st("app", "FinPay Pod", "IAM Role Auth", "done"),
                st("vlt", "Secrets Vault", "KMS Decrypt", "active", "Audited"),
                st("db", "Postgres DB", "Secure Login", "done"),
              ],
              inspect: [
                kv("secret_id", "prod/finpay/db", true),
                kv("git_exposure", "Zero"),
                kv("encryption", "KMS Envelope"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Envelope Encryption With KMS (CMK + Data Keys)",
              explanation:
                "Instead of sending gigabytes of PulseHealth patient files to KMS, KMS generates a unique Data Encryption Key (DEK), encrypts the file locally with AES-256-GCM, and stores the KMS-wrapped DEK alongside the ciphertext.",
              keyIdea: "Envelope encryption combines local AES speed with centralized KMS hardware key control.",
              whatChanged: [
                "KMS generates plaintext DEK + encrypted DEK ciphertext",
                "App encrypts 200 MB file locally and wipes plaintext DEK from RAM",
              ],
              notice: "Cloud HSM-backed KMS keys never leave the hardware security module unencrypted.",
              code: `dek_plain, dek_encrypted = kms.generate_data_key(KeyId="alias/pulse-cmk")
ciphertext = aes_gcm_encrypt(dek_plain, patient_record)
store(ciphertext=ciphertext, wrapped_key=dek_encrypted)
del dek_plain # Zeroize plaintext key from memory immediately`,
              activeLines: [1, 2, 4],
              packet: "Envelope KMS",
              telemetry: [
                tm("Cipher", "AES-256-GCM", "ok"),
                tm("Root Key", "HSM Locked", "ok"),
                tm("Throughput", "GB/s Local", "ok"),
              ],
              stages: [
                st("kms", "Cloud KMS", "Mint Data Key", "done"),
                st("aes", "Local AES-GCM", "Encrypt Fast", "active", "Envelope"),
                st("st", "Object Store", "Data + Wrapped", "done"),
              ],
              inspect: [
                kv("cmk", "alias/pulse-cmk", true),
                kv("dek_in_ram", "Wiped"),
                kv("cipher", "AES-256-GCM"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Zero-Downtime Dual-Secret Rotation Every 30 Days",
              explanation:
                "Rotating a DB password naively breaks all running ShopFast containers at once! Dual-user rotation creates a new credential (`v2`), updates Vault, lets apps roll over gracefully, and only then retires `v1`.",
              keyIdea: "Maintain two valid credentials during rotation so zero in-flight requests fail.",
              whatChanged: [
                "Rotation Lambda creates `v2` password and tests DB login",
                "Apps refresh cache to `v2`; `v1` revoked after grace window",
              ],
              notice: "Automated 30-day rotation turns leaked credential windows from 'forever' into days.",
              code: `# 4-step zero-downtime rotation:
# 1. createSecret (v2)   2. setSecret on DB
# 3. testSecret (v2 OK)  4. finishSecret (promote v2, retire v1)`,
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
                kv("strategy", "Alternating Users"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Calling Secrets Manager on Every HTTP Request",
              explanation:
                "Fetching a secret from Vault inside every incoming API request adds 40ms latency, hits Vault API rate limits, and explodes API call charges. Cache secrets in memory with a 5-minute TTL and refresh on auth error!",
              keyIdea: "Cache secrets in process RAM with short TTL + automatic refresh on 401/auth failure.",
              whatChanged: [
                "Added in-memory 5m secret cache with auth-failure fallback reload",
                "Vault API calls drop from 50M/day to 8,000/day",
              ],
              notice: "Never log exception strings that accidentally print full database connection URIs with passwords.",
              code: `# Cache secret in RAM; reload automatically if DB rejects rotated pw
@ttl_cache(seconds=300)
def get_db_password():
    return secrets_client.get_secret_value("prod/finpay/db")`,
              activeLines: [2, 3, 4],
              packet: "Cached Secret",
              telemetry: [
                tm("Vault Calls", "-99.9%", "ok"),
                tm("Added Latency", "0 ms", "ok"),
                tm("Auto-Reload", "On Auth Err", "ok"),
              ],
              stages: [
                st("bad", "Per-Req Fetch", "429 Throttled!", "error", "Anti-Pattern"),
                st("ch", "5m RAM Cache", "0ms Lookup", "active", "99.9% Less"),
                st("ok", "Clean Logs", "Redacted URI", "done"),
              ],
              inspect: [
                kv("cache_ttl_s", "300", true),
                kv("api_reduction", "99.9%"),
                kv("log_redaction", "Active"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-11-observability-finops-guardrails",
          3,
          "Cloud Observability & Cost Guardrails",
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
              title: "1. The Three Pillars: Metrics, Logs & Distributed Traces",
              explanation:
                "When ShopFast checkout slows down, Metrics tell you WHAT broke (p99 spiked to 2.4s), Distributed Traces show WHERE (the FinPay fraud microservice took 2.1s), and Structured Logs show WHY (connection pool timeout).",
              keyIdea: "Correlate Metrics, Traces, and JSON Logs with a shared `trace_id` via OpenTelemetry.",
              whatChanged: [
                "OpenTelemetry SDK injects `trace_id` across all 4 microservices",
                "Engineers jump from p99 alert -> slow span -> exact error log in 1 click",
              ],
              notice: "Always emit structured JSON logs—never grep-unfriendly multi-line print statements.",
              code: `{"ts":"2026-05-01T10:12:04Z","level":"ERROR","service":"checkout",
 "trace_id":"9f8a1c2e","span_ms":2140,"msg":"fraud_api_timeout"}`,
              activeLines: [1, 2],
              packet: "OTel Correlation",
              telemetry: [
                tm("MTTR", "45m -> 4m", "ok"),
                tm("Standard", "OpenTelemetry", "ok"),
                tm("Correlated", "trace_id", "ok"),
              ],
              stages: [
                st("met", "Metrics p99", "Alert > 500ms", "done"),
                st("trc", "OTel Trace", "Span 2.1s Fraud", "active", "trace_id"),
                st("log", "JSON Logs", "Pool Timeout", "done"),
              ],
              inspect: [
                kv("trace_id", "9f8a1c2e", true),
                kv("slow_service", "fraud_api"),
                kv("mttr", "4 min"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Mandatory Cost Tags & Unit Economics (FinOps)",
              explanation:
                "A $40,000 cloud bill means nothing until you know which team spent it. StreamOps enforces 4 mandatory IaC tags (`env`, `service`, `owner`, `cost_center`) so every dollar maps to a product feature.",
              keyIdea: "Track unit economics (cost per 1,000 orders), not just raw monthly cloud spend.",
              whatChanged: [
                "CI blocks Terraform PRs missing `service` or `owner` tags",
                "Dashboard shows cost per 1,000 ShopFast orders fell from $0.42 to $0.19",
              ],
              notice: "Untagged resources are the #1 reason FinOps teams cannot hold owners accountable for idle spend.",
              code: `# Terraform default_tags applied to every cloud resource
default_tags {
  tags = {
    env         = "prod"
    service     = "shopfast-checkout"
    owner       = "team-commerce"
    cost_center = "cc-204"
  }
}`,
              activeLines: [3, 4, 5],
              packet: "FinOps Tagging",
              telemetry: [
                tm("Tagged Spend", "99.4%", "ok"),
                tm("Unit Cost", "$0.19 / 1k", "ok"),
                tm("Visibility", "Per Team", "ok"),
              ],
              stages: [
                st("tf", "Terraform CI", "Require 4 Tags", "done"),
                st("bil", "Cost Report", "Group By Team", "active", "99.4% Tagged"),
                st("kpi", "Unit Metric", "$0.19/1k Ord", "done"),
              ],
              inspect: [
                kv("service", "shopfast-checkout", true),
                kv("owner", "team-commerce"),
                kv("unit_cost", "$0.19/1k"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Anomaly Alerts, Right-Sizing & Commitment Discounts",
              explanation:
                "FinOps follows three continuous loops: Inform (budget anomaly alerts at 80%/100% forecast), Optimize (delete idle EBS volumes & right-size oversized VMs), and Commit (Savings Plans for steady 24/7 baseline).",
              keyIdea: "Right-size and clean idle waste FIRST, then lock in 1-year Savings Plans for 35% off baseline.",
              whatChanged: [
                "Automated script deletes 34 unattached EBS disks + idle dev clusters",
                "1-year Compute Savings Plan saves $14,000/month on steady prod",
              ],
              notice: "Shut down non-prod Dev/QA clusters nights and weekends (168h -> 50h/week = 70% instant savings).",
              code: `# Automated FinOps guardrails
budget_alerts: [50%, 80%, 100%_forecasted]
dev_schedule: "stop 20:00 UTC, start 07:00 UTC Mon-Fri"
savings_plan_coverage: 70%_steady_baseline`,
              activeLines: [2, 3, 4],
              packet: "Savings Plan",
              telemetry: [
                tm("Waste Cut", "$4.8k/mo", "ok"),
                tm("Savings Plan", "-35% Base", "ok"),
                tm("Dev Nights", "Auto-Off", "ok"),
              ],
              stages: [
                st("al", "Budget Alert", "Forecast >100%", "done"),
                st("opt", "Right-Size", "Cut Idle Disks", "active", "Clean Waste"),
                st("sp", "Savings Plan", "35% Discount", "done"),
              ],
              inspect: [
                kv("dev_savings", "70% (nights off)", true),
                kv("baseline_plan", "1-Yr Compute SP"),
                kv("forecast_alert", "Active"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: High-Cardinality Metrics & Debug Log Floods",
              explanation:
                "Putting `user_id` as a Prometheus metric label creates 10 million unique time series, crashing your metrics cluster and generating a $25,000 observability bill! Keep labels low-cardinality (`status`, `region`, `route`).",
              keyIdea: "Never put unbounded IDs (`user_id`, `order_id`) in metric labels—put them in traces and logs.",
              whatChanged: [
                "Removed `user_id` label from HTTP latency histogram",
                "Active metric series drop from 4.2M to 1,200; bill drops 85%",
              ],
              notice: "Use tail-based trace sampling (keep 100% of errors & slow traces, sample 5% of fast 200 OKs).",
              code: `# BAD: user_id label creates millions of metric series!
# http_duration.labels(route="/pay", user_id=uid).observe(ms)
# GOOD: low-cardinality labels only
http_duration.labels(route="/pay", status="200").observe(ms)`,
              activeLines: [4],
              packet: "Cardinality Guard",
              telemetry: [
                tm("Time Series", "4.2M -> 1.2k", "ok"),
                tm("Obs Bill", "-85%", "ok"),
                tm("Sampling", "Tail-Based", "ok"),
              ],
              stages: [
                st("bad", "user_id Label", "4.2M Series!", "error", "Bill Spike"),
                st("fix", "Low-Card Tags", "route + status", "active", "1.2k Series"),
                st("ok", "Tail Sample", "100% Errors", "done"),
              ],
              inspect: [
                kv("allowed_labels", "route, status", true),
                kv("banned_labels", "user_id, tx_id"),
                kv("obs_savings", "85%"),
              ],
            },
          ]
        ),
        makeCloudLesson(
          "cl-12-multi-region-failover-dr",
          3,
          "Multi-Region Failover & Disaster Recovery",
          "yaml",
          `strategies = [
    ("Backup & Restore", "4 hours", "24 hours", "$"),
    ("Pilot Light", "15 min", "5 min", "$$"),
    ("Warm Standby", "2 min", "1 min", "$$$"),
    ("Active-Active", "< 10 sec", "< 5 sec", "$$$$"),
]
for name, rto, rpo, cost in strategies:
    print(f"{name:18s} | RTO={rto:8s} | RPO={rpo:8s} | Cost={cost}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. RPO (Data Loss) vs RTO (Downtime) Drive DR Design",
              explanation:
                "Before spending millions on Multi-Region, define two numbers with the business: RPO (maximum acceptable data loss, e.g., 1 minute) and RTO (maximum acceptable downtime, e.g., 5 minutes).",
              keyIdea: "RPO measures 'how much data can we lose?'; RTO measures 'how fast must we be back online?'",
              whatChanged: [
                "FinPay core ledger sets strict RPO < 5s, RTO < 2m",
                "Internal analytics warehouse accepts RPO 4h, RTO 8h (cheap backups)",
              ],
              notice: "Never over-engineer Active-Active for an internal tool where simple Backup & Restore meets the SLA!",
              code: `# Tiered DR targets across RoleLoop workloads
finpay_ledger:     { rpo: "5 sec",  rto: "2 min",  mode: "warm_standby" }
shopfast_catalog:  { rpo: "10 sec", rto: "10 sec", mode: "active_active" }
internal_bi:       { rpo: "6 hr",   rto: "4 hr",   mode: "backup_restore" }`,
              activeLines: [2, 3, 4],
              packet: "RPO / RTO Tier",
              telemetry: [
                tm("RPO", "Max Data Loss", "ok"),
                tm("RTO", "Max Downtime", "ok"),
                tm("Tiering", "Cost-Aligned", "ok"),
              ],
              stages: [
                st("bkp", "Backup/Rest", "Hours · $", "done"),
                st("plt", "Pilot Light", "15m · $$", "done"),
                st("wrm", "Warm Standby", "2m · $$$", "active", "FinPay Pick"),
                st("act", "Active-Active", "Secs · $$$$", "idle"),
              ],
              inspect: [
                kv("rpo_meaning", "Max Data Loss", true),
                kv("rto_meaning", "Max Downtime", true),
                kv("finpay_tier", "Warm Standby"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Pilot Light & Warm Standby Cross-Region Replication",
              explanation:
                "In Warm Standby, FinPay keeps a scaled-down copy of the app running in `us-west-2` receiving continuous async Postgres WAL replication from `us-east-1`. On regional outage, DNS health checks shift traffic and autoscale West in ~2 minutes.",
              keyIdea: "Keep data replicating continuously cross-region so failover only needs compute scale-up + DNS cutover.",
              whatChanged: [
                "Primary `us-east-1` fails health check across 3 global probes",
                "West standby promotes to primary writer and scales from 2 -> 20 Pods",
              ],
              notice: "Use short DNS TTLs (30–60s) or Global Accelerator anycast IPs so clients don't cache dead IPs.",
              code: `# Route53 / Global DNS failover policy
primary_region: us-east-1  # Health check every 10s
secondary_region: us-west-2 # Async DB replica -> promote on failover
dns_ttl_seconds: 30`,
              activeLines: [2, 3, 4],
              packet: "Region Failover",
              telemetry: [
                tm("Failover RTO", "1m 48s", "ok"),
                tm("Replica Lag", "0.8 sec", "ok"),
                tm("DNS TTL", "30 sec", "ok"),
              ],
              stages: [
                st("e1", "us-east-1", "Outage Detected", "error", "Unhealthy"),
                st("dns", "Global DNS", "Flip to West", "active", "30s TTL"),
                st("w2", "us-west-2", "Promote & Scale", "done", "Live 1m48s"),
              ],
              inspect: [
                kv("active_region", "us-west-2", true),
                kv("replica_lag", "0.8s"),
                kv("rto_actual", "108s"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Active-Active Multi-Region & Conflict Handling",
              explanation:
                "For global ShopFast product reads and sessions, Active-Active serves live traffic in both US and EU simultaneously. Writes use regional home shards or CRDTs / last-write-wins so regions never fight over the same lock.",
              keyIdea: "Active-Active gives near-zero RTO, but requires careful conflict resolution for concurrent writes.",
              whatChanged: [
                "US and EU regions both serve 50% of live traffic continuously",
                "EU outage shifts 100% of traffic to US with zero cold boot",
              ],
              notice: "Avoid synchronous cross-ocean 2PC commits on hot paths—150ms light-speed RTT destroys API latency.",
              code: `# Active-Active Global Table replication
regions: [us-east-1, eu-central-1]
write_routing: user_home_region # Prevents split-brain conflicts
failover_rto: "< 10 seconds"`,
              activeLines: [2, 3, 4],
              packet: "Active-Active",
              telemetry: [
                tm("RTO", "< 10 sec", "ok"),
                tm("Split-Brain", "Prevented", "ok"),
                tm("Headroom", "2x Capacity", "ok"),
              ],
              stages: [
                st("glb", "Anycast LB", "Geo Split 50/50", "done"),
                st("us", "US-East Live", "Serving + Sync", "active", "Active"),
                st("eu", "EU-Cent Live", "Serving + Sync", "active", "Active"),
              ],
              inspect: [
                kv("topology", "Active-Active", true),
                kv("conflict_rule", "Home Region"),
                kv("rto", "< 10s"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Untested DR Plans & Control-Plane Dependency",
              explanation:
                "An untested DR plan is just wishful thinking: during a real `us-east-1` outage, you may discover your failover script depends on a CI runner or IAM control plane hosted INSIDE `us-east-1`!",
              keyIdea: "Run quarterly GameDay failover drills and keep failover triggers independent of the failing region.",
              whatChanged: [
                "Quarterly GameDay verified full failover to `us-west-2` in 2m 10s",
                "Failover runbook uses data-plane health checks, not `us-east-1` APIs",
              ],
              notice: "Always verify that your secondary region has sufficient cloud service quotas (vCPU, EIPs) BEFORE disaster strikes!",
              code: `# Quarterly DR GameDay checklist:
# 1. Verify secondary region vCPU & DB quotas
# 2. Trigger failover without touching primary region APIs
# 3. Measure actual RTO/RPO and update runbook`,
              activeLines: [2, 3, 4],
              packet: "GameDay Drill",
              telemetry: [
                tm("Last Drill", "Pass (2m10s)", "ok"),
                tm("West Quotas", "Verified", "ok"),
                tm("Control Dep", "Decoupled", "ok"),
              ],
              stages: [
                st("bad", "Untested Plan", "Fails in Outage", "error", "Hidden Bug"),
                st("gd", "GameDay Drill", "Real Failover", "active", "Quarterly"),
                st("ok", "Verified DR", "2m10s Proven", "done"),
              ],
              inspect: [
                kv("drill_cadence", "Quarterly", true),
                kv("quota_checked", "True"),
                kv("proven_rto", "130s"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
