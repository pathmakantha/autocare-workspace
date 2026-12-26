# RiyaLog release audit

## Vehicle sharing · 21 December 2026

- [x] **AC-20 · Show shared profiles and enforce recipient access.** Signed-in Free recipients can view shared vehicles outside their own quota. Cards show the owner and effective permission. Tapping opens a profile sheet. Edits require an active Home plan on both sides and an owner grant. Existing grants resume after renewal unless revoked. API tests with fixture data covered three vehicles, expired access, Free and Home edits. Local React component checks covered one and three cards, opening details and edit navigation for Free and Home.
- [x] **AC-21 · Align sharing copy.** Updated the invitation controls, in-app plan features, landing and plans pages, privacy policy and draft terms in English, Sinhala and Tamil. Typechecks and landing lint passed. Terms remain subject to AC-05.

### Staging verification · 21 December 2026

Commit 148140d, [CI run](https://github.com/pathmakantha/autocare-workspace/actions/runs/50774259642). Two staging accounts accepted three shares through the API using manual codes from a protected test deployment. Free edits were denied and received vehicles used zero owned slots. After simulated Home activation, mobile-width Chrome saved Aqua mileage at 12,457 km, confirmed by the owner API. Vezel remained view only. Revoking Alto removed it after refresh and blocked edits. Email delivery, expiry and native devices remain unverified.

### Delivery and expiry checks · 21 December 2026

Staging was rechecked at 10:05 UTC. It still pointed at 148140d with no newer pushes or workflow runs, so the deployment and baseline E2E were not repeated. A fresh clone of that commit ran against a disposable local PostgreSQL database and a loopback SMTP sink. Plan and invitation expiry dates were set directly on fixture rows. 21 of 21 checks passed. No staging, production, payment or real mailbox was used, and the fixture accounts were deleted afterward.

| Check | Result |
| --- | --- |
| Real email delivery to an inbox | **Not run.** No test mailbox has been approved. The staging API's mail configuration is also unknown. |
| Mail sent through the configured transport | **Pass, local sink only.** Invite returned delivered without a code. One message reached the recipient with the code and 7-day note. Re-inviting an accepted recipient sent nothing. With SMTP unreachable the API returned a manual code. |
| Invitation expiry | **Pass.** Expiry was stored 7 days ahead. Expired codes, a different signed-in email and reused codes were rejected. |
| Owner Home expiry | **Pass.** New invites and acceptance were refused. The vehicle disappeared for the recipient, edits and the owner's shared badge stopped and the grant was kept. Renewal restored view and edit. |
| Recipient Home expiry | **Pass.** Free and expired recipients kept view only, and edits were refused without changing mileage. Renewal restored edit without a new invitation. |
| Native device smoke | **Not run.** No authorized test device or native build is available. |

### Invite-link follow-up

| Check | Result |
| --- | --- |
| Environment-specific invitation URL | **Pass.** Automated tests cover the staging host, an explicit web origin and the public default in both email formats. The fix is submitted to dev for review and awaits deployment. |
| Real email delivery | **Not run.** Waiting for Pathma to approve a test mailbox. |
| Native device smoke | **Not run.** Waiting for an authorized device and test accounts. |

The disposable PostgreSQL database was retained.
