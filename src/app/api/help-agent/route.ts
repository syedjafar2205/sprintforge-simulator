import { NextResponse } from "next/server";
import { checkRateLimit } from "../../../domain/edge-security";
import {
  answerHelpQuestion,
  type HelpActionLink,
  type HelpReply,
  type HelpUserContext,
} from "../../../domain/help-agent";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../domain/security";

const NO_STORE = { "Cache-Control": "no-store" };

const SYSTEM_PROMPT = `You are RoleLoop Help Guide — a warm, ultra-clear assistant helping college students (including complete 1st-year beginners) navigate and use RoleLoop cleanly.
Respond ONLY in valid JSON with keys:
{
  "title": "short 3-8 word heading",
  "steps": ["1-2 short clear sentences or numbered steps in simple English"],
  "hinglishTip": "optional 1-line simple Hinglish summary",
  "suggestedRoute": "optional route path from [/learn, /playground, /workspace, /, /flow, /tools, /pricing, /portfolio/priya_strict]"
}
Facts about RoleLoop (NEVER invent fake features):
- Sidebar has 5 core pages: Lobby (/), Visual Learning Hub (/learn), Coding Playground (/playground), My Role Workspace (/workspace), Verified Portfolio (/portfolio/...), plus More Company Tools (Delivery Flow /flow, 100-Project Roadmap /workspace?tab=roadmap, Company Tools /tools, Plan & Billing /pricing).
- Free 5-Day Starter includes Project #1 (ShopFast Commerce, Days 1-5), Track 1 SQL Visual Lessons (57 lessons, free), and 5 Browser IDE Consoles (Java, Python, JS/TS, SQL, HTML with First 5-Line Programs).
- Pro Plan is ₹199/mo (Razorpay): unlocks Tracks 2-12 (414 visual lessons total), Projects 2-100, all 14 IT team roles, 40 Auto-Graded Exams, 120 Interview Coding Qs, Standup, Squad Chat, Mock Interview, Company Tools, and live Verified Portfolio.
- Workspace Day 1: Read "What You Need to Do", edit starter code in right editor, run unit tests, tap Super Hint if stuck, then click Submit Work. Day 2 unlocks via Fast-Track button when shown or 04:00 AM IST.
- Campus Event Code (e.g., VIT-2026) bypasses shared college Wi-Fi IP trial limits.`;

function buildActionsForRoute(route?: string): HelpActionLink[] | undefined {
  if (!route) return undefined;
  const clean = route.trim();
  const labelMap: Array<[string, string]> = [
    ["/learn", "Open Visual Learning Hub"],
    ["/playground", "Open Coding Playground"],
    ["/workspace?tab=quality", "Open Code Audit Tab"],
    ["/workspace?tab=roadmap", "Open 100-Project Roadmap"],
    ["/workspace", "Open My Role Workspace"],
    ["/flow", "See 14-Role Delivery Flow"],
    ["/tools", "Open Company Tools"],
    ["/pricing", "View Plans & Pro (₹199/mo)"],
    ["/portfolio", "Open Verified Portfolio"],
  ];
  for (const [prefix, label] of labelMap) {
    if (clean.startsWith(prefix)) {
      return [{ label, href: clean }];
    }
  }
  return undefined;
}

async function queryExternalLlm(
  message: string,
  pathname: string,
  ctx?: HelpUserContext,
  history?: Array<{ question?: string; title?: string }>
): Promise<HelpReply | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) return null;

  const userPrompt = [
    `Current page: ${pathname}`,
    ctx?.studentName ? `Student name: ${ctx.studentName}` : "",
    ctx?.activeRoleName ? `Active role: ${ctx.activeRoleName}` : "",
    ctx?.projectNumber ? `Project #${ctx.projectNumber}` : "",
    typeof ctx?.isPro === "boolean" ? `Plan: ${ctx.isPro ? "Pro" : "Free Starter"}` : "",
    history && history.length > 0
      ? `Recent context: ${history
          .slice(-2)
          .map((h) => `${h.question ?? ""} -> ${h.title ?? ""}`)
          .join(" | ")}`
      : "",
    `Student question: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    let rawJsonText = "";
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(6500),
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${SYSTEM_PROMPT}\n\n${userPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 320,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (!res.ok) return null;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawJsonText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: AbortSignal.timeout(6500),
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.35,
          max_tokens: 320,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawJsonText = json.choices?.[0]?.message?.content ?? "";
    }

    if (!rawJsonText.trim()) return null;
    const parsed = JSON.parse(rawJsonText) as {
      title?: string;
      steps?: unknown;
      hinglishTip?: string;
      suggestedRoute?: string;
    };
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps
          .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
          .slice(0, 4)
      : [];
    if (!parsed.title?.trim() || steps.length === 0) return null;

    return {
      title: parsed.title.trim().slice(0, 120),
      steps,
      hinglishTip:
        typeof parsed.hinglishTip === "string" && parsed.hinglishTip.trim()
          ? parsed.hinglishTip.trim().slice(0, 260)
          : undefined,
      actions: buildActionsForRoute(parsed.suggestedRoute),
      mode: "llm",
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401, headers: NO_STORE }
    );
  }
  if (!checkRateLimit(`help-agent:${session.id}`, 30, 60_000)) {
    return NextResponse.json(
      { error: "Too many help requests. Please wait a moment." },
      { status: 429, headers: NO_STORE }
    );
  }

  const parsed = await parseBoundedJson<{
    message?: string;
    pathname?: string;
    context?: HelpUserContext;
    history?: Array<{ question?: string; title?: string }>;
  }>(request, 16_384);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status, headers: NO_STORE }
    );
  }

  const message = (parsed.data.message ?? "").trim().slice(0, 500);
  const pathname = (parsed.data.pathname ?? "/").trim().slice(0, 120);
  const ctx = parsed.data.context;

  // Try real LLM first when configured (skipping trivial greetings so greetings stay instant)
  const localReply = answerHelpQuestion(message, pathname, ctx);
  const isSimpleGreeting =
    /^(hi+|hello+|hey+|thanks|thank you|ok|bye)[!.]*$/i.test(message);

  if (!isSimpleGreeting) {
    const llmReply = await queryExternalLlm(
      message,
      pathname,
      ctx,
      parsed.data.history
    );
    if (llmReply) {
      return NextResponse.json({ reply: llmReply }, { headers: NO_STORE });
    }
  }

  return NextResponse.json({ reply: localReply }, { headers: NO_STORE });
}
