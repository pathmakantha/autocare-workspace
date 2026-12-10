# UI audit report

## Starting point

### Architecture

- **Frontend (`autocare-fe`).**
  - Expo SDK 51, React Native 0.74 and react-native-web 0.19.
  - Redux Toolkit, React Navigation v6 (native stack plus a bottom-tab navigator), axios.
  - expo-image-picker, react-native-svg.
  - The token is stored with SecureStore/Keychain (from the security branch).
  - Guest mode persists everything to AsyncStorage.
- **Backend (`autocare-be`).**
  - Express, Prisma 5 and PostgreSQL, with zod validation.
  - JWT auth with token versioning ("sign out everywhere"), Google ID-token sign-in, and password reset by emailed 6-digit code.
- **Routes before the redesign.** Splash, Country, Auth, ForgotPassword, VerifyCode, ResetPassword, SetPassword, then tabs (Dashboard, Vehicles, Reminders, Settings) plus AddVehicle, Maintenance, CostAnalytics, DocumentVault, AddDocument, InsuranceCard, FuelPass, EditProfile, Permissions, Subscription, Emergency.
- **API before the redesign.**
  - `/auth/*`
  - `/vehicles` CRUD
  - `/vehicles/:id/maintenance` CRUD
  - `/vehicles/:id/documents` (base64 data URI, MIME allowlist, OCR stub)
- **Data model.** User, Vehicle, MaintenanceRecord, Document.
- **Missing.** No reminders, expenses, service categories, garage, fuel type, receipts or driving licence.

### Problems found

| Area | Finding | Resolution |
|---|---|---|
| Visual system | Colours, sizes and fonts hardcoded per screen. Manrope plus scaled font sizes (`RFValue`, `moderateScale`) made type grow with screen height. | Central tokens, fixed type scale, Inter + Noto Sinhala/Tamil |
| Theme | Dark mode was a boolean with no system option; several screens ignored it | Light/dark/system with semantic roles; legacy screens bridged |
| Layout | Phone layout stretched on desktop; no sidebar or max width | Breakpoint shell: bottom bar, rail, sidebar, `TwoColumn`, max widths |
| i18n | Many hardcoded English strings ("Continue with Google", errors); Sinhala/Tamil only partly covered | All new UI strings in en/si/ta; script-aware line height |
| Features | No reminders model (only vehicle expiry dates), no expenses, no service categories, no receipts | Additive backend models and endpoints; new screens |
| Reminders | Built only from vehicle expiry fields; no mileage triggers | Unified list: expiry dates, service-by-km, custom date/mileage/both reminders |
| Cost analytics | Derived from service cost only | Service records, expenses and the on-device fuel log combined; charts; CSV/PDF export |
| States | Few loading, empty or error states; destructive actions without confirmation in places | Skeletons, empty and error states, toasts, confirm dialogs everywhere |
| Accessibility | Small touch targets, no focus rings on web, charts unlabeled | 44 px targets, keyboard focus ring, labelled controls, chart summaries, reduced motion |
| Uploads | No progress; 10 s timeout could fail large photos | Upload progress, 120 s timeout, client-side type and size checks mirroring the server |
| Performance | Records fetched once per vehicle | Account-wide `/records`, `/reminders`, `/expenses` with fallback |
| Registration | Free text | Validation and normalisation of Sri Lankan formats |

### Security and privacy notes

- The SVG upload type is excluded on the client too, since SVG can carry script.
- CSV export neutralises spreadsheet formulas in user-entered titles. PDF export escapes all HTML.
- Document previews render only raster image data URIs.
- Email change remains server-verified only. The profile screen does not send it.
- No secrets are added to the repository. The frontend `.env` and the backend `.env` stay ignored.

## Verification

All checks were run on 9 December 2026 against a local backend (`localhost:4000`, local PostgreSQL with both migrations applied) and Expo web (`localhost:19006`).

| Check | Result |
|---|---|
| Frontend typecheck (`tsc --noEmit`) | Passes, 0 errors |
| Backend typecheck (`tsc --noEmit`) | Passes, 0 errors |
| Production web build (`expo export -p web`) | Succeeds |
| Lint / unit tests | Not configured in either package (see Remaining issues) |
| Backend endpoints | Exercised with curl: auth, vehicle, record with categories, reminder trigger validation, expense, account-wide lists |
| End to end in browser | Sign in → Home → Vehicles → Vehicle details → Add service (category, cost) → saved with toast; history, next service and expenses updated |
| 375 px | Sign-in, Home, Vehicles, Vehicle details, Add service, Reminders, Expenses, Profile; light and dark; `scrollWidth == clientWidth` (no horizontal overflow) |
| 768 px | Home (light): rail sidebar, floating button, no overflow |
| 1280 px | Home (dark): sidebar, breadcrumbs, two columns; matches `03-dashboard-1280-dark.png` |
| Sinhala | Sign-in at 375 px: wraps cleanly, no clipping |
| Tamil | Home and Expenses at 375 px: no page overflow. Bottom-bar labels truncate with an ellipsis (full name still read out) |

Screenshots are saved in [`verification/`](verification/).

### Follow-up pass (same day)

| Check | Result |
|---|---|
| Typecheck, production web build | Pass |
| Restyled screens at 375 px (Tamil, dark) | Emergency, Permissions, Subscription, Insurance card: no overflow (`scrollWidth` 375) |
| Fuel screen at 1280 px (English, dark) | Layout correct; a fill saved through the dialog and updated last fill and monthly spend |
| Deep links on reload | `/fuel-pass`, `/reminders`, `/emergency`, `/profile/plan`, `/profile/permissions`, `/insurance-card/:id` all reopen on the same screen after the session restores |
| Tamil bottom bar at 375 px | All five labels fit without ellipsis |
| Honesty fixes | Removed the generated "scan at pump" QR code and the Apple/Google Wallet buttons, which did not do what they claimed |

### Differences found against the references and fixed

- The hero badge showed "Due soon" when the reference shows "Active". The hero now shows Active unless something is overdue; due-soon stays on the next-service card. It also used a white pill where the reference has a tinted badge.
- The vehicle-detail layout was reordered to match the reference: title "Vehicle details", hero action "Edit vehicle", mileage chart with first and last labels, history with "Add service record", then the "Vehicle documents" renewals list.
- The hero illustration rendered without colour on screens opened from another screen. SVG gradient ids collided with the hidden screen behind; ids are now unique per instance.
- The focus ring showed after mouse clicks. It now shows only after keyboard use.
- On phones, form fields now sit directly on the page as in the reference, instead of inside a card.

### Remaining issues

1. **Phone/SMS sign-in** from the references is not implemented; it needs a product decision (see the implementation plan).
2. **Production API** lacks the new endpoints until the backend is deployed and migrated. The app shows an unavailable note for reminders and expenses in the meantime.
3. **Plan switching is free.** Subscription changes the plan locally without payment (unchanged from before). Needs billing or a read-only picker.
4. **The official fuel pass QR is not stored.** The imitation QR and pretend wallet buttons were removed instead (see below).
5. ~~Older screens, deep links on reload, Tamil nav labels~~: fixed in the follow-up pass.
6. **No automated UI tests**, and no lint configuration.
7. **Expo version warnings.** Expo warns that react-native 0.74.1 and safe-area-context 4.10.1 are behind the SDK's expected patch versions. This predates the redesign.
