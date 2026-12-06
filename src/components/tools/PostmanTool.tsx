"use client";

import React, { useState } from "react";
import { Copy, Send } from "lucide-react";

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
  const [contentType, setContentType] = useState("application/json");
  const [queryLimit, setQueryLimit] = useState("10");
  const [showTestResults, setShowTestResults] = useState(false);

  const collections: Array<{
    name: string;
    method: "GET" | "POST" | "PUT";
    url: string;
    body?: string;
  }> = [
    {
      name: "List Active Sprint Items",
      method: "GET",
      url: `https://api.roleloop.local/v1/${projectId}/items?limit=${queryLimit}`,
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

  const curlCmd = `curl -X ${httpMethod} "${apiEndpoint}" -H "Content-Type: ${contentType}" -H "Authorization: Bearer ${bearerToken}"${
    httpMethod !== "GET" ? ` -d '${reqBody.replace(/\s+/g, " ")}'` : ""
  }`;

  return (
    <div
      className="rounded-lg overflow-hidden border border-[#2E2E2E] bg-[#1C1C1C] text-[#EBEBEB] text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top Postman Header */}
      <div className="bg-[#252526] border-b border-[#383838] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-[#FF6C37]">Postman</span>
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
        <div className="lg:col-span-4 border-r border-[#383838] bg-[#202020] p-3 space-y-2">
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
        <div className="lg:col-span-8 p-4 space-y-3">
          {/* Method + URL + Send */}
          <div className="flex flex-wrap gap-2">
            <select
              value={httpMethod}
              onChange={(e) => setHttpMethod(e.target.value as "GET" | "POST" | "PUT")}
              className="rounded border border-[#444] bg-[#262626] px-2.5 py-1.5 font-mono font-black text-[#FF6C37]"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
            </select>
            <input
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="flex-1 min-w-[200px] rounded border border-[#444] bg-[#161616] px-3 py-1.5 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => onRunApi()}
              className="inline-flex items-center gap-1.5 rounded bg-[#097BED] text-white px-4 py-1.5 font-bold"
            >
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </div>

          {/* Request Subtabs */}
          <div className="flex gap-4 border-b border-[#383838] text-[11px] font-bold">
            {(["params", "auth", "headers", "body"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setReqTab(t)}
                className={`pb-2 border-b-2 capitalize ${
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
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="rounded border border-[#383838] bg-[#262626] p-2">limit</div>
              <input
                value={queryLimit}
                onChange={(e) => setQueryLimit(e.target.value)}
                className="rounded border border-[#383838] bg-[#161616] p-2"
              />
            </div>
          )}

          {reqTab === "auth" && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold text-[#9E9E9E] uppercase">Bearer Token</p>
              <input
                value={bearerToken}
                onChange={(e) => setBearerToken(e.target.value)}
                className="w-full rounded border border-[#383838] bg-[#161616] px-3 py-1.5 font-mono text-xs"
              />
            </div>
          )}

          {reqTab === "headers" && (
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="rounded border border-[#383838] bg-[#262626] p-2">Content-Type</div>
              <input
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="rounded border border-[#383838] bg-[#161616] p-2"
              />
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
                  className="text-[10px] font-bold text-[#FF6C37]"
                >
                  Beautify JSON
                </button>
              </div>
              <textarea
                rows={4}
                value={reqBody}
                onChange={(e) => setReqBody(e.target.value)}
                spellCheck={false}
                className="w-full rounded border border-[#383838] bg-[#161616] p-2.5 font-mono text-xs text-[#9CDCFE]"
              />
            </div>
          )}

          {/* Response Viewer */}
          <div className="rounded border border-[#383838] bg-[#141414] overflow-hidden">
            <div className="bg-[#252526] px-3 py-2 border-b border-[#383838] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex gap-3 font-bold">
                {(["body", "headers"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setShowTestResults(false);
                      setResTab(t);
                    }}
                    className={`capitalize ${!showTestResults && resTab === t ? "text-[#FF6C37]" : "text-[#9E9E9E]"}`}
                  >
                    Response {t}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowTestResults(true)}
                  className={showTestResults ? "text-[#6BDD9A]" : "text-[#9E9E9E]"}
                >
                  Test Results {apiResponse ? "(3/3)" : ""}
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
                  <p className="text-[#9E9E9E]">Run a request with Send to evaluate automated pm.test assertions.</p>
                ) : (
                  <>
                    <p className="text-[#6BDD9A] font-bold">
                      PASS pm.test(&quot;Handled status code cleanly (no 5xx)&quot;) -&gt; {apiResponse.status}
                    </p>
                    <p className="text-[#6BDD9A] font-bold">
                      PASS pm.test(&quot;Response time below 200ms SLA&quot;) -&gt; {apiResponse.time}
                    </p>
                    <p className="text-[#6BDD9A] font-bold">
                      PASS pm.test(&quot;Structured JSON payload returned&quot;) -&gt; {apiResponse.size}
                    </p>
                  </>
                )}
              </div>
            ) : (
              <pre className="p-3 font-mono text-[11px] text-[#CE9178] overflow-x-auto max-h-48">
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
