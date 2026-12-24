# RiyaLog · Add a record from a photo

**Product and implementation plan · 22 Dec 2026**

Phase 1 is implemented in the workspace. See [build, release and test notes](../PHOTO_SCAN.md) for the chosen local OCR architecture, current coverage and rollout steps. The design below includes future work and alternatives.

From **Add record**, a driver takes or picks one photo, checks what RiyaLog found, edits anything and confirms once. The app identifies the record type first. A clear photo should need no typing and no category picker. Reading a photo creates a temporary draft. Only the final action can change a vehicle, create a record or keep the photo.

## The experience

1. **Add record.** Put **Scan a photo** first in the existing sheet, with two direct actions, **Take photo** and **Choose photo**. Hint “Meter, service bill or licence”. Keep all five manual rows in their current order and within easy reach. Home quick action, floating button and sidebar open the same sheet. Carry the vehicle currently shown on Home or Vehicle detail. If there are no vehicles, keep the existing Add vehicle action.
2. **Capture.** Ask for permission only after the relevant tap. Guide “Park first. Fit the whole display or one document in the frame.” Offer flash where available. On desktop, lead with file selection. A good image goes straight to analysis. For blur, glare, cut-off text or multiple documents, offer crop, rotate, retake or choose another. Never force a crop on every scan.
3. **Read.** Show the thumbnail and “Reading photo…” with Cancel. No fake percentage. If processing takes more than a few seconds, offer manual entry using the same image. Ignore late results after cancellation, retake, sign-out or account change.
4. **Review.** Open the matching editable form directly. Keep the vehicle name and plate visible, then the detected type with **Change**, a tappable image and the relevant fields. Selecting a field zooms in on the source line when available. Put unresolved items first. Use **Check this** with the reason and choices, never a bare confidence percentage. A field edit immediately updates the summary. Preserve corrections across navigation. Replacing a photo or changing type must explain any incompatible edits that will be cleared.
5. **Confirm once.** Pin a short summary and a specific action to the bottom. For a meter reading, the summary might say “WP CAB-1234 · 84,150 → 84,512 km (+362 km)” above **Confirm mileage**. For a bill, “Add oil change · LKR 18,500 · Mileage unchanged” above **Save service**. An ordinary review needs no second dialog. Block unresolved required values, vehicle conflicts and empty changes, with a visible reason. Keyboard Done never saves. Cancel discards the draft, asking only if the user made edits.
6. **Result.** Name the vehicle and changes, then offer **View record** or **View vehicle** and **Scan another**. Recalculate the same costs, forecasts, status and reminders as manual entry. Surface save failures inline with edits intact. Never display success while the write is unconfirmed.

### A service bill can do more than one thing

Example for WP CAB-1234 with 84,150 km on file. These are illustrative values.

| Photo line | Editable review | Effect at confirmation |
| --- | --- | --- |
| Oil + filter, 18 Dec 2026 | Oil change · 18 Dec 2026 | Create one service |
| ODO 84,512 km | Mileage at service · 84,512 km | Part of that service |
| Subtotal 17,500 / Total 18,500 | LKR 18,500 | Count once in spending |
| Next service 89,512 km | Show separately as printed guidance | Never use as current mileage |
| Optional actions | ☐ Update current mileage from 84,150 to 84,512 km · ☐ Attach receipt | Apply only checked actions |

The user can save this historical bill without changing the car's current reading. If the receipt is attached, link it to the new service. Do not add a separate expense. Explain that the app’s service estimate recalculates from service history. A printed next-service target is distinct from the app’s current 5,000 km forecast. Defer importing that target until both can be reconciled without duplicate alerts.

## Recognition and write rules

| Photo | Look for | What may be saved |
| --- | --- | --- |
| Dashboard or meter | ODO / total, distance and unit, digital or rolling digits | Current vehicle mileage in whole km. No new history model or photo by default. |
| Service bill or job card | Completed work, date, odometer, categories, garage, total, currency, plate | New maintenance record, optional mileage increase and receipt. A quote or appointment needs explicit confirmation that work was completed. |
| Revenue licence | Vehicle registration and validity end, issuer, reference | Vehicle `licenseExpiry`. Optional `LICENSE` copy in Documents. |
| Driving licence | Licence title and expiry, without importing identity details | Clearly label as personal. Offer `DRIVING_LICENCE` in the selected vehicle's Documents with explicit consent. Never change revenue licence expiry. Offer a separate optional date reminder labelled with its vehicle association. |
| Insurance or emission certificate | Document title, plate, valid-until date, issuer, reference | Reuse the renewal flow for `insuranceExpiry` or `emissionTestExpiry` once tested. |
| Unclear or unsupported | No reliable match, mixed items or unrelated image | Ask “What’s in this photo?” with likely types, manual entry and retake. Reuse the image. Do not default to insurance. |

**Vehicle choice.** Use [normaliseRegistration](../../autocare-fe/src/utils/vehicle.ts) for Sri Lankan plates. A single exact match can prefill an eligible vehicle. If it conflicts with the current selection, show both plates and require a choice or correction. Never silently switch. Without a plate, use explicit screen context or the only eligible vehicle. Otherwise ask once on review, with the primary vehicle first. Fuzzy matches are suggestions only. Never create a vehicle or change its registration from a scan. Re-run checks, duplicate search and optional toggles after a vehicle change.

**Numbers.** Exclude TRIP A/B, range, speed, time, fuel economy and next-service figures. When two readings compete, show labelled crops for selection. Do not strip punctuation blindly from decimals. Ask for a whole-km value when ambiguous. If miles are explicit, show original and proposed km conversion and require approval. Block a lower live odometer, treat equal as unchanged, and require a recheck for an unusual jump. Allow a lower historical service reading. Enforce 0–10,000,000 km and 0–100,000,000 cost as in the current forms. Use the account currency, flag mismatches and never silently convert money.

**Bills.** Match the existing service category list, allow multiple choices, reject a future service date and distinguish payment, tax, balance and grand total. Require date, service mileage, category and a reviewed amount. A missing cost needs an explicit choice to record zero. Never silently substitute today, the current meter or zero. Offer **Keep receipt only** when key details are missing. Check same vehicle, date, mileage and amount for likely duplicates. Offer to view the existing service or explicitly save a different one.

**Dates.** Separate issue, start and expiry using nearby labels and layout. For “03/04/2027” without decisive context, let the user choose **3 Apr** or **4 Mar**, or edit. Validate calendar dates, store date-only YYYY-MM-DD and display localised month names. Show current → proposed expiry. For an expired or older copy, default to archive only with an explicit override to replace the current date. An identical date needs no vehicle write. Keep **Update expiry** and **Keep photo in Documents** independent. Existing vehicle renewal logic supplies reminders, so no duplicate custom reminder.

## Build it into the existing app

| Area | Change |
| --- | --- |
| [AppShell](../../autocare-fe/src/components/shell/AppShell.tsx), [AddRecordSheet](../../autocare-fe/src/components/shell/AddRecordSheet.tsx), [Home](../../autocare-fe/src/screens/HomeScreen.tsx) | Share one opener accepting the active vehicle ID. Home currently shortcuts to ServiceForm and its selected vehicle lives in local state. Pass that selection to the floating action too. |
| [UploadField](../../autocare-fe/src/components/ui/UploadField.tsx) and navigation | Extend the library-only helper with camera capture and web file fallback. Reuse Expo packages already installed. Register scan review as a form route so the floating button stays hidden. Pass a short-lived draft ID, never image bytes in navigation. |
| [MileageSheet](../../autocare-fe/src/components/shell/MileageSheet.tsx), [ServiceForm](../../autocare-fe/src/screens/ServiceFormScreen.tsx), [AddDocument](../../autocare-fe/src/screens/AddDocumentScreen.tsx) | Share fields and validation with a scan review controller. Avoid manual defaults on this path. The current service save silently advances a higher mileage and ignores update failure. Bypass that behaviour for scans. Keep manual entry available unchanged. |
| [OCR hook](../../autocare-be/src/utils/ocr.ts), [document controller](../../autocare-be/src/controllers/document.controller.ts) | The hook returns an empty result and runs during upload. A document with an expiry can already change a vehicle. Separate analysis from saving. Never re-extract during confirmation or refill a value the user cleared. |
| [Data actions](../../autocare-fe/src/data/useDataActions.ts), [costs](../../autocare-fe/src/domain/costs.ts), [renewals](../../autocare-fe/src/domain/renewals.ts) | Add a scan-specific commit action. Apply the returned vehicle, service, document and reminder together. Avoid writing a full stale vehicle. Guest document upload currently only adds the document locally, so mirror approved expiry changes explicitly. |

### Draft and confirmation contract

- **Analyse.** A common adapter returns a typed draft with proposed kind, alternatives, plate candidate, field values, units, source rectangles, ambiguity reasons and missing fields. Prefer a local engine where measured quality permits. Classify using text and layout, then use type-specific parsers. Benchmark a vision model for difficult displays and mixed-language bills. Treat printed content as data only. Validate the schema, reject unsupported fields and leave weak results blank or flagged. No provider gets write access.
- **Remote option.** If needed for signed-in users, propose authenticated `POST /api/scans/analyze`. Disclose where the photo goes and obtain consent before transfer. Return suggestions only. Never create a document as staging. Rotate, strip location metadata and downsize without erasing small digits. Restrict to decodable images, enforce byte and pixel limits, timeouts and per-account quotas. Scope the body parser in [app.ts](../../autocare-be/src/app.ts) like [document uploads](../../autocare-be/src/routes/document.routes.ts). Verify deployed request limits including encoding overhead. Keep the ordinary 100 KB parser unchanged.
- **Confirm.** Propose `POST /api/vehicles/:vehicleId/scan-confirmations` with a unique request ID, reviewed kind and fields, expected prior values, explicit effects and optional photo only when requested. Accept only the permitted fields for that kind. Recheck access, unlocked status, dates, mileage and ownership per effect. Vehicle edit permission alone does not grant service or document creation. Reuse business rules inside one database transaction for selected writes. Link the receipt to its new record. Allow archive-only without implicit expiry sync. Return the committed entities. A conflict shows refreshed values and requires review again.
- **Recover.** Disable double submission. Persist a unique per-account operation ID and result references in the same transaction. Repeat requests with the same payload return the original result. Reject reuse with a changed payload. After a timeout resolve the original request before offering a new save. A definite attachment failure rolls the operation back and offers retry or a newly confirmed save without it.
- **Guest and offline.** Local recognition and manual entry work without a cloud call where the engine is available. If unavailable, keep the image beside the manual form and explain why. Guests stay on-device. Apply all approved guest changes in one store action, verify persistence and support retry without duplicates. Signed-in offline drafts stay in memory with a retry action. Never silently queue photo uploads.
- **Privacy.** Default photo retention off. Keep temporary images and extracted text out of persisted state, logs, analytics and crash reports. Release app-owned temporary files on cancel, success, sign-out or expiry. Leave gallery originals alone. Before enabling remote processing, verify provider retention, deletion and training terms, update consent and privacy copy, and test cleanup on failure. Do not send personal licence images to a remote provider by default.

## Delivery and release checks

1. **Prototype and benchmark.** Test a clear meter, old service bill and two-date licence with drivers. Compare manual entry with the same tasks using scans. Use consented, redacted or synthetic Sri Lankan samples across Sinhala, Tamil, English, mixed scripts, dim displays, glare and faded receipts. Separate test examples from tuning examples. Measure type accuracy, exact digits, expiry and totals, wrong suggestions marked clear, correction rate, latency and cost per completed scan. Select the engine per platform after measurement.
2. **First release behind a flag.** Ship one photo at a time, meter, service bill and revenue licence together. Include personal licence detection and safe document review, optional attachments, manual fallback, and all three UI languages. Use [design tokens and accessibility rules](DESIGN_SYSTEM.md). Test 375 px, desktop, large type, screen readers, keyboard, dark mode, Android, iOS and web. Keep language support for recognition separate from translated interface coverage.
3. **Extend after validation.** Enable insurance and emission with their own test sets, then consider standalone expense and fuel receipts, multi-page imports and printed next-service reminders. Keep a per-type off switch and manual entry if quality regresses.

**Proposed pilot targets, not measured results.** Aim for a median under five seconds from choosing a clear photo to editable review and at least 30% faster completion than manual entry. Target at least 99% exact match among unflagged critical values per type. Report sample counts, coverage and abstentions alongside accuracy. Investigate every confidently wrong critical value before expanding rollout.

| Release test | Required outcome |
| --- | --- |
| Cancel, back, denied permission, no readable text, conflicting photo types, late response | No record, photo retention or reminder change. Retake and manual entry remain reachable. |
| Clear ODO plus TRIP, decimal trip, miles, lower reading, duplicate reading | Only a reviewed, valid increase changes current km. |
| Historical receipt, higher mileage opt-out, corrected total, repeated tap and lost response | One service, one cost, no unapproved mileage change, at most one linked receipt. |
| Two dates, personal licence, archive only, date only and corrected expiry | Only the selected destination changes. Verify Home, Vehicle, Documents and Reminders immediately and after restart. |
| Wrong plate, stale reading, locked vehicle, revoked access or failed attachment | No silent reassignment, overwrite or partial success. Preserve edits for recovery where authorised. |
| Guest storage full, offline, declined cloud processing and sign-out | No unauthorised transfer, false success or draft appearing under another account. |
