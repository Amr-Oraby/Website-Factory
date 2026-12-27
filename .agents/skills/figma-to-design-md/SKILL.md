---
name: figma-to-design-md
description: Phase 0 UI-First workflow — extract a design system from Figma into DESIGN.md, wire Light-mode oklch Tailwind v4 tokens and fonts into code, AND immediately build the Shared Shell (Header/Footer/UI primitives) + Core Anchor Pages with typed mock.ts data, 3-tier responsiveness (down to 340px), and shadcn/ui Carousels using minimal Figma MCP reads (target 6-9, max 11 with approval).
---

# Phase 0: Figma → `DESIGN.md` → Core Pixel-Perfect UI (Credit-Guarded)

Use this skill whenever starting a new project from a Figma link. **Building the core UI is just as essential as writing `DESIGN.md`**: this skill extracts exact tokens, wires `app/globals.css` + fonts + assets, AND builds the **Shared Shell + Core Anchor Pages** using typed `mock.ts` data — all while spending the fewest Figma MCP reads possible.

> **Core Mission:** Ship a **pixel-perfect, 3-tier responsive Core UI + `DESIGN.md`** in Phase 0 (`Standard cap = 9 reads`, `Expanded cap = 11 reads with user approval`), then hand off to **0-read user screenshots** for all remaining pages in Phase 1.

---

## Prerequisites & Configuration

- **Required Stack:** Next.js App Router, Tailwind CSS v4 (`@theme inline` with native `oklch`), `shadcn/ui` (including `shadcn/ui` Carousel for horizontal card rows), and `next-intl` (**only** if more than one language exists in the design).
- **Monthly Budget Parameter:** `MONTHLY_READS = 20` *(Figma Free/Starter baseline)*. Keep standard projects at `≤ 9` reads (or `8–11` when explicitly approved for large multi-section sites).
- **Figma MCP Server Name:** `figma_figma` in this Antigravity setup.

---

## Hard Credit-Guard Rules (NEVER Violate)

1. **Fixed Per-Step Budget Table (`Target = 6–8`, `Standard Cap = 9`, `Expanded Cap = 11 with approval`):**

| Step | Reads | Notes |
| :--- | :---: | :--- |
| Discovery (`get_metadata`) | `0–2` | `0` if user gave exact `node-id` URLs; `1–2` to inspect pages + design system frames |
| Variables (`get_variable_defs`) | `0–1` | Call **ONLY** if the design uses Figma variables (`var(--...)`); skip if raw hex |
| Core Anchor Screens / Sections (`get_design_context`) | `4–7` | Header, Hero/Home sections, Primary Listing/Card, Auth/Checkout — pick compact frames (`≤ ~2500px` height) to avoid sparse XML |
| Reserve | `0–1` | Only if a critical pattern is missing; **ask the user first** |

2. **Live Read Counter:** Print `Reads used: X / <budget>` immediately after **every** Figma MCP call.
3. **Stop Gate:** Stop at `7 / 9` (or `9 / 11` under expanded budget) and ask before spending reserve reads.
4. **Never Double-Read:** `get_design_context` returns reference code, exact measurements, asset URLs, **and** a screenshot in **1 read**.
   - **NEVER** call `get_screenshot` on a node already read with `get_design_context`.
   - **NEVER** re-read the same `nodeId`.
   - **NEVER** spend a read on a single atomic element (button, icon, badge).
5. **Large-Response Protection:** Pick **screen-level or section-level frames** (`≤ ~2500px` tall), not 9000px-tall full pages that fall back to sparse XML. After **EACH** `get_design_context` call, immediately log extracted tokens/measurements into the Scratch Extraction Log in `DESIGN.md`.
6. **User Screenshots = 0 Reads:** All remaining pages beyond the Phase 0 Core Anchor Pages (Profile, Orders, Certificates, secondary modals, static/error pages) MUST be built in **Phase 1** from user-pasted screenshots (`0` Figma reads), mapped onto `DESIGN.md` tokens and shared primitives.
7. **Light Mode Only:** Keep `app/globals.css` minimal — Light mode `:root` + `@theme inline` using `oklch` only (no dark-mode blocks).
8. **Detach After Phase 0:** After `DESIGN.md`, `app/globals.css`, Shared Shell, and Core Pages are built, remind the user to **disable/detach the Figma MCP plugin** so Phases 1–4 spend `0` Figma credits.

---

## Core UI Engineering Rules (Apply While Building in Phase 0 & Phase 1)

1. **Per-Feature `mock.ts` (Never Hardcode Data in JSX):**
   - Put all placeholder/mock data for UI-first pages inside **`features/[name]/mock.ts`** typed via `features/[name]/types.ts`.
   - Pass data into UI components via props so **Phase 4 (Backend Integration)** only swaps `mock.ts` → `api.ts` / `hooks.ts` / `serverFetch` without touching UI components.
2. **3-Tier Responsive System (Down to `340px` — Build Responsive While Coding):**
   - **Small (`340px` – `767px`):** Dedicated small font sizes, compact padding (`px-3`/`px-4`), tighter gaps (`gap-3`), **2 columns** (`grid-cols-2`) for product/course/listing card grids, zero horizontal overflow at `340px`, touch targets `≥ 44px`.
   - **Medium (`768px` – `1023px`):** Dedicated medium font sizes, tablet padding (`md:px-6`), balanced gaps (`md:gap-4`), **3 columns** (`md:grid-cols-3`) for card grids.
   - **Big (`≥ 1024px` / `xl`):** Exact Figma desktop font sizes, container width, gutters, gaps, and **max columns per design (`3`, `4`, or `5` cols)**.
3. **Horizontal Card Rows = `shadcn/ui` Carousel:**
   - For **all horizontal rows of cards next to each other** (Featured Products/Courses, Programs, Categories, Consultants, Testimonials, Related Items), use **`shadcn/ui` Carousel** (`components/ui/carousel.tsx` powered by `embla-carousel-react`) with RTL support (`opts={{ direction: isRtl ? "rtl" : "ltr", align: "start" }}`) and responsive slide widths: Small = `basis-1/2` (`2` cards), Medium = `md:basis-1/3` (`3` cards), Big = `lg:basis-1/4` or `xl:basis-1/5` (`3–5` max per design).

---

## Phase 0A: Pre-Flight Intake & Plan Approval (0 Figma Reads)

Before making a **single** Figma MCP call:
1. **Parse the Figma URL(s):** Extract `fileKey` and `nodeId` (`-` → `:`).
2. **Propose Anchor & Core Pages Plan:** Present the planned read budget (`≤ 9`, or `8–11` if approved), the core pages to build in Phase 0 (e.g., Shared Shell + Home + Primary Listing/Auth), and invite 0-read screenshots for remaining pages in Phase 1.
3. **Load Tool Schemas:** Read `figma_figma` tool schemas (`create_session`, `get_metadata`, `get_design_context`, `get_variable_defs`) and load `figma-design-to-code` guidance before calling `get_design_context`.

---

## Phase 0B: Credit-Guarded Extraction (`≤ 9` or Approved `≤ 11` Reads)

1. **Create Session & Discovery (`0–2` reads):** Call `create_session(fileKey, description)`, then `get_metadata` to inspect top-level pages and locate the Design System + screen/section frame `nodeId`s.
2. **First Read + Language Detection + Variables (`1–2` reads):**
   - Call `get_design_context` on the primary anchor/hero frame and lock the language branch immediately:
     - `ar` only → Arabic only (`dir="rtl"`), no `/en` route.
     - `en` only → English only (`dir="ltr"`), logical CSS still used.
     - `ar+en` → Arabic primary (`defaultLocale: "ar"`), English derived from the same tokens.
   - Call `get_variable_defs` **only** if Figma variables (`var(--...)`) are present.
3. **Remaining Core Anchors (`3–6` reads):** Extract exact HEX → `oklch` colors, font families/weights/line-heights, container/gutters, radii/shadows, button/input/card geometry, header/footer anatomy, and **download essential brand/hero/card assets immediately** into `public/images/` and `public/icons/` (with 0-read manual export fallback if blocked).
4. Log raw measurements into `DESIGN.md` after every call and print `Reads used: X / <budget>`.

---

## Phase 0C: Finalize `DESIGN.md` & Wire Tokens/Fonts (`0` Figma Reads)

1. Populate root `DESIGN.md` from `docs/templates/DESIGN.md` with **zero `TODO` placeholders**, including the **3-tier responsive scale** (Big / Medium / Small down to `340px`), `shadcn/ui` Carousel specs, WCAG AA contrast audit, and **Known Approximations**. Delete the temporary scratch log once finalized.
2. Wire Light-mode `oklch` tokens, radii, shadows, and font variables into `app/globals.css`.
3. Wire detected languages and exact Figma font weights into `app/[locale]/layout.tsx` (and `i18n/routing.ts`).

---

## Phase 0D: Build Shared Shell + Core Anchor Pages (`0` Figma Reads)

1. **Align Shared Primitives & Carousel:**
   - Align `components/ui/` primitives (`Button`, `Input`, `Card`, `Badge`, `Dialog`, `Sheet`) to `DESIGN.md` Section 5.
   - Ensure `components/ui/carousel.tsx` (`shadcn/ui` Carousel) is installed/available for horizontal card rows.
2. **Build Shared Layout Shell:**
   - Build `components/layout/SiteHeader.tsx` and `components/layout/SiteFooter.tsx` matching `DESIGN.md`, with responsive mobile drawer (`≥ 44px` touch targets, zero overflow at `340px`).
3. **Build Core Anchor Pages with `features/[name]/mock.ts`:**
   - Build Home (and approved core anchor pages) using semantic tokens (zero hardcoded hex), logical CSS (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), 3-tier responsive specs (`340px` Small = 2 cols, Medium = 3 cols, Big = max 3–5 cols), `shadcn/ui` Carousel for horizontal card rows, and split AR/EN translations (`messages/{ar,en}/{feature}.json`).
4. **Verify & Handoff:**
   - Run `typecheck` and `lint` (0 errors in touched files) and verify live dev preview on Small (`340px`), Medium (`768px`), and Big (`1440px`).
   - Print the **Phase 0 Handoff Checklist**:
     - **Reads used:** `X / <budget>`
     - **Detected languages & default locale:** `ar | en | ar+en`
     - **Core pages & shared shell built:** list of files + `mock.ts` locations
     - **Assets downloaded:** list of saved files in `public/`
     - **Known approximations:** count + summary
     - **Action required:** **Disable/detach the Figma MCP plugin now** and drop screenshots of remaining pages to start **Phase 1 (0 Figma reads)**.
