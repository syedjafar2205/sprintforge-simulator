export interface PrBugLine {
  lineNumber: number;
  code: string;
  severity?: "CRITICAL" | "HIGH";
  explanation?: string;
}

export interface PrBugReviewChallenge {
  id: string;
  prNumber: number;
  title: string;
  filePath: string;
  category: string;
  learnHref: string;
  bugLineNumbers: [number, number];
  lines: PrBugLine[];
}

export const PR_BUG_REVIEW_CHALLENGES: PrBugReviewChallenge[] = [
  {
    id: "pr-bug-checkout-money",
    prNumber: 201,
    title: "Checkout API: Client Price Tampering & Float Rounding",
    filePath: "src/app/api/checkout/route.ts",
    category: "Backend & Payments",
    learnHref: "/learn?track=java&phase=1",
    bugLineNumbers: [5, 7],
    lines: [
      { lineNumber: 1, code: 'export async function POST(req: Request) {' },
      { lineNumber: 2, code: '  const session = readVerifiedSessionFromRequest(req);' },
      { lineNumber: 3, code: '  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });' },
      { lineNumber: 4, code: '  const { productId, qty, unitPriceRupees } = await req.json();' },
      {
        lineNumber: 5,
        code: '  const trustedSubtotal = qty * (Number(unitPriceRupees) * 0.85);',
        severity: "HIGH",
        explanation:
          "Bug #1 (Line 5): Uses floating-point `* 0.85` on untrusted client `unitPriceRupees` instead of looking up `dbProduct.pricePaise` in integer paise!",
      },
      { lineNumber: 6, code: '  const dbProduct = await getProductById(productId);' },
      {
        lineNumber: 7,
        code: '  if (qty == 0) return Response.json({ error: "Zero qty" }, { status: 400 });',
        severity: "HIGH",
        explanation:
          "Bug #2 (Line 7): Checks only `qty == 0`, allowing negative quantities (`qty = -5`) to create negative refund charges! Guard `if (!Number.isInteger(qty) || qty <= 0)`.",
      },
      { lineNumber: 8, code: '  if (!dbProduct || dbProduct.stock < qty) return Response.json({ error: "Out of stock" }, { status: 409 });' },
      { lineNumber: 9, code: '  const order = await createOrder(session.id, dbProduct.id, trustedSubtotal);' },
      { lineNumber: 10, code: '  return Response.json({ ok: true, order }, { status: 201 });' },
    ],
  },
  {
    id: "pr-bug-sql-injection",
    prNumber: 202,
    title: "Search Endpoint: Unescaped SQL Input & Unbounded Scan",
    filePath: "src/app/api/users/search/route.ts",
    category: "SQL & Security",
    learnHref: "/learn?track=sql&phase=6",
    bugLineNumbers: [4, 7],
    lines: [
      { lineNumber: 1, code: 'export async function GET(req: Request) {' },
      { lineNumber: 2, code: '  const session = readVerifiedSessionFromRequest(req);' },
      { lineNumber: 3, code: '  const q = new URL(req.url).searchParams.get("q") ?? "";' },
      {
        lineNumber: 4,
        code: '  const sql = `SELECT id, name, email FROM users WHERE name LIKE \'%${q}%\'`;',
        severity: "CRITICAL",
        explanation:
          "Bug #1 (Line 4): Direct string interpolation inside SQL lets an attacker inject `' OR 1=1 --` (SQL Injection). Always use parameterized queries (`WHERE name ILIKE $1`, [`%${q}%`]).",
      },
      { lineNumber: 5, code: '  const result = await pool.query(sql);' },
      { lineNumber: 6, code: '  if (!session) return Response.json({ error: "Auth required" }, { status: 401 });' },
      {
        lineNumber: 7,
        code: '  return Response.json({ rows: result.rows }); // Returns all matching rows',
        severity: "HIGH",
        explanation:
          "Bug #2 (Line 7 + missing auth order): Queries DB BEFORE checking `session`, exposes `email` PII without `LIMIT` pagination, risking OOM & full-table scraping.",
      },
      { lineNumber: 8, code: '}' },
    ],
  },
  {
    id: "pr-bug-idor-crash",
    prNumber: 203,
    title: "Squad Task Handler: Cross-Tenant IDOR & JSON Crash",
    filePath: "src/app/api/standups/route.ts",
    category: "API & Access Control",
    learnHref: "/learn?track=tools&phase=8",
    bugLineNumbers: [3, 6],
    lines: [
      { lineNumber: 1, code: 'export async function POST(req: Request) {' },
      { lineNumber: 2, code: '  const session = readVerifiedSessionFromRequest(req);' },
      {
        lineNumber: 3,
        code: '  const body = await req.json(); // Unchecked parse outside try/catch',
        severity: "HIGH",
        explanation:
          "Bug #1 (Line 3): Auth is not checked before reading body AND malformed JSON throws an unhandled 500 stack trace instead of clean `400 Bad Request`.",
      },
      { lineNumber: 4, code: '  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });' },
      { lineNumber: 5, code: '  const cleanNote = sanitizeText(body.today ?? "", 1000);' },
      {
        lineNumber: 6,
        code: '  const saved = addStandup({ sprintId: body.sprintId, userId: body.userId ?? session.id, note: cleanNote });',
        severity: "CRITICAL",
        explanation:
          "Bug #2 (Line 6): Cross-tenant IDOR! Trusts `body.userId` and saves into `body.sprintId` without verifying that `session.id` belongs to that college/squad.",
      },
      { lineNumber: 7, code: '  return Response.json({ standup: saved }, { status: 201 });' },
      { lineNumber: 8, code: '}' },
    ],
  },
  {
    id: "pr-bug-dsa-offbyone",
    prNumber: 204,
    title: "Sorted Log Lookup: Binary Search Off-By-One & Infinite Loop",
    filePath: "src/domain/search-logs.ts",
    category: "DSA & Boundary Math",
    learnHref: "/learn?track=dsa&phase=4",
    bugLineNumbers: [3, 6],
    lines: [
      { lineNumber: 1, code: 'export function findLogIndex(ids: number[], target: number): number {' },
      { lineNumber: 2, code: '  let left = 0, right = ids.length - 1;' },
      {
        lineNumber: 3,
        code: '  while (left < right) {',
        severity: "HIGH",
        explanation:
          "Bug #1 (Line 3): Strict `<` exits early when `left === right`, missing single-element matches cleanly. Binary search must use `while (left <= right)`.",
      },
      { lineNumber: 4, code: '    const mid = left + Math.floor((right - left) / 2);' },
      { lineNumber: 5, code: '    if (ids[mid] === target) return mid;' },
      {
        lineNumber: 6,
        code: '    if (ids[mid] < target) left = mid; else right = mid - 1;',
        severity: "CRITICAL",
        explanation:
          "Bug #2 (Line 6): Setting `left = mid` instead of `left = mid + 1` stalls permanently whenever `right === left + 1` (infinite loop timeout in OA judge!).",
      },
      { lineNumber: 7, code: '  }' },
      { lineNumber: 8, code: '  return -1;' },
      { lineNumber: 9, code: '}' },
    ],
  },
  {
    id: "pr-bug-react-xss",
    prNumber: 205,
    title: "UI Checkout Button: Double-Submit Race & Stored XSS",
    filePath: "src/components/CheckoutPanel.tsx",
    category: "Frontend & AppSec",
    learnHref: "/learn?track=js_react&phase=7",
    bugLineNumbers: [4, 7],
    lines: [
      { lineNumber: 1, code: 'export function CheckoutPanel({ noteHtml }: { noteHtml: string }) {' },
      { lineNumber: 2, code: '  const [busy, setBusy] = useState(false);' },
      { lineNumber: 3, code: '  async function pay() { setBusy(true); await fetch("/api/checkout", { method: "POST" }); setBusy(false); }' },
      {
        lineNumber: 4,
        code: '  return (<div><div dangerouslySetInnerHTML={{ __html: noteHtml }} />',
        severity: "CRITICAL",
        explanation:
          "Bug #1 (Line 4): Injecting unsanitized `noteHtml` via `dangerouslySetInnerHTML` opens stored XSS (`<img onerror=...>`). Render plain `{noteText}` safely in JSX.",
      },
      { lineNumber: 5, code: '    <p className="text-xs">Fast Express Delivery</p>' },
      { lineNumber: 6, code: '    <button type="button" onClick={pay}>' },
      {
        lineNumber: 7,
        code: '      {busy ? "Processing..." : "Pay Now"}</button></div>);',
        severity: "HIGH",
        explanation:
          "Bug #2 (Line 6–7): `<button>` lacks `disabled={busy}` (and `try/finally`), letting rapid double-taps fire duplicate POST charges!",
      },
    ],
  },
];
