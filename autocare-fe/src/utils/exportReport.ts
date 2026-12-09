import { Platform } from 'react-native';

/** Web-only report export. Native builds hide the export buttons instead of faking them. */
export const canExport = Platform.OS === 'web' && typeof document !== 'undefined';

export interface ReportRow {
  date: string;
  vehicle: string;
  category: string;
  title: string;
  amount: number;
}

function csvCell(v: string | number) {
  let s = String(v);
  // Neutralise spreadsheet formula injection from user-entered titles.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(filename: string, headers: string[], rows: ReportRow[]) {
  if (!canExport) return false;
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => [r.date, r.vehicle, r.category, r.title, r.amount].map(csvCell).join(','))];
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/** Opens a print-ready report; the browser's print dialog saves it as PDF. */
export function printReport(opts: { title: string; subtitle: string; headers: string[]; rows: ReportRow[]; totalLabel: string; total: string; money: (n: number) => string }) {
  if (!canExport) return false;
  const w = window.open('', '_blank');
  if (!w) return false;
  const body = opts.rows
    .map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.vehicle)}</td><td>${esc(r.category)}</td><td>${esc(r.title)}</td><td class="n">${esc(opts.money(r.amount))}</td></tr>`)
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(opts.title)}</title>
<style>body{font-family:Inter,'Noto Sans Sinhala','Noto Sans Tamil',system-ui,sans-serif;color:#142337;margin:32px}
h1{font-size:22px;margin:0;color:#0B2239}p{color:#64748B;margin:4px 0 24px}table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:8px;border-bottom:1px solid #E2E8F0}th{background:#EDF2F7}.n{text-align:right;font-variant-numeric:tabular-nums}
tfoot td{font-weight:700;border-top:2px solid #123B63}</style></head><body>
<h1>${esc(opts.title)}</h1><p>${esc(opts.subtitle)}</p>
<table><thead><tr>${opts.headers.map((h, i) => `<th${i === 4 ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead>
<tbody>${body}</tbody><tfoot><tr><td colspan="4">${esc(opts.totalLabel)}</td><td class="n">${esc(opts.total)}</td></tr></tfoot></table>
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
  return true;
}

/** Saves any JSON-serialisable value as a file (web only). Returns false where downloads aren't possible. */
export function downloadJson(filename: string, data: unknown) {
  if (!canExport) return false;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
