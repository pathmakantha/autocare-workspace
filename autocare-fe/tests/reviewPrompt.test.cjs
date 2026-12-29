const test = require('node:test');
const assert = require('node:assert/strict');
const { createReviewPrompt, COOLDOWN_DAYS, MAX_PROMPTS, MIN_ACTIONS } = require('../src/review/promptPolicy.ts');

const DAY = 86_400_000;
function device() {
  const d = { disk: null, time: 1_800_000_000_000 };
  // A new prompt over the same disk stands for restarting the app.
  d.launch = () => createReviewPrompt({ read: async () => d.disk, write: async (v) => { d.disk = v; } }, () => d.time);
  return d;
}
const act = (prompt, n = MIN_ACTIONS) => Promise.all(Array.from({ length: n }, () => prompt.recordAction()));

test('appears only after enough saved vehicles or records, across restarts', async () => {
  const d = device();
  await act(d.launch(), MIN_ACTIONS - 1);
  const next = d.launch();
  assert.equal(next.isReady(), false);
  let notified = 0;
  next.subscribe(() => { notified++; });
  await next.recordAction();
  assert.equal(next.isReady(), true);
  assert.equal(notified, 1);
});

test('dismissal survives a restart and holds for the whole cooldown', async () => {
  const d = device();
  const first = d.launch();
  await act(first);
  await first.markShown();
  await first.dismiss();
  assert.equal(first.isReady(), false);
  await act(first);
  assert.equal(first.isReady(), false);
  d.time += COOLDOWN_DAYS * DAY - 1;
  const second = d.launch();
  await act(second);
  assert.equal(second.isReady(), false);
  d.time += 1;
  await second.recordAction();
  assert.equal(second.isReady(), true);
});

test('an ignored prompt stays for the session but counts as one appearance', async () => {
  const d = device();
  const prompt = d.launch();
  await act(prompt);
  await prompt.markShown();
  await prompt.markShown();
  await act(prompt);
  assert.equal(prompt.isReady(), true);
  assert.equal(JSON.parse(d.disk).shownCount, 1);
  const restarted = d.launch();
  await act(restarted);
  assert.equal(restarted.isReady(), false);
});

test('stops after the last allowed appearance, or as soon as it is used', async () => {
  const d = device();
  for (let i = 0; i < MAX_PROMPTS; i++) {
    const prompt = d.launch();
    await act(prompt);
    assert.equal(prompt.isReady(), true);
    await prompt.markShown();
    await prompt.dismiss();
    d.time += COOLDOWN_DAYS * DAY;
  }
  const last = d.launch();
  await act(last);
  assert.equal(last.isReady(), false);

  const used = device();
  const prompt = used.launch();
  await act(prompt);
  await prompt.markShown();
  await prompt.finish();
  used.time += 10 * COOLDOWN_DAYS * DAY;
  const later = used.launch();
  await act(later);
  assert.equal(later.isReady(), false);
});

test('stays hidden when storage fails and recovers from corrupt data', async () => {
  const broken = createReviewPrompt({ read: async () => { throw new Error('unavailable'); }, write: async () => {} });
  await act(broken);
  assert.equal(broken.isReady(), false);
  const d = device();
  d.disk = '{';
  const prompt = d.launch();
  await act(prompt);
  assert.equal(prompt.isReady(), true);
});

test('English, Sinhala and Tamil review copy have the same keys and placeholders', () => {
  const { reviewEn, reviewSi, reviewTa } = require('../src/i18n/review.ts');
  for (const copy of [reviewSi, reviewTa]) {
    assert.deepEqual(Object.keys(copy), Object.keys(reviewEn));
    for (const [key, text] of Object.entries(copy)) {
      assert.ok(text.trim(), key);
      assert.deepEqual(text.match(/\{\w+\}/g), reviewEn[key].match(/\{\w+\}/g), key);
    }
  }
});
