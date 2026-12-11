import nodemailer, { Transporter } from 'nodemailer';

const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim();
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT) || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const MAIL_FROM = process.env.MAIL_FROM || process.env.SMTP_FROM || SMTP_USER;
export const isMailConfigured = Boolean(RESEND_API_KEY || (SMTP_HOST && SMTP_USER && SMTP_PASS));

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
  headers?: Record<string, string>;
}

export interface MailResult {
  delivered: boolean;
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  if (!isMailConfigured) return { delivered: false };
  if (!MAIL_FROM) throw new Error('MAIL_FROM is required for email delivery');

  const { to, subject, text, html, headers } = message;
  if (RESEND_API_KEY) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, text, html, headers }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      const detail = body.replace(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted email]').slice(0, 300);
      throw new Error(`Resend email failed (${response.status}): ${detail}`);
    }
  } else {
    await getTransporter().sendMail({ from: MAIL_FROM, to, subject, text, html, headers });
  }
  return { delivered: true };
}

export async function sendAccountEmail(to: string, subject: string, text: string) {
  try {
    await sendMail({ to, subject, text });
  } catch {
    console.warn('[mailer] Account notification delivery failed');
  }
}

/** A short-lived numeric password-reset code. */
export function buildResetCodeEmail(code: string, ttlMinutes: number): Omit<MailMessage, 'to'> {
  const text = [
    'Your RiyaLog password reset code is:',
    '',
    code,
    '',
    `This code expires in ${ttlMinutes} minutes and can only be used once.`,
    "If you didn't ask to reset your password, you can ignore this email — nothing has changed.",
  ].join('\n');

  const html = `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1a1c1c">
      <h1 style="font-size:20px;margin:0 0 8px">RiyaLog password reset</h1>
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

  return { subject: 'Your RiyaLog password reset code', text, html };
}
