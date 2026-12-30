#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${QA_DATABASE_URL:?Set QA_DATABASE_URL to a disposable loopback riyalog_test database}"
: "${BILLING_TEST_DATABASE_URL:?Set BILLING_TEST_DATABASE_URL to a disposable loopback database}"
yarn --cwd autocare-fe typecheck
yarn --cwd autocare-fe test:review
yarn --cwd autocare-be typecheck
yarn --cwd autocare-be test:invitations
yarn --cwd autocare-be test:admin
yarn --cwd autocare-be test:feedback
yarn --cwd autocare-be test:billing
npm test --prefix autocare-landing
npm run typecheck --prefix autocare-landing
node --test autocare-landing/tests/clarity.test.mjs
NEXT_PUBLIC_CLARITY_PROJECT_ID=mockstage1 npm run build --prefix autocare-landing
node autocare-landing/tests/clarity-browser.mjs
npm test --prefix qa
npm run browser --prefix qa
