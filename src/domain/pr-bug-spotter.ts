import { getDomainEntity, getEntityFieldMeta } from "./expected-vault-entities";
import { ROLE_CATALOG } from "./roles";
import type { PreferredProjectLanguage, RoleId } from "./types";

export interface SeniorPrBugChallenge {
  id: string;
  roleId: RoleId;
  roleLabel: string;
  stackLabel: string;
  prTitle: string;
  filePath: string;
  lines: string[];
  bugLineNumber: number;
  options: [string, string, string];
  correctOptionIndex: 0 | 1 | 2;
  seniorExplanation: string;
}

interface RawPrBugTemplate {
  idSuffix: string;
  stackLabel: string;
  prTitle: string;
  filePath: string;
  lines: string[];
  bugLineNumber: number;
  options: [string, string, string];
  correctOptionIndex: 0 | 1 | 2;
  seniorExplanation: string;
}

function buildBackendChallenges(
  lang: PreferredProjectLanguage | undefined,
  entity: ReturnType<typeof getDomainEntity>
): RawPrBugTemplate[] {
  const endpoint = entity.endpoint;
  const field = entity.field;
  const table = entity.table;
  const fm = getEntityFieldMeta(entity);

  if (lang === "python") {
    return [
      {
        idSuffix: "be-py-guard",
        stackLabel: "Python · FastAPI",
        prTitle: `Validate ${field} before saving ${entity.shortName}`,
        filePath: "app/routes/service.py",
        lines: [
          `@router.post("${endpoint}")`,
          `def create_record(payload: RecordIn, db: Session = Depends(get_db)):`,
          `    ${fm.fieldType === "string" ? `item_ref = payload.${field}  # check blank/empty before query` : `total = payload.${field} / payload.batch_count`}`,
          `    ${fm.fieldType === "string" ? `if len(payload.batch_id) == 0:` : `if payload.batch_count == 0:`}`,
          `        raise HTTPException(status_code=400, detail="Invalid input")`,
          `    return repo.save(db, value=${fm.fieldType === "string" ? "item_ref" : "total"})`,
        ],
        bugLineNumber: 3,
        options: [
          fm.fieldType === "string"
            ? `Missing strip()/empty guard on payload.${field} lets blank strings save directly to the database`
            : `Dividing by payload.batch_count before checking <= 0 triggers a 500 ZeroDivisionError`,
          `The @router.post decorator should be @router.get for database writes`,
          `HTTPException 400 cannot be raised inside a FastAPI route handler`,
        ],
        correctOptionIndex: 0,
        seniorExplanation:
          fm.fieldType === "string"
            ? `Always validate string inputs with non-empty/stripped guards (${fm.badLabel}) so bad payloads return 400 instead of persisting garbage.`
            : "Always guard against zero or negative denominators before dividing so invalid payloads return 400 instead of a 500 crash.",
      },
      {
        idSuffix: "be-py-sqli",
        stackLabel: "Python · FastAPI",
        prTitle: `Lookup ${entity.shortName} status by reference ID`,
        filePath: "app/repositories/lookup.py",
        lines: [
          `def fetch_by_ref(cursor, ref_id: str):`,
          `    if not ref_id.strip():`,
          `        raise ValueError("ref_id required")`,
          `    sql = f"SELECT id, ${field} FROM ${table} WHERE ref_id = '{ref_id}'"`,
          `    cursor.execute(sql)`,
          `    return cursor.fetchone()`,
        ],
        bugLineNumber: 4,
        options: [
          `Calling ref_id.strip() mutates the incoming database cursor`,
          `f-string interpolation builds raw SQL and opens a SQL injection vulnerability`,
          `cursor.fetchone() only works on INSERT statements, not SELECT queries`,
        ],
        correctOptionIndex: 1,
        seniorExplanation:
          "Never interpolate user input directly into SQL strings; always pass bind parameters to cursor.execute.",
      },
      {
        idSuffix: "be-py-auth",
        stackLabel: "Python · FastAPI",
        prTitle: `Allow owner to cancel ${entity.shortName} item`,
        filePath: "app/routes/cancel.py",
        lines: [
          `@router.delete("${endpoint}/{item_id}")`,
          `def cancel_item(item_id: int, db: Session = Depends(get_db)):`,
          `    record = repo.find_by_id(db, item_id)`,
          `    if not record:`,
          `        raise HTTPException(status_code=404, detail="Not found")`,
          `    return repo.mark_cancelled(db, record)`,
        ],
        bugLineNumber: 2,
        options: [
          `The endpoint verifies record existence before returning 404`,
          `repo.mark_cancelled should return HTML instead of JSON`,
          `Missing current_user dependency and ownership check lets any caller delete any item`,
        ],
        correctOptionIndex: 2,
        seniorExplanation:
          "Every mutating route must authenticate the caller and verify resource ownership before modifying data.",
      },
    ];
  }

  if (lang === "java") {
    return [
      {
        idSuffix: "be-java-guard",
        stackLabel: "Java · Spring Boot",
        prTitle: `Add ${field} check in ${entity.shortName} controller`,
        filePath: "src/main/java/com/app/ServiceController.java",
        lines: [
          `@PostMapping("${endpoint}")`,
          `public ResponseEntity<?> process(@RequestBody InputDto req) {`,
          `    if (req.get${field.charAt(0).toUpperCase() + field.slice(1)}() == null)`,
          `        return ResponseEntity.badRequest().body("Missing value");`,
          `    return ResponseEntity.ok(service.applyCharge(req));`,
          `}`,
        ],
        bugLineNumber: 3,
        options: [
          `Only checking == null allows invalid ${field} (${fm.badLabel}) through to applyCharge`,
          `@PostMapping cannot accept a @RequestBody DTO in Spring Boot`,
          `ResponseEntity.badRequest() returns HTTP 500 instead of HTTP 400`,
        ],
        correctOptionIndex: 0,
        seniorExplanation:
          `Null-checking alone lets invalid values (${fm.badLabel}) slip past validation; reject invalid payloads with 400 Bad Request.`,
      },
      {
        idSuffix: "be-java-sqli",
        stackLabel: "Java · Spring Boot",
        prTitle: `Query ${table} records by external key`,
        filePath: "src/main/java/com/app/RecordRepository.java",
        lines: [
          `public List<RecordRow> findByKey(JdbcTemplate jdbc, String key) {`,
          `    if (key == null || key.isBlank()) throw new IllegalArgumentException("blank");`,
          `    String sql = "SELECT id, ${field} FROM ${table} WHERE key = '" + key + "'";`,
          `    return jdbc.query(sql, rowMapper);`,
          `}`,
        ],
        bugLineNumber: 3,
        options: [
          `Throwing IllegalArgumentException on blank input breaks Spring startup`,
          `String concatenation in SQL allows SQL injection instead of using a ? placeholder`,
          `JdbcTemplate.query cannot return a List<RecordRow>`,
        ],
        correctOptionIndex: 1,
        seniorExplanation:
          "Concatenating user input into SQL exposes the database to injection; use parameterized ? placeholders with JdbcTemplate.",
      },
      {
        idSuffix: "be-java-tx",
        stackLabel: "Java · Spring Boot",
        prTitle: `Persist ${entity.shortName} update and audit log`,
        filePath: "src/main/java/com/app/WorkflowService.java",
        lines: [
          `public void completeStep(Long id, String actor) {`,
          `    repo.updateStatus(id, "DONE");`,
          `    auditRepo.insertEntry(id, actor);`,
          `    metrics.increment("step.completed");`,
          `}`,
        ],
        bugLineNumber: 1,
        options: [
          `metrics.increment should run before the database method starts`,
          `repo.updateStatus must always take an integer instead of a string`,
          `Missing @Transactional means a crash in auditRepo leaves partial state committed`,
        ],
        correctOptionIndex: 2,
        seniorExplanation:
          "Wrap multi-write service methods in @Transactional so both the state update and audit record roll back together on failure.",
      },
    ];
  }

  if (lang === "sql") {
    return [
      {
        idSuffix: "be-sql-tx",
        stackLabel: "SQL · Backend Transaction",
        prTitle: `Atomic update for ${table} workflow`,
        filePath: "db/procedures/update_entry.sql",
        lines: [
          `BEGIN;`,
          `UPDATE ${table} SET status = 'CONFIRMED' WHERE id = $1 AND ${fm.sqlValidWhere(field)};`,
          `INSERT INTO audit_events (entity_id, action) VALUES ($1, 'CONFIRMED');`,
          `-- Error path skipped`,
          `SELECT id, status FROM ${table} WHERE id = $1;`,
        ],
        bugLineNumber: 4,
        options: [
          `Using $1 parameter placeholders causes a syntax error in transactions`,
          `Transaction is never committed or rolled back on failure, holding locks open`,
          `SELECT cannot appear after an INSERT statement`,
        ],
        correctOptionIndex: 1,
        seniorExplanation:
          "Every opened transaction must explicitly COMMIT on success and ROLLBACK on error so table locks are not left dangling.",
      },
      {
        idSuffix: "be-sql-null",
        stackLabel: "SQL · Backend Query",
        prTitle: `Fetch pending ${entity.shortName} rows`,
        filePath: "db/queries/pending_rows.sql",
        lines: [
          `SELECT id, ${field}`,
          `FROM ${table}`,
          `WHERE processed_at = NULL`,
          `  AND ${fm.sqlValidWhere(field)}`,
          `LIMIT 50;`,
        ],
        bugLineNumber: 3,
        options: [
          `Comparing = NULL always evaluates to UNKNOWN in SQL instead of using IS NULL`,
          `LIMIT 50 deletes rows older than 50 days`,
          `AND ${fm.sqlValidWhere(field)} must appear before SELECT`,
        ],
        correctOptionIndex: 0,
        seniorExplanation:
          "In SQL, NULL is never equal to anything with =; always use IS NULL to match missing timestamps.",
      },
    ];
  }

  // Default / javascript (TS / Next API)
  return [
    {
      idSuffix: "be-ts-guard",
      stackLabel: "TypeScript · Next API",
      prTitle: `Guard ${field} input on ${endpoint}`,
      filePath: "src/app/api/service/route.ts",
      lines:
        fm.fieldType === "string"
          ? [
              `export async function POST(req: Request) {`,
              `  const val = String((await req.json()).${field} ?? "");`,
              `  if (!val) return Response.json({ error: "Bad" }, { status: 400 });`,
              `  return Response.json({ saved: val.trim() });`,
              `}`,
            ]
          : [
              `export async function POST(req: Request) {`,
              `  const val = Number((await req.json()).${field});`,
              `  if (Number.isNaN(val)) return Response.json({ error: "Bad" }, { status: 400 });`,
              `  return Response.json({ ok: true, ${field}: val });`,
              `}`,
            ],
      bugLineNumber: 3,
      options: [
        fm.fieldType === "string"
          ? `Checking !val misses whitespace-only strings ("   "); trim and check bounds before saving`
          : `Number.isNaN(val) misses invalid range/non-finite values (${fm.badLabel}), letting bad inputs slip through`,
        `await req.json() returns a string instead of an object`,
        `Response.json(...) always sends HTTP 404`,
      ],
      correctOptionIndex: 0,
      seniorExplanation:
        fm.fieldType === "string"
          ? `Validate trimmed string length (${fm.badLabel}) so whitespace-only payloads return HTTP 400 instead of blank records.`
          : `Checking only Number.isNaN lets non-finite or out-of-range values (${fm.badLabel}) pass; enforce strict domain validation before saving.`,
    },
    {
      idSuffix: "be-ts-auth",
      stackLabel: "TypeScript · Next API",
      prTitle: `Update ${entity.shortName} settings via API`,
      filePath: "src/app/api/settings/route.ts",
      lines: [
        `export async function PATCH(req: Request) {`,
        `  const { recordId, ${field} } = await req.json();`,
        `  if (!recordId) return Response.json({ error: "Missing id" }, { status: 400 });`,
        `  const updated = await db.update("${table}", recordId, { ${field} });`,
        `  return Response.json({ ok: true, updated });`,
        `}`,
      ],
      bugLineNumber: 1,
      options: [
        `PATCH handlers cannot read JSON bodies in Next API routes`,
        `Missing session auth & ownership check lets unauthenticated users edit any record`,
        `Returning ok: true breaks browser fetch parsing`,
      ],
      correctOptionIndex: 1,
      seniorExplanation:
        "Always verify the authenticated session and record ownership at the top of every mutating API route.",
    },
    {
      idSuffix: "be-ts-sqli",
      stackLabel: "TypeScript · Next API",
      prTitle: `Search ${table} by filter parameter`,
      filePath: "src/app/api/search/route.ts",
      lines: [
        `export async function GET(req: Request) {`,
        `  const q = new URL(req.url).searchParams.get("q") ?? "";`,
        `  const rows = await db.raw(\`SELECT * FROM ${table} WHERE code = '\${q}'\`);`,
        `  return Response.json({ rows });`,
        `}`,
      ],
      bugLineNumber: 3,
      options: [
        `URLSearchParams.get returns an array instead of a string`,
        `GET routes cannot return JSON arrays`,
        `Interpolating q directly into db.raw SQL enables SQL injection attacks`,
      ],
      correctOptionIndex: 2,
      seniorExplanation:
        "Use parameterized query bindings instead of template-literal interpolation when passing query params into SQL.",
    },
  ];
}

function buildFrontendChallenges(
  entity: ReturnType<typeof getDomainEntity>
): RawPrBugTemplate[] {
  const uiItem = entity.uiItem;
  const field = entity.field;
  const fm = getEntityFieldMeta(entity);
  const endpoint = entity.endpoint;

  return [
    {
      idSuffix: "fe-double-submit",
      stackLabel: "React · TypeScript UI",
      prTitle: `Prevent duplicate requests on "${uiItem}"`,
      filePath: "src/components/ActionForm.tsx",
      lines: [
        `const [loading, setLoading] = useState(false);`,
        `async function handleSubmit() {`,
        `  setLoading(true);`,
        `  await fetch("${endpoint}", { method: "POST", body: JSON.stringify({ ${field} }) });`,
        `  setLoading(false); }`,
        `<button type="button" onClick={handleSubmit}>${uiItem}</button>`,
      ],
      bugLineNumber: 6,
      options: [
        `Missing disabled={loading} lets fast double-clicks fire duplicate POST requests`,
        `useState(false) forces the component to unmount after one click`,
        `fetch() must use method: "GET" when sending JSON payloads`,
      ],
      correctOptionIndex: 0,
      seniorExplanation:
        "Bind disabled={loading} on the submit button and guard inside handleSubmit so double-clicks cannot trigger duplicate writes.",
    },
    {
      idSuffix: "fe-mutate-state",
      stackLabel: "React · TypeScript UI",
      prTitle: `Append newly created ${entity.shortName} item`,
      filePath: "src/components/ItemList.tsx",
      lines: [
        `const [items, setItems] = useState<string[]>([]);`,
        `function addItem(nextLabel: string) {`,
        `  items.push(nextLabel);`,
        `  setItems(items);`,
        `}`,
        `return <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;`,
      ],
      bugLineNumber: 3,
      options: [
        `Array.map cannot render <li> elements inside a <ul>`,
        `Mutating items directly with push() keeps the same array reference so React skips re-rendering`,
        `useState<string[]>([]) should be initialized with null`,
      ],
      correctOptionIndex: 1,
      seniorExplanation:
        "Never mutate React state arrays in place; pass a new copy like setItems((prev) => [...prev, nextLabel]) so React detects the update.",
    },
    {
      idSuffix: "fe-empty-state",
      stackLabel: "React · TypeScript UI",
      prTitle: `Render ${entity.shortName} results list`,
      filePath: "src/components/ResultsPanel.tsx",
      lines: [
        `export function ResultsPanel({ rows }: { rows: Array<{ id: string; ${field}: ${fm.tsType} }> }) {`,
        `  return (`,
        `    <div className="space-y-2">`,
        `      {rows.map((row) => <div key={row.id}>{row.${field}}</div>)}`,
        `    </div>`,
        `  ); }`,
      ],
      bugLineNumber: 4,
      options: [
        `Using row.id as a React key causes a TypeScript compile error`,
        `space-y-2 hides all child elements on desktop screens`,
        `Missing empty-list UI state leaves a blank box when rows.length === 0`,
      ],
      correctOptionIndex: 2,
      seniorExplanation:
        "Always render a clear empty-state message when a list has zero items so users know data loaded cleanly.",
    },
  ];
}

function buildAutoQaChallenges(
  lang: PreferredProjectLanguage | undefined,
  entity: ReturnType<typeof getDomainEntity>
): RawPrBugTemplate[] {
  const endpoint = entity.endpoint;
  const uiItem = entity.uiItem;
  const shortBad = entity.shortBad;
  const fm = getEntityFieldMeta(entity);

  if (lang === "java") {
    return [
      {
        idSuffix: "qa-java-sleep",
        stackLabel: "Java · Selenium",
        prTitle: `Wait for alert after clicking "${uiItem}"`,
        filePath: "src/test/java/tests/ValidationTest.java",
        lines: [
          `driver.findElement(By.id("input-field")).sendKeys("${shortBad}");`,
          `driver.findElement(By.xpath("//button[contains(.,'${uiItem}')]")).click();`,
          `Thread.sleep(2500);`,
          `WebElement alert = driver.findElement(By.cssSelector("[role='alert']"));`,
          `assertTrue(alert.isDisplayed());`,
        ],
        bugLineNumber: 3,
        options: [
          `Brittle Thread.sleep(2500) causes flaky CI failures instead of using WebDriverWait`,
          `By.cssSelector("[role='alert']") is invalid syntax in Selenium`,
          `sendKeys cannot accept strings with spaces`,
        ],
        correctOptionIndex: 0,
        seniorExplanation:
          "Replace fixed Thread.sleep waits with an explicit WebDriverWait(driver, Duration.ofSeconds(5)) until the alert is visible.",
      },
      {
        idSuffix: "qa-java-status",
        stackLabel: "Java · Selenium",
        prTitle: `Verify negative API response for ${endpoint}`,
        filePath: "src/test/java/tests/NegativeApiTest.java",
        lines: [
          `HttpResponse<String> res = client.post("${endpoint}", "{\\"bad\\":true}");`,
          `assertEquals(200, res.statusCode());`,
          `assertTrue(res.body().contains("error"));`,
        ].concat([
          `// Verify validation rejects invalid payload cleanly`,
        ]),
        bugLineNumber: 2,
        options: [
          `Checking res.body().contains("error") throws a NullPointerException`,
          `Asserting status 200 on invalid input lets broken server validation pass CI instead of expecting 400`,
          `HttpResponse<String> only works for GET requests`,
        ],
        correctOptionIndex: 1,
        seniorExplanation:
          "Negative validation tests must assert a 4xx rejection status like 400 Bad Request, never 200 OK.",
      },
      {
        idSuffix: "qa-java-alert",
        stackLabel: "Java · Selenium",
        prTitle: `Assert UI error feedback on bad ${entity.shortName} input`,
        filePath: "src/test/java/tests/UiErrorTest.java",
        lines: [
          `driver.findElement(By.id("input-field")).sendKeys("${shortBad}");`,
          `driver.findElement(By.cssSelector("button[type='submit']")).click();`,
          `String pageTitle = driver.getTitle();`,
          `assertNotNull(pageTitle);`,
        ],
        bugLineNumber: 4,
        options: [
          `By.id("input-field") fails when the page has a submit button`,
          `driver.getTitle() navigates back to the home page`,
          `Asserting only pageTitle skips checking that [role='alert'] is actually visible`,
        ],
        correctOptionIndex: 2,
        seniorExplanation:
          "Always assert that the accessible [role='alert'] banner is visible with a helpful error message, not just that the page still has a title.",
      },
    ];
  }

  if (lang === "python") {
    return [
      {
        idSuffix: "qa-py-sleep",
        stackLabel: "Python · Playwright",
        prTitle: `Wait for validation banner on "${uiItem}"`,
        filePath: "tests/test_validation.py",
        lines: [
          `page.fill("#input-field", "${shortBad}")`,
          `page.get_by_role("button", name="${uiItem}").click()`,
          `time.sleep(3)`,
          `expect(page.locator("[role='alert']")).to_be_visible()`,
        ],
        bugLineNumber: 3,
        options: [
          `Hardcoded time.sleep(3) makes tests slow and flaky instead of relying on Playwright auto-waiting`,
          `get_by_role("button") cannot click submit buttons`,
          `expect(...).to_be_visible() only works in async mode`,
        ],
        correctOptionIndex: 0,
        seniorExplanation:
          "Playwright assertions like expect(locator).to_be_visible() already auto-wait; remove hardcoded time.sleep calls.",
      },
      {
        idSuffix: "qa-py-status",
        stackLabel: "Python · Playwright",
        prTitle: `Reject invalid payload on ${endpoint}`,
        filePath: "tests/test_api_negative.py",
        lines: [
          `res = page.request.post("${endpoint}", data={"${entity.field}": ${fm.invalidJson}})`,
          `assert res.status == 200`,
          `body = res.json()`,
          `assert "error" in body`,
        ],
        bugLineNumber: 2,
        options: [
          `Invalid JSON payloads cannot be serialized in Python dictionaries`,
          `Asserting res.status == 200 on invalid input accepts broken API validation instead of checking 400`,
          `res.json() raises an error unless status is 201`,
        ],
        correctOptionIndex: 1,
        seniorExplanation:
          "Invalid payloads must fail with HTTP 400 (or 422); asserting 200 hides a real API validation bug.",
      },
      {
        idSuffix: "qa-py-alert",
        stackLabel: "Python · Playwright",
        prTitle: `Confirm error state renders for "${shortBad}"`,
        filePath: "tests/test_error_ui.py",
        lines: [
          `page.fill("#input-field", "${shortBad}")`,
          `page.get_by_role("button", name="${uiItem}").click()`,
          `assert page.url.endswith("/workspace") or True`,
          `# Alert check omitted`,
        ],
        bugLineNumber: 3,
        options: [
          `page.fill requires clearing the field twice before typing`,
          `Python Playwright tests cannot use comments starting with #`,
          `Tautology assertion (... or True) never fails and omits [role='alert'] visibility check`,
        ],
        correctOptionIndex: 2,
        seniorExplanation:
          "Never write a tautology assertion or skip checking [role='alert'] visibility on error-path UI tests.",
      },
    ];
  }

  // Default: JS Playwright
  return [
    {
      idSuffix: "qa-js-sleep",
      stackLabel: "JS · Playwright",
      prTitle: `Check error feedback for "${uiItem}"`,
      filePath: "tests/e2e/validation.spec.ts",
      lines: [
        `await page.getByLabel("Input").fill("${shortBad}");`,
        `await page.getByRole("button", { name: "${uiItem}" }).click();`,
        `await page.waitForTimeout(3000);`,
        `await expect(page.locator("[role='alert']")).toBeVisible();`,
      ],
      bugLineNumber: 3,
      options: [
        `Brittle waitForTimeout(3000) wastes CI time and flakes; expect(...).toBeVisible() auto-waits`,
        `getByRole("button") cannot match dynamic button labels`,
        `locator("[role='alert']") throws if the element is visible`,
      ],
      correctOptionIndex: 0,
      seniorExplanation:
        "Remove fixed waitForTimeout calls because Playwright's web-first expect(locator).toBeVisible() automatically retries until ready.",
    },
    {
      idSuffix: "qa-js-status",
      stackLabel: "JS · Playwright",
      prTitle: `Verify ${endpoint} rejects invalid ${entity.field}`,
      filePath: "tests/e2e/api-guard.spec.ts",
      lines: [
        `const res = await request.post("${endpoint}", { data: { ${entity.field}: ${fm.invalidJson} } });`,
        `expect(res.status()).toBe(200);`,
        `const json = await res.json();`,
        `expect(json.error).toBeTruthy();`,
      ],
      bugLineNumber: 2,
      options: [
        `request.post cannot send invalid ${entity.field} inside JSON`,
        `Asserting status 200 on invalid input misses the HTTP 400 validation requirement`,
        `res.json() must be called without await`,
      ],
      correctOptionIndex: 1,
      seniorExplanation:
        `When testing invalid input (${fm.badLabel}), assert expect(res.status()).toBe(400) so bad validation is caught immediately.`,
    },
    {
      idSuffix: "qa-js-alert",
      stackLabel: "JS · Playwright",
      prTitle: `Verify visible alert on ${entity.shortName} form`,
      filePath: "tests/e2e/form-alert.spec.ts",
      lines: [
        `await page.getByLabel("Input").fill("${shortBad}");`,
        `await page.getByRole("button", { name: "${uiItem}" }).click();`,
        `const text = await page.locator("body").textContent();`,
        `expect(text?.length).toBeGreaterThan(0);`,
      ],
      bugLineNumber: 4,
      options: [
        `page.locator("body").textContent() fails in headless browsers`,
        `Filling bad input before clicking submit is invalid order`,
        `Checking body text length > 0 passes even if no [role='alert'] error banner is visible`,
      ],
      correctOptionIndex: 2,
      seniorExplanation:
        "Assert await expect(page.locator(\"[role='alert']\")).toBeVisible() instead of checking generic body text length.",
    },
  ];
}

function buildDataEngChallenges(
  lang: PreferredProjectLanguage | undefined,
  entity: ReturnType<typeof getDomainEntity>
): RawPrBugTemplate[] {
  const table = entity.table;
  const field = entity.field;
  const fm = getEntityFieldMeta(entity);
  const stackLabel =
    lang === "python"
      ? "Data Eng · Python + SQL"
      : lang === "java"
        ? "Data Eng · Java + SQL"
        : "SQL · Data Engineering";

  return [
    {
      idSuffix: "de-is-null",
      stackLabel,
      prTitle: `Filter unarchived rows in ${table}`,
      filePath: "sql/queries/active_records.sql",
      lines: [
        `SELECT id, ${field}, created_at`,
        `FROM ${table}`,
        `WHERE archived_at = NULL`,
        `  AND ${fm.sqlValidWhere(field)}`,
        `LIMIT 100;`,
      ],
      bugLineNumber: 3,
      options: [
        `archived_at = NULL always returns zero rows in SQL; it must be archived_at IS NULL`,
        `LIMIT 100 removes rows from the underlying table`,
        `created_at cannot be selected alongside ${field}`,
      ],
      correctOptionIndex: 0,
      seniorExplanation:
        "SQL three-valued logic evaluates = NULL to UNKNOWN, so you must write IS NULL to find rows with no timestamp.",
    },
    {
      idSuffix: "de-missing-limit",
      stackLabel,
      prTitle: `Export recent ${entity.shortName} ledger entries`,
      filePath: "sql/reports/recent_export.sql",
      lines: [
        `SELECT id, ${field}, created_at`,
        `FROM ${table}`,
        `WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'`,
        `ORDER BY created_at DESC;`,
      ],
      bugLineNumber: 4,
      options: [
        `ORDER BY DESC sorts numbers alphabetically instead of chronologically`,
        `Missing LIMIT lets an unbounded 30-day scan overload database memory and API payloads`,
        `CURRENT_DATE cannot be subtracted by an INTERVAL`,
      ],
      correctOptionIndex: 1,
      seniorExplanation:
        "Always enforce a bounded LIMIT (or keyset pagination) on reporting queries so multi-million-row tables do not OOM the service.",
    },
    {
      idSuffix: "de-constraint",
      stackLabel,
      prTitle: `Create migration for ${table} deduplication`,
      filePath: "sql/migrations/004_table.sql",
      lines: [
        `CREATE TABLE ${table} (`,
        `  id BIGSERIAL PRIMARY KEY,`,
        `  external_ref TEXT,`,
        `  ${field} ${fm.sqlType} NOT NULL`,
        `);`,
      ],
      bugLineNumber: 3,
      options: [
        `BIGSERIAL PRIMARY KEY prevents inserting more than 1,000 rows`,
        `${fm.sqlType} NOT NULL rejects valid values`,
        `Missing NOT NULL and UNIQUE constraint on external_ref allows duplicate/blank keys`,
      ],
      correctOptionIndex: 2,
      seniorExplanation:
        "Enforce NOT NULL and UNIQUE (or a unique index) on external reference keys at the schema level to prevent duplicate records.",
    },
  ];
}

function buildNonCodingChallenges(
  roleId: RoleId,
  entity: ReturnType<typeof getDomainEntity>
): RawPrBugTemplate[] {
  const shortName = entity.shortName;
  const endpoint = entity.endpoint;
  const field = entity.field;
  const fm = getEntityFieldMeta(entity);

  switch (roleId) {
    case "ba":
      return [
        {
          idSuffix: "ba-discount-cap",
          stackLabel: "Business Analysis · BRD",
          prTitle: `Review BRD rules for ${shortName}`,
          filePath: "specs/brd-business-rules.md",
          lines: [
            `1. Actor: Verified user submits ${field} for ${shortName}.`,
            `2. Rule: Discount code subtracts fixed flat amount from total.`,
            `3. Rule: Final payable amount = total - discount_amount.`,
            `4. Output: Confirmation screen displays receipt reference.`,
          ],
          bugLineNumber: 3,
          options: [
            `Missing floor guard allows negative payable amount if discount exceeds total`,
            `Specifying an Actor in line 1 violates BRD formatting`,
            `Receipt references should not be displayed on confirmation screens`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Business rules involving totals must explicitly cap deductions at >= 0 so negative charges never reach billing.",
        },
        {
          idSuffix: "ba-scope-perm",
          stackLabel: "Business Analysis · BRD",
          prTitle: `Approve ${shortName} cancellation workflow`,
          filePath: "specs/brd-permissions.md",
          lines: [
            `1. Trigger: User clicks Cancel on active ${shortName} item.`,
            `2. Action: System marks record cancelled immediately.`,
            `3. Audit: Timestamp is stored in history log.`,
            `4. Notification: Confirmation toast shown to caller.`,
          ],
          bugLineNumber: 2,
          options: [
            `Storing a timestamp in history log slows down the UI`,
            `Missing ownership/role permission check and cut-off window rule before cancelling`,
            `Confirmation toasts should never appear after cancellations`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "Every state-changing BRD rule must define who is authorized to trigger it and under what business cut-off conditions.",
        },
      ];

    case "po":
      return [
        {
          idSuffix: "po-ambiguous-ac",
          stackLabel: "Product Owner · User Story",
          prTitle: `Review Acceptance Criteria for ${shortName}`,
          filePath: "stories/sprint-ac.md",
          lines: [
            `Story: As a user, I want to submit ${field} on ${shortName}.`,
            `AC-1: Given valid input, When I click Submit, Then record saves.`,
            `AC-2: The screen should load fast and look nice for everyone.`,
            `AC-3: Given ${entity.shortBad}, Then show HTTP 400 error message.`,
          ],
          bugLineNumber: 3,
          options: [
            `Using Given/When/Then format is discouraged for Product Owners`,
            `AC-3 should never mention HTTP error behavior`,
            `Ambiguous AC ("load fast and look nice") is untestable by QA without clear metrics`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "Replace subjective words like 'fast' or 'nice' with measurable acceptance criteria such as '< 300ms p95 and 360px responsive'.",
        },
        {
          idSuffix: "po-missing-negative",
          stackLabel: "Product Owner · User Story",
          prTitle: `Sign off story criteria for ${endpoint}`,
          filePath: "stories/edge-cases.md",
          lines: [
            `Story: Enable ${entity.action}.`,
            `AC-1: Given valid ${field}, Then return success state.`,
            `AC-2: Given repeat user, Then prefill previous value.`,
            `AC-3: Out of scope: Export to PDF.`,
          ],
          bugLineNumber: 2,
          options: [
            `Only happy-path AC is listed; missing negative/error criteria for ${entity.shortBad}`,
            `Listing out-of-scope items causes scope creep`,
            `Prefilling previous values breaks mobile keyboards`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Always pair happy-path acceptance criteria with at least one negative/failure criterion so engineers and QA handle bad inputs consistently.",
        },
      ];

    case "manual_qa":
      return [
        {
          idSuffix: "mqa-repro",
          stackLabel: "Manual QA · Bug Report",
          prTitle: `Audit bug ticket on ${shortName}`,
          filePath: "qa/bug-report.md",
          lines: [
            `Title: ${shortName} form broken sometimes`,
            `Severity: High`,
            `Steps: Open page and try submitting something.`,
            `Expected: Should work properly without errors.`,
          ],
          bugLineNumber: 3,
          options: [
            `Marking severity as High is never allowed for form bugs`,
            `Vague reproduction steps ("try submitting something") with no exact input or actual result make the bug unreproducible`,
            `Bug tickets should omit the Expected outcome`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "A reproducible bug ticket must state exact step-by-step inputs, actual behavior observed, and expected behavior.",
        },
        {
          idSuffix: "mqa-360px",
          stackLabel: "Manual QA · Test Execution",
          prTitle: `Sign off test run for ${shortName}`,
          filePath: "qa/test-execution.md",
          lines: [
            `TC-01: Happy path submit on 1440px desktop — PASS`,
            `TC-02: Invalid input (${entity.shortBad}) shows error — PASS`,
            `TC-03: Mobile 360px viewport overflow check — SKIPPED (time constraint)`,
            `Status: Ready for Release`,
          ],
          bugLineNumber: 3,
          options: [
            `1440px desktop tests must always fail before release`,
            `Testing invalid input is unnecessary if happy path passed`,
            `Skipping 360px mobile overflow verification risks broken buttons/scroll on real phones`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "Never mark a UI feature ready for release while mobile 360px layout and overflow checks are skipped.",
        },
      ];

    case "ui_ux":
      return [
        {
          idSuffix: "ux-360-overflow",
          stackLabel: "UI/UX · Responsive Spec",
          prTitle: `Review mobile layout spec for ${shortName}`,
          filePath: "design/mobile-spec.md",
          lines: [
            `Layout: 3-column summary card grid (fixed min-width: 240px per card).`,
            `Breakpoint: Tested on 1280px desktop frame.`,
            `Empty State: Shows friendly helper text + primary CTA.`,
            `Error State: Displays inline [role='alert'] banner above submit.`,
          ],
          bugLineNumber: 1,
          options: [
            `Fixed min-width 240px x 3 columns overflows 360px mobile viewports unless stacked/wrapped`,
            `Showing a primary CTA in empty state confuses users`,
            `Inline error banners should never use role='alert'`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Multi-column desktop cards must stack to 1 column or wrap cleanly on 360px screens to prevent horizontal overflow.",
        },
        {
          idSuffix: "ux-missing-states",
          stackLabel: "UI/UX · Interaction Spec",
          prTitle: `Check async button spec for "${entity.uiItem}"`,
          filePath: "design/states-spec.md",
          lines: [
            `Default: Primary indigo button "${entity.uiItem}".`,
            `Hover: Darkens background by 10%.`,
            `Loading/Error: Reuse default state until page reloads.`,
            `Success: Redirects to confirmation summary.`,
          ],
          bugLineNumber: 3,
          options: [
            `Darkening button background on hover lowers accessibility`,
            `Missing disabled loading state and inline error state leaves users double-clicking when API fails`,
            `Confirmation summaries should not appear after success`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "Every async UI flow needs explicit disabled loading feedback and a clear non-destructive error state.",
        },
      ];

    case "designer":
      return [
        {
          idSuffix: "des-200-error",
          stackLabel: "Solution Design · API Contract",
          prTitle: `Review API contract for ${endpoint}`,
          filePath: "architecture/api-contract.md",
          lines: [
            `POST ${endpoint}`,
            `Request: { "${field}": ${fm.tsType} }`,
            `Validation Failure: HTTP 200 OK { "success": false, "msg": "bad" }`,
            `Success Response: HTTP 201 Created { "id": "string" }`,
          ],
          bugLineNumber: 3,
          options: [
            `POST endpoints should not return HTTP 201 on creation`,
            `Returning JSON objects from POST breaks REST clients`,
            `Returning HTTP 200 OK on validation failure violates HTTP semantics instead of 400 Bad Request`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "API contracts must return proper 4xx status codes (like 400 Bad Request) on validation errors so clients and monitors detect failures.",
        },
        {
          idSuffix: "des-idempotency",
          stackLabel: "Solution Design · Architecture",
          prTitle: `Review retry safety for ${endpoint}`,
          filePath: "architecture/retry-flow.md",
          lines: [
            `1. Client sends POST ${endpoint} on user tap.`,
            `2. Network times out after 5s; client auto-retries POST.`,
            `3. Server inserts a new row on every request with no idempotency key.`,
            `4. Database commits row and emits completion event.`,
          ],
          bugLineNumber: 3,
          options: [
            `Without an idempotency key, network retries create duplicate transactions/records`,
            `Client timeouts should be set to 0ms`,
            `Emitting a completion event after commit is unsafe`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Mutating endpoints exposed to client retries must enforce an idempotency key so retried requests do not duplicate writes.",
        },
      ];

    case "scrum_master":
      return [
        {
          idSuffix: "sm-dod",
          stackLabel: "Scrum Master · Sprint Board",
          prTitle: `Review Sprint Closure checklist for ${shortName}`,
          filePath: "sprint/definition-of-done.md",
          lines: [
            `1. Developer opened PR for ${endpoint}.`,
            `2. Story moved directly from In Progress to Done.`,
            `3. QA edge-case verification and PR review skipped to hit velocity target.`,
            `4. Demo slide prepared for sprint review.`,
          ],
          bugLineNumber: 3,
          options: [
            `Preparing a demo slide violates sprint ceremony rules`,
            `Bypassing QA verification and peer review to inflate velocity ships defects into production`,
            `Developers should not open PRs for API endpoints`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "Never waive Definition-of-Done gates like peer review and QA verification just to hit a sprint velocity number.",
        },
        {
          idSuffix: "sm-retro",
          stackLabel: "Scrum Master · Retro Action",
          prTitle: `Audit Sprint Retro action items`,
          filePath: "sprint/retro-actions.md",
          lines: [
            `Problem: Unclear ${shortName} specs delayed Backend by 2 days.`,
            `Action: "Everyone should communicate better next sprint."`,
            `Review Cadence: Check status at next sprint mid-point.`,
            `Blocker Log: Updated on internal sprint board.`,
          ],
          bugLineNumber: 2,
          options: [
            `Updating the blocker log on the sprint board slows teams down`,
            `Reviewing action items mid-sprint is too frequent`,
            `Vague retro action lacks a specific owner, concrete fix, and target date`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "Action items must name one owner, one concrete process change, and a due date so the same blocker does not repeat.",
        },
      ];

    case "test_lead":
      return [
        {
          idSuffix: "tl-p1-open",
          stackLabel: "Test Lead · Release Sign-Off",
          prTitle: `Review QA sign-off gate for ${shortName}`,
          filePath: "qa/release-signoff.md",
          lines: [
            `Unit Tests: 24/24 passing.`,
            `Open Defects: 2 P1 crash bugs on ${endpoint} deferred without workaround.`,
            `Regression Suite: Smoke suite executed on staging.`,
            `Decision: QA Sign-Off APPROVED for Production.`,
          ],
          bugLineNumber: 2,
          options: [
            `Approving production release with open P1 crash bugs violates release quality gates`,
            `Having 24 unit tests pass is insufficient without 1,000 unit tests`,
            `Smoke suites must never run on staging`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Release sign-off must block production deployment whenever unresolved P1 crash defects exist without an approved fix.",
        },
        {
          idSuffix: "tl-mocks-only",
          stackLabel: "Test Lead · Test Strategy",
          prTitle: `Audit sprint test coverage for ${shortName}`,
          filePath: "qa/test-strategy.md",
          lines: [
            `Scope: End-to-end validation of ${endpoint}.`,
            `Coverage: Happy-path mocked unit tests only; negative 400 & mobile 360px skipped.`,
            `Owner: QA Team.`,
            `Target: Complete before sprint freeze.`,
          ],
          bugLineNumber: 2,
          options: [
            `Assigning an owner to the test plan is redundant`,
            `Relying solely on happy-path mocks misses real integration, 400 validation, and 360px UI bugs`,
            `Sprint freezes should happen after production release`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "A release test strategy must cover negative API error paths, real integration behavior, and responsive 360px UI checks.",
        },
      ];

    case "security":
      return [
        {
          idSuffix: "sec-idor",
          stackLabel: "AppSec · Security Review",
          prTitle: `Audit authorization on ${endpoint}`,
          filePath: "security/auth-review.ts",
          lines: [
            `export async function loadProfile(req: Request) {`,
            `  const { targetUserId } = await req.json();`,
            `  // Trusts targetUserId directly without checking session.userId`,
            `  return db.findSensitiveRecord(targetUserId);`,
            `}`,
          ],
          bugLineNumber: 3,
          options: [
            `Reading JSON from a Request breaks TLS encryption`,
            `Returning a database record from a helper function leaks memory`,
            `Trusting client-supplied targetUserId without session ownership check creates an IDOR vulnerability`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "Always derive or verify the caller's identity from the signed server session to prevent Insecure Direct Object Reference (IDOR) leaks.",
        },
        {
          idSuffix: "sec-pii-log",
          stackLabel: "AppSec · PII Audit",
          prTitle: `Review error logging for ${shortName}`,
          filePath: "security/logger-check.ts",
          lines: [
            `try {`,
            `  await submitPayload(userPayload);`,
            `} catch (err) {`,
            `  console.error("Failed request:", { payload: userPayload, err });`,
            `}`,
          ],
          bugLineNumber: 4,
          options: [
            `Logging full userPayload in error logs exposes raw PII and auth secrets in plaintext`,
            `try/catch blocks disable HTTPS validation`,
            `submitPayload must never be awaited inside a try block`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Mask or strip sensitive PII, tokens, and secrets before writing request payloads to application logs.",
        },
      ];

    case "devops":
      return [
        {
          idSuffix: "ops-rollback",
          stackLabel: "DevOps · Release Pipeline",
          prTitle: `Review deploy stage for ${shortName}`,
          filePath: "ci/deploy-pipeline.yml",
          lines: [
            `steps:`,
            `  - name: build_and_push`,
            `  - name: apply_db_migration`,
            `  - name: deploy_prod # No health-check or rollback step on failure`,
          ],
          bugLineNumber: 4,
          options: [
            `Running build_and_push before deploy is backwards`,
            `Deploying to production with no post-deploy health check or automated rollback risks extended outages`,
            `Database migrations should run after users complain`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "Production deploy pipelines must verify /health readiness and automatically roll back on failed checks.",
        },
        {
          idSuffix: "ops-secrets",
          stackLabel: "DevOps · Pipeline Security",
          prTitle: `Audit CI environment config`,
          filePath: "ci/env-config.yml",
          lines: [
            `env:`,
            `  NODE_ENV: production`,
            `  DB_PASSWORD: "prod_live_password_9482"`,
            `  continue_on_test_error: false`,
          ],
          bugLineNumber: 3,
          options: [
            `Setting NODE_ENV to production disables API routes`,
            `Stopping CI when tests fail (continue_on_test_error: false) is wrong`,
            `Hardcoding plaintext DB_PASSWORD in repository YAML leaks production credentials`,
          ],
          correctOptionIndex: 2,
          seniorExplanation:
            "Never commit plaintext secrets in pipeline files; inject them at runtime from an encrypted secret manager.",
        },
      ];

    case "prod_ops":
    default:
      return [
        {
          idSuffix: "sre-blind-restart",
          stackLabel: "Prod Ops / SRE · Runbook",
          prTitle: `Review P0 incident runbook for ${shortName}`,
          filePath: "runbooks/p0-5xx-spike.md",
          lines: [
            `1. Alert fires: HTTP 500 rate > 5% on ${endpoint}.`,
            `2. Action: Immediately restart prod server without capturing logs or checking recent deploy.`,
            `3. Monitor: Watch error chart for 5 minutes.`,
            `4. Close ticket once CPU drops.`,
          ],
          bugLineNumber: 2,
          options: [
            `Restarting blindly destroys in-memory diagnostics and skips checking/rolling back a bad deploy`,
            `Alerting when 500 rate exceeds 5% is too sensitive`,
            `Watching error charts for 5 minutes wastes incident time`,
          ],
          correctOptionIndex: 0,
          seniorExplanation:
            "Capture logs/metrics and inspect recent deploys for a clean rollback before restarting instances so root-cause evidence is preserved.",
        },
        {
          idSuffix: "sre-alert-threshold",
          stackLabel: "Prod Ops / SRE · Telemetry",
          prTitle: `Review alert policy for ${shortName}`,
          filePath: "monitoring/alerts.md",
          lines: [
            `Service: ${shortName} API`,
            `Metric: HTTP 5xx error percentage on ${endpoint}`,
            `Trigger: Fire P0 page only when error rate hits 100% for 30 minutes.`,
            `Escalation: On-call SRE channel.`,
          ],
          bugLineNumber: 3,
          options: [
            `Tracking HTTP 5xx percentage on ${endpoint} is unnecessary`,
            `Waiting for 100% failure for 30 minutes lets partial outages silently burn users before alerting`,
            `Paging an on-call SRE for P0 outages is bad practice`,
          ],
          correctOptionIndex: 1,
          seniorExplanation:
            "Set actionable SLO burn alerts (e.g., > 2% 5xx for 3 minutes) so SRE catches regressions long before 100% downtime.",
        },
      ];
  }
}

export function getPrBugSpotterChallenge(params: {
  projectNumber: number;
  roleId: RoleId;
  preferredLanguage?: PreferredProjectLanguage;
  workingDay?: number;
  challengeOffset?: number;
}): SeniorPrBugChallenge {
  const { projectNumber, roleId, preferredLanguage, workingDay = 1, challengeOffset = 0 } = params;
  const entity = getDomainEntity(projectNumber);
  const roleLabel = ROLE_CATALOG[roleId]?.name ?? "Engineer";

  let pool: RawPrBugTemplate[];
  if (roleId === "backend") {
    pool = buildBackendChallenges(preferredLanguage, entity);
  } else if (roleId === "frontend") {
    pool = buildFrontendChallenges(entity);
  } else if (roleId === "auto_qa") {
    pool = buildAutoQaChallenges(preferredLanguage, entity);
  } else if (roleId === "data_eng") {
    pool = buildDataEngChallenges(preferredLanguage, entity);
  } else {
    pool = buildNonCodingChallenges(roleId, entity);
  }

  const rawIdx = projectNumber + workingDay + challengeOffset - 1;
  const idx = ((rawIdx % pool.length) + pool.length) % pool.length;
  const chosen = pool[idx] ?? pool[0];

  return {
    id: `p${projectNumber}-${roleId}-${chosen.idSuffix}`,
    roleId,
    roleLabel,
    stackLabel: chosen.stackLabel,
    prTitle: chosen.prTitle,
    filePath: chosen.filePath,
    lines: chosen.lines,
    bugLineNumber: chosen.bugLineNumber,
    options: chosen.options,
    correctOptionIndex: chosen.correctOptionIndex,
    seniorExplanation: chosen.seniorExplanation,
  };
}
