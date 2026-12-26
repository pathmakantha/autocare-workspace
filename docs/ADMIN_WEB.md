# Separate admin site (admin.riyalog.com)

The site is in its own repository, `riyalog-admin`. This document covers the API side and the release. The billing rules in [ADMIN_PANEL.md](ADMIN_PANEL.md) apply to both panels. Nothing here deploys or migrates automatically.

## How a request is checked

1. Cloudflare Access signs the admin in, with MFA, and adds a signed token to each request.
2. The site's Worker passes `/api/admin/*` to the API with that token in `X-RiyaLog-Access-Token`.
3. On every request the API checks the token (RS256 signature with Cloudflare's current keys, issuer, audience, expiry), the session cookie, that both belong to the same person, `ADMIN_EMAILS`, suspension and `tokenVersion`.
4. Anything other than `GET` also needs the exact `Origin` and a CSRF token. Changes need `SUPER_ADMIN_EMAILS`.

Sessions are rows in `AdminSession` with only a hash of the token. They last 8 hours at most and end after 30 minutes without activity.

**To remove an admin:** take the email out of the Access policy and out of `ADMIN_EMAILS` (redeploy the API). For an immediate stop, end the session under Settings. Admin accounts cannot be suspended from the panel. Changing the account's password also ends its sessions.

## API variables

| Variable | Value |
| --- | --- |
| `ADMIN_WEB_ORIGIN` | `https://admin.riyalog.com`, no trailing slash |
| `CF_ACCESS_TEAM_DOMAIN` | `<team>.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Application Audience (AUD) tag, 64 characters |
| `ADMIN_REQUIRE_ACCESS` | `true` closes admin endpoints to the app's own sign-in. Set it once the site works |

None of these is a secret. If one of the first three is missing or malformed, nobody can sign in to the site.

**CORS:** leave `CORS_ORIGINS` as it is. The browser calls only `admin.riyalog.com`, so the API does not need to allow that origin, and no website gains the right to read admin answers.

**The panel inside the app** still accepts a normal RiyaLog sign-in, without MFA, until `ADMIN_REQUIRE_ACCESS=true`. That setting also ends the Checkout drop-offs tab, which the site does not have.

## Cloudflare Access

In the Cloudflare dashboard, Zero Trust:

1. **MFA:** turn on independent MFA for the organization and allow an authenticator app and security keys. See [Enforce MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/).
2. **Access controls > Applications > Add > Self-hosted.** Hostname `admin.riyalog.com`, path empty, so that the whole site is covered. Session duration 8 hours or less.
3. **Policy:** action Allow, Include > Emails, with the exact admin addresses. Do not use "Everyone" or an email domain. Do not add Bypass or Service Auth policies.
4. In the application, check that MFA is inherited or customized, not disabled.
5. Copy the AUD tag from the application and the team domain from the settings.
6. Every admin email must match a RiyaLog account. Create the account **before** adding the email to `ADMIN_EMAILS`: the app does not verify addresses at registration.

## Release order

1. Merge the Dodo Payments and admin panel pull requests first; this work is built on them.
2. Back up the database. On staging, then production: `npx prisma migrate deploy` in `autocare-be`. `20261226180000_admin_web` adds the `AdminSession` table and triggers that refuse changes to `AdminAuditLog`. The API version already running keeps working.
3. Set up Cloudflare Access. Opening `https://admin.riyalog.com` must now ask for sign-in and MFA, even for the placeholder page.
4. Set the first three variables on the API and deploy it.
5. In `riyalog-admin`: `npm ci && npm test && npm run deploy`, with Wrangler signed in to the account that owns `riyalog.com`.
6. Check: a private window reaches only the Access page; `curl https://autocare-be.vercel.app/api/admin/users` answers 401; an email outside the policy is refused; sign-in, a search and sign-out work; the audit log shows them.
7. Set `ADMIN_REQUIRE_ACCESS=true` and redeploy the API.

**DNS:** `wrangler.jsonc` declares `admin.riyalog.com` as a Worker custom domain, so Cloudflare manages its record and certificate. Do not add an A or CNAME record by hand. `workers.dev` and preview addresses are off, because Access would not cover them.

## Rollback

- **Site:** `npx wrangler rollback` in `riyalog-admin`. To close it at once, change the Access policy to Block.
- **API:** promote the previous deployment in Vercel. The added table and triggers can stay. Without the new API nobody can sign in to the site; the panel in the app works again.
- **Database:** normally not needed. Removing the table signs everyone out of the site:

```sql
DROP TABLE "AdminSession";
DROP TRIGGER "AdminAuditLog_append_only" ON "AdminAuditLog";
DROP TRIGGER "AdminAuditLog_no_truncate" ON "AdminAuditLog";
DROP FUNCTION "admin_audit_append_only"();
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261226180000_admin_web';
```

Use this only together with the older API. The last line lets the migration run again later.

## Local development

See the README in `riyalog-admin`. `ADMIN_DEV_EMAIL` skips Access on a local machine only.

## Limits

- Revoking someone in Cloudflare alone stops them at Cloudflare's edge. The API cannot see it, so also remove them from `ADMIN_EMAILS`.
- The database owner can still drop the audit triggers. For stronger proof, export the log regularly to storage the API cannot change.
- Rate limits are counted per API instance, and all admins share the Worker's address.
- Feature flags are the ones the backend has: vehicle limits and manual grants per plan. Selling, providers and prices are read only, because they come from variables, code and Dodo.
- Dodo and PayHere document no links to single records, so the site opens their dashboard and offers the ID to copy.
- Refunds, payouts and cancelling a customer's subscription are done with the provider.
- The site is in English only.

## Tests

`yarn test:billing` includes `tests/admin-web.test.mjs` (Access tokens, cookies, CSRF, revocation, audit). Like the other database tests it needs an empty local database in `BILLING_TEST_DATABASE_URL`.
