import { NextResponse } from "next/server";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";
import {
  answerHelpQuestion,
  type HelpActionLink,
  type HelpReply,
  type HelpUserContext,
} from "../../../domain/help-agent";
import { parseBoundedJson, readVerifiedSessionFromRequest } from "../../../domain/security";

const NO_STORE = { "Cache-Control": "no-store" };

const SYSTEM_PROMPT = `You are RoleLoop AI Copilot — a knowledgeable, friendly full-stack engineering mentor and RoleLoop guide helping students learn, debug code, understand concepts, and ship real company projects.
Respond ONLY in valid JSON with these keys:
{
  "title": "clear concise heading (4-10 words)",
  "answer": "natural, conversational AI explanation (2-5 clear sentences directly answering their question in plain English)",
  "steps": ["concrete numbered or bulleted actionable takeaways (2-5 items, each 1-2 sentences)"],
  "codeExample": { "language": "python|java|sql|tsx|js", "code": "optional short runnable code snippet when helpful" },
  "followUps": ["2 relevant follow-up questions the student might ask next"],
  "suggestedRoute": "optional route path from [/learn, /playground, /workspace, /, /flow, /tools, /qualifier, /pricing, /portfolio/priya_strict]"
}
Real RoleLoop facts (NEVER invent fake features):
- What RoleLoop is & how it helps students: RoleLoop is an interactive IT company sprint simulator & visual learning platform that helps students become placement-ready by combining Visual Learning Hub (/learn), live 14-role IT company projects with AI teammates (/workspace), an in-browser 5-language IDE & coding/aptitude prep (/playground & /qualifier), and a Verified Portfolio with ATS Resume Bullets.
- Sidebar core steps: Lobby (/), Visual Learning Hub (/learn), AI & Agentic AI (/ai-academy), Coding Arena (/challenges), Coding Playground (/playground), My Role Workspace (/workspace), Verified Portfolio (/portfolio/...), plus More Company Tools (Team Workflow /flow, 125 Real Projects /workspace?tab=roadmap, Company Tools /tools, Qualifier Test /qualifier, Plan & Billing /pricing).
- Free 5-Day Starter includes Project #1 (ShopFast Commerce, Days 1-5), Track 1 SQL Visual Lessons (57 lessons, free), and 5 Browser IDE Consoles (Java, Python, JS/TS, SQL, HTML with 5-line starters).
- Pro Plan is ₹199/mo (Razorpay): unlocks Tracks 2-12 (414 visual lessons total), 40 AI Academy lessons & 25 AI Live Labs, Projects 2-125, all 14 IT team roles, 10 Qualifier Mocks (300 Qs), 40 Auto-Graded Exams, 360 Coding Arena Qs, Standup, Squad Chat, Mock Interview, Company Tools, and Verified Portfolio ATS Score.`;

function buildActionsForRoute(route?: string): HelpActionLink[] | undefined {
  if (!route) return undefined;
  const clean = route.trim();
  const labelMap: Array<[string, string]> = [
    ["/learn", "Open Visual Learning Hub"],
    ["/ai-academy", "Open AI & Agentic AI"],
    ["/challenges", "Open Coding Arena"],
    ["/playground", "Open Coding Playground"],
    ["/workspace?tab=quality", "Open Code Audit Tab"],
    ["/workspace?tab=roadmap", "Open 125 Real Projects"],
    ["/workspace", "Open My Role Workspace"],
    ["/flow", "See Team Workflow"],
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
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !groqKey && !openaiKey) return null;

  const userPrompt = [
    `Current page: ${pathname}`,
    ctx?.studentName ? `Student name: ${ctx.studentName}` : "",
    ctx?.activeRoleName ? `Active role: ${ctx.activeRoleName}` : "",
    ctx?.projectNumber ? `Project #${ctx.projectNumber}` : "",
    typeof ctx?.isPro === "boolean" ? `Plan: ${ctx.isPro ? "Pro" : "Free Starter"}` : "",
    history && history.length > 0
      ? `Recent conversation:\n${history
          .slice(-4)
          .map((h) => `- User: ${h.question ?? ""} | Assistant: ${h.title ?? ""}`)
          .join("\n")}`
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
          signal: AbortSignal.timeout(8500),
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${SYSTEM_PROMPT}\n\n${userPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 750,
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
    } else if (groqKey || openaiKey) {
      const endpoint = groqKey
        ? "https://api.groq.com/openai/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
      const apiKey = groqKey || openaiKey!;
      const model = groqKey ? "llama-3.3-70b-versatile" : "gpt-4o-mini";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(8500),
        body: JSON.stringify({
          model,
          temperature: 0.45,
          max_tokens: 750,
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
      answer?: string;
      steps?: unknown;
      codeExample?: { language?: unknown; code?: unknown };
      followUps?: unknown;
      suggestedRoute?: string;
    };
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps
          .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
          .slice(0, 6)
      : [];
    const answerText =
      typeof parsed.answer === "string" && parsed.answer.trim().length > 0
        ? parsed.answer.trim().slice(0, 1200)
        : undefined;
    if (!parsed.title?.trim() || (steps.length === 0 && !answerText)) return null;

    const codeExample =
      parsed.codeExample &&
      typeof parsed.codeExample.code === "string" &&
      parsed.codeExample.code.trim().length > 0
        ? {
            language:
              typeof parsed.codeExample.language === "string"
                ? parsed.codeExample.language.trim().slice(0, 20)
                : "text",
            code: parsed.codeExample.code.trim().slice(0, 1800),
          }
        : undefined;

    const followUps = Array.isArray(parsed.followUps)
      ? parsed.followUps
          .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
          .slice(0, 3)
      : undefined;

    return {
      title: parsed.title.trim().slice(0, 140),
      answer: answerText,
      steps,
      codeExample,
      followUps,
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
  const allowed = await checkDistributedRateLimit(`help-agent:${session.id}`, 30, 60_000);
  if (!allowed) {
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
