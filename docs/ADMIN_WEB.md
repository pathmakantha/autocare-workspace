# Separate admin site (admin.riyalog.com)

The site is in its own repository, `riyalog-admin`. This document covers the API side and the release. The billing rules in [ADMIN_PANEL.md](ADMIN_PANEL.md) apply to both panels. Nothing here deploys or migrates automatically.

## How a request is checked

1. Cloudflare Access signs the admin in, with MFA, and adds a signed token to each request.
2. The site's Worker passes `/api/admin/*` to the API with that token in `X-RiyaLog-Access-Token`.
3. On every request the API checks the token (RS256 signature with Cloudflare's current keys, issuer, audience, expiry), the session cookie, that both belong to the same person, `ADMIN_EMAILS`, suspension and `tokenVersion`.
4. Anything other than `GET` also needs the exact `Origin` and a CSRF token. Changes need `SUPER_ADMIN_EMAILS`.

Every change is checked a second time inside its own database transaction. It locks the admin's session and account rows, so a change either commits before a revocation or is refused with 401. Revoking therefore waits for a change that is already being saved, and nothing from that session commits afterwards.

Cloudflare's signing keys are downloaded at most once at a time and kept for an hour. A token with an unknown key ID causes one new download at most every 30 seconds, so a new key can take that long to be accepted. If Cloudflare cannot be reached, retries back off from 2 to 60 seconds and known keys keep working for up to 24 hours; after that the API answers 503.

Sessions are rows in `AdminSession` with only a hash of the token. They last 8 hours at most and end after 30 minutes without activity.

**To remove an admin:** take the email out of the Access policy and out of `ADMIN_EMAILS` (redeploy the API). For an immediate stop, end the session under Settings. Admin accounts cannot be suspended from the panel. Changing the account's password also ends its sessions.

## API variables

| Variable | Value |
| --- | --- |
| `ADMIN_WEB_ORIGIN` | `https://admin.riyalog.com`, no trailing slash |
| `CF_ACCESS_TEAM_DOMAIN` | `<team>.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Application Audience (AUD) tag, 64 characters |
| `ADMIN_REQUIRE_ACCESS` | Optional explicit lock. A configured public `ADMIN_WEB_ORIGIN` already closes admin endpoints to the app's bearer token, even if this is unset |

None of these is a secret. If one of the first three is missing or malformed, nobody can sign in to the site.

**CORS:** leave `CORS_ORIGINS` as it is. The browser calls only `admin.riyalog.com`, so the API does not need to allow that origin, and no website gains the right to read admin answers.

**The panel inside the app** stops working when a public admin site is configured. The separate site requires Cloudflare Access plus its session cookie. The legacy panel is available only if no admin web origin is configured, or on a direct localhost development API. `ADMIN_REQUIRE_ACCESS=true` locks it even there. The separate site does not have the Checkout drop-offs tab.

## Cloudflare Access

Checked against Cloudflare's documentation on 26 December 2026. Nothing here has been set up yet. All steps are in the Cloudflare dashboard under **Zero Trust**.

**1. Allow MFA methods, without forcing them on other applications.** Access controls > Access settings > *Allow multi-factor authentication (MFA)*: select **Authenticator application** and **Security key** (and Biometrics if wanted), and set the *Authentication duration*. Leave **Apply global MFA settings by default** off. This only makes the methods available; it does not ask anyone for MFA. See [Independent MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/independent-mfa/).

**2. Create the application.** Access controls > Applications > Create new application > *Self-hosted and private* > *Add public hostname*: `admin.riyalog.com`, no path, so that the whole site is covered. Set *Session Duration* to 8 hours or less; the default is 24 hours. See [Self-hosted applications](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/).

**3. Add one Allow policy** that includes exact email addresses only: the same ones as in `ADMIN_EMAILS`. Do not use "Everyone", "Emails ending in" or a whole Cloudflare account, and add no Bypass or Service Auth policy. Leave the policy's session duration at *Same as application session timeout*.

**4. Require MFA for this application.** Applications > this application > Edit > Authentication > MFA tab > **Custom MFA settings**, with the methods from step 1. The default, *Respect global enforcement setting*, asks for nothing while the global setting is off. A policy setting wins over the application, so the policy must not say *Disable MFA*. See [Enforce MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/).

**5. Enroll before release.** Each admin adds a device at `https://<team>.cloudflareaccess.com/AddMfaDevice`. Whoever can open an admin's mailbox first could enroll in their place, so do this straight away, and add a second method such as a security key.

**6. Copy two values for the API.**

| Value | Where it goes | What it is |
| --- | --- | --- |
| Issuer | `CF_ACCESS_TEAM_DOMAIN`, without `https://` | The team domain. Tokens must have `https://<team>.cloudflareaccess.com` as issuer |
| Audience | `CF_ACCESS_AUD` | The application's AUD tag, under its additional settings. It changes only if the application is deleted and created again |

**7. Accounts.** Every admin email must match a RiyaLog account. Create the account **before** adding the email to `ADMIN_EMAILS`: the app does not verify addresses at registration.

Do not use the *Protect this Worker behind Access* switch in place of steps 2 and 3. Its policy choices are a whole Cloudflare account or email domain, not exact addresses.

### How long things last

| What | Length | Set in |
| --- | --- | --- |
| Admin session (cookie) | 8 hours at most, 30 minutes idle | API code |
| Access token for this site | The policy's duration, else the application's | Cloudflare, step 2 |
| Cloudflare sign-in itself | *Global session duration*, 24 hours by default. While it lasts, Access renews the token by itself | Access settings |
| MFA | Its own *Authentication duration*. Checked only at sign-in, so it does not end a running session | Steps 1 and 4 |

Access proves who someone is. It gives no rights in RiyaLog: the API still requires `ADMIN_EMAILS`, and `SUPER_ADMIN_EMAILS` for changes.

### Costs

Budget alerts are **notifications, not a spending cap**. The $1 alert on the account sends an email when usage in a billing period passes $1; nothing is paused and more can be charged. See [Budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/). Cloudflare also has a Workers [spending limit](https://developers.cloudflare.com/billing/manage/spend-management/), which does block. It covers every Worker in the account, is not instant and does not guarantee a maximum invoice, so reaching it could also stop other RiyaLog sites. It is not set here.

## Release order

1. Merge the Dodo Payments and admin panel pull requests first; this work is built on them.
2. Back up the database. Run the migration on staging, then production, as described below. The API version already running keeps working.
3. Set up Cloudflare Access, steps 1 to 6. Until the Worker is deployed there is nothing to open behind it.
4. Set the first three variables on the API and deploy it. **At this point the in-app admin panel closes.** Confirm that the Access site and its MFA are ready before deploying the API. If Access configuration is incomplete, admin requests fail closed.
5. In `riyalog-admin`: `npm ci && npm test && npm run deploy`, with Wrangler signed in to the account that owns `riyalog.com`.
6. Check: a private window reaches only the Access page and **asks for MFA**; `curl https://autocare-be.vercel.app/api/admin/users` answers 401; an email outside the policy is refused; sign-in, a search and sign-out work; the audit log shows them; ending a session under Settings stops it.
7. Optionally set `ADMIN_REQUIRE_ACCESS=true` as an additional explicit lock. Removing it does not reopen the in-app panel while the public admin origin remains configured.

**DNS:** `wrangler.jsonc` declares `admin.riyalog.com` as a Worker custom domain, so Cloudflare manages its record and certificate. Do not add an A or CNAME record by hand. `workers.dev` and preview addresses are off, because Access would not cover them.

## Migration

`20261226180000_admin_web` adds the `AdminSession` table, and triggers that refuse changes to `AdminAuditLog`. Do not edit the file, even though it has only ever been on one local branch: a database that has already run it would no longer match.

It needs short locks on `User` (for the foreign key) and `AdminAuditLog` (for the triggers). While it waits for one, new writes to that table queue behind it. **Always limit that wait**, so that a long-running query makes the migration fail instead of holding up the app. Use the direct connection, not the pooled one, and add the limit to its address:

```sh
# Add with ? if the address has no parameters yet, otherwise with &
DATABASE_URL_UNPOOLED="$DATABASE_URL_UNPOOLED&options=-c%20lock_timeout%3D5s" npx prisma migrate deploy
```

Check that the limit is active on that connection with `SHOW lock_timeout;`. If the provider does not accept `options`, set it for the migration's database role instead: `ALTER ROLE <role> SET lock_timeout = '5s'`, and `RESET` it afterwards.

**If it fails with "lock timeout":** PostgreSQL has undone the whole file, but Prisma remembers the failure and refuses to continue.

1. Confirm that nothing is left: `SELECT to_regclass('"AdminSession"');` must be empty.
2. `npx prisma migrate resolve --rolled-back 20261226180000_admin_web`
3. Run the command above again at a quieter moment.

`--rolled-back` is only for a migration that **failed**. It does nothing for one that succeeded.

## Rollback

- **Site:** `npx wrangler rollback` in `riyalog-admin`. To close it at once, change the Access policy to Block.
- **API:** promote the previous deployment in Vercel. The added table and triggers can stay. Without the new API nobody can sign in to the site; the panel in the app works again.
- **Database:** normally not needed, and never first. The new API needs the table, so promote the older API, confirm that it serves all traffic, then run this. The audit entries stay; only their protection goes, and everyone is signed out of the site:

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TABLE "AdminSession";
DROP TRIGGER "AdminAuditLog_append_only" ON "AdminAuditLog";
DROP TRIGGER "AdminAuditLog_no_truncate" ON "AdminAuditLog";
DROP FUNCTION "admin_audit_append_only"();
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261226180000_admin_web';
COMMIT;
```

Run it as one transaction. If any line fails, nothing changes. The `DELETE` keeps Prisma's history in step with the database, so the migration runs again with the next release. Do not deploy a build that contains the migration in between, because `migrate deploy` would add it back.

## Local development

See the README in `riyalog-admin`. `ADMIN_DEV_EMAIL` skips Access only when all of this is true: `NODE_ENV` is exactly `development`, the API is not on Vercel, `ADMIN_WEB_ORIGIN` is on localhost, and the request comes straight from this machine without proxy headers. In any other case it is ignored. A proxy that adds no headers at all cannot be recognised, so never put a public address in front of a development API.

## Accounts with access that no record explains

Paid time from before checkouts were recorded exists only as a date on the account. The API cannot tell it from an old manual change, so it refuses to change such an account by hand (409, `unrecorded_access`); Billing health lists it. Look for the payment in PayHere first. If it really was a gift, the owner can record it as one in the database by setting the account's `manualPlanUntil` to the same date as `proUntil`. After that it is an ordinary grant.

## Limits

- Revoking someone in Cloudflare alone stops them at Cloudflare's edge. The API cannot see it, so also remove them from `ADMIN_EMAILS`.
- The database owner can still drop the audit triggers. For stronger proof, export the log regularly to storage the API cannot change.
- The key download limits are also counted per API instance.
- Rate limits are counted per API instance, and all admins share the Worker's address.
- Feature flags are the ones the backend has: vehicle limits and manual grants per plan. Selling, providers and prices are read only, because they come from variables, code and Dodo.
- Dodo and PayHere document no links to single records, so the site opens their dashboard and offers the ID to copy.
- Refunds, payouts and cancelling a customer's subscription are done with the provider.
- The site is in English only.

## Tests

`yarn test:admin` checks the key downloads and the development sign-in without a database. `yarn test:billing` includes `tests/admin-web.test.mjs` (Access tokens, cookies, CSRF, revocation, races, audit) and `tests/admin-migration.test.mjs` (triggers, lock timeout, recovery and the rollback above). They need an empty local database in `BILLING_TEST_DATABASE_URL`; the migration test creates and drops one of its own next to it.
