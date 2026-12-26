# RiyaLog application repository

Read the project README and docs relevant to the change. Check Git status before editing and preserve existing work.

## Packages

- autocare-fe contains the Expo client. Follow its package scripts and test guest and signed-in flows where applicable.
- autocare-be contains the Express API and Prisma schema. Review authorization, validation and migration compatibility for API changes.
- autocare-landing contains the Next.js public site and translations.

## Verification

Run relevant package typechecks and tests. See docs/RELEASE_WORKFLOW.md for release boundaries and SECURITY.md for security controls. Use only disposable local databases for integration tests. Do not deploy, migrate production or push without explicit authorization.

Use RTK for compact command output when available.

## Knowledge updates

For behavior, architecture or operational changes, add a Markdown note in .knowledge/updates and update the relevant knowledge guide in the workspace's knowledge checkout. The push workflow records changes automatically once configured.
