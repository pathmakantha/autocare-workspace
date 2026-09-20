/**
 * Central, fail-fast environment validation.
 *
 * Anything security-relevant is read and checked exactly once, here, at module load.
 * A misconfigured deployment should refuse to boot rather than run with a weak secret
 * or a wide-open CORS policy that nobody notices until it is abused.
 */

const isProduction = process.env.NODE_ENV === 'production';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is required`);
  return value;
}

/**
 * A short secret makes the 30-day session tokens brute-forceable offline, so the
 * length is enforced rather than merely documented. 32 chars is the floor for a
 * secret that is expected to be random (`openssl rand -base64 48`).
 */
function requiredSecret(name: string, minLength = 32): string {
  const value = required(name);
  if (value.length < minLength) {
    throw new Error(`${name} must be at least ${minLength} characters long`);
  }
  const placeholders = [
    'replace-with-a-long-random-secret',
    'changeme',
    'secret',
    'development',
  ];
  if (placeholders.some((p) => value.toLowerCase().includes(p))) {
    throw new Error(`${name} still contains a placeholder value — generate a real secret`);
  }
  return value;
}

function intFromEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

/**
 * Comma-separated allowlist of browser origins. Native app builds send no Origin
 * header at all and are unaffected by CORS; this list only exists for the Expo web
 * build and local development. An empty list means "no cross-origin browser access".
 */
const corsOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const env = {
  isProduction,
  port: intFromEnv('PORT', 4000, 1, 65535),

  jwtSecret: requiredSecret('JWT_SECRET'),
  /** Session lifetime. Shorter than the original 30 days: a stolen device token stays useful for less time. */
  sessionTtl: process.env.JWT_SESSION_TTL ?? '7d',
  resetTokenTtl: process.env.JWT_RESET_TTL ?? '15m',
  jwtIssuer: 'autocare-api',
  jwtAudience: 'autocare-app',

  /**
   * bcrypt work factor. 12 is the current sensible default (~250ms/hash); 10 was
   * chosen years ago for slower hardware. Tunable so it can be raised without a
   * code change as hardware gets faster.
   */
  bcryptRounds: intFromEnv('BCRYPT_ROUNDS', 12, 10, 15),

  corsOrigins,
  /** Vercel and most PaaS hosts sit behind a proxy; without this every request looks like it comes from the proxy IP and rate limiting collapses into one bucket. */
  trustProxy: process.env.TRUST_PROXY !== 'false',
} as const;

export default env;
