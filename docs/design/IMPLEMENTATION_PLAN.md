# Implementation plan

The work was done in phases on branch `claude/project-thread-f63l7r`, which was cut from `security/harden-auth-and-api` (PR #3) so the redesign builds on the hardened auth and API. Every phase is complete unless marked otherwise.

## Phase 0: audit (done)

Read the whole frontend and backend before changing anything. Findings are in [UI_AUDIT_REPORT.md](UI_AUDIT_REPORT.md). The key constraints were:

- **No breaking backend changes.** Only additive schema and endpoints.
- **Guest mode stays.** It works fully offline from device storage.
- **Existing flows keep working.** These are email/password, Google sign-in, password reset by emailed code, the fuel pass, the insurance card, emergency contacts, permissions and plans.

## Phase 1: backend additions (done; commits `9daafb9`, `7c611ee`)

All changes are additive. Older app builds keep working, since zod strips fields they don't know.

- **Vehicles.** `Vehicle.fuelType`.
- **Service records.** `MaintenanceRecord.garageName` and `categories[]` (OIL_CHANGE, TYRES, BRAKES, BATTERY, FULL_SERVICE, REPAIR, AC, WASH, OTHER).
- **Reminders.** New `Reminder` model: date, mileage or both triggers; notify days/km before; completion.
- **Expenses.** New `Expense` model: fuel, insurance, licence, repair, parking, wash, other.
- **Documents.** Two new types, `DRIVING_LICENCE` and `RECEIPT`, plus an optional `recordId` that links a receipt to a service record.
- **Endpoints.**
  - Nested CRUD at `/vehicles/:id/reminders` and `/vehicles/:id/expenses`.
  - Account-wide `GET /reminders`, `/expenses` and `/records`, so the app loads in one request instead of one per vehicle.
- **Migrations.** Two migrations, both additive: `20261209120000_add_reminders_expenses_service_details` and `20261209121000_add_document_record_link`.

## Phase 2: foundation (done)

- **Tokens and theming.**
  - `design/tokens.ts`: colours, light and dark palettes, spacing, radius, sizes, type scale, elevation, motion, breakpoints.
  - `design/typography.ts`: script-aware font families.
  - Theme mode light/dark/system in settings, migrated from the old boolean.
  - `utils/theme.ts` rewritten as a bridge, so the screens kept from before the redesign pick up the new palette.
- **Strings.** `i18n/ui.ts` holds all new strings in English, Sinhala and Tamil.
- **Formatting.**
  - `utils/format.ts`: LKR, km, localised dates.
  - `utils/vehicle.ts`: categories, fuel, Sri Lankan registration formats.
- **State.**
  - Redux slices for reminders and expenses.
  - Account-wide fetches with fallback to per-vehicle requests on a 404 (older server).
  - Load status that distinguishes `unavailable` from `failed`.

## Phase 3: components and shell (done)

- **Primitives.** The component library listed in [UI_COMPONENTS.md](UI_COMPONENTS.md).
- **Shell.**
  - `AppShell` with the bottom bar and floating button on mobile, the rail on tablet and the sidebar on desktop.
  - `TopBar` with breadcrumbs, a reminder bell and the avatar.
- **Navigation.**
  - One native stack with web URLs (linking config).
  - Route tracking for the active nav item.
  - The same auth gating as before.

## Phase 4: screens (done)

| Screen | Status |
|---|---|
| Splash, sign-in / create account, Google, guest | Redesigned. Guest restore includes reminders and expenses. |
| Code entry (password reset) | Redesigned in the OTP design. |
| Forgot / reset / set password, edit profile | Redesigned. |
| Home | Hero, next service, quick actions, upcoming renewals, recent expenses. |
| My Vehicles, Vehicle details, add/edit vehicle | New. Includes mileage chart, service history, documents, renewals, quick mileage update and confirmed delete. |
| Add/edit service | Multi-category chips, garage, cost, notes, receipt upload with progress. |
| Reminders, create reminder | Upcoming, later and completed; mark done; delete. Date, mileage or both. |
| Expenses & reports, add expense | Month navigation, comparison with last month, 6-month bars, category donut, vehicle filter, CSV and PDF export (web). |
| Documents wallet, upload document | Expiry badges, previews, filter by vehicle, delete. |
| Profile & settings | Language, notifications, theme, country and units, documents, fuel pass, emergency, privacy, plan, sign-out options, guest reset. |
| Country, Fuel log, Insurance card, Emergency, Permissions, Subscription | Redesigned with the shared components (phase 6). |

Removed as replaced: Dashboard, VehicleList, MaintenanceHistory, DocumentVault, Settings, AddVehicle, CostAnalytics, MainTabNavigator, VehicleCard, TabIcons.

## Phase 5: verification (done)

See [UI_AUDIT_REPORT.md § Verification](UI_AUDIT_REPORT.md#verification).

## Phase 6: follow-up (done)

- Country, Emergency, Permissions, Subscription, Insurance card and Fuel screens rebuilt with the shared components. `CustomButton`, `CustomInput`, `QrCode` and `qrCells` were removed as unused.
- **Fuel pass honesty.** The old screen drew a QR code generated from the plate number and labelled it "scan at pump", and its "Add to Apple/Google Wallet" buttons only flipped a local flag. Neither was real, so both are gone. The screen is now a fuel log with the Sri Lankan quota, indicative prices and a note that the official QR comes from the government app.
- **Deep links on reload.** `AppNavigator` remembers the URL the page opened at and replays it (with Home underneath) once the signed-in screens mount. It retries briefly because the navigator can drop a reset while it is still settling newly mounted screens. A link opened while signed out is replayed after sign-in.
- **Tamil bottom bar.** Short bottom-bar labels (`nav*Short`) so Tamil fits at 375 px; the sidebar keeps the full labels.
- Vehicle illustration clamps negative widths before layout, and no longer leaks native accessibility props onto the web DOM.

## Remaining work and decisions needed

1. **Phone number and SMS code sign-in.** The references show phone login. The backend authenticates by email today. Adding phone auth needs three things: an SMS provider (for example Firebase Phone Auth), an email-optional `User`, and a different recovery flow. The sign-in screen keeps email/password and Google, and the OTP design is used for the emailed reset code. This needs a product decision.
2. **Deploy the backend and run the two migrations on production.** Until then, the production app shows "unavailable" for reminders and expenses, and loads records per vehicle. This is a production change for the owner to approve.
3. **Plans.** The Subscription screen switches plan locally with no payment, as it did before the redesign. That lifts the vehicle limit without paying. It needs a billing provider, or the plan picker should become read-only until one exists. This is a product decision.
4. **Vehicle photos.** The design hints at vehicle photos, but the API has no photo field. The app uses the SVG illustrations instead of a fake upload.
5. **Official fuel pass QR.** Storing the real QR would need a photo or import of the government-issued code. Not built.
6. **Tests and lint.** Neither package has a test runner or linter configured. Adding Jest with React Native Testing Library and ESLint is recommended, starting with `utils/vehicle`, `utils/format` and `domain/*`.
