# AutoCare BE

REST API backing the AutoCare app: user auth, vehicles, and maintenance records.

## Stack
- Node.js + Express + TypeScript
- PostgreSQL via Prisma
- JWT auth (bcrypt-hashed passwords, revocable sessions) — see [`../SECURITY.md`](../SECURITY.md)
- Zod request validation

## Getting started
```
cp .env.example .env   # then set DATABASE_URL and JWT_SECRET (min 32 random chars)
npm install
npm run prisma:migrate
npm run dev
```
Server listens on `PORT` (default 4000). Health check: `GET /health`.

## API

### Auth
- `POST /api/auth/register` — `{ name, email, password }` → `{ token, user }`
- `POST /api/auth/login` — `{ email, password }` → `{ token, user }`
- `GET /api/auth/me` — requires `Authorization: Bearer <token>`

### Vehicles (all require `Authorization: Bearer <token>`)
- `GET /api/vehicles`
- `POST /api/vehicles` — `{ name, registrationNumber, vehicleType, brand, model, year, mileage, licenseExpiry, insuranceExpiry, emissionTestExpiry, serviceReminderDate }` (dates as `YYYY-MM-DD`)
- `GET /api/vehicles/:id`
- `PATCH /api/vehicles/:id` — partial update
- `DELETE /api/vehicles/:id`

### Maintenance records (nested under a vehicle)
- `GET /api/vehicles/:vehicleId/records`
- `POST /api/vehicles/:vehicleId/records` — `{ serviceType, serviceDate, mileage, cost, notes }`
- `DELETE /api/vehicles/:vehicleId/records/:recordId`

### App feedback
- `POST /api/feedback` — `{ requestId, rating, message?, platform, appVersion, language }` → `201 { ok: true }`. `requestId` is a client UUID (a retry with the same one is stored once), `rating` is 1–5 and `message` is at most 2,000 characters. Guests send no `Authorization` header; when the header is present it must be valid, and the feedback is linked to that account. Limited to 10 requests per hour per address.

Feedback is private: no endpoint returns it. It is stored in `AppFeedback`, and a copy without account details is emailed to support@riyalog.com when email is configured. A failed email does not fail the submission.

## Data model
See `prisma/schema.prisma` — `User` 1—N `Vehicle` 1—N `MaintenanceRecord`.

## Owner dashboard

`GET /api/admin/stats` returns counts only (users, signups per day, RiyaLog Home subscribers, usage, Cloudflare traffic and running costs), never user details. It answers only signed-in accounts whose email is in `ADMIN_EMAILS`; the app shows **Admin dashboard** under Profile for them. Optional: `CLOUDFLARE_ANALYTICS_TOKEN` (Zone Analytics Read) with `CLOUDFLARE_ZONE_ID` for traffic, and `ADMIN_SPENDINGS` as JSON for costs (format in `src/admin/spendings.ts`). Keep costs in the environment, not in this public repository.

## Subscriptions

Home and Home Plus are sold through Dodo Payments. Setup, webhook, release order and rules: [`docs/DODO_PAYMENTS.md`](../docs/DODO_PAYMENTS.md).

## Email and daily reminders

Set `RESEND_API_KEY` and `MAIL_FROM` in the backend deployment. Verify the sender domain in Resend before enabling delivery to users. If using SMTP instead, leave `RESEND_API_KEY` unset and configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS`. The sender is selected from `MAIL_FROM`, `SMTP_FROM`, then `SMTP_USER`.

Set `CRON_SECRET` in Vercel Production. The existing Vercel cron calls `GET /api/jobs/reminder-emails` once a day at 02:30 UTC (08:00 in Sri Lanka). A manual test against a local database with an opted-in user and a due reminder can use:

```sh
curl --fail-with-body -H "Authorization: Bearer $CRON_SECRET" http://localhost:4000/api/jobs/reminder-emails
```

Set `API_URL` to the public backend URL for unsubscribe links. Vercel deployments fall back to `VERCEL_PROJECT_PRODUCTION_URL`. A GET displays confirmation and a POST opts out. Use a local fixture and a verified test sender or the Resend test address for delivery checks. A successful job reports sent and failed counts and deduplicates reminders per user per day.

### Admin users and plan settings

The Admin dashboard also covers subscriptions, payments and billing health; setup and rules are in
[docs/ADMIN_PANEL.md](../docs/ADMIN_PANEL.md). Every endpoint is protected by
`ADMIN_EMAILS`. Optionally define `SUPER_ADMIN_EMAILS` as a subset for mutations;
if absent, existing allowlisted owners retain write access. Set it to an empty string
to disable mutations. Apply the Prisma migration before deploying the API.

- `GET /api/admin/users` (search, status, plan, since, page)
- `GET /api/admin/users/:id` (profile, vehicles, billing history, audit history)
- `PATCH /api/admin/users/:id/plan` and `/status` (require reason and current updatedAt)
- `POST /api/admin/users/:id/password-reset` (rate-limited; sends code directly to user)
- `GET /api/admin/plans` and `PATCH /api/admin/plans/:id` (existing tier default limits and new manual-grant availability)

Paid-tier changes through this UI are complimentary, time-limited entitlements, not
financial transactions. Monthly/yearly/custom describe the grant term only. Active or
pending subscriptions and remaining paid coverage cannot be changed through
the manual endpoint. Existing prices, renewals, and checkout availability stay under
the existing payment configuration. Global capacity changes and custom overrides never delete
vehicles. Paid-tier accounts can still access existing over-limit vehicles, while
Free accounts retain the primary-first access lock. Suspended accounts cannot sign
in or use existing session tokens; suspension does **not** cancel payment renewals.

Admin changes are audited in the database. No password hashes, reset codes, vehicle
photos or payment credentials are included in the admin responses. Email delivery
requires the existing mail configuration. To run focused unit tests and mocked HTTP authorization tests after building:
`node --test tests/admin-plan-entitlement.test.mjs tests/admin-access.test.mjs`.
