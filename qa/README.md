# RiyaLog regression checks

Use Node 22, Chrome and PostgreSQL 16. From the repository root install both app packages with Yarn and the QA package with npm.

```sh
yarn --cwd autocare-fe install --frozen-lockfile
yarn --cwd autocare-be install --frozen-lockfile
npm ci --prefix qa
npm test --prefix qa
```

The browser suite starts its own API and Expo servers on ports 19644 and 19645. Use a fresh local database called riyalog_test. The suite applies the checked-in migrations, creates test accounts and vehicles, and deletes the accounts in finally blocks. It simulates Home and Home Plus entitlements only on this database. Use a clean shell without real service configuration.

```sh
createdb -h 127.0.0.1 riyalog_test
QA_CHROME=chrome QA_DATABASE_URL="postgresql://$USER@127.0.0.1:5432/riyalog_test" npm run browser --prefix qa
```

CI runs both commands on pull requests and before web deployment. Failed browser screenshots are available in the browser-failures artifact for seven days. To rerun one scenario, append `-- --grep 'guest wallet'` to the browser command.

## Deployed staging

First run `node qa/staging-access.mjs`. It needs no sign-in and checks that anonymous visitors
reach only the Cloudflare Access page and that the API refuses direct requests.

The other checks need one of the two owners. Sign in once, with the second factor, and close the window:

```sh
npx --prefix qa playwright open --channel=chrome --save-storage="$HOME/riyalog-staging-state.json" https://stag.riyalog.com
export RIYALOG_STAGING_STATE="$HOME/riyalog-staging-state.json"
```

That file opens staging for up to 8 hours. Keep it out of the repository, do not share it, and delete it afterwards.

Run manually after a successful staging deployment. This uses stag.riyalog.com and the staging API, creates five disposable accounts, and deletes them afterward. Registration is rate limited, so avoid repeated full runs in a short window. For a read-only Guest check use the second command.

```sh
npm run staging --prefix qa
RIYALOG_STAGING=1 QA_CHROME=chrome npm run browser --prefix qa -- --grep 'guest|translations'
```

The payment test intercepts the sandbox form locally and verifies signed notifications using disposable keys. To run the simulator instead set QA_SIMULATE=1 and pass -- --grep prepaid to the browser command. On deployed staging the test never submits a form to PayHere. It exercises the simulator when enabled.

The suite has no production target. It does not exercise checkout, external OAuth, email delivery, or native builds.

## Before promotion

After installing dependencies, set QA_DATABASE_URL to the disposable local
riyalog_test database and BILLING_TEST_DATABASE_URL to a disposable local
database. Run `./qa/preflight.sh`. Set QA_CHROME=chrome to use installed Chrome.
CI runs this same script for pull requests into dev, staging and prod and before
web deployment. The browser suite starts a loopback API with test only proxy
handling so isolated accounts do not exhaust the registration limit. Production
rate limits remain active.
