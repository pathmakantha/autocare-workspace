# UI components

All components are typed React Native components under `autocare-fe/src/components/`. They read colours from `useTheme()` and strings from `useUi()`, so none of them hardcode colours or copy.

## Primitives (`components/ui`)

**Text, buttons and containers**

| Component | Purpose | Key props |
|---|---|---|
| `AppText` | All text. Applies the type scale, script-aware font and line height, and a cap on text scaling. | `variant`, `color` (role or hex), `weight`, `align`, `tabular` |
| `Button` | Primary, secondary, ghost, danger and dangerGhost actions, at 48 or 52 px. | `label`, `variant`, `size`, `icon`, `loading`, `fullWidth`, `disabled` |
| `IconButton` | 44 px icon-only button. It always needs an accessible `label`. | `icon`, `label`, `tone` (`default`, `onHero`, `danger`) |
| `LinkButton` | Inline text action. | `label`, `onPress` |
| `Card` | Surface with radius 16 and elevation 1. With `onPress` it becomes a button with hover and press states. | `padding`, `onPress`, `flat`, `accessibilityLabel` |
| `FormCard` | Form wrapper: plain on phones (full-screen form), a card on wider screens. | children |
| `HeroSurface` | The navy diagonal-gradient panel. | children, `style` |

**Status and lists**

| Component | Purpose | Key props |
|---|---|---|
| `Badge` | Status pill. | `label`, `tone` (`success`, `warning`, `danger`, `info`, `neutral`) |
| `IconTile` | 44 px icon in a soft square. | `icon`, `tone`, `large` |
| `ListRow`, `ListGroup` | Rows with icon, title, subtitle and a right slot. The group adds dividers. | `icon`, `title`, `subtitle`, `right`, `chevron`, `onPress` |
| `SectionHeader` | Section title with an optional "View all" action. | `title`, `actionLabel`, `onAction` |
| `ProgressBar` | Accessible progress (`progressbar` role). | `value` 0–100, `color`, `label` |

**Fields and controls**

| Component | Purpose | Key props |
|---|---|---|
| `SegmentedControl` | Tabs such as Upcoming/Completed or Date/Mileage/Both (`tablist` role). | `segments`, `value`, `onChange` |
| `ChipGroup` | Single or multi select chips (checkbox or radio roles). | `options`, `selected`, `onChange`, `multiple` |
| `TextField`, `FieldShell` | Labelled input with hint, error (announced), optional tag, prefix and suffix. 16 px text. | `label`, `error`, `hint`, `optionalLabel`, `prefix`, `suffix` |
| `DateField` | `<input type=date>` on web; a validated `YYYY-MM-DD` field on native. | `label`, `value`, `onChange`, `min`, `max` |
| `SelectField`, `OptionSheet` | Opens a bottom sheet (mobile) or dialog (desktop) of options. | `label`, `value`, `options`, `onChange` |
| `OtpInput` | Six visual boxes over one real input, so paste, SMS autofill and screen readers all work. | `value`, `onChange`, `label`, `error` |
| `UploadField`, `pickImage()` | Image picker with an allowlist (JPEG, PNG, WebP, HEIC; no SVG), an 8 MB cap, preview, remove and progress. | `file`, `onPick`, `onRemove`, `progress`, `error` |

**Overlays, feedback and charts**

| Component | Purpose | Key props |
|---|---|---|
| `Sheet` | Bottom sheet on phones, centred dialog on tablet and desktop. Respects reduced motion; Escape and overlay close it. | `visible`, `onClose`, `title`, `footer` |
| `Skeleton`, `ListSkeleton` | Loading placeholders. | `height`, `rounded` |
| `EmptyState`, `ErrorState` | Empty list with one action; error with retry; `unavailable` variant for older servers. | `icon`, `title`, `body`, `actionLabel` |
| `ToastProvider`, `useToast()` | Success and error toasts, announced politely. | `toast(message, kind)` |
| `ConfirmProvider`, `useConfirm()` | Promise-based confirmation for destructive actions. | `await confirm({ title, body, destructive })` |
| `AreaChart`, `BarChart`, `DonutChart` | SVG charts. Each needs a text `accessibilityLabel` summarising the data. | `values` / `data` / `segments` |

`interaction.ts` holds the shared `focusRing()` (keyboard-only, like `:focus-visible`) and `webCursor()`. `design/svgId.ts` provides `useSvgId()` for unique gradient ids.

## Shell (`components/shell`)

| Component | Purpose |
|---|---|
| `AppShell` | Chooses the bottom bar (mobile) or sidebar (tablet and desktop). Shows the floating "Add record" button outside forms and hosts the add-record and mileage sheets. |
| `TopBar` | Phones: brand or back arrow. Wider screens: breadcrumbs. Bell with an urgent-count dot (opens Reminders); avatar (opens Profile). |
| `BottomBar`, `Sidebar` | Navigation from `navItems.ts`. Documents is sidebar-only; on phones it is reached from Home and Profile. |
| `Screen`, `TwoColumn` | Page scaffold: safe area, scroll, max width, title, subtitle, actions, pull to refresh, footer. `TwoColumn` is the desktop main and aside layout. |
| `AddRecordSheet` | Service, expense, mileage, reminder and document entry points. |
| `MileageSheet` | Quick odometer update. The new reading must not be lower than the current one. |
| `AuthLayout` | Single-column layout for the password-reset and set-password screens. |
| `BrandMark` | Logo tile and wordmark. |

## Vehicle components (`components/vehicle`)

| Component | Purpose |
|---|---|
| `VehicleHeroCard` | Navy hero with name, plate, status badge, illustration, mileage and one action. |
| `VehicleIllustration` | Original SVG car, van, motorcycle and three-wheeler. |
| `NextServiceCard` | Remaining km to the next service, progress, last and due readings. |
| `ReminderRow`, `CostRow` | List rows for renewals and reminders, and for expense entries. |

## Data hooks (`src/data`)

| Hook | Purpose |
|---|---|
| `useAccountData` / `useRefreshAccount` | Loads vehicles, then records, reminders, expenses and documents, once per signed-in user. |
| `useDataActions` | One API for saves and deletes that works the same in guest mode (device storage) and signed-in mode (API). Cascades vehicle deletion to local slices. |
| `useSessionActions` | Sign out, sign out everywhere, leave guest mode, reset guest data. |
| `enterGuestMode` | Restores saved guest data, including reminders and expenses. |

## Domain helpers (`src/domain`)

| Module | Contents |
|---|---|
| `renewals.ts` | `serviceStatus`, `buildReminderItems` (merges vehicle expiry dates, service-by-km and custom reminders), `reminderBadge`, `vehicleHealth`, `heroStatus` |
| `costs.ts` | `buildCostEntries` (service records, expenses and the on-device fuel log), month filtering, breakdown order |
| `services.ts` | Service categories that mirror the API, labels, record titles |
| `documents.ts` | Document types, labels, icons, expiry status |
