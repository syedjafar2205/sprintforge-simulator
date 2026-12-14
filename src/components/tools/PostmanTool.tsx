"use client";

import React, { useMemo, useState } from "react";
import { Copy, Plus, Send, Trash2 } from "lucide-react";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";

export interface PostmanToolProps {
  projectId: string;
  httpMethod: "GET" | "POST" | "PUT";
  setHttpMethod: (m: "GET" | "POST" | "PUT") => void;
  apiEndpoint: string;
  setApiEndpoint: (u: string) => void;
  reqTab: "params" | "headers" | "body" | "auth";
  setReqTab: (t: "params" | "headers" | "body" | "auth") => void;
  reqBody: string;
  setReqBody: (b: string) => void;
  resTab: "body" | "headers";
  setResTab: (t: "body" | "headers") => void;
  apiResponse: { status: number; time: string; size: string; body: string } | null;
  onRunApi: (overrideUrl?: string, overrideMethod?: "GET" | "POST" | "PUT", overrideBody?: string) => void;
  copyWithNotice: (text: string, label: string) => void;
}

export function PostmanTool({
  projectId,
  httpMethod,
  setHttpMethod,
  apiEndpoint,
  setApiEndpoint,
  reqTab,
  setReqTab,
  reqBody,
  setReqBody,
  resTab,
  setResTab,
  apiResponse,
  onRunApi,
  copyWithNotice,
}: PostmanToolProps) {
  const [bearerToken, setBearerToken] = useState("rl_live_sandbox_9918a");
  const [queryRows, setQueryRows] = useState<Array<{ key: string; value: string }>>([
    { key: "limit", value: "10" },
  ]);
  const [headerRows, setHeaderRows] = useState<Array<{ key: string; value: string }>>([
    { key: "Content-Type", value: "application/json" },
    { key: "X-Idempotency-Key", value: "idem_checkout_901" },
  ]);
  const [showTestResults, setShowTestResults] = useState(false);

  const primaryLimit = queryRows.find((r) => r.key.trim() === "limit")?.value || "10";
  const computedQueryString = useMemo(() => {
    const clean = queryRows.filter((r) => r.key.trim().length > 0);
    if (clean.length === 0) return "";
    return clean
      .map((r) => `${encodeURIComponent(r.key.trim())}=${encodeURIComponent(r.value.trim())}`)
      .join("&");
  }, [queryRows]);

  const effectiveUrl = useMemo(() => {
    const base = apiEndpoint.split("?")[0];
    const existing = apiEndpoint.includes("?") ? apiEndpoint.split("?")[1] : "";
    if (!computedQueryString) return apiEndpoint;
    if (existing.includes("invalid=true") && !computedQueryString.includes("invalid=")) {
      return `${base}?${computedQueryString}&invalid=true`;
    }
    return `${base}?${computedQueryString}`;
  }, [apiEndpoint, computedQueryString]);

  const collections: Array<{
    name: string;
    method: "GET" | "POST" | "PUT";
    url: string;
    body?: string;
  }> = [
    {
      name: "List Active Sprint Items",
      method: "GET",
      url: `https://api.roleloop.local/v1/${projectId}/items?limit=${primaryLimit}`,
    },
    {
      name: "Create Valid Order",
      method: "POST",
      url: `https://api.roleloop.local/v1/${projectId}/checkout`,
      body: '{\n  "productId": "prod_103",\n  "qty": 2,\n  "couponCode": "SAVE20"\n}',
    },
    {
      name: "Test 400 Invalid Qty Guard",
      method: "POST",
      url: `https://api.roleloop.local/v1/${projectId}/checkout?invalid=true`,
      body: '{\n  "productId": "prod_103",\n  "qty": 0\n}',
    },
    {
      name: "Restock Product Inventory",
      method: "PUT",
      url: `https://api.roleloop.local/v1/${projectId}/inventory`,
      body: '{\n  "productId": "prod_103",\n  "stock": 25\n}',
    },
  ];

  const headerFlags = headerRows
    .filter((h) => h.key.trim())
    .map((h) => `-H "${h.key}: ${h.value}"`)
    .join(" ");
  const curlCmd = `curl -X ${httpMethod} "${effectiveUrl}" ${headerFlags} -H "Authorization: Bearer ${bearerToken}"${
    httpMethod !== "GET" ? ` -d '${reqBody.replace(/\s+/g, " ")}'` : ""
  }`;

  const assertionChecks = useMemo(() => {
    if (!apiResponse) return [];
    const parsedTime = Number.parseFloat(apiResponse.time) || 0;
    const expects400 = effectiveUrl.includes("invalid=true") || /"qty"\s*:\s*0/.test(reqBody);
    return [
      {
        name: "No HTTP 5xx Server Crash",
        passed: apiResponse.status < 500,
        detail: `status=${apiResponse.status}`,
      },
      {
        name: expects400
          ? "Rejects Bad Input Safely with 400"
          : "Returns Valid 2xx Success Status",
        passed: expects400
          ? apiResponse.status === 400
          : apiResponse.status >= 200 && apiResponse.status < 300,
        detail: `${apiResponse.status}`,
      },
      {
        name: "Latency Under 200ms P95 SLA",
        passed: parsedTime < 200,
        detail: apiResponse.time,
      },
    ];
  }, [apiResponse, effectiveUrl, reqBody]);
  const passedAssertionCount = assertionChecks.filter((a) => a.passed).length;

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#2E2E2E] bg-[#1C1C1C] text-[#EBEBEB] text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top API Sandbox Header */}
      <div className="bg-[#252526] border-b border-[#383838] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-[#FF6C37]">API Sandbox</span>
          <span className="rounded bg-[#333] px-2 py-0.5 text-[10px] font-mono text-[#A7F3D0]">
            Env: {projectId}-staging
          </span>
        </div>
        <button
          type="button"
          onClick={() => copyWithNotice(curlCmd, "cURL Command")}
          className="inline-flex items-center gap-1 rounded border border-[#444] bg-[#2D2D2D] px-2.5 py-1 text-[11px] font-bold"
        >
          <Copy className="h-3 w-3" /> Copy as cURL
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Collections Sidebar */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#383838] bg-[#202020] p-3 space-y-2 min-w-0">
          <p className="text-[10px] font-bold uppercase text-[#9E9E9E]">
            Saved Collection ({collections.length})
          </p>
          {collections.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => {
                setHttpMethod(c.method);
                setApiEndpoint(c.url);
                if (c.body !== undefined) setReqBody(c.body);
                onRunApi(c.url, c.method, c.body);
              }}
              className="w-full text-left rounded border border-[#333] bg-[#262626] hover:border-[#FF6C37] px-2.5 py-2 flex items-center gap-2"
            >
              <span
                className={`font-mono font-black text-[10px] w-10 shrink-0 ${
                  c.method === "GET"
                    ? "text-[#6BDD9A]"
                    : c.method === "POST"
                      ? "text-[#FFE47E]"
                      : "text-[#74AEF6]"
                }`}
              >
                {c.method}
              </span>
              <span className="font-semibold truncate">{c.name}</span>
            </button>
          ))}
        </div>

        {/* Request + Response Builder */}
        <div className="lg:col-span-8 p-3 sm:p-4 space-y-3 min-w-0">
          {/* Method + URL + Send (Mobile: full-width URL + Method/Send bar; Desktop: 1 row) */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex items-center gap-2 sm:contents">
              <select
                aria-label="HTTP Method"
                value={httpMethod}
                onChange={(e) => setHttpMethod(e.target.value as "GET" | "POST" | "PUT")}
                className="rounded border border-[#444] bg-[#262626] px-2.5 py-2 sm:py-1.5 font-mono font-black text-[#FF6C37] shrink-0 sm:order-1"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
              </select>
              <button
                type="button"
                onClick={() => onRunApi(effectiveUrl)}
                className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 rounded bg-[#097BED] hover:bg-[#1a88f8] text-white px-4 py-2 sm:py-1.5 font-bold cursor-pointer sm:order-3"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </div>
            <input
              aria-label="API Endpoint URL"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="w-full sm:flex-1 min-w-0 rounded border border-[#444] bg-[#161616] px-3 py-2 sm:py-1.5 font-mono text-xs sm:order-2"
            />
          </div>

          {/* Request Subtabs */}
          <div className="flex flex-nowrap overflow-x-auto gap-4 border-b border-[#383838] text-[11px] font-bold">
            {(["params", "auth", "headers", "body"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setReqTab(t)}
                className={`shrink-0 pb-2 border-b-2 capitalize cursor-pointer ${
                  reqTab === t
                    ? "border-[#FF6C37] text-white"
                    : "border-transparent text-[#9E9E9E]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {reqTab === "params" && (
            <div className="space-y-2 text-[11px] font-mono">
              {queryRows.map((row, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:grid sm:grid-cols-12 gap-1.5 sm:items-center rounded border border-[#333] sm:border-0 bg-[#222] sm:bg-transparent p-2 sm:p-0"
                >
                  <div className="flex items-center gap-1.5 sm:contents">
                    <input
                      value={row.key}
                      onChange={(e) =>
                        setQueryRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      placeholder="Param key"
                      aria-label="Query param key"
                      className="flex-1 min-w-0 sm:col-span-5 rounded border border-[#383838] bg-[#262626] px-2.5 py-1.5"
                    />
                    <button
                      type="button"
                      aria-label="Remove param"
                      onClick={() => setQueryRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="sm:hidden shrink-0 h-9 w-9 inline-flex items-center justify-center rounded border border-[#383838] bg-[#1C1C1C] text-[#9E9E9E] hover:text-[#F87171]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    value={row.value}
                    onChange={(e) =>
                      setQueryRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="Value"
                    aria-label="Query param value"
                    className="w-full min-w-0 sm:col-span-6 rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    aria-label="Remove param"
                    onClick={() => setQueryRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="hidden sm:flex sm:col-span-1 justify-center text-[#9E9E9E] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setQueryRows((prev) => [...prev, { key: "", value: "" }])}
                className="inline-flex items-center gap-1 text-[11px] font-sans font-bold text-[#FF6C37] py-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Query Param
              </button>
            </div>
          )}

          {reqTab === "auth" && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold text-[#9E9E9E] uppercase">Bearer Token</p>
              <input
                value={bearerToken}
                onChange={(e) => setBearerToken(e.target.value)}
                aria-label="Bearer Token"
                className="w-full rounded border border-[#383838] bg-[#161616] px-3 py-2 sm:py-1.5 font-mono text-xs"
              />
            </div>
          )}

          {reqTab === "headers" && (
            <div className="space-y-2 text-[11px] font-mono">
              {headerRows.map((row, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:grid sm:grid-cols-12 gap-1.5 sm:items-center rounded border border-[#333] sm:border-0 bg-[#222] sm:bg-transparent p-2 sm:p-0"
                >
                  <div className="flex items-center gap-1.5 sm:contents">
                    <input
                      value={row.key}
                      onChange={(e) =>
                        setHeaderRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      placeholder="Header key"
                      aria-label="Header key"
                      className="flex-1 min-w-0 sm:col-span-5 rounded border border-[#383838] bg-[#262626] px-2.5 py-1.5"
                    />
                    <button
                      type="button"
                      aria-label="Remove header"
                      onClick={() => setHeaderRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="sm:hidden shrink-0 h-9 w-9 inline-flex items-center justify-center rounded border border-[#383838] bg-[#1C1C1C] text-[#9E9E9E] hover:text-[#F87171]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    value={row.value}
                    onChange={(e) =>
                      setHeaderRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="Value"
                    aria-label="Header value"
                    className="w-full min-w-0 sm:col-span-6 rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    aria-label="Remove header"
                    onClick={() => setHeaderRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="hidden sm:flex sm:col-span-1 justify-center text-[#9E9E9E] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setHeaderRows((prev) => [...prev, { key: "", value: "" }])}
                className="inline-flex items-center gap-1 text-[11px] font-sans font-bold text-[#FF6C37] py-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Custom Header
              </button>
            </div>
          )}

          {reqTab === "body" && (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-[#9E9E9E]">raw · JSON</span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      setReqBody(JSON.stringify(JSON.parse(reqBody), null, 2));
                    } catch {
                      // ignore invalid JSON on format click
                    }
                  }}
                  className="text-[10px] font-bold text-[#FF6C37] cursor-pointer"
                >
                  Beautify JSON
                </button>
              </div>
              <div className="rounded border border-[#383838] overflow-hidden">
                <CodeEditorBox
                  rows={5}
                  language="json"
                  showWindowChrome={false}
                  value={reqBody}
                  onChange={setReqBody}
                  onRun={() => onRunApi(effectiveUrl)}
                  ariaLabel="JSON request body"
                />
              </div>
            </div>
          )}

          {/* Response Viewer */}
          <div className="rounded border border-[#383838] bg-[#141414] overflow-hidden">
            <div className="bg-[#252526] px-3 py-2 border-b border-[#383838] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-nowrap overflow-x-auto gap-3 font-bold min-w-0">
                {(["body", "headers"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setShowTestResults(false);
                      setResTab(t);
                    }}
                    className={`shrink-0 whitespace-nowrap capitalize cursor-pointer ${!showTestResults && resTab === t ? "text-[#FF6C37]" : "text-[#9E9E9E]"}`}
                  >
                    Response {t}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowTestResults(true)}
                  className={`shrink-0 whitespace-nowrap cursor-pointer ${showTestResults ? "text-[#6BDD9A]" : "text-[#9E9E9E]"}`}
                >
                  Test Results {apiResponse ? `(${passedAssertionCount}/${assertionChecks.length})` : ""}
                </button>
              </div>
              {apiResponse && (
                <div className="flex gap-3 font-mono">
                  <span
                    className={
                      apiResponse.status >= 400
                        ? "text-[#F87171] font-bold"
                        : "text-[#6BDD9A] font-bold"
                    }
                  >
                    {apiResponse.status}{" "}
                    {apiResponse.status === 201
                      ? "Created"
                      : apiResponse.status === 204
                        ? "No Content"
                        : apiResponse.status === 400
                          ? "Bad Request"
                          : apiResponse.status === 401
                            ? "Unauthorized"
                            : apiResponse.status === 403
                              ? "Forbidden"
                              : apiResponse.status === 404
                                ? "Not Found"
                                : apiResponse.status >= 500
                                  ? "Server Error"
                                  : "OK"}
                  </span>
                  <span className="text-[#9E9E9E]">{apiResponse.time}</span>
                  <span className="text-[#9E9E9E]">{apiResponse.size}</span>
                </div>
              )}
            </div>
            {showTestResults ? (
              <div className="p-3 space-y-1.5 font-mono text-[11px]">
                {!apiResponse ? (
                  <p className="text-[#9E9E9E]">Run a request with Send to evaluate live pm.test assertions.</p>
                ) : (
                  assertionChecks.map((chk) => (
                    <p
                      key={chk.name}
                      className={chk.passed ? "text-[#6BDD9A] font-bold" : "text-[#F87171] font-bold"}
                    >
                      {chk.passed ? "PASS" : "FAIL"} pm.test(&quot;{chk.name}&quot;) -&gt; {chk.detail}
                    </p>
                  ))
                )}
              </div>
            ) : (
              <pre
                className={`rl-code-scroll p-3 font-mono text-[11px] leading-5 text-[#CE9178] overflow-x-auto max-h-56 ${
                  !apiResponse && resTab === "body" ? "whitespace-pre-wrap break-words text-[#9E9E9E]" : "whitespace-pre"
                }`}
              >
                {resTab === "headers"
                  ? `content-type: application/json\nx-powered-by: RoleLoop Edge\ncache-control: no-store`
                  : apiResponse?.body ?? "// Click Send or select a Collection request to inspect live JSON response"}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
