# Getting started and Home trial

A signed-in account without vehicles sees a first-use tutorial on Home. Existing accounts are not interrupted; they can open it from the checklist or from Help. A dashboard checklist reads existing vehicles, service records, fuel logs and reminders. It disappears once all four are present. Tutorial completion is stored per account on the device. Guests do not see these features.

Superseded for new trials by [card-trial.md](card-trial.md). The first version of the Home offer claimed a complimentary trial through `POST /api/billing/trial`. No card or checkout was involved. The API checks the account, active checkout state and server settings under a user row lock, then records `trialClaimedAt`, `trialEndsAt`, `proUntil` and `manualPlanUntil`. The claim can succeed once per account. Accounts with paid or complimentary access, an active or recent pending checkout, or a vehicle limit set by an admin are not offered it: the custom limit would be lost when the trial ends. After expiry, the usual Free vehicle limit applies and extra vehicles remain saved. The trial does not renew or charge.

`GET /api/billing/experience` supplies the app settings and eligibility. The admin API exposes `GET` and `PATCH /api/admin/experience` to authorized admins. The patch requires a reason and is recorded in the audit log. Admins can enable or disable the tutorial, checklist and new trial claims, and set a 1–90 day trial length. The admin panel shows claim and unexpired trial counts. Existing trial end dates do not change when settings change.

Apply migration `20261229120000_onboarding_trial` before releasing the API and client. The API must be deployed before the client, since the client hides these features when it cannot load settings. No production migration or deployment was run during implementation.

At first the checkout stayed closed while a trial was active. That is no longer so.
