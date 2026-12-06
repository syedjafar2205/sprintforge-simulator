import { isValidEmailAddress } from "./security";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendRoleLoopEmail(input: {
  to: string;
  subject: string;
  heading: string;
  bodyHtml: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const safeTo = input.to.replace(/[\r\n]+/g, "").trim();
  const safeSubject = input.subject.replace(/[\r\n]+/g, " ").trim();
  if (!isValidEmailAddress(safeTo)) {
    return { sent: false, reason: "Invalid recipient email address" };
  }
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }
  const fromAddr =
    process.env.RESEND_FROM_EMAIL ?? "RoleLoop <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [safeTo],
        subject: safeSubject,
        html: `
          <div style="font-family: ui-sans-serif, system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; background: #f8f5ee; border: 2px solid #2b2a27; border-radius: 6px; color: #2b2a27;">
            <div style="display: inline-block; padding: 4px 8px; background: #fadd7c; border: 2px solid #2b2a27; font-weight: 900; font-size: 13px; letter-spacing: -0.02em;"><span style="color:#181816;">Role</span><span style="color:#2645e8;">Loop</span></div>
            <h2 style="margin: 14px 0 8px; font-size: 20px;">${escapeHtml(input.heading)}</h2>
            <div style="font-size: 14px; line-height: 1.55;">${input.bodyHtml}</div>
            <p style="margin-top: 20px; font-size: 11px; color: #6b665c;">RoleLoop · 100-Project, 14-Role Engineering Company Simulator</p>
          </div>
        `,
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Email delivery rejected (${res.status})` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "network error" };
  }
}

export function buildVerificationCodeEmailHtml(
  otp: string,
  subtitle = "Use this 6-digit code to verify your email address on RoleLoop."
): string {
  const safeOtp = escapeHtml(otp.trim());
  return `<p>${escapeHtml(subtitle)}</p>
    <div style="margin: 16px 0; padding: 14px 18px; background: #ffffff; border: 2px solid #2b2a27; border-radius: 6px; text-align: center;">
      <span style="font-family: ui-monospace, monospace; font-size: 28px; font-weight: 900; letter-spacing: 6px; color: #2645e8;">${safeOtp}</span>
    </div>
    <p>This code expires in <strong>10 minutes</strong> and works once. Never share this code with anyone.</p>`;
}

export function buildWelcomeEmailHtml(studentName: string, institutionName: string, username: string): string {
  return `<p>Hi <strong>${escapeHtml(studentName)}</strong>,</p>
    <p>Welcome to <strong>RoleLoop</strong> under <strong>${escapeHtml(institutionName)}</strong>! Your encrypted engineering workspace and proof-of-work portfolio (<code>@${escapeHtml(username)}</code>) are ready.</p>
    <p>Complete your daily 4-step role deliverables to build your verified 14-role portfolio.</p>`;
}

export function buildCampusApprovalEmailHtml(institutionName: string, code: string, seatLimit: number): string {
  return `<p>Your Campus Pilot application for <strong>${escapeHtml(institutionName)}</strong> has been approved.</p>
    <p><strong>Campus Code:</strong> <code>${escapeHtml(code)}</code><br/>
    <strong>Seat Allocation:</strong> ${seatLimit} seats</p>
    <p>Sign in via the Institute Portal on RoleLoop using your Campus Code, official email, and password to upload student rosters or share your Recruiter Shortlist link.</p>`;
}

export function buildInterviewRequestEmailHtml(input: {
  studentName: string;
  companyName: string;
  recruiterName: string;
  recruiterEmail: string;
  message: string;
}): string {
  return `<p>Hi <strong>${escapeHtml(input.studentName)}</strong>,</p>
    <p><strong>${escapeHtml(input.recruiterName)}</strong> from <strong>${escapeHtml(input.companyName)}</strong> reviewed your RoleLoop Proof Portfolio and requested an interview!</p>
    <blockquote style="border-left: 3px solid #2b2a27; padding-left: 12px; margin: 12px 0;">${escapeHtml(input.message)}</blockquote>
    <p>Reply directly to: <strong>${escapeHtml(input.recruiterEmail)}</strong></p>`;
}
