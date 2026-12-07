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

const aStep = (s: AppliedStep): AppliedStep => s;

const BACKEND_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "backend",
  name: "Backend APIs (Java & Python)",
  tagline:
    "Spring Boot & FastAPI request flows, JWT auth boundaries, ORM transactions & caching",
  color: "orange",
  modules: [
    {
      moduleNumber: 1,
      title: "REST Routing & Validation",
      lessons: [
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-01-path-query-routing",
          moduleNumber: 1,
          title: "Path & Query Routing",
          codeLang: "python",
          runnableSnippet: `def route_sprint_tasks(sprint_id: int, status: str = "all", limit: int = 20):
    if sprint_id <= 0:
        return {"status": 400, "error": "sprint_id must be positive"}
    if limit < 1 or limit > 100:
        return {"status": 422, "error": "limit must be between 1 and 100"}
    tasks = [
        {"id": "RL-11", "sprint": sprint_id, "status": "in_progress"},
        {"id": "RL-12", "sprint": sprint_id, "status": "done"},
    ]
    filtered = tasks if status == "all" else [t for t in tasks if t["status"] == status]
    return {"status": 200, "count": len(filtered[:limit]), "items": filtered[:limit]}

print("All:", route_sprint_tasks(3))
print("Done:", route_sprint_tasks(3, status="done"))
print("Bad limit:", route_sprint_tasks(3, limit=500))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Path Identifies the Resource; Query Tunes the View",
              explanation:
                "In FastAPI (`@app.get`) and Spring Boot (`@GetMapping`), path params (`/sprints/{sprint_id}/tasks`) select WHICH resource, while query params (`?status=done&limit=20`) filter and slice the result.",
              notice:
                "Never put verbs like `/getTasks` in URLs—let HTTP GET/POST/PATCH verbs describe the action.",
              code: `@app.get("/sprints/{sprint_id}/tasks")
def list_tasks(
    sprint_id: int,
    status: str = "all",
    limit: int = Query(default=20, le=100),
):
    return repo.find_tasks(sprint_id, status, limit)`,
              activeLines: [1, 3, 4],
              activePacketLabel: "GET /sprints/3/tasks?status=done",
              telemetry: [
                tm("Route Match", "Exact Path", "ok"),
                tm("Path Param", "sprint_id=3", "ok"),
                tm("Query Filter", "status=done", "ok"),
              ],
              stages: [
                st("req", "HTTP GET", "/sprints/3/tasks", "done", "200"),
                st("path", "Path Bind", "sprint_id: int", "active", "3"),
                st("query", "Query Parse", "status & limit", "idle"),
                st("svc", "Repo Query", "Filtered Rows", "idle"),
              ],
              stateInspect: [
                kv("sprint_id", "3 (int)", true),
                kv("status", "\"done\""),
                kv("limit", "20"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Automatic Type Coercion Rejects Non-Numeric Path IDs Early",
              explanation:
                "Declaring `sprint_id: int` (or `@PathVariable Long sprintId` in Spring) automatically converts `'3' -> 3` and rejects `/sprints/abc/tasks` before your SQL repository even runs.",
              notice:
                "Failing at the HTTP router protects your database from garbage query parameters.",
              code: `@app.get("/sprints/{sprint_id}/tasks")
def list_tasks(
    sprint_id: int,
    status: str = "all",
    limit: int = Query(default=20, le=100),
):
    return repo.find_tasks(sprint_id, status, limit)`,
              activeLines: [5, 7],
              activePacketLabel: "Bound Params -> repo.find_tasks()",
              telemetry: [
                tm("Validation", "Passed ✓", "ok"),
                tm("SQL Calls", "1 Query", "ok"),
                tm("Latency", "4 ms", "ok"),
              ],
              stages: [
                st("req", "HTTP GET", "Query Valid", "done"),
                st("path", "Path Bind", "3 -> int ✓", "done"),
                st("query", "Query Parse", "limit=20 <= 100", "done"),
                st("svc", "Repo Query", "Returns 12 items", "active", "4ms"),
              ],
              stateInspect: [
                kv("query_args", "{status:'done', limit:20}", true),
                kv("db_called", "true"),
                kv("http_status", "200 OK"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Route Order Shadows Static Paths!",
              explanation:
                "Declaring `/sprints/{sprint_id}` ABOVE `/sprints/active` causes `'active'` to match `{sprint_id}` and fail int parsing with HTTP 422! Always register static routes before parameterized ones.",
              notice:
                "Also enforce `le=100` on `limit` so `?limit=999999` cannot OOM your API server.",
              code: `# BAD: {sprint_id} catches "/sprints/active" first!
@app.get("/sprints/active")
def get_active_sprint(): ...

@app.get("/sprints/{sprint_id}")
def get_sprint_by_id(sprint_id: int): ...`,
              activeLines: [2, 5],
              activePacketLabel: "Static Route Precedes Param Route",
              telemetry: [
                tm("Route Order", "Static First", "ok"),
                tm("Max Limit", "100 Guarded", "ok"),
                tm("Shadow Risk", "0%", "ok"),
              ],
              stages: [
                st("req", "GET", "/sprints/active", "done"),
                st("static", "/sprints/active", "Matched #1 ✓", "done"),
                st("param", "/{sprint_id}", "Skipped Safely", "idle"),
                st("res", "Response", "200 Active Sprint", "done", "OK"),
              ],
              stateInspect: [
                kv("matched_route", "\"/sprints/active\"", true),
                kv("collision_avoided", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-02-dto-schema-validation",
          moduleNumber: 1,
          title: "DTO & Schema Validation",
          codeLang: "python",
          runnableSnippet: `import re

def validate_story_dto(payload: dict):
    errors = []
    title = str(payload.get("title", "")).strip()
    points = payload.get("points")
    repo_url = str(payload.get("repo_url", ""))
    if len(title) < 4:
        errors.append("title must be >= 4 chars")
    if not isinstance(points, int) or points not in (1, 2, 3, 5, 8):
        errors.append("points must be Fibonacci (1,2,3,5,8)")
    if not re.match(r"^https://github\\.com/[\\w-]+/[\\w.-]+$", repo_url):
        errors.append("repo_url must be a valid https://github.com/org/repo URL")
    if errors:
        return {"status": 422, "errors": errors}
    return {"status": 201, "dto": {"title": title, "points": points, "repo_url": repo_url}}

print("Valid:", validate_story_dto({"title": "Fix JWT guard", "points": 3, "repo_url": "https://github.com/roleloop/api"}))
print("Invalid:", validate_story_dto({"title": "Hi", "points": 7, "repo_url": "http://evil.local"}))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Only Allow Specific Safe Fields When Reading User Forms",
              explanation:
                "Never save raw JSON straight into your database! Write a checklist schema (a DTO or Pydantic model) that keeps ONLY expected fields like title and points, and drops anything unexpected. For example, if a user tries sending `{\"role\": \"admin\"}`, it gets blocked automatically.",
              notice:
                "Blocking extra fields stops hackers from sneaking in hidden fields like `isAdmin: true` or `role: 'admin'`.",
              code: `class CreateStoryDTO(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=4, max_length=120)
    points: Literal[1, 2, 3, 5, 8]
    repo_url: HttpUrl`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "JSON Body -> Pydantic Schema Gate",
              telemetry: [
                tm("Extra Fields", "Forbidden", "ok"),
                tm("Mass Assign", "Blocked ✓", "ok"),
                tm("Type Check", "Strict", "ok"),
              ],
              stages: [
                st("json", "Raw JSON", "Untrusted Payload", "done"),
                st("dto", "CreateStoryDTO", "Strip & Validate", "active", "Check"),
                st("svc", "Service Layer", "Typed DTO Only", "idle"),
              ],
              stateInspect: [
                kv("title", "\"Fix JWT guard\" (len=13)"),
                kv("points", "3 (in [1,2,3,5,8])", true),
                kv("extra_fields", "forbid"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "2. Clean and Check Every Value Before Saving",
              explanation:
                "Before writing to the database, clean up stray spaces (`title.strip()`), make sure numbers match allowed rules (only 1, 2, 3, 5, or 8 story points), and check URLs. For example, `\"  Hi \"` fails cleanly with HTTP 422 before ever touching SQL.",
              notice:
                "Keep form checks fast and simple in your DTO—check things like duplicate emails inside the service step.",
              code: `@app.post("/stories", status_code=201)
def create_story(dto: CreateStoryDTO):
    # Handler only runs if DTO is 100% valid
    return story_service.create(dto.title, dto.points)`,
              activeLines: [1, 2, 4],
              activePacketLabel: "Validated DTO -> Service",
              telemetry: [
                tm("DTO Parse", "0.4 ms", "ok"),
                tm("Title Clean", "Trimmed", "ok"),
                tm("HTTP Code", "201 Created", "ok"),
              ],
              stages: [
                st("json", "Raw JSON", "Parsed", "done"),
                st("dto", "CreateStoryDTO", "All Rules Passed ✓", "done"),
                st("svc", "Service Layer", "Persists Story", "active", "201"),
              ],
              stateInspect: [
                kv("dto.title", "\"Fix JWT guard\"", true),
                kv("dto.points", "3"),
                kv("status", "201 Created"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Separate Input DTOs From Output Response DTOs!",
              explanation:
                "Returning your full ORM database entity directly risks leaking `password_hash` or internal audit notes. Always map onto an explicit `StoryResponseDTO` before serializing JSON.",
              notice:
                "Input DTO (`CreateUser`) != DB Model (`User`) != Public Output DTO (`UserPublic`).",
              code: `class UserPublicDTO(BaseModel):
    id: str
    name: str
    role: str
    # password_hash intentionally excluded!`,
              activeLines: [1, 2, 3, 5],
              activePacketLabel: "ORM Entity -> Safe UserPublicDTO",
              telemetry: [
                tm("Leaked Fields", "0", "ok"),
                tm("Output DTO", "UserPublicDTO", "ok"),
                tm("PII Guard", "Clean ✓", "ok"),
              ],
              stages: [
                st("db", "ORM Row", "Has password_hash", "done"),
                st("map", "Response DTO", "Drops Private Cols", "active", "Filter"),
                st("out", "JSON Wire", "Safe Fields Only", "done", "200"),
              ],
              stateInspect: [
                kv("exposed_cols", "['id','name','role']", true),
                kv("password_hash", "REDACTED"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-03-error-payloads",
          moduleNumber: 1,
          title: "Error Payloads (400 vs 422)",
          codeLang: "python",
          runnableSnippet: `def build_api_error(code: str, message: str, status: int, field: str | None = None):
    payload = {
        "error": {
            "code": code,
            "message": message,
            "details": [{"field": field, "issue": message}] if field else [],
        }
    }
    return status, payload

print("Malformed JSON:", build_api_error("INVALID_JSON", "Request body is not valid JSON", 400))
print("Schema Error:", build_api_error("VALIDATION_ERROR", "Story points must be <= 13", 422, "points"))
print("Missing Row:", build_api_error("STORY_NOT_FOUND", "Story RL-999 does not exist", 404))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Pick Precise HTTP Status Codes: 400 vs 422 vs 404 vs 409",
              explanation:
                "Use `400 Bad Request` for unreadable/malformed JSON syntax, `422 Unprocessable Entity` for valid JSON failing field rules, `404` for missing IDs, and `409 Conflict` for duplicate state.",
              notice:
                "Never return `200 OK` with `{ ok: false, error: ... }`—HTTP clients, Postman, and Sentry monitor status codes!",
              code: `class AppError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status = status
        self.code = code
        self.message = message`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Domain Exception -> Typed Error Envelope",
              telemetry: [
                tm("400 Syntax", "Bad JSON", "ok"),
                tm("422 Rules", "Field Invalid", "ok"),
                tm("409 State", "Duplicate", "ok"),
              ],
              stages: [
                st("in", "Request", "points: 99", "done"),
                st("val", "Validator", "Fails <= 13", "error", "422"),
                st("handler", "Error Handler", "Formats Envelope", "active"),
              ],
              stateInspect: [
                kv("http_status", "422", true),
                kv("error.code", "\"VALIDATION_ERROR\""),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Global Exception Handler Guarantees One Consistent JSON Shape",
              explanation:
                "Whether FastAPI `@app.exception_handler` or Spring `@RestControllerAdvice` catches an error, the frontend always receives `{ error: { code, message, requestId } }`—making UI toast errors reliable.",
              notice:
                "Include a `requestId` so students can paste one short ID when reporting bugs to support.",
              code: `@app.exception_handler(AppError)
def handle_app_error(req: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status,
        content={"error": {"code": exc.code, "message": exc.message}},
    )`,
              activeLines: [1, 3, 4, 5],
              activePacketLabel: "Global Handler -> Uniform JSON Error",
              telemetry: [
                tm("Shape", "Consistent JSON", "ok"),
                tm("UI Handling", "1 Parser", "ok"),
                tm("Trace ID", "Attached", "ok"),
              ],
              stages: [
                st("throw", "AppError", "STORY_NOT_FOUND", "error"),
                st("advice", "Global Handler", "Catches Uniformly", "active"),
                st("json", "404 Envelope", "{error:{code,msg}}", "done", "404"),
              ],
              stateInspect: [
                kv("status_code", "404"),
                kv("code", "\"STORY_NOT_FOUND\"", true),
                kv("stack_leaked", "false"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Leak Stack Traces or SQL Errors to Clients!",
              explanation:
                "Unhandled `500` crashes often dump file paths, table names, or library versions in dev mode. Log the full traceback internally to Sentry and send a generic `INTERNAL_ERROR` externally.",
              notice:
                "Exposing raw Postgres errors gives attackers exact table & column names for SQL injection probing.",
              code: `@app.exception_handler(Exception)
def handle_unexpected(req: Request, exc: Exception):
    logger.exception("Unhandled crash", extra={"path": req.url.path})
    return JSONResponse(status_code=500, content={"error": {"code": "INTERNAL_ERROR"}})`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Log Full Trace -> Return Safe 500",
              telemetry: [
                tm("Client Body", "Safe Generic", "ok"),
                tm("Server Log", "Full Traceback", "ok"),
                tm("Info Leak", "0%", "ok"),
              ],
              stages: [
                st("crash", "Unhandled 500", "DB Timeout", "error"),
                st("log", "Sentry Log", "Full Stack Saved", "done"),
                st("res", "Safe 500", "INTERNAL_ERROR", "done", "500"),
              ],
              stateInspect: [
                kv("logged_internal", "Full Stacktrace"),
                kv("client_received", "\"INTERNAL_ERROR\"", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-04-pagination-sort-filters",
          moduleNumber: 1,
          title: "Pagination, Sort & Filters",
          codeLang: "python",
          runnableSnippet: `rows = [{"id": i, "score": 100 - i} for i in range(1, 13)]

def keyset_page(after_id: int = 0, limit: int = 4):
    sliced = [r for r in rows if r["id"] > after_id][:limit + 1]
    has_more = len(sliced) > limit
    items = sliced[:limit]
    next_cursor = items[-1]["id"] if has_more and items else None
    return {"items": items, "next_cursor": next_cursor, "has_more": has_more}

p1 = keyset_page(after_id=0, limit=4)
p2 = keyset_page(after_id=p1["next_cursor"], limit=4)
print("Page 1:", p1)
print("Page 2:", p2)`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Offset Pagination (`OFFSET 10000`) Degrades Linearly",
              explanation:
                "Using `OFFSET 10000 LIMIT 20` forces PostgreSQL to scan and discard 10,000 rows just to return 20—AND shifts rows when a new story inserts at row #1!",
              notice:
                "Keyset (cursor) pagination seeks directly via `WHERE id > $cursor LIMIT 21` in O(log N) constant time.",
              code: `-- SLOW at page 500:
SELECT id, title FROM stories ORDER BY id LIMIT 20 OFFSET 10000;
-- FAST Keyset Seek:
SELECT id, title FROM stories WHERE id > :cursor ORDER BY id LIMIT 21;`,
              activeLines: [3, 4],
              activePacketLabel: "WHERE id > cursor LIMIT 21",
              telemetry: [
                tm("Offset p95", "180 ms", "bad"),
                tm("Cursor p95", "1.5 ms", "ok"),
                tm("Row Drift", "0%", "ok"),
              ],
              stages: [
                st("req", "GET /stories", "cursor=40&limit=20", "done"),
                st("idx", "B-Tree Seek", "Jump to id > 40", "active", "1.5ms"),
                st("slice", "Fetch limit+1", "21 Rows -> hasMore", "idle"),
              ],
              stateInspect: [
                kv("cursor", "40", true),
                kv("limit_fetched", "21 (checks next page)"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Fetch `limit + 1` Rows to Compute `next_cursor` Without `COUNT(*)`",
              explanation:
                "Running `SELECT COUNT(*)` on millions of rows just to show a 'Next' button wastes precious DB CPU. Requesting `limit + 1` tells you `has_more = len(rows) > limit` for free!",
              notice:
                "Return `{ items, next_cursor, has_more }` cleanly so infinite scroll UIs stay snappy.",
              code: `rows = db.fetch("WHERE id > :c ORDER BY id LIMIT :n", c=cursor, n=limit + 1)
has_more = len(rows) > limit
items = rows[:limit]
next_cursor = items[-1].id if has_more else None
return {"items": items, "next_cursor": next_cursor, "has_more": has_more}`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Slice limit -> Derive next_cursor",
              telemetry: [
                tm("Extra COUNT(*)", "Eliminated ✓", "ok"),
                tm("Page Size", "20 items", "ok"),
                tm("Has More", "true", "ok"),
              ],
              stages: [
                st("req", "Cursor=40", "Ask 21", "done"),
                st("idx", "B-Tree Seek", "Got 21 Rows", "done"),
                st("slice", "Return 20", "next_cursor=60", "active", "200 OK"),
              ],
              stateInspect: [
                kv("rows_returned", "20"),
                kv("has_more", "true", true),
                kv("next_cursor", "60", true),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Whitelist Dynamic `sort_by` Columns!",
              explanation:
                "Never interpolate `?sort=created_at` directly into an SQL f-string (`ORDER BY {sort}`)—that opens an instant SQL injection hole! Map user sort strings through a strict allowlist dictionary.",
              notice:
                "Even with parameterized queries, SQL parameters cannot bind column names—an allowlist dict is mandatory.",
              code: `SORT_MAP = {"newest": "created_at DESC", "points": "points DESC"}
order_sql = SORT_MAP.get(sort)
if not order_sql:
    raise HTTPException(status_code=422, detail="Invalid sort key")`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Allowlist Dict -> Safe ORDER BY",
              telemetry: [
                tm("SQL Injection", "Blocked ✓", "ok"),
                tm("Allowed Keys", "2 Whitelisted", "ok"),
                tm("Bad Key", "HTTP 422", "ok"),
              ],
              stages: [
                st("in", "?sort=id;DROP", "Untrusted Input", "error"),
                st("map", "SORT_MAP.get", "Not Found -> 422", "active"),
                st("sql", "SQL Builder", "Never Reached ✓", "done"),
              ],
              stateInspect: [
                kv("sort_param", "\"id;DROP\""),
                kv("matched", "None -> 422", true),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 2,
      title: "Auth, ORM & Transactions",
      lessons: [
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-05-password-jwt-guards",
          moduleNumber: 2,
          title: "Password Hashing & JWT Guards",
          codeLang: "python",
          runnableSnippet: `import hashlib, hmac, json, base64, time

SECRET = b"roleloop-dev-secret"

def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def sign_jwt(sub: str, role: str, ttl_sec: int = 900) -> str:
    header = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    payload = b64(json.dumps({"sub": sub, "role": role, "exp": int(time.time()) + ttl_sec}).encode())
    sig = b64(hmac.new(SECRET, f"{header}.{payload}".encode(), hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"

def verify_jwt(token: str):
    header, payload, sig = token.split(".")
    expected = b64(hmac.new(SECRET, f"{header}.{payload}".encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected):
        return {"ok": False, "reason": "Tampered signature"}
    claims = json.loads(base64.urlsafe_b64decode(payload + "=="))
    if claims["exp"] < time.time():
        return {"ok": False, "reason": "Expired token"}
    return {"ok": True, "claims": claims}

tok = sign_jwt("u_42", "student")
print("Verified:", verify_jwt(tok))
print("Tampered:", verify_jwt(tok[:-3] + "xyz"))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Salted Argon2/PBKDF2 Password Hashing vs Fast SHA-256",
              explanation:
                "Never store plaintext passwords or raw SHA-256 hashes (GPUs crack billions/sec). Use salted, memory-hard Argon2id or bcrypt + constant-time `hmac.compare_digest` verification.",
              notice:
                "A unique random salt per user guarantees two students with the same password produce completely different stored hashes.",
              code: `salt = os.urandom(16)
pw_hash = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)
# Constant-time verify prevents timing side-channel leaks
ok = hmac.compare_digest(computed_hash, user.pw_hash)`,
              activeLines: [1, 2, 4],
              activePacketLabel: "Password + Salt -> PBKDF2 / Argon2id",
              telemetry: [
                tm("Hash Speed", "~45 ms (Safe Slow)", "ok"),
                tm("Unique Salt", "16 bytes/user", "ok"),
                tm("Timing Leak", "Constant Time", "ok"),
              ],
              stages: [
                st("pw", "Plaintext", "Never Persisted", "done"),
                st("kdf", "Argon2 / PBKDF2", "310k Rounds + Salt", "active"),
                st("db", "DB Column", "Salted Hash Only", "done", "Safe"),
              ],
              stateInspect: [
                kv("salt", "16 random bytes"),
                kv("hash_stored", "pbkdf2_sha256$310k$...", true),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. JWTs Are Signed, NOT Encrypted—Verify Signature & `exp`",
              explanation:
                "Anyone can base64-decode a JWT header and payload! The server verifies the HMAC/RSA signature with its secret/public key and rejects expired `exp` claims with `401 Unauthorized`.",
              notice:
                "Never store sensitive secrets (like SSNs or DB passwords) inside JWT claims—any client can decode base64.",
              code: `def verify_bearer(token: str) -> Claims:
    claims = jwt.decode(token, PUBLIC_KEY, algorithms=["RS256"])
    if claims["exp"] < time.time():
        raise HTTPException(401, "Token expired")
    return Claims(**claims)`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Verify Sig + Check exp < now",
              telemetry: [
                tm("Alg Pin", "RS256 Explicit", "ok"),
                tm("Verify Cost", "0.2 ms", "ok"),
                tm("Expired Token", "401 Rejected", "ok"),
              ],
              stages: [
                st("hdr", "Auth Header", "Bearer eyJ...", "done"),
                st("sig", "Signature Check", "HMAC / RS256 Valid ✓", "done"),
                st("exp", "Expiry Check", "exp > now ✓", "active"),
                st("ctx", "User Context", "sub=u_42 attached", "idle"),
              ],
              stateInspect: [
                kv("claims.sub", "\"u_42\"", true),
                kv("claims.role", "\"student\""),
                kv("alg_allowed", "[\"RS256\"]"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Pin Allowed JWT Algorithms (`alg: none` Attack)",
              explanation:
                "Older JWT libraries trusted the token's own `header.alg` field—letting attackers forge unsigned tokens with `alg: none`! Always hardcode `algorithms=[\"HS256\"]` or `[\"RS256\"]` on decode.",
              notice:
                "Also return the exact same generic error message ('Invalid email or password') for missing user vs wrong password to stop user enumeration.",
              code: `# SAFE: Explicitly pin allowed signing algorithm
claims = jwt.decode(token, SECRET, algorithms=["HS256"])
# NEVER trust unverified token header alg!`,
              activeLines: [2],
              activePacketLabel: "Reject alg='none' Tampering -> 401",
              telemetry: [
                tm("alg:none", "Rejected 401 ✓", "ok"),
                tm("User Enum", "Mitigated", "ok"),
                tm("Cookie Flag", "HttpOnly", "ok"),
              ],
              stages: [
                st("bad", "Forged JWT", "alg: none", "error"),
                st("pin", "Pin HS256", "Mismatch -> Reject", "done"),
                st("res", "401 Response", "Token Rejected", "done", "401"),
              ],
              stateInspect: [
                kv("forged_alg", "\"none\""),
                kv("expected_alg", "\"HS256\"", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-06-rbac-access-dependencies",
          moduleNumber: 2,
          title: "RBAC Access Dependencies",
          codeLang: "python",
          runnableSnippet: `def require_mentor_or_owner(user: dict, resource: dict):
    if user["institution_id"] != resource["institution_id"]:
        return {"status": 403, "error": "Cross-institution access denied"}
    if user["role"] in ("mentor", "institute") or user["id"] == resource["owner_id"]:
        return {"status": 200, "allowed": True}
    return {"status": 403, "error": "Insufficient role or ownership"}

res = {"id": "sub_7", "owner_id": "u_1", "institution_id": "inst_a"}
print("Owner:", require_mentor_or_owner({"id": "u_1", "role": "student", "institution_id": "inst_a"}, res))
print("Other Student:", require_mentor_or_owner({"id": "u_2", "role": "student", "institution_id": "inst_a"}, res))
print("Other College:", require_mentor_or_owner({"id": "m_9", "role": "mentor", "institution_id": "inst_b"}, res))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Declarative Auth Dependencies Protect Every Endpoint Consistently",
              explanation:
                "Instead of copying `if user.role != 'mentor'` across 25 routes, FastAPI `Depends(require_roles('mentor'))` or Spring `@PreAuthorize` enforces role gates declaratively before handlers run.",
              notice:
                "401 means 'I don't know who you are (unauthenticated)'; 403 means 'I know who you are, and you lack permission'.",
              code: `def require_roles(*allowed: str):
    def guard(user: User = Depends(get_current_user)):
        if user.role not in allowed:
            raise HTTPException(403, "Role not permitted")
        return user
    return guard`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Depends(require_roles) -> 403 Gate",
              telemetry: [
                tm("Pattern", "DI Guard", "ok"),
                tm("401 vs 403", "Distinguished", "ok"),
                tm("Boilerplate", "Zero", "ok"),
              ],
              stages: [
                st("jwt", "get_current_user", "401 if Invalid", "done"),
                st("rbac", "require_roles", "Checks role in allowed", "active"),
                st("ctrl", "Route Handler", "Runs Only if Allowed", "idle"),
              ],
              stateInspect: [
                kv("user.role", "\"student\""),
                kv("allowed", "(\"mentor\", \"institute\")", true),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Combine Role Checks With Tenant & Resource Ownership (Anti-IDOR)",
              explanation:
                "A mentor at College B must NEVER approve submissions at College A! Always check BOTH `user.institution_id == row.institution_id` AND (`role == 'mentor'` OR `user.id == row.owner_id`).",
              notice:
                "Put tenant scoping in the SQL `WHERE` clause (`AND institution_id = :inst`) as defense in depth.",
              code: `@app.post("/submissions/{sub_id}/review")
def review_submission(
    sub_id: str,
    mentor: User = Depends(require_roles("mentor")),
):
    row = repo.find_by_id_and_tenant(sub_id, mentor.institution_id)
    if not row:
        raise HTTPException(404, "Submission not found in your institution")`,
              activeLines: [4, 6, 7],
              activePacketLabel: "Scoped Query: id AND institution_id",
              telemetry: [
                tm("Tenant Scope", "Enforced SQL", "ok"),
                tm("IDOR Risk", "Blocked ✓", "ok"),
                tm("Cross-College", "404 / 403", "ok"),
              ],
              stages: [
                st("rbac", "Role Check", "mentor ✓", "done"),
                st("sql", "Tenant Filter", "inst_id == mentor.inst", "active", "Scoped"),
                st("act", "Save Feedback", "Committed", "idle"),
              ],
              stateInspect: [
                kv("sub_id", "\"sub_7\""),
                kv("mentor.inst", "\"inst_a\"", true),
                kv("row.inst", "\"inst_a\""),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Trust Client-Sent `user_id` or `role` in Body!",
              explanation:
                "Reading `body.user_id` or `body.is_admin` allows any user to impersonate someone else via curl. Always derive acting `user.id` and `institution_id` exclusively from the verified server session/JWT.",
              notice:
                "Treat every HTTP header, query param, and JSON body field as adversarial input.",
              code: `# BAD: owner_id = dto.user_id
# GOOD: Always take identity from verified JWT/session dependency
repo.create_story(owner_id=user.id, institution_id=user.institution_id, data=dto)`,
              activeLines: [2, 3],
              activePacketLabel: "Derive Identity From Verified Token Only",
              telemetry: [
                tm("Body Spoof", "Ignored ✓", "ok"),
                tm("Source of Truth", "Signed JWT", "ok"),
                tm("Audit Trail", "Accurate", "ok"),
              ],
              stages: [
                st("req", "POST Body", "Spoofed user_id=admin", "error"),
                st("auth", "JWT Claim", "Overwrites w/ u_42", "done"),
                st("db", "DB Insert", "owner_id = u_42 ✓", "done"),
              ],
              stateInspect: [
                kv("spoofed_body_id", "\"admin\" (IGNORED)"),
                kv("verified_user_id", "\"u_42\"", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-07-orm-migrations-n1",
          moduleNumber: 2,
          title: "ORM Migrations & N+1 Fix",
          codeLang: "python",
          runnableSnippet: `sprints = [{"id": 1, "name": "Sprint 1"}, {"id": 2, "name": "Sprint 2"}]
stories = [
    {"id": "S1", "sprint_id": 1},
    {"id": "S2", "sprint_id": 1},
    {"id": "S3", "sprint_id": 2},
]

# N+1 simulation vs Eager Prefetch
queries_n1 = 1 + len(sprints)
by_sprint = {}
for s in stories:
    by_sprint.setdefault(s["sprint_id"], []).append(s)
queries_eager = 2  # 1 sprints query + 1 WHERE sprint_id IN (...)
print(f"N+1 queries: {queries_n1} | Eager batch queries: {queries_eager}")
print("Hydrated:", [{**sp, "stories": by_sprint.get(sp["id"], [])} for sp in sprints])`,
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Lazy ORM Loops Trigger 1 + N Queries on Every Page Load",
              explanation:
                "Fetching 50 sprints (1 query) and accessing `sprint.stories` inside a Jinja/JSON serializer fires 50 hidden extra SQL queries—crushing p95 latency during demo day!",
              notice:
                "Enable SQL query logging in dev/tests and assert `query_count <= 3` on list endpoints.",
              code: `# BAD: Fires 1 query for sprints + 50 queries inside loop!
sprints = session.scalars(select(Sprint)).all()
return [{"id": s.id, "stories": s.stories} for s in sprints]`,
              activeLines: [2, 3],
              activePacketLabel: "51 Round Trips for 1 List Page!",
              telemetry: [
                tm("SQL Queries", "51 (1 + 50)", "bad"),
                tm("Network Hops", "51 RTT", "bad"),
                tm("p95 Latency", "290 ms", "bad"),
              ],
              stages: [
                st("q1", "SELECT sprints", "1 Query (50 rows)", "done"),
                st("loop", "for s in sprints", "s.stories lazy load", "error", "50x SQL!"),
                st("res", "Response", "Delayed 290ms", "idle"),
              ],
              stateInspect: [
                kv("query_count", "51", true),
                kv("problem", "N+1 Lazy Load"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Eager Loading (`selectinload` / `JOIN FETCH`) Collapses to 2 Queries",
              explanation:
                "Adding `options(selectinload(Sprint.stories))` in SQLAlchemy (or `@EntityGraph` / `JOIN FETCH` in Spring JPA) fetches all sprints in Query 1 and all matching stories via `WHERE sprint_id IN (...)` in Query 2.",
              notice:
                "`selectinload` (2 clean queries) often beats `joinedload` on 1-to-many collections because it avoids duplicating parent columns across N child rows.",
              code: `# GOOD: 1 query for sprints + 1 batched IN(...) query for stories
stmt = select(Sprint).options(selectinload(Sprint.stories))
sprints = session.scalars(stmt).all()
return [{"id": s.id, "stories": s.stories} for s in sprints]`,
              activeLines: [2, 3],
              activePacketLabel: "Batched WHERE sprint_id IN (...) -> 2 Queries",
              telemetry: [
                tm("SQL Queries", "2 Constant ✓", "ok"),
                tm("Row Bloat", "None", "ok"),
                tm("p95 Latency", "6 ms", "ok"),
              ],
              stages: [
                st("q1", "SELECT sprints", "50 Rows", "done"),
                st("q2", "SELECT stories", "WHERE sprint_id IN (..)", "done", "1 Batch"),
                st("mem", "Hydrate Graph", "Joined in RAM", "active", "6ms"),
              ],
              stateInspect: [
                kv("query_count", "2 (Constant!)", true),
                kv("latency_saved", "284 ms"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "3. Forward-Only Schema Migrations (`alembic` / `Flyway`) Keep Prod Safe",
              explanation:
                "Never use `Base.metadata.create_all()` or `ddl-auto: update` in production! Version every column change in Alembic/Flyway migrations—and add new columns as nullable first before dropping old ones later.",
              notice:
                "Two-phase Expand-Contract migrations let rolling v1 and v2 app containers share the database without crashing.",
              code: `# alembic/versions/004_add_story_points.py
def upgrade():
    op.add_column("stories", sa.Column("points", sa.Integer(), nullable=True))
    op.create_index("idx_stories_sprint", "stories", ["sprint_id"])`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Versioned Migration -> Zero-Downtime Expand",
              telemetry: [
                tm("Migration", "Versioned SQL", "ok"),
                tm("Nullable First", "v1 Safe ✓", "ok"),
                tm("Index Built", "idx_stories_sprint", "ok"),
              ],
              stages: [
                st("rev", "Migration 004", "Check Applied", "done"),
                st("ddl", "ALTER ADD COL", "Nullable Safe", "active"),
                st("app", "v1 + v2 Pods", "Zero Errors", "done", "Safe"),
              ],
              stateInspect: [
                kv("schema_version", "\"004_add_story_points\"", true),
                kv("backward_compat", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-08-atomic-transactions-locks",
          moduleNumber: 2,
          title: "Atomic Transactions & Locks",
          codeLang: "python",
          runnableSnippet: `seat_row = {"id": "cohort_9", "seats_left": 1, "version": 4}

def book_with_optimistic_lock(expected_version: int):
    if seat_row["seats_left"] <= 0:
        return {"status": 409, "error": "Sold out"}
    if seat_row["version"] != expected_version:
        return {"status": 409, "error": "Concurrent update conflict — retry"}
    seat_row["seats_left"] -= 1
    seat_row["version"] += 1
    return {"status": 200, "booked": True, "new_version": seat_row["version"]}

print("User A (v=4):", book_with_optimistic_lock(4))
print("User B (stale v=4):", book_with_optimistic_lock(4))`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Wrap Multi-Step Writes in One ACID Transaction Boundary",
              explanation:
                "Transferring sprint credits between teams updates two ledger rows. Wrapping both writes inside `with session.begin():` (or Spring `@Transactional`) ensures either BOTH succeed or BOTH roll back on exception.",
              notice:
                "Never commit halfway through a money/credit transfer—an error on step 2 would destroy conservation of balance.",
              code: `with session.begin():
    debit = session.execute(update_sender_sql)
    credit = session.execute(update_receiver_sql)
    # Auto-COMMIT on exit; auto-ROLLBACK on any error!`,
              activeLines: [1, 2, 3],
              activePacketLabel: "BEGIN -> Debit + Credit -> COMMIT",
              telemetry: [
                tm("Atomicity", "All-or-Nothing", "ok"),
                tm("Partial Write", "0%", "ok"),
                tm("Rollback", "Automatic", "ok"),
              ],
              stages: [
                st("beg", "BEGIN TX", "Start Unit", "done"),
                st("deb", "Debit -100", "Uncommitted", "done"),
                st("crd", "Credit +100", "Uncommitted", "active"),
                st("com", "COMMIT", "Both Durable ✓", "idle"),
              ],
              stateInspect: [
                kv("tx_status", "ACTIVE -> COMMIT", true),
                kv("ledger_delta", "-100 + 100 = 0"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "2. Optimistic Locking (`version`) vs Pessimistic `FOR UPDATE`",
              explanation:
                "For low-contention edits, check `WHERE id=:id AND version=:v` and bump `version = version + 1`. For high-contention seat inventory, use `SELECT ... FOR UPDATE` or atomic `WHERE seats_left > 0`.",
              notice:
                "Atomic `UPDATE ... WHERE seats_left > 0 RETURNING seats_left` performs check-and-decrement in 1 fast round-trip!",
              code: `res = session.execute(
    text("""UPDATE cohorts SET seats_left = seats_left - 1, version = version + 1
            WHERE id = :id AND seats_left > 0 AND version = :v"""),
    {"id": cohort_id, "v": expected_ver},
)
if res.rowcount == 0:
    raise HTTPException(409, "Seat taken concurrently")`,
              activeLines: [2, 3, 6, 7],
              activePacketLabel: "Row Version Check -> 0 Rows => 409",
              telemetry: [
                tm("Double Book", "Impossible ✓", "ok"),
                tm("Winner", "200 OK (v=5)", "ok"),
                tm("Loser", "409 Conflict", "ok"),
              ],
              stages: [
                st("u1", "User A (v=4)", "rowcount=1 ✓", "done", "200"),
                st("u2", "User B (v=4)", "rowcount=0", "error", "409"),
                st("db", "Cohort Row", "seats=0, v=5", "done"),
              ],
              stateInspect: [
                kv("seats_left", "0"),
                kv("version", "4 -> 5", true),
                kv("user_b_status", "409 Conflict"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Hold DB Transactions Open Across External HTTP Calls!",
              explanation:
                "Calling Payment or GitHub APIs *inside* an active SQL transaction holds row locks and connection pool slots hostage for 2+ seconds—starving the entire API!",
              notice:
                "Call external APIs outside the DB transaction or commit a `PENDING` state first, then update on webhook/completion.",
              code: `# BAD: holding DB lock for 1,800ms external HTTP call!
# GOOD: Persist PENDING -> commit -> call external HTTP -> update CONFIRMED`,
              activeLines: [2],
              activePacketLabel: "Keep DB Tx Short (<15ms)",
              telemetry: [
                tm("Lock Hold", "4 ms (Not 2s)", "ok"),
                tm("Pool Exhaust", "Prevented ✓", "ok"),
                tm("Deadlocks", "Minimal", "ok"),
              ],
              stages: [
                st("tx1", "Fast DB Tx", "Save PENDING (4ms)", "done"),
                st("http", "External API", "No DB Lock Held!", "active"),
                st("tx2", "Fast DB Tx", "Mark CONFIRMED", "idle"),
              ],
              stateInspect: [
                kv("db_pool_held_ms", "4 ms", true),
                kv("external_io_in_tx", "false"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 3,
      title: "Async Workers, Caching & Rate Guards",
      lessons: [
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-09-background-queues-202",
          moduleNumber: 3,
          title: "Background Queues & 202",
          codeLang: "python",
          runnableSnippet: `import uuid

queue = []
jobs = {}

def submit_export(user_id: str):
    job_id = f"job_{uuid.uuid4().hex[:6]}"
    jobs[job_id] = {"status": "queued", "user_id": user_id}
    queue.append(job_id)
    return 202, {"job_id": job_id, "status_url": f"/exports/{job_id}"}

def run_worker_step():
    if not queue:
        return None
    jid = queue.pop(0)
    jobs[jid]["status"] = "completed"
    jobs[jid]["download_url"] = f"https://cdn.roleloop.in/{jid}.pdf"
    return jobs[jid]

code, resp = submit_export("u_42")
print("HTTP", code, resp)
print("Worker processed:", run_worker_step())`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Return HTTP 202 Accepted With a Pollable `job_id`",
              explanation:
                "Exporting a portfolio PDF or running 30 test suites takes seconds. Enqueue a job into Celery/BullMQ/SQS in 5ms and return `202 Accepted` + `{ job_id, status_url }` so the HTTP worker stays free.",
              notice:
                "`BackgroundTasks` in FastAPI works for tiny in-process emails, but crashes lose in-flight tasks—use a durable queue (Redis/SQS) for critical jobs.",
              code: `@app.post("/exports", status_code=202)
def request_export(user: User = Depends(get_current_user)):
    job_id = queue.enqueue("build_portfolio_pdf", user_id=user.id)
    return {"job_id": job_id, "status": "queued"}`,
              activeLines: [1, 3, 4],
              activePacketLabel: "POST /exports -> 202 { job_id }",
              telemetry: [
                tm("HTTP Time", "8 ms", "ok"),
                tm("Status Code", "202 Accepted", "ok"),
                tm("Queue Durable", "Redis / SQS", "ok"),
              ],
              stages: [
                st("api", "POST /exports", "Auth + Enqueue", "done", "8ms"),
                st("q", "Job Queue", "job_9a3f Queued", "active"),
                st("w", "Worker Pool", "Waits to Drain", "idle"),
              ],
              stateInspect: [
                kv("job_id", "\"job_9a3f\"", true),
                kv("http_status", "202 Accepted"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Worker Processes Job Off-Path & Updates Status Endpoint",
              explanation:
                "A dedicated worker container pops `job_9a3f`, builds the PDF, uploads to Object Storage, and sets `status = 'completed'`. The UI polls `/exports/job_9a3f` or listens via SSE until ready.",
              notice:
                "Pass IDs (`user_id`), not stale serialized JSON blobs, inside queue payloads so workers always read fresh DB state.",
              code: `def build_portfolio_pdf(user_id: str, job_id: str):
    data = repo.load_fresh_user_summary(user_id)
    url = bucket.upload_pdf(render_pdf(data), key=f"{job_id}.pdf")
    jobs.mark_done(job_id, download_url=url)`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Worker -> Fresh Read -> Bucket Upload",
              telemetry: [
                tm("Worker Time", "1.4 s", "ok"),
                tm("API Blocked", "0 ms", "ok"),
                tm("Job State", "completed ✓", "ok"),
              ],
              stages: [
                st("api", "POST /exports", "Returned 202", "done"),
                st("q", "Job Queue", "Popped by Worker", "done"),
                st("w", "PDF Worker", "Uploaded ✓", "done", "1.4s"),
              ],
              stateInspect: [
                kv("jobs['job_9a3f']", "\"completed\"", true),
                kv("download_url", "\"https://cdn.../job_9a3f.pdf\""),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Set Task Timeouts & Max-Retry DLQ Bounds",
              explanation:
                "Without a `soft_time_limit` and `max_retries=3`, a buggy PDF template hangs a worker thread forever or retries endlessly, piling up the entire queue.",
              notice:
                "Route exhausted jobs to a Dead-Letter Queue (DLQ) and set `jobs[id].status = 'failed'` so the frontend stops polling!",
              code: `@celery.task(bind=True, max_retries=3, soft_time_limit=30)
def build_portfolio_pdf(self, user_id: str, job_id: str):
    try: ...
    except TransientError as exc:
        raise self.retry(exc=exc, countdown=2 ** self.request.retries)`,
              activeLines: [1, 4, 5],
              activePacketLabel: "Bounded Timeout (30s) + Backoff + DLQ",
              telemetry: [
                tm("Time Limit", "30 sec", "ok"),
                tm("Max Retries", "3 + Backoff", "ok"),
                tm("Infinite Loop", "Prevented ✓", "ok"),
              ],
              stages: [
                st("try", "Attempt 1-3", "Exp Backoff", "done"),
                st("dlq", "Move to DLQ", "Isolates Poison Job", "active"),
                st("ui", "Mark Failed", "UI Stops Polling ✓", "done"),
              ],
              stateInspect: [
                kv("max_retries", "3"),
                kv("timeout_sec", "30", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-10-idempotency-keys-retries",
          moduleNumber: 3,
          title: "Stop Double Charges on Retry (Idempotency Key)",
          codeLang: "python",
          runnableSnippet: `idempotency_store = {}

def charge_cohort(user_id: str, amount: int, idem_key: str):
    cache_key = f"{user_id}:{idem_key}"
    if cache_key in idempotency_store:
        return {"replayed": True, **idempotency_store[cache_key]}
    result = {"status": 201, "charge_id": f"chg_{len(idempotency_store)+101}", "amount": amount}
    idempotency_store[cache_key] = result
    return {"replayed": False, **result}

print("Click #1:", charge_cohort("u_42", 999, "key-abc-1"))
print("Retry #2:", charge_cohort("u_42", 999, "key-abc-1"))
print("New Click:", charge_cohort("u_42", 999, "key-abc-2"))`,
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Flaky 4G Networks Cause Double POST Submissions!",
              explanation:
                "A student taps 'Pay ₹999', the server charges their card, and Wi-Fi drops before the receipt arrives. The app tries sending the request again—charging ₹999 twice unless the server tracks a unique payment key (`Idempotency-Key`)!",
              notice:
                "Reading pages (`GET`) is safe to repeat, while creating orders (`POST`) needs a one-time key so retries don't create duplicates.",
              code: `# Without Idempotency-Key:
# Retry 1 -> INSERT charge #1 (₹999)
# Retry 2 -> INSERT charge #2 (₹999) <-- DOUBLE CHARGE!`,
              activeLines: [2, 3],
              activePacketLabel: "Network Retry Creates Duplicate Charge!",
              telemetry: [
                tm("Charges Created", "2 (BUG!)", "bad"),
                tm("Total Billed", "₹1,998", "bad"),
                tm("Idempotency", "Missing", "bad"),
              ],
              stages: [
                st("c1", "POST #1", "Charged ₹999", "done"),
                st("drop", "Wi-Fi Drop", "Client Missed 201", "error"),
                st("c2", "Retry POST", "Charged AGAIN!", "error", "₹1998"),
              ],
              stateInspect: [
                kv("charges_in_db", "2", true),
                kv("expected", "1"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Store `Idempotency-Key` Outcome & Replay Cached Response",
              explanation:
                "The client generates a UUID (`Idempotency-Key: k_771`) once per checkout attempt. On retry, the server finds `(user_id, k_771)` in PostgreSQL/Redis and immediately returns the exact saved `201` response without re-charging!",
              notice:
                "Scope idempotency keys by `(user_id, key)` so two users generating the same key never collide.",
              code: `@app.post("/checkout")
def checkout(dto: PayDTO, idem_key: str = Header(alias="Idempotency-Key"), user=Depends(auth)):
    existing = idem_repo.get(user.id, idem_key)
    if existing:
        return JSONResponse(status_code=existing.status, content=existing.body)
    res = billing.charge_once(user.id, dto, idem_key)
    return res`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "Key Found -> Replay Original 201 ✓",
              telemetry: [
                tm("Charges Created", "1 Exact ✓", "ok"),
                tm("Retry Result", "Replayed 201", "ok"),
                tm("Total Billed", "₹999", "ok"),
              ],
              stages: [
                st("c1", "Key k_771 #1", "Charged + Saved", "done"),
                st("c2", "Key k_771 #2", "Hit Idem Store ✓", "done"),
                st("res", "Cached 201", "Zero Extra Charge", "done", "Safe"),
              ],
              stateInspect: [
                kv("idem_key", "\"u_42:k_771\"", true),
                kv("replayed", "true"),
                kv("charges_in_db", "1"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "3. Guard Concurrent Double-Clicks With an In-Flight Lock + Payload Hash",
              explanation:
                "If two retries arrive 2ms apart before the first finishes, a `UNIQUE(user_id, key)` constraint inserts an `IN_PROGRESS` lock row (returning `409 Conflict` to concurrent caller) and verifies body hash matches!",
              notice:
                "Rejecting a reused key with a *different* amount (`₹999` vs `₹500`) prevents subtle client state bugs.",
              code: `# 1. INSERT INTO idempotency_keys(user_id, key, req_hash, status='LOCKED')
# 2. If duplicate in-flight -> return 409 Retry-After
# 3. If completed & req_hash != stored_hash -> return 422 Key Reused With Different Body`,
              activeLines: [1, 2, 3],
              activePacketLabel: "UNIQUE Key Lock + Body Hash Check",
              telemetry: [
                tm("Race Condition", "409 Guarded", "ok"),
                tm("Hash Check", "Enforced", "ok"),
                tm("Key TTL", "24 hours", "ok"),
              ],
              stages: [
                st("lock", "UNIQUE Insert", "Locks Key 24h", "done"),
                st("hash", "Body Hash", "Matches Original ✓", "active"),
                st("save", "Store Result", "Atomic Commit", "done"),
              ],
              stateInspect: [
                kv("lock_state", "\"COMPLETED\""),
                kv("body_hash_match", "true", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-11-redis-cache-aside-expiry",
          moduleNumber: 3,
          title: "Redis Cache-Aside & Expiry",
          codeLang: "python",
          runnableSnippet: `import time

redis_mem = {}
db_hits = 0

def get_leaderboard(cohort_id: str, ttl: int = 30):
    global db_hits
    entry = redis_mem.get(cohort_id)
    if entry and entry["exp"] > time.time():
        return {"source": "REDIS_HIT", "data": entry["val"], "db_hits": db_hits}
    db_hits += 1
    fresh = [{"student": "Aarav", "xp": 980}, {"student": "Priya", "xp": 945}]
    redis_mem[cohort_id] = {"val": fresh, "exp": time.time() + ttl}
    return {"source": "DB_FILL", "data": fresh, "db_hits": db_hits}

print("Call 1:", get_leaderboard("cohort_1"))
print("Call 2:", get_leaderboard("cohort_1"))
print("Call 3:", get_leaderboard("cohort_1"))`,
          steps: [
            aStep({
              tag: "FLOW",
              title: "1. Cache-Aside Pattern: Check Redis -> Fall Back to SQL -> Populate TTL",
              explanation:
                "API calls `redis.get(key)`. On a cache hit, JSON returns in 1–2ms. On a miss, it queries PostgreSQL once, stores JSON via `SETEX key 60 json`, and serves subsequent callers from RAM.",
              notice:
                "Always attach a TTL (`EX`) to cache keys—unbounded keys eventually fill Redis RAM and trigger unpredictable evictions.",
              code: `cached = await redis.get(f"board:{cohort_id}")
if cached:
    return json.loads(cached)
rows = await db.fetch_leaderboard(cohort_id)
await redis.setex(f"board:{cohort_id}", 60, json.dumps(rows))
return rows`,
              activeLines: [1, 2, 4, 5],
              activePacketLabel: "GET -> Miss -> SQL -> SETEX 60s",
              telemetry: [
                tm("Hit Latency", "1.4 ms", "ok"),
                tm("Miss Latency", "38 ms", "warn"),
                tm("TTL Expiry", "60 sec", "ok"),
              ],
              stages: [
                st("get", "redis.get()", "Key Absent (Miss)", "done"),
                st("sql", "PostgreSQL", "Fetch Top 20", "active", "38ms"),
                st("set", "redis.setex", "Warm for 60s", "idle"),
              ],
              stateInspect: [
                kv("cache_key", "\"board:cohort_1\"", true),
                kv("hit_status", "MISS -> WARMED"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "2. Write Invalidation: Delete Stale Key Explicitly After Updates",
              explanation:
                "Waiting 60s to see your newly awarded badge feels broken. After a `POST /submit` transaction commits to PostgreSQL, immediately call `await redis.delete(key)` so the next read fetches fresh state.",
              notice:
                "Prefer `DELETE` over `SET` on write invalidation: concurrent writers racing two `SET` calls can overwrite newer data with stale data!",
              code: `with session.begin():
    repo.award_xp(user.id, cohort_id, +50)
# After DB commit succeeds, invalidate stale cache key
await redis.delete(f"board:{cohort_id}")`,
              activeLines: [2, 4],
              activePacketLabel: "Commit DB -> DEL Cache Key",
              telemetry: [
                tm("Stale Window", "0 ms", "ok"),
                tm("Race Safe", "DEL > SET ✓", "ok"),
                tm("Next Read", "Fresh Reload", "ok"),
              ],
              stages: [
                st("db", "DB Commit", "XP +50 Saved", "done"),
                st("del", "redis.delete", "Evicts Stale Key", "active"),
                st("read", "Next GET", "Rebuilds Fresh ✓", "idle"),
              ],
              stateInspect: [
                kv("invalidated_key", "\"board:cohort_1\"", true),
                kv("stale_race", "Prevented"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Crash the Whole App if Redis Briefly Restarts!",
              explanation:
                "Redis is a speed optimization, not your primary database. Wrap cache calls in fast 100ms timeouts + `try/except RedisError` so an optional cache blip falls back gracefully to PostgreSQL instead of 500s.",
              notice:
                "Cache penetration from non-existent IDs (`GET /user/fake_999`) can also be blocked by caching `null` sentinels for 30s.",
              code: `try:
    cached = await asyncio.wait_for(redis.get(key), timeout=0.1)
    if cached: return json.loads(cached)
except Exception as err:
    logger.warning("Redis bypass fallback: %s", err)`,
              activeLines: [1, 2, 4, 5],
              activePacketLabel: "100ms Timeout + Graceful DB Fallback",
              telemetry: [
                tm("Redis Down?", "Degrades Gracefully", "ok"),
                tm("Timeout Cap", "100 ms", "ok"),
                tm("500 Errors", "0%", "ok"),
              ],
              stages: [
                st("try", "redis.get(100ms)", "Timed Out", "error"),
                st("catch", "Fallback Catch", "Logs Warning", "done"),
                st("db", "PostgreSQL", "Serves Request OK", "done", "200"),
              ],
              stateInspect: [
                kv("redis_available", "false (bypassed)"),
                kv("request_outcome", "200 OK via DB", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-12-rate-guards-health-probes",
          moduleNumber: 3,
          title: "Rate Guards & Health Probes",
          codeLang: "python",
          runnableSnippet: `import time

buckets = {}

def allow_request(user_id: str, capacity: int = 5, refill_per_sec: float = 1.0):
    now = time.monotonic()
    b = buckets.get(user_id, {"tokens": float(capacity), "last": now})
    b["tokens"] = min(capacity, b["tokens"] + (now - b["last"]) * refill_per_sec)
    b["last"] = now
    if b["tokens"] < 1.0:
        buckets[user_id] = b
        return {"status": 429, "remaining": 0, "retry_after": 1}
    b["tokens"] -= 1.0
    buckets[user_id] = b
    return {"status": 200, "remaining": int(b["tokens"])}

for i in range(1, 8):
    print(f"Req {i}:", allow_request("u_42"))`,
          steps: [
            aStep({
              tag: "FLOW",
              title: "1. Token Bucket Guard Protects Expensive Endpoints With 429",
              explanation:
                "Expensive endpoints (`/api/run`, `/auth/login`, `/ai/grade`) apply a per-user/IP Token Bucket middleware in Redis. Requests past capacity short-circuit with `HTTP 429` + `Retry-After` before touching workers.",
              notice:
                "Set tighter limits on `/auth/login` (e.g., 10/min) to block credential stuffing brute-force bots.",
              code: `remaining = rate_limiter.consume(key=f"rl:{user.id}:run", cap=10)
if remaining < 0:
    return JSONResponse(
        status_code=429,
        headers={"Retry-After": "3"},
        content={"error": "Rate limit exceeded"},
    )`,
              activeLines: [1, 2, 4, 5],
              activePacketLabel: "0 Tokens Left -> HTTP 429 + Retry-After",
              telemetry: [
                tm("Bucket Cap", "10 tokens", "ok"),
                tm("Check Cost", "1 ms", "ok"),
                tm("Spam Guard", "429 Enforced", "ok"),
              ],
              stages: [
                st("req", "Burst #11", "POST /api/run", "done"),
                st("tb", "Token Bucket", "0.0 Tokens Left", "error", "429"),
                st("api", "App Worker", "Protected & Free", "idle"),
              ],
              stateInspect: [
                kv("tokens_left", "0", true),
                kv("retry_after", "\"3\" seconds"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "2. Split Liveness (`/healthz`) From Readiness (`/readyz`)",
              explanation:
                "Liveness checks ONLY if the Python/Java process event loop is alive; Readiness pings PostgreSQL + Redis with a 500ms timeout so the Load Balancer pulls unready pods without killing restarting containers!",
              notice:
                "Never check PostgreSQL inside `/healthz` (liveness)—a brief DB hiccup would cause Kubernetes to restart all healthy app pods simultaneously!",
              code: `@app.get("/healthz")
def liveness(): return {"status": "alive"}

@app.get("/readyz")
async def readiness():
    await db.execute("SELECT 1")
    return {"status": "ready"}`,
              activeLines: [1, 2, 4, 5, 6],
              activePacketLabel: "Liveness vs DB-Checked Readiness",
              telemetry: [
                tm("/healthz", "Process Only", "ok"),
                tm("/readyz", "DB + Redis", "ok"),
                tm("Restart Storm", "Prevented ✓", "ok"),
              ],
              stages: [
                st("live", "GET /healthz", "200 Alive (0ms)", "done"),
                st("ready", "GET /readyz", "SELECT 1 -> 200", "active"),
                st("lb", "Load Balancer", "Routes Traffic ✓", "done"),
              ],
              stateInspect: [
                kv("liveness", "200 OK (no DB)"),
                kv("readiness", "200 OK (DB verified)", true),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Graceful Shutdown (`SIGTERM`) Drains In-Flight Requests",
              explanation:
                "When a new deploy stops an old container, fail `/readyz` immediately, wait 3s for LB drain, finish active HTTP/DB requests, and close DB pools cleanly so students never see mid-submit `502` resets.",
              notice:
                "Pair SIGTERM graceful drain with short request timeouts (<30s) so container rollouts finish predictably.",
              code: `@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await db_pool.close()  # Drain active queries on SIGTERM`,
              activeLines: [2, 3, 4],
              activePacketLabel: "SIGTERM -> Fail /readyz -> Drain -> Close Pool",
              telemetry: [
                tm("In-Flight Drop", "0 requests", "ok"),
                tm("Drain Time", "5 sec", "ok"),
                tm("Deploy 502s", "0%", "ok"),
              ],
              stages: [
                st("sig", "SIGTERM", "Mark Unready", "done"),
                st("drain", "Finish Active", "Wait In-Flight", "active"),
                st("exit", "Close Pool", "Exit 0 Cleanly", "done"),
              ],
              stateInspect: [
                kv("active_requests", "2 -> 0", true),
                kv("exit_code", "0"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 4,
      title: "Clean Layers, File Uploads, Realtime & API Docs",
      lessons: [
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-13-controller-service-repo",
          moduleNumber: 4,
          title: "Router -> Service -> Repository Layers",
          codeLang: "typescript",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Split HTTP Reading, Business Logic, and SQL Queries Into 3 Clean Layers",
              explanation: "Putting HTTP parsing, discount rules, and raw SQL all inside one route handler makes testing painful. Router checks auth/input -> Service runs rules -> Repository speaks SQL cleanly.",
              code: `// 1. Router checks auth + input\n// 2. Service calculates price rules\nconst total = orderService.calcTotal(items);\n// 3. Repo runs parameterized SQL`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Clean 3-Layer Flow Makes Unit Testing Instant ✓",
              telemetry: [tm("Router", "Auth + HTTP 400"), tm("Service", "Pure Rules ✓"), tm("Repository", "SQL Only")],
              stages: [st("rt", "API Router", "Session + Zod", "done"), st("sv", "Service Layer", "Business Math", "active"), st("rp", "DB Repo", "SQL Save ✓", "done")],
              stateInspect: [kv("layer_separation", "Clean 3-Tier", true), kv("unit_test_speed", "4 ms")],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Test Business Logic Services Directly Without Booting HTTP Servers",
              explanation: "Because Service functions take plain JS/Python data and return plain objects, tests run 50x faster with zero network mocks.",
              code: `expect(calcTotal([{ price: 500, qty: 2 }])).toBe(1000);`,
              activeLines: [1],
              activePacketLabel: "Pure Service Rule Tested in 2ms Without Network ✓",
              telemetry: [tm("Mock Complexity", "Zero"), tm("Execution Time", "2 ms ✓"), tm("Clarity", "High")],
              stages: [st("in", "Plain Input", "qty=2, ₹500", "done"), st("fn", "calcTotal()", "1000 paise", "active"), st("ok", "Verified Rule", "Pass ✓", "done")],
              stateInspect: [kv("pure_service", "true", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Pass `req` / `res` Objects Down Into Database Functions!",
              explanation: "Passing HTTP `Request` objects into database helpers couples DB logic tightly to Express/Next/FastAPI and makes cron jobs unable to reuse them.",
              code: `// GOOD: saveOrder(userId, items) — never saveOrder(req)!`,
              activeLines: [1],
              activePacketLabel: "DB Helpers Accept Clean Data IDs Only ✓",
              telemetry: [tm("Reusable by Cron", "Yes ✓"), tm("Zero HTTP Coupling", "Clean"), tm("Unit Test Speed", "< 2 ms")],
              stages: [st("job", "CLI / Cron Job", "No HTTP Request", "done"), st("sv", "Order Service", "Reuses cleanly!", "active"), st("ok", "One Codepath", "Zero Duplication ✓", "done")],
              stateInspect: [kv("decoupled_repo", "true", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-14-safe-file-uploads",
          moduleNumber: 4,
          title: "Safe File Uploads & Presigned URLs",
          codeLang: "typescript",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Check Size Limits & Safe File Types Before Accepting Any Upload",
              explanation: "Never accept unlimited file uploads straight onto your API server—enforce max byte size (e.g., 5MB) and allow ONLY safe MIME/magic types (`image/png`, `application/pdf`).",
              code: `if (file.size > 5_000_000 || !ALLOWED_TYPES.has(file.type)) {\n  return Response.json({ error: "Max 5MB PNG/PDF only" }, { status: 400 });\n}`,
              activeLines: [1, 2],
              activePacketLabel: "Reject Oversized or Executable Uploads Early ✓",
              telemetry: [tm("Max Size", "5 MB ✓"), tm(".exe / .svg", "Blocked"), tm("Status", "400 Safe Reject")],
              stages: [st("chk", "Type + Size Guard", "< 5MB PDF/PNG", "done"), st("url", "Presigned URL", "Direct to Bucket", "active", "Bucket"), st("ok", "Server RAM Free", "Protected ✓", "done")],
              stateInspect: [kv("upload_limit", "5 MB", true), kv("allowed_types", "PNG/JPEG/PDF")],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Issue Short-Lived Presigned Upload URLs Direct to Object Storage",
              explanation: "Uploading large PDFs through your Node/Python backend stalls API workers. Issue a 60-second signed upload URL so browsers stream straight to object storage buckets cleanly.",
              code: `// Browser uploads straight to Object Bucket using 60s signed URL\nconst uploadUrl = await signBucketPutUrl(safeUuidKey, 60);`,
              activeLines: [2],
              activePacketLabel: "Browser -> Signed Bucket URL Bypasses API Memory ✓",
              telemetry: [tm("URL Expiry", "60 sec ✓"), tm("API Memory Load", "0 MB"), tm("File Key", "Random UUID")],
              stages: [st("req", "Ask Upload Ticket", "Session Verified", "done"), st("put", "Browser PUT Bucket", "Direct stream", "active"), st("db", "Save Metadata", "Linked Safely ✓", "done")],
              stateInspect: [kv("presigned_ttl", "60s", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Use the User's Filename (`../../.env`) When Saving!",
              explanation: "A user uploading `../../.env` can overwrite server files (`Path Traversal`). Always generate a fresh random `crypto.randomUUID()` storage key on the server!",
              code: `const storageKey = \`uploads/\${session.id}/\${crypto.randomUUID()}.pdf\`;`,
              activeLines: [1],
              activePacketLabel: "UUID Key Kills Path Traversal Completely ✓",
              telemetry: [tm("User Filename", "Display only"), tm("Storage Path", "Server UUID ✓"), tm("Traversal Risk", "0%")],
              stages: [st("bad", "../../.env", "Attack filename", "error"), st("uuid", "crypto.randomUUID()", "Safe key generated", "active"), st("safe", "Isolated Folder", "Zero Traversal ✓", "done")],
              stateInspect: [kv("uuid_key", "Enforced ✓", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-15-realtime-websockets-sse",
          moduleNumber: 4,
          title: "WebSockets & Live SSE Streams",
          codeLang: "typescript",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Pick Server-Sent Events (SSE) for 1-Way Feeds, WebSockets for 2-Way Chat",
              explanation: "For AI token streaming or live order updates (`Server -> Browser`), lightweight HTTP SSE works over normal HTTP. For multiplayer live docs (`Two-Way`), use WebSockets!",
              code: `// Simple 1-way live stream over standard HTTP:\nreturn new Response(sseStream, { headers: { "Content-Type": "text/event-stream" } });`,
              activeLines: [2],
              activePacketLabel: "SSE Streams Live Updates Over Standard HTTPS ✓",
              telemetry: [tm("1-Way Updates", "Use SSE ✓"), tm("2-Way Real-Time", "WebSockets"), tm("Polling Waste", "Eliminated")],
              stages: [st("open", "HTTP Stream", "Keep-Alive Open", "done"), st("push", "data: token\\n\\n", "Instant Event", "active", "LIVE"), st("ui", "Live Screen", "Updates Instantly ✓", "done")],
              stateInspect: [kv("transport", "SSE / WebSocket", true)],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Authenticate WebSockets on Handshake & Heartbeat Idle Links",
              explanation: "Verify the user's session cookie BEFORE upgrading a WebSocket connection, and ping every 30s to clean up dead mobile tabs cleanly.",
              code: `// Check session before accepting WebSocket:\nif (!readSession(req)) return socket.close(4401, "Unauthorized");`,
              activeLines: [2],
              activePacketLabel: "Verify Auth Token Before Upgrading Live Socket ✓",
              telemetry: [tm("Auth Check", "On Handshake ✓"), tm("Heartbeat", "30s ping"), tm("Ghost Tabs", "Cleaned up")],
              stages: [st("hs", "Handshake + Cookie", "Verify user", "done"), st("hb", "Ping / Pong", "30s Alive check", "active"), st("ok", "Clean Close", "Zero Memory Leak ✓", "done")],
              stateInspect: [kv("handshake_auth", "Verified ✓", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Store Live Chat Connections Only in Single-Server RAM!",
              explanation: "When Server A and Server B both run behind a load balancer, Student 1 on Server A won't reach Student 2 on Server B without a shared Redis Pub/Sub channel.",
              code: `await redis.publish("squad-chat", JSON.stringify(message));`,
              activeLines: [1],
              activePacketLabel: "Redis Pub/Sub Broadcasts Messages Across All Servers ✓",
              telemetry: [tm("Multi-Server", "Redis Pub/Sub ✓"), tm("Dropped Msgs", "0%"), tm("Scale", "Horizontal Ready")],
              stages: [st("s1", "Server #1", "Publishes to Redis", "done"), st("red", "Redis Channel", "Broadcasts fast", "active"), st("s2", "Server #2 User", "Receives Instantly ✓", "done")],
              stateInspect: [kv("pubsub_sync", "Redis Across Nodes ✓", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "backend",
          id: "be-16-api-versioning-openapi",
          moduleNumber: 4,
          title: "API Versioning & OpenAPI Contracts",
          codeLang: "typescript",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Add Fields Additively Instead of Breaking Existing Mobile Apps",
              explanation: "Mobile users take weeks to update app versions. Adding new optional fields keeps old clients working (`200 OK`); changing field names breaks older phones instantly!",
              code: `// Additive (Safe): { totalPaise: 500, currency: "INR", promoNote?: string }\n// Breaking (Avoid): renaming totalPaise -> total!`,
              activeLines: [1],
              activePacketLabel: "Additive JSON Keeps Old & New Clients Working ✓",
              telemetry: [tm("Old Mobile App", "Works ✓"), tm("Breaking Rename", "Never in v1"), tm("Contracts", "Backward Safe")],
              stages: [st("v1", "Phone App v1.0", "Reads totalPaise", "done"), st("add", "Add promoNote", "Ignored cleanly", "active"), st("v2", "Phone App v2.0", "Uses Both ✓", "done")],
              stateInspect: [kv("compat_mode", "Backward Safe ✓", true)],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Publish Shared OpenAPI / Zod Contracts Before Frontend Codes",
              explanation: "Generating TypeScript/Python types from one single schema stops Frontend from spelling `qty` while Backend reads `quantity`.",
              code: `const OrderInput = z.object({ productId: z.string(), qty: z.number().int().positive() });`,
              activeLines: [1],
              activePacketLabel: "Single Schema Guarantees UI & API Spellings Match ✓",
              telemetry: [tm("Schema Drift", "Zero ✓"), tm("Docs", "Auto-Generated"), tm("Type Safety", "End-to-End")],
              stages: [st("zod", "Zod / Pydantic Spec", "Single Source", "done"), st("fe", "Frontend Types", "Exact match", "active"), st("be", "Backend Guards", "Zero Typo Bugs ✓", "done")],
              stateInspect: [kv("shared_contract", "Enforced ✓", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Version Major Breaking Changes Under `/api/v2/` With Notice Dates",
              explanation: "If you ever must overhaul an API shape, release `/api/v2/...` cleanly while keeping `/api/v1/...` running with a sunset date.",
              code: `// Deprecated Header: Sunset: Sat, 31 Dec 2027 23:59:59 GMT`,
              activeLines: [1],
              activePacketLabel: "Separate v2 Route Protects Existing v1 Integrations ✓",
              telemetry: [tm("/api/v1", "Kept online ✓"), tm("/api/v2", "New shape cleanly"), tm("Downtime", "0s")],
              stages: [st("v1r", "v1 Clients", "Keep running", "done"), st("v2r", "v2 Clients", "Migrate smoothly", "active"), st("ok", "Zero Outages", "Pro Standard ✓", "done")],
              stateInspect: [kv("version_policy", "/api/v2 Clean Cut", true)],
            }),
          ],
        },
      ],
    },
  ],
};

const DEVOPS_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "devops",
  name: "DevOps, Docker & CI/CD",
  tagline:
    "Multi-stage Docker builds, GitHub Actions gates, Sentry alerts & zero-downtime rollouts",
  color: "acid",
  modules: [
    {
      moduleNumber: 1,
      title: "Docker & Nginx Reverse Proxy",
      lessons: [
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-01-docker-layers-cache",
          moduleNumber: 1,
          title: "Docker Layers & Build Cache",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Copying All Files Too Early Forces Slow Re-Installs",
              explanation:
                "Docker saves each step in order. If you run `COPY . .` BEFORE `npm ci`, changing even one button color throws away your saved `node_modules` folder and forces a slow 90-second reinstall every time!",
              notice:
                "For example: editing one word in Home.tsx would re-download 500 packages unless you copy package.json first.",
              code: `# BAD ORDER: Any .tsx edit busts npm ci cache!
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci`,
              activeLines: [4, 5],
              activePacketLabel: "COPY . . Changed -> Cache MISS on RUN npm ci",
              telemetry: [
                tm("Cache Hit", "0% (Slow)", "bad"),
                tm("Build Time", "118 sec", "bad"),
                tm("Registry Push", "410 MB", "warn"),
              ],
              stages: [
                st("base", "node:22-alpine", "Cached ✓", "done"),
                st("copy", "COPY . .", "1 Line Changed!", "error"),
                st("npm", "RUN npm ci", "Full Reinstall 92s", "error", "MISS"),
              ],
              stateInspect: [
                kv("layer_4_cache", "INVALIDATED", true),
                kv("build_duration", "118s"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Copy `package.json` First so Installs Finish in 0 Seconds",
              explanation:
                "Copy ONLY `package.json` and `package-lock.json` first, run `npm ci`, and THEN copy your source code! Now when you edit React or API code, Docker reuses the saved packages folder in 0.1 seconds.",
              notice:
                "Add `.dockerignore` (`node_modules`, `.git`, `.next`, `.env`) so your laptop does not upload gigabytes on every build.",
              code: `# GOOD ORDER: Cache dependencies independently from source!
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build`,
              activeLines: [4, 5, 6],
              activePacketLabel: "Lockfile Unchanged -> Instant Layer Hit ✓",
              telemetry: [
                tm("Dep Layer", "CACHED ✓", "ok"),
                tm("Build Time", "19 sec", "ok"),
                tm("Speedup", "6.2x Faster", "ok"),
              ],
              stages: [
                st("pkg", "COPY package*.json", "Hash Unchanged", "done"),
                st("npm", "RUN npm ci", "Cache HIT (0s) ✓", "done", "HIT"),
                st("src", "COPY . . + build", "Only 19s", "active"),
              ],
              stateInspect: [
                kv("npm_ci_cache", "HIT (0.0s)", true),
                kv("dockerignore", "Active"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "3. Pin Base Image Tags & Combine `apt-get` Cleanup in 1 Layer",
              explanation:
                "Pin exact digests or minor versions (`node:22.14-alpine` instead of `:latest`) and run `apt-get update && install && rm -rf /var/lib/apt/lists/*` in one `RUN` so temp caches aren't baked into an earlier read-only layer.",
              notice:
                "Deleting files in a *subsequent* `RUN` command hides them from the container filesystem but leaves their megabytes inside the previous image layer!",
              code: `FROM python:3.12.9-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl \\
  && rm -rf /var/lib/apt/lists/*`,
              activeLines: [1, 2, 3],
              activePacketLabel: "1 Clean RUN Layer -> Zero Ghost Cache Bytes",
              telemetry: [
                tm("Image Tag", "Pinned 3.12.9", "ok"),
                tm("Ghost Bloat", "0 MB", "ok"),
                tm("Reproducible", "Yes ✓", "ok"),
              ],
              stages: [
                st("pin", "Pinned Digest", "No Surprise Break", "done"),
                st("apt", "Single RUN Step", "Install + Cleanup", "active"),
                st("slm", "Slim Layer Saved", "0 Ghost Cache MB ✓", "done"),
              ],
              stateInspect: [
                kv("base_tag", "\"python:3.12.9-slim\"", true),
                kv("apt_cache_leaked", "0 MB"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-02-multistage-lean-containers",
          moduleNumber: 1,
          title: "Multi-Stage Lean Containers",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Single-Stage Build Ships Compilers, Tests & DevDeps to Prod (1.1 GB!)",
              explanation:
                "Shipping `gcc`, `devDependencies`, raw `.ts` source, and `.next/cache` inside production images creates 1.1 GB containers that pull slowly on autoscaling and pack extra CVEs!",
              notice:
                "Production containers should hold ONLY compiled runtime artifacts and production dependencies.",
              code: `# Single-stage image drags compilers + devDeps into prod:
FROM node:22
WORKDIR /app
COPY . .
RUN npm install && npm run build
CMD ["npm", "start"]  # Final size: 1,140 MB!`,
              activeLines: [2, 5, 6],
              activePacketLabel: "1.14 GB Heavy Image -> Slow Scale & Extra CVEs",
              telemetry: [
                tm("Image Size", "1,140 MB", "bad"),
                tm("OS Packages", "380+ (CVEs)", "bad"),
                tm("Cold Pull", "48 sec", "bad"),
              ],
              stages: [
                st("build", "Builder Tools", "gcc + TypeScript", "done"),
                st("dev", "devDependencies", "Kept in Image!", "error"),
                st("ship", "Single Image", "Ships Everything!", "error", "1.14 GB"),
              ],
              stateInspect: [
                kv("image_size", "1,140 MB", true),
                kv("runs_as_root", "true (Risk!)"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Multi-Stage Dockerfile Copies ONLY `.next/standalone` Into Runner",
              explanation:
                "Stage 1 (`AS builder`) installs devDeps and compiles TypeScript/Next.js. Stage 2 (`AS runner`) starts fresh from slim `node:22-alpine` and uses `COPY --from=builder` to grab only compiled bundles—shrinking 1.14 GB -> 145 MB!",
              notice:
                "Next.js `output: 'standalone'` trims unused `node_modules` down automatically to the exact imported files.",
              code: `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static`,
              activeLines: [1, 8, 10, 11],
              activePacketLabel: "COPY --from=builder -> 145 MB Slim Image ✓",
              telemetry: [
                tm("Image Size", "145 MB (-87%)", "ok"),
                tm("Cold Pull", "5 sec", "ok"),
                tm("DevDeps Shipped", "0", "ok"),
              ],
              stages: [
                st("s1", "Stage 1: builder", "Compiles TS + CSS", "done"),
                st("copy", "COPY --from=builder", "Standalone Only", "active"),
                st("s2", "Stage 2: runner", "145 MB Lean Pod", "done", "Slim ✓"),
              ],
              stateInspect: [
                kv("final_size", "145 MB (was 1,140 MB)", true),
                kv("dev_deps_present", "false"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "3. Drop Root Privileges With Non-Root `USER nextjs`",
              explanation:
                "Running containers as default `UID 0 (root)` raises container-escape blast radius. Create a dedicated `adduser -S appuser` in the runner stage and switch via `USER appuser` before `CMD`.",
              notice:
                "Combine non-root user + read-only root filesystem where possible for strong runtime hardening.",
              code: `RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]`,
              activeLines: [1, 2, 3, 5],
              activePacketLabel: "Least-Privilege Non-Root Runtime (UID 1001)",
              telemetry: [
                tm("Runtime UID", "1001 (nextjs)", "ok"),
                tm("Root Shell", "Disabled ✓", "ok"),
                tm("PID 1 Signal", "node Direct", "ok"),
              ],
              stages: [
                st("own", "chown nextjs", "App File Ownership", "done"),
                st("usr", "USER nextjs", "Non-Root UID 1001", "done"),
                st("cmd", "node server.js", "Receives SIGTERM Directly", "done"),
              ],
              stateInspect: [
                kv("container_user", "\"nextjs\" (non-root)", true),
                kv("exec_form_cmd", "[\"node\", \"server.js\"]"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-03-compose-networks-volumes",
          moduleNumber: 1,
          title: "Compose Networks & Volumes",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Service-Name DNS Connects App -> `postgres:5432` Without IPs",
              explanation:
                "Docker Compose creates a private bridge network where containers discover one another by service name (`DATABASE_URL=postgres://app:pw@db:5432/roleloop`) instead of fragile `localhost` or container IPs.",
              notice:
                "Inside a container, `localhost` points to THAT container itself—never the sibling database container!",
              code: `services:
  api:
    build: .
    environment:
      DATABASE_URL: postgres://roleloop:dev@db:5432/sprintdb
    depends_on:
      db:
        condition: service_healthy`,
              activeLines: [5, 6, 7, 8],
              activePacketLabel: "api -> DNS 'db:5432' on Bridge Net",
              telemetry: [
                tm("Service DNS", "db:5432 ✓", "ok"),
                tm("Startup Order", "service_healthy", "ok"),
                tm("Host Leaks", "Internal Only", "ok"),
              ],
              stages: [
                st("db", "db (Postgres)", "pg_isready OK ✓", "done"),
                st("net", "Bridge Net", "Resolves 'db' IP", "done"),
                st("api", "api Container", "Starts After Healthy", "active"),
              ],
              stateInspect: [
                kv("db_host", "\"db\" (not localhost!)", true),
                kv("depends_on", "service_healthy"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "2. Named Volumes Persist Postgres Data Across Container Restarts",
              explanation:
                "Container writable layers vanish on `docker compose down`. Mounting a named volume (`pgdata:/var/lib/postgresql/data`) keeps database tables safe across code rebuilds and image upgrades.",
              notice:
                "`docker compose down` preserves named volumes; only `down -v` deletes volumes intentionally when resetting dev state.",
              code: `  db:
    image: postgres:16-alpine
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U roleloop"]
      interval: 5s
volumes:
  pgdata:`,
              activeLines: [4, 5, 6, 9],
              activePacketLabel: "Mount Named Volume pgdata -> Persist Rows",
              telemetry: [
                tm("Data Safety", "Named Volume", "ok"),
                tm("Healthcheck", "pg_isready 5s", "ok"),
                tm("Rebuild Loss", "0 rows", "ok"),
              ],
              stages: [
                st("vol", "Volume: pgdata", "Host Storage", "done"),
                st("pg", "Postgres 16", "Writes to /data", "active"),
                st("chk", "Healthcheck", "Ready in 2s ✓", "done"),
              ],
              stateInspect: [
                kv("volume_mount", "pgdata:/var/lib/postgresql/data", true),
                kv("survives_restart", "true"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Don't Expose Internal DB/Redis Ports on `0.0.0.0` in Prod",
              explanation:
                "Writing `ports: ['5432:5432']` on a cloud host bypasses cloud firewalls on Docker iptables and exposes Postgres directly to the public internet! Keep DB/Redis on an internal network with no public port mapping.",
              notice:
                "Use `expose: ['5432']` (internal containers only) in production compose files and bind dev ports to `127.0.0.1:5432:5432`.",
              code: `# Safe: internal bridge only; bind 127.0.0.1 if local tools need access
networks:
  backend_internal:
    internal: true`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Internal Network Blocks Public Port Exposure",
              telemetry: [
                tm("Public 5432", "Closed ✓", "ok"),
                tm("Internal Net", "Isolated", "ok"),
                tm("Scan Risk", "0%", "ok"),
              ],
              stages: [
                st("pub", "Internet Scan", "Port 5432 Blocked", "error"),
                st("fw", "Internal Bridge", "Private Subnet Only", "active"),
                st("priv", "API <-> DB", "Safe Internal Link ✓", "done"),
              ],
              stateInspect: [
                kv("public_db_port", "NONE (Safe)", true),
                kv("internal_net", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-04-nginx-reverse-proxy-tls",
          moduleNumber: 1,
          title: "Nginx Reverse Proxy & TLS",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Terminate HTTPS/TLS at Nginx & Route by Path to Upstreams",
              explanation:
                "Nginx terminates TLS 1.3 once at the edge on port `443`, enforces HTTP -> HTTPS redirects, serves gzipped static files, and proxies `/api/*` to FastAPI (`8000`) while `/` hits Next.js (`3000`).",
              notice:
                "Terminating TLS at Nginx keeps internal app containers fast and simple while centralizing HSTS + security headers.",
              code: `server {
  listen 443 ssl http2;
  server_name roleloop.in;
  location /api/ {
    proxy_pass http://api_upstream;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}`,
              activeLines: [2, 4, 5, 6],
              activePacketLabel: "TLS 443 -> Nginx -> Internal HTTP Upstreams",
              telemetry: [
                tm("TLS Mode", "1.3 Edge Term", "ok"),
                tm("HTTP/2", "Enabled ✓", "ok"),
                tm("Path Routing", "/api -> 8000", "ok"),
              ],
              stages: [
                st("cli", "Browser HTTPS", "Port 443", "done"),
                st("ngx", "Nginx Proxy", "TLS + Headers", "active"),
                st("up", "api_upstream", "Fast Plain HTTP", "idle"),
              ],
              stateInspect: [
                kv("x_forwarded_proto", "\"https\"", true),
                kv("upstream", "http://api_upstream"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Forward WebSocket Upgrade Headers & Tune Keepalive Timeouts",
              explanation:
                "Plain HTTP proxying strips `Upgrade: websocket`! Add `proxy_http_version 1.1`, `Upgrade`, and `Connection 'upgrade'` headers so real-time squad chat sockets don't fail with `400`.",
              notice:
                "Set `proxy_read_timeout` deliberately—default 60s closes idle WebSockets unless ping heartbeats run every 25s.",
              code: `location /ws/ {
  proxy_pass http://ws_upstream;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 120s;
}`,
              activeLines: [3, 4, 5, 6],
              activePacketLabel: "HTTP/1.1 Upgrade -> Persistent WS Tunnel ✓",
              telemetry: [
                tm("WS Upgrade", "101 Switching", "ok"),
                tm("Read Timeout", "120 sec", "ok"),
                tm("Chat Drops", "0%", "ok"),
              ],
              stages: [
                st("hdr", "Upgrade: websocket", "HTTP/1.1 Set", "done"),
                st("sw", "101 Switch", "Duplex Open ✓", "active"),
                st("hb", "Ping / Pong 25s", "Timeout 120s Guard", "done"),
              ],
              stateInspect: [
                kv("http_version", "1.1", true),
                kv("connection_header", "\"upgrade\""),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: `client_max_body_size` 1 MB Default & Proxy Spoofing",
              explanation:
                "Nginx defaults `client_max_body_size` to `1m`, silently rejecting 5 MB screenshots with `413 Payload Too Large`! Also overwrite `X-Real-IP $remote_addr` instead of trusting client-forged `X-Forwarded-For` headers.",
              notice:
                "Always set explicit `proxy_connect_timeout 3s` and `proxy_next_upstream` so Nginx routes around a restarting app container automatically.",
              code: `client_max_body_size 15m;
proxy_set_header X-Real-IP $remote_addr;
proxy_connect_timeout 3s;
proxy_next_upstream error timeout http_502;`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "15m Body Cap + Real IP + Auto Failover",
              telemetry: [
                tm("Max Upload", "15 MB", "ok"),
                tm("IP Spoofing", "Blocked ✓", "ok"),
                tm("502 Retry", "Next Upstream", "ok"),
              ],
              stages: [
                st("up", "Upload 4MB", "Allowed (<15m)", "done"),
                st("ip", "X-Real-IP", "Pinned $remote_addr", "done"),
                st("ret", "Upstream Guard", "Auto Retry Next on 502", "done"),
              ],
              stateInspect: [
                kv("client_max_body", "15m", true),
                kv("failover_on_502", "enabled"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 2,
      title: "CI/CD Gates & Env Secrets",
      lessons: [
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-05-github-actions-workflows",
          moduleNumber: 2,
          title: "GitHub Actions Workflows",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Trigger Fast PR Checks on `pull_request` & Cancel Stale Runs",
              explanation:
                "A clean workflow listens on `pull_request` and `push: main`, uses `concurrency` with `cancel-in-progress: true` so rapid follow-up commits abort outdated runs immediately instead of queuing CI runners.",
              notice:
                "Always pin action versions (`actions/checkout@v4`) and enable `npm ci` caching via `actions/setup-node`.",
              code: `on:
  pull_request:
  push:
    branches: [main]
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true`,
              activeLines: [1, 2, 5, 6, 7],
              activePacketLabel: "PR Push -> Cancel Stale Run -> Boot Job",
              telemetry: [
                tm("Queue Waste", "Cancelled ✓", "ok"),
                tm("Runner", "ubuntu-latest", "ok"),
                tm("Cache", "npm / pip Hit", "ok"),
              ],
              stages: [
                st("push", "PR Commit #2", "Triggers CI", "done"),
                st("canc", "Commit #1 Run", "Cancelled Instantly", "done"),
                st("run", "Fresh CI Job", "Clean Checkout", "active"),
              ],
              stateInspect: [
                kv("concurrency_group", "ci-refs/pull/42/merge", true),
                kv("cancel_in_progress", "true"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Wire Service Containers (PostgreSQL) Directly Inside CI Jobs",
              explanation:
                "Adding a `services: postgres:` container inside GitHub Actions runs real database migrations and SQL integration tests inside CI with zero cloud staging dependencies!",
              notice:
                "Use `--health-cmd pg_isready` so test steps wait cleanly until CI Postgres accepts connections.",
              code: `jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env: { POSTGRES_PASSWORD: test }
        options: >-
          --health-cmd pg_isready --health-interval 5s`,
              activeLines: [4, 5, 6, 9],
              activePacketLabel: "CI Runner <-> Ephemeral Postgres 16 Container",
              telemetry: [
                tm("Test DB", "Real Postgres 16", "ok"),
                tm("Isolation", "Clean Per Run", "ok"),
                tm("Boot Time", "3 sec", "ok"),
              ],
              stages: [
                st("pg", "Postgres Service", "pg_isready ✓", "done"),
                st("mig", "Run Migrations", "Schema Built", "active"),
                st("vit", "Integration Suite", "SQL Verified", "idle"),
              ],
              stateInspect: [
                kv("postgres_image", "\"postgres:16-alpine\"", true),
                kv("mocked_sql", "false (Real DB!)"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Run `pull_request_target` on Untrusted Fork Code!",
              explanation:
                "`pull_request_target` executes with write tokens and repository secrets! Checking out a stranger's fork PR inside `pull_request_target` lets a malicious PR exfiltrate your deployment secrets.",
              notice:
                "Always use standard `pull_request` (read-only token, zero secrets) for testing external fork PRs, and set minimal `permissions: { contents: read }`.",
              code: `permissions:
  contents: read  # Principle of least privilege!
# NEVER checkout fork PR head inside pull_request_target`,
              activeLines: [1, 2],
              activePacketLabel: "Least-Privilege Token (contents: read) ✓",
              telemetry: [
                tm("GITHUB_TOKEN", "Read-Only", "ok"),
                tm("Fork Secrets", "Isolated ✓", "ok"),
                tm("Supply Chain", "Protected", "ok"),
              ],
              stages: [
                st("pr", "Fork pull_request", "Untrusted Code Check", "done"),
                st("tok", "Token Scope", "contents: read", "done"),
                st("sec", "Secret Access", "Blocked on Forks ✓", "done"),
              ],
              stateInspect: [
                kv("permissions", "{ contents: 'read' }", true),
                kv("pull_request_target", "Avoided"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-06-parallel-lint-type-test-gates",
          moduleNumber: 2,
          title: "Parallel Lint, Type & Test Gates",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Fan Out Typecheck, Lint, Unit & Build Jobs in Parallel",
              explanation:
                "Running `tsc`, `eslint`, `vitest`, and `playwright` sequentially in one job takes 12 minutes. Splitting them into parallel CI jobs with `needs: [typecheck, test]` on deploy slashes PR feedback to 2.5 minutes!",
              notice:
                "Require ALL status checks to pass under GitHub Branch Protection before the Merge button turns green.",
              code: `jobs:
  typecheck: { runs-on: ubuntu-latest, steps: [...] }
  unit_test: { runs-on: ubuntu-latest, steps: [...] }
  e2e_smoke: { runs-on: ubuntu-latest, steps: [...] }
  deploy:
    needs: [typecheck, unit_test, e2e_smoke]
    if: github.ref == 'refs/heads/main'`,
              activeLines: [2, 3, 4, 6],
              activePacketLabel: "Parallel Fan-Out -> Gated Deploy DAG",
              telemetry: [
                tm("Wall Time", "2m 20s (4x Faster)", "ok"),
                tm("Parallel Jobs", "3 Concurrent", "ok"),
                tm("Broken Main?", "Blocked ✓", "ok"),
              ],
              stages: [
                st("tsc", "tsc --noEmit", "35s ✓", "done"),
                st("unit", "vitest run", "18s ✓", "done"),
                st("e2e", "playwright", "110s ✓", "done"),
                st("dep", "deploy job", "Unlocked ✓", "active"),
              ],
              stateInspect: [
                kv("needs_gate", "['typecheck','unit_test','e2e_smoke']", true),
                kv("wall_clock", "140 sec"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Matrix Builds Test Node 20 & 22 (or Python 3.11 & 3.12) Together",
              explanation:
                "A 3-line `strategy.matrix` automatically spawns parallel runners across runtime versions and OS targets—catching version-specific bugs before users hit them.",
              notice:
                "Add `fail-fast: false` on matrices when you want to see whether BOTH versions failed or only one.",
              code: `strategy:
  fail-fast: false
  matrix:
    python-version: ["3.11", "3.12"]`,
              activeLines: [1, 2, 3, 4],
              activePacketLabel: "Matrix -> Parallel 3.11 + 3.12 Verification",
              telemetry: [
                tm("Runtimes", "3.11 & 3.12", "ok"),
                tm("fail-fast", "false (Full Signal)", "ok"),
                tm("Pass Rate", "2 / 2", "ok"),
              ],
              stages: [
                st("mtx", "Strategy Matrix", "fail-fast: false", "done"),
                st("m1", "Python 3.11", "42 Passed ✓", "done"),
                st("m2", "Python 3.12", "42 Passed ✓", "done"),
              ],
              stateInspect: [
                kv("matrix_targets", "2", true),
                kv("all_green", "true"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Merge With `|| true` or `--passWithNoTests`!",
              explanation:
                "Silencing linter/test exits with `|| true` or leaving `continue-on-error: true` on required test gates guarantees broken code slips silently onto `main`!",
              notice:
                "Keep required PR checks fast (<3 min) and flake-free so engineers trust the red X instead of bypassing it.",
              code: `# NEVER mask failures with || true!
- run: npx tsc --noEmit
- run: npx vitest run --bail=1`,
              activeLines: [2, 3],
              activePacketLabel: "Strict Non-Zero Exit Codes Enforce Gate",
              telemetry: [
                tm("Fail-Open?", "Forbidden", "ok"),
                tm("Bail Fast", "Enabled", "ok"),
                tm("Gate Integrity", "100%", "ok"),
              ],
              stages: [
                st("fail", "1 Test Fails", "Exit Code 1", "error"),
                st("bail", "Fail Fast", "No || true Masking", "active"),
                st("blk", "Merge Blocked", "PR Protected ✓", "done"),
              ],
              stateInspect: [
                kv("exit_code", "1 -> Merge Blocked", true),
                kv("continue_on_error", "false"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-07-env-secrets-oidc-vaults",
          moduleNumber: 2,
          title: "Env Secrets & OIDC Vaults",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Replace Static Cloud Keys With Short-Lived OIDC Federation",
              explanation:
                "Instead of pasting long-lived `CLOUD_ACCESS_KEY_ID` secrets into GitHub, enable `id-token: write` so GitHub issues a 15-minute signed OIDC JWT that your cloud host trades for a temporary role scoped strictly to your `main` branch!",
              notice:
                "Zero static cloud keys in GitHub means zero keys to leak or manually rotate every 90 days.",
              code: `permissions:
  id-token: write
  contents: read
steps:
  - uses: cloud-actions/configure-oidc-credentials@v4
    with:
      role-to-assume: role/roleloop-deploy`,
              activeLines: [2, 5, 7],
              activePacketLabel: "GitHub OIDC JWT -> STS Temp Role (15m TTL)",
              telemetry: [
                tm("Static Keys", "0 Stored ✓", "ok"),
                tm("Token TTL", "15 min", "ok"),
                tm("Branch Lock", "refs/heads/main", "ok"),
              ],
              stages: [
                st("gha", "GitHub OIDC", "Signed Job JWT", "done"),
                st("sts", "Cloud IAM STS", "Checks repo + main", "active"),
                st("cred", "Temp Creds", "Expires in 15m ✓", "done"),
              ],
              stateInspect: [
                kv("static_iam_keys", "0", true),
                kv("aud_claim", "sts.cloud-iam.internal"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Separate Staging vs Prod Environments With Manual Reviewer Gates",
              explanation:
                "Store `DATABASE_URL` inside GitHub `Environments` (`staging` vs `production`). Production environments hold their own secrets and require an approved reviewer sign-off before releasing.",
              notice:
                "A developer merging a feature PR should never accidentally point staging tests at the production database.",
              code: `deploy_prod:
  environment:
    name: production
    url: https://www.roleloop.in
  needs: [deploy_staging]`,
              activeLines: [2, 3, 5],
              activePacketLabel: "Staging Verified -> Prod Environment Gate",
              telemetry: [
                tm("Env Isolation", "Staging != Prod", "ok"),
                tm("Prod Gate", "Protected Env", "ok"),
                tm("Cross-Env Leak", "Blocked ✓", "ok"),
              ],
              stages: [
                st("stg", "Staging Env", "Auto-Deploys", "done"),
                st("gate", "Prod Approval", "Secret Scoped", "active"),
                st("prd", "Production", "Live Release", "idle"),
              ],
              stateInspect: [
                kv("environment", "\"production\"", true),
                kv("secrets_scope", "env-isolated"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Bake Secrets Into Docker `ENV` or Client `NEXT_PUBLIC_`!",
              explanation:
                "`ARG` and `ENV` values inside a Dockerfile stay visible in `docker history`, and any variable prefixed `NEXT_PUBLIC_` or `VITE_` gets bundled publicly into browser JavaScript!",
              notice:
                "Inject server secrets at container *runtime* (`--env-file` / Secrets Manager) and run `gitleaks` / secret scanning on every push.",
              code: `# BAD: NEXT_PUBLIC_JWT_SECRET="xyz" (visible to every browser!)
# BAD: ENV DB_PASS=secret inside Dockerfile
# GOOD: Inject server-only secrets at runtime via Vault / ECS`,
              activeLines: [1, 2, 3],
              activePacketLabel: "Runtime Injection + Pre-Commit Secret Scan",
              telemetry: [
                tm("Client Bundle", "0 Secrets ✓", "ok"),
                tm("Docker History", "Clean", "ok"),
                tm("Gitleaks Gate", "Active", "ok"),
              ],
              stages: [
                st("scan", "Secret Scan", "Blocks .env Push", "done"),
                st("img", "Docker Image", "0 Baked Secrets", "done"),
                st("run", "Runtime Inject", "RAM Only ✓", "done"),
              ],
              stateInspect: [
                kv("next_public_secrets", "0 (Public Keys Only)", true),
                kv("baked_in_image", "false"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-08-image-tags-artifact-signing",
          moduleNumber: 2,
          title: "Image Tags & Artifact Signing",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Deploying Mutable `:latest` Tags Makes Rollbacks & Audits Impossible",
              explanation:
                "If two deploys push `:latest`, Cluster Node 1 and Cluster Node 2 can pull DIFFERENT code under the exact same tag—and rolling back `:latest` doesn't even exist!",
              notice:
                "Tag every image immutably with the Git SHA (`roleloop:sha-9f3a2c1`) or pin by cryptographic `@sha256:...` digest.",
              code: `# BAD: docker pull roleloop/api:latest (mutable & ambiguous!)
# GOOD: Immutable commit SHA + digest pin
image: ghcr.io/roleloop/api:sha-9f3a2c1@sha256:4b825dc...`,
              activeLines: [2, 3],
              activePacketLabel: "Immutable SHA Tag -> Bit-Exact Reproducibility",
              telemetry: [
                tm("Tag Policy", "Immutable SHA", "ok"),
                tm("Node Drift", "0%", "ok"),
                tm("Rollback Target", "Exact SHA ✓", "ok"),
              ],
              stages: [
                st("bld", "Build sha-9f3a", "Digest Created", "done"),
                st("reg", "GHCR / ECR", "Immutable Lock", "done"),
                st("pod", "All Prod Nodes", "Exact Same Bytes", "active"),
              ],
              stateInspect: [
                kv("image_tag", "\"sha-9f3a2c1\"", true),
                kv("mutable_latest_used", "false"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Build Once in CI, Promote Same Artifact Staging -> Prod",
              explanation:
                "Never re-run `npm run build` separately for staging and production—a subtle dependency bump could make Prod differ from what QA tested! Promote the exact verified SHA digest across environments.",
              notice:
                "Runtime configuration (`API_URL`, feature flags) passes via environment variables, not rebuilds.",
              code: `- name: Build & Push Once
  uses: docker/build-push-action@v6
  with:
    push: true
    tags: ghcr.io/roleloop/web:sha-\${{ github.sha }}`,
              activeLines: [1, 4, 5],
              activePacketLabel: "Build Once -> Test Staging -> Promote Digest",
              telemetry: [
                tm("Builds / PR", "1 Artifact", "ok"),
                tm("Staging == Prod", "Byte-Identical", "ok"),
                tm("Deploy Speed", "Fast Pull", "ok"),
              ],
              stages: [
                st("ci", "Build Once", "sha-9f3a", "done"),
                st("stg", "Staging Test", "Verified ✓", "done"),
                st("prd", "Prod Promote", "Same Digest ✓", "active"),
              ],
              stateInspect: [
                kv("promoted_digest", "sha256:4b825dc...", true),
                kv("rebuilt_for_prod", "false"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "3. Sign Container Digests & Export SBOM for Supply-Chain Trust",
              explanation:
                "Tools like `cosign` sign the OCI image digest using CI's OIDC identity, and attach a Software Bill of Materials (SBOM). Admission controllers reject any unsigned image in production!",
              notice:
                "If a zero-day CVE hits a library tomorrow, searching your SBOM locates every affected service in seconds.",
              code: `- name: Sign Image Keylessly (Cosign)
  run: cosign sign --yes \${{ steps.meta.outputs.tags }}@\${{ steps.build.outputs.digest }}`,
              activeLines: [1, 2],
              activePacketLabel: "Cosign Signature + SBOM Verified Before Run ✓",
              telemetry: [
                tm("Signature", "Cosign Keyless", "ok"),
                tm("SBOM Attached", "SPDX JSON", "ok"),
                tm("Unsigned Pod", "Rejected ✓", "ok"),
              ],
              stages: [
                st("bld", "OCI Digest", "sha256:4b825dc", "done"),
                st("sig", "Cosign Sign", "OIDC Attested", "done"),
                st("adm", "Cluster Verify", "Signature Valid ✓", "done"),
              ],
              stateInspect: [
                kv("cosign_verified", "true", true),
                kv("sbom_stored", "true"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 3,
      title: "Observability, Alerts & Zero-Downtime Rollbacks",
      lessons: [
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-09-structured-logs-trace-ids",
          moduleNumber: 3,
          title: "Structured JSON Logs & Trace IDs",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Emit Single-Line JSON Logs to `stdout` With `trace_id`",
              explanation:
                "Containers log structured single-line JSON to `stdout` (`{ level, msg, trace_id, route, duration_ms }`) instead of rotating files on ephemeral container disks. Collectors ship streams cleanly into centralized log storage.",
              notice:
                "Multi-line text stack traces split across log lines break parsers—serialize exceptions as a single JSON field!",
              code: `{
  "ts": "2026-12-06T14:20:01Z",
  "level": "error",
  "trace_id": "tr_98ab41",
  "route": "POST /api/submissions",
  "duration_ms": 842,
  "err": "ConnectionPoolExhausted"
}`,
              activeLines: [2, 3, 4, 7],
              activePacketLabel: "stdout JSON -> FluentBit / OTel -> Searchable Log",
              telemetry: [
                tm("Log Format", "1-Line JSON", "ok"),
                tm("Correlation", "trace_id Link", "ok"),
                tm("Disk Fill Risk", "0% (stdout)", "ok"),
              ],
              stages: [
                st("app", "App stdout", "JSON Event", "done"),
                st("col", "Log Collector", "Parses Fields", "active"),
                st("ui", "Log Search", "Filter trace_id", "idle"),
              ],
              stateInspect: [
                kv("trace_id", "\"tr_98ab41\"", true),
                kv("duration_ms", "842"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Propagate `traceparent` Across HTTP & Async Queue Boundaries",
              explanation:
                "Injecting W3C `traceparent` at Nginx/Next.js and forwarding it into FastAPI headers and message queue attributes lets you filter one `trace_id` and see the entire distributed story chronologically.",
              notice:
                "Return `X-Request-Id` in HTTP error responses so users can paste it into bug reports for instant lookup.",
              code: `headers_out = {
  "traceparent": current_traceparent(),
  "x-request-id": ctx.request_id,
}`,
              activeLines: [2, 3],
              activePacketLabel: "Gateway -> API -> Queue Shares 1 Trace ID ✓",
              telemetry: [
                tm("Hop Tracking", "End-to-End", "ok"),
                tm("Span Link", "HTTP + Queue", "ok"),
                tm("Debug Time", "< 2 min", "ok"),
              ],
              stages: [
                st("gw", "Nginx Edge", "Mints tr_98ab", "done"),
                st("api", "FastAPI", "Logs tr_98ab", "done"),
                st("wrk", "Async Worker", "Carries tr_98ab", "active"),
              ],
              stateInspect: [
                kv("propagated_hops", "3 / 3", true),
                kv("response_header", "x-request-id"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Scrub Authorization Headers, Tokens & Passwords!",
              explanation:
                "Logging `req.headers` or raw request bodies dumps Bearer JWTs, passwords, and API keys straight into readable log storage! Explicitly redact sensitive keys before serializing logs.",
              notice:
                "Set log retention policies (e.g., 30 days hot, anonymized metrics long-term) for privacy and cost control.",
              code: `redact_fields:
  - authorization
  - cookie
  - password
  - token`,
              activeLines: [1, 2, 3, 4, 5],
              activePacketLabel: "PII & Token Scrubber Redacts Before stdout ✓",
              telemetry: [
                tm("JWTs in Logs", "0 (Redacted)", "ok"),
                tm("PII Scrub", "Active ✓", "ok"),
                tm("Compliance", "Clean", "ok"),
              ],
              stages: [
                st("raw", "Log Object", "Has Bearer Token", "error"),
                st("scrub", "Redactor", "Masks [REDACTED]", "done"),
                st("out", "Safe stdout", "Zero Secret Leaks", "done"),
              ],
              stateInspect: [
                kv("authorization", "\"[REDACTED]\"", true),
                kv("secrets_leaked", "0"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-10-prometheus-metrics-alerts",
          moduleNumber: 3,
          title: "Prometheus Metrics & Alert Rules",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Track Golden Signals: Latency, Traffic, Errors & Saturation",
              explanation:
                "Export counters (`http_requests_total`) and histograms (`http_request_duration_seconds_bucket`) on `/metrics`. Histograms compute accurate global `p95` and `p99` across all replicas using `histogram_quantile()`!",
              notice:
                "You can NEVER average pre-computed percentiles (`avg(p95)`) across pods—always sum histogram buckets first!",
              code: `expr: |
  histogram_quantile(
    0.95,
    sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route)
  ) > 0.5`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "Histogram Buckets -> Exact Fleet p95",
              telemetry: [
                tm("Fleet p95", "42 ms", "ok"),
                tm("5xx Rate", "0.02%", "ok"),
                tm("DB Pool Use", "34%", "ok"),
              ],
              stages: [
                st("pod", "Pod /metrics", "Exports Buckets", "done"),
                st("prom", "Prometheus", "Scrapes Every 15s", "active"),
                st("graf", "Grafana", "Computes p95/p99", "idle"),
              ],
              stateInspect: [
                kv("quantile", "0.95 (Summed Buckets)", true),
                kv("scrape_interval", "15s"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Alert on Sustained Symptom Burn (`for: 3m`), Not 1-Second Spikes",
              explanation:
                "Paging an engineer whenever CPU hits 70% for 5 seconds causes alert fatigue. Configure `for: 3m` on real SLO symptoms (`5xx > 1%` or `p95 > 500ms`) so alerts mean real user pain.",
              notice:
                "Route critical user-facing SLO alerts to on-call chat `#inc-prod`, and low-urgency warnings (disk 75%) to Jira tickets.",
              code: `alert: HighApi5xxRate
expr: |
  sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m])) > 0.01
for: 3m
labels: { severity: page }`,
              activeLines: [1, 3, 4, 5, 6],
              activePacketLabel: "5xx > 1% for 3m -> Page On-Call Engineer",
              telemetry: [
                tm("Threshold", "5xx > 1%", "warn"),
                tm("Hold Window", "for: 3m", "ok"),
                tm("False Pages", "Near Zero", "ok"),
              ],
              stages: [
                st("eval", "PromQL Eval", "5xx = 2.4%", "error"),
                st("pend", "Pending 3m", "Confirms Sustained", "active"),
                st("page", "Alertmanager", "Pages OnCall Team", "error", "PAGE"),
              ],
              stateInspect: [
                kv("error_rate", "2.4% (> 1.0% threshold)", true),
                kv("pending_duration", "3m elapsed"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Put Unique User IDs Inside Metric Labels (Explodes RAM!)",
              explanation:
                "Monitoring tools keep a separate counter in memory for every unique label combo. Putting `user_id` or raw URLs (`/users/1234`) creates millions of counters and can crash your dashboard server!",
              notice:
                "Normalize paths to route templates (`/users/:id`) before recording metrics.",
              code: `# BAD label: route="/users/u_99412"  (infinite cardinality!)
# GOOD label: route="/users/:id", status="200"`,
              activeLines: [1, 2],
              activePacketLabel: "Template Route Labels Protect Monitoring RAM ✓",
              telemetry: [
                tm("Series Count", "420 Bounded", "ok"),
                tm("Prom RAM", "18% Calm", "ok"),
                tm("OOM Risk", "0%", "ok"),
              ],
              stages: [
                st("raw", "URL /users/u_99", "High Card Risk", "done"),
                st("norm", "Route Template", "/users/:id", "done"),
                st("prom", "TSDB Memory", "Stable & Fast ✓", "done"),
              ],
              stateInspect: [
                kv("label_route", "\"/users/:id\"", true),
                kv("cardinality", "Bounded (<500)"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-11-blue-green-canary-rollouts",
          moduleNumber: 3,
          title: "Blue-Green & Canary Rollouts",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Rolling Updates Replace Pods Incrementally (`maxUnavailable: 0`)",
              explanation:
                "Kubernetes RollingUpdate boots new v2 pods and waits for their Readiness Probe to pass BEFORE terminating old v1 pods (`maxUnavailable: 0`, `maxSurge: 1`)—maintaining 100% capacity throughout deploys.",
              notice:
                "For low-traffic services, RollingUpdate needs zero duplicate full-fleet infrastructure.",
              code: `strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 0
    maxSurge: 1`,
              activeLines: [2, 4, 5],
              activePacketLabel: "Boot 1 v2 Pod -> Pass Ready -> Retire 1 v1 Pod",
              telemetry: [
                tm("Downtime", "0 sec", "ok"),
                tm("Capacity Min", "100%", "ok"),
                tm("Strategy", "RollingUpdate", "ok"),
              ],
              stages: [
                st("up", "New v2 Pod", "Ready ✓", "done"),
                st("swap", "LB Route", "Shifts Traffic", "active"),
                st("old", "Old v1 Pod", "Graceful Drain", "idle"),
              ],
              stateInspect: [
                kv("max_unavailable", "0", true),
                kv("max_surge", "1"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Blue-Green & Canary Isolate Risky Releases Before 100% Cutover",
              explanation:
                "Blue-Green keeps two identical environments for instant switchover; Canary routes 5% -> 25% -> 100% to v2 while automatically checking error rate & p95 at each step!",
              notice:
                "Canary limits a severe bug's blast radius to 5% of users instead of 100%.",
              code: `strategy:
  canary:
    steps:
      - setWeight: 5
      - pause: { duration: 3m }
      - setWeight: 25
      - pause: { duration: 5m }`,
              activeLines: [2, 4, 5, 6],
              activePacketLabel: "5% Canary -> 3m Metric Check -> 25% -> 100%",
              telemetry: [
                tm("Canary Weight", "5% -> 25%", "ok"),
                tm("Blast Radius", "5% Max", "ok"),
                tm("v2 5xx Rate", "0.0%", "ok"),
              ],
              stages: [
                st("c5", "5% Canary", "3m Clean ✓", "done"),
                st("c25", "25% Canary", "Checking p95...", "active"),
                st("c100", "100% Promote", "Pending", "idle"),
              ],
              stateInspect: [
                kv("canary_weight", "25%", true),
                kv("analysis_status", "PASSING"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Couple Schema Drops With Code Rollouts!",
              explanation:
                "During Rolling or Canary rollouts, v1 and v2 containers run SIMULTANEOUSLY against the same database! Dropping or renaming a column used by v1 crashes half your fleet immediately.",
              notice:
                "Deploy DB migration #1 (add nullable col), deploy code reading/writing both, then drop the old column in release #2.",
              code: `# Phase 1 Migration: Add new column safely (v1 + v2 both happy)
# Phase 2 Code: Read new || old; write both
# Phase 3 Cleanup: Drop old column only after v1 is 100% gone`,
              activeLines: [1, 2, 3],
              activePacketLabel: "Expand-Contract Keeps v1 & v2 DB Compatible ✓",
              telemetry: [
                tm("v1 + v2 Mix", "Zero SQL Errors", "ok"),
                tm("Rollback Safe", "Yes ✓", "ok"),
                tm("Migration Mode", "Expand-Contract", "ok"),
              ],
              stages: [
                st("p1", "Expand Schema", "Both Cols Exist", "done"),
                st("p2", "v1 + v2 Live", "Zero Crashes ✓", "done"),
                st("p3", "Drop Old Col", "Safe in Release #2", "idle"),
              ],
              stateInspect: [
                kv("schema_compat", "v1 & v2 Compatible", true),
                kv("breaking_drop", "Deferred"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-12-readiness-probes-rollbacks",
          moduleNumber: 3,
          title: "Readiness Probes & Rollbacks",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Startup, Readiness & Liveness Probes Prevent Cold-Boot 502s",
              explanation:
                "A Python/Java app takes 4–12 seconds to warm up. `readinessProbe` holds LB traffic back until `/readyz` returns `200`, while `startupProbe` protects slow starters from premature restarts.",
              notice:
                "Sending live user requests to a booting container is the #1 cause of brief 502 spikes during deploys.",
              code: `readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  periodSeconds: 5
  failureThreshold: 2
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 15`,
              activeLines: [1, 2, 5, 6],
              activePacketLabel: "Wait /readyz 200 Before Adding Pod to LB ✓",
              telemetry: [
                tm("Cold 502s", "0", "ok"),
                tm("Probe Period", "5 sec", "ok"),
                tm("Boot Guard", "Active ✓", "ok"),
              ],
              stages: [
                st("boot", "Container Boot", "Loading Models/DB", "done"),
                st("rdy", "/readyz -> 200", "2 Probes Passed", "done"),
                st("lb", "Add to LB Pool", "Receives Traffic ✓", "active"),
              ],
              stateInspect: [
                kv("ready_for_traffic", "true", true),
                kv("startup_502_errors", "0"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Automated Rollback Reverts Failed Release in Under 15 Seconds",
              explanation:
                "When a canary or post-deploy smoke test sees `5xx > 1%` or failing `/readyz` probes, `kubectl rollout undo` (or Argo Rollouts abort) instantly shifts traffic back to the warm previous ReplicaSet!",
              notice:
                "Always roll back to known-good v1 FIRST to stop user bleeding, then debug v2 calmly in staging.",
              code: `- name: Post-Deploy Smoke & Auto Rollback
  run: |
    if ! curl -fsS https://www.roleloop.in/api/health; then
      kubectl rollout undo deployment/roleloop-web
      exit 1
    fi`,
              activeLines: [3, 4, 5],
              activePacketLabel: "Smoke Failed -> Instant Rollback to Warm v1 ✓",
              telemetry: [
                tm("Smoke Probe", "Failed (500)", "bad"),
                tm("Rollback Time", "11 sec", "ok"),
                tm("Prod State", "Restored v1 ✓", "ok"),
              ],
              stages: [
                st("smk", "Smoke Check", "HTTP 500 Detected", "error"),
                st("undo", "rollout undo", "Reverts to sha-v1", "active"),
                st("ok", "Site Healthy", "200 OK Restored", "done", "Safe"),
              ],
              stateInspect: [
                kv("active_revision", "rev 41 (v1 restored)", true),
                kv("mttr_seconds", "11s"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: `terminationGracePeriodSeconds` & `preStop` Hook",
              explanation:
                "Cloud Load Balancers take ~2–3 seconds to propagate pod removal. Adding a `preStop: sleep 5` hook gives the LB time to stop sending new requests BEFORE your server shuts down its listening socket!",
              notice:
                "Combining `preStop: sleep 5` with graceful SIGTERM request draining makes zero-downtime deploys truly airtight.",
              code: `terminationGracePeriodSeconds: 30
lifecycle:
  preStop:
    exec: { command: ["sh", "-c", "sleep 5"] }`,
              activeLines: [1, 3, 4],
              activePacketLabel: "preStop 5s -> LB Drains -> Clean SIGTERM Exit",
              telemetry: [
                tm("LB Drain Sync", "5 sec Buffer", "ok"),
                tm("Reset Sockets", "0", "ok"),
                tm("Zero-Downtime", "Verified ✓", "ok"),
              ],
              stages: [
                st("del", "Pod Terminating", "LB Stops New Conn", "done"),
                st("slp", "preStop sleep 5", "Drains In-Flight", "active"),
                st("end", "SIGTERM", "Clean Exit 0", "done"),
              ],
              stateInspect: [
                kv("grace_period", "30s"),
                kv("in_flight_dropped", "0", true),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 4,
      title: "Kubernetes, Autoscaling & Cloud IaC",
      lessons: [
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-13-k8s-pods-services-ingress",
          moduleNumber: 4,
          title: "Kubernetes Pods, Services & Ingress",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Ingress Routes HTTPS -> Service -> Healthy App Container Pods",
              explanation: "Containers crash and get fresh internal IPs constantly. A Kubernetes `Service` keeps one stable internal address in front of all healthy Pods while `Ingress` handles HTTPS domain names.",
              code: `apiVersion: v1\nkind: Service\nspec:\n  selector: { app: roleloop-web }\n  ports: [{ port: 80, targetPort: 3000 }]`,
              activeLines: [2, 4, 5],
              activePacketLabel: "HTTPS Ingress -> Stable Service -> Healthy Pods ✓",
              telemetry: [tm("Pod Restart", "Auto Replaced ✓"), tm("Stable Address", "Service VIP"), tm("HTTPS TLS", "Ingress Managed")],
              stages: [st("ing", "HTTPS Ingress", "www.roleloop.in", "done"), st("svc", "Cluster Service", "Balances Traffic", "active", "K8S"), st("pod", "3 Healthy Pods", "Port 3000 ✓", "done")],
              stateInspect: [kv("healthy_pods", "3 / 3", true), kv("service_vip", "Stable")],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Run Multiple Pods Across Zones So One Server Reboot Causes Zero Downtime",
              explanation: "Running `replicas: 3` spreads your app across different machines—so if VM #1 restarts for security patches, Pods #2 and #3 serve users seamlessly.",
              code: `spec:\n  replicas: 3  # Survives single node reboot cleanly`,
              activeLines: [2],
              activePacketLabel: "3 Replicas Survive Single Machine Failure Cleanly ✓",
              telemetry: [tm("Replicas", "3 Pods ✓"), tm("SPOF", "Eliminated"), tm("Availability", "99.95%")],
              stages: [st("n1", "Node 1 Reboots", "Pod draining", "error"), st("n2", "Pods 2 & 3", "Serve 100% traffic", "active"), st("ok", "Zero User Impact", "High Availability ✓", "done")],
              stateInspect: [kv("replicas", "3", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Always Set CPU & Memory Limits on Containers",
              explanation: "Without `resources.limits`, one buggy memory-leaking container can starve the whole node and crash neighboring healthy pods!",
              code: `resources:\n  requests: { cpu: "250m", memory: "256Mi" }\n  limits:   { cpu: "1000m", memory: "512Mi" }`,
              activeLines: [2, 3],
              activePacketLabel: "Memory Limits Contain Leaks Cleanly Within One Pod ✓",
              telemetry: [tm("Memory Cap", "512Mi ✓"), tm("Noisy Neighbor", "Contained"), tm("Node Stability", "Protected")],
              stages: [st("req", "Reserved CPU", "250m guaranteed", "done"), st("lim", "Max Cap 512Mi", "Guards cluster", "active"), st("ok", "Cluster Safe", "Isolated ✓", "done")],
              stateInspect: [kv("mem_limit", "512Mi ✓", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-14-autoscaling-hpa",
          moduleNumber: 4,
          title: "Horizontal Pod Autoscaling (HPA)",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Automatically Add Pods When Exam Rush Hits, Shrink Back at Night",
              explanation: "Horizontal Pod Autoscaler watches CPU/requests and scales pods from 2 up to 12 during placement drives—then scales back down at midnight so cloud bills stay tiny!",
              code: `minReplicas: 2\nmaxReplicas: 12\ntargetCPUUtilizationPercentage: 65`,
              activeLines: [1, 2, 3],
              activePacketLabel: "Traffic Spike 65%+ -> Scales 2 Pods to 8 Pods Auto ✓",
              telemetry: [tm("Quiet Hours", "2 Pods (Low $$)"), tm("Exam Rush", "Auto 8+ Pods ✓"), tm("Cooldown", "Smooth scale-down")],
              stages: [st("cpu", "CPU > 65%", "Rush detected", "done"), st("hpa", "Autoscaler", "Boots 4 More Pods!", "active", "SCALE"), st("ok", "Fast p95 Kept", "Handled Peak ✓", "done")],
              stateInspect: [kv("current_pods", "2 -> 8", true), kv("target_cpu", "65%")],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Pair App Autoscaling With Database Connection Pooling",
              explanation: "If 20 new app pods boot up and each opens 20 DB connections (`400` total!), PostgreSQL can run out of connections! Put PgBouncer / Prisma pooling cleanly in between.",
              code: `// Pooler caps Postgres connections safely even as app scales 10x!`,
              activeLines: [1],
              activePacketLabel: "Connection Pooler Protects Postgres During App Scale-Up ✓",
              telemetry: [tm("App Pods", "20"), tm("DB Connections", "Capped cleanly at 40 ✓"), tm("DB Crash Risk", "Zero")],
              stages: [st("app", "20 App Pods", "High concurrency", "done"), st("pool", "PgBouncer Pool", "Reuses 40 DB slots", "active"), st("db", "PostgreSQL Healthy", "Fast Queries ✓", "done")],
              stateInspect: [kv("pgbouncer", "Capped 40 conns", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Set `maxReplicas` Caps to Prevent Surprise Cloud Bills During Attacks",
              explanation: "An infinite DDoS flood without a `maxReplicas` ceiling plus rate limits can spin up 500 costly servers overnight! Combine `maxReplicas` with per-IP rate limiting.",
              code: `# Rate limit bad traffic AT THE EDGE before autoscaling spins pods!`,
              activeLines: [1],
              activePacketLabel: "Edge Rate Limit + maxReplicas Stops Runaway Cloud Bills ✓",
              telemetry: [tm("Bot Flood", "Blocked at Edge ✓"), tm("maxReplicas", "12 Cap"), tm("Cloud Budget", "Protected")],
              stages: [st("bot", "Spam Traffic", "Hits Edge WAF", "error"), st("cap", "429 Block + Cap", "Budget safe", "active"), st("ok", "Real Users Happy", "Cost Protected ✓", "done")],
              stateInspect: [kv("max_replicas", "12 Hard Cap ✓", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-15-terraform-iac",
          moduleNumber: 4,
          title: "Infrastructure as Code (Terraform)",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Define Cloud Databases & Networks in Versioned Code Instead of Clicking Dashboards",
              explanation: "Clicking buttons in cloud consoles is slow and unrepeatable. Writing `terraform` config files creates identical Staging & Production environments in 1 reviewable PR!",
              code: `resource "aws_db_instance" "main" {\n  engine = "postgres"\n  backup_retention_period = 14\n}`,
              activeLines: [1, 2, 3],
              activePacketLabel: "Versioned Infra PR -> Identical Staging & Production ✓",
              telemetry: [tm("Drift", "Zero ✓"), tm("Code Reviewed", "Yes via Git PR"), tm("Disaster Rebuild", "1 Command")],
              stages: [st("hcl", "Infra Code", "main.tf in Git", "done"), st("pln", "terraform plan", "Preview diffs cleanly!", "active"), st("app", "Apply Safe", "Provisioned ✓", "done")],
              stateInspect: [kv("iac_mode", "GitOps PR", true)],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Always Run `terraform plan` First to Catch Accidental Deletions!",
              explanation: "`plan` prints green `+ add`, yellow `~ update`, and RED `- destroy` lines BEFORE touching live infrastructure so you never accidentally delete a production database.",
              code: `# Inspect plan carefully:\n# Plan: 1 to add, 0 to change, 0 to destroy ✓`,
              activeLines: [2],
              activePacketLabel: "Plan Diff Verifies '0 to destroy' Before Touching Cloud ✓",
              telemetry: [tm("To Destroy", "0 ✓"), tm("Preview Step", "Mandatory"), tm("Outage Risk", "Near Zero")],
              stages: [st("chk", "terraform plan", "Checks 0 destroy", "done"), st("rev", "Peer Reviews Plan", "Approves safe diff", "active"), st("ok", "Clean Apply", "Verified ✓", "done")],
              stateInspect: [kv("plan_destroy", "0", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Store Remote State Locked (`Bucket + State Lock`) — Never Local Only!",
              explanation: "Keeping `.tfstate` only on your laptop lets two engineers corrupt cloud state simultaneously. Store encrypted shared remote state with locking enabled.",
              code: `terraform {\n  backend "remote_bucket" { bucket = "roleloop-tf-state"; encrypt = true }\n}`,
              activeLines: [2],
              activePacketLabel: "Encrypted Remote State Lock Prevents Team Collisions ✓",
              telemetry: [tm("State Encrypted", "AES256 ✓"), tm("Concurrent Lock", "Enabled"), tm("Secrets in Git", "Never")],
              stages: [st("lck", "Acquire Lock", "Blocks 2nd apply", "done"), st("up", "Update Infra", "Encrypted state", "active"), st("rel", "Release Lock", "Team Synced ✓", "done")],
              stateInspect: [kv("state_lock", "Enabled & Encrypted ✓", true)],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "devops",
          id: "devops-16-db-backups-cost-guards",
          moduleNumber: 4,
          title: "Automated Backups & Cost Guards",
          codeLang: "bash",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Schedule Daily Encrypted Snapshots + Point-in-Time Recovery (PITR)",
              explanation: "If someone drops a table at 2:14 PM, Point-in-Time Recovery lets you restore the database to `2:13:55 PM` (`5` seconds before the mistake!) cleanly.",
              code: `# Daily automated backup + WAL replay to exact timestamp:\npg_restore_pitr --target-time="2026-12-07T14:13:55Z"`,
              activeLines: [2],
              activePacketLabel: "Point-in-Time WAL Backup Rewinds Exact Mistakes Safely ✓",
              telemetry: [tm("RPO Loss", "< 60 sec ✓"), tm("Retention", "14–30 Days"), tm("Encryption", "AES-256")],
              stages: [st("bak", "Daily Snapshot", "+ WAL Log", "done"), st("test", "Monthly Restore Drill", "Tested on staging!", "active"), st("ok", "Zero Data Panic", "Recoverable ✓", "done")],
              stateInspect: [kv("pitr_enabled", "true", true)],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Practice Restoring From Backup Once a Month (Untested Backups Lie!)",
              explanation: "A nightly backup script failing silently with permissions error for 6 months looks green until emergency day! Monthly automated test restores prove backups actually work.",
              code: `# Cron Monthly Check: Restore latest snapshot -> verify row counts ✓`,
              activeLines: [1],
              activePacketLabel: "Verified Restore Test Guarantees Real Recovery Speed ✓",
              telemetry: [tm("Restore Verified", "Monthly ✓"), tm("Schema Integrity", "100%"), tm("RTO Speed", "< 10 mins")],
              stages: [st("snap", "Fetch Snapshot", "Automated job", "done"), st("rest", "Boot Test DB", "SELECT count(*)", "active"), st("pass", "Verified Healthy", "True Safety ✓", "done")],
              stateInspect: [kv("restore_tested", "Monthly Pass ✓", true)],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Add Cloud Billing Alerts (`50%`, `80%`, `100%`) Early",
              explanation: "Infinite retry loops or unthrottled AI calls can burn monthly budgets overnight. Put billing alerts + API quotas on Day 1.",
              code: `# Alert thresholds: 50% Email -> 80% Chat Ops Warning -> 100% Hard Throttle`,
              activeLines: [1],
              activePacketLabel: "Automated Budget Thresholds Prevent Surprise Invoices ✓",
              telemetry: [tm("Alerts Active", "50/80/100% ✓"), tm("Runaway Risk", "Capped"), tm("Unit Economics", "Healthy")],
              stages: [st("mon", "Cost Monitor", "Watches spend", "done"), st("al", "80% Ping", "Early warning", "active"), st("ok", "Budget Safe", "Controlled ✓", "done")],
              stateInspect: [kv("billing_alerts", "50/80/100% Armed ✓", true)],
            }),
          ],
        },
      ],
    },
  ],
};

export const LEGACY_TOOLS_TRACK: Omit<VisualTrack<AppliedVisualLesson>, "id"> & {
  id: "tools";
} = {
  id: "tools",
  name: "Company Engineering Tools",
  tagline:
    "Visual workflows for Jira specs, Git branching/rebasing, Postman tests & PR Code Reviews",
  color: "yellow",
  modules: [
    {
      moduleNumber: 1,
      title: "Jira Specs & Sprint Sizing",
      lessons: [
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-01-user-stories-ac",
          moduleNumber: 1,
          title: "User Stories & Acceptance Criteria",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Vague Ticket 'Fix Checkout Bug' Fails QA & Causes Rework",
              explanation:
                "A ticket without User Persona, Trigger, Expected Behavior, and Edge Cases forces Backend, Frontend, and QA to guess differently—causing back-and-forth PR rework mid-sprint.",
              notice:
                "Before pulling any ticket into `In Sprint`, confirm every Acceptance Criterion uses testable Given / When / Then outcomes.",
              code: `# BAD Jira Ticket:
key: RL-104
title: Improve checkout API
description: Make sure stock works and return error if bad.`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Ambiguous Ticket -> QA Rework Loop",
              telemetry: [
                tm("Testable AC", "0 Defined", "bad"),
                tm("Edge Cases", "Missing", "bad"),
                tm("Rework Risk", "High", "bad"),
              ],
              stages: [
                st("ba", "Vague Spec", "No HTTP Codes", "error"),
                st("dev", "Dev Guesses", "Returns 500 on 0", "error"),
                st("qa", "QA Rejects", "Bounce Back!", "error", "Rework"),
              ],
              stateInspect: [
                kv("ticket", "RL-104 (Blocked)"),
                kv("ac_count", "0", true),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "2. Given / When / Then Acceptance Criteria Aligns Dev, UI & QA",
              explanation:
                "Writing explicit Given/When/Then criteria turns specs directly into automated unit, Postman, and Playwright assertions!",
              notice:
                "Separate happy-path AC from explicit negative/boundary cases (`qty <= 0`, unauthorized user, out-of-stock).",
              code: `key: RL-104
story: "As a student buyer, I want clear 400 errors on 0 stock"
acceptance_criteria:
  - "Given stock=0, When POST /checkout, Then return HTTP 400 {error:'Out of stock'}"
  - "Given qty=2 & stock=5, When POST /checkout, Then HTTP 201 & stock=3"
  - "Given unauthenticated caller, Then return HTTP 401"`,
              activeLines: [3, 4, 5, 6],
              activePacketLabel: "Given/When/Then -> Direct Test Assertions ✓",
              telemetry: [
                tm("Testable AC", "3 Explicit ✓", "ok"),
                tm("API Contract", "Locked", "ok"),
                tm("QA Alignment", "100%", "ok"),
              ],
              stages: [
                st("po", "Crisp AC", "3 Given/When/Then", "done"),
                st("dev", "Dev Builds", "Exact 400 / 201", "done"),
                st("qa", "QA Verifies", "Passes 1st Try ✓", "active"),
              ],
              stateInspect: [
                kv("ac_checked", "3 / 3", true),
                kv("http_contract", "400 | 201 | 401"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "3. Definition of Ready (DoR) vs Definition of Done (DoD)",
              explanation:
                "DoR gates entry INTO a sprint (mockups linked, API schema agreed, sized). DoD gates moving to Done (unit + integration tests green, peer PR approved, deployed to staging).",
              notice:
                "Never mark a Jira card 'Done' when code only works on `localhost`—verify it passes CI and staging QA first!",
              code: `definition_of_ready: [ac_complete, api_schema_linked, story_points_set]
definition_of_done: [ci_green, peer_review_approved, staging_qa_signed_off]`,
              activeLines: [1, 2],
              activePacketLabel: "DoR -> Sprint Work -> DoD Verified ✓",
              telemetry: [
                tm("DoR Gate", "Passed", "ok"),
                tm("DoD Gate", "CI + QA Signoff", "ok"),
                tm("Ghost Bugs", "Minimized ✓", "ok"),
              ],
              stages: [
                st("dor", "DoR Gate", "Spec Ready ✓", "done"),
                st("dev", "Build + Test", "PR Approved", "done"),
                st("dod", "DoD Gate", "Staging QA OK ✓", "done"),
              ],
              stateInspect: [
                kv("dor_met", "true"),
                kv("dod_met", "true", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-02-story-points-capacity",
          moduleNumber: 1,
          title: "Story Points & Sprint Capacity",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Story Points Measure Complexity + Uncertainty, Not Exact Hours",
              explanation:
                "Use Fibonacci sizing (`1, 2, 3, 5, 8`) relative to a known baseline story: a simple copy tweak is `1 pt`, a standard CRUD endpoint with tests is `3 pts`, and a new OAuth flow is `8 pts`.",
              notice:
                "Fibonacci spacing widens at larger numbers deliberately to reflect growing estimation uncertainty.",
              code: `baseline_reference:
  1_pt: "Update error copy + 1 unit test"
  3_pts: "REST endpoint + validation + migration"
  5_pts: "New UI screen + optimistic cache + E2E"
  13_pts: "TOO BIG -> Split into smaller 2-5 pt stories!"`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "Relative Fibonacci Sizing (1, 2, 3, 5, 8)",
              telemetry: [
                tm("Scale", "Fibonacci", "ok"),
                tm("Max Story", "8 pts Cap", "ok"),
                tm("13+ Action", "Split Vertical", "ok"),
              ],
              stages: [
                st("ref", "Baseline 3pt", "Known Complexity", "done"),
                st("cmp", "Compare New", "Is it bigger/riskier?", "active"),
                st("sz", "Assign 5 pts", "Aligned Team Vote", "done"),
              ],
              stateInspect: [
                kv("story_points", "5", true),
                kv("must_split_above", "8 pts"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Commit Strictly to Historical Team Velocity + PTO Buffer",
              explanation:
                "If your squad completed 24 points across the last 3 sprints and 1 engineer is out 2 days this week, commit to ~20 points—never cram 38 points just to appease a wishlist!",
              notice:
                "Leave ~15% buffer for bug triage, PR reviews, and unexpected production incidents.",
              code: `sprint_capacity:
  avg_velocity: 24
  pto_reduction: -4
  target_commitment: 20
  selected_stories: [RL-101(5), RL-102(3), RL-103(5), RL-104(5), RL-105(2)] # = 20 pts`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "24 Velocity - 4 PTO = 20-Point Safe Commitment ✓",
              telemetry: [
                tm("Avg Velocity", "24 pts", "ok"),
                tm("Committed", "20 pts", "ok"),
                tm("Burnout Risk", "Low ✓", "ok"),
              ],
              stages: [
                st("vel", "3-Sprint Avg", "24 Points", "done"),
                st("buf", "PTO & Reviews", "-4 Points", "done"),
                st("com", "Sprint Scope", "20 Points Locked", "active"),
              ],
              stateInspect: [
                kv("committed_pts", "20 / 20", true),
                kv("overloaded", "false"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Split 13-Point Epics Vertically, Never Horizontally!",
              explanation:
                "Splitting 'DB schema' (Sprint 1) and 'API + UI' (Sprint 2) delivers ZERO testable user value in Sprint 1! Split vertically instead: 'Happy-path checkout for 1 item' (3 pts) + 'Coupons & refunds' (5 pts).",
              notice:
                "Every vertical slice ships end-to-end DB -> API -> UI -> Tests so QA can demo working software every single sprint.",
              code: `# BAD Horizontal Split: Story A = SQL only, Story B = UI only
# GOOD Vertical Split:
#   Slice 1 (3 pts): Basic checkout (DB+API+UI) -> Demoable!
#   Slice 2 (3 pts): Promo code support (DB+API+UI)`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Vertical Slices Ship Working Features Every Sprint ✓",
              telemetry: [
                tm("Slice 1", "3 pts End-to-End", "ok"),
                tm("Demo Ready", "Day 5 ✓", "ok"),
                tm("Integration", "Zero Surprise", "ok"),
              ],
              stages: [
                st("s1", "Vertical Slice 1", "DB+API+UI (3pt)", "done"),
                st("tst", "CI + Tests", "End-to-End Green", "done"),
                st("demo", "Sprint Demo", "Working Flow ✓", "done"),
              ],
              stateInspect: [
                kv("split_axis", "Vertical User Value", true),
                kv("demoable_day_5", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-03-board-states-wip-limits",
          moduleNumber: 1,
          title: "Board States & WIP Limits",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Unlimited 'In Progress' Stalls Every PR at the End of Sprint",
              explanation:
                "When 4 engineers pull 12 tickets into `In Progress` simultaneously and review nobody's PRs, nothing reaches `Done` until Day 9—flooding QA with 12 untested features at once!",
              notice:
                "Stop starting new tickets and start finishing tickets already closest to `Done`.",
              code: `board_columns:
  todo: 8
  in_progress: 12   # <-- 3x over team size! Context switching chaos!
  in_review: 7
  done: 0`,
              activeLines: [3, 4, 5],
              activePacketLabel: "12 WIP -> Thrashing & Zero Completed Stories!",
              telemetry: [
                tm("In Progress", "12 (Too High!)", "bad"),
                tm("Cycle Time", "9.5 days", "bad"),
                tm("Done Count", "0", "bad"),
              ],
              stages: [
                st("ip", "In Progress (12)", "Saturated", "error"),
                st("rev", "In Review (7)", "Stale PRs!", "error"),
                st("qa", "QA / Done (0)", "Starved", "idle"),
              ],
              stateInspect: [
                kv("wip_in_progress", "12 (Limit 4!)", true),
                kv("stories_done", "0"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Enforce Column WIP Limits (`In Progress <= 4`, `In Review <= 3`)",
              explanation:
                "Capping `In Progress` at 1 per engineer and `In Review` at 3 turns bottlenecks visible immediately: when `In Review` hits 3/3, the next engineer reviews an open PR instead of starting fresh code!",
              notice:
                "Walk the Kanban board RIGHT-TO-LEFT during standup (`In Review -> In Progress -> To Do`) to clear finished work first.",
              code: `kanban_wip_limits:
  ready_for_dev: 6
  in_progress: 4    # Max 1 active story per dev
  in_review: 3      # Unblock reviews before pulling new work!
  qa_verify: 3`,
              activeLines: [3, 4],
              activePacketLabel: "WIP Cap Hit -> Team Unblocks Reviews -> Smooth Flow ✓",
              telemetry: [
                tm("WIP Limit", "4 / 4 Respected", "ok"),
                tm("PR Wait", "< 3 hrs", "ok"),
                tm("Cycle Time", "2.1 days", "ok"),
              ],
              stages: [
                st("ip", "In Progress (3/4)", "Focused", "done"),
                st("rev", "In Review (2/3)", "Reviewed Fast", "done"),
                st("done", "Done (6)", "Steady Burn ✓", "active"),
              ],
              stateInspect: [
                kv("standup_walk", "Right-to-Left", true),
                kv("avg_pr_wait", "2.8 hrs"),
              ],
            }),
            aStep({
              tag: "STATE",
              title: "3. Link PRs (`Closes RL-104`) to Auto-Transition Board Cards",
              explanation:
                "Including the Jira story key in branch names (`feat/RL-104-jwt`) and PR descriptions lets GitHub + Jira integrations transition tickets cleanly from `In Progress -> In Review -> Done` automatically.",
              notice:
                "Automated status transitions prevent stale boards where developers forget to drag cards for 3 days.",
              code: `automation:
  on_pr_opened: "Move RL-* -> in_review"
  on_pr_merged_main: "Move RL-* -> qa_verify"
  on_qa_signoff: "Move RL-* -> done"`,
              activeLines: [2, 3, 4],
              activePacketLabel: "PR Open -> Auto Move Card -> Merge -> QA ✓",
              telemetry: [
                tm("Manual Drag", "0 Needed", "ok"),
                tm("Board Accuracy", "100%", "ok"),
                tm("Audit Link", "PR <-> Story", "ok"),
              ],
              stages: [
                st("pr", "PR Opened", "Auto: In Review", "done"),
                st("mrg", "PR Merged", "Auto: QA Verify", "done"),
                st("ok", "QA Signed Off", "Auto: Done ✓", "done"),
              ],
              stateInspect: [
                kv("linked_pr", "#418 (RL-104)", true),
                kv("board_state", "\"qa_verify\""),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-04-bug-triage-blocker-escalation",
          moduleNumber: 1,
          title: "Bug Triage & Blocker Escalation",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Classify Bugs by Severity (P0 Outage vs P1 Flow vs P2 Cosmetic)",
              explanation:
                "Not every bug stops the release! P0 (`Login/Checkout broken for all users` -> fix NOW), P1 (`Broken edge flow with workaround` -> current sprint), P2 (`Tooltip misalignment` -> backlog).",
              notice:
                "Never cry wolf with `P0` on minor spacing tweaks—otherwise real outages get ignored.",
              code: `severity_matrix:
  P0_Critical: "Prod down / data leak / auth broken -> Immediate Hotfix"
  P1_High: "Core flow degraded -> Fix this sprint"
  P2_Medium: "Minor UI glitch -> Prioritize in backlog"`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Triage Matrix -> Accurate SLA Response",
              telemetry: [
                tm("P0 SLA", "< 1 hr Fix", "bad"),
                tm("P1 SLA", "This Sprint", "warn"),
                tm("P2 SLA", "Backlog", "ok"),
              ],
              stages: [
                st("rep", "Bug Filed", "Sentry / QA Report", "done"),
                st("tri", "Triage Gate", "Assign P0/P1/P2", "active"),
                st("act", "Route Work", "Hotfix or Sprint", "idle"),
              ],
              stateInspect: [
                kv("assigned_priority", "\"P1_High\"", true),
                kv("reproducible", "true"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Reproducible Bug Template Saves Hours of Back-and-Forth",
              explanation:
                "A high-signal bug ticket captures Environment (`prod` / `staging`), Exact Steps to Reproduce, Expected vs Actual Result, Network HTTP Status / `requestId`, and Screenshot/HAR trace.",
              notice:
                "Before filing a bug, check DevTools Network + Console so backend vs frontend ownership is obvious immediately.",
              code: `bug_report:
  env: "staging.roleloop.in (Chrome 131)"
  steps: ["1. Login as student", "2. Submit empty repoUrl", "3. Click Save"]
  expected: "Inline 422 message 'Invalid repo URL'"
  actual: "Spinner hangs; Console 500 TypeError"
  request_id: "req_88f1c"`,
              activeLines: [2, 3, 4, 5, 6],
              activePacketLabel: "Repro Steps + request_id -> Root Cause in 2m ✓",
              telemetry: [
                tm("Repro Clarity", "100%", "ok"),
                tm("Trace Link", "req_88f1c", "ok"),
                tm("Bounce Back", "0", "ok"),
              ],
              stages: [
                st("qa", "QA Report", "Steps + req_88f1c", "done"),
                st("dev", "Dev Inspects", "Finds Null Guard", "done"),
                st("fix", "Regression Test", "PR Ready ✓", "active"),
              ],
              stateInspect: [
                kv("request_id", "\"req_88f1c\"", true),
                kv("status_seen", "500 (Expected 422)"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Escalate Blockers Within 4 Hours—Never Silently Stall!",
              explanation:
                "Waiting 3 days until Sprint Demo to say 'I was blocked waiting on API keys' burns half the sprint. Flag `status: Blocked` + tag the unblocking owner in `#standup` within 4 hours!",
              notice:
                "When raising a blocker, state what you already tried and the exact decision or credential needed to unblock.",
              code: `blocker_protocol:
  max_silent_wait_hours: 4
  flag_label: "blocked-external"
  standup_template: "Blocked on [owner] for [exact dependency] -> switching to RL-108 meanwhile"`,
              activeLines: [2, 3, 4],
              activePacketLabel: "4h Escalation Rule -> Zero Silent Sprint Delays ✓",
              telemetry: [
                tm("Max Silent", "4 hours", "ok"),
                tm("Fallback Plan", "Pull Next Story", "ok"),
                tm("Sprint Goal", "Protected ✓", "ok"),
              ],
              stages: [
                st("blk", "Stuck > 2h", "Tries Debug Docs", "done"),
                st("esc", "Hour 4 Flag", "Pings Owner + Moves", "active"),
                st("unb", "Unblocked", "Maintains Velocity ✓", "done"),
              ],
              stateInspect: [
                kv("blocked_hours", "4h Escalated", true),
                kv("backup_story", "RL-108"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 2,
      title: "Git Branching, Rebasing & Code Reviews",
      lessons: [
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-05-feature-branches-commits",
          moduleNumber: 2,
          title: "Feature Branches & Commits",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Branch Off Updated `main` Using Ticket-Scoped Short Names",
              explanation:
                "Never commit directly to `main`! Run `git switch main && git pull --ff-only && git switch -c feat/RL-104-checkout-guard` so every PR maps cleanly to one Jira story and stays small (<300 lines).",
              notice:
                "Long-lived 2-week feature branches accumulate painful merge conflicts—ship small PRs behind feature flags daily.",
              code: `# 1. Sync main without accidental merge commits
git switch main
git pull --ff-only origin main
# 2. Create crisp story-scoped branch
git switch -c feat/RL-104-checkout-guard`,
              activeLines: [2, 3, 5],
              activePacketLabel: "Clean main -> Branch feat/RL-104-checkout-guard",
              telemetry: [
                tm("Branch Scope", "1 Ticket / PR", "ok"),
                tm("PR Size Target", "< 300 lines", "ok"),
                tm("Direct main", "Protected ✓", "ok"),
              ],
              stages: [
                st("main", "origin/main", "Fast-Forward Synced", "done"),
                st("br", "feat/RL-104", "Branched Cleanly", "active"),
                st("pr", "Small PR", "Easy to Review", "idle"),
              ],
              stateInspect: [
                kv("HEAD_branch", "\"feat/RL-104-checkout-guard\"", true),
                kv("base_commit", "synced main"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Write Conventional Commits Explaining WHY, Not Just 'wip'",
              explanation:
                "Commits like `fix: return 400 when cart stock is zero (RL-104)` power automated changelogs, semantic versioning, and instant `git bisect` debugging months later!",
              notice:
                "Prefix commits cleanly: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.",
              code: `# BAD:  git commit -m "wip fix stuff"
# GOOD: Conventional Commit format
git add src/routes/checkout.ts tests/checkout.test.ts
git commit -m "fix(checkout): reject zero-stock orders with 400 (RL-104)"`,
              activeLines: [3, 4],
              activePacketLabel: "Scoped Staging -> Conventional Commit Saved ✓",
              telemetry: [
                tm("Format", "fix(scope): msg", "ok"),
                tm("Ticket Link", "RL-104", "ok"),
                tm("Changelog Auto", "Enabled", "ok"),
              ],
              stages: [
                st("stg", "git add files", "No Junk Files", "done"),
                st("cmt", "git commit", "fix(checkout): ...", "done"),
                st("psh", "git push -u", "Ready for PR", "active"),
              ],
              stateInspect: [
                kv("commit_type", "\"fix\"", true),
                kv("scope", "\"checkout\""),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Commit `.env`, `node_modules` or `git add .` Blindly!",
              explanation:
                "Blindly running `git add .` sweeps `.env` secrets, debug `console.log`s, and binary artifacts into history. Always inspect `git status` and `git diff --staged` before committing!",
              notice:
                "Keep `.gitignore` strict for `.env*`, `dist/`, `.next/`, and `.venv/`.",
              code: `# Always audit staged diff before committing!
git status -s
git diff --staged --stat
# Check .gitignore blocks .env, .next, __pycache__`,
              activeLines: [2, 3],
              activePacketLabel: "Audit git diff --staged Before Commit ✓",
              telemetry: [
                tm("Secrets Staged", "0", "ok"),
                tm("Debug Logs", "0", "ok"),
                tm("Diff Hygiene", "Clean ✓", "ok"),
              ],
              stages: [
                st("st", "git status -s", "Checks Untracked", "done"),
                st("chk", "git diff --staged", "Reviewed Lines", "done"),
                st("ign", ".gitignore", "Blocks .env & build", "done"),
              ],
              stateInspect: [
                kv("staged_secrets", "0", true),
                kv("audit_passed", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-06-interactive-rebase-vs-merge",
          moduleNumber: 2,
          title: "Interactive Rebase vs Merge",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Rebase Replays Your Feature Commits Cleanly Onto Latest `main`",
              explanation:
                "`git rebase origin/main` lifts your feature commits off an outdated parent and replays them cleanly atop the latest `main`—keeping commit history linear and eliminating messy 'Merge branch main into feat' noise!",
              notice:
                "Rebase rewrites commit hashes locally—GREAT for your private feature branch, FORBIDDEN on shared `main`!",
              code: `git fetch origin
git rebase origin/main
# Linear history: main(C1 -> C2) -> feat(F1' -> F2')`,
              activeLines: [1, 2],
              activePacketLabel: "Replay F1, F2 Atop Latest Main (Linear History ✓)",
              telemetry: [
                tm("History Shape", "Clean Linear", "ok"),
                tm("Noise Merges", "0", "ok"),
                tm("Bisect Ready", "Yes ✓", "ok"),
              ],
              stages: [
                st("fch", "git fetch", "Gets C2 on main", "done"),
                st("rbs", "git rebase", "Replays F1 -> F1'", "active"),
                st("tst", "Run Tests", "Verify After Rebase", "idle"),
              ],
              stateInspect: [
                kv("history_mode", "Linear Rebase", true),
                kv("parent_commit", "origin/main (C2)"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Squash Noisy 'typo' Commits With `git rebase -i HEAD~3`",
              explanation:
                "Before opening a PR, tidy 4 micro-commits (`feat`, `fix typo`, `lint`, `forgot test`) into 1–2 crisp logical commits via interactive rebase (`pick` + `squash`/`fixup`).",
              notice:
                "Pushing a clean rebased branch to your own PR requires `git push --force-with-lease` (NEVER blind `--force`!).",
              code: `git rebase -i HEAD~3
# Editor plan:
#   pick   a1b2c3 feat(api): add rate limiter
#   fixup  d4e5f6 fix lint & missing test
git push --force-with-lease`,
              activeLines: [1, 3, 4, 5],
              activePacketLabel: "Squash 3 Commits -> 1 Clean Commit + --force-with-lease",
              telemetry: [
                tm("Commits", "3 -> 1 Clean", "ok"),
                tm("Force Mode", "--force-with-lease", "ok"),
                tm("Reviewer Ease", "High ✓", "ok"),
              ],
              stages: [
                st("int", "rebase -i", "Squash fixups", "done"),
                st("tst", "Re-Run Tests", "Passes Cleanly", "active"),
                st("psh", "force-with-lease", "Safe Remote Check", "done"),
              ],
              stateInspect: [
                kv("squashed_count", "3 -> 1", true),
                kv("push_flag", "--force-with-lease"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: NEVER Rebase Shared Branches (`main` or Collab Branches)!",
              explanation:
                "`--force-with-lease` refuses to overwrite commits someone else pushed since your last fetch. Even better: never rebase `main` or any branch multiple teammates commit to—use regular merge commits or Squash-and-Merge on GitHub!",
              notice:
                "If a rebase goes wrong mid-way, `git rebase --abort` cleanly restores your branch to exact pre-rebase state.",
              code: `# Safe escape hatch mid-rebase:
git rebase --abort
# On GitHub PR merge to main -> use "Squash and merge"`,
              activeLines: [2, 3],
              activePacketLabel: "Never Rebase Shared main; --abort Is Your Safety Net ✓",
              telemetry: [
                tm("Shared Branch", "Never Rebased", "ok"),
                tm("Safety Abort", "git rebase --abort", "ok"),
                tm("Work Lost", "0%", "ok"),
              ],
              stages: [
                st("rule", "Private Branch", "Rebase OK ✓", "done"),
                st("abt", "git rebase --abort", "Safe Escape Hatch", "active"),
                st("main", "Shared main", "Squash Merge Only", "done"),
              ],
              stateInspect: [
                kv("shared_branch_safe", "true", true),
                kv("emergency_undo", "git rebase --abort"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-07-clean-merge-conflict-resolution",
          moduleNumber: 2,
          title: "Clean Merge Conflict Resolution",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Understand `<<<<<<< HEAD`, `=======`, and `>>>>>>>` Markers",
              explanation:
                "Git pauses when two branches edit overlapping lines. Between `<<<<<<< HEAD` and `=======` is YOUR current branch (during `merge`) or target `main` (during `rebase`!); below `=======` is the incoming change.",
              notice:
                "Watch out! During `git rebase`, `HEAD` is `main` and incoming is YOUR commit—opposite of `git merge`!",
              code: `<<<<<<< HEAD
const MAX_RETRIES = 3;   // Main branch increased timeout
=======
const MAX_RETRIES = 5;   // Feature branch added backoff
>>>>>>> feat/RL-108-retry`,
              activeLines: [1, 2, 3, 4, 5],
              activePacketLabel: "Inspect Both Sides Before Choosing or Combining",
              telemetry: [
                tm("Conflict Files", "1 File", "warn"),
                tm("Marker Swap", "Checked Merge vs Rebase", "ok"),
                tm("Auto-Abort", "Available", "ok"),
              ],
              stages: [
                st("mrg", "Overlap Detected", "Git Pauses Safely", "done"),
                st("ed", "Open Conflict", "Compare Both Halves", "active"),
                st("tst", "Test After Fix", "Pending", "idle"),
              ],
              stateInspect: [
                kv("conflict_file", "\"src/retry.ts\"", true),
                kv("action_needed", "Combine or Pick"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Keep Both Intentions Cleanly, Delete Markers & Re-Run Tests!",
              explanation:
                "Often both PRs added valid logic (e.g., two new routes in `catalog.ts` or two imports). Never blindly click 'Accept Current' and wipe a teammate's bugfix! Combine both cleanly, remove all `<<< === >>>` lines, stage, and run tests.",
              notice:
                "Always run `tsc` and tests AFTER resolving conflicts—syntactically clean merges can still break logic!",
              code: `# Resolved cleanly: combine both teammates' intent
const MAX_RETRIES = 5;
const BACKOFF_MS = 250;
# Then stage and verify:
git add src/retry.ts && npm test && git commit`,
              activeLines: [2, 3, 5],
              activePacketLabel: "Combine Both Intents -> Strip Markers -> Run Tests ✓",
              telemetry: [
                tm("Markers Left", "0", "ok"),
                tm("Teammate Fix", "Preserved ✓", "ok"),
                tm("Tests After", "Green ✓", "ok"),
              ],
              stages: [
                st("cmb", "Combine Intent", "No Lost Code", "done"),
                st("tst", "npm test", "All Passing ✓", "done"),
                st("fin", "git add + finish", "Clean Commit", "done"),
              ],
              stateInspect: [
                kv("leftover_markers", "0", true),
                kv("post_merge_tests", "PASSED"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Lockfile Conflicts (`package-lock.json`) Should Be Regenerated!",
              explanation:
                "NEVER hand-edit 4,000 conflicted lines inside `package-lock.json`! Accept one side (`git checkout --ours package-lock.json`) and run `npm install` so npm rebuilds a valid dependency tree cleanly.",
              notice:
                "Broken hand-edited lockfiles silently drop transitive integrity hashes and break CI `npm ci`.",
              code: `# Clean way to resolve package-lock.json conflicts:
git checkout --ours package-lock.json
npm install --package-lock-only
git add package-lock.json`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Regenerate Lockfile via npm Instead of Hand-Editing ✓",
              telemetry: [
                tm("Lockfile Valid", "100% ✓", "ok"),
                tm("npm ci Safe", "Yes", "ok"),
                tm("Time Saved", "15 min", "ok"),
              ],
              stages: [
                st("chk", "checkout --ours", "Pick Base Lock", "done"),
                st("reg", "npm install", "Rebuilds Graph ✓", "done"),
                st("ci", "npm ci Safe", "Hashes Valid ✓", "done"),
              ],
              stateInspect: [
                kv("lockfile_integrity", "Verified by npm", true),
                kv("hand_edited_json", "false"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-08-high-signal-pr-reviews",
          moduleNumber: 2,
          title: "High-Signal PR Reviews",
          codeLang: "yaml",
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Write a PR Summary That Proves What Changed & How You Tested It",
              explanation:
                "Great PR descriptions save reviewers 15 minutes: link the Jira story (`Closes RL-104`), state the root cause in 2 sentences, attach screenshots for UI changes, and list exact test commands run.",
              notice:
                "Self-review your own GitHub 'Files changed' tab BEFORE assigning teammates—you'll catch 80% of stray `console.log`s and missing edge guards yourself.",
              code: `pr_template:
  summary: "Guard POST /checkout when stock=0 with HTTP 400 (Closes RL-104)"
  files_changed: 3
  verification:
    - "npx vitest run tests/checkout.test.ts -> 12/12 passed"
    - "npx tsc --noEmit -> 0 errors"`,
              activeLines: [2, 4, 5, 6],
              activePacketLabel: "Self-Reviewed Diff + Proof -> Fast Peer Approval ✓",
              telemetry: [
                tm("Diff Size", "145 lines", "ok"),
                tm("Proof Attached", "Tests + Types", "ok"),
                tm("Review Cycles", "1 Round", "ok"),
              ],
              stages: [
                st("slf", "Self Review", "Clean 145 Lines", "done"),
                st("pr", "PR Opened", "Proof Attached", "done"),
                st("rev", "Peer Review", "Approved Fast ✓", "active"),
              ],
              stateInspect: [
                kv("diff_lines", "145 (<300 ideal)", true),
                kv("test_evidence", "Attached"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Review for Correctness, Security & Edge Cases—Not Bikeshedding",
              explanation:
                "Focus review comments on high-impact risks: null/zero edge cases, auth/tenant checks, N+1 loops, race conditions, and missing tests. Leave formatting to Prettier/ESLint CI and prefix optional nits with `[nit]`!",
              notice:
                "Critique the code kindly and specifically ('Blocking: missing `tenant_id` filter allows cross-college reads'), never the author.",
              code: `review_checklist:
  blocking:
    - "Auth & tenant_id ownership enforced?"
    - "Error / zero / empty input paths tested?"
    - "No N+1 queries or unclosed transactions?"
  non_blocking:
    - "[nit] Could rename helper to formatStockLabel"`,
              activeLines: [3, 4, 5, 7],
              activePacketLabel: "Distinguish Blocking Risks vs Optional [nit]",
              telemetry: [
                tm("Focus", "Correctness + Sec", "ok"),
                tm("Formatting", "Automated CI", "ok"),
                tm("Clarity", "Blocking vs [nit]", "ok"),
              ],
              stages: [
                st("sec", "Auth/IDOR Check", "Verified ✓", "done"),
                st("edg", "Edge Cases", "1 Blocking Found", "active"),
                st("nit", "Style", "Handled by Lint", "done"),
              ],
              stateInspect: [
                kv("comment_prefix", "\"blocking:\" vs \"nit:\"", true),
                kv("security_verified", "true"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Rubber-Stamp 'LGTM' on a 900-Line Unread Diff!",
              explanation:
                "Approving giant diffs blindly lets production bugs and secrets slip past review. If a PR exceeds ~500 lines, ask to split cleanup refactors from feature logic before merging.",
              notice:
                "Use `Request changes` only for real correctness/security issues; use `Comment` for questions and `[nit]` suggestions.",
              code: `# Guardrail: Split 900-line PR into:
#   PR #1: Refactor helpers (pure move, 0 behavior change)
#   PR #2: Feature logic + unit tests (< 250 lines)`,
              activeLines: [2, 3],
              activePacketLabel: "Split Giant Diffs -> Focused High-Signal Reviews ✓",
              telemetry: [
                tm("Rubber Stamp", "Avoided ✓", "ok"),
                tm("PR #1 + #2", "250 Lines Each", "ok"),
                tm("Defect Catch", "3x Higher", "ok"),
              ],
              stages: [
                st("big", "900-Line PR", "Ask to Split", "error"),
                st("pr1", "PR #1 Refactor", "Zero Logic Change", "done"),
                st("splt", "PR #2 Feature", "Reviewed Thoroughly ✓", "done"),
              ],
              stateInspect: [
                kv("max_reviewable_loc", "~300 lines", true),
                kv("defect_escape_rate", "Low"),
              ],
            }),
          ],
        },
      ],
    },
    {
      moduleNumber: 3,
      title: "Postman Contracts & Sentry Crash Triage",
      lessons: [
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-09-postman-environments-chains",
          moduleNumber: 3,
          title: "Postman Environments & Chains",
          codeLang: "javascript",
          runnableSnippet: `const localEnv = { baseUrl: "http://127.0.0.1:3000", token: "" };
const stagingEnv = { baseUrl: "https://staging.roleloop.in", token: "" };
const envs = { local: localEnv, staging: stagingEnv };

function runLoginAndChain(envName) {
  const env = Object.assign({}, envs[envName]);
  const loginBody = { token: "jwt_eyJ99", sprintId: "sp_42" };
  env.token = loginBody.token;
  env.sprintId = loginBody.sprintId;
  const authHeaders = { Authorization: "Bearer " + env.token };
  return {
    url: env.baseUrl + "/api/sprints/" + env.sprintId,
    headers: authHeaders,
  };
}

console.log("Local chain:", runLoginAndChain("local"));
console.log("Staging chain:", runLoginAndChain("staging"));`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Extract `{{baseUrl}}` & `{{authToken}}` Into Environment Variables",
              explanation:
                "Hardcoding `http://localhost:3000` and raw JWTs inside 30 saved requests breaks the moment you switch from Local Dev to Staging! Define `{{baseUrl}}` and `{{token}}` per Postman Environment.",
              notice:
                "Put secrets in Postman 'Current Value' (local only)—never save real production API keys into shared Git-synced 'Initial Value'!",
              code: `// Request URL uses Environment Variable:
// GET {{baseUrl}}/api/sprints/{{sprintId}}
// Header: Authorization: Bearer {{authToken}}
const url = pm.variables.replaceIn("{{baseUrl}}/api/sprints/{{sprintId}}");`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Environment Switch: Local <-> Staging Seamless ✓",
              telemetry: [
                tm("Hardcoded URLs", "0", "ok"),
                tm("Environments", "Local | Staging", "ok"),
                tm("Secret Sync", "Current Only", "ok"),
              ],
              stages: [
                st("env", "Env: Staging", "baseUrl=staging...", "done"),
                st("sub", "Interpolate", "{{baseUrl}}/api/...", "active"),
                st("snd", "Send Request", "Bearer Attached", "idle"),
              ],
              stateInspect: [
                kv("baseUrl", "\"https://staging.roleloop.in\"", true),
                kv("authToken", "\"[MASKED_CURRENT]\""),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Chain `POST /login` Response Directly Into Next Requests",
              explanation:
                "In the Login request's Post-response script tab, extract `res.token` and `res.sprintId` via `pm.environment.set()`. Every downstream request in the collection automatically uses the fresh JWT!",
              notice:
                "Chaining tokens eliminates manual copy-paste from login responses every 15 minutes when JWTs expire.",
              code: `// Post-response script on POST {{baseUrl}}/api/auth/login
const body = pm.response.json();
pm.environment.set("authToken", body.token);
pm.environment.set("sprintId", body.activeSprintId);`,
              activeLines: [2, 3, 4],
              activePacketLabel: "Login Token -> pm.environment.set -> Next Call ✓",
              telemetry: [
                tm("Manual Copy", "0 Clicks", "ok"),
                tm("Token Chained", "authToken Set", "ok"),
                tm("Collection Run", "Automated", "ok"),
              ],
              stages: [
                st("log", "POST /login", "200 { token }", "done"),
                st("set", "pm.env.set", "Saves authToken", "done"),
                st("nxt", "GET /sprints", "Uses Fresh JWT ✓", "active"),
              ],
              stateInspect: [
                kv("authToken", "\"jwt_eyJ99\"", true),
                kv("sprintId", "\"sp_42\""),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Clear Production Environments & Guard Destructive Runs!",
              explanation:
                "Accidentally running a collection with `DELETE /api/reset` selected against `Production` environment instead of `Local` wipes live data! Color-code Prod red and use read-only tokens for Prod collections.",
              notice:
                "Export clean collections without secret Current Values and run them automatically in CI via Newman / Postman CLI.",
              code: `// Pre-request guard blocks destructive ops on Production env!
if (pm.environment.name === "Production" && pm.request.method === "DELETE") {
  throw new Error("Blocked destructive DELETE on Production environment!");
}`,
              activeLines: [2, 3],
              activePacketLabel: "Pre-Request Safety Guard Blocks Prod DELETE ✓",
              telemetry: [
                tm("Prod Guard", "Active ✓", "ok"),
                tm("Accidental Wipe", "Blocked", "ok"),
                tm("CI Ready", "Newman CLI", "ok"),
              ],
              stages: [
                st("pre", "Pre-Request", "Checks Env Name", "done"),
                st("blk", "Prod + DELETE", "Aborted Safely ✓", "error"),
                st("new", "CI Newman", "Runs Safe Suite", "done"),
              ],
              stateInspect: [
                kv("env_name", "\"Production\""),
                kv("guard_blocked", "true", true),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-10-automated-contract-assertions",
          moduleNumber: 3,
          title: "Automated Contract Assertions",
          codeLang: "javascript",
          runnableSnippet: `function runContractChecks(res) {
  const results = [];
  const check = (name, cond) => results.push({ name, passed: Boolean(cond) });
  check("Status is 201 Created", res.status === 201);
  check("Response time < 200ms", res.responseTime < 200);
  check("JSON includes id & status", typeof res.body.id === "string" && res.body.status === "open");
  check("No passwordHash leaked", !("passwordHash" in res.body));
  return results;
}

const okBody = { id: "st_9", status: "open" };
const badBody = { passwordHash: "leaked" };
console.log("Valid contract:", runContractChecks({ status: 201, responseTime: 42, body: okBody }));
console.log("Broken contract:", runContractChecks({ status: 200, responseTime: 410, body: badBody }));`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Assert Status Codes, Response Latency & Required JSON Shape",
              explanation:
                "Clicking 'Send' and eyeballing JSON misses regressions! Add `pm.test()` scripts checking exact HTTP status (`201` not `200`), latency (`< 200ms`), and exact required field types (`typeof body.id === 'string'`).",
              notice:
                "Always pair positive contract tests (`201` valid body) with negative tests (`400`/`422` bad input and `401` missing auth).",
              code: `pm.test("Creates story with 201 & valid shape", () => {
  pm.response.to.have.status(201);
  pm.expect(pm.response.responseTime).to.be.below(200);
  const body = pm.response.json();
  pm.expect(body.id).to.be.a("string");
});`,
              activeLines: [1, 2, 3, 5],
              activePacketLabel: "pm.test() Verifies Status + SLA + Field Types ✓",
              telemetry: [
                tm("Status Check", "201 Exact", "ok"),
                tm("SLA Budget", "< 200 ms", "ok"),
                tm("Schema Shape", "Verified ✓", "ok"),
              ],
              stages: [
                st("res", "API Response", "201 (42ms)", "done"),
                st("tst", "pm.test()", "3 / 3 Assertions", "active"),
                st("rpt", "Test Report", "100% Pass ✓", "done"),
              ],
              stateInspect: [
                kv("status", "201 === 201", true),
                kv("responseTime", "42ms (< 200ms)"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Assert Negative Guards & Zero Sensitive Data Leaks",
              explanation:
                "Add automated assertions verifying that `GET /users/me` NEVER includes `passwordHash` or `resetToken`, and that `POST /checkout` with `qty: 0` fails with `400` instead of `500`!",
              notice:
                "A `500 Internal Server Error` on bad client input is always a backend validation bug!",
              code: `pm.test("Rejects zero qty with 400 and leaks no hash", () => {
  pm.response.to.have.status(400);
  const body = pm.response.json();
  pm.expect(body).to.not.have.property("passwordHash");
  pm.expect(body.error.code).to.eql("INVALID_QTY");
});`,
              activeLines: [2, 4, 5],
              activePacketLabel: "Negative Contract Test Catches 500 & PII Leaks ✓",
              telemetry: [
                tm("Edge Guard", "HTTP 400 ✓", "ok"),
                tm("Secret Leak", "Asserted Absent", "ok"),
                tm("500 Caught", "In CI Early", "ok"),
              ],
              stages: [
                st("bad", "Send qty=0", "Edge Input", "done"),
                st("chk", "Assert 400", "Matches INVALID_QTY", "done"),
                st("pii", "Leak Scan", "Zero Private Keys ✓", "done"),
              ],
              stateInspect: [
                kv("error.code", "\"INVALID_QTY\"", true),
                kv("passwordHash_present", "false"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Run Your Contract Collection in CI With Newman!",
              explanation:
                "Saved Postman tests rot if nobody runs them! Export the collection JSON into `tests/contracts/` and execute `npx newman run` inside GitHub Actions on every API PR so breaking JSON renames fail before merge.",
              notice:
                "Keep test data setup/cleanup inside collection pre-scripts or seed an ephemeral CI DB so contract suites stay repeatable.",
              code: `# GitHub Actions CI step:
# npx newman run tests/contracts/roleloop-api.postman.json \\
#   --env-var "baseUrl=http://127.0.0.1:3000" --bail`,
              activeLines: [2, 3],
              activePacketLabel: "Newman Runs Contract Suite Automatically on Every PR ✓",
              telemetry: [
                tm("CI Integration", "Newman CLI", "ok"),
                tm("Breaking Rename", "Blocked PR ✓", "ok"),
                tm("Run Time", "6 sec", "ok"),
              ],
              stages: [
                st("ci", "Boot Staging API", "Port 3000", "done"),
                st("nwm", "Newman Run", "28 / 28 Passed ✓", "done"),
                st("gate", "PR Merge Gate", "Breaking Drift Blocked", "done"),
              ],
              stateInspect: [
                kv("assertions_passed", "28 / 28", true),
                kv("bail_on_failure", "true"),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-11-sentry-traces-breadcrumbs",
          moduleNumber: 3,
          title: "Sentry Traces & Breadcrumbs",
          codeLang: "javascript",
          runnableSnippet: `function scrubAndCaptureSentry(event) {
  const safeBreadcrumbs = event.breadcrumbs.map((b) => {
    const cleanData = b.data && b.data.token ? { token: "[REDACTED]" } : b.data;
    return { type: b.type, msg: b.msg, data: cleanData };
  });
  const userObj = { id: event.userId };
  return {
    release: event.release,
    environment: event.environment,
    topFrame: event.frames[0],
    user: userObj,
    breadcrumbs: safeBreadcrumbs,
  };
}

const httpData = { token: "secret-jwt" };
const crumbs = [
  { type: "navigation", msg: "/learn -> /workspace" },
  { type: "http", msg: "POST /api/submit -> 422", data: httpData },
];
console.log(scrubAndCaptureSentry({
  release: "roleloop@sha-9f3a2c",
  environment: "production",
  userId: "u_42",
  frames: ["SubmitButton.tsx:44:12 (TypeError: Cannot read properties of undefined)"],
  breadcrumbs: crumbs,
}));`,
          steps: [
            aStep({
              tag: "CONCEPT",
              title: "1. Source Maps Turn Minified `app.9a3f.js:1:4821` Into Readable TSX Lines",
              explanation:
                "Production JS builds minify code into unreadable 1-line bundles. Uploading Source Maps + setting `release: 'roleloop@sha-9f3a'` during CI builds lets Sentry pinpoint exact unminified TypeScript lines (`SubmitButton.tsx:44`).",
              notice:
                "Upload source maps privately to Sentry and delete `.map` files from public static CDN buckets so source code stays private.",
              code: `Sentry.init({
  dsn: process.env.SENTRY_DSN,
  release: process.env.NEXT_PUBLIC_GIT_SHA,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "Source Maps + Release SHA -> Exact TSX Line 44 ✓",
              telemetry: [
                tm("Stack Read", "Unminified TSX", "ok"),
                tm("Release Tag", "sha-9f3a2c", "ok"),
                tm("Trace Sample", "10%", "ok"),
              ],
              stages: [
                st("min", "Minified Crash", "chunk.js:1:4821", "done"),
                st("map", "Source Map", "Maps to sha-9f3a", "active"),
                st("tsx", "Exact Line", "SubmitButton.tsx:44", "done"),
              ],
              stateInspect: [
                kv("release", "\"roleloop@sha-9f3a2c\"", true),
                kv("resolved_frame", "SubmitButton.tsx:44"),
              ],
            }),
            aStep({
              tag: "TRACE",
              title: "2. Breadcrumbs Reveal the Exact 5 User Actions Before the Crash",
              explanation:
                "A stack trace alone shows WHERE it crashed; Sentry Breadcrumbs show HOW the user got there (`navigated /learn -> /workspace`, `clicked Submit`, `POST /api/submit -> 422`, `TypeError on data.items`).",
              notice:
                "Adding custom breadcrumbs (`Sentry.addBreadcrumb`) around key state changes speeds up reproduction 5x.",
              code: `// Sentry captures trail automatically:
// 14:02:10 navigation  /learn -> /workspace
// 14:02:14 ui.click    button#submit-pr
// 14:02:15 http        POST /api/submit [422]
// 14:02:15 exception   TypeError: Cannot read 'items' of undefined`,
              activeLines: [2, 3, 4, 5],
              activePacketLabel: "4-Step Breadcrumb Trail Pinpoints Missing 422 Null Check",
              telemetry: [
                tm("Repro Steps", "Auto-Captured", "ok"),
                tm("HTTP Context", "422 Returned", "warn"),
                tm("Triage Time", "90 sec", "ok"),
              ],
              stages: [
                st("b1", "Click Submit", "14:02:14", "done"),
                st("b2", "POST -> 422", "No items[] field", "done"),
                st("b3", "TypeError", "Line 44 Crash!", "error"),
              ],
              stateInspect: [
                kv("root_cause", "UI read body.items on 422 error", true),
                kv("affected_users", "14"),
              ],
            }),
            aStep({
              tag: "WATCH OUT",
              title: "3. Watch Out: Scrub Cookies, Tokens & PII in `beforeSend`!",
              explanation:
                "Sentry captures request headers and payload snippets by default! Configure `beforeSend` (and server-side data scrubbing) to strip `Authorization`, `Cookie`, passwords, and emails before events leave your app.",
              notice:
                "Attach pseudonymous `user.id` and `institutionId`—never attach raw passwords or full JWT cookies.",
              code: `beforeSend(event) {
  if (event.request?.headers) {
    delete event.request.headers["authorization"];
    delete event.request.headers["cookie"];
  }
  return event;
}`,
              activeLines: [1, 3, 4],
              activePacketLabel: "beforeSend Scrubs Auth Headers Before Telemetry Leaves ✓",
              telemetry: [
                tm("Auth Scrubbed", "100% ✓", "ok"),
                tm("User Context", "id Only (Safe)", "ok"),
                tm("GDPR / PII", "Compliant", "ok"),
              ],
              stages: [
                st("evt", "Raw Event", "Has auth header", "error"),
                st("scb", "beforeSend()", "Deletes auth/cookie", "done"),
                st("snt", "Sentry Cloud", "Clean Safe Event ✓", "done"),
              ],
              stateInspect: [
                kv("headers.authorization", "DELETED", true),
                kv("user.id", "\"u_42\""),
              ],
            }),
          ],
        },
        {
          kind: "applied",
          domainKind: "tools",
          id: "tools-12-alert-grouping-hotfix-prs",
          moduleNumber: 3,
          title: "Alert Grouping & Hotfix PRs",
          codeLang: "javascript",
          runnableSnippet: `function normalizeFingerprint(errMsg, route) {
  const normalized = errMsg.replace(/\\b[0-9a-f-]{8,}\\b/gi, "<ID>").replace(/\\d+/g, "<N>");
  return route + "::" + normalized;
}

const e1 = normalizeFingerprint("Timeout loading sprint 104 for user 8812", "/api/sprints/:id");
const e2 = normalizeFingerprint("Timeout loading sprint 209 for user 4401", "/api/sprints/:id");
console.log("Same group?", e1 === e2, "| Key:", e1);`,
          steps: [
            aStep({
              tag: "WATCH OUT",
              title: "1. Dynamic IDs in Error Messages Fragment 1 Bug Into 500 Alerts",
              explanation:
                "Throwing `new Error('Failed for user ' + userId)` causes Sentry to treat `user_101` and `user_102` as separate issues—flooding team alerts with 500 notifications for a single bug!",
              notice:
                "Keep error messages static templates and attach dynamic IDs (`userId`, `sprintId`) as structured tags or extras instead.",
              code: `// BAD: splits into 1,000 duplicate Sentry issues!
// throw new Error(\`Failed sprint \${sprintId} for \${userId}\`);
// GOOD: Static message + structured tag + fingerprint
Sentry.setTag("sprint_id", sprintId);
throw new Error("Sprint load failed");`,
              activeLines: [4, 5],
              activePacketLabel: "Static Message + Custom Fingerprint -> 1 Clean Issue ✓",
              telemetry: [
                tm("Issue Count", "1 Grouped (Not 500)", "ok"),
                tm("Event Volume", "500 Combined", "ok"),
                tm("Alert Noise", "-99%", "ok"),
              ],
              stages: [
                st("err", "500 Crashes", "Different userIds", "done"),
                st("fng", "Fingerprint", "Static Key Group", "active"),
                st("iss", "1 Sentry Issue", "Shows 500 Users Hit", "done"),
              ],
              stateInspect: [
                kv("fingerprint", "\"/api/sprints/:id::Timeout\"", true),
                kv("grouped_events", "500 -> 1 Issue"),
              ],
            }),
            aStep({
              tag: "FLOW",
              title: "2. Link Suspect Release Commit -> Ship Targeted Hotfix + Regression Test",
              explanation:
                "Sentry highlights 'First seen in `sha-9f3a2c`' and matches Suspect Commits. Roll back if severe (>5% users), or ship a small `hotfix/` PR that fixes the null guard AND adds a Vitest regression test asserting it never returns!",
              notice:
                "Mark the Sentry issue `Resolved in next release` tied to the PR SHA so Sentry automatically alerts you if it regresses in future deploys.",
              code: `function runHotfixChecklist(errCount, releaseSha) {
  if (errCount > 100) return "1. Rollback prod to prev SHA -> 2. Fix + Test";
  return "1. Ship hotfix PR for " + releaseSha + " + regression test";
}`,
              activeLines: [1, 2, 3],
              activePacketLabel: "Suspect Commit -> Hotfix + Regression Test -> Resolved ✓",
              telemetry: [
                tm("Suspect Commit", "sha-9f3a2c", "ok"),
                tm("Hotfix Size", "12 lines + test", "ok"),
                tm("Regression Check", "Auto-Watched", "ok"),
              ],
              stages: [
                st("sus", "Suspect Commit", "Found in 60s", "done"),
                st("fix", "Hotfix + Test", "PR Reviewed", "done"),
                st("res", "Resolve in Release", "0 New Events ✓", "done"),
              ],
              stateInspect: [
                kv("suspect_sha", "\"sha-9f3a2c\"", true),
                kv("regression_test_added", "true"),
              ],
            }),
            aStep({
              tag: "CONCEPT",
              title: "3. Blameless Postmortem Turns Every Incident Into a Permanent Guardrail",
              explanation:
                "After resolving a P0/P1 outage, write a brief blameless note: Timeline, Root Cause, What Saved Us, and 1–2 concrete engineering action items (e.g., 'Add Zod guard + Newman test on 422').",
              notice:
                "Fix systems and missing CI gates—never blame individuals—so teams report mistakes openly and fast.",
              code: `// Postmortem Action Item Example:
// Trigger: UI crashed reading body.items when API returned 422
// Permanent Guard: Added nullable check + Vitest 422 test in CI`,
              activeLines: [2, 3],
              activePacketLabel: "Incident -> Permanent CI Test & Alert Guardrail ✓",
              telemetry: [
                tm("Blameless?", "Yes ✓", "ok"),
                tm("CI Guard Added", "Regression Test", "ok"),
                tm("Repeat Risk", "Eliminated", "ok"),
              ],
              stages: [
                st("inc", "Outage Closed", "Users Safe", "done"),
                st("root", "Root Cause Doc", "Blameless Timeline", "done"),
                st("pm", "CI Guard Added", "Prevents Repeat ✓", "done"),
              ],
              stateInspect: [
                kv("action_item", "Added 422 regression test", true),
                kv("repeat_prevented", "true"),
              ],
            }),
          ],
        },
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
