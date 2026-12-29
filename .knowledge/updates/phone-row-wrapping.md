# Phone row wrapping

`ListRow` has a `trailing` slot for a status or amount. It sits beside the title when both fit and drops below it otherwise, so subtitles keep the full row width in Sinhala and Tamil. Reminder, cost, service history, document and profile preference rows use it, as does the next service card through `TitleRow`. Use `right` only for short controls that must stay at the row edge.

`SectionHeader` wraps its action link below a long title. Pass `flush` when the parent already spaces sections with `gap`.

Bottom tab labels stay on one line and shrink in phone builds; on web the longest labels are cut with an ellipsis at 320 px. The floating Add record label is capped at 1.2x and chart month labels at 1.15x, so large system fonts do not overlap. Past-due vehicle renewals read "Expired", not "Expires".

Checked at 320 and 375 px in English, Sinhala and Tamil, and on an iPhone SE simulator with a large system font. Verify from autocare-fe with npm run typecheck, npm run test:review and an Expo web export. No data or API contract changed.
