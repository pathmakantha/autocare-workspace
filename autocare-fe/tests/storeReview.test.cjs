const test = require('node:test');
const assert = require('node:assert/strict');
const { openReview } = require('../src/review/openReview.ts');

// The real store window needs a device; this covers what the app does around it.
const page = 'https://store.example.test/app';
for (const [name, { available, fails, url }, result, expected] of [
  ['the native flow comes first', { available: true, url: page }, 'requested', ['native']],
  ['a failed native flow falls back to the configured page', { available: true, fails: true, url: page }, 'opened', [page]],
  ['with no native flow and no configured page nothing opens', { available: false, url: null }, 'unavailable', []],
]) {
  test(name, async () => {
    const calls = [];
    const store = {
      isAvailableAsync: async () => available,
      requestReview: async () => {
        if (fails) throw new Error('No Play Store');
        calls.push('native');
      },
      storeUrl: () => url,
    };
    assert.equal(await openReview(store, async (u) => calls.push(u)), result);
    assert.deepEqual(calls, expected);
  });
}
