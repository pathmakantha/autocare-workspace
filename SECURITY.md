# Security

How AutoCare protects accounts and data, what is deliberately *not* protected yet, and
what an operator has to get right at deploy time.

## Authentication

**Passwords** are hashed with bcrypt at a work factor of 12 (`BCRYPT_ROUNDS`, 10–15).
The policy is at least 8 characters including a letter and a digit, capped at 72 bytes
(bcrypt silently truncates beyond that, so a longer input adds no strength while making
a deliberately slow hash arbitrarily expensive). A short list of the passwords that
dominate credential-stuffing corpora is rejected, as is a password equal to the
account's own email address. The app checks the same rules before submitting
(`autocare-fe/src/utils/passwordPolicy.ts`) purely so the error is instant and
translated — the server re-checks everything, because a rule enforced only in the
client is not a rule.

**Sessions** are stateless HS256 JWTs carrying `userId` and `tokenVersion`, bound to a
fixed issuer and audience, and valid for 7 days (`JWT_SESSION_TTL`). Every
authenticated request verifies the token *and* reads the account to confirm it still
exists and that `tokenVersion` still matches. That extra read is what makes a signed
token revocable:

- a password reset increments `tokenVersion`, killing every session issued earlier
- `POST /api/auth/logout-all` does the same on request ("sign out on all devices")
- a deleted account stops authenticating immediately

Without it, a stolen token stays valid for its full lifetime no matter what the user
does — which would make the password reset flow largely decorative.

**On the device**, the token lives in the iOS Keychain / Android Keystore via
`expo-secure-store`, marked `WHEN_UNLOCKED_THIS_DEVICE_ONLY` so it is not carried to a
new device in a backup. A token stored previously in AsyncStorage (a plain, unencrypted
file in the app sandbox) is migrated across on first launch and the plaintext copy
deleted. The Expo **web** build has no Keychain and falls back to `localStorage`; that
is a limitation of the browser target, not something the app can work around.

**Google sign-in** verifies the Firebase ID token with `checkRevoked: true`, so a
disabled or signed-out-everywhere Firebase user is rejected rather than accepted until
expiry. An **unverified** Google email is refused outright: linking it to an existing
local account by email would be account takeover by simply signing up to an identity
provider with someone else's address.

**Account enumeration.** Login answers `Invalid email or password` for both an unknown
address and a wrong password, and spends the same ~250 ms in bcrypt either way (a dummy
comparison runs on the "no such user" branch) so response time doesn't leak the answer.
`forgot-password` always returns the same message, including when it is silently
throttling. Registration is the one deliberate exception — it must say the address is
taken.

## Rate limiting

Credential endpoints use separate IP and normalized-email budgets. One IP cycling
addresses or many IPs guessing one account are both limited. Provider-facing Dodo
actions also have a separate 20 / 15 min per-account budget:

| Endpoint | Limit |
|---|---|
| everything | 300 / min |
| `POST /api/auth/login` | 30 / IP and 10 / email per 15 min |
| `POST /api/auth/google` | 30 / IP per 15 min |
| `POST /api/auth/register` | 5 / hour |
| `POST /api/auth/forgot-password` | 20 / IP and 5 / email per hour |
| `POST /api/auth/verify-reset-code` | 30 / IP and 10 / email per 15 min |
| `POST /api/auth/reset-password` | 10 / hour |
| document upload | 20 / min |
| Dodo checkout and subscription actions | 40 / IP and 20 / account per 15 min |

> **Serverless caveat.** Counters are in-process, so on Vercel each warm instance keeps
> its own. That still blunts a single-source brute force, but it is not a hard
> guarantee. A deployment that needs one should put a shared store (Redis) behind
> `src/middleware/rateLimit.middleware.ts`, or enable the platform WAF's rate limiting
> in front of the app.

## Password reset

1. `forgot-password` issues a cryptographically random 6-digit code (`crypto.randomInt`),
   stores **only its bcrypt hash**, and emails it. A database leak therefore yields no
   working codes. Issuing a code deletes every earlier one for the account, and a
   60-second cooldown throttles resends.
2. `verify-reset-code` trades the code for a 15-minute, single-purpose token bound to
   that specific code row. The attempt counter is incremented *before* the comparison,
   so an abandoned request still burns an attempt; 5 attempts exhausts the code. With a
   million-wide code space, this cap is the control that matters.
3. `reset-password` accepts only that token — never a code — then in one transaction
   sets the new password, bumps `tokenVersion`, consumes the code, and deletes any
   other outstanding codes. The token cannot be replayed.

Reset tokens are signed with the same secret as session tokens, so both verifiers check
the `purpose` claim explicitly: a reset token presented as a bearer token is rejected,
and vice versa.

## Email addresses are not changeable

`PATCH /api/auth/me` accepts `name` and `phone` only. The email address is the identity
the reset flow proves control of, so allowing it to be swapped on a bare session token
would let a stolen token be converted into permanent ownership of the account. Changing
it needs a verification round trip to the new address, which does not exist yet — so the
field is shown read-only in the app rather than silently ignored.

## Uploads (document vault)

Documents are stored as base64 data URIs in Postgres and handed back to clients to
render, so the payload is validated rather than trusted:

- **Allowlisted types only** — JPEG, PNG, WEBP, HEIC, PDF. `image/svg+xml` and
  `text/html` are absent deliberately: both execute script in a browser, which in the
  web build is stored XSS.
- The type declared in the request must match the one inside the data URI.
- base64 must be structurally well-formed (Node's decoder otherwise silently drops a
  ragged tail and stores a subtly corrupt file).
- 8 MB decoded ceiling.

The large request-body limit is scoped to that one route. Everything else is capped at
100 kB, so an unauthenticated caller cannot make the server parse megabytes of JSON.

## Input validation

Every endpoint validates its body with a zod schema and maps fields explicitly onto
Prisma calls — there is no spread of request data into a query, so no mass assignment.
Every free-text field has a length ceiling (Postgres `text` is unbounded, so without one
a single request can store arbitrary megabytes), numbers have ranges, and dates must be
`YYYY-MM-DD` in 1900–2200. That last one matters: `new Date('nonsense')` yields an
Invalid Date that Prisma rejects deep in the driver as an opaque 500.

Every ownership check filters on the `userId` taken from the verified token, never from
the request, so another account's id simply fails to match and reads as `404`.

## Transport and headers

`helmet` sets HSTS (1 year, `includeSubDomains`, `preload`), `nosniff`,
`Referrer-Policy: no-referrer`, and a `default-src 'none'` CSP — this is a JSON API that
never returns markup, so nothing should ever load from it. `x-powered-by` is disabled.

CORS is an **allowlist** (`CORS_ORIGINS`), never origin reflection. Native builds send no
`Origin` header and are unaffected by CORS, so an empty allowlist is the correct setting
for a mobile-only deployment: it means no website can call the API with a user's
credentials attached.

On the client, `ios.NSAppTransportSecurity` and `android.usesCleartextTraffic: false`
block plaintext HTTP in release builds, and the API client refuses to start a release
build whose `EXPO_PUBLIC_API_URL` is not `https://`.

> **Local development** against `http://localhost:4000` still works in Expo Go and under
> `__DEV__`. A *custom dev-client build* pointed at a plain-HTTP API will be blocked by
> the platform settings above — use a tunnel (`npx expo start --tunnel`), an HTTPS dev
> API, or temporarily relax those two keys in `app.json`.

## Staging

The staging site and API are closed to the public. Cloudflare Access, with a second factor,
covers all of `stag.riyalog.com`, and the staging API verifies the Access token on every
request (signature, issuer, audience, expiry, age and the two allowed addresses) before its
normal authentication. Missing settings close it. Only the configured sandbox payment
callbacks and the reminder job are exempt, by exact method and path, and each verifies its
caller. See [docs/STAGING_ACCESS.md](docs/STAGING_ACCESS.md). None of this runs in production.

## Error handling and logging

Unexpected failures always answer `{"message":"Internal server error","reference":"…"}`.
Stack traces and Prisma messages contain table names, query fragments, and sometimes
connection details, so the detail goes to the server log under that reference instead of
to the caller. Oversized and malformed bodies are reported as 413/400 rather than
misfiled as server errors.

Prisma's `query` log is off: it records statement parameters, which would put password
hashes, reset-code hashes, and document bytes into the log. The reset-code email path
logs no address or code.

Every async handler is wrapped (`src/middleware/asyncHandler.ts`). Express 4 does not
await handlers, so a rejected promise otherwise means the error handler never runs, no
response is ever sent, and the client hangs — a latent availability bug across the whole
API, not a cosmetic one.

## Deployment checklist

1. `JWT_SECRET` — at least 32 random characters (`openssl rand -base64 48`). The API
   refuses to boot on a short or placeholder value.
2. `NODE_ENV=production`.
3. `CORS_ORIGINS` — leave empty unless the Expo web build is actually served somewhere.
4. `TRUST_PROXY=true` behind Vercel or any TLS-terminating proxy; `false` only if the
   app is directly exposed, where `X-Forwarded-For` could be forged to evade limits.
5. `prisma migrate deploy` — the two newest migrations are written idempotently
   (`IF NOT EXISTS`, guarded constraint adds) so they are safe on a database whose
   tables were created with `prisma db push`.
6. Configure SMTP. Without it the reset flow still runs end to end but logs instead of
   emailing, and says so — it never silently pretends to have sent mail.
7. Never commit `.env`. Both projects ignore it; only `.env.example` is tracked.

## Known gaps

These are understood and unaddressed, not oversights:

- **No email verification at sign-up**, and therefore no email change flow.
- **Card trial reuse across accounts is not fully prevented.** `trialClaimedAt` stops
  another trial on the same account, including after cancellation. A person can use
  another unverified email (or delete and recreate an account) to try again. Introduce
  verified-email activation and a privacy-reviewed, retained trial identity before
  claiming one trial per person. The provider's trial-misuse option must not be enabled
  without checking whether it converts a repeat trial into an immediate paid purchase;
  our checkout currently promises zero today.
- **Rate limits are per-instance** on serverless (see caveat above).
- **Documents are stored unencrypted at rest** in Postgres, as base64 in a `text`
  column, protected by the database's own encryption and access control rather than by
  application-level encryption. Moving them to object storage with signed URLs would be
  the natural next step (`schema.prisma` notes the swap).
- **No audit log** of security-relevant events (password changes, session revocations).
- **No multi-factor authentication.**
- **Guest mode data is unencrypted** in AsyncStorage. It never leaves the device and has
  no account attached, but it is readable on a compromised device.
- **Common-password rejection is a small static list**, not a breach corpus. A Pwned
  Passwords range check would be stronger but adds an outbound call on the signup path.
