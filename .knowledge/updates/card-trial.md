# Free trial with a card

The one-time Home trial now starts at Dodo checkout. A card is required, 0 is charged, and the subscription renews as Home monthly when the trial ends. `POST /api/billing/trial` is gone; `POST /api/billing/dodo/checkout` takes `trial: true` for Home monthly. The trial is offered only where Dodo checkout is set up, and in native builds only when they are allowed to sell.

A trial never blocks a paid plan. A renewing trial can move to Home yearly or Home Plus through `POST /api/billing/dodo/change-plan` with a `period`; the full price is due and the trial ends. After cancelling a trial, or during a trial from before cards were needed, the ordinary checkout is open.

`ProCheckout.trialDays` records what was asked for. `ProCheckout.trialEndsAt` is the end that Dodo confirmed, and is cleared by the first charge. Shared rules are in `autocare-be/src/billing/trial.ts`. See docs/DODO_PAYMENTS.md.

Release order: migration `20261230090000_card_trial`, API, then the web app. The plan changes from migration `20261227100000_dodo_plan_changes` must be released with it.
