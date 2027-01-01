# RiyaLog release workflow

| Branch | Purpose | Web deployment |
| --- | --- | --- |
| `dev` | Day-to-day integration | Type checks on GitHub |
| `staging` | Release candidate and browser QA | [stag.riyalog.com](https://stag.riyalog.com/) |
| `prod` | Approved release | [riyalog.com](https://riyalog.com/) |

Branch from `dev` for feature work. Open PRs into `dev`, then promote with PRs from
`dev` to `staging` and `staging` to `prod`. Update `dev` and `staging` with
any production hotfixes. GitHub Actions runs frontend and backend type checks
on pushes and PRs targeting these branches. A push to `staging` deploys the
staging site. After approval, dispatch **RiyaLog CI and web deploy** on `prod`
to release the production frontend.

## Deployment configuration

Set the `CLOUDFLARE_API_TOKEN` environment secret and `CLOUDFLARE_ACCOUNT_ID`
environment variable in GitHub for `staging` and `prod`. Use a token scoped to
the relevant Cloudflare account. The initial deployment also requires permission
to create the Worker and bind its custom domain. Configure the Firebase and
Google build variables listed in the workflow for production.

`NEXT_PUBLIC_CHECKOUT_ENABLED` is an optional staging GitHub environment variable. Staging uses
checkout only when it equals `1`. The web workflow forces both the landing and Expo checkout flags
off on `prod`, regardless of the production environment variable. Production shows the new prices
as a preview while the billing API release is held. Existing PayHere LKR 990 renewals keep their
cancellation path without being labeled with the new LKR 590 checkout price. Do not enable production checkout until the live payment
setup in [DODO_PAYMENTS.md](DODO_PAYMENTS.md) and a separate billing API release are approved.
Pull requests build the website with the production settings and check the plans and prices.

Staging uses a separate Worker and disallows indexing. Without
`STAGING_API_URL`, the landing site and guest app can be tested, and account
features have no backend. For account testing, set `STAGING_API_URL` to a
separate API with its own database and OAuth configuration. Allow the staging
origin in that backend. Keep payment and email in sandbox or test mode.

The production backend stays on the existing Vercel project. Review backend
changes and migration compatibility before a separate Vercel release. The
frontend workflow does not run database migrations or deploy the backend.
