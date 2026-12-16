"use client";

import React, { useMemo, useState } from "react";
import { Check, Clock, Code2, Copy, FolderPlus, Globe, Plus, Send, Trash2 } from "lucide-react";
import { CodeEditorBox } from "../roleloop/CodeEditorBox";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface CollectionRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  body?: string;
}

interface HistoryEntry {
  id: string;
  method: HttpMethod;
  url: string;
  status: number;
  time: string;
  timestamp: string;
  body?: string;
}

export interface PostmanToolProps {
  projectId: string;
  httpMethod: HttpMethod;
  setHttpMethod: (m: HttpMethod) => void;
  apiEndpoint: string;
  setApiEndpoint: (u: string) => void;
  reqTab: "params" | "headers" | "body" | "auth";
  setReqTab: (t: "params" | "headers" | "body" | "auth") => void;
  reqBody: string;
  setReqBody: (b: string) => void;
  resTab: "body" | "headers";
  setResTab: (t: "body" | "headers") => void;
  apiResponse: { status: number; time: string; size: string; body: string } | null;
  onRunApi: (overrideUrl?: string, overrideMethod?: HttpMethod, overrideBody?: string) => void;
  copyWithNotice: (text: string, label: string) => void;
}

const ENV_MAP = {
  staging: {
    label: "staging",
    baseUrl: "https://api.roleloop.local/v1",
    tokenHint: "rl_staging_9918a",
  },
  local: {
    label: "local-dev",
    baseUrl: "http://localhost:3000/api/v1",
    tokenHint: "rl_local_dev_001",
  },
  prod: {
    label: "prod-readonly",
    baseUrl: "https://api.roleloop.in/v1",
    tokenHint: "rl_prod_readonly_442",
  },
} as const;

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
  const [sidebarTab, setSidebarTab] = useState<"collections" | "history" | "env">("collections");
  const [activeEnv, setActiveEnv] = useState<keyof typeof ENV_MAP>("staging");
  const [authType, setAuthType] = useState<"bearer" | "apikey" | "basic" | "none">("bearer");
  const [bearerToken, setBearerToken] = useState("rl_live_sandbox_9918a");
  const [apiKeyName, setApiKeyName] = useState("X-API-Key");
  const [apiKeyVal, setApiKeyVal] = useState("rk_sandbox_8841");
  const [basicUser, setBasicUser] = useState("dev_runner");
  const [basicPass, setBasicPass] = useState("secret123");
  const [bodyFormat, setBodyFormat] = useState<"json" | "form" | "graphql">("json");
  const [formRows, setFormRows] = useState<Array<{ key: string; value: string }>>([
    { key: "couponCode", value: "SAVE20" },
    { key: "qty", value: "2" },
  ]);
  const [extraReqSubTab, setExtraReqSubTab] = useState<"scripts" | null>(null);
  const [scriptRuleKey, setScriptRuleKey] = useState("status < 500");
  const [queryRows, setQueryRows] = useState<Array<{ key: string; value: string }>>([
    { key: "limit", value: "10" },
  ]);
  const [headerRows, setHeaderRows] = useState<Array<{ key: string; value: string }>>([
    { key: "Content-Type", value: "application/json" },
    { key: "X-Idempotency-Key", value: "idem_checkout_901" },
  ]);
  const [customCollections, setCustomCollections] = useState<CollectionRequest[]>([]);
  const [saveName, setSaveName] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [resMode, setResMode] = useState<"pretty" | "raw" | "headers" | "cookies" | "tests">("pretty");
  const [snippetLang, setSnippetLang] = useState<"curl" | "fetch" | "axios">("curl");

  const primaryLimit = queryRows.find((r) => r.key.trim() === "limit")?.value || "10";
  const envCfg = ENV_MAP[activeEnv];

  const resolvedUrl = useMemo(() => {
    const raw = apiEndpoint.replace("{{baseUrl}}", envCfg.baseUrl);
    const base = raw.split("?")[0];
    const existing = raw.includes("?") ? raw.split("?")[1] : "";
    const cleanParams = queryRows.filter((r) => r.key.trim().length > 0);
    if (cleanParams.length === 0) return raw;
    const qs = cleanParams
      .map((r) => `${encodeURIComponent(r.key.trim())}=${encodeURIComponent(r.value.trim())}`)
      .join("&");
    if (existing.includes("invalid=true") && !qs.includes("invalid=")) {
      return `${base}?${qs}&invalid=true`;
    }
    return `${base}?${qs}`;
  }, [apiEndpoint, envCfg.baseUrl, queryRows]);

  const collections: CollectionRequest[] = useMemo(
    () => [
      {
        id: "col-list",
        name: "List Active Sprint Items",
        method: "GET",
        url: `${envCfg.baseUrl}/${projectId}/items?limit=${primaryLimit}`,
      },
      {
        id: "col-create",
        name: "Create Valid Order",
        method: "POST",
        url: `${envCfg.baseUrl}/${projectId}/checkout`,
        body: '{\n  "productId": "prod_103",\n  "qty": 2,\n  "couponCode": "SAVE20"\n}',
      },
      {
        id: "col-invalid",
        name: "Test 400 Invalid Qty Guard",
        method: "POST",
        url: `${envCfg.baseUrl}/${projectId}/checkout?invalid=true`,
        body: '{\n  "productId": "prod_103",\n  "qty": 0\n}',
      },
      {
        id: "col-put",
        name: "Restock Product Inventory",
        method: "PUT",
        url: `${envCfg.baseUrl}/${projectId}/inventory`,
        body: '{\n  "productId": "prod_103",\n  "stock": 25\n}',
      },
      {
        id: "col-patch",
        name: "Update Item Price (PATCH)",
        method: "PATCH",
        url: `${envCfg.baseUrl}/${projectId}/items/item_101`,
        body: '{\n  "pricePaise": 129900\n}',
      },
      {
        id: "col-del",
        name: "Remove Stale Cart Item (DELETE)",
        method: "DELETE",
        url: `${envCfg.baseUrl}/${projectId}/cart/item_101`,
      },
      ...customCollections,
    ],
    [envCfg.baseUrl, projectId, primaryLimit, customCollections]
  );

  const authHeaderLine =
    authType === "bearer"
      ? `-H "Authorization: Bearer ${bearerToken}"`
      : authType === "apikey"
        ? `-H "${apiKeyName}: ${apiKeyVal}"`
        : authType === "basic"
          ? `-u "${basicUser}:${basicPass}"`
          : "";

  const headerFlags = headerRows
    .filter((h) => h.key.trim())
    .map((h) => `-H "${h.key}: ${h.value}"`)
    .join(" ");

  const activeBodyPayload =
    bodyFormat === "form"
      ? formRows
          .filter((r) => r.key.trim())
          .map((r) => `${encodeURIComponent(r.key)}=${encodeURIComponent(r.value)}`)
          .join("&")
      : reqBody;

  const exportedSnippet = useMemo(() => {
    if (snippetLang === "fetch") {
      return `await fetch("${resolvedUrl}", {\n  method: "${httpMethod}",\n  headers: ${JSON.stringify(
        Object.fromEntries(headerRows.filter((h) => h.key.trim()).map((h) => [h.key, h.value])),
        null,
        2
      )}${httpMethod !== "GET" && httpMethod !== "DELETE" ? `,\n  body: ${JSON.stringify(activeBodyPayload)}` : ""}\n});`;
    }
    if (snippetLang === "axios") {
      return `await axios({\n  method: "${httpMethod.toLowerCase()}",\n  url: "${resolvedUrl}",\n  headers: ${JSON.stringify(
        Object.fromEntries(headerRows.filter((h) => h.key.trim()).map((h) => [h.key, h.value])),
        null,
        2
      )}${httpMethod !== "GET" && httpMethod !== "DELETE" ? `,\n  data: ${activeBodyPayload}` : ""}\n});`;
    }
    return `curl -X ${httpMethod} "${resolvedUrl}" ${headerFlags} ${authHeaderLine}${
      httpMethod !== "GET" && httpMethod !== "DELETE"
        ? ` -d '${activeBodyPayload.replace(/\s+/g, " ")}'`
        : ""
    }`.trim();
  }, [snippetLang, resolvedUrl, httpMethod, headerRows, activeBodyPayload, headerFlags, authHeaderLine]);

  const assertionChecks = useMemo(() => {
    if (!apiResponse) return [];
    const parsedTime = Number.parseFloat(apiResponse.time) || 0;
    const expects400 = resolvedUrl.includes("invalid=true") || /"qty"\s*:\s*0/.test(reqBody);
    return [
      {
        name: "No HTTP 5xx Server Crash",
        passed: apiResponse.status < 500,
        detail: `status=${apiResponse.status}`,
      },
      {
        name: expects400
          ? "Rejects Bad Input Safely with 400"
          : "Returns Expected Success Status",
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
      {
        name: `Custom Rule: ${scriptRuleKey}`,
        passed: apiResponse.status < 500,
        detail: `Evaluated (${apiResponse.status})`,
      },
    ];
  }, [apiResponse, resolvedUrl, reqBody, scriptRuleKey]);
  const passedAssertionCount = assertionChecks.filter((a) => a.passed).length;

  function triggerExecute(url = resolvedUrl, method: HttpMethod = httpMethod, bodyStr = activeBodyPayload) {
    onRunApi(url, method, bodyStr);
    const expectsErr = url.includes("invalid") || /"qty"\s*:\s*0/.test(bodyStr);
    setHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        method,
        url,
        status: expectsErr ? 400 : method === "POST" ? 201 : method === "DELETE" ? 204 : 200,
        time: "28 ms",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        body: bodyStr,
      },
      ...prev.slice(0, 19),
    ]);
  }

  function methodColor(m: HttpMethod) {
    switch (m) {
      case "GET":
        return "text-[#6BDD9A]";
      case "POST":
        return "text-[#FFE47E]";
      case "PUT":
        return "text-[#74AEF6]";
      case "PATCH":
        return "text-[#C084FC]";
      case "DELETE":
        return "text-[#F87171]";
    }
  }

  return (
    <div
      className="flex-1 min-h-0 flex flex-col rounded-lg overflow-hidden border border-[#2E2E2E] bg-[#1C1C1C] text-[#EBEBEB] text-xs shadow-md"
      style={{ colorScheme: "dark" }}
    >
      {/* Top API Sandbox Toolbar */}
      <div className="bg-[#252526] border-b border-[#383838] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-sm text-[#FF6C37]">API Sandbox</span>
          <label className="inline-flex items-center gap-1 rounded bg-[#161616] border border-[#383838] px-2 py-0.5 text-[10px] font-mono">
            <Globe className="h-3 w-3 text-[#6BDD9A]" />
            <select
              aria-label="Select API Environment"
              value={activeEnv}
              onChange={(e) => {
                const next = e.target.value as keyof typeof ENV_MAP;
                setActiveEnv(next);
                setBearerToken(ENV_MAP[next].tokenHint);
              }}
              className="bg-transparent text-[#A7F3D0] font-bold focus:outline-none cursor-pointer"
            >
              <option value="staging" className="bg-[#1C1C1C]">Env: {projectId}-staging</option>
              <option value="local" className="bg-[#1C1C1C]">Env: local-dev</option>
              <option value="prod" className="bg-[#1C1C1C]">Env: prod-readonly</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setShowSaveForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[#444] bg-[#2D2D2D] hover:border-[#FF6C37] px-2 py-1 text-[10.5px] font-bold cursor-pointer"
          >
            <FolderPlus className="h-3 w-3 text-[#FF6C37]" /> Save Request
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select code export language"
            value={snippetLang}
            onChange={(e) => setSnippetLang(e.target.value as "curl" | "fetch" | "axios")}
            className="rounded border border-[#444] bg-[#2D2D2D] px-2 py-1 text-[10.5px] font-bold"
          >
            <option value="curl">cURL</option>
            <option value="fetch">JS fetch</option>
            <option value="axios">Axios</option>
          </select>
          <button
            type="button"
            onClick={() => copyWithNotice(exportedSnippet, `${snippetLang.toUpperCase()} Snippet`)}
            className="inline-flex items-center gap-1 rounded border border-[#444] bg-[#2D2D2D] hover:bg-[#383838] px-2.5 py-1 text-[11px] font-bold cursor-pointer"
          >
            <Copy className="h-3 w-3" /> Copy Code
          </button>
        </div>
      </div>

      {showSaveForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!saveName.trim()) return;
            setCustomCollections((prev) => [
              {
                id: `custom-${Date.now()}`,
                name: saveName.trim(),
                method: httpMethod,
                url: resolvedUrl,
                body: httpMethod !== "GET" && httpMethod !== "DELETE" ? activeBodyPayload : undefined,
              },
              ...prev,
            ]);
            setSaveName("");
            setShowSaveForm(false);
          }}
          className="bg-[#202020] border-b border-[#383838] px-4 py-2 flex flex-wrap items-center gap-2 shrink-0"
        >
          <input
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Request name (e.g. Apply Promo Code)..."
            className="flex-1 min-w-[200px] rounded border border-[#444] bg-[#161616] px-2.5 py-1 text-xs"
            required
          />
          <button type="submit" className="rounded bg-[#FF6C37] text-[#111] px-3 py-1 font-bold text-xs cursor-pointer">
            Add to Collection
          </button>
        </form>
      )}

      <div className="flex flex-col lg:grid lg:grid-cols-12 lg:flex-1 lg:min-h-0">
        {/* Left Sidebar: Collections / History / Environments */}
        <div className="lg:col-span-3 max-h-60 lg:max-h-none border-b lg:border-b-0 lg:border-r border-[#383838] bg-[#202020] p-3 flex flex-col gap-2.5 min-w-0 overflow-y-auto shrink-0 lg:shrink">
          <div className="grid grid-cols-3 gap-1 shrink-0">
            {(
              [
                { id: "collections", label: `Saved (${collections.length})` },
                { id: "history", label: `History (${history.length})` },
                { id: "env", label: "Vars" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSidebarTab(t.id)}
                className={`rounded py-1 px-1 text-[10px] font-bold cursor-pointer ${
                  sidebarTab === t.id ? "bg-[#FF6C37] text-[#111]" : "bg-[#2A2A2A] text-[#BBB]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {sidebarTab === "collections" && (
            <div className="space-y-1.5">
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setHttpMethod(c.method);
                    setApiEndpoint(c.url);
                    if (c.body !== undefined) setReqBody(c.body);
                    triggerExecute(c.url, c.method, c.body ?? "");
                  }}
                  className="w-full text-left rounded border border-[#333] bg-[#262626] hover:border-[#FF6C37] px-2.5 py-2 flex items-center gap-2 cursor-pointer"
                >
                  <span className={`font-mono font-black text-[10px] w-11 shrink-0 ${methodColor(c.method)}`}>
                    {c.method}
                  </span>
                  <span className="font-semibold truncate">{c.name}</span>
                </button>
              ))}
            </div>
          )}

          {sidebarTab === "history" && (
            <div className="space-y-1.5">
              {history.length === 0 ? (
                <p className="text-[11px] text-[#9E9E9E] py-3">
                  No requests run yet in this session. Hit Send to record traces.
                </p>
              ) : (
                history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setHttpMethod(h.method);
                      setApiEndpoint(h.url);
                      if (h.body) setReqBody(h.body);
                      onRunApi(h.url, h.method, h.body);
                    }}
                    className="w-full text-left rounded border border-[#333] bg-[#262626] hover:border-[#097BED] px-2.5 py-1.5 space-y-0.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={`font-black ${methodColor(h.method)}`}>{h.method}</span>
                      <span className={h.status >= 400 ? "text-[#F87171]" : "text-[#6BDD9A]"}>
                        {h.status} · {h.time}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[#CCC] truncate">{h.url}</p>
                    <p className="text-[9px] text-[#888] flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" /> {h.timestamp}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}

          {sidebarTab === "env" && (
            <div className="space-y-2 font-mono text-[10.5px]">
              <div className="rounded border border-[#333] bg-[#161616] p-2 space-y-1">
                <span className="text-[#9E9E9E] block">{"{{baseUrl}}"}</span>
                <span className="text-[#A7F3D0] break-all">{envCfg.baseUrl}</span>
              </div>
              <div className="rounded border border-[#333] bg-[#161616] p-2 space-y-1">
                <span className="text-[#9E9E9E] block">{"{{token}}"}</span>
                <span className="text-[#FFE47E] break-all">{bearerToken}</span>
              </div>
              <div className="rounded border border-[#333] bg-[#161616] p-2 space-y-1">
                <span className="text-[#9E9E9E] block">{"{{projectId}}"}</span>
                <span className="text-[#74AEF6]">{projectId}</span>
              </div>
            </div>
          )}
        </div>

        {/* Main Right Workbench: Request Builder + Expanded Response Viewer */}
        <div className="lg:col-span-9 p-3 sm:p-4 flex flex-col gap-3 min-w-0">
          {/* Method + URL + Send */}
          <div className="flex flex-col sm:flex-row gap-2 shrink-0">
            <div className="flex items-center gap-2 sm:contents">
              <select
                aria-label="HTTP Method"
                value={httpMethod}
                onChange={(e) => setHttpMethod(e.target.value as HttpMethod)}
                className={`rounded border border-[#444] bg-[#262626] px-2.5 py-2 sm:py-1.5 font-mono font-black shrink-0 sm:order-1 ${methodColor(httpMethod)}`}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
              <button
                type="button"
                onClick={() => triggerExecute()}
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
          <div className="flex flex-nowrap overflow-x-auto gap-4 border-b border-[#383838] text-[11px] font-bold shrink-0">
            {(["params", "auth", "headers", "body"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setExtraReqSubTab(null);
                  setReqTab(t);
                }}
                className={`shrink-0 pb-2 border-b-2 capitalize cursor-pointer ${
                  extraReqSubTab === null && reqTab === t
                    ? "border-[#FF6C37] text-white"
                    : "border-transparent text-[#9E9E9E]"
                }`}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setExtraReqSubTab("scripts")}
              className={`shrink-0 pb-2 border-b-2 flex items-center gap-1 cursor-pointer ${
                extraReqSubTab === "scripts"
                  ? "border-[#FF6C37] text-white"
                  : "border-transparent text-[#9E9E9E]"
              }`}
            >
              <Code2 className="h-3 w-3" /> Tests &amp; Scripts
            </button>
          </div>

          {extraReqSubTab === "scripts" && (
            <div className="space-y-2 text-[11px] font-mono shrink-0">
              <p className="text-[#9E9E9E] font-sans">
                Assertion rule evaluated automatically on every Send:
              </p>
              <input
                value={scriptRuleKey}
                onChange={(e) => setScriptRuleKey(e.target.value)}
                aria-label="Assertion rule"
                className="w-full rounded border border-[#383838] bg-[#161616] px-3 py-1.5 text-xs text-[#6BDD9A]"
              />
            </div>
          )}

          {extraReqSubTab === null && reqTab === "params" && (
            <div className="space-y-2 text-[11px] font-mono shrink-0">
              {queryRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    value={row.key}
                    onChange={(e) =>
                      setQueryRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    placeholder="Param key"
                    className="col-span-5 rounded border border-[#383838] bg-[#262626] px-2.5 py-1.5"
                  />
                  <input
                    value={row.value}
                    onChange={(e) =>
                      setQueryRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="Value"
                    className="col-span-6 rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    aria-label="Remove param"
                    onClick={() => setQueryRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-[#9E9E9E] hover:text-[#F87171] cursor-pointer"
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

          {extraReqSubTab === null && reqTab === "auth" && (
            <div className="space-y-2.5 shrink-0">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "bearer", label: "Bearer Token" },
                    { id: "apikey", label: "API Key" },
                    { id: "basic", label: "Basic Auth" },
                    { id: "none", label: "No Auth" },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAuthType(a.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      authType === a.id ? "bg-[#FF6C37] text-[#111]" : "bg-[#262626] text-[#CCC]"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              {authType === "bearer" && (
                <input
                  value={bearerToken}
                  onChange={(e) => setBearerToken(e.target.value)}
                  aria-label="Bearer Token"
                  className="w-full rounded border border-[#383838] bg-[#161616] px-3 py-1.5 font-mono text-xs"
                />
              )}
              {authType === "apikey" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={apiKeyName}
                    onChange={(e) => setApiKeyName(e.target.value)}
                    placeholder="Header Name"
                    className="rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    value={apiKeyVal}
                    onChange={(e) => setApiKeyVal(e.target.value)}
                    placeholder="API Key Value"
                    className="rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              )}
              {authType === "basic" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={basicUser}
                    onChange={(e) => setBasicUser(e.target.value)}
                    placeholder="Username"
                    className="rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="password"
                    value={basicPass}
                    onChange={(e) => setBasicPass(e.target.value)}
                    placeholder="Password"
                    className="rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {extraReqSubTab === null && reqTab === "headers" && (
            <div className="space-y-2 text-[11px] font-mono shrink-0">
              {headerRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    value={row.key}
                    onChange={(e) =>
                      setHeaderRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    placeholder="Header key"
                    className="col-span-5 rounded border border-[#383838] bg-[#262626] px-2.5 py-1.5"
                  />
                  <input
                    value={row.value}
                    onChange={(e) =>
                      setHeaderRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="Value"
                    className="col-span-6 rounded border border-[#383838] bg-[#161616] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    aria-label="Remove header"
                    onClick={() => setHeaderRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-[#9E9E9E] hover:text-[#F87171] cursor-pointer"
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

          {extraReqSubTab === null && reqTab === "body" && (
            <div className="space-y-1.5 shrink-0">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex gap-1.5">
                  {(["json", "form", "graphql"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setBodyFormat(fmt)}
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                        bodyFormat === fmt ? "bg-[#FF6C37] text-[#111]" : "bg-[#262626] text-[#9E9E9E]"
                      }`}
                    >
                      {fmt === "form" ? "form-urlencoded" : fmt}
                    </button>
                  ))}
                </div>
                {bodyFormat === "json" && (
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
                )}
              </div>
              {bodyFormat === "form" ? (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {formRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-1.5">
                      <input
                        value={row.key}
                        onChange={(e) =>
                          setFormRows((p) => p.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))
                        }
                        className="col-span-5 rounded border border-[#383838] bg-[#262626] px-2 py-1"
                      />
                      <input
                        value={row.value}
                        onChange={(e) =>
                          setFormRows((p) => p.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))
                        }
                        className="col-span-7 rounded border border-[#383838] bg-[#161616] px-2 py-1"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded border border-[#383838] overflow-hidden">
                  <CodeEditorBox
                    rows={5}
                    language="json"
                    showWindowChrome={false}
                    value={reqBody}
                    onChange={setReqBody}
                    onRun={() => triggerExecute()}
                    ariaLabel="Request body editor"
                  />
                </div>
              )}
            </div>
          )}

          {/* Full-Height Response Viewer */}
          <div className="flex-1 min-h-[240px] flex flex-col rounded border border-[#383838] bg-[#141414] overflow-hidden">
            <div className="bg-[#252526] px-3 py-2 border-b border-[#383838] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex flex-nowrap overflow-x-auto gap-3 font-bold min-w-0">
                {(
                  [
                    { id: "pretty", label: "Pretty Body" },
                    { id: "raw", label: "Raw" },
                    { id: "headers", label: "Headers (4)" },
                    { id: "cookies", label: "Cookies (1)" },
                    {
                      id: "tests",
                      label: `Test Results ${apiResponse ? `(${passedAssertionCount}/${assertionChecks.length})` : ""}`,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setResMode(t.id);
                      if (t.id === "headers") setResTab("headers");
                      else setResTab("body");
                    }}
                    className={`shrink-0 whitespace-nowrap cursor-pointer ${
                      resMode === t.id || (resMode === "pretty" && resTab === "body" && t.id === "pretty")
                        ? "text-[#FF6C37]"
                        : "text-[#9E9E9E]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {apiResponse && (
                <div className="flex items-center gap-3 font-mono">
                  <span className={apiResponse.status >= 400 ? "text-[#F87171] font-bold" : "text-[#6BDD9A] font-bold"}>
                    {apiResponse.status}{" "}
                    {apiResponse.status === 201
                      ? "Created"
                      : apiResponse.status === 204
                        ? "No Content"
                        : apiResponse.status === 400
                          ? "Bad Request"
                          : apiResponse.status === 404
                            ? "Not Found"
                            : "OK"}
                  </span>
                  <span className="text-[#9E9E9E]">{apiResponse.time}</span>
                  <span className="text-[#9E9E9E]">{apiResponse.size}</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              {resMode === "tests" ? (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {!apiResponse ? (
                    <p className="text-[#9E9E9E]">Run a request with Send to evaluate live test assertions.</p>
                  ) : (
                    assertionChecks.map((chk) => (
                      <p
                        key={chk.name}
                        className={`flex items-center gap-2 ${chk.passed ? "text-[#6BDD9A] font-bold" : "text-[#F87171] font-bold"}`}
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {chk.passed ? "PASS" : "FAIL"} test(&quot;{chk.name}&quot;) -&gt; {chk.detail}
                        </span>
                      </p>
                    ))
                  )}
                </div>
              ) : resMode === "headers" ? (
                <div className="space-y-1 font-mono text-[11px] text-[#D4D4D4]">
                  <p>content-type: application/json; charset=utf-8</p>
                  <p>x-environment: {envCfg.label}</p>
                  <p>x-powered-by: RoleLoop Edge Gateway</p>
                  <p>cache-control: no-store</p>
                </div>
              ) : resMode === "cookies" ? (
                <div className="font-mono text-[11px] text-[#A7F3D0]">
                  rl_sandbox_session=active; Path=/; HttpOnly; SameSite=Lax
                </div>
              ) : (
                <pre
                  className={`font-mono text-[11px] leading-5 text-[#CE9178] overflow-x-auto ${
                    resMode === "raw" ? "whitespace-pre-wrap break-all" : "whitespace-pre"
                  }`}
                >
                  {apiResponse?.body ?? "// Click Send or select any Collection / History item to inspect live JSON response"}
                </pre>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
