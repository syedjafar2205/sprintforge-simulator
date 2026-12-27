import { isValidEmailAddress } from "./security";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  "gamil.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com",
  "hotmal.com": "hotmail.com",
};

export function detectCommonEmailDomainTypo(email: string): string | null {
  const clean = email.trim().toLowerCase();
  const atIdx = clean.lastIndexOf("@");
  if (atIdx < 1) return null;
  const domain = clean.slice(atIdx + 1);
  return COMMON_EMAIL_DOMAIN_TYPOS[domain] ?? null;
}

export function isResendConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.RESEND_API_KEY?.trim());
}

export function isBrevoConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.BREVO_API_KEY?.trim());
}

export function isSmtpConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    env.SMTP_HOST?.trim() &&
      env.SMTP_USER?.trim() &&
      env.SMTP_PASS?.trim()
  );
}

export function getEmailDeliveryProviders(
  env: Record<string, string | undefined> = process.env
): { resend: boolean; brevo: boolean; smtp: boolean } {
  return {
    resend: isResendConfigured(env),
    brevo: isBrevoConfigured(env),
    smtp: isSmtpConfigured(env),
  };
}

export function isEmailDeliveryConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    isResendConfigured(env) || isBrevoConfigured(env) || isSmtpConfigured(env)
  );
}

function sanitizeUnsubscribeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const clean = url.replace(/[\r\n]+/g, "").trim();
  if (!clean) return undefined;
  if (/^https?:\/\//i.test(clean) || /^mailto:/i.test(clean)) {
    return clean;
  }
  return undefined;
}

export function buildRoleLoopEmailHtmlShell(
  heading: string,
  bodyHtml: string,
  options?: { unsubscribeUrl?: string; isTransactional?: boolean }
): string {
  const safeUnsubscribeUrl = sanitizeUnsubscribeUrl(options?.unsubscribeUrl);
  const showUnsubscribe = !options?.isTransactional || Boolean(safeUnsubscribeUrl);
  const effectiveUnsubscribeHref =
    safeUnsubscribeUrl ?? "mailto:support@roleloop.in?subject=Unsubscribe";
  const unsubscribeHtml = showUnsubscribe
    ? ` · <a href="${escapeHtml(effectiveUnsubscribeHref)}" style="color: #6b665c; text-decoration: underline;">Unsubscribe</a>`
    : "";

  return `
    <div style="font-family: ui-sans-serif, system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; background: #f8f5ee; border: 2px solid #2b2a27; border-radius: 6px; color: #2b2a27;">
      <div style="display: inline-block; padding: 4px 8px; background: #fadd7c; border: 2px solid #2b2a27; font-weight: 900; font-size: 13px; letter-spacing: -0.02em;"><span style="color:#181816;">Role</span><span style="color:#2645e8;">Loop</span></div>
      <h2 style="margin: 14px 0 8px; font-size: 20px;">${escapeHtml(heading)}</h2>
      <div style="font-size: 14px; line-height: 1.55;">${bodyHtml}</div>
      <p style="margin-top: 20px; padding-top: 12px; border-top: 1px solid #d7d1c6; font-size: 11px; color: #6b665c; line-height: 1.5;">RoleLoop · roleloop.in · Support: <a href="mailto:support@roleloop.in" style="color: #2645e8; text-decoration: underline;">support@roleloop.in</a>${unsubscribeHtml}</p>
    </div>
  `;
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { sent: false, reason: "RESEND_API_KEY not configured" };
  const fromAddr =
    process.env.RESEND_FROM_EMAIL?.trim() ?? "RoleLoop <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: fromAddr,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
        ...(params.text ? { text: params.text } : {}),
        ...(params.headers ? { headers: params.headers } : {}),
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Resend delivery rejected (${res.status})` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "Resend network error" };
  }
}

function parseSenderIdentity(raw: string): { name: string; email: string } {
  const match = raw.match(/^\s*(.+?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1].trim() || "RoleLoop", email: match[2].trim() };
  }
  return { name: "RoleLoop", email: raw.trim() };
}

async function sendViaBrevo(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) return { sent: false, reason: "BREVO_API_KEY not configured" };
  const rawFrom =
    process.env.BREVO_FROM_EMAIL?.trim() ??
    process.env.RESEND_FROM_EMAIL?.trim() ??
    "RoleLoop <no-reply@roleloop.in>";
  const sender = parseSenderIdentity(rawFrom);
  if (!isValidEmailAddress(sender.email)) {
    return { sent: false, reason: "Invalid BREVO_FROM_EMAIL sender address" };
  }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        sender,
        to: [{ email: params.to }],
        subject: params.subject,
        htmlContent: params.html,
        ...(params.replyTo ? { replyTo: { email: params.replyTo } } : {}),
        ...(params.text ? { textContent: params.text } : {}),
        ...(params.headers ? { headers: params.headers } : {}),
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `Brevo delivery rejected (${res.status})` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "Brevo network error" };
  }
}

async function sendViaSmtp(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<{ sent: boolean; reason?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) {
    return { sent: false, reason: "SMTP credentials not configured" };
  }
  const port = Number(process.env.SMTP_PORT ?? "587") || 587;
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;
  const fromAddr =
    process.env.SMTP_FROM?.trim() ??
    process.env.RESEND_FROM_EMAIL?.trim() ??
    `RoleLoop <${user}>`;

  try {
    const nodemailer = (await import("nodemailer")).default;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: fromAddr,
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      ...(params.text ? { text: params.text } : {}),
      ...(params.headers ? { headers: params.headers } : {}),
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? `SMTP error: ${err.message}` : "SMTP transport error",
    };
  }
}

export async function sendRoleLoopEmail(input: {
  to: string;
  subject: string;
  heading?: string;
  bodyHtml?: string;
  text?: string;
  replyTo?: string;
  unsubscribeUrl?: string;
  isTransactional?: boolean;
}): Promise<{ sent: boolean; provider?: "resend" | "brevo" | "smtp"; reason?: string }> {
  const safeTo = input.to.replace(/[\r\n]+/g, "").trim();
  const safeSubject = input.subject.replace(/[\r\n]+/g, " ").trim();
  const safeReplyTo = input.replyTo?.replace(/[\r\n]+/g, "").trim();
  const safeUnsubscribeUrl = sanitizeUnsubscribeUrl(input.unsubscribeUrl);
  if (!isValidEmailAddress(safeTo)) {
    return { sent: false, reason: "Invalid recipient email address" };
  }
  if (!isEmailDeliveryConfigured()) {
    return {
      sent: false,
      reason:
        "Neither RESEND_API_KEY, BREVO_API_KEY, nor SMTP_HOST/SMTP_USER/SMTP_PASS is configured",
    };
  }

  const includeUnsubscribe = !input.isTransactional || Boolean(safeUnsubscribeUrl);
  const unsubscribeTarget =
    safeUnsubscribeUrl ?? "mailto:support@roleloop.in?subject=Unsubscribe";
  const headers = includeUnsubscribe
    ? {
        "List-Unsubscribe": `<${unsubscribeTarget}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      }
    : undefined;

  const html = buildRoleLoopEmailHtmlShell(
    input.heading ?? safeSubject,
    input.bodyHtml ?? `<p>${escapeHtml(input.text ?? "")}</p>`,
    {
      unsubscribeUrl: safeUnsubscribeUrl,
      isTransactional: input.isTransactional,
    }
  );

  // Ordered free-tier failover: Resend -> Brevo -> SMTP (skips unconfigured providers)
  const providers: Array<"resend" | "brevo" | "smtp"> = [];
  if (isResendConfigured()) providers.push("resend");
  if (isBrevoConfigured()) providers.push("brevo");
  if (isSmtpConfigured()) providers.push("smtp");

  const validReplyTo =
    safeReplyTo && isValidEmailAddress(safeReplyTo) ? safeReplyTo : undefined;
  let lastReason = "Email provider failed";
  for (const provider of providers) {
    const payload = {
      to: safeTo,
      subject: safeSubject,
      html,
      text: input.text,
      replyTo: validReplyTo,
      headers,
    };
    const attempt =
      provider === "resend"
        ? await sendViaResend(payload)
        : provider === "brevo"
          ? await sendViaBrevo(payload)
          : await sendViaSmtp(payload);
    if (attempt.sent) {
      return { sent: true, provider };
    }
    if (attempt.reason) {
      lastReason = attempt.reason;
    }
  }

  return { sent: false, reason: lastReason };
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
