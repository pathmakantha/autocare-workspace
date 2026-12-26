import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trim();
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const after = event.after;
const before = event.before;
if (event.deleted || !/^[a-f0-9]{40}$/.test(after ?? '')) process.exit(0);
let hasBefore = /^[a-f0-9]{40}$/.test(before ?? '') && !/^0+$/.test(before);
if (hasBefore) {
  try { git('cat-file', '-e', before + '^{commit}'); } catch { hasBefore = false; }
}
const range = hasBefore ? [before, after] : [after];
const paths = git('diff-tree', '--root', '--no-commit-id', '--name-only', '-r', ...range).split('\n').filter(Boolean);
const logRange = hasBefore ? before + '..' + after : after;
const subjects = git('log', '-12', '--format=%s', logRange).split('\n').filter(Boolean);
const notePaths = paths.filter(p => /^\.knowledge\/updates\/[a-zA-Z0-9_-]+\.md$/.test(p)).slice(0, 3);
const notes = [];
for (const file of notePaths) {
  try { notes.push({ file, text: git('show', after + ':' + file).slice(0, 4000) }); } catch { /* deleted note */ }
}
const scrub = value => value.replace(/(?:gh[pousr]_[A-Za-z0-9_]{20,}|sk_live_[A-Za-z0-9]{12,}|-----BEGIN [^-]*PRIVATE KEY-----)/g, '[redacted]');
const payload = {
  repository: process.env.GITHUB_REPOSITORY,
  sha: after,
  ref: process.env.GITHUB_REF_NAME,
  subjects: subjects.map(s => scrub(s).slice(0, 240)),
  paths: paths.slice(0, 100).map(s => scrub(s).slice(0, 300)),
  notes: notes.map(n => ({ file: n.file, text: scrub(n.text) }))
};
if (!process.env.KNOWLEDGE_SYNC_TOKEN) throw new Error('KNOWLEDGE_SYNC_TOKEN is not configured');
while (Buffer.byteLength(JSON.stringify(payload)) > 55000 && payload.paths.length) payload.paths.pop();
while (Buffer.byteLength(JSON.stringify(payload)) > 55000 && payload.notes.length) payload.notes.pop();
const response = await fetch('https://api.github.com/repos/pathmakantha/riyalog-knowledge-base/dispatches', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer ' + process.env.KNOWLEDGE_SYNC_TOKEN,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28'
  },
  body: JSON.stringify({ event_type: 'riyalog-change', client_payload: payload })
});
if (!response.ok) throw new Error('Knowledge dispatch failed with HTTP ' + response.status);
