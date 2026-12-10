# AutoCare design system

The redesign's source of truth is the set of reference screens in [`references/`](references/) (light and dark, 375 px and 1280 px). Everything below is implemented in `autocare-fe/src/design/` and consumed through hooks, so a value changes in one place.

## Principles

- **Mobile first.** Every screen is designed at 375 px first, then widened. Nothing may scroll sideways at 375 px.
- **Calm, premium, functional.** One navy hero gradient per screen at most, subtle shadows, no decorative animation. Status colour is used only where it carries meaning (due soon, overdue, valid).
- **Honest UI.** No control is shown that does not work. Features that need a newer server show an "unavailable" note instead of a fake success.
- **Three scripts.** English, Sinhala and Tamil must fit without clipping. Text never relies on a fixed height.

## Colour

Brand constants (`brand` in `tokens.ts`):

| Token | Value | Use |
|---|---|---|
| primary | `#123B63` | Primary buttons, brand mark, active nav (light) |
| deepNavy | `#0B2239` | Hero gradient start, pressed primary |
| activeBlue | `#2563EB` | Focus ring, info, primary in dark mode |
| warning | `#EA8A24` | Due soon |
| success | `#16865C` | Valid, all good, active |
| danger | `#DC3545` | Overdue, expired, destructive actions |

Semantic palettes (`lightTheme`, `darkTheme`) map these onto roles. Screens only ever read roles.

| Role | Light | Dark |
|---|---|---|
| bg | `#F4F7FA` | `#0B1220` |
| surface | `#FFFFFF` | `#152234` |
| surfaceAlt | `#EDF2F7` | `#1D2D42` |
| text | `#142337` | `#F1F5F9` |
| textMuted | `#64748B` | `#A5B4C7` |
| border | `#E2E8F0` | `#2C3C50` |

Every status colour has three forms: a solid (`warning`), a soft background (`warningSoft`) and a text colour (`warningText`) chosen to pass WCAG AA on the soft background. In light mode `warningText` is darkened to `#A85A0C` because the brand orange fails contrast as text.

Theme mode is `light`, `dark` or `system` (`settingsSlice.themeMode`, default `system`). `useIsDark()` resolves it against the OS setting. Older saved settings with only the legacy `darkMode` flag still load.

## Typography

- **Families.** Inter for Latin, Noto Sans Sinhala and Noto Sans Tamil, loaded in weights 400 to 700 in `App.tsx`.
- **Fallback.** `fontFamily(weight, lang)` builds a CSS fallback stack on web, so mixed-script strings (a Sinhala sentence with an English plate number) render correctly. On native it picks one family per language.
- **Line height.** `AppText` adds extra line height for Sinhala and Tamil, whose glyphs are taller.
- **Text scaling.** `AppText` caps OS text scaling at 1.6×.
- **Tabular figures.** Big numbers use tabular figures so digits don't jump.

| Variant | Size / line height | Weight |
|---|---|---|
| display | 30 / 40 (36 / 46 desktop) | bold |
| h1 | 26 / 34 (30 / 38 desktop) | bold |
| h2 | 20 / 28 | bold |
| title | 17 / 24 | semibold |
| body, bodyStrong | 15 / 22 | regular, semibold |
| label, small | 14 / 20 | semibold, regular |
| caption | 13 / 18 | regular |
| metric, metricLg | 30 / 36, 36 / 42 | bold, tabular |

Inputs use 16 px text so iOS Safari does not zoom on focus.

## Spacing, radius, size

- **Spacing.** A 4 px base: `space[1]` = 4 … `space[16]` = 64. Screen padding is 16 at 375 px and 24 at 768 px and up. The gap between cards is 16–20.
- **Radius.** xs 6, sm 8, input 12, card 16, lg 20, sheet 24, pill.

Sizes:

| Size | Value |
|---|---|
| Minimum touch target | 44 |
| Buttons | 48 (md) and 52 (lg) |
| Inputs | 52 |
| Icon tile | 44 |
| Bottom bar | 64 |
| Sidebar | 264 (88 as a rail on tablet) |
| Floating button | 56 |
| Form column max | 640 |
| Content max | 1200 |

Elevation has three levels via `elevation(level, colors, dark)`: a soft shadow in light mode and a border-led look in dark mode, where shadows don't read.

## Layout and breakpoints

| Breakpoint | Width | Shell |
|---|---|---|
| mobile | < 768 | Top bar (brand, bell, avatar), bottom navigation, floating "Add record" button, bottom sheets, full-screen forms |
| tablet | 768–1023 | Icon rail sidebar, floating button, centred dialogs |
| desktop | ≥ 1024 (designed at 1280) | Full sidebar with "Add record", breadcrumbs, two-column content (`TwoColumn`), modal dialogs |

`useBreakpoint()` returns `{ bp, width, isMobile, isDesktop }`. Screens never read raw widths.

## Iconography and imagery

- **Icons.** All icons come from `lucide-react-native` at 20–24 px with a 2 px stroke.
- **Vehicle imagery.** Vehicles are original SVG side profiles (`VehicleIllustration`) for car, van, motorcycle and three-wheeler. They are drawn for this app, not taken from third parties, and their silver gradient matches the navy hero.
- **Gradient ids.** SVG gradient ids are generated per instance (`useSvgId`). With fixed ids, a hidden screen behind the current one in the stack would own the id, and Chrome would paint nothing.

## Interaction

- **Press.** Pressables scale to 0.98, unless reduced motion is on (`useReducedMotion`).
- **Hover and focus.** Web adds a hover background and a 2 px `activeBlue` focus ring. Like CSS `:focus-visible`, the ring shows only after keyboard use.
- **Touch targets.** Small icon buttons expand theirs with `hitSlop`.
- **Feedback.**
  - Toasts confirm success or report errors, and are announced politely.
  - Destructive actions always go through `useConfirm()`.
  - Long uploads show a progress bar.
- **Loading.** Lists show skeletons, never a lone spinner.
- **Empty and error states.** Every list has an empty state with one clear action, and an error state with retry.

## Content

- **Strings.** All new UI strings live in `src/i18n/ui.ts` (en/si/ta) and are filled with `fmt('{name}')`. The older dictionary (`translations.ts`) still serves the screens kept from before the redesign and a few shared words.
- **Money.** Formatted as `LKR 12,500` (`formatMoney`). The currency follows the country setting.
- **Distance.** Mileage is shown as `84,150 km`.
- **Dates.** Shown as `24 Dec 2026`, with localised month names.
- **Registration numbers.** Sri Lankan plates are normalised on blur to `CAB-1234`, `WP CAB-1234`, `65-1234` or the vintage `ශ්‍රී` series.

## React Native / Expo readiness

The system is plain React Native and runs unchanged on iOS and Android:

- Tokens are numbers, not CSS.
- Web-only behaviour is gated on `Platform.OS === 'web'`: focus rings, cursor, the native date input, CSV/PDF export.
- Native gets a validated text date field, safe-area insets and `KeyboardAvoidingView`.
