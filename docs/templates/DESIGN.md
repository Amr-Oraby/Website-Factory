# Design System & UI Spec (`DESIGN.md`)

> **Project:** `TODO`
> **Figma Source:** `TODO`
> **Project Type:** `TODO` <!-- e.g. e-commerce | saas-dashboard | landing-page | content-blog -->
> **Detected Languages:** `TODO` <!-- ar | en | ar+en -->
> **Default Locale:** `TODO` <!-- ar | en -->
> **Reads Used:** `TODO / 9`
> **Screenshots Used:** `TODO` <!-- count of 0-read user screenshots -->
> **Theme Mode:** Light mode only
> **Precedence:** Single source of truth for visual tokens, typography, spacing, component geometry, states, accessibility, and screen layouts. Pixel-perfect where measured; documented approximations listed in Section 12. Coding agents MUST read this file and NEVER call Figma MCP.

---

## 1. Color Palette & Semantic Tokens (Light Mode)

> Wired into `app/globals.css` (`:root` + `@theme inline`) using **native Tailwind v4 `oklch`**. Keep HEX only as a reference column/comment — never duplicate HSL, and never hardcode hex values in `.tsx` files.

| Token | Role / Usage | Reference HEX | `oklch` (`app/globals.css`) | Tailwind Utility |
| :--- | :--- | :--- | :--- | :--- |
| `--background` | Main page background | `TODO` | `TODO` | `bg-background` |
| `--foreground` | Primary body & heading text | `TODO` | `TODO` | `text-foreground` |
| `--card` | Card / elevated surface background | `TODO` | `TODO` | `bg-card` |
| `--card-foreground` | Text inside cards | `TODO` | `TODO` | `text-card-foreground` |
| `--popover` | Dropdowns / popovers / menus | `TODO` | `TODO` | `bg-popover` |
| `--popover-foreground` | Text inside popovers | `TODO` | `TODO` | `text-popover-foreground` |
| `--primary` | Brand primary CTA & active accents | `TODO` | `TODO` | `bg-primary` / `text-primary` |
| `--primary-foreground` | Text/icons on `--primary` | `TODO` | `TODO` | `text-primary-foreground` |
| `--secondary` | Secondary button / subtle surface | `TODO` | `TODO` | `bg-secondary` |
| `--secondary-foreground` | Text on `--secondary` | `TODO` | `TODO` | `text-secondary-foreground` |
| `--muted` | Subtle section bg / skeleton / muted fill | `TODO` | `TODO` | `bg-muted` |
| `--muted-foreground` | Secondary / helper / placeholder text | `TODO` | `TODO` | `text-muted-foreground` |
| `--accent` | Hover surfaces / soft highlights | `TODO` | `TODO` | `bg-accent` |
| `--accent-foreground` | Text on `--accent` | `TODO` | `TODO` | `text-accent-foreground` |
| `--border` | Default dividers & card borders | `TODO` | `TODO` | `border-border` |
| `--input` | Form input borders | `TODO` | `TODO` | `border-input` |
| `--ring` | Focus ring outline | `TODO` | `TODO` | `ring-ring` |
| `--destructive` | Error text / destructive actions | `TODO` | `TODO` | `bg-destructive` / `text-destructive` |
| `--destructive-foreground` | Text on `--destructive` | `TODO` | `TODO` | `text-destructive-foreground` |

### Extra Brand / Status Tokens (Only if present in Figma)
| Token | Role | Reference HEX | `oklch` | Tailwind Utility |
| :--- | :--- | :--- | :--- | :--- |
| `--success` | `TODO` | `TODO` | `TODO` | `bg-success` / `text-success` |
| `--warning` | `TODO` | `TODO` | `TODO` | `bg-warning` / `text-warning` |
| `--info` | `TODO` | `TODO` | `TODO` | `bg-info` / `text-info` |

### Gradients & Overlays
- **Hero / Brand Gradient:** `TODO` <!-- e.g. none or exact CSS linear-gradient(...) -->
- **Modal / Drawer Backdrop:** `TODO` <!-- e.g. oklch(0 0 0 / 0.5) + backdrop-blur -->
- **Image Scrim (text over image):** `TODO` <!-- e.g. linear-gradient(...) -->

---

## 2. Typography System

> Include **only** the font families and table rows for languages present in `Detected Languages`.
> **IMPORTANT:** Fill in exact Figma measurements first, then generate the `Tailwind Classes` column **AFTER** values are filled in so classes and values never drift apart.

- **Arabic Font (`--font-arabic` — include only if `ar` exists):** `TODO` — Weights used: `TODO`
- **Latin Font (`--font-sans` — include only if `en` or Latin brand text exists):** `TODO` — Weights used: `TODO`
- **Digit Style (if Arabic exists):** `TODO` <!-- Western (0-9) | Arabic-Indic (٠-٩) -->
- **Wired in:** `TODO` <!-- e.g. app/[locale]/layout.tsx or app/layout.tsx + app/globals.css -->

### Arabic Scale *(Include ONLY if `ar` exists — take real Arabic line-height from Figma; always `tracking-normal`)*
| Role | Desktop Size / Line-Height | Mobile Size / Line-Height | Weight | Tracking | Tailwind Classes *(generate AFTER filling values)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `Display / Hero` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `H1 (Page Title)` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `H2 (Section)` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `H3 (Card / Sub)` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `H4 (Small Title)` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `Body` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `Body-Sm` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `Caption / Meta` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `Button` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |
| `Badge / Pill` | `TODO` | `TODO` | `TODO` | `0` | `TODO` |

### Latin Scale *(Include ONLY if `en` exists)*
| Role | Desktop Size / Line-Height | Mobile Size / Line-Height | Weight | Tracking | Tailwind Classes *(generate AFTER filling values)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `Display / Hero` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H1 (Page Title)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H2 (Section)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H3 (Card / Sub)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H4 (Small Title)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Body` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Body-Sm` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Caption / Meta` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Button` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Badge / Pill` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |

---

## 3. Layout Grid & Spacing Rhythm

| Property | Desktop | Tablet | Mobile |
| :--- | :--- | :--- | :--- |
| **Max Container Width** | `TODO` <!-- e.g. 1280px (max-w-7xl) --> | `TODO` | `TODO` |
| **Horizontal Page Padding** | `TODO` <!-- e.g. 32px (px-8) --> | `TODO` | `TODO` |
| **Grid Columns & Gutter** | `TODO` <!-- e.g. 12 cols, gap-6 --> | `TODO` | `TODO` |
| **Primary Card/Item Grid** | `TODO` <!-- e.g. 4 cols, gap-6 --> | `TODO` | `TODO` |
| **Section Vertical Spacing** | `TODO` <!-- e.g. py-16 --> | `TODO` | `TODO` |
| **Header Height & Behavior** | `TODO` <!-- e.g. 72px, sticky top-0 --> | `TODO` | `TODO` |

---

## 4. Radii, Borders & Elevation

- **Base Radius (`--radius`):** `TODO` <!-- e.g. 0.75rem (12px) -->
- **Radius Scale:**
  - `rounded-sm`: `TODO` <!-- usage: badges, small controls -->
  - `rounded-md`: `TODO` <!-- usage: buttons, inputs -->
  - `rounded-lg`: `TODO` <!-- usage: cards -->
  - `rounded-xl`: `TODO` <!-- usage: modals, banners -->
  - `rounded-full`: `9999px` <!-- usage: pills, avatars, icon buttons -->
- **Borders:** `TODO` <!-- e.g. 1px solid var(--border) -->
- **Shadows (map in `app/globals.css` `@theme inline` if custom):**
  - `shadow-card`: `TODO`
  - `shadow-card-hover`: `TODO`
  - `shadow-dropdown`: `TODO`
  - `shadow-header`: `TODO`

---

## 5. Component Geometry Specs

### Buttons
- **Heights:** `sm` = `TODO`, `md` (default) = `TODO`, `lg` = `TODO`
- **Horizontal Padding & Gap:** `TODO` | **Icon Size:** `TODO`
- **Radius:** `TODO`
- **Variants (`default`, `hover`, `active`, `disabled`):**
  - **Primary:** `TODO`
  - **Secondary:** `TODO`
  - **Outline:** `TODO`
  - **Ghost:** `TODO`

### Inputs / Selects / Textareas
- **Height:** `TODO` | **Padding:** `TODO` | **Radius:** `TODO`
- **Border (default / focus / error):** `TODO`
- **Label & Helper/Error Typography:** `TODO`

### Primary Card / Content Tile
- **Container (bg, border, radius, shadow):** `TODO`
- **Media Aspect Ratio & Fit:** `TODO` <!-- e.g. aspect-[4/5] object-cover, or N/A for SaaS -->
- **Internal Padding & Stack Gap:** `TODO`
- **Badges / Actions Placement:** `TODO`
- **Numeric / Price / KPI Row:** `TODO` <!-- always include tabular-nums -->

### Navigation Shell (Header & Footer)
- **Header:** `TODO` <!-- logo, nav links spacing, right/end actions, mobile drawer/sheet -->
- **Footer:** `TODO` <!-- column count desktop/mobile, bg, bottom bar -->

---

## 6. RTL & Arabic Rules *(Conditional: Include ONLY if Arabic exists in the design)*

> Delete this entire section if `Detected Languages` is `en` only. (Still use logical Tailwind utilities `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end` in code so Arabic remains easy to add later.)

- **Direction & Primary Font:** `dir="rtl"`, `lang="ar"`, Arabic font set as primary body font.
- **Logical CSS Only:** Use `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end` — never physical `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*` for directional layout.
- **Arabic Typography:** Enforce `letter-spacing: 0` (`tracking-normal`) on Arabic text; use only the font weights present in Figma; use Figma's measured Arabic `line-height` (never copy Latin line-heights).
- **Icon Mirroring:** Flip directional arrows, chevrons, and back/forward icons with `rtl:rotate-180`. **NEVER** flip logos, checkmarks, search icons, clocks, or media controls.
- **Numbers & Prices:** Apply `tabular-nums` on prices, metrics, quantities, and counters. Digit style: `TODO` <!-- Western vs. Arabic-Indic -->.

---

## 7. Iconography & Visual Assets

- **Icon Library:** `TODO` <!-- e.g. lucide-react --> | **Stroke Width:** `TODO` | **Standard Sizes:** `TODO` <!-- e.g. 16px / 20px / 24px -->
- **Downloaded Brand Assets:**
  - `TODO` <!-- e.g. public/images/logo.svg — dimensions & usage -->
- **Manual Export Fallbacks (if asset download failed — 0 extra reads):**
  - `TODO` <!-- None, or list Figma asset URL + target path for manual export -->

---

## 8. Screen-by-Screen Blueprints (For Feature Subagents)

> Each feature subagent reads **Sections 1–7, 9–12 + ONLY its own screen blueprint below**.
> Name screens generically by your project's actual routes (e.g., for e-commerce: Home, Listing, Detail, Checkout; for SaaS: Dashboard, Table, Settings, Auth; for landing: Hero/Sections; for blog: Home, Article).

### Screen 1: `<Screen Name>` (`features/<name>/`)
- **Source:** `TODO` <!-- Figma node-id OR User screenshot -->
- **Layout & Sections (top → bottom):**
  1. `TODO`
  2. `TODO`

### Screen 2: `<Screen Name>` (`features/<name>/`)
- **Source:** `TODO` <!-- Figma node-id OR User screenshot -->
- **Layout & Sections:**
  1. `TODO`

### Screen 3: `<Screen Name>` (`features/<name>/`)
- **Source:** `TODO` <!-- Figma node-id OR User screenshot -->
- **Layout & Sections:**
  1. `TODO`

### Secondary Screens (From User Screenshots — 0 Figma Reads)
- `<Screen Name>`: `TODO` <!-- brief structure mapped to tokens above -->

---

## 9. Motion & States

- **Transition Durations & Easing:** `TODO` <!-- e.g. fast 150ms ease-out, base 200ms cubic-bezier(...) -->
- **Interactive States:**
  - **Hover:** `TODO`
  - **Focus:** `TODO`
  - **Active / Pressed:** `TODO`
  - **Disabled:** `TODO` <!-- e.g. opacity-50 pointer-events-none -->
- **Loading Skeletons:** `TODO` <!-- bg, pulse/shimmer style, radius matching target element -->
- **Toasts / Alerts:** `TODO` <!-- position, bg, border, radius, icon, duration -->
- **Modal / Drawer Backdrop & Motion:** `TODO` <!-- backdrop oklch + opacity, enter/exit transition -->

---

## 10. Breakpoints & Z-Index Scale

### Tailwind Breakpoints Used
| Breakpoint | Min-Width | Target Layout |
| :--- | :--- | :--- |
| Base (Mobile) | `0px` | `TODO` <!-- e.g. 390px design width --> |
| `sm` | `640px` | `TODO` |
| `md` | `768px` | `TODO` <!-- e.g. tablet layout --> |
| `lg` | `1024px` | `TODO` |
| `xl` | `1280px` | `TODO` <!-- e.g. desktop 1440px design --> |
| `2xl` | `1536px` | `TODO` |

### Z-Index Scale
| Layer | Token / Class | Value |
| :--- | :--- | :--- |
| Base / Sticky Content | `z-10` | `10` |
| Sticky Header / Nav | `z-30` | `30` |
| Dropdowns / Popovers | `z-40` | `40` |
| Drawers / Modals / Backdrops | `z-50` | `50` |
| Toasts / Notifications | `z-[60]` | `60` |

---

## 11. Accessibility

- **Focus-Visible Style:** `TODO` <!-- e.g. focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 -->
- **Minimum Touch Target:** `44px × 44px` minimum for all mobile interactive controls (buttons, icon buttons, nav links, checkboxes/radios).
- **Color Contrast Notes (WCAG AA 4.5:1 body / 3:1 large text & UI):**
  - `--primary` on `--background` / `--primary-foreground` on `--primary`: `TODO`
  - `--muted-foreground` on `--background` and `--card`: `TODO`
  - Any low-contrast design tokens flagged for adjustment: `TODO`

---

## 12. Known Approximations

> Every value estimated from a user screenshot (not read from Figma) or unavailable from Figma Free MUST be listed here with its source. Never present a guessed value as exact.

| Area / Token | Value Used | Source | Notes |
| :--- | :--- | :--- | :--- |
| `TODO` | `TODO` | `TODO` <!-- e.g. User screenshot / Figma Free limitation --> | `TODO` |

---

<!-- Scratch Extraction Log (Temporary — write raw values here after EACH get_design_context call during Phase 1, then delete this block once Sections 1–12 are finalized) -->
