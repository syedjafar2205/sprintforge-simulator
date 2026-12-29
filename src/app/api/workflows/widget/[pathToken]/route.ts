import { NextResponse } from "next/server";
import { extractClientIpAddress } from "../../../../../domain/security";
import { issueWorkflowUiToken } from "../../../../../domain/workflows/public-ui-token";
import { checkDistributedRateLimit } from "../../../../../repositories/auth-state";
import {
  getWorkflowWithActiveVersion,
  lookupWebhookByPathToken,
} from "../../../../../repositories/workflow-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ pathToken: string }> }
) {
  const clientIp = extractClientIpAddress(request);
  const allowed = await checkDistributedRateLimit(`wf-widget:${clientIp}`, 60, 60_000);
  if (!allowed) {
    return new NextResponse("// Too many widget requests. Please retry shortly.", {
      status: 429,
      headers: { "Content-Type": "application/javascript; charset=utf-8" },
    });
  }

  const { pathToken } = await context.params;
  const lookup = await lookupWebhookByPathToken(pathToken);
  if (!lookup) {
    return new NextResponse("// Workflow widget not found or inactive.", {
      status: 404,
      headers: { "Content-Type": "application/javascript; charset=utf-8" },
    });
  }

  const loaded = await getWorkflowWithActiveVersion(
    lookup.stored.tenantId,
    lookup.stored.workflowId
  );
  if (!loaded || loaded.workflow.status !== "published") {
    return new NextResponse("// Target workflow must be Published before embedding widget.", {
      status: 404,
      headers: { "Content-Type": "application/javascript; charset=utf-8" },
    });
  }

  const reqUrl = new URL(request.url);
  const originLiteral = JSON.stringify(reqUrl.origin);
  const tokenLiteral = JSON.stringify(pathToken);
  const titleLiteral = JSON.stringify(loaded.workflow.name || "AI Assistant");
  const uiTokenLiteral = JSON.stringify(issueWorkflowUiToken(pathToken, "embed-widget"));

  const js = `(function(){
  if (typeof window === "undefined" || window.__rlWidgetLoaded_${JSON.stringify(pathToken).replace(/[^a-zA-Z0-9_]/g, "_")}) return;
  window.__rlWidgetLoaded_${JSON.stringify(pathToken).replace(/[^a-zA-Z0-9_]/g, "_")} = true;
  var ORIGIN = ${originLiteral};
  var TOKEN = ${tokenLiteral};
  var TITLE = ${titleLiteral};
  var UI_TOKEN = ${uiTokenLiteral};
  var CHAT_URL = ORIGIN + "/chat/" + encodeURIComponent(TOKEN);
  var HOOK_URL = ORIGIN + "/api/webhooks/workflows/" + encodeURIComponent(TOKEN);
  var SESSION_KEY = "rl_chat_sid_" + TOKEN;
  var sessionId = "";
  try {
    sessionId = sessionStorage.getItem(SESSION_KEY) || "";
    if (!sessionId) {
      sessionId = "web_" + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch (e) {
    sessionId = "web_" + Math.random().toString(36).slice(2, 10);
  }

  var host = document.createElement("div");
  host.setAttribute("data-rl-widget", TOKEN);
  host.style.cssText = "position:fixed;bottom:20px;right:20px;z-index:2147483000;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;";
  document.body.appendChild(host);

  var panel = document.createElement("div");
  panel.style.cssText = "display:none;flex-direction:column;width:350px;max-width:calc(100vw - 32px);height:470px;max-height:calc(100vh - 100px);max-height:calc(100dvh - 100px);margin-bottom:12px;border-radius:18px;border:1px solid rgba(15,23,42,0.14);background:#0f172a;color:#f8fafc;box-shadow:0 24px 60px rgba(2,6,23,0.45);overflow:hidden;";
  host.appendChild(panel);

  var header = document.createElement("div");
  header.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#4f46e5;color:#fff;";
  var titleEl = document.createElement("div");
  titleEl.style.cssText = "font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  titleEl.textContent = TITLE;
  var headerActions = document.createElement("div");
  headerActions.style.cssText = "display:flex;align-items:center;gap:8px;flex-shrink:0;";
  var openLink = document.createElement("a");
  openLink.href = CHAT_URL;
  openLink.target = "_blank";
  openLink.rel = "noopener noreferrer";
  openLink.textContent = "Expand";
  openLink.style.cssText = "font-size:11px;font-weight:600;color:#e0e7ff;text-decoration:none;";
  var closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close chat");
  closeBtn.textContent = "×";
  closeBtn.style.cssText = "background:rgba(255,255,255,0.18);border:none;color:#fff;width:24px;height:24px;border-radius:999px;font-size:16px;line-height:1;cursor:pointer;";
  headerActions.appendChild(openLink);
  headerActions.appendChild(closeBtn);
  header.appendChild(titleEl);
  header.appendChild(headerActions);
  panel.appendChild(header);

  var stream = document.createElement("div");
  stream.style.cssText = "flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#0b1120;";
  panel.appendChild(stream);

  function addBubble(role, text) {
    var row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:" + (role === "user" ? "flex-end" : "flex-start") + ";";
    var bubble = document.createElement("div");
    bubble.style.cssText = "max-width:84%;padding:8px 11px;border-radius:14px;font-size:12.5px;line-height:1.45;white-space:pre-wrap;word-break:break-word;" +
      (role === "user"
        ? "background:#4f46e5;color:#fff;border-top-right-radius:4px;"
        : "background:#1e293b;color:#f1f5f9;border:1px solid rgba(255,255,255,0.08);border-top-left-radius:4px;");
    bubble.textContent = text;
    row.appendChild(bubble);
    stream.appendChild(row);
    stream.scrollTop = stream.scrollHeight;
    return bubble;
  }

  addBubble("assistant", "Hi! Ask me anything.");

  var form = document.createElement("form");
  form.style.cssText = "display:flex;gap:6px;padding:10px;border-top:1px solid rgba(255,255,255,0.1);background:#0f172a;";
  var input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Type a message...";
  input.style.cssText = "flex:1;min-width:0;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,0.16);background:#1e293b;color:#fff;padding:0 12px;font-size:12.5px;outline:none;";
  var sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.textContent = "Send";
  sendBtn.style.cssText = "height:36px;padding:0 14px;border-radius:999px;border:none;background:#4f46e5;color:#fff;font-size:12px;font-weight:700;cursor:pointer;";
  form.appendChild(input);
  form.appendChild(sendBtn);
  panel.appendChild(form);

  var launcher = document.createElement("button");
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open " + TITLE);
  launcher.textContent = "💬";
  launcher.style.cssText = "margin-left:auto;display:flex;align-items:center;justify-content:center;width:54px;height:54px;border-radius:999px;border:none;background:#4f46e5;color:#fff;font-size:22px;box-shadow:0 12px 30px rgba(79,70,229,0.45);cursor:pointer;";
  host.appendChild(launcher);

  var open = false;
  function setOpen(next) {
    open = next;
    panel.style.display = open ? "flex" : "none";
    if (open) setTimeout(function(){ input.focus(); }, 40);
  }
  launcher.addEventListener("click", function(){ setOpen(!open); });
  closeBtn.addEventListener("click", function(){ setOpen(false); });

  function pickReply(data) {
    if (!data) return "Done.";
    var cands = [data.agentOutput, data.output];
    for (var i = 0; i < cands.length; i++) {
      var item = cands[i];
      if (!item || typeof item !== "object") continue;
      if (item.object && typeof item.object === "object") {
        var o = item.object;
        if (typeof o.reply === "string" && o.reply.trim()) return o.reply.trim();
        if (typeof o.answer === "string" && o.answer.trim()) return o.answer.trim();
        if (typeof o.summary === "string" && o.summary.trim()) return o.summary.trim();
      }
      if (typeof item.reply === "string" && item.reply.trim()) return item.reply.trim();
      if (typeof item.answer === "string" && item.answer.trim()) return item.answer.trim();
      if (typeof item.text === "string" && item.text.trim()) return item.text.trim();
      if (typeof item.summary === "string" && item.summary.trim()) return item.summary.trim();
    }
    if (data.status === "awaiting_approval") {
      return "Submitted for human approval. A reviewer will approve shortly.";
    }
    return data.error || "Response received.";
  }

  form.addEventListener("submit", function(ev){
    ev.preventDefault();
    var text = (input.value || "").trim();
    if (!text || sendBtn.disabled) return;
    addBubble("user", text);
    input.value = "";
    sendBtn.disabled = true;
    var pendingBubble = addBubble("assistant", "Thinking...");
    fetch(HOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-RoleLoop-Source": "embed-widget",
        "X-RoleLoop-UI-Token": UI_TOKEN
      },
      body: JSON.stringify({
        chatSessionId: sessionId,
        userId: sessionId,
        Body: text,
        message: text,
        channel: "embed_widget"
      })
    }).then(function(r){ return r.json(); })
      .then(function(data){
        pendingBubble.textContent = pickReply(data);
      })
      .catch(function(){
        pendingBubble.textContent = "Unable to reach workflow endpoint right now.";
      })
      .finally(function(){
        sendBtn.disabled = false;
      });
  });
})();`;

  return new NextResponse(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
