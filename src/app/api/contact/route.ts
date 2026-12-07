import { NextRequest, NextResponse } from "next/server";
import { isEmailDeliveryConfigured, sendRoleLoopEmail } from "../../../domain/email";

const ALLOWED_TOPICS = new Set([
  "Student Billing & OTP Help",
  "Campus Pilot Licensing",
  "Recruiter Shortlist Portal",
  "Bug or Curriculum Report",
  "Press & General Inquiry",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const topic = String(body?.topic ?? "").trim();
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
    const supportInbox = process.env.SUPPORT_INBOX_EMAIL ?? "support@roleloop.in";

    if (isEmailDeliveryConfigured()) {
      await sendRoleLoopEmail({
        to: supportInbox,
        subject: `[${ticketId}] RoleLoop Contact: ${topic}`,
        text: `Ticket: ${ticketId}\nFrom: ${name} <${email}>\nTopic: ${topic}\n\n${message}`,
      }).catch((err) => {
        console.error("[contact] Failed to relay email notification:", err);
      });
    }

    return NextResponse.json({
      ok: true,
      ticketId,
      message: "Thanks! Your inquiry has been logged and our team will reply by email.",
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
