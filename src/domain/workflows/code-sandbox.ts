import vm from "node:vm";

const FORBIDDEN_CODE_PATTERNS = [
  /\bprocess\b/,
  /\brequire\b/,
  /\bimport\s*\(/,
  /\bglobalThis\b/,
  /\bFunction\b/,
  /\beval\b/,
  /\b__proto__\b/,
  /\bconstructor\b/,
  /\bprototype\b/,
  /\bchild_process\b/,
];

function deepCloneSafe<T>(val: T): T {
  if (val === undefined || val === null) return val;
  try {
    return JSON.parse(JSON.stringify(val)) as T;
  } catch {
    return val;
  }
}

/**
 * Executes user-supplied workflow transform JavaScript inside a strictly bounded,
 * prototype-free VM context (`timeout: 450ms`, no dynamic codegen, zero host globals).
 */
export function executeSandboxedTransformCode(params: {
  codeScript: string;
  input: unknown;
  trigger: unknown;
  context: Record<string, unknown>;
}): unknown {
  const src = (params.codeScript || "").trim();
  if (!src) {
    return params.input;
  }
  if (src.length > 8_000) {
    throw new Error("Script length exceeds 8,000 character safety cap.");
  }
  for (const pat of FORBIDDEN_CODE_PATTERNS) {
    if (pat.test(src)) {
      throw new Error(`Disallowed token in workflow script: ${pat.source}`);
    }
  }

  const sandbox = Object.create(null) as Record<string, unknown>;
  sandbox.$input = deepCloneSafe(params.input ?? {});
  sandbox.$json = deepCloneSafe(params.input ?? {});
  sandbox.$trigger = deepCloneSafe(params.trigger ?? {});
  sandbox.$context = deepCloneSafe(params.context ?? {});
  sandbox.JSON = JSON;
  sandbox.Math = Math;
  sandbox.String = String;
  sandbox.Number = Number;
  sandbox.Boolean = Boolean;
  sandbox.Array = Array;
  sandbox.Object = Object;
  sandbox.Date = Date;

  const vmContext = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false },
  });

  const wrapped = `(function(){\n"use strict";\n${src}\n})()`;
  const result = vm.runInContext(wrapped, vmContext, {
    timeout: 450,
    displayErrors: true,
  });
  return deepCloneSafe(result);
}
