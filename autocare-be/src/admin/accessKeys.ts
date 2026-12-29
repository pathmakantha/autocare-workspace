import { createPublicKey, type JsonWebKey, type KeyObject } from 'crypto';

/**
 * Cloudflare Access signing keys. They rotate about every six weeks and the previous key stays
 * valid for a week, so they are downloaded, never configured.
 *
 * Anyone can send a token with an invented key ID, so an unknown ID must not turn into a
 * download each time. All callers share one download, and after each one there is a pause.
 */
const TTL_MS = 60 * 60_000;
/** While Cloudflare cannot be reached, keys that are already known keep working this long. */
const MAX_STALE_MS = 24 * 60 * 60_000;
const UNKNOWN_KEY_GAP_MS = 30_000;
const BACKOFF_MS = [2_000, 5_000, 15_000, 60_000];
const TIMEOUT_MS = 4_000;

export class AccessKeysUnavailable extends Error {}

interface State { keys: Map<string, KeyObject>; fetchedAt: number; nextAttemptAt: number; failures: number; download: Promise<void> | null }
let current: { issuer: string; state: State } | null = null;

function stateFor(issuer: string) {
  if (current?.issuer !== issuer) {
    current = { issuer, state: { keys: new Map(), fetchedAt: -Infinity, nextAttemptAt: 0, failures: 0, download: null } };
  }
  return current.state;
}

async function download(issuer: string) {
  // The timeout covers the whole answer, not only its headers.
  const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const body = (await response.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
  const keys = new Map<string, KeyObject>();
  for (const key of body.keys ?? []) {
    if (!key.kid || key.kty !== 'RSA') continue;
    try { keys.set(key.kid, createPublicKey({ key, format: 'jwk' })); } catch { /* One malformed key must not hide the others. */ }
  }
  if (!keys.size) throw new Error('no usable keys');
  return keys;
}

function refresh(issuer: string, state: State) {
  state.download ??= download(issuer).then((keys) => {
    Object.assign(state, { keys, fetchedAt: Date.now(), failures: 0, nextAttemptAt: Date.now() + UNKNOWN_KEY_GAP_MS });
  }, (error: unknown) => {
    state.nextAttemptAt = Date.now() + BACKOFF_MS[Math.min(state.failures, BACKOFF_MS.length - 1)];
    state.failures++;
    console.error('[admin] Cloudflare Access keys could not be downloaded:', (error as Error).message);
  }).finally(() => { state.download = null; });
  return state.download;
}

/** The key, or null when Cloudflare does not list this ID. Throws when that cannot be known now. */
export async function accessKey(issuer: string, kid: string): Promise<KeyObject | null> {
  const state = stateFor(issuer);
  const age = () => Date.now() - state.fetchedAt;
  const fresh = () => (age() < TTL_MS ? state.keys.get(kid) : undefined);
  if (!fresh() && (state.download || Date.now() >= state.nextAttemptAt)) await refresh(issuer, state);
  const key = age() < MAX_STALE_MS ? state.keys.get(kid) : undefined;
  if (key) return key;
  if (state.failures || age() >= TTL_MS) throw new AccessKeysUnavailable('Cloudflare Access keys are unavailable');
  return null;
}
