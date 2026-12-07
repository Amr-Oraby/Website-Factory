---
name: figma-to-design-md
description: Extract a design system from a Figma link into DESIGN.md and wire Light-mode oklch Tailwind v4 tokens (and fonts) into code using strictly under 10 Figma MCP reads (hard cap 9, target 6–7), with Arabic-first language detection, project-type anchor selection, 0-read user screenshots, and pixel-perfect fidelity where measured.
---

# Figma → `DESIGN.md` → Pixel-Perfect UI (Credit-Guarded)

Use this skill whenever the user provides a Figma design link or asks to extract a design system, generate `DESIGN.md`, wire `app/globals.css` from Figma, or build a UI matching a Figma file.

> **Core Mission:** Deliver UI that is **pixel-perfect where measured, with documented approximations elsewhere** — while spending strictly **under 10 Figma MCP reads per project** (`Hard cap = 9`, `Target = 6–7`, `Reserve = 1–2`).

---

## Prerequisites & Configuration

- **Required Stack:** Next.js App Router, Tailwind CSS v4 (`@theme inline` with native `oklch`), `shadcn/ui` compatible with Tailwind v4, and `next-intl` (**only** if more than one language exists in the design).
- **Stack Scope:** This skill is **NOT** reusable for other stacks (Vue, Pages Router, Tailwind v3, MUI, etc.) without editing the wiring and class-mapping rules.
- **Monthly Budget Parameter:** `MONTHLY_READS = 20` *(Figma Free/Starter plan baseline; note that Figma can change this limit at any time)*. Keeping each project at `≤ 9` reads allows **2 projects per month** with buffer.
- **Figma MCP Tool Name Note:** The MCP server is called `figma_figma` in this Antigravity setup; adjust the server/tool name if your client names it differently.

---

## Hard Credit-Guard Rules (NEVER Violate)

1. **Fixed Per-Step Budget Table (`Hard cap = 9`, `Target = 6–7`, `Reserve = 1–2`):**

| Step | Reads | Notes |
| :--- | :---: | :--- |
| Discovery (`get_metadata`) | `0–1` | `0` if the user already gave `node-id` URLs |
| Style Guide / UI Kit frame (`get_design_context`) | `0–1` | `0` if the file has none (do not reserve a read for one) |
| Anchor screens (`get_design_context`) | `3–5` | Chosen by project type (see Phase 0) |
| `get_variable_defs` | `0–1` | **OPTIONAL** — call ONLY if the first `get_design_context` references Figma variables (`var(--...)` or named tokens); if raw hex values, SKIP it |
| Reserve | `0–1` | Only if a critical pattern is missing; **ask the user first** |

2. **Live Read Counter:** Print `Reads used: X / 9` immediately after **every** Figma MCP call.
3. **Stop-at-7 Gate:** If the counter reaches `7 / 9`, **STOP** and ask the user for explicit approval before spending reads 8 or 9.
4. **Never Double-Read:** `get_design_context` returns reference code, exact measurements, asset URLs, **and** a screenshot in **1 single read**.
   - **NEVER** call `get_screenshot` on a node already read with `get_design_context`.
   - **NEVER** re-read the same `nodeId`.
   - **NEVER** spend a read on a single atomic element (button, icon, badge).
5. **Large-Response Protection:** Pick **screen-level frames**, not whole pages containing many sections. After **EACH** `get_design_context` response, immediately write the extracted tokens and measurements into the Scratch Extraction Log at the bottom of `DESIGN.md` before making the next read, so nothing is lost if context gets truncated or compacted.
6. **User Screenshots = 0 Reads:** Secondary screens (Profile, Orders, static pages, empty/error states, extra modals) MUST come from user-pasted screenshots or `docs/design-refs/`, costing **0 Figma reads**.
7. **Light Mode Only:** Keep `app/globals.css` minimal — Light mode `:root` + `@theme inline` using `oklch` only (no dark-mode blocks).
8. **Detach After Extraction:** After `DESIGN.md` and `app/globals.css` are wired, remind the user to **disable/detach the Figma MCP plugin** so feature subagents read `DESIGN.md` only.

---

## Phase 0: Pre-Flight Intake & Anchor Approval (0 Figma Reads)

Before making a **single** Figma MCP call:

1. **Parse the Figma URL(s):**
   - Extract `fileKey` from `https://figma.com/design/:fileKey/:fileName...` (if `/branch/:branchKey/`, use `:branchKey` as `fileKey`).
   - Extract `nodeId` from `?node-id=1-2` → convert `-` to `:` (`1:2`).
2. **Determine Project Type & Propose Anchors:**
   - Ask the user (or infer from the provided frame names) the **project type** BEFORE choosing anchors:
     - **E-commerce:** Home, Listing, Detail, Checkout/Auth, Mobile.
     - **SaaS / Dashboard:** Dashboard home, Table/List view, Detail/Settings view, Auth, Mobile.
     - **Landing page:** Hero + sections (`1–2` reads total), Mobile.
     - **Content / Blog:** Home, Article, Mobile.
   - Present the proposed **anchor list + expected read count** (e.g., `6 / 9 reads`) and get the user's approval before calling `get_design_context` on anchor screens.
3. **Skip Discovery If Possible:** If the user provided exact `node-id` URLs for all chosen anchors, skip `get_metadata` (`0` reads).
4. **Invite 0-Read Screenshots:** Tell the user they can drop screenshots of secondary screens at any time (`0` reads) to be mapped onto the extracted tokens.
5. **Load Tool Schemas:** Read the `figma_figma` tool schemas and load `figma-design-to-code` guidance if required before calling `get_design_context`.

---

## Phase 1: Credit-Guarded Extraction (`≤ 9` Reads Max)

Execute in this exact order, printing `Reads used: X / 9` after every Figma MCP call:

### Step 1 — Discovery (`0–1` read)
- **Skip (`0` reads)** if the user already gave exact `node-id` URLs.
- Otherwise, call `get_metadata(fileKey)` (omit `nodeId`) to list top-level pages (`guid + name`). Identify whether a Style Guide / UI Kit exists and locate screen-level desktop + mobile frames. Confirm the anchor list and read count with the user.

### Step 2 — First Anchor Read & Automatic Language Detection (`1` read)
- Call `get_design_context` on the **Style Guide / UI Kit frame** (if one exists) OR the **primary anchor screen** (e.g., Home / Dashboard / Hero).
- Immediately run **Language Detection** on this first response (`0` extra reads) and lock in the branch:
  - **Arabic-only design (`ar`):** Build Arabic only. Default locale = `ar`, `dir="rtl"`, Arabic font as primary font. Do **NOT** look for an English version, do **NOT** spend any read searching for one, and do **NOT** create an `/en` route or English placeholders.
  - **English-only design (`en`):** Build English only (`dir="ltr"`). Do **NOT** look for an Arabic frame and do **NOT** spend reads on it. Still use logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`) because they are free and keep Arabic easy to add later, but do **NOT** add RTL fonts, RTL screenshots, or `/ar` routes unless the user explicitly asks.
  - **Both languages in the file (`ar+en`):** **Arabic is the PRIMARY language.** Default locale = `ar`. Spend the mobile/auxiliary read on the Arabic frame first. Derive English from the same tokens; only spend a dedicated read on an English frame if it differs structurally (and only from the reserve with user approval).
  - **Mixed content** (Arabic UI with English brand names or numbers): Normal — keep the Arabic font for body text and a Latin font only where the design shows one.
- **Optional `get_variable_defs` check (`0–1` read):**
  - Inspect this first `get_design_context` response. Call `get_variable_defs` **ONLY** if the response clearly references Figma variables (e.g., `var(--...)` or named tokens).
  - If the design uses raw hex values (most community files), **SKIP** `get_variable_defs` (`0` reads) and derive tokens directly from `get_design_context`.
- Immediately write all extracted tokens/measurements into the Scratch Extraction Log in `DESIGN.md`.

### Step 3 — Remaining Anchor Screens (`2–4` reads)
- Call `get_design_context(fileKey, nodeId, clientFrameworks="nextjs,react,tailwindcss", clientLanguages="typescript,css")` on the remaining approved screen-level anchor frames (for `ar+en`, prioritize the Arabic mobile frame first).
- **Extract EVERYTHING in one pass** from each response before moving on (never plan a second read for the same node):
  - Exact HEX colors → convert to **`oklch`** (Tailwind v4 native). Keep original HEX only as a reference column/comment — do **NOT** duplicate HEX + HSL + oklch.
  - Exact font families, weights actually used, `font-size`, `line-height`, `letter-spacing` (Desktop vs. Mobile). For Arabic, capture the real Figma `line-height` (usually larger than Latin — never copy Latin values) and note Arabic-Indic vs. Western digits.
  - Container max-width, page gutters, grid columns & gaps, section vertical padding, header height, breakpoints, and z-index layers.
  - Exact radii, border widths, CSS `box-shadow` values, transitions/states, and modal backdrops.
  - Exact component geometry: button heights/paddings, input heights/radii, card image aspect ratios/paddings, icon sizes & stroke widths.
  - Brand asset URLs (logos, marks, key SVGs) — download immediately before short-lived URLs expire.
- After **EACH** response, write extracted values into `DESIGN.md`'s scratch log and print `Reads used: X / 9`.
- **Stop at 7:** If you hit `Reads used: 7 / 9`, STOP and ask the user before spending any more reads.

### Step 4 — Reserve (`0–1` read, ONLY with user approval)
- Use only if a critical layout/component pattern is completely missing (or a structurally different English frame in an `ar+en` file). Ask the user first.

### Step 5 — Zero-Read User Screenshots (`0` reads)
- Visually inspect any user-provided screenshots for secondary screens and write their blueprints in `DESIGN.md` Section 8, mapped to the exact tokens from Steps 2–3.
- Log every value estimated from a screenshot (not directly measured from Figma) in the **Known Approximations** section.

---

## Phase 2: Finalize `DESIGN.md` (Single Source of Truth)

1. Read the template at `docs/templates/DESIGN.md` (root-based path).
2. Populate `DESIGN.md` in the repository root with **zero remaining `TODO` placeholders** for applicable sections:
   - Record `Project Type`, `Detected Languages` (`ar | en | ar+en`), `Default Locale`, `Reads Used (X / 9)`, and `Screenshots Used` in the header.
   - Generate the Tailwind-class column in the Typography table **AFTER** exact values are filled in so classes and values never drift apart. Include Arabic and Latin rows **only** for the languages that exist.
   - Include the **RTL & Arabic Rules** section **only** if Arabic exists in the design.
   - List every screenshot-estimated or Figma-Free-limited value (e.g., complex shadows, inferred icon sizes) in **Known Approximations** with its source. Never present a guessed value as exact.
3. Remove the temporary Scratch Extraction Log once all sections are finalized.

---

## Phase 3: Wire Tokens, Fonts & Assets Into Code

1. **Update `app/globals.css` (Light Mode Only, `oklch`):**
   - Wire `:root` tokens using `oklch(...)` values (keep original HEX as inline comments `/* #RRGGBB */`).
   - Map all semantic tokens, custom radii, custom shadows, and font variables in `@theme inline`.
   - Keep `prefers-reduced-motion` and base rules intact.
2. **Wire Languages & Fonts (Only for Detected Languages):**
   - Only configure `app/[locale]/layout.tsx` (or `app/layout.tsx` for single-language apps), `next-intl` locales, and `next/font/google` imports for the languages that **actually exist** in `Detected Languages`:
     - `ar` only → `lang="ar" dir="rtl"`, Arabic font as primary (`--font-sans`), only weights used in Figma; no `/en` route or English placeholders.
     - `en` only → `lang="en" dir="ltr"`, Latin font as primary; no RTL fonts or `/ar` route unless requested.
     - `ar+en` → default locale `ar`, Arabic + Latin fonts loaded with only the weights used in Figma.
   - Whenever Arabic exists: enforce `letter-spacing: 0` / `tracking-normal` on Arabic text, mirror directional icons with `rtl:rotate-180` (never logos, checkmarks, search, clocks, or media icons), and apply `tabular-nums` to prices and numbers.
3. **Download Essential Brand Assets (With 0-Read Fallback):**
   - Download logo/brand assets from `get_design_context` URLs into `public/images/` or `public/icons/` and record paths in `DESIGN.md` Section 7.
   - **Fallback:** If downloading fails (network restriction or expired URL), log the URL and target path in `DESIGN.md` Section 7 and ask the user to export that asset manually from Figma (`0` reads). **NEVER** retry with new Figma MCP reads.
4. **Verify Wiring (Check `package.json` First):**
   - Inspect `package.json` scripts before running checks. Run `npm run typecheck` and `npm run lint` if defined; otherwise fall back to `npx tsc --noEmit` and `npx eslint .`.

---

## Phase 4: Build UI, Visual Verification & Handoff (0 Figma Reads)

1. **Build Shared Shell & Primitives First:**
   - Align `components/ui/` primitives (`Button`, `Input`, `Card`, `Badge`, `Dialog`/`Sheet`) to `DESIGN.md` Section 5 (exact heights, paddings, radii, borders, states) and build `Header` / `Footer` to match Section 3 & Section 5.
2. **Per-Feature Implementation:**
   - Each feature subagent reads `AGENTS.md` + `DESIGN.md` (core sections + its own screen in Section 8) + any user screenshot for that screen.
   - Use only semantic Tailwind utilities from `DESIGN.md` (zero hardcoded hex values), logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), and motion/state/z-index/a11y rules from Sections 9–11.
3. **Visual Verification:**
   - After building key screens, capture screenshots at **`1440x900`** (Desktop) and **`390x844`** (Mobile) **for each language that exists in the design** (`ar` only, `en` only, or both) and compare against the Figma/user reference screenshots.
   - Before declaring done, verify `package.json` scripts and run `typecheck`/`lint` (or `npx tsc --noEmit` + `npx eslint .`) and build with 0 errors.
4. **Final Handoff Checklist (Always Print to the User):**
   - **Reads used:** `X / 9` (of `MONTHLY_READS = 20`)
   - **Detected languages & default locale:** `ar | en | ar+en` (Default: `...`)
   - **Known approximations:** Count + summary of any estimated values in `DESIGN.md`
   - **Assets downloaded:** List of saved files (plus any manual export fallbacks logged in Section 7)
   - **Action required:** **Disable/detach the Figma MCP plugin now** so subsequent coding agents read `DESIGN.md` only and spend 0 Figma credits.
