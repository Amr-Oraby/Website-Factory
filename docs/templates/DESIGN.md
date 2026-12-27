# Design System & UI Spec (`DESIGN.md`)

> **Project:** `TODO`
> **Figma Source:** `TODO`
> **Project Type:** `TODO` <!-- e.g. e-commerce | e-learning-marketplace | saas-dashboard | landing-page -->
> **Detected Languages:** `TODO` <!-- ar | en | ar+en -->
> **Default Locale:** `TODO` <!-- ar | en -->
> **Reads Used:** `TODO / 9`
> **Screenshots Used:** `TODO` <!-- count of 0-read user screenshots -->
> **Theme Mode:** Light mode only
> **Precedence:** Single source of truth for visual tokens, 3-tier responsive typography & spacing (Big / Medium / Small down to `340px`), `shadcn/ui` Carousel card rows, component geometry, states, accessibility, and screen layouts. Pixel-perfect where measured; documented approximations listed in Section 12. Coding agents MUST read this file and NEVER call Figma MCP.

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
- **Hero / Brand Gradient:** `TODO`
- **Modal / Drawer Backdrop:** `TODO`
- **Image Scrim (text over image):** `TODO`

---

## 2. Typography System (3-Tier Responsive: Big / Medium / Small `340px`)

> Include **only** the font families and table rows for languages present in `Detected Languages`.
> **IMPORTANT:** Fill in exact Figma measurements first, then generate the `Tailwind Classes` column **AFTER** values are filled in so classes and values never drift apart. Every tier (Big, Medium, Small down to `340px`) has its own explicit font size and line-height.

- **Arabic Font (`--font-arabic` — include only if `ar` exists):** `TODO` — Weights used: `TODO`
- **Latin Font (`--font-sans` — include only if `en` or Latin brand text exists):** `TODO` — Weights used: `TODO`
- **Digit Style (if Arabic exists):** `TODO` <!-- Western (0-9) | Arabic-Indic (٠-٩) -->
- **Wired in:** `TODO` <!-- e.g. app/[locale]/layout.tsx + app/globals.css -->

### Arabic Scale *(Include ONLY if `ar` exists — take real Arabic line-height from Figma; always `tracking-normal`)*
| Role | Big (`lg`/`xl`) | Medium (`md`) | Small (`340px` base) | Weight | Tailwind Classes *(generate AFTER filling values)* |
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

### Latin Scale *(Include ONLY if `en` exists)*
| Role | Big (`lg`/`xl`) | Medium (`md`) | Small (`340px` base) | Weight | Tailwind Classes *(generate AFTER filling values)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `Display / Hero` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H1 (Page Title)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H2 (Section)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `H3 (Card / Sub)` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Body` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Body-Sm / Button` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `Caption / Badge` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |

---

## 3. Layout Grid, 3-Tier Spacing Rhythm & Carousel Rules

> **3-Tier Card Grid Rule:** Big screens = max per design (`3`, `4`, or `5` cols); Medium screens (`md`) = **3 cols**; Small screens (`340px` base) = **2 cols** (`grid-cols-2`).
> **Horizontal Card Rows Rule:** Any cards placed side-by-side in a showcase/slider row MUST use **`shadcn/ui` Carousel** (`components/ui/carousel.tsx`, RTL-aware `direction: "rtl" | "ltr"`) with responsive slide widths (`basis-1/2` Small, `md:basis-1/3` Medium, `lg:basis-1/4` or `xl:basis-1/5` Big).

| Property | Big (`≥ 1024px` / `xl`) | Medium (`768px` – `1023px`) | Small (`340px` – `767px`) |
| :--- | :--- | :--- | :--- |
| **Max Container Width** | `TODO` <!-- e.g. 1336px / max-w-7xl --> | `100%` | `100%` (zero overflow at `340px`) |
| **Horizontal Page Padding** | `TODO` <!-- e.g. px-8 / px-[88px] --> | `TODO` <!-- e.g. px-6 --> | `TODO` <!-- e.g. px-3 sm:px-4 --> |
| **Grid Columns & Gutter** | `12 cols`, `TODO` | `8 cols`, `TODO` | `4 cols`, `TODO` |
| **Product / Listing Card Grid** | `TODO` <!-- max 3, 4, or 5 cols --> | **3 cols** (`md:grid-cols-3`, `md:gap-4`) | **2 cols** (`grid-cols-2`, `gap-3`) |
| **Horizontal Card Carousel** | `shadcn/ui` Carousel (`3–5` visible) | `shadcn/ui` Carousel (`3` visible) | `shadcn/ui` Carousel (`2` visible) |
| **Section Vertical Spacing** | `TODO` <!-- e.g. py-16 / py-[88px] --> | `TODO` <!-- e.g. py-12 --> | `TODO` <!-- e.g. py-8 --> |
| **Header Height & Behavior** | `TODO` | `TODO` | `TODO` <!-- e.g. 64px sticky + Sheet drawer --> |

---

## 4. Radii, Borders & Elevation

- **Base Radius (`--radius`):** `TODO`
- **Radius Scale:**
  - `rounded-sm`: `TODO`
  - `rounded-md`: `TODO`
  - `rounded-lg`: `TODO`
  - `rounded-xl`: `TODO`
  - `rounded-full`: `9999px`
- **Borders:** `TODO`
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

### Primary Card / Content Tile (Must Fit 2-Col Small `340px`, 3-Col Medium, Max Big)
- **Container (bg, border, radius, shadow):** `TODO`
- **Media Aspect Ratio & Fit:** `TODO`
- **Internal Padding & Stack Gap (Big / Medium / Small):** `TODO`
- **Badges / Actions Placement:** `TODO`
- **Numeric / Price / KPI Row:** `TODO` <!-- always include tabular-nums -->

### Navigation Shell (Header & Footer)
- **Header:** `TODO`
- **Footer:** `TODO`

---

## 6. RTL & Arabic Rules *(Conditional: Include ONLY if Arabic exists in the design)*

- **Direction & Primary Font:** `dir="rtl"`, `lang="ar"`, Arabic font set as primary body font.
- **Logical CSS Only:** Use `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`.
- **Arabic Typography:** Enforce `letter-spacing: 0` (`tracking-normal`) on Arabic text; use Figma's measured Arabic `line-height`.
- **Icon Mirroring:** Flip directional arrows, chevrons, and carousel prev/next icons with `rtl:rotate-180`. **NEVER** flip logos, currency icons, checkmarks, search icons, clocks, or media controls.
- **Numbers & Prices:** Apply `tabular-nums` on prices, metrics, quantities, and counters. Digit style: `TODO`.

---

## 7. Iconography & Visual Assets

- **Icon Library:** `TODO` | **Stroke Width:** `TODO` | **Standard Sizes:** `TODO`
- **Downloaded Brand Assets:**
  - `TODO`
- **Manual Export Fallbacks (0 extra reads):**
  - `TODO`

---

## 8. Screen-by-Screen Blueprints (For Feature Subagents)

> Each feature subagent reads **Sections 1–7, 9–12 + ONLY its own screen blueprint below**.
> During Phases 0–2, every screen reads typed data from `features/[name]/mock.ts`.

### Screen 1: `<Screen Name>` (`features/<name>/`)
- **Source:** `TODO` <!-- Figma node-id OR User screenshot -->
- **Layout & Sections (top → bottom):**
  1. `TODO`

### Secondary Screens (From User Screenshots — Phase 1, 0 Figma Reads)
- `<Screen Name>`: `TODO`

---

## 9. Motion & States

- **Transition Durations & Easing:** `TODO`
- **Interactive States:** Hover / Focus / Active / Disabled: `TODO`
- **Loading Skeletons:** `TODO`
- **Toasts / Alerts:** `TODO`
- **Modal / Drawer Backdrop & Motion:** `TODO`

---

## 10. Breakpoints & Z-Index Scale

### 3-Tier Breakpoint Mapping
| Tier | Breakpoint | Min-Width | Target Layout |
| :--- | :--- | :--- | :--- |
| **Small (Mobile)** | Base (`0px`) | `340px` min tested | 2-col card grid, `shadcn/ui` Carousel (`2` visible), compact spacing, mobile drawer |
| **Small-Wide** | `sm` | `640px` | Wide mobile |
| **Medium (Tablet)** | `md` | `768px` | 3-col card grid, `shadcn/ui` Carousel (`3` visible), medium type & spacing |
| **Big (Desktop)** | `lg` / `xl` | `1024px` / `1280px` | Max-col card grid (`3`, `4`, or `5` per design), full desktop spacing & header |
| **Wide Desktop** | `2xl` | `1536px` | Centered max container |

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

- **Focus-Visible Style:** `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`
- **Minimum Touch Target:** `44px × 44px` minimum for all mobile interactive controls (including carousel prev/next controls and `340px` mobile buttons).
- **Color Contrast Notes (WCAG AA 4.5:1 body / 3:1 large text & UI):**
  - `--primary` on `--background` / `--primary-foreground` on `--primary`: `TODO`
  - `--muted-foreground` on `--background` and `--card`: `TODO`
  - Flagged low-contrast tokens: `TODO`

---

## 12. Known Approximations

| Area / Token | Value Used | Source | Notes |
| :--- | :--- | :--- | :--- |
| `TODO` | `TODO` | `TODO` | `TODO` |

---

<!-- Scratch Extraction Log (Temporary — write raw values here after EACH get_design_context call during Phase 0, then delete this block once Sections 1–12 are finalized) -->
