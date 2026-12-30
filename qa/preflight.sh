#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${QA_DATABASE_URL:?Set QA_DATABASE_URL to a disposable loopback riyalog_test database}"
yarn --cwd autocare-fe typecheck
yarn --cwd autocare-fe test:review
yarn --cwd autocare-be typecheck
yarn --cwd autocare-be test:invitations
yarn --cwd autocare-be test:admin
yarn --cwd autocare-be test:feedback
npm run typecheck --prefix autocare-landing
npm test --prefix qa
npm run browser --prefix qa
