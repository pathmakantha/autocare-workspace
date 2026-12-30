# Dodo Payments subscriptions

RiyaLog Home and Home Plus are sold through Dodo Payments' hosted checkout. Card details never
reach RiyaLog. Business stays "pricing on request". PayHere code is kept and unchanged in behaviour,
except that new PayHere checkouts for Home now use LKR 590 and older LKR 990 renewals still count.

| Plan | Vehicles | Sri Lanka | Other countries |
| --- | --- | --- | --- |
| Free | 1 | - | - |
| Home | 3 | LKR 590/month or LKR 5,900/year | USD 2.99/month or USD 29.90/year |
| Home Plus | 10 | LKR 1,290/month or LKR 12,900/year | USD 5.99/month or USD 59.90/year |

Prices live in `autocare-be/src/billing/plans.ts`. The app reads them from the API, and
`tests/plan-prices.test.mjs` fails if the website quotes something else.

**Who pays which price.** The API uses the country of the buyer's internet connection
(`x-vercel-ip-country`), not the region chosen in the app, because anyone can change that setting. It
sends the country to Dodo and locks it there, so the price shown is the price charged. If the country
is unknown, the app shows USD and the buyer picks the country on Dodo's page. A VPN can still get
around this. Someone travelling sees the price of the country they are in; an existing subscription
keeps its currency.

## 1. Create the products

Do this in **test mode** first, then again in **live mode**. The two modes have separate products,
API keys and webhook secrets. The script creates all four products with both prices and prints the
environment variables to copy. It only runs when you start it, and running it twice is safe:

```sh
cd autocare-be && yarn build
read -rs DODO_PAYMENTS_API_KEY && export DODO_PAYMENTS_API_KEY   # paste the key; it is not shown
DODO_PAYMENTS_ENVIRONMENT=test_mode node scripts/create-dodo-products.mjs
```

To do it by hand instead, create four subscription products in the Dodo dashboard. Set the USD price as
the base price, choose localized pricing **by country**, and add an LKR price for Sri Lanka:

| Product | Base price | Sri Lanka (LK) | Repeat payment every |
| --- | --- | --- | --- |
| RiyaLog Home (monthly) | USD 2.99 | LKR 590.00 | 1 month |
| RiyaLog Home (yearly) | USD 29.90 | LKR 5,900.00 | 1 year |
| RiyaLog Home Plus (monthly) | USD 5.99 | LKR 1,290.00 | 1 month |
| RiyaLog Home Plus (yearly) | USD 59.90 | LKR 12,900.00 | 1 year |

- No trial, no discount, and purchasing power parity off. The app asks for its free trial per checkout,
  so leave the product's trial at 0 days and **Start the trial without a card** unticked.
- Subscription period **20 years**. This is the total length, not the billing cycle. If it is set to
  one month, the subscription ends after one month.
- Turn on **tax inclusive** if customers should pay exactly the listed price. Otherwise Dodo adds any
  tax on its page. The script leaves it off.
- If Adaptive Currency is on in the Dodo account, check with a test purchase that a buyer outside Sri
  Lanka is charged in USD.

The API compares the product with `plans.ts` before every checkout and refuses to sell when a price,
currency, billing cycle, trial or discount differs. The reason is in the API log.

## 2. Backend environment variables

Set these on the API project in Vercel. Never put them in the app, the website or the repository.

| Variable | Value |
| --- | --- |
| `DODO_PAYMENTS_ENVIRONMENT` | `test_mode` or `live_mode` |
| `DODO_PAYMENTS_API_KEY` | Developer > API Keys, from the same mode |
| `DODO_PAYMENTS_WEBHOOK_KEY` | Signing secret of the webhook below (`whsec_...`) |
| `DODO_PAYMENTS_PRODUCT_ID_HOME_MONTHLY` | Product ID (`pdt_...`) |
| `DODO_PAYMENTS_PRODUCT_ID_HOME_YEARLY` | Product ID |
| `DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_MONTHLY` | Product ID |
| `DODO_PAYMENTS_PRODUCT_ID_HOME_PLUS_YEARLY` | Product ID |

`RIYALOG_WEB_ORIGIN` (already used for invitations) decides where customers return after paying.

A plan is on sale only while its product ID is set. To stop new sales, remove the product IDs and
keep the other three variables, so that renewals and cancellations keep working.

**Test mode works only on the staging API and on a local machine.** Any other deployment ignores
`test_mode`, so a test card can never unlock an account in the production database.

## 3. Webhook

Developer > Webhooks > Add endpoint:

- Test mode: `https://riyalog-staging-api.vercel.app/api/billing/dodo/webhook`
- Live mode: `https://autocare-be.vercel.app/api/billing/dodo/webhook`

Select all `payment.*`, `subscription.*` and `dispute.*` events and `refund.succeeded`. Other events are accepted
and ignored.

## 4. Website and app flags

| Flag | Where | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_CHECKOUT_ENABLED=1` | GitHub environment variable (set separately on `staging` and `prod`) | Website shows "Choose plan" instead of "Upcoming pricing" |
| `EXPO_PUBLIC_NATIVE_CHECKOUT_ENABLED=1` | Native app build | iOS and Android builds sell plans too |

The website always shows all plans and prices. The release workflow reads `NEXT_PUBLIC_CHECKOUT_ENABLED`
from the GitHub environment it deploys (`staging` or `prod`). Only the exact value `1` turns checkout on;
if it is missing or anything else, the paid plans stay "Upcoming pricing". Releasing `prod` does not turn
it on. Do not set it as a repository variable, because both environments would then inherit it.

The web app needs no flag: it shows the plans as soon as the API reports them on sale. Native builds
open Dodo's page in the system browser and return through `autocare://profile/plan`. The native flag
is off by default because the App Store and Google Play restrict outside checkout for digital plans.
Check the rules for each store and country before turning it on. Subscribers can always see and
cancel their plan in the native app.

## 5. Release order

1. Back up the database and run `npx prisma migrate deploy` in `autocare-be` against **staging**.
   Migrations `20261226100000_dodo_subscriptions` and `20261226110000_checkout_intents` only add columns
   with defaults and tables, so the version already running keeps working.
2. Set the test-mode variables on the staging API, deploy it, and add the test webhook.
3. On `stag.riyalog.com`, buy each plan with a Dodo test card, from Sri Lanka and
   through a VPN in another country, then check: the price and currency are right, the plan and vehicle limit
   change, cancelling keeps access until the end date, and Dodo's webhook log shows `200`.
4. Publish the Terms and refund policy, and name Dodo Payments in the privacy policy.
5. Repeat steps 1 and 2 for production with live-mode values. Make one real purchase, then refund it.
6. Set `NEXT_PUBLIC_CHECKOUT_ENABLED=1` on the GitHub `prod` environment and release the website. To go
   back to "Upcoming pricing", set it to `0` and release again.

Nothing in the repository deploys the API or runs migrations automatically.

## Free trial

An account can start Home monthly with a free trial once. The checkout session carries
`subscription_data.trial_period_days` from the admin setting (30 by default). Dodo takes a card, charges 0,
and charges the Home monthly price when the trial ends, then every month until the customer cancels.

- The API gives trial access only when Dodo reports an active subscription for that checkout with a card on file,
  the same number of trial days and no charge yet. It ends on Dodo's next billing date, and never more than a day
  after the days asked for. Extending a trial in the Dodo dashboard therefore does not extend access.
- The trial counts as used when Dodo confirms it. Opening the payment page and leaving does not use it up.
- Cancelling keeps Home until the trial ends, and nothing is charged. A failed first charge gives no extra time.
- During a trial the customer can pay for Home yearly or Home Plus. That ends the trial: the full price is charged
  at once through a Dodo payment link and the billing period starts that day. This needs **Collect Plan Change
  Payments by Payment Link**, as other upgrades do. After cancelling a trial, any plan can be bought at checkout.
- Trials started before a card was needed keep their end date and do not renew. Those customers can buy any plan
  at any time.
- Trials are not counted in monthly recurring income.

The one-trial rule is per account, not per person or card. Registration does not verify
email ownership; a new address or a deleted and recreated account can request another
trial. The API limits provider-facing actions by both IP and account, but the in-process
counters are not a cross-instance fraud barrier. Monitor repeated trial creation,
cancellations and failed renewals in test mode before enabling live trials. Add verified
email and a privacy-reviewed repeat-identity control before claiming a one-per-person
rule. Do not enable a provider option that turns repeat trials into immediate paid
purchases while our confirmation page promises LKR 0 today.

Migration `20261230090000_card_trial` adds two empty columns to `ProCheckout`. Apply it before the API.

## How access is decided

- A webhook must have a valid Standard Webhooks signature that is less than five minutes old. It is then only a
  signal: the API reads the subscription and its payments back from Dodo.
- Paid access is given for a succeeded, non-zero payment whose customer, subscription, product and
  checkout all match. It ends at the latest `service_periods[].ends_at` that was paid for.
- Repeated, late and out-of-order events lead to the same result. If something fails, the API answers
  `503` and Dodo sends the event again.
- A failed renewal gives no extra time and does not shorten the paid period.
- Cancelling sets `cancel_at_next_billing_date`. If the last renewal is unpaid, the subscription is
  cancelled at once so the card is not retried.
- A full refund removes the period it paid for. Partial refunds and disputes do not change access.
- Checkout is refused while an account has an active subscription (Dodo or PayHere), remaining paid or
  complimentary access, or a payment in progress. If two payment pages are both paid anyway, the
  second subscription is set not to renew and the log asks for a refund review.
- Moving between Home and Home Plus means cancelling and subscribing again when the period ends.

## Drop-offs

Tapping a price opens a step that shows the account email and asks for a phone number, which is
required and saved to the profile. The API records each attempt in `CheckoutIntent`. The admin
dashboard's **Checkout** tab lists people who chose a plan and did not pay, with their email, phone and
where they stopped: contact details, payment page or a failed payment. People are listed after 30
minutes without progress, and records older than 180 days are deleted. Visitors who are not signed in
are not listed, because there is no account to name.

**Microsoft Clarity** can show recordings of selected public website pages after explicit user opt-in.
It is **off by default** everywhere. To configure, set an approved GitHub environment variable and
release: `CLARITY_PROJECT_ID` on `prod`, or `STAGING_CLARITY_PROJECT_ID` on `staging`. Use a separate
Clarity project for staging; the known production project is rejected in staging.

- No script loads before opt-in or on excluded paths, contact, URLs with query/fragment, or any app
  (web or native), account, payment, or admin page.
- The public page is fully masked, analytics storage requires consent and advertising storage remains
  denied. Users can decline or revoke, and GPC/DNT block tracking.
- Verify with the mock-only browser test `node autocare-landing/tests/clarity-browser.mjs` after a
  synthetic `NEXT_PUBLIC_CLARITY_PROJECT_ID=mockstage1` build. It intercepts every external request.
  Actual dashboard receipt needs authorized access and a separate staging project.

## Business price requests

The Business row has a **Request a price** button. It asks for a phone number and the number of vehicles
and emails the request to `support@riyalog.com`, with the customer's address as the reply address. It uses
the API's existing email settings (`RESEND_API_KEY` or SMTP, and `MAIL_FROM`). On the website the button
opens the contact page.

## Tests

The website check builds the site with the production release flags, with checkout off and on, and checks
the plans, prices and buttons. GitHub runs it on every pull request:

```sh
npm ci --prefix autocare-landing && npm test --prefix autocare-landing
```

The API tests:

```sh
cd autocare-be
BILLING_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/riyalog_test yarn test:billing
```

Use an empty local database. Without the variable, the database tests are skipped. GitHub runs them
against a temporary PostgreSQL.

References: [localized pricing](https://docs.dodopayments.com/features/localized-pricing),
[checkout sessions](https://docs.dodopayments.com/developer-resources/checkout-session),
[subscriptions](https://docs.dodopayments.com/developer-resources/subscription-integration-guide),
[webhooks](https://docs.dodopayments.com/developer-resources/webhooks).


## Dodo plan changes

For an active renewing Dodo subscription, Home to Home Plus uses a hosted
payment link for the prorated difference, keeping the renewal date. Access
changes only after the matching payment and subscription are verified.
Home Plus to Home is scheduled for the next billing date. Free uses cancellation
at period end. A cancelled but still paid subscription must explicitly resume
renewal before a plan change. PayHere and manual grants retain their existing
behavior.

In the Dodo test dashboard, enable **Settings → Subscriptions → Collect Plan
Change Payments by Payment Link** before testing upgrades. Verify the setting
and the test-mode payment link with a test card. The database migration
20261227100000_dodo_plan_changes adds nullable columns to ProCheckout. Back up
the staging database and apply the migration before deploying the new API.
Obtain approval for each staging action under RELEASE_WORKFLOW.md.
