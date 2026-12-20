export interface LineExplanation {
  summary: string;
  roleTag: string;
}

export interface SnippetLineExplanation extends LineExplanation {
  lineNumber: number;
  code: string;
}

function normalizeLang(language?: string): string {
  const raw = (language ?? "").trim().toLowerCase();
  if (raw === "js" || raw === "jsx" || raw === "ts" || raw === "tsx" || raw === "typescript") {
    return "javascript";
  }
  if (raw === "py") return "python";
  return raw;
}

function stripTrailingSemicolon(s: string): string {
  return s.replace(/;+\s*$/, "").trim();
}

function extractQuotedText(s: string): string | null {
  const m = s.match(/["'`]([^"'`]{1,60})["'`]/);
  return m ? m[1] : null;
}

function explainSqlLine(trimmed: string): LineExplanation | null {
  const upper = trimmed.toUpperCase();

  if (/^EXPLAIN\s+ANALYZE\b/i.test(trimmed) || /^EXPLAIN\b/i.test(trimmed)) {
    return {
      roleTag: "SQL Plan",
      summary:
        "Asks the database to show its step-by-step execution plan and timing instead of only returning rows.",
    };
  }

  const createTable = trimmed.match(/^CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_][\w.]*)/i);
  if (createTable) {
    return {
      roleTag: "SQL Table",
      summary: `Creates a new database table named '${createTable[1]}' to store structured rows.`,
    };
  }

  const createIndex = trimmed.match(
    /^CREATE\s+(?:UNIQUE\s+)?INDEX(?:\s+IF\s+NOT\s+EXISTS)?\s+([A-Za-z_][\w]*)\s+ON\s+([A-Za-z_][\w.]*)/i
  );
  if (createIndex) {
    return {
      roleTag: "SQL Index",
      summary: `Creates a fast lookup index named '${createIndex[1]}' on table '${createIndex[2]}' so searches run much faster.`,
    };
  }

  const insertMatch = trimmed.match(/^INSERT\s+INTO\s+([A-Za-z_][\w.]*)/i);
  if (insertMatch) {
    return {
      roleTag: "SQL Write",
      summary: `Inserts a new record into the '${insertMatch[1]}' table.`,
    };
  }

  if (/^VALUES\s*\(/i.test(trimmed)) {
    return {
      roleTag: "SQL Write",
      summary: "Supplies the exact data values to store in the new row.",
    };
  }

  const updateMatch = trimmed.match(/^UPDATE\s+([A-Za-z_][\w.]*)/i);
  if (updateMatch) {
    return {
      roleTag: "SQL Write",
      summary: `Updates existing rows in the '${updateMatch[1]}' table.`,
    };
  }

  const deleteMatch = trimmed.match(/^DELETE\s+FROM\s+([A-Za-z_][\w.]*)/i);
  if (deleteMatch) {
    return {
      roleTag: "SQL Write",
      summary: `Removes matching rows from the '${deleteMatch[1]}' table.`,
    };
  }

  const cteMatch = trimmed.match(/^WITH\s+([A-Za-z_][\w]*)\s+AS\s*\(/i);
  if (cteMatch) {
    return {
      roleTag: "SQL CTE",
      summary: `Defines a temporary named result table called '${cteMatch[1]}' that the query below can read from.`,
    };
  }

  if (/^SELECT\b/i.test(trimmed)) {
    const fromMatch = trimmed.match(/\bFROM\s+([A-Za-z_][\w.]*)/i);
    const whereMatch = trimmed.match(/\bWHERE\s+(.+?)(?:\s+(?:ORDER|GROUP|LIMIT)\b|;|$)/i);
    const selectColsMatch = trimmed.match(/^SELECT\s+(.+?)(?:\s+FROM\b|$)/i);
    const cols = selectColsMatch ? stripTrailingSemicolon(selectColsMatch[1]) : "columns";
    if (fromMatch && whereMatch) {
      return {
        roleTag: "SQL Query",
        summary: `Reads ${cols} from '${fromMatch[1]}' keeping only rows where ${stripTrailingSemicolon(whereMatch[1])}.`,
      };
    }
    if (fromMatch) {
      return {
        roleTag: "SQL Query",
        summary: `Picks ${cols} to display from the '${fromMatch[1]}' table.`,
      };
    }
    return {
      roleTag: "SQL Query",
      summary: `Picks the exact columns or calculations (${cols}) to include in the result.`,
    };
  }

  const fromOnly = trimmed.match(/^FROM\s+([A-Za-z_][\w.]*)/i);
  if (fromOnly) {
    return {
      roleTag: "SQL Source",
      summary: `Starts reading rows from the '${fromOnly[1]}' table.`,
    };
  }

  const joinMatch = trimmed.match(
    /^(?:(LEFT|RIGHT|INNER|FULL|CROSS)\s+)?JOIN\s+([A-Za-z_][\w.]*)(?:\s+(?:AS\s+)?[A-Za-z_][\w]*)?(?:\s+ON\s+(.+?))?;?$/i
  );
  if (joinMatch) {
    const kind = joinMatch[1] ? `${joinMatch[1].toLowerCase()} ` : "";
    const table = joinMatch[2];
    const onClause = joinMatch[3] ? ` matching ${stripTrailingSemicolon(joinMatch[3])}` : "";
    return {
      roleTag: "SQL Join",
      summary: `Combines rows using a ${kind}join with the '${table}' table${onClause}.`,
    };
  }

  const whereOnly = trimmed.match(/^WHERE\s+(.+?);?$/i);
  if (whereOnly) {
    return {
      roleTag: "SQL Filter",
      summary: `Filters rows so only records where ${stripTrailingSemicolon(whereOnly[1])} are kept.`,
    };
  }

  const groupMatch = trimmed.match(/^GROUP\s+BY\s+(.+?);?$/i);
  if (groupMatch) {
    return {
      roleTag: "SQL Group",
      summary: `Groups rows that share the same ${stripTrailingSemicolon(groupMatch[1])} so totals or counts can be calculated per group.`,
    };
  }

  const havingMatch = trimmed.match(/^HAVING\s+(.+?);?$/i);
  if (havingMatch) {
    return {
      roleTag: "SQL Filter",
      summary: `Filters grouped results after GROUP BY, keeping groups where ${stripTrailingSemicolon(havingMatch[1])}.`,
    };
  }

  const orderMatch = trimmed.match(/^ORDER\s+BY\s+(.+?);?$/i);
  if (orderMatch) {
    const desc = /\bDESC\b/i.test(orderMatch[1]);
    return {
      roleTag: "SQL Sort",
      summary: `Sorts the final rows by ${stripTrailingSemicolon(orderMatch[1])}${desc ? " (highest/newest first)" : ""}.`,
    };
  }

  const limitMatch = trimmed.match(/^LIMIT\s+(\d+)/i);
  if (limitMatch) {
    return {
      roleTag: "SQL Limit",
      summary: `Caps the output so at most ${limitMatch[1]} row(s) are returned.`,
    };
  }

  if (/^SET\s+[A-Za-z_][\w.]*\s*=(?!=)/i.test(trimmed)) {
    return {
      roleTag: "SQL Write",
      summary: `Assigns the updated column value(s): ${stripTrailingSemicolon(trimmed.slice(3).trim())}.`,
    };
  }

  const andOrMatch = trimmed.match(/^(AND|OR)\s+(.+?);?$/i);
  if (andOrMatch) {
    const joiner = andOrMatch[1].toUpperCase() === "AND" ? "also requires" : "alternatively matches";
    return {
      roleTag: "SQL Filter",
      summary: `Continues the condition and ${joiner} ${stripTrailingSemicolon(andOrMatch[2])}.`,
    };
  }

  const onMatch = trimmed.match(/^ON\s+(.+?);?$/i);
  if (onMatch) {
    return {
      roleTag: "SQL Join",
      summary: `Matches rows between the joined tables where ${stripTrailingSemicolon(onMatch[1])}.`,
    };
  }

  if (
    upper.startsWith("PRIMARY KEY") ||
    upper.startsWith("FOREIGN KEY") ||
    upper.startsWith("CONSTRAINT ") ||
    /\b(?:INTEGER|INT|TEXT|VARCHAR|BOOLEAN|TIMESTAMP|NUMERIC|SERIAL)\b/.test(upper)
  ) {
    return {
      roleTag: "SQL Column",
      summary: `Defines a table column or rule: ${stripTrailingSemicolon(trimmed)}.`,
    };
  }

  return null;
}

function explainQaLine(trimmed: string): LineExplanation | null {
  if (/sync_playwright\s*\(/.test(trimmed)) {
    return {
      roleTag: "QA Automation",
      summary:
        "Starts a Playwright automated browser session and cleans it up safely when the block finishes.",
    };
  }

  if (/WebDriverWait\s*\(/.test(trimmed)) {
    const secMatch = trimmed.match(/WebDriverWait\s*\([^,]+,\s*(\d+)/);
    const secs = secMatch ? ` (up to ${secMatch[1]}s)` : "";
    return {
      roleTag: "QA Automation",
      summary: `Waits patiently${secs} in Selenium until the expected element or condition appears on the page.`,
    };
  }

  if (/driver\.find_element\s*\(/.test(trimmed)) {
    const target = extractQuotedText(trimmed);
    return {
      roleTag: "QA Automation",
      summary: target
        ? `Finds the page element matching "${target}" in Selenium so the test can click, type, or inspect it.`
        : "Finds a specific element on the web page using Selenium so the test can interact with it.",
    };
  }

  if (/driver\.get\s*\(/.test(trimmed) || /page\.goto\s*\(/.test(trimmed)) {
    const url = extractQuotedText(trimmed);
    return {
      roleTag: "QA Automation",
      summary: url
        ? `Opens the URL "${url}" inside the automated test browser.`
        : "Navigates the automated test browser to the target web page URL.",
    };
  }

  if (/page\.get_by_role\s*\(/.test(trimmed) || /page\.getByRole\s*\(/.test(trimmed)) {
    const role = extractQuotedText(trimmed);
    return {
      roleTag: "QA Automation",
      summary: role
        ? `Finds a visible "${role}" element on the page by its accessibility role in Playwright.`
        : "Finds a visible element on the page by its accessibility role (button, link, textbox) in Playwright.",
    };
  }

  if (/page\.(?:get_by_text|get_by_label|get_by_placeholder|locator|getByText|getByLabel)\s*\(/.test(trimmed)) {
    const label = extractQuotedText(trimmed);
    return {
      roleTag: "QA Automation",
      summary: label
        ? `Locates the UI element matching "${label}" on the page using Playwright.`
        : "Locates a specific UI element on the page using Playwright.",
    };
  }

  if (/Assert\.(?:assertEquals|assertTrue|assertFalse|assertNotNull)\s*\(/.test(trimmed)) {
    return {
      roleTag: "Test Check",
      summary:
        "Checks that the actual result matches what the test expected — fails the test if they differ.",
    };
  }

  if (/^expect\s*\(/.test(trimmed)) {
    return {
      roleTag: "Test Check",
      summary:
        "Verifies an automated test assertion — passes if the actual value matches the expected condition.",
    };
  }

  if (/^assert\s+/.test(trimmed)) {
    return {
      roleTag: "Test Check",
      summary: `Asserts that '${stripTrailingSemicolon(trimmed.slice(6).trim())}' is true; stops with an error if it is false.`,
    };
  }

  return null;
}

function explainGuardOrErrorLine(trimmed: string): LineExplanation | null {
  if (/Response\.json\s*\(/.test(trimmed) || /NextResponse\.json\s*\(/.test(trimmed)) {
    const statusMatch = trimmed.match(/status\s*:\s*(\d{3})/);
    const status = statusMatch ? Number(statusMatch[1]) : null;
    if (status && status >= 400) {
      return {
        roleTag: "Guard / Error",
        summary: `Stops early and sends back a JSON error response with HTTP status ${status}.`,
      };
    }
    if (status) {
      return {
        roleTag: "API Response",
        summary: `Sends back a JSON response to the client with HTTP status ${status}.`,
      };
    }
    return {
      roleTag: "API Response",
      summary: "Builds and returns a JSON HTTP response to the caller.",
    };
  }

  if (/raise\s+HTTPException\b/.test(trimmed)) {
    const codeMatch = trimmed.match(/status_code\s*=\s*(\d{3})/);
    const detail = extractQuotedText(trimmed);
    const codePart = codeMatch ? `HTTP ${codeMatch[1]} ` : "an HTTP ";
    const detailPart = detail ? ` ("${detail}")` : "";
    return {
      roleTag: "Guard / Error",
      summary: `Stops the API request right here and sends ${codePart}error${detailPart} back to the client.`,
    };
  }

  if (/^(?:raise|throw)\b/.test(trimmed)) {
    const msg = extractQuotedText(trimmed);
    return {
      roleTag: "Guard / Error",
      summary: msg
        ? `Stops normal execution and raises an error: "${msg}".`
        : "Stops normal execution right here and signals an error to the caller.",
    };
  }

  if (/^try\s*[:{]?$/.test(trimmed)) {
    return {
      roleTag: "Error Handling",
      summary: "Starts a protected block — if any line inside fails, execution jumps to the catch/except handler instead of crashing.",
    };
  }

  if (/^(?:catch|except)\b/.test(trimmed)) {
    return {
      roleTag: "Error Handling",
      summary: "Handles an error safely if something inside the 'try' block went wrong.",
    };
  }

  if (/^finally\s*[:{]?$/.test(trimmed)) {
    return {
      roleTag: "Error Handling",
      summary: "Runs cleanup steps at the end whether the 'try' block succeeded or failed.",
    };
  }

  return null;
}

function explainRouteOrClassLine(trimmed: string): LineExplanation | null {
  const nextRoute = trimmed.match(
    /^export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/
  );
  if (nextRoute) {
    return {
      roleTag: "API Route",
      summary: `Defines the HTTP ${nextRoute[1]} API endpoint handler that runs when a client calls this route.`,
    };
  }

  const pyDecorator = trimmed.match(
    /^@(?:router|app)\.(get|post|put|patch|delete|route)\s*\(([^)]*)\)/i
  );
  if (pyDecorator) {
    const path = extractQuotedText(pyDecorator[2]) ?? "";
    return {
      roleTag: "API Route",
      summary: `Connects HTTP ${pyDecorator[1].toUpperCase()} requests${path ? ` at "${path}"` : ""} to the Python function defined right below.`,
    };
  }

  const springMapping = trimmed.match(
    /^@(GetMapping|PostMapping|PutMapping|PatchMapping|DeleteMapping|RequestMapping)\s*(?:\(([^)]*)\))?/
  );
  if (springMapping) {
    const verb = springMapping[1].replace("Mapping", "").toUpperCase();
    const path = springMapping[2] ? extractQuotedText(springMapping[2]) : null;
    return {
      roleTag: "API Route",
      summary: `Maps HTTP ${verb === "REQUEST" ? "web" : verb} requests${path ? ` for "${path}"` : ""} to this Java controller method.`,
    };
  }

  if (/^@RestController\b/.test(trimmed)) {
    return {
      roleTag: "API Route",
      summary: "Marks this Java class as a web API controller whose methods return JSON responses directly.",
    };
  }

  if (/^@\w+/.test(trimmed)) {
    return {
      roleTag: "Decorator",
      summary: `Attaches metadata or behavior (${trimmed.split("(")[0]}) to the class or function right below.`,
    };
  }

  const classMatch = trimmed.match(/^(?:export\s+)?(?:public\s+)?class\s+([A-Za-z_][\w]*)/);
  if (classMatch) {
    return {
      roleTag: "Class",
      summary: `Defines a blueprint/class named '${classMatch[1]}' that groups related data and methods together.`,
    };
  }

  if (/public\s+static\s+void\s+main\s*\(/.test(trimmed)) {
    return {
      roleTag: "Entry Point",
      summary: "Marks the main starting method where Java begins running the program.",
    };
  }

  return null;
}

function explainReactOrHtmlLine(trimmed: string, lang: string): LineExplanation | null {
  const useStateMatch = trimmed.match(
    /const\s+\[\s*([A-Za-z_$][\w$]*)\s*,\s*([A-Za-z_$][\w$]*)\s*\]\s*=\s*useState(?:<[^>]+>)?\(([^)]*)\)/
  );
  if (useStateMatch) {
    const init = useStateMatch[3].trim() || "empty";
    return {
      roleTag: "React State",
      summary: `Creates React state '${useStateMatch[1]}' (starting at ${init}) and '${useStateMatch[2]}' to update it and re-render the UI.`,
    };
  }

  if (/^useEffect\s*\(/.test(trimmed)) {
    return {
      roleTag: "React Hook",
      summary: "Runs side-effect logic (such as loading data or syncing state) after the component renders.",
    };
  }

  if (/^return\s*\(\s*</.test(trimmed) || /^return\s*\($/.test(trimmed)) {
    return {
      roleTag: "React UI",
      summary: "Starts returning the JSX UI layout that React should display on screen.",
    };
  }

  if (/^onClick\s*=/.test(trimmed) || /\bonClick\s*=\s*\{/.test(trimmed)) {
    return {
      roleTag: "UI Event",
      summary: "Attaches a click handler so tapping or clicking this element triggers an action.",
    };
  }

  if (/^onChange\s*=/.test(trimmed) || /\bonChange\s*=\s*\{/.test(trimmed)) {
    return {
      roleTag: "UI Event",
      summary: "Runs whenever the user types into or changes this input control.",
    };
  }

  if (/^onSubmit\s*=/.test(trimmed) || /\bonSubmit\s*=\s*\{/.test(trimmed)) {
    return {
      roleTag: "UI Event",
      summary: "Runs when the user submits this form.",
    };
  }

  if (/^disabled\s*=/.test(trimmed) || /\bdisabled\s*=/.test(trimmed)) {
    return {
      roleTag: "UI State",
      summary: "Prevents the user from clicking or editing this control when the disabled condition is true.",
    };
  }

  if (/^className\s*=/.test(trimmed)) {
    return {
      roleTag: "UI Style",
      summary: "Applies CSS utility classes to style how this element looks and lays out.",
    };
  }

  const jsxAttrMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9:-]*)=("[^"]*"|'[^']*'|\{.*\})$/);
  if (
    jsxAttrMatch &&
    lang !== "python" &&
    lang !== "sql" &&
    lang !== "java" &&
    (lang === "html" ||
      /^(?:placeholder|type|id|name|value|defaultValue|defaultChecked|checked|selected|readOnly|required|multiple|autoComplete|autoFocus|htmlFor|class|style|key|ref|href|src|alt|role|title|tabIndex|target|rel|min|max|step|rows|cols|accept|pattern|maxLength|minLength|width|height|viewBox|fill|stroke|strokeWidth|method|action|aria-[a-z-]+|data-[a-z-]+)$/i.test(
        jsxAttrMatch[1]
      ))
  ) {
    return {
      roleTag: "UI Attribute",
      summary: `Sets the UI attribute '${jsxAttrMatch[1]}' to ${jsxAttrMatch[2]}.`,
    };
  }

  if (trimmed.startsWith("</")) {
    const tagMatch = trimmed.match(/^<\/([A-Za-z0-9]+)/);
    const tag = tagMatch ? tagMatch[1] : "element";
    return {
      roleTag: "UI Closing Tag",
      summary: `Closes the <${tag}> UI element block.`,
    };
  }

  if (/^<[A-Za-z][A-Za-z0-9]*/.test(trimmed)) {
    const tagMatch = trimmed.match(/^<([A-Za-z][A-Za-z0-9]*)/);
    const tag = tagMatch ? tagMatch[1] : "element";
    if (tag === "button") {
      return {
        roleTag: "UI Element",
        summary: "Renders a clickable button element on the page.",
      };
    }
    if (tag === "input") {
      return {
        roleTag: "UI Element",
        summary: "Renders an input field where the user can enter a value.",
      };
    }
    if (tag === "form") {
      return {
        roleTag: "UI Element",
        summary: "Creates a form container that groups inputs and handles submission.",
      };
    }
    if (/^h[1-6]$/.test(tag)) {
      return {
        roleTag: "UI Heading",
        summary: `Displays a heading (<${tag}>) to title this section of the page.`,
      };
    }
    if (tag === "p" || tag === "span" || tag === "label") {
      return {
        roleTag: "UI Text",
        summary: `Displays a text/label element (<${tag}>) on the screen.`,
      };
    }
    if (lang === "html" || tag === "div" || tag === "section" || tag === "card") {
      return {
        roleTag: "UI Element",
        summary: `Starts a <${tag}> container/element in the page layout.`,
      };
    }
    return {
      roleTag: "UI Element",
      summary: `Renders a <${tag}> component or HTML element.`,
    };
  }

  return null;
}

/**
 * Produces a deterministic, $0 beginner-friendly plain-English explanation for a single code line.
 */
export function explainCodeLine(line: string, language?: string): LineExplanation {
  const trimmed = line.trim();
  const lang = normalizeLang(language);

  if (!trimmed) {
    return {
      roleTag: "Blank Line",
      summary: "Empty spacing line to separate sections and make the code easier to read.",
    };
  }

  // Comments across languages (exclude JS private fields like #count = 0; and prefix decrements like --i;)
  const isHashComment =
    trimmed.startsWith("#") &&
    !(lang === "javascript" && /^#[A-Za-z_$][\w$]*/.test(trimmed));
  const isDashComment =
    trimmed.startsWith("--") &&
    (lang === "sql" || !/^--[A-Za-z_$][\w$.\[\]]*\s*;?$/.test(trimmed));
  if (
    trimmed.startsWith("//") ||
    isHashComment ||
    isDashComment ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*/") ||
    trimmed.startsWith("* ") ||
    trimmed.startsWith("<!--")
  ) {
    if (trimmed.startsWith("#include")) {
      return {
        roleTag: "Import",
        summary: `Loads standard library definitions (${trimmed.replace("#include", "").trim()}) before compiling.`,
      };
    }
    const noteText = trimmed
      .replace(/^(?:\/\/|#|\/\*+|\*+|\*\/|<!--|--)\s*/, "")
      .replace(/(?:\*\/|-->)$/, "")
      .trim();
    return {
      roleTag: "Comment",
      summary: noteText
        ? `Human note (ignored when running): "${noteText}".`
        : "Human-readable comment — skipped by the computer when running.",
    };
  }

  // Pure closing brackets/delimiters
  if (/^[}\]);,]+$/.test(trimmed) || trimmed === "pass") {
    if (trimmed === "pass") {
      return {
        roleTag: "Placeholder",
        summary: "Does nothing on purpose — used in Python as an empty placeholder block.",
      };
    }
    return {
      roleTag: "Code Block",
      summary: "Closes the current function, loop, condition, or data block.",
    };
  }

  // QA Automation patterns (Selenium, Playwright, JUnit/Jest assertions)
  const qa = explainQaLine(trimmed);
  if (qa) return qa;

  // Guards & errors (Response.json, HTTPException, throw, raise, try/catch)
  const guard = explainGuardOrErrorLine(trimmed);
  if (guard) return guard;

  // Routes, decorators, classes, main
  const routeOrClass = explainRouteOrClassLine(trimmed);
  if (routeOrClass) return routeOrClass;

  // Imports
  if (/^from\s+([A-Za-z0-9_.]+)\s+import\s+(.+)/.test(trimmed)) {
    const m = trimmed.match(/^from\s+([A-Za-z0-9_.]+)\s+import\s+(.+)/)!;
    return {
      roleTag: "Import",
      summary: `Brings '${m[2].trim()}' from the '${m[1]}' module so this file can use it.`,
    };
  }
  if (/^import\s+/.test(trimmed)) {
    const mod = stripTrailingSemicolon(trimmed.slice(6).trim());
    return {
      roleTag: "Import",
      summary: `Loads external tools or code (${mod}) so this file can use them.`,
    };
  }

  // SQL statements
  if (
    lang === "sql" ||
    /^(?:SELECT|FROM|WHERE|JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|FULL\s+JOIN|GROUP\s+BY|ORDER\s+BY|HAVING|LIMIT|CREATE\s+TABLE|CREATE\s+(?:UNIQUE\s+)?INDEX|INSERT\s+INTO|UPDATE|DELETE\s+FROM|WITH|EXPLAIN)\b/i.test(
      trimmed
    ) ||
    (lang !== "python" &&
      lang !== "js" &&
      lang !== "ts" &&
      lang !== "java" &&
      /^(?:VALUES\s*\(|SET\s+[A-Za-z_][\w.]*\s*=(?!=))/i.test(trimmed))
  ) {
    const sqlExp = explainSqlLine(trimmed);
    if (sqlExp) return sqlExp;
  }

  // React hooks & JSX / HTML
  const reactOrHtml = explainReactOrHtmlLine(trimmed, lang);
  if (reactOrHtml) return reactOrHtml;

  // Output / print statements
  if (/^console\.(?:log|info|warn|error|table)\s*\(/.test(trimmed)) {
    const inner = stripTrailingSemicolon(trimmed.replace(/^console\.\w+\s*\(/, "").replace(/\)\s*;?$/, ""));
    return {
      roleTag: "Output",
      summary: `Prints ${inner || "a message"} to the console so you can see the result.`,
    };
  }
  if (/^print\s*\(/.test(trimmed)) {
    const inner = trimmed.replace(/^print\s*\(/, "").replace(/\)\s*$/, "");
    return {
      roleTag: "Output",
      summary: `Displays ${inner || "a value"} in the output console.`,
    };
  }
  if (/^System\.out\.print(?:ln|f)?\s*\(/.test(trimmed)) {
    const inner = stripTrailingSemicolon(
      trimmed.replace(/^System\.out\.print(?:ln|f)?\s*\(/, "").replace(/\)\s*;?$/, "")
    );
    return {
      roleTag: "Output",
      summary: `Prints ${inner || "text"} to the Java console output.`,
    };
  }
  if (/^printf\s*\(/.test(trimmed)) {
    return {
      roleTag: "Output",
      summary: "Prints formatted text and variable values to the output console.",
    };
  }

  // Return statements
  if (/^return\b/.test(trimmed)) {
    const expr = stripTrailingSemicolon(trimmed.slice(6).trim());
    return {
      roleTag: "Return",
      summary: expr
        ? `Exits the current function and sends back ${expr} as the result.`
        : "Exits the current function immediately without returning a value.",
    };
  }

  // Conditionals & Loops
  if (/^(?:else\s+if|elif)\b/.test(trimmed)) {
    const cond = trimmed.replace(/^(?:else\s+if|elif)\s*/, "").replace(/[:{]\s*$/, "").replace(/^\((.*)\)$/, "$1").trim();
    return {
      roleTag: "Condition",
      summary: `If the earlier condition was false, checks whether (${cond}) is true instead.`,
    };
  }
  if (/^if\b/.test(trimmed)) {
    const inlineMatch = trimmed.match(/^if\s+(.+?):\s+(.+)$/);
    if (inlineMatch) {
      return {
        roleTag: "Condition",
        summary: `Checks if (${inlineMatch[1].trim()}) is true — and if so, immediately runs: ${inlineMatch[2].trim()}.`,
      };
    }
    const cond = trimmed.replace(/^if\s*/, "").replace(/[:{]\s*$/, "").replace(/^\((.*)\)$/, "$1").trim();
    return {
      roleTag: "Condition",
      summary: `Checks whether (${cond}) is true before deciding whether to run the block inside.`,
    };
  }
  if (/^else\b/.test(trimmed)) {
    return {
      roleTag: "Condition",
      summary: "Runs this fallback block only when the 'if' condition above was false.",
    };
  }
  if (/^for\b/.test(trimmed)) {
    const pyFor = trimmed.match(/^for\s+([A-Za-z_][\w,\s]*)\s+in\s+(.+?):$/);
    if (pyFor) {
      return {
        roleTag: "Loop",
        summary: `Repeats the indented lines below for each '${pyFor[1].trim()}' inside ${pyFor[2].trim()}.`,
      };
    }
    const javaForEach = trimmed.match(/^for\s*\(\s*[\w<>\[\]]+\s+([A-Za-z_]\w*)\s*:\s*([^)]+)\)/);
    if (javaForEach) {
      return {
        roleTag: "Loop",
        summary: `Loops through every item '${javaForEach[1]}' inside '${javaForEach[2].trim()}' one by one.`,
      };
    }
    return {
      roleTag: "Loop",
      summary: "Starts a loop that repeats the block inside multiple times until its stop condition is reached.",
    };
  }
  if (/^while\b/.test(trimmed)) {
    const cond = trimmed.replace(/^while\s*/, "").replace(/[:{]\s*$/, "").replace(/^\((.*)\)$/, "$1").trim();
    return {
      roleTag: "Loop",
      summary: `Keeps repeating the block inside for as long as (${cond}) stays true.`,
    };
  }
  if (/^break\b/.test(trimmed)) {
    return {
      roleTag: "Loop Control",
      summary: "Jumps out of the current loop right away.",
    };
  }
  if (/^continue\b/.test(trimmed)) {
    return {
      roleTag: "Loop Control",
      summary: "Skips the rest of this loop turn and jumps straight to the next iteration.",
    };
  }

  // Function definitions (Python, JS/TS, Java)
  const pyDef = trimmed.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
  if (pyDef) {
    const params = pyDef[2].trim();
    return {
      roleTag: "Function",
      summary: params
        ? `Defines a reusable function named '${pyDef[1]}' that takes (${params}) as input.`
        : `Defines a reusable function named '${pyDef[1]}' with no inputs.`,
    };
  }
  const jsFn = trimmed.match(
    /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/
  );
  if (jsFn) {
    const params = jsFn[2].trim();
    return {
      roleTag: "Function",
      summary: params
        ? `Defines a reusable function named '${jsFn[1]}' that takes (${params}) as input.`
        : `Defines a reusable function named '${jsFn[1]}' with no inputs.`,
    };
  }
  const javaMethod = trimmed.match(
    /^(?:(?:public|private|protected|static|final|synchronized)\s+)*([\w<>\[\]]+)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{?$/
  );
  const nonJavaReturnTokens = new Set([
    "await",
    "new",
    "return",
    "yield",
    "typeof",
    "delete",
    "throw",
    "case",
    "else",
    "export",
    "import",
    "from",
    "super",
    "this",
    "not",
    "and",
    "or",
    "in",
    "is",
  ]);
  if (
    javaMethod &&
    (lang === "java" ||
      (lang !== "javascript" &&
        lang !== "python" &&
        !nonJavaReturnTokens.has(javaMethod[1]))) &&
    !trimmed.includes("=")
  ) {
    return {
      roleTag: "Function",
      summary: `Defines a Java method named '${javaMethod[2]}'${javaMethod[3].trim() ? ` accepting (${javaMethod[3].trim()})` : ""}.`,
    };
  }

  // Variable declarations & assignments
  const jsVar = trimmed.match(/^(?:export\s+)?(const|let|var)\s+([A-Za-z_$][\w${}\[\],\s]*?)(?:\s*:\s*[^=]+)?\s*=\s*(.+)$/);
  if (jsVar) {
    const rhs = stripTrailingSemicolon(jsVar[3]).trim();
    if (/^(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.test(rhs)) {
      return {
        roleTag: "Function",
        summary: `Creates a reusable arrow function stored in '${jsVar[2].trim()}'.`,
      };
    }
    const kind = jsVar[1] === "const" ? "fixed variable" : "variable";
    return {
      roleTag: "Variable",
      summary: `Creates a ${kind} named '${jsVar[2].trim()}' and stores ${rhs} inside it.`,
    };
  }

  const javaVar = trimmed.match(
    /^(?:final\s+)?(String|int|long|double|float|boolean|char|var|int\[\]|String\[\]|double\[\]|Map<[^>]+>|List<[^>]+>|Set<[^>]+>|Stack<[^>]+>|ArrayList<[^>]+>|HashMap<[^>]+>)\s+([A-Za-z_][\w]*)\s*=\s*(.+)$/
  );
  if (javaVar) {
    return {
      roleTag: "Variable",
      summary: `Declares a ${javaVar[1]} variable named '${javaVar[2]}' starting with ${stripTrailingSemicolon(javaVar[3])}.`,
    };
  }

  const augAssign = trimmed.match(/^([A-Za-z_$][\w$.\[\]]*)\s*(\+=|-=|\*=|\/=|\/\/=|%=)\s*(.+)$/);
  if (augAssign) {
    const op = augAssign[2];
    const rhs = stripTrailingSemicolon(augAssign[3]);
    const verb =
      op === "+="
        ? `adds ${rhs} to`
        : op === "-="
          ? `subtracts ${rhs} from`
          : op === "*="
            ? `multiplies '${augAssign[1]}' by ${rhs} and saves it back into`
            : `updates`;
    return {
      roleTag: "Variable Update",
      summary: `Updates '${augAssign[1]}' in place: ${verb} '${augAssign[1]}'.`,
    };
  }

  const incDec = trimmed.match(
    /^(?:([A-Za-z_$][\w$.\[\]]*)(\+\+|--)|(\+\+|--)([A-Za-z_$][\w$.\[\]]*))\s*;?$/
  );
  if (incDec) {
    const varName = incDec[1] || incDec[4];
    const op = incDec[2] || incDec[3];
    return {
      roleTag: "Variable Update",
      summary: op === "++" ? `Increases '${varName}' by 1.` : `Decreases '${varName}' by 1.`,
    };
  }

  const pyOrPlainAssign = trimmed.match(/^([A-Za-z_$][\w$.\[\],\s]*?)\s*=\s*(?!=)(.+)$/);
  if (pyOrPlainAssign && !trimmed.startsWith("<")) {
    const name = pyOrPlainAssign[1].trim();
    const rhs = stripTrailingSemicolon(pyOrPlainAssign[2]);
    return {
      roleTag: "Variable",
      summary: `Stores ${rhs} inside the variable '${name}'.`,
    };
  }

  // Method call or function call fallback
  const callMatch = trimmed.match(/^([A-Za-z_$][\w$.]*)\s*\((.*)\)\s*;?$/);
  if (callMatch) {
    const fnName = callMatch[1];
    const args = callMatch[2].trim();
    if (fnName.endsWith(".append") || fnName.endsWith(".push") || fnName.endsWith(".add")) {
      const target = fnName.split(".")[0];
      return {
        roleTag: "List Update",
        summary: `Adds ${args || "an item"} to the end of '${target}'.`,
      };
    }
    if (fnName.endsWith(".put") || fnName.endsWith(".set")) {
      const target = fnName.split(".")[0];
      return {
        roleTag: "Map Update",
        summary: `Saves a key/value entry (${args}) inside '${target}'.`,
      };
    }
    return {
      roleTag: "Function Call",
      summary: args
        ? `Calls '${fnName}' passing (${args}) to perform its action.`
        : `Calls '${fnName}()' to run its action.`,
    };
  }

  // Generic beginner-friendly fallback — never returns empty or jargon
  return {
    roleTag: "Action",
    summary: `Executes step: ${stripTrailingSemicolon(trimmed)}.`,
  };
}

/**
 * Translates every line of a code snippet into numbered, beginner-friendly explanations.
 */
export function explainCodeSnippet(
  code: string,
  language?: string
): SnippetLineExplanation[] {
  const normalized = (code ?? "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  return lines.map((line, index) => {
    const explained = explainCodeLine(line, language);
    return {
      lineNumber: index + 1,
      code: line,
      summary: explained.summary,
      roleTag: explained.roleTag,
    };
  });
}
