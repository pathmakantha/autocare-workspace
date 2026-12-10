import nodemailer, { Transporter } from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

/**
 * Resend (resend.com) is the preferred provider: a plain HTTPS API with a free tier,
 * which suits a serverless host better than holding an SMTP connection open. SMTP stays
 * as the fallback so an existing Gmail App Password setup keeps working unchanged.
 */
const RESEND_API_KEY = process.env.RESEND_API_KEY;

/** `MAIL_FROM` wins; `SMTP_FROM` is still honoured for older deployments. */
const MAIL_FROM =
  process.env.MAIL_FROM ||
  process.env.SMTP_FROM ||
  SMTP_USER ||
  // Resend's shared sandbox sender: works with no domain set up, but only delivers to
  // the address the Resend account was created with.
  'AutoCare <onboarding@resend.dev>';

export type MailProvider = 'resend' | 'smtp' | 'none';

export const mailProvider: MailProvider = RESEND_API_KEY
  ? 'resend'
  : SMTP_HOST && SMTP_USER && SMTP_PASS
    ? 'smtp'
    : 'none';

/**
 * Mail only goes out when a provider is actually configured. Without one we log
 * loudly and report `delivered: false` rather than quietly pretending — a reset flow
 * that silently swallows its emails is worse than one that visibly isn't wired up yet.
 */
export const isMailConfigured = mailProvider !== 'none';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      // Port 465 is implicit TLS; 587 upgrades via STARTTLS.
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return cachedTransporter;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Extra headers, e.g. List-Unsubscribe on notification emails. */
  headers?: Record<string, string>;
}

export interface MailResult {
  delivered: boolean;
}

async function sendWithResend(message: MailMessage): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
    }),
  });
  if (!response.ok) {
    // Resend explains the problem (unverified domain, sandbox recipient, rate limit) in
    // the body; keep it for the logs but never the recipient address.
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend rejected the email (${response.status}): ${detail.slice(0, 300)}`);
  }
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  if (!isMailConfigured) {
    console.warn(
      '[mailer] No mail provider is configured (RESEND_API_KEY, or SMTP_HOST / SMTP_USER / ' +
        'SMTP_PASS) — NOT sending. Set one in .env to enable real delivery.'
    );
    // The body (which can hold a reset code) is only echoed on a local dev server, never
    // into a hosted deployment's logs.
    if (process.env.NODE_ENV === 'production') {
      console.warn(`[mailer] would have sent: ${message.subject}`);
    } else {
      console.warn(`[mailer] would have sent to ${message.to}: ${message.subject}\n${message.text}`);
    }
    return { delivered: false };
  }

  if (mailProvider === 'resend') {
    await sendWithResend(message);
  } else {
    await getTransporter().sendMail({
      from: MAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
    });
  }
  return { delivered: true };
}

/** A short-lived numeric password-reset code. Other emails live in src/notifications/emails.ts. */
export function buildResetCodeEmail(code: string, ttlMinutes: number): Omit<MailMessage, 'to'> {
  const text = [
    'Your AutoCare password reset code is:',
    '',
    code,
    '',
    `This code expires in ${ttlMinutes} minutes and can only be used once.`,
    "If you didn't ask to reset your password, you can ignore this email — nothing has changed.",
  ].join('\n');

  const html = `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1a1c1c">
      <h1 style="font-size:20px;margin:0 0 8px">AutoCare password reset</h1>
      <p style="font-size:14px;line-height:20px;margin:0 0 24px;color:#4a4a55">
        Enter this code in the app to choose a new password.
      </p>
      <div style="font-size:34px;letter-spacing:10px;font-weight:700;text-align:center;padding:20px;background:#f3f3f3;border-radius:14px;color:#000666">
        ${code}
      </div>
      <p style="font-size:13px;line-height:19px;margin:24px 0 0;color:#4a4a55">
        This code expires in ${ttlMinutes} minutes and can only be used once.
      </p>
      <p style="font-size:13px;line-height:19px;margin:8px 0 0;color:#8a8a95">
        If you didn't ask to reset your password, you can ignore this email — nothing has changed.
      </p>
    </div>
  `;

  return { subject: 'Your AutoCare password reset code', text, html };
}
