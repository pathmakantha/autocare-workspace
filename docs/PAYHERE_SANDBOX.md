# RiyaLog prepaid checkout on staging

Open https://stag.riyalog.com/profile/plan with a disposable signed-in account. Guest and native sessions cannot start checkout. Choose a Home or Home Plus month or year. The test transaction list shows the reference and result. Test access expires without automatic renewal. Use another fixture for a different plan while access is active.

## API configuration

Use only the separate riyalog-staging-api Vercel project and vercel.staging.json. Its primary deployment serves the staging hostname. Enable RIYALOG_LITE_STAGE=1 for this deployment. No database migrations are required.

- For a local simulation on staging set RIYALOG_LITE_SIMULATION=1 and leave both sandbox merchant variables unset. The authenticated simulator can grant test access on that staging database only.
- For PayHere Sandbox use the sandbox merchant ID and domain-specific merchant secret for stag.riyalog.com. Set PAYHERE_SANDBOX_MERCHANT_ID and PAYHERE_SANDBOX_MERCHANT_SECRET in the staging API project, disable the simulator and redeploy with RIYALOG_LITE_STAGE=1. Never expose credentials to the web build. The gateway endpoint is fixed to https://sandbox.payhere.lk/pay/checkout.
- Use only synthetic billing details and the test cards in https://support.payhere.lk/sandbox-and-testing. Confirm a test transaction in the sandbox portal and in the RiyaLog order list. The server validates the signed callback at https://riyalog-staging-api.vercel.app/api/billing/lite/notify. A redirect cannot grant access. An abandoned checkout may remain pending for 45 minutes.
- Do not enable the legacy recurring checkout. Changes to prices require new order mode identifiers. Payments arriving after the checkout window require manual review.

See qa/README.md for local and staging tests. Automated tests do not charge a card. Before any live launch, confirm provider eligibility, operator and business contact details, policy dates, refund criteria and processing times. The sandbox implementation has no live payment endpoint.
