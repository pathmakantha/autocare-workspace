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

`NEXT_PUBLIC_CHECKOUT_ENABLED` is an optional variable on each GitHub environment. Set it to `1` only
after the live payment setup in [DODO_PAYMENTS.md](DODO_PAYMENTS.md) is finished; otherwise the website
shows the prices as "Upcoming pricing". Pull requests build the website with the production settings
and check the plans and prices.

Staging uses a separate Worker, disallows indexing and is open only to the two
owners, through Cloudflare Access. The web app calls `https://stag.riyalog.com/api`,
and the Worker passes that on to the separate staging API, which checks the Access
token itself. Leave `STAGING_API_URL` unset: the staging build stops if it names any
other address. Settings, release order and checks are in
[STAGING_ACCESS.md](STAGING_ACCESS.md). Keep payment and email in sandbox or test mode.

The production backend stays on the existing Vercel project. Review backend
changes and migration compatibility before a separate Vercel release. The
frontend workflow does not run database migrations or deploy the backend.
