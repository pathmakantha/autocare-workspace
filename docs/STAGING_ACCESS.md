# Staging access

`stag.riyalog.com` and its API are only for the two owners. Cloudflare Access asks for a sign-in with a second factor before anything on the site loads, and the API checks Cloudflare's signature again on every request. Production uses none of this.

The owners' addresses are not written in this repository, because it is public. They are in the Access policy and in `STAGING_ACCESS_EMAILS`.

## How a request is checked

1. Cloudflare Access signs the visitor in and adds a signed token to each request for `stag.riyalog.com`.
2. The staging Worker (`autocare-fe/cloudflare/staging-api.js`) passes `/api/*` to `https://riyalog-staging-api.vercel.app`, with the token in `X-RiyaLog-Staging-Access-Token`. The address is fixed. Cookies, forwarding headers and any copy of that header sent by the browser are dropped. A RiyaLog session (`Authorization: Bearer <JWT>`) is kept.
3. The API (`autocare-be/src/staging/access.ts`) checks the RS256 signature with Cloudflare's current keys, issuer, audience, expiry, an age of 8 hours at most, and the two addresses. RiyaLog's own sign-in still applies after that.

A refusal is 403, because the app answers a 401 by signing the user out of RiyaLog. If settings are missing or Cloudflare's keys cannot be downloaded, the answer is 503. CORS, Origin and plain email headers play no part.

## What works without an Access token

| Request | Its own proof | Open while |
| --- | --- | --- |
| `POST /api/billing/dodo/webhook` | Dodo signature | Dodo test mode is configured |
| `POST /api/billing/payhere/sandbox/notify` | PayHere signature, then PayHere's API | All four `PAYHERE_SANDBOX_*` credentials are set |
| `POST /api/billing/lite/notify` | PayHere signature, order and amount | `RIYALOG_LITE_STAGE=1` and the sandbox merchant are set |
| `GET /api/jobs/reminder-emails` | `CRON_SECRET` | `CRON_SECRET` is set |

The method and path must match exactly. There is no exception for `/health` or for a group of paths. Two other callers were considered:

- **Email unsubscribe.** Not open. Set `API_URL=https://stag.riyalog.com` on the staging API, so that the link in an email opens behind Access. One-click unsubscribe by a mail provider does not work on staging.
- **admin-stag.riyalog.com.** Its Worker calls the same API. It is another Access application, so the API accepts that application's token too, but only for `/api/admin/*` and only for the same two addresses. The admin session is checked afterwards as before.

Native builds that point at the staging API directly no longer work.

## Settings

On the **staging** API project in Vercel only, for the Production target:

| Variable | Value |
| --- | --- |
| `STAGING_ACCESS_REQUIRED` | `true` |
| `STAGING_ACCESS_AUD` | AUD tag of the `stag.riyalog.com` application, 64 characters. The admin site's AUD is refused |
| `STAGING_ACCESS_EMAILS` | The two addresses, separated by a comma. Any other number is refused |
| `CF_ACCESS_TEAM_DOMAIN` | `<team>.cloudflareaccess.com`, shared with the admin site |
| `RIYALOG_WEB_ORIGIN` | `https://stag.riyalog.com` |

The check cannot switch itself off. The flag, the project's production address and the project ID are each a sign of staging. One of them turns the check on, and the API then refuses to start unless they all agree. The staging build (`vercel.staging.json`) also stops when a setting is missing. Never set `STAGING_ACCESS_REQUIRED` on the production project: that API would refuse to start.

In the **staging** GitHub environment, delete `STAGING_API_URL`, or set it to `https://stag.riyalog.com/api`. The staging build stops if it, `STAGING_CONTACT_API_URL`, `EXPO_PUBLIC_API_URL` or `NEXT_PUBLIC_CONTACT_API_URL` names anything else, and if the finished files contain a direct API address.

## Cloudflare Access application

In **Zero Trust**, for the account that owns `riyalog.com`. Do not change the applications for `admin.riyalog.com`, `admin-stag.riyalog.com` or `riyalog.com`, or a policy they share.

1. Access controls > Access settings: *Authenticator application* and *Security key* are allowed as MFA methods. Leave *Apply global MFA settings by default* as it is.
2. Access controls > Applications > create a **self-hosted** application with the public hostname `stag.riyalog.com` and **no path**. Session duration: **8 hours**.
3. Add one new policy, action **Allow**, with one **Emails** rule holding exactly the two addresses. No Everyone, email domain, Bypass or Service Auth. Session duration: same as the application.
4. In the application's MFA settings choose **custom**, with *Authenticator application* and *Security key* only.
5. Check under Applications that no other entry covers `stag.riyalog.com` or a path on it.
6. Copy the AUD tag into `STAGING_ACCESS_AUD`.
7. Both people enroll a method at `https://<team>.cloudflareaccess.com/AddMfaDevice` straight away.

More detail on MFA and session lengths is in [ADMIN_WEB.md](ADMIN_WEB.md). `workers_dev` and `preview_urls` stay `false` in `wrangler.staging.jsonc`, because Access would not cover those addresses.

## Release order

1. Create the Access application. The site is closed from that moment and keeps working for the owners.
2. Set the Vercel variables. They take effect with the next API deployment.
3. Delete the GitHub variable, then merge through `dev` to `staging`. That deploys the Worker, which already works with the older API.
4. Deploy the staging API from the same commit with `vercel.staging.json`. Direct calls stop here. In the other order the site cannot reach its API until the Worker is deployed.
5. Check it as below.

## Checks after a deployment

`node qa/staging-access.mjs` uses no credentials. It checks that pages, deep links, assets and API calls lead to Access, and that the API refuses direct requests. Then, by hand:

- Each owner signs in and is asked for the second factor. Another address is refused.
- Signing in to RiyaLog, a vehicle and an upload work on `stag.riyalog.com`.
- `admin-stag.riyalog.com` still works.
- Dodo's dashboard shows a test event delivered with 200.

When the 8 hours end while the app is open, its requests fail until the page is reloaded.

## Rollback

Roll the API back first, then the Worker. The older API answers anyone, so do this only for a short time, and keep the Access application.
