# Rate RiyaLog and Send feedback

Profile > More has two new rows for guests and signed-in users. The Rate RiyaLog row is hidden on web, because no phone app has been released yet (2026-12-29); it shows in iOS and Android builds.

**Rate RiyaLog** opens the native review flow through `expo-store-review`. When that flow is missing, it opens the store page set in `autocare-fe/app.json`. When neither exists, a sheet offers private feedback instead. The stores limit the native window and do not report whether it appeared, so the app says so.

**Send feedback** (`/profile/feedback`) takes a 1–5 star rating and an optional note, and posts to `POST /api/feedback`. Signed-in feedback is linked to the account and deleted with it. Guest requests carry no session token. Rows live in `AppFeedback`. Admins read them in the Feedback tab of the admin panel (`GET /api/admin/feedback`), which shows the account for signed-in feedback and only "Guest" for the rest. No email is sent, to save cost. A retry reuses its request ID, so it is stored once.

**Home prompt**: an inline card, never a pop-up. It needs 3 new vehicles or service records (edits do not count), waits 90 days between appearances, appears at most 3 times, and stops for good once used. The history is kept per device under `autocare:reviewPrompt`. The rules are in `autocare-fe/src/review/promptPolicy.ts`.

The store option never depends on the rating given.

## Rollout

1. Apply migration `20261229150000_app_feedback` and deploy the API before releasing the client. Until then the form shows an error and keeps what was typed.
2. The native review needs a new native build, because `expo-store-review` contains native code.
3. After the store listings exist, set `ios.bundleIdentifier`, `android.package`, `ios.appStoreUrl` and `android.playStoreUrl` in `app.json`. None is set yet, and no URL was assumed.
4. Publish the updated privacy policy (`autocare-landing/src/i18n/privacy.ts`) with the feature.

Verify with `npm run test:feedback` in `autocare-be`, and `npm run typecheck` and `npm run test:review` in `autocare-fe`.
