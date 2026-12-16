import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { explainCodeLine, explainCodeSnippet } from "../../src/domain/code-explainer";
import { buildStepTrace, MAX_TRACE_STEPS } from "../../src/domain/step-debugger";

describe("Deterministic $0 Line-by-Line Code Explainer", () => {
  it("explains comments, imports, and variables across JS, Python, Java, and SQL", () => {
    expect(explainCodeLine("// Calculate invoice total", "javascript").roleTag).toBe("Comment");
    expect(explainCodeLine("# Loop over items", "python").roleTag).toBe("Comment");
    expect(explainCodeLine("-- Filter active users", "sql").roleTag).toBe("Comment");

    const pyImp = explainCodeLine("from fastapi import APIRouter, HTTPException", "python");
    expect(pyImp.roleTag).toBe("Import");
    expect(pyImp.summary.toLowerCase()).toContain("fastapi");

    const jsConst = explainCodeLine("const taxRate = 0.18;", "javascript");
    expect(jsConst.roleTag).toBe("Variable");
    expect(jsConst.summary).toContain("taxRate");

    const javaStr = explainCodeLine('String name = "Asha";', "java");
    expect(javaStr.roleTag).toBe("Variable");
    expect(javaStr.summary).toContain("name");

    const pyVar = explainCodeLine("subtotal = price * qty", "python");
    expect(pyVar.roleTag).toBe("Variable");
    expect(pyVar.summary).toContain("subtotal");
  });

  it("explains API routes, FastAPI, Spring Boot, and class declarations", () => {
    const nextPost = explainCodeLine("export async function POST(req: Request) {", "javascript");
    expect(nextPost.roleTag).toBe("API Route");
    expect(nextPost.summary).toContain("POST");

    const fastapi = explainCodeLine('@router.post("/orders")', "python");
    expect(fastapi.roleTag).toBe("API Route");
    expect(fastapi.summary).toContain("/orders");

    const springMap = explainCodeLine('@PostMapping("/checkout")', "java");
    expect(springMap.roleTag).toBe("API Route");
    expect(springMap.summary).toContain("/checkout");

    const restCtrl = explainCodeLine("@RestController", "java");
    expect(restCtrl.roleTag).toBe("API Route");

    const pubClass = explainCodeLine("public class OrderController {", "java");
    expect(pubClass.roleTag).toBe("Class");
    expect(pubClass.summary).toContain("OrderController");
  });

  it("explains guards, errors, assertions, and outputs cleanly", () => {
    const resp400 = explainCodeLine(
      'return Response.json({ error: "Bad qty" }, { status: 400 });',
      "javascript"
    );
    expect(resp400.roleTag).toBe("Guard / Error");
    expect(resp400.summary).toContain("400");

    const httpExc = explainCodeLine(
      'raise HTTPException(status_code=404, detail="Order not found")',
      "python"
    );
    expect(httpExc.roleTag).toBe("Guard / Error");
    expect(httpExc.summary).toContain("404");

    const junit = explainCodeLine("Assert.assertEquals(200, statusCode);", "java");
    expect(junit.roleTag).toBe("Test Check");

    const jestExp = explainCodeLine("expect(res.status).toBe(201);", "javascript");
    expect(jestExp.roleTag).toBe("Test Check");

    expect(explainCodeLine('console.log("Done");', "javascript").roleTag).toBe("Output");
    expect(explainCodeLine('print("Hello", name)', "python").roleTag).toBe("Output");
    expect(explainCodeLine('System.out.println("Total: " + total);', "java").roleTag).toBe("Output");
  });

  it("explains SQL statements, QA automation (Selenium/Playwright), and React JSX", () => {
    expect(explainCodeLine("CREATE TABLE users (id INT PRIMARY KEY);", "sql").roleTag).toBe("SQL Table");
    expect(explainCodeLine("CREATE INDEX idx_stock ON products(stock);", "sql").roleTag).toBe("SQL Index");
    expect(explainCodeLine("INSERT INTO orders (id, total) VALUES (1, 500);", "sql").roleTag).toBe("SQL Write");
    expect(explainCodeLine("SELECT title, price FROM products", "sql").roleTag).toBe("SQL Query");
    expect(explainCodeLine("FROM orders o", "sql").roleTag).toBe("SQL Source");
    expect(explainCodeLine("INNER JOIN products p ON o.product_id = p.id", "sql").roleTag).toBe("SQL Join");
    expect(explainCodeLine("WHERE stock > 0", "sql").roleTag).toBe("SQL Filter");
    expect(explainCodeLine("GROUP BY category", "sql").roleTag).toBe("SQL Group");

    expect(explainCodeLine('driver.find_element(By.ID, "email")', "python").roleTag).toBe("QA Automation");
    expect(explainCodeLine('page.get_by_role("button", name="Pay")', "python").roleTag).toBe("QA Automation");
    expect(explainCodeLine("WebDriverWait(driver, 10).until(cond)", "python").roleTag).toBe("QA Automation");
    expect(explainCodeLine("with sync_playwright() as p:", "python").roleTag).toBe("QA Automation");

    expect(explainCodeLine("const [count, setCount] = useState(0);", "javascript").roleTag).toBe("React State");
    expect(explainCodeLine("return (", "javascript").roleTag).toBe("React UI");
    expect(explainCodeLine("onClick={() => setCount(count + 1)}", "javascript").roleTag).toBe("UI Event");
    expect(explainCodeLine("disabled={isSubmitting}", "javascript").roleTag).toBe("UI State");
  });

  it("produces 1-based line numbers and beginner summaries for full snippets", () => {
    const lines = explainCodeSnippet(
      `nums = [1, 2, 3]\ntotal = 0\nfor n in nums:\n    total += n\nprint(total)`,
      "python"
    );
    expect(lines).toHaveLength(5);
    expect(lines.map((l) => l.lineNumber)).toEqual([1, 2, 3, 4, 5]);
    for (const item of lines) {
      expect(item.summary.trim().length).toBeGreaterThan(10);
      expect(item.roleTag.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("Step-by-Step Variable Debugger", () => {
  it("traces Python loops, lists, f-strings, conditionals, and functions accurately", () => {
    const code = [
      "items = [10, 20, 30]",
      "total = 0",
      "for x in items:",
      "    if x >= 20:",
      "        total += x",
      'print(f"Sum={total}")',
    ].join("\n");

    const trace = buildStepTrace(code, "python");
    expect(trace.supported).toBe(true);
    expect(trace.steps.length).toBeGreaterThan(5);

    const last = trace.steps[trace.steps.length - 1];
    expect(last.variables.total).toBe("50");
    expect(last.outputSoFar).toEqual(["Sum=50"]);
  });

  it("traces Python functions with default params and early-return guards", () => {
    const code = [
      "def calc_invoice(price: int, qty: int, discount: int = 0) -> dict:",
      "    if qty <= 0:",
      '        return {"status": 400}',
      "    payable = price * qty - discount",
      '    return {"status": 200, "payable": payable}',
      "",
      'print(calc_invoice(500, 2, 100))',
      'print(calc_invoice(500, 0))',
    ].join("\n");

    const trace = buildStepTrace(code, "python");
    expect(trace.supported).toBe(true);
    const last = trace.steps[trace.steps.length - 1];
    expect(last.outputSoFar).toEqual([
      "{'status': 200, 'payable': 900}",
      "{'status': 400}",
    ]);
  });

  it("caps Python infinite loops cleanly at MAX_TRACE_STEPS without hanging", () => {
    const code = ["i = 0", "while True:", "    i += 1"].join("\n");
    const trace = buildStepTrace(code, "python");
    expect(trace.supported).toBe(true);
    expect(trace.steps.length).toBe(MAX_TRACE_STEPS);
    expect(trace.reason).toContain(String(MAX_TRACE_STEPS));
  });

  it("traces JavaScript conditionals, loops, TypeScript annotations, and console.log", () => {
    const code = [
      "const nums: number[] = [2, 7, 11];",
      "let total = 0;",
      "for (let i = 0; i < nums.length; i++) {",
      "  if (nums[i] > 5) {",
      "    total += nums[i];",
      "  }",
      "}",
      'console.log("Total:", total);',
    ].join("\n");

    const trace = buildStepTrace(code, "javascript");
    expect(trace.supported).toBe(true);
    expect(trace.steps.length).toBeGreaterThan(5);

    const last = trace.steps[trace.steps.length - 1];
    expect(last.variables.total).toBe("18");
    expect(last.outputSoFar).toEqual(["Total: 18"]);
  });

  it("caps JavaScript infinite loops cleanly at MAX_TRACE_STEPS without hanging", () => {
    const code = ["let count = 0;", "while (true) {", "  count++;", "}"].join("\n");
    const trace = buildStepTrace(code, "javascript");
    expect(trace.supported).toBe(true);
    expect(trace.steps.length).toBe(MAX_TRACE_STEPS);
    expect(trace.reason).toContain(String(MAX_TRACE_STEPS));
  });

  it("blocks restricted browser/node globals in JavaScript tracer", () => {
    const fetchTrace = buildStepTrace('fetch("https://example.com");', "javascript");
    expect(fetchTrace.supported).toBe(false);
    expect(fetchTrace.steps).toEqual([]);
    expect(fetchTrace.reason).toContain("Blocked");

    const winTrace = buildStepTrace("const x = window.location.href;", "javascript");
    expect(winTrace.supported).toBe(false);

    const procTrace = buildStepTrace("const env = process.env;", "javascript");
    expect(procTrace.supported).toBe(false);
  });

  it("traces beginner Java loops/variables and handles complex external Java gracefully", () => {
    const javaCode = [
      "public class Main {",
      "  public static void main(String[] args) {",
      "    int[] prices = {249, 129, 499};",
      "    int total = 0;",
      "    for (int p : prices) {",
      "      total += p;",
      "    }",
      '    System.out.println("Total=" + total);',
      "  }",
      "}",
    ].join("\n");

    const trace = buildStepTrace(javaCode, "java");
    expect(trace.supported).toBe(true);
    expect(trace.steps.length).toBeGreaterThan(3);
    const last = trace.steps[trace.steps.length - 1];
    expect(last.variables.total).toBe("877");
    expect(last.outputSoFar).toEqual(["Total=877"]);

    const complexJava = buildStepTrace(
      "import java.io.FileInputStream;\npublic class Custom extends BaseService {}",
      "java"
    );
    expect(complexJava.supported).toBe(false);
    expect(complexJava.reason).toBeTruthy();
  });

  it("builds step-by-step SQL query pipeline trace frames and handles HTML/C cleanly", () => {
    const sqlTrace = buildStepTrace(
      [
        "SELECT o.id, p.title, o.total_paise",
        "FROM orders o",
        "INNER JOIN products p ON o.product_id = p.id",
        "WHERE o.total_paise > 500",
        "ORDER BY o.total_paise DESC;",
      ].join("\n"),
      "sql"
    );
    expect(sqlTrace.supported).toBe(true);
    expect(sqlTrace.steps).toHaveLength(5);
    expect(sqlTrace.steps[1].variables.source_table).toContain("orders");
    expect(sqlTrace.steps[2].variables.joined_with).toContain("products");
    expect(sqlTrace.steps[3].variables.active_filter).toContain("o.total_paise > 500");

    const htmlTrace = buildStepTrace("<h1>Hello</h1>", "html");
    expect(htmlTrace.supported).toBe(false);
    expect(htmlTrace.steps).toEqual([]);

    const cTrace = buildStepTrace("int main() { return 0; }", "c");
    expect(cTrace.supported).toBe(false);
    expect(cTrace.steps).toEqual([]);
  });
});

describe("Playground Explain Lines & Step Debugger Integration", () => {
  it("exposes Console, Explain Lines, and Step Debugger tabs with mobile-safe controls", () => {
    const pgPath = path.join(process.cwd(), "src/app/playground/page.tsx");
    const src = fs.readFileSync(pgPath, "utf8");

    expect(src).toContain("explainCodeSnippet");
    expect(src).toContain("buildStepTrace");
    expect(src).toContain("Explain Lines");
    expect(src).toContain("Step Debugger");
    expect(src).toContain("Start Step Trace");
    expect(src).toContain("Next Line");
    expect(src).toContain("Auto Play");
    expect(src).toContain("Live Variables Watch");
    expect(src).toContain("Console Output So Far");
    expect(src).toContain("min-h-[34px]");
  });
});
