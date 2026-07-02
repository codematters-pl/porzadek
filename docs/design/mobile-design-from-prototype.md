# Porządek — Mobile Design Reference (from Figma Make Prototype)

> **Purpose**: This document captures the Figma Make web prototype's visual design precisely
> enough for a mobile implementer to rebuild it as the real React Native (Expo) + NativeWind
> app without opening the prototype.
>
> **Source**: `/Users/rafalwent/private_workspace/PorzadekMobileAppPrototype`
> (read-only — do not modify)
>
> **Generated**: 2026-07-03

---

## 1. Design Tokens

### 1.1 Color Palette — Light Mode

The prototype uses a custom Figma Make theme. The canonical source is
`default_shadcn_theme.css` (and identically in `src/styles/theme.css`).

> Note: the shadcn tokens apply to the component library shell. The **actual app UI** hardcodes
> teal brand colors directly via inline styles and Tailwind. The teal palette is the product
> brand — this is intentional and must be preserved.

#### shadcn CSS Custom Properties (light)

| Token | Value | Approximate hex | Role |
|---|---|---|---|
| `--background` | `#ffffff` | `#FFFFFF` | Page/screen background |
| `--foreground` | `oklch(0.145 0 0)` | `#1C1917` | Primary text |
| `--card` | `#ffffff` | `#FFFFFF` | Card surface |
| `--card-foreground` | `oklch(0.145 0 0)` | `#1C1917` | Card text |
| `--popover` | `oklch(1 0 0)` | `#FFFFFF` | Popover background |
| `--popover-foreground` | `oklch(0.145 0 0)` | `#1C1917` | Popover text |
| `--primary` | `#030213` | `#030213` | shadcn primary (not used as brand) |
| `--primary-foreground` | `oklch(1 0 0)` | `#FFFFFF` | On-primary text |
| `--secondary` | `oklch(0.95 0.0058 264.53)` | `~#F0EFED` | Secondary surface |
| `--secondary-foreground` | `#030213` | `#030213` | On-secondary text |
| `--muted` | `#ececf0` | `#ECECF0` | Muted surface (disabled, placeholder bg) |
| `--muted-foreground` | `#717182` | `#717182` | Muted text (subtitles, hints) |
| `--accent` | `#e9ebef` | `#E9EBEF` | Accent surface (hover, subtle bg) |
| `--accent-foreground` | `#030213` | `#030213` | On-accent text |
| `--destructive` | `#d4183d` | `#D4183D` | Destructive/error |
| `--destructive-foreground` | `#ffffff` | `#FFFFFF` | On-destructive text |
| `--border` | `rgba(0,0,0,0.1)` | `rgba(0,0,0,0.10)` | Default border |
| `--input` | `transparent` | transparent | Input border (overridden) |
| `--input-background` | `#f3f3f5` | `#F3F3F5` | Input fill |
| `--switch-background` | `#cbced4` | `#CBCED4` | Toggle/switch off-state |
| `--ring` | `oklch(0.708 0 0)` | `~#A8A29E` | Focus ring |
| `--radius` | `0.625rem` | `10px` | Base border radius |

#### Radius Scale

| Token | Formula | Resolved value |
|---|---|---|
| `--radius-sm` | `--radius - 4px` | `6px` |
| `--radius-md` | `--radius - 2px` | `8px` |
| `--radius-lg` | `--radius` | `10px` |
| `--radius-xl` | `--radius + 4px` | `14px` |

The app itself uses much larger radii than the shadcn scale; it uses Tailwind classes:
`rounded-xl` (12px), `rounded-2xl` (16px), `rounded-3xl` (24px), and hardcoded values up to 52px
(the phone shell). See Section 5 for the actual usage pattern.

#### shadcn CSS Custom Properties (dark mode)

| Token | Value | Approximate hex |
|---|---|---|
| `--background` | `oklch(0.145 0 0)` | `#1C1917` |
| `--foreground` | `oklch(0.985 0 0)` | `#FAFAF9` |
| `--card` | `oklch(0.145 0 0)` | `#1C1917` |
| `--primary` | `oklch(0.985 0 0)` | `#FAFAF9` |
| `--secondary` | `oklch(0.269 0 0)` | `#44403C` |
| `--muted` | `oklch(0.269 0 0)` | `#44403C` |
| `--muted-foreground` | `oklch(0.708 0 0)` | `#A8A29E` |
| `--accent` | `oklch(0.269 0 0)` | `#44403C` |
| `--destructive` | `oklch(0.396 0.141 25.723)` | `~#9B1C1C` |
| `--border` | `oklch(0.269 0 0)` | `#44403C` |

> **Important**: The prototype does not visually activate dark mode on any screen — it is defined
> in the CSS but never applied. The app only ships in light mode in the prototype. Dark mode
> support is a future decision.

### 1.2 Brand Color Palette (Teal — the real product colors)

These are the hardcoded values actually used in the UI, separate from the shadcn design tokens:

| Name | Hex | Usage |
|---|---|---|
| Brand Primary | `#0F9D8C` | CTA buttons, active states, icons, FAB fill |
| Brand Primary Dark | `#0a7a6e` | Button gradient endpoint, active tint |
| Brand Light | `#14b8a6` | Gradient start (logo, FAB), scanning line |
| Teal 50 | `#EDFAF8` | Teal-tinted surface (quick action bg, space chip) |
| Teal 700 | `#0F9D8C` | Tag text, link text, accent text |
| Amber Accent | `#f59e0b` | QR code indicator, star icon |
| Amber 50 | `#FFF8EC` | Scan action card background |
| Stone 50 | `#FAFAF9` | Alternative button backgrounds |
| Stone 100 | `#F5F5F4` | Icon containers, secondary button bg |
| Stone 400 | `#A8A29E` | Inactive tab icons |
| Stone 900 | `#1C1917` | Primary text color (used via Tailwind `text-stone-900`) |
| Destructive Red | `#d4183d` | Error states (shadcn token) |
| Background Gray | `#F7F8F8` | Screen scroll area background (slightly warm gray) |

#### Member Avatar Colors (hardcoded per member)

| Role | Color |
|---|---|
| Właściciel (Owner) | `#0F9D8C` (teal) |
| Edytor (Editor) | `#5B6AD4` (indigo) |
| Widz (Viewer) | `#E07B4F` (orange) |

### 1.3 Typography

**Font family**: Inter (loaded via `src/styles/fonts.css` — empty in the prototype, so falls
back to the browser's Inter stack). The Toaster is explicitly set to `"Inter, sans-serif"`.

In the React Native app, use **Inter** (via `expo-google-fonts` or bundled).

| Usage | Tailwind class / inline | Approx size | Weight |
|---|---|---|---|
| Screen title (h1) | `text-[22px] font-extrabold` | 22px | 800 |
| Secondary header | `text-[18px] font-extrabold` | 18px | 800 |
| Item name in list | `text-[14px] font-semibold` / `font-bold` | 14px | 600–700 |
| Body / label text | `text-[13px] font-semibold` | 13px | 600 |
| Small caption / crumb | `text-[11px]` / `text-[10px]` | 10–11px | 400–600 |
| Label above field | `text-[10px] font-bold uppercase tracking-widest` | 10px | 700 |
| Tab label | `text-[10px] font-semibold` | 10px | 600 |
| Input text | `text-[14px]` / `text-[15px]` | 14–15px | 400 |
| CTA button | `text-[14px]–[15px] font-bold` | 14–15px | 700 |
| Auth title | `text-3xl font-extrabold` | 30px | 800 |
| Stats number | `text-[24px] font-extrabold` | 24px | 800 |
| Quantity badge | `text-[12px] font-bold` | 12px | 700 |

**Letter spacing**: Labels above form fields use `tracking-widest` (0.1em) for all-caps.
**Line height**: Defaults (1.5 from base styles); titles use `leading-tight`.

### 1.4 Spacing Patterns

The prototype is mobile-first and uses Tailwind spacing. Common values:

| Element | Value | pixels |
|---|---|---|
| Screen horizontal padding | `px-4` / `px-5` | 16–20px |
| Card internal padding | `p-4` / `p-3` | 12–16px |
| List item gap | `space-y-2` / `space-y-2.5` | 8–10px |
| Section gap | `pt-5` / `space-y-3.5` | 14–20px |
| Card border radius | `rounded-2xl` | 16px |
| Small card / child item radius | `rounded-xl` | 12px |
| Bottom padding (above tab bar) | `pb-32` | 128px |
| Tab bar bottom padding | 20px (inline style) | 20px |
| FAB elevation above tab bar | `-top-[26px]` | 26px above bar |

---

## 2. Screen Inventory

The prototype renders a single-page app inside a simulated iPhone 15 Pro shell
(393×852px, borderRadius 52px, Dynamic Island at top). All 8 screens are defined as
React components in `src/app/App.tsx`. There is no file-based router — navigation is a
hand-rolled state machine (`screen`, `stack`, `tab`).

### Navigation state machine

```
type Screen = "auth" | "home" | "locations" | "locationDetail"
            | "itemDetail" | "addItem" | "search" | "scan" | "members";
type Tab = "home" | "locations" | "search" | "scan";
```

Entry point: `"auth"`. After sign-in: `"home"`. Tab bar hidden on `auth`, `itemDetail`,
`locationDetail`, `addItem`, `members`.

---

### Screen 1 — Auth (`AuthScreen`)

**Purpose**: Sign-in gate with email/password and social login.

**Layout** (top to bottom):
- Flexible centering column (`flex-col items-center justify-center`)
- Logo block: 76×76px rounded square with teal gradient + Archive icon + amber dot badge.
  Gradient: `linear-gradient(145deg, #14b8a6 0%, #0d9488 55%, #0a7a6e 100%)`
  Shadow: `shadow-xl`
- App name `"Porządek"` in 30px extrabold, subtitle `"Wszystko na swoim miejscu"` in 13px muted
- Email + Password fields (rounded-2xl inputs on stone-50 bg)
- Forgot password link (teal-600 text, right-aligned)
- Primary CTA button — teal gradient, shadow `rgba(15,157,140,0.35)`, 80px tall pill
- Divider "lub" (horizontal rules + text)
- Google SSO button (white, border-stone-200, inline SVG Google logo)
- Apple SSO button (stone-900 bg, inline SVG Apple logo)
- Footer: "Nie masz konta? Zarejestruj się" (teal link)

**Key classes**: `rounded-2xl` inputs, `w-full py-4` CTA, `bg-stone-50` input background.

---

### Screen 2 — Home (`HomeScreen`)

**Purpose**: Dashboard — space switcher, quick actions, favorites carousel, recently viewed list.

**Layout**:
- White header section (`bg-white px-5 pt-3 pb-4 border-b border-stone-100`):
  - Row 1: Space switcher pill + notification bell (with red dot) + avatar button
  - Row 2: Greeting headline (`"Dobre rano, Anno! 👋"`)
  - Row 3: Stats subtext (`"16 przedmiotów · 5 lokalizacji"`)
- Scroll area on `#F7F8F8` bg, `pb-32` for tab bar clearance:
  - **Quick Actions** — 2-column grid of `bg-white rounded-2xl shadow-sm border-stone-100` cards,
    each with an icon in a colored circle (Amber for Scan, Teal for Add)
  - **Ulubione** section (only if items starred) — horizontal scrolling row of `w-[138px]`
    cards with `h-[88px]` photo, star badge top-right, item name + last location segment
  - **Ostatnio oglądane** section — vertical list of full-width rows with `Thumb` + name/crumb + chevron

**Space switcher dropdown**: absolute positioned `bg-white rounded-2xl shadow-2xl z-50 w-52`,
shows 3 spaces with teal highlight for active, "Nowa przestrzeń" option at bottom.

**Favorites carousel**: horizontal scroll (`overflow-x-auto scrollbar-hide`), `flex gap-3 px-4`,
each card is `flex-shrink-0 w-[138px]`.

---

### Screen 3 — Locations (`LocationsScreen`)

**Purpose**: Hierarchical location browser with in-place drill-down (not a stack push).

**Layout**:
- White header: title "Lokalizacje" + circular teal `+` button
- Breadcrumb navigation: tappable path segments (teal for previous, stone-700 for current)
- Scroll area on `#F7F8F8`:
  - List of location cards: `bg-white rounded-2xl` with 78×78px left photo, name, type badge
    (`bg-stone-100 text-[10px] rounded-full`), item count, optional QR indicator (amber)
  - Empty state: centered Archive icon + explanatory text + "Dodaj lokalizację" button

**Drill behavior**: clicking a location with children navigates into it (updates `parentId` state,
extends breadcrumb). Clicking a leaf location pushes `"locationDetail"` onto the stack.

---

### Screen 4 — Location Detail (`LocDetailScreen`)

**Purpose**: Full detail page for a specific location: hero image, sub-locations, items.

**Layout**:
- **Hero** (`h-56` / 224px): full-bleed cover photo or Archive placeholder;
  gradient overlay `from-black/65 via-black/10 to-black/20` (top to bottom);
  back button (glass `bg-black/25 backdrop-blur-md` circle) + overflow menu top-right;
  breadcrumb + title + type pill overlaid at bottom-left
- Content scroll area on `#F7F8F8`, `pb-32`:
  - **QR chip** (if `qrCode`): amber-tinted `bg-amber-50 border-amber-200` row with QR icon,
    location name, QR code string, "Pokaż / Drukuj QR" pill button
  - **Action buttons**: 2-column grid — "Dodaj przedmiot" (teal) + "Przenieś tutaj" (outlined)
  - **Podlokalizacje** section: compact list rows with `w-10 h-10 rounded-xl bg-stone-100` icon
    container, name, count/type, optional QR icon, chevron
  - **Przedmioty** section: same row format but with `Thumb` component (photo or Package icon)

**QR Modal**: bottom sheet (`absolute inset-0 bg-black/50 flex items-end`),
`bg-white rounded-t-3xl w-full p-6`. Contains:
- `QRGrid` component (21×21 pixel grid encoded as a static bit array)
- Location name + QR code string
- "Drukuj etykietę" (teal) + "Udostępnij" (stone) buttons

---

### Screen 5 — Item Detail (`ItemDetailScreen`)

**Purpose**: Full detail view for a single item.

**Layout**:
- **Hero** (`h-64` / 256px): same pattern as Location Detail but taller. Top-right has both
  star toggle (amber fill when starred) and pencil/edit button
- Content scroll area, `pb-32`:
  - **Name card** (`bg-white rounded-2xl p-4`): item name (20px extrabold), quantity badge
    (teal-bg rounded-full), category subtitle, tag pills (`bg-teal-50 text-teal-700 rounded-full`)
  - **Location card**: location icon label + `Crumb` breadcrumb; "Nawiguj do miejsca" (teal)
    + "Przenieś przedmiot" (outlined) buttons
  - **Zaawansowane toggle**: chevron accordion row, reveals advanced fields table
    (key/value rows with `border-b border-stone-50`, barcode shown in monospace on stone-50 bg)
    + "Dodaj" document link at bottom
  - **Historia przeniesień**: timeline with teal/stone dot indicators, 2 hardcoded history entries

---

### Screen 6 — Add Item (`AddItemScreen`)

**Purpose**: Form to create a new item with progressive disclosure of advanced fields.

**Layout**:
- White header with back button + "Nowy przedmiot" title
- Scroll area on `#F7F8F8`, `pb-24`:
  - **Photo picker**: `h-44 bg-white rounded-2xl border-2 border-dashed border-stone-200`
    centered zone with Camera icon in teal circle, "Aparat" (teal) + "Galeria" (stone) buttons
  - **Basic fields card** (`bg-white rounded-2xl p-4`): Nazwa (name), Ilość (quantity
    stepper with `–` / `+` buttons), Tagi (tags), Opis (description textarea)
  - **Location picker**: tappable card row with "Wybierz lokalizację" placeholder
  - **Advanced toggle**: chevron accordion, reveals Marka, Model, Wartość, Data gwarancji fields
    + Barcode field with inline "Skanuj" button + "Dodaj dokument / paragon" dashed button
  - **Save CTA**: `"Zapisz przedmiot"` — full-width teal gradient button (same as Auth CTA)

**Quantity stepper**: `–` button (stone-100 circle) · count display (18px extrabold) ·
`+` button (teal-500 circle). Min value: 1.

---

### Screen 7 — Search (`SearchScreen`)

**Purpose**: Full-text search across all items with filter chips.

**Layout**:
- White header:
  - Title "Szukaj"
  - Search input: `rounded-2xl bg-stone-50`, leading Search icon at `left-3.5`,
    clear X button at right when non-empty
  - Filter chips: horizontal scroll row of pill buttons;
    active: `bg-[#0F9D8C] text-white`; inactive: `bg-[#F0EFED] text-[#78716C]`
    Chips: Garaż, Piwnica, Narzędzia, Elektronika, Dokumenty
- Results list (scrollable, `pb-32`):
  - Result count text `"N wyników dla „query""` in stone-400
  - Each result: `bg-white rounded-2xl p-3.5` row with `Thumb` (52×52px radius-12),
    name, `Crumb` breadcrumb, up to 2 tag pills, chevron
  - Empty state: large Search icon + "Nie znaleziono" text

---

### Screen 8 — Scan (`ScanScreen`)

**Purpose**: Camera viewfinder for QR codes and barcodes; simulates scanning.

**Layout** (unique dark full-bleed design):
- Background: `#0B1015` with radial gradient `radial-gradient(ellipse at 40% 45%, #1a2820 0%, #0b1015 70%)`
- Top bar (relative z-10):
  - Close X button (glass circle `bg-white/10 backdrop-blur-md`)
  - "Skanuj" title in white
  - ScanLine icon button (glass)
  - `SegControl` toggle: "Kod QR" / "Kod kreskowy"
- Viewfinder center (flex-1):
  - Dark overlay with transparent elliptical hole (220×220px CSS mask)
  - 220×220px viewfinder box with 4 white corner brackets (9×9 each, `w-9 h-9`)
  - Animated sweep line: teal gradient with glow on scanning, white-faded at idle
  - Found state: teal-bordered box with `CheckCircle` icon + "Zeskanowano!" text
- Bottom area: instruction text (white/50) + state-aware CTA button (teal gradient)

**Result bottom sheet** (same pattern as QR modal):
- `absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-end`
- `bg-white rounded-t-3xl w-full p-6`
- QR mode result: amber-tinted card with QR icon, location name, path, item count, code
- Barcode mode result: `Thumb` + item name/crumb/brand+qty
- Actions: "Otwórz / Zobacz" (teal) + "Przenieś tutaj" (stone)
- On move: `toast.success()` with location path description

**CSS animations** (defined inline via `<style>` tag):
- `sweepLine`: animates top from 12% to 88% and back, 2.2s linear infinite
- `cornerPulse`: opacity 0.85↔1, 2s ease-in-out infinite

---

### Screen 9 — Members (`MembersScreen`)

**Purpose**: Team member list for the active space, with invite flow.

**Layout**:
- White header with back button + "Członkowie" title + "Przestrzeń: Dom" subtitle
- Scroll area on `#F7F8F8`:
  - "Zaproś osobę" dashed border button (`border-2 border-dashed border-teal-200 bg-teal-50`)
  - Member cards: `bg-white rounded-2xl p-4`, colored avatar circle (initials), name, email,
    `RoleBadge` pill
  - **Stats card**: 3-column grid of metrics — Przedmioty, Lokalizacje, Członkowie
    (24px extrabold teal numbers)

**Role badges**:
| Role | Classes |
|---|---|
| Właściciel | `bg-teal-50 text-teal-700 border-teal-100` |
| Edytor | `bg-indigo-50 text-indigo-700 border-indigo-100` |
| Widz | `bg-stone-100 text-stone-500 border-stone-200` |

**Invite bottom sheet**:
- Same `absolute inset-0 bg-black/50 flex items-end` pattern
- Email input + Role select (Edytor/Widz) + "Wyślij zaproszenie" teal button
- Divider "lub" + "Kopiuj link zaproszenia" outlined button (shows CheckCircle when copied)
- `toast.success()` on copy

---

## 3. Shared / Reusable Components

### 3.1 Custom Components Defined in the Prototype

| Component | Description | Props |
|---|---|---|
| `Thumb` | Photo thumbnail with Package icon fallback | `photo`, `size`, `radius`, `className` |
| `Crumb` | Breadcrumb path with `›` chevrons | `path: string[]`, `light: boolean` |
| `RoleBadge` | Colored role pill | `role: string` |
| `SegControl` | Pill-shaped segmented control | `options`, `value`, `onChange` |
| `QRGrid` | Static 21×21 QR-like grid (decorative) | none |
| `TabBar` | Bottom navigation with FAB in center | `active`, `onSwitch`, `onAdd` |

#### `SegControl` visual spec:
- Container: `bg-stone-100 rounded-2xl p-1`
- Active segment: `bg-white text-stone-900 shadow-sm rounded-xl`
- Inactive: `text-stone-500`
- Used in: ScanScreen (QR/Barcode toggle)

#### `TabBar` visual spec:
- Container: `bg-white border-t border-stone-100`, 20px bottom padding
- 4-column grid with icons at 22px, labels at 10px
- Active icon/label color: `#0F9D8C`
- Inactive icon/label color: `#a8a29e`
- Active `strokeWidth`: 2.4; inactive: 1.8
- Special padding: "locations" tab has `pr-7`, "search" tab has `pl-7` to make space for FAB
- **FAB**: 52×52px, `absolute -top-[26px] left-1/2 -translate-x-1/2`, full circle,
  gradient `linear-gradient(145deg, #14b8a6 0%, #0F9D8C 50%, #0a7a6e 100%)`,
  box-shadow `0 4px 16px rgba(15,157,140,0.5), 0 0 0 4px white` (white ring + teal glow),
  Plus icon 23px strokeWidth 2.5

### 3.2 shadcn/ui Components (Available in Prototype, Used or Available)

The prototype imports and bundles the full shadcn component suite via Radix UI. The actual
screens in App.tsx do **not use shadcn components directly** — the UI is built with raw Tailwind
and inline styles. The shadcn components exist in the project but are not rendered on-screen
in the current prototype.

**Actually used**: `sonner` (Toaster + toast). No other shadcn primitives appear in the screens.

### 3.3 Third-Party Library Mapping for React Native

| Web library | Version | RN / NativeWind equivalent |
|---|---|---|
| `lucide-react` | 0.487.0 | `lucide-react-native` (same icon names) |
| `sonner` (Toaster) | 2.0.3 | `react-native-toast-message` or `burnt` |
| `embla-carousel-react` | 8.6.0 | `react-native-reanimated-carousel` |
| `react-hook-form` | 7.55.0 | `react-hook-form` (works in RN unchanged) |
| `@radix-ui/react-dialog` | 1.1.6 | RN `Modal` or `@gorhom/bottom-sheet` |
| `@radix-ui/react-select` | 2.1.6 | Custom dropdown or `@gorhom/bottom-sheet` |
| `@radix-ui/react-tabs` | 1.1.3 | Custom + React Navigation tabs |
| `@radix-ui/react-checkbox` | 1.1.4 | `@expo/checkbox` or custom |
| `@radix-ui/react-switch` | 1.1.3 | RN `Switch` (built-in) |
| `vaul` (drawer) | 1.1.2 | `@gorhom/bottom-sheet` |
| `react-dnd` | 16.0.1 | `react-native-gesture-handler` + custom |
| `react-responsive-masonry` | 2.7.1 | `@shopify/flash-list` with numColumns or custom |
| `recharts` | 2.15.2 | `victory-native` or `react-native-gifted-charts` |
| `motion` (Framer) | 12.23.24 | `react-native-reanimated` |
| `next-themes` | 0.4.6 | Not needed (no dark mode in MVP) |
| `canvas-confetti` | 1.9.4 | `react-native-confetti-cannon` |
| `date-fns` | 3.6.0 | `date-fns` (works in RN unchanged) |
| `react-day-picker` | 8.10.1 | `react-native-calendars` or custom modal picker |
| `@mui/icons-material` | 7.3.5 | `lucide-react-native` / `@expo/vector-icons` |
| `@mui/material` | 7.3.5 | NativeWind-styled Views (not used in screens) |
| `cmdk` | 1.1.1 | Custom search with `FlatList` |
| `react-router` | 7.13.0 | `expo-router` |

**Bottom sheet pattern** (used in 3 places — QR modal, Scan result, Invite modal):
All three use the same HTML pattern: `absolute inset-0 bg-black/50 flex items-end`,
with a `bg-white rounded-t-3xl` panel. In RN: use `@gorhom/bottom-sheet` with
`snapPoints={['auto']}` or `SNAP_POINT_TYPE.CONTENT_HEIGHT`. The backdrop should be
`react-native-reanimated`'s animated opacity.

---

## 4. Navigation Model

### Tab Navigation (visible on: home, locations, search, scan)

| Tab | Icon | Label (PL) | Maps to expo-router |
|---|---|---|---|
| home | `Home` (lucide) | Dom | `/(tabs)/index` |
| locations | `MapPin` (lucide) | Miejsca | `/(tabs)/locations` |
| search | `Search` (lucide) | Szukaj | `/(tabs)/search` |
| scan | `Camera` (lucide) | Skanuj | `/(tabs)/scan` |

The FAB (`+` button) in the tab bar opens AddItem. In expo-router: navigate to
`/(tabs)/add-item` as a modal sheet, or use `router.push('/add-item')` with `presentation: 'modal'`.

### Stack Navigation (hidden tab bar)

| Trigger | Destination screen | Back behavior |
|---|---|---|
| Tap item card (Home, Search, LocationDetail) | `itemDetail` | Stack pop |
| Tap location card (Locations) | `locationDetail` | Stack pop |
| Tap child location (LocationDetail) | `locationDetail` (nested) | Stack pop |
| "Dodaj przedmiot" button | `addItem` | Stack pop |
| "Skanuj" / QR scan button | `scan` (as modal?) | Stack pop |
| Avatar / member button (Home) | `members` | Stack pop |

### Drill-Down within Locations Screen

The Locations screen does **not** push a new screen for each level. It updates `parentId`
state and re-renders the list. The breadcrumb shows clickable ancestors. Only tapping a
leaf location (no children) pushes `locationDetail`.

In expo-router: this can be replicated with local state inside the `/(tabs)/locations` screen,
identical to the prototype. Alternatively, each level could be a separate route with params.
The prototype's approach (local state drill-down) is simpler and avoids deep URL nesting.

### Modals / Bottom Sheets (overlays, not route changes)

| Context | Trigger | Content |
|---|---|---|
| LocationDetail | "Pokaż / Drukuj QR" chip | QR code display + print/share actions |
| ScanScreen | Successful scan | Location or item result with actions |
| MembersScreen | "Zaproś osobę" button | Invite form (email + role) |

All three are local `useState(false)` booleans rendering an overlay inside the same screen
component. In RN: `@gorhom/bottom-sheet` or a `Modal` with `transparent={true}`.

### Auth Flow

`AuthScreen` → sign-in → `HomeScreen`. There is no registration screen in the prototype.
In expo-router: use a `(auth)` group with an auth guard, redirecting unauthenticated users.

---

## 5. Design Characteristics

### 5.1 Visual Feel

**Roundness**: Extremely rounded corners throughout. Cards, inputs, buttons, and modals
all use `rounded-2xl` (16px) as the standard. Avatars and icon containers use `rounded-full`.
Modal panels use `rounded-t-3xl` (24px). The phone shell is `borderRadius: 52px`.

**Elevation / Shadow**: Subtle shadows on white cards: `shadow-sm` (the Tailwind default small
shadow). CTA buttons have heavier colored shadows matching the button tint
(`boxShadow: "0 8px 20px rgba(15,157,140,0.35)"`). The FAB has a teal glow shadow plus a
white border ring. No flat/borderless style — every card has either a border or shadow.

**Spacing density**: Moderately compact. List items are tight (8–10px gap, 44–52px thumbnail).
Cards have 16px padding. Sections are separated by 20px. The design fits well on a 393px-wide
phone without scrolling on most screens.

**Background**: Screens scroll over `#F7F8F8` (slightly warm light gray), with white `bg-white`
headers pinned at top. Cards are `bg-white`. This creates a subtle layering.

**Iconography**: 100% Lucide icons (`lucide-react` v0.487.0). Consistent `strokeWidth` of
1.8 (decorative/secondary) or 2.0–2.4 (active/CTA). Icon sizes: 13px (inline indicators),
16–18px (header actions), 22px (tab icons), 32–48px (hero/empty state).

**Imagery**: Unsplash photos via `https://images.unsplash.com/{id}?w=...&h=...&fit=crop`.
Placeholder for missing photos: a `Package` icon on `bg-stone-100`. Location detail hero:
full-bleed photo with a `from-black/65` gradient overlay. In RN: use `expo-image` with
a skeleton placeholder and the same gradient overlay via `expo-linear-gradient`.

**Gradient usage**:
- Logo: `linear-gradient(145deg, #14b8a6, #0d9488, #0a7a6e)`
- CTA buttons: `linear-gradient(135deg, #0F9D8C, #0a7a6e)`
- FAB: `linear-gradient(145deg, #14b8a6, #0F9D8C, #0a7a6e)`
- Hero overlay: `linear-gradient(to top, black/65, black/10, black/20)`
- Scan bg: `radial-gradient(ellipse, #1a2820, #0b1015)`

**Scan screen**: unique full-dark UX with custom viewfinder (corner brackets + animated
sweep line). Status bar icons switch to white on this screen.

### 5.2 Polish UI Copy (to preserve)

All user-visible copy is in Polish (pl-PL). Key phrases for implementation:

| Context | Polish | English reference |
|---|---|---|
| App name | Porządek | Order / Organization |
| Tagline | Wszystko na swoim miejscu | Everything in its place |
| Greeting | Dobre rano, Anno! 👋 | Good morning, Anna! |
| Tabs | Dom · Miejsca · Szukaj · Skanuj | Home · Places · Search · Scan |
| Sections | Ulubione · Ostatnio oglądane | Favorites · Recently viewed |
| Quick actions | Skanuj kod · Dodaj przedmiot | Scan code · Add item |
| Location types | Pokój · Pomieszczenie · Szafka · Pudełko · Szuflada · Regał | Room · Space · Cabinet · Box · Drawer · Shelf |
| Roles | Właściciel · Edytor · Widz | Owner · Editor · Viewer |
| Item fields | Nazwa · Ilość · Tagi · Opis · Marka · Model · Wartość · Kod kreskowy · Data gwarancji | Name · Qty · Tags · Description · Brand · Model · Value · Barcode · Warranty date |
| Actions | Zaloguj się · Zapomniałeś hasła? · Zaproś osobę · Dodaj lokalizację · Zapisz przedmiot · Przenieś tutaj · Nawiguj do miejsca · Pokaż / Drukuj QR · Drukuj etykietę | Sign in · Forgot password? · Invite person · Add location · Save item · Move here · Navigate to location · Show/Print QR · Print label |
| Search | Szukaj przedmiotów... · N wyników dla „query" · Nie znaleziono | Search items... · N results for "query" · Not found |
| Spaces | Dom · Działka · Garaż rodziców | Home · Plot/Allotment · Parents' Garage |
| Empty states | Brak podlokalizacji · Dodaj pierwsze pudełko lub półkę · Brak przedmiotów w tej lokalizacji | No sub-locations · Add first box or shelf · No items in this location |
| Toasts | Przeniesiono do {location} | Moved to {location} |
| History | Przeniesiono do {loc} · Poprzednia: {loc} · {name} · {time} temu | Moved to · Previous: · · ago |

---

## 6. Translation Risks and Notes

### 6.1 CSS Tricks That Require RN Workarounds

| Web pattern | Used where | RN approach |
|---|---|---|
| `overflow-x: auto scrollbar-hide` (horizontal scroll) | Home favorites carousel, Search chips, Locations breadcrumb | `ScrollView horizontal showsHorizontalScrollIndicator={false}` |
| `backdrop-blur-md` on glass buttons | Location/ItemDetail hero overlay buttons | `expo-blur` `BlurView` or `@react-native-community/blur` |
| `position: absolute inset-0` (full-screen overlay) | All bottom sheets, QR modal | `Modal` with `transparent={true}` or `@gorhom/bottom-sheet` |
| CSS radial-gradient mask (viewfinder hole) | ScanScreen | Cannot replicate exactly; use `expo-camera` with custom overlay using `react-native-svg` and a `ClipPath` hole, or use transparent View with four surrounding opaque views |
| CSS `@keyframes sweepLine` | ScanScreen sweep animation | `react-native-reanimated` `withRepeat(withTiming(...))` on `translateY` |
| `CSS @keyframes cornerPulse` | ScanScreen corner opacity | `react-native-reanimated` `withRepeat(withTiming(opacity, ...))` |
| `linear-gradient` on Views | Logo, buttons, FAB, hero overlay | `expo-linear-gradient` `LinearGradient` |
| `radial-gradient` background | ScanScreen dark bg | `expo-linear-gradient` approximation or SVG bg |
| CSS `grid grid-cols-2/3/4` | Quick actions, stats, tab bar | RN `View` with `flexDirection: 'row'` + `flex: 1` children |
| `min-h-screen flex items-center justify-center` (desktop centering) | App root (desktop shell) | Not needed — the entire RN app is the phone screen |
| Dynamic Island placeholder | Phone shell decoration | Not needed — on real device Dynamic Island is native; add `expo-status-bar` safe area |
| CSS `select-none` | Phone shell | `selectable={false}` on Text nodes or `UserSelect.none` |
| `hover:bg-stone-50` | Various buttons (web only) | Remove — use `Pressable` with `pressed` state styling instead |
| `active:scale-[0.97/0.98]` press feedback | Almost all buttons | `Pressable` with `transform: [{scale: 0.97}]` in `pressed` style |
| `text-[10px]` / `text-[11px]` | Labels, chips, captions | RN `fontSize: 10` / `fontSize: 11` — note these are tiny on screen; verify on physical device |
| `scrollbar-hide` | Scroll areas | Default in RN; always hidden on mobile |
| `object-cover` on `<img>` | All photos | `<Image resizeMode="cover">` or `expo-image` `contentFit="cover"` |

### 6.2 Component-Level Risks

**Bottom sheets** (3 instances): The prototype renders them as absolutely-positioned overlays
inside the screen component, which breaks out of the scroll context. In RN this must be
a true `Modal` or `@gorhom/bottom-sheet`. Use `@gorhom/bottom-sheet` for the best native feel.
The sheet height is content-driven (not fixed snap points) — use `enableDynamicSizing`.

**QR Viewfinder hole**: The web prototype uses `WebkitMaskImage: radial-gradient(ellipse ...,
transparent 99%, black 100%)` to punch a hole in the dark overlay. RN has no direct equivalent.
Options:
1. Use `react-native-svg` with a `Rect` that has a circular `ClipPath` cutout (most accurate).
2. Use `expo-camera` which renders the camera preview natively; overlay with 4 `View` strips
   forming the rectangular "frame" and transparent center.
3. For QR scanning, use `expo-camera` with `onBarcodeScanned` — the viewfinder is rendered
   natively by the camera component.

**Camera / scanning**: The prototype **simulates** scanning (no real camera access). The real
app uses `expo-camera` with `Camera.scanFromURLAsync` or the `onBarcodeScanned` callback.
The scan screen UX design (dark bg, corner brackets, sweep animation, bottom sheet result)
should be preserved as closely as possible using `expo-camera` as the base with overlaid views.

**React Router → expo-router**: The prototype's hand-rolled `screen` + `stack` state machine
maps cleanly to expo-router's stack + tabs model. The main consideration is the
Locations drill-down: keep it as local state within the locations tab screen rather than
creating a route per level (the UX is a single-screen drill, not a navigator push).

**Form inputs**: The prototype uses native `<input>` and `<textarea>`. In RN: `TextInput` with
`multiline` for textarea. The styled appearance (`rounded-xl bg-stone-50 border border-stone-100
focus:border-teal-400 focus:ring-2`) must be replicated with NativeWind. Note: `focus:ring-*`
has no direct NativeWind equivalent — use `onFocus`/`onBlur` state to toggle a teal border.

**`<select>` for role** (InviteSheet): No native equivalent in RN. Use a custom bottom sheet
or `@react-native-picker/picker` styled to match.

**Font size 10px**: Very small on screen. `fontSize: 10` in RN renders at 10 logical pixels,
which may be too small on low-DPI Android. Test on real devices; consider `fontSize: 11` as
minimum in production.

**Space switcher dropdown**: The web prototype uses an absolutely positioned div with `z-50`.
In RN: implement as a `Modal` or a Popover-style `react-native-popover-view` component.
Alternatively, use a bottom sheet since mobile UX typically favors sheets over dropdowns.

### 6.3 Features Not in Prototype (Compared to Design Spec)

The design spec (`docs/superpowers/specs/2026-06-30-porzadek-design.md`) describes several
features not visible or complete in the prototype:

| Feature from spec | Status in prototype |
|---|---|
| Registration / sign-up screen | Not present — only sign-in |
| Location photo cover (from upload) | Present (Unsplash images), but no upload UX |
| User-defined LocationType (custom room types) | Not present — types are hardcoded strings |
| Category picker for items | Not present — hardcoded strings in sample data |
| Tag management (create/delete tags) | Not present — free-text input only |
| Barcode scan → existing item lookup | Simulated — always returns hardcoded "Wiertarka" |
| QR scan → "move here" mode (multi-select) | Partially shown — shows a single simulated result |
| Item documents / receipts | Button present ("Dodaj dokument / paragon") but no upload flow |
| ActivityLog detail / history | 2 hardcoded rows in ItemDetail; no real history |
| "Recently viewed" persistence | Hardcoded `recentlyViewed: true` flags, not real tracking |
| Favorites sync (server-side Favorite entity) | Local state only (`Set<string>`) |
| Multiple spaces switching | Dropdown with 3 hardcoded spaces, no create/edit/delete flow |
| Notification bell (real notifications) | Button with red dot; no notification screen |
| Offline mode | Not present (no indication) |
| Location navigate ("hot/cold") | Button present but no behavior |
| Print QR label | Button present, no print/share behavior (toast-less) |
| Share invite link | `toast.success("Link skopiowany!")` only |

These gaps are expected — the prototype is a UI demo. The real app should implement all of
them per the design spec.

---

## 7. Summary — What to Build From

### Phone shell dimensions (reference only — not needed in RN)
- Simulated: 393×852px (iPhone 15 Pro logical size)
- Border radius: 52px
- Dynamic Island: 126×37px centered at top 12px

### Data model in prototype (for UI reference)

The sample data in the prototype matches the spec's data model closely:
- 31 `Location` nodes in a tree up to 4 levels deep (Dom → room → furniture → container)
- 16 `Item` objects across the tree
- 3 `Member` objects (1 owner, 1 editor, 1 viewer)
- 3 `Space` strings (Dom, Działka, Garaż rodziców)
- QR codes formatted as `POR-2024-BOX-{NNN}` slugs

### Stack decisions visible in prototype

| Prototype choice | Implication for real app |
|---|---|
| All screens in one App.tsx | Use expo-router file-based routing instead |
| Hand-rolled navigation stack | Use expo-router Stack + Tabs |
| `sonner` for toasts | Use `burnt` or `react-native-toast-message` |
| Lucide icons | Use `lucide-react-native` (same API) |
| `react-hook-form` | Reuse in RN as-is |
| Tailwind utility classes | NativeWind v4 (same class names) |
| No dark mode activated | Light mode only for MVP |
| Unsplash photos | Use `expo-image` with signed Supabase/DO Spaces URLs |
| Simulated camera scan | Use `expo-camera` with `onBarcodeScanned` |
