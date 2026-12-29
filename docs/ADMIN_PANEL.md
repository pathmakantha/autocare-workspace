# Admin panel

This is the panel inside the app. The separate site at `admin.riyalog.com` uses the same endpoints: see [ADMIN_WEB.md](ADMIN_WEB.md).

Profile > Admin dashboard (`/admin`), in English, Sinhala and Tamil. Nothing here deploys or migrates automatically.

| Tab | What it shows and does |
| --- | --- |
| Overview | Users, registrations, accounts by plan, renewing subscriptions, money received per currency, provider fees, problems, Dodo payouts, traffic, costs |
| Users | Search, filters, details, complimentary plans, suspension, password reset code |
| Subscriptions | Dodo and PayHere subscriptions, paid-until and next payment dates, "Check with provider" |
| Payments | Ledger of payments read back from the provider, with refunds, disputes, fees and failures |
| Checkout | People who chose a plan but did not pay |
| Billing health | Connections, conflicts between payments and access, webhook outcomes, retry |
| Plans | Vehicle limits and whether complimentary access may be given. Prices live in `src/billing/plans.ts` and in Dodo |
| Audit log | Every admin change: who, what, before and after, reason |

## Setup

1. Back up the database, then run `npx prisma migrate deploy` in `autocare-be` **before** deploying the API.
   `20261226150000_admin_billing` runs after the two Dodo migrations. It only adds columns, indexes and the
   `BillingPayment` table. The `BillingEvent` model still uses the `DodoWebhookEvent` table.
2. Set the variables below on the API, then deploy the API, then the app.
3. In Dodo > Developer > Webhooks, also select the `dispute.*` events (see [DODO_PAYMENTS.md](DODO_PAYMENTS.md)).

| API variable | Use |
| --- | --- |
| `ADMIN_EMAILS` | Required. Comma-separated accounts that may open the panel. Everyone else gets `404` |
| `SUPER_ADMIN_EMAILS` | Optional subset that may change something. Not set: all admins. Empty: nobody, read only |
| `DODO_PAYMENTS_*`, `PAYHERE_*` | Already used by checkout. "Check with provider", retry and payouts need them |
| `CLOUDFLARE_ANALYTICS_TOKEN`, `CLOUDFLARE_ZONE_ID`, `ADMIN_SPENDINGS` | Optional: traffic and costs |

There are no new variables and no app variables. All keys stay on the API.

## Rules the code keeps

- **Access follows the provider.** Webhooks, retry and "Check with provider" all read the current state from the
  provider API and apply it in one database transaction. A browser redirect never gives access.
- **Complimentary plans** need a reason and an end date, and are refused while an account has a subscription,
  an unfinished payment or paid time left, also when that time is older than the payment records. Vehicles and records are never deleted.
- **Test and live** records are stored under separate modes and never added together. Test payments do not
  unlock production accounts.
- **Estimates** count only subscriptions that are active, paid and set to renew. Paused, unpaid and ending ones are
  left out. An estimate is never added to verified revenue.
- **LKR and USD** are never added together. Gross, refunds, fees and payouts are separate figures.
- **Webhook events** are stored with ID, type, outcome, attempts and a short error code. Payloads, signatures,
  secrets and card details are not stored. Requests with a wrong signature are refused and not stored.

## Endpoints

All are under `/api/admin`, need a signed-in admin and send `Cache-Control: no-store`. Those marked * also need
`SUPER_ADMIN_EMAILS` rights and a `reason`.

- `GET /billing/summary`, `/billing/subscriptions`, `/billing/payments`, `/billing/payouts`, `/billing/health`, `/billing/events`, `/audit`, `/drop-offs`
- `POST /billing/subscriptions/:id/sync` *
- `POST /billing/events/:mode/:id/retry` * and `/review` *
- User and plan endpoints: see `autocare-be/README.md`

## Limits

- The ledger starts with this release. Older payments appear when their subscription is next read from the
  provider, by a webhook or "Check with provider".
- Dodo does not say whether its settlement amount is before or after fees, so no net amount per Dodo payment is
  shown. Net money is shown as payouts.
- PayHere reports neither failed attempts nor a next billing date, nor the amount of a refund.
- Refunds, payout settings and card changes stay in the Dodo dashboard. Dodo documents no links to single
  records, so the panel opens the dashboard and shows the ID to search for.

## Tests

`yarn test:admin` needs no database. It includes the Cloudflare Access key checks. `yarn test:billing` needs an empty Postgres in `BILLING_TEST_DATABASE_URL`
and simulates both providers.
