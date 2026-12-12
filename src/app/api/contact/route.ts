import { NextRequest, NextResponse } from "next/server";
import { isEmailDeliveryConfigured, sendRoleLoopEmail } from "../../../domain/email";
import { extractClientIpAddress, parseBoundedJson } from "../../../domain/security";
import { checkDistributedRateLimit } from "../../../repositories/auth-state";

const ALLOWED_TOPICS = new Set([
  "Student Billing & OTP Help",
  "Campus Pilot Licensing",
  "Recruiter Shortlist Portal",
  "Bug or Curriculum Report",
  "Press & General Inquiry",
]);

export async function POST(req: NextRequest) {
  try {
    const ip = extractClientIpAddress(req) ?? "local-client";
    const allowed = await checkDistributedRateLimit(`contact:${ip}`, 10, 60_000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many support messages from this IP. Please wait a minute and retry." },
        { status: 429 }
      );
    }
    const parsed = await parseBoundedJson<{
      name?: string;
      email?: string;
      topic?: string;
      message?: string;
    }>(req, 16_384);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const stripCtl = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
    const body = parsed.data;
    const name = stripCtl(String(body?.name ?? ""));
    const email = stripCtl(String(body?.email ?? "")).toLowerCase();
    const topic = stripCtl(String(body?.topic ?? ""));
    const message = String(body?.message ?? "").trim();

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Please enter your full name (2-80 characters)." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (!ALLOWED_TOPICS.has(topic)) {
      return NextResponse.json(
        { error: "Please select a valid inquiry topic." },
        { status: 400 }
      );
    }
    if (message.length < 10 || message.length > 2000) {
      return NextResponse.json(
        { error: "Message should be between 10 and 2000 characters." },
        { status: 400 }
      );
    }

    const ticketId = `RL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const supportInbox = (process.env.SUPPORT_INBOX_EMAIL ?? "support@roleloop.in").trim();
    const esc = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    let mailDelivered = false;
    if (isEmailDeliveryConfigured()) {
      const delivery = await sendRoleLoopEmail({
        to: supportInbox,
        replyTo: email,
        subject: `[${ticketId}] ${topic} — ${name}`,
        heading: `New RoleLoop Support Inquiry (${ticketId})`,
        bodyHtml: `<p><strong>Ticket ID:</strong> <code>${esc(ticketId)}</code><br/>
          <strong>Topic:</strong> ${esc(topic)}<br/>
          <strong>From:</strong> ${esc(name)} (&lt;${esc(email)}&gt;)</p>
          <div style="margin: 12px 0; padding: 12px 14px; background: #ffffff; border: 1.5px solid #2b2a27; border-radius: 6px; white-space: pre-wrap;">${esc(message)}</div>
          <p style="font-size: 12px; color: #52504a;">Reply directly to this email to respond to <strong>${esc(email)}</strong>.</p>`,
        text: `Ticket: ${ticketId}\nFrom: ${name} <${email}>\nTopic: ${topic}\n\n${message}`,
      }).catch((err) => {
        console.error("[contact] Failed to relay email notification:", err);
        return { sent: false as const };
      });
      mailDelivered = delivery.sent;
    }

    return NextResponse.json({
      ok: true,
      ticketId,
      routedTo: supportInbox,
      mailDelivered,
      message: `Thanks! Your inquiry (${ticketId}) was routed to ${supportInbox}. We reply within 1 business day.`,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
