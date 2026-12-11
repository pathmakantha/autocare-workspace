import { escapeHtml } from './html';

interface EmailLink {
  label: string;
  url: string;
}

interface EmailTemplate {
  title: string;
  description: string;
  preview?: string;
  items?: { label: string; detail: string; urgent?: boolean }[];
  code?: string;
  note?: string;
  action?: EmailLink;
  footerLink?: EmailLink;
}

const site = 'https://riyalog.com';

export function renderEmail({
  title, description, preview = description, items, code, note, action, footerLink,
}: EmailTemplate) {
  const rows = items?.map(({ label, detail, urgent }) => `
    <tr><td style="padding:14px 16px;border-bottom:1px solid #dbe6f5;overflow-wrap:anywhere">
      <strong style="display:block;font-size:16px;color:#142337">${escapeHtml(label)}</strong>
      <span style="display:block;margin-top:4px;color:${urgent ? '#a84316' : '#415674'};font-size:14px">${escapeHtml(detail)}</span>
    </td></tr>`).join('');

  // Presentation tables and inline styles also render in clients without flexbox or CSS classes.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(title)}</title></head>
    <body style="margin:0;padding:0;background:#edf3fb">
      <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(preview)}</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#edf3fb" style="background:#edf3fb;font:16px/1.5 Arial,sans-serif;color:#142337">
        <tr><td align="center" style="padding:24px 12px">
          <!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dbe6f5;border-radius:16px">
            <tr><td bgcolor="#0b2239" style="padding:16px 24px;background:#0b2239;border-radius:15px 15px 0 0">
              <table role="presentation" cellspacing="0" cellpadding="0"><tr>
                <td><img src="${site}/icon-96.png" width="36" height="36" alt="" style="display:block;border-radius:8px"></td>
                <td style="padding-left:10px;color:#ffffff;font-size:20px;font-weight:700">RiyaLog</td>
              </tr></table>
            </td></tr>
            <tr><td style="padding:24px">
              <h1 style="margin:0 0 8px;font-size:25px;line-height:1.25;color:#142337">${escapeHtml(title)}</h1>
              <p style="margin:0;color:#415674">${escapeHtml(description)}</p>
              ${rows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f2f6fc" style="margin-top:20px;border:1px solid #dbe6f5;border-radius:10px">${rows}</table>` : ''}
              ${code ? `<p style="margin:20px 0 0;padding:14px;background:#edf3fb;border:1px solid #dbe6f5;border-radius:10px;text-align:center;font:700 20px/1.4 Consolas,monospace;color:#123b63;word-break:break-all">${escapeHtml(code)}</p>` : ''}
              ${action ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px"><tr>
                <td align="center" bgcolor="#194fcb" style="border-radius:10px"><a href="${escapeHtml(action.url)}" style="display:inline-block;border:1px solid #194fcb;border-radius:10px;padding:11px 19px;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(action.label)}</a></td>
              </tr></table>` : ''}
              ${note ? `<p style="margin:20px 0 0;color:#415674;font-size:14px">${escapeHtml(note)}</p>` : ''}
            </td></tr>
            ${footerLink ? `<tr><td style="padding:16px 24px;border-top:1px solid #dbe6f5;font-size:13px">
              <a href="${escapeHtml(footerLink.url)}" style="color:#194fcb;text-decoration:underline">${escapeHtml(footerLink.label)}</a>
            </td></tr>` : ''}
          </table>
          <!--[if mso]></td></tr></table><![endif]-->
        </td></tr>
      </table>
    </body></html>`;
}
