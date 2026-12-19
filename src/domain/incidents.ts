import type { RoleId } from "./types";

export interface RealTimeCompanyEvent {
  id: string;
  kind: "slack_ping" | "bug_ticket" | "prod_incident" | "architecture_review";
  severity: "INFO" | "P1_BUG" | "P0_PROD";
  sender: string;
  title: string;
  message: string;
  artifactSnippet: string;
}

const ROLE_INCIDENT_BANK: Record<
  RoleId,
  Array<Omit<RealTimeCompanyEvent, "id">>
> = {
  ba: [
    {
      kind: "slack_ping",
      severity: "INFO",
      sender: "Client Stakeholder (RetailCorp)",
      title: "Urgent Scope Clarification: GST & Discount Order",
      message:
        "We noticed invoices apply coupon discount AFTER 18% GST instead of BEFORE GST. Update the business rule before Sprint Demo.",
      artifactSnippet:
        "Rule Conflict: Total = (Subtotal - Discount) * 1.18  vs  (Subtotal * 1.18) - Discount",
    },
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "PO Ananya",
      title: "Ambiguous Refund Policy for Partial Cancellations",
      message:
        "Support team got 14 escalations because BRD didn't specify whether shipping fee is refunded on partial item cancellation.",
      artifactSnippet: "Escalation #402: Order #8812 · Refund mismatch ₹149",
    },
  ],
  po: [
    {
      kind: "slack_ping",
      severity: "INFO",
      sender: "VP Product",
      title: "Flash Sale Readiness — Cut Scope or Slip?",
      message:
        "Traffic will 10x on Friday. Which P1 story can move to Sprint +1 so P0 Checkout ships bug-free?",
      artifactSnippet: "Capacity: 32 story points | Committed: 38 story points",
    },
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "Manual QA Kavya",
      title: "Missing Acceptance Criteria for Expired Session",
      message:
        "User cart disappears silently when JWT expires mid-checkout. Define expected recovery UX.",
      artifactSnippet: "401 Unauthorized on POST /api/checkout -> Cart wiped",
    },
  ],
  ui_ux: [
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "Accessibility Audit",
      title: "Button Contrast & Mobile 360px Overflow",
      message:
        "Primary CTA text fails WCAG AA contrast (2.9:1) and coupon input overflows on 360px Android screens.",
      artifactSnippet: "Viewport 360x800: horizontal scrollWidth = 412px",
    },
  ],
  designer: [
    {
      kind: "architecture_review",
      severity: "P1_BUG",
      sender: "Principal Architect",
      title: "Race Condition in Concurrent Inventory Deduction",
      message:
        "Two users buying the last 1 item simultaneously both get 200 OK. Update API contract with idempotency + 409 Conflict.",
      artifactSnippet: "POST /api/orders -> Missing Idempotency-Key header",
    },
  ],
  scrum_master: [
    {
      kind: "slack_ping",
      severity: "P1_BUG",
      sender: "Daily Standup Bot",
      title: "Blocker Alert: Frontend Blocked 24h on API Schema",
      message:
        "Frontend Dev cannot integrate cart drawer because Backend PR is stuck in review. Coordinate unblock.",
      artifactSnippet: "Blocker Age: 26h | Impacted: 2 Frontend + 1 Auto QA",
    },
  ],
  frontend: [
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "QA Bug #109",
      title: "Double-Click on 'Pay Now' Fires Two API Calls",
      message:
        "On slow 3G, users tap 'Pay Now' twice and trigger duplicate order requests. Add disabled loading state.",
      artifactSnippet:
        "Network Log:\nPOST /api/pay 200 OK (1204ms)\nPOST /api/pay 200 OK (1210ms)",
    },
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "Bug Monitor Frontend Alert",
      title: "TypeError: Cannot read properties of undefined (reading 'price')",
      message:
        "Production crash on ProductCard when API returns an item with missing variant price.",
      artifactSnippet: "TypeError at ProductCard.tsx:42 -> crashes whole catalog page",
    },
  ],
  backend: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "On-Call Alert Monitor",
      title: "POST /api/checkout Returning 500 on Empty Coupon",
      message:
        "12% of checkout requests are failing with 500 Internal Server Error when couponCode is missing (undefined) or null.",
      artifactSnippet:
        "TypeError: Cannot read properties of undefined (reading 'toUpperCase') at checkout.ts:28\nHTTP 500 (expected 400 Bad Request)",
    },
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "Security & QA",
      title: "Floating-Point Rounding Drift in Discount Math",
      message:
        "19.99 * 0.15 produces 2.9984999999999995 (IEEE-754 float drift), causing payment gateway signature mismatch.",
      artifactSnippet: "Exact: 299.85 paise | Rounded policy (Math.round): 300 paise -> use integer paise & explicit rounding rule",
    },
  ],
  data_eng: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "DB Slow Query Monitor",
      title: "Full Table Scan on orders (4.8s Latency)",
      message:
        "GET /api/orders?userId=... is scanning 1.2M rows without an index, causing API timeouts.",
      artifactSnippet: "Seq Scan on orders (cost=0.00..48210.00 rows=1200000) 4812ms",
    },
  ],
  security: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "AppSec Scanner",
      title: "IDOR Vulnerability: Any User Can Read Other Users' Invoices",
      message:
        "GET /api/invoices/1042 does not verify req.user.id === invoice.ownerId.",
      artifactSnippet: "GET /api/invoices/1042 (Auth: user_99) -> 200 OK { pii: '...' }",
    },
  ],
  manual_qa: [
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "Customer Support",
      title: "Coupon Works After Midnight Expiry in IST (00:30 AM IST)",
      message:
        "Between 00:00 and 05:29 AM IST, users can still apply yesterday's expired coupon because the server compares UTC dates (still the previous day in UTC).",
      artifactSnippet: "Client IST: 00:30 (Day 2, expired) | Server UTC: 19:00 (Day 1) -> Coupon accepted!",
    },
  ],
  auto_qa: [
    {
      kind: "bug_ticket",
      severity: "P1_BUG",
      sender: "CI Pipeline",
      title: "Flaky Playwright Test Failing on Slow Network",
      message:
        "checkout.spec.ts fails intermittently because it asserts before API response settles.",
      artifactSnippet: "TimeoutError: locator('.toast-success') not visible after 5000ms",
    },
  ],
  test_lead: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "Release Gate",
      title: "P0 Regression Escaped to Staging",
      message:
        "Guest checkout breaks when cart has >10 items. Decide Go/No-Go and assign regression fix.",
      artifactSnippet: "Open P0 Bugs: 1 | Regression Pass Rate: 91% (Target: 100%)",
    },
  ],
  devops: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "GitHub Actions / Prod",
      title: "Deployment Failed: Missing ENV Secret & Healthcheck 503",
      message:
        "Staging container exits on startup (exit code 1) because WEBHOOK_SECRET is undefined. Trigger rollback & fix pipeline.",
      artifactSnippet: "ConfigError: Missing required env WEBHOOK_SECRET (exit code 1) | GET /api/health -> 503 Service Unavailable",
    },
  ],
  prod_ops: [
    {
      kind: "prod_incident",
      severity: "P0_PROD",
      sender: "Live Telemetry (Bug Monitor)",
      title: "5xx Spike (18% Error Rate) After Release v2.4.1",
      message:
        "Checkout latency jumped from 180ms to 4,200ms after deploy. Triage logs, mitigate, and file post-mortem.",
      artifactSnippet: "HTTP 502/504: 342 errors in last 5 mins | DB Connections: 100/100",
    },
  ],
};

/**
 * Returns a deterministic real-time company incident, bug, or squad chat ping
 * for the student's current project, sprint, role, and working day.
 */
export function getDailyCompanyEvent(
  projectNumber: number,
  sprintNumber: number,
  roleId: RoleId,
  workingDay: number
): RealTimeCompanyEvent {
  const bank = ROLE_INCIDENT_BANK[roleId];
  const idx = (projectNumber + sprintNumber + workingDay) % bank.length;
  const item = bank[idx];
  return {
    ...item,
    id: `evt-p${projectNumber}-s${sprintNumber}-d${workingDay}-${roleId}`,
  };
}
