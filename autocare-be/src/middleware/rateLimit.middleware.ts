import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { Request } from 'express';

const tooMany = { message: 'Too many requests. Please slow down and try again shortly.' };

/**
 * Rate limits are in-memory, which is correct for a single long-running process but
 * only partial on a serverless host, where each warm instance keeps its own counters.
 * That still blunts a single-source brute force considerably; a deployment that needs
 * hard guarantees should put a shared store (Redis) behind these or enable the
 * platform's own WAF rate limiting in front of them.
 */
function limiter(windowMs: number, max: number, keyByEmail = false) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: tooMany,
    // Failed attempts are what we care about; successful calls shouldn't burn budget.
    skipSuccessfulRequests: false,
    keyGenerator: keyByEmail
      ? (req: Request) => {
          // A separate account bucket stops guesses spread over many IPs. A
          // second, IP-wide limiter stops one IP cycling through many accounts.
          const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
          return email ? `email:${email}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
        }
      : (req: Request) => ipKeyGenerator(req.ip ?? ''),
  });
}

/** Blanket ceiling on everything, as a backstop against scraping and accidental loops. */
export const globalLimiter = limiter(60_000, 300);

/** Credential endpoints: the ones worth brute-forcing. */
export const loginLimiter = [limiter(15 * 60_000, 30), limiter(15 * 60_000, 10, true)];
export const credentialIpLimiter = limiter(15 * 60_000, 30);
export const registerLimiter = limiter(60 * 60_000, 5);

/** Reset code request + verification. The 6-digit code space is only a million wide. */
export const forgotPasswordLimiter = [limiter(60 * 60_000, 20), limiter(60 * 60_000, 5, true)];
export const verifyCodeLimiter = [limiter(15 * 60_000, 30), limiter(15 * 60_000, 10, true)];
export const resetPasswordLimiter = limiter(60 * 60_000, 10);

/** Document upload: each request can carry several megabytes. */
export const uploadLimiter = limiter(60_000, 20);

/** Wallet pass creation: signing is CPU work, and nobody needs more than a few passes. */
export const walletLimiter = limiter(15 * 60_000, 30);

/** Limit outbound vehicle invitations separately from regular garage traffic. */
export const vehicleInviteLimiter = limiter(60 * 60_000, 12);

export const contactLimiter = limiter(60 * 60_000, 8);

/** Admin sign-in. Admins share one address (the admin site's Worker), so this is a joint budget. */
export const adminSignInLimiter = limiter(15 * 60_000, 30);

/** Starting, refreshing or cancelling a subscription: each one calls the payment provider. */
export const billingLimiter = limiter(15 * 60_000, 40);
/** A signed-in account cannot evade its provider-call budget by changing IPs. */
export const billingAccountLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  keyGenerator: (req: Request) => req.userId ?? `ip:${ipKeyGenerator(req.ip ?? '')}`,
});

/** App feedback is open to guests, so cap how much one address can store. */
export const feedbackLimiter = limiter(60 * 60_000, 10);
