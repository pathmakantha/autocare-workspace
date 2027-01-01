#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${QA_DATABASE_URL:?Set QA_DATABASE_URL to a disposable loopback riyalog_test database}"
: "${BILLING_TEST_DATABASE_URL:?Set BILLING_TEST_DATABASE_URL to a disposable loopback database}"
yarn --cwd autocare-fe typecheck
yarn --cwd autocare-fe test:pricing
yarn --cwd autocare-fe test:review
yarn --cwd autocare-fe test:scan
yarn --cwd autocare-be typecheck
yarn --cwd autocare-be test:invitations
yarn --cwd autocare-be test:admin
yarn --cwd autocare-be test:feedback
yarn --cwd autocare-be test:billing
# Photo scan saves reviewed values to a migrated database and removes its account afterwards.
(
  export DATABASE_URL="$QA_DATABASE_URL" DATABASE_URL_UNPOOLED="$QA_DATABASE_URL" SCAN_TEST_DATABASE_URL="$QA_DATABASE_URL"
  cd autocare-be
  node_modules/.bin/prisma migrate deploy
  yarn test:scan
)
npm test --prefix autocare-landing
npm run typecheck --prefix autocare-landing
node --test autocare-landing/tests/clarity.test.mjs
NEXT_PUBLIC_CLARITY_PROJECT_ID=mockstage1 npm run build --prefix autocare-landing
node autocare-landing/tests/clarity-browser.mjs
# The billing tests ran above, one file at a time. Here the files run side by side, so they get no database to share.
env -u BILLING_TEST_DATABASE_URL npm test --prefix qa
npm run browser --prefix qa
