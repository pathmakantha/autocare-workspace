import env from '../config/env';
import type { MailMessage } from '../utils/mailer';
import type { DueItem } from './dueItems';

type Email = Omit<MailMessage, 'to'>;

/** Vehicle names and reminder titles are user text: never put them in HTML unescaped. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const formatDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "due in 7 days (17 Dec 2026)", "due today", "overdue by 3 days", "1,200 km to go"... */
export function describeDue(item: DueItem): string {
  if (item.daysLeft !== undefined && item.dueDate) {
    const on = formatDate(item.dueDate);
    if (item.daysLeft < 0) return `overdue by ${plural(-item.daysLeft, 'day')} (was due ${on})`;
    if (item.daysLeft === 0) return `due today (${on})`;
    if (item.daysLeft === 1) return `due tomorrow (${on})`;
    return `due in ${plural(item.daysLeft, 'day')} (${on})`;
  }
  if (item.kmLeft !== undefined && item.dueMileage !== undefined) {
    const at = `${item.dueMileage.toLocaleString('en-US')} km`;
    if (item.kmLeft <= 0) return `due now — the odometer has passed ${at}`;
    return `${item.kmLeft.toLocaleString('en-US')} km to go (due at ${at})`;
  }
  return 'coming up';
}

function layout(title: string, bodyHtml: string, footerHtml = ''): string {
  return `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#1a1c1c">
      <h1 style="font-size:20px;margin:0 0 16px">${title}</h1>
      ${bodyHtml}
      <p style="margin:28px 0 0">
        <a href="${esc(env.appUrl)}" style="display:inline-block;background:#000666;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:12px">Open AutoCare</a>
      </p>
      ${footerHtml}
    </div>
  `;
}

function unsubscribeFooter(unsubscribeUrl: string): { html: string; text: string } {
  return {
    html: `<p style="font-size:12px;line-height:18px;margin:28px 0 0;color:#8a8a95">
        You get these because email reminders are on for your AutoCare account.
        <a href="${esc(unsubscribeUrl)}" style="color:#8a8a95">Turn off reminder emails</a>.
      </p>`,
    text: `You get these because email reminders are on for your AutoCare account.\nTurn them off: ${unsubscribeUrl}`,
  };
}

/** The daily email: everything that entered a new stage today, most urgent first. */
export function buildReminderDigestEmail(name: string, items: DueItem[], unsubscribeUrl: string): Email {
  const overdue = items.filter((i) => i.overdue).length;
  const subject =
    items.length === 1
      ? `${items[0].title}: ${describeDue(items[0]).replace(/ \(.*\)$/, '')} — ${items[0].registrationNumber}`
      : overdue > 0
        ? `${plural(items.length, 'vehicle reminder')} (${overdue} overdue)`
        : `${plural(items.length, 'vehicle reminder')} coming up`;

  const rows = items
    .map(
      (i) => `
      <tr>
        <td style="padding:12px 0;border-top:1px solid #ececec">
          <div style="font-size:15px;font-weight:600">${esc(i.title)}</div>
          <div style="font-size:13px;color:#4a4a55;margin-top:2px">${esc(i.vehicleName)} · ${esc(i.registrationNumber)}</div>
          <div style="font-size:13px;margin-top:4px;color:${i.overdue ? '#b3261e' : '#000666'};font-weight:600">${esc(describeDue(i))}</div>
        </td>
      </tr>`
    )
    .join('');

  const footer = unsubscribeFooter(unsubscribeUrl);
  const html = layout(
    'Coming up for your vehicles',
    `<p style="font-size:14px;line-height:20px;margin:0 0 8px;color:#4a4a55">Hi ${esc(name)}, here is what needs your attention.</p>
     <table role="presentation" style="width:100%;border-collapse:collapse">${rows}</table>`,
    footer.html
  );

  const text = [
    `Hi ${name}, here is what needs your attention:`,
    '',
    ...items.map((i) => `• ${i.title} — ${i.vehicleName} (${i.registrationNumber}): ${describeDue(i)}`),
    '',
    `Open AutoCare: ${env.appUrl}`,
    '',
    footer.text,
  ].join('\n');

  return {
    subject,
    text,
    html,
    // Lets Gmail and Apple Mail show their own one-click "Unsubscribe" button (RFC 8058).
    headers: {
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}

export function buildWelcomeEmail(name: string): Email {
  const html = layout(
    `Welcome to AutoCare, ${esc(name)}`,
    `<p style="font-size:14px;line-height:21px;margin:0 0 12px;color:#4a4a55">
       Add your vehicle with its revenue licence, insurance and emission test dates, and
       AutoCare will email you before each one is due — plus any service reminders you set.
     </p>
     <p style="font-size:14px;line-height:21px;margin:0;color:#4a4a55">
       You can switch reminder emails off at any time from the link at the bottom of each one.
     </p>`
  );
  const text = [
    `Welcome to AutoCare, ${name}.`,
    '',
    'Add your vehicle with its revenue licence, insurance and emission test dates, and AutoCare will',
    'email you before each one is due — plus any service reminders you set.',
    '',
    `Open AutoCare: ${env.appUrl}`,
  ].join('\n');
  return { subject: 'Welcome to AutoCare', text, html };
}

/** Security notice after a password reset, so an owner learns quickly if it wasn't them. */
export function buildPasswordChangedEmail(name: string): Email {
  const html = layout(
    'Your AutoCare password was changed',
    `<p style="font-size:14px;line-height:21px;margin:0 0 12px;color:#4a4a55">
       Hi ${esc(name)}, the password for your AutoCare account was just reset, and every
       other device was signed out.
     </p>
     <p style="font-size:14px;line-height:21px;margin:0;color:#4a4a55">
       If this wasn't you, reset your password again straight away from the sign-in screen.
     </p>`
  );
  const text = [
    `Hi ${name}, the password for your AutoCare account was just reset, and every other device was signed out.`,
    '',
    "If this wasn't you, reset your password again straight away from the sign-in screen.",
  ].join('\n');
  return { subject: 'Your AutoCare password was changed', text, html };
}

/** Sent from the "send me a test email" endpoint when nothing is due yet. */
export function buildTestEmail(name: string, unsubscribeUrl: string): Email {
  const footer = unsubscribeFooter(unsubscribeUrl);
  const html = layout(
    'Email reminders are working',
    `<p style="font-size:14px;line-height:21px;margin:0;color:#4a4a55">
       Hi ${esc(name)}, nothing is due right now. When a licence, insurance, emission test,
       service or reminder comes up, you'll get an email like this one.
     </p>`,
    footer.html
  );
  const text = [
    `Hi ${name}, email reminders are working. Nothing is due right now.`,
    '',
    footer.text,
  ].join('\n');
  return { subject: 'AutoCare email reminders are working', text, html };
}
